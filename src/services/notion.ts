import { ChatConversation } from '../types/chat'
import { NotionExportResult } from '../types/export'
import { configStorage } from '../config/storage'
import { CryptoUtils } from '../utils/crypto'
import { markdownToBlocks } from '@tryfabric/martian'
import { resolvePlatformLabel, UNKNOWN_PLATFORM_LABEL } from '../utils/platform'
import t from '../i18n'

/**
 * 转换LaTeX公式格式
 * 将 LaTeX 公式语法转换为更通用的格式
 * - \[...\] -> $$...$$ (块级公式)
 * - \(...\) -> $...$ (行内公式)
 */
export function convertMathFormula(input: string): string {
  if (!input) return input

  let result = input
  result = result.replaceAll('\\[', '$$$$').replaceAll('\\]', '$$$$')
  result = result.replaceAll('\\(', '$$').replaceAll('\\)', '$$')
  return result
}

// 自定义 Notion 客户端，使用浏览器 fetch API
class NotionClient {
  private apiToken: string

  constructor(apiToken: string) {
    this.apiToken = apiToken
  }

  async request(endpoint: string, options: any = {}) {
    const url = `https://api.notion.com/v1/${endpoint}`

    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json',
        'Notion-Version': '2022-06-28',
        ...options.headers,
      },
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Notion API error: ${response.status} ${error}`)
    }

    return response.json()
  }

  users() {
    return {
      me: () => this.request('users/me'),
    }
  }

  pages() {
    return {
      create: (data: any) =>
        this.request('pages', {
          method: 'POST',
          body: JSON.stringify(data),
        }),
    }
  }

  blocks() {
    return {
      children: {
        append: (blockId: string, data: any) =>
          this.request(`blocks/${blockId}/children`, {
            method: 'PATCH',
            body: JSON.stringify(data),
          }),
      },
    }
  }

  databases() {
    return {
      retrieve: (databaseId: string) => this.request(`databases/${databaseId}`),
    }
  }
}

export interface NotionPageProperties {
  title: string
  content: string
  url?: string
  exportedAt?: string
  messageType?: string
  platform?: string
  messageCount?: number
  userMessageCount?: number
  assistantMessageCount?: number
}

export interface NotionServiceConfig {
  apiToken: string
  databaseId: string
}

export class NotionService {
  private client: NotionClient | null = null
  private config: NotionServiceConfig | null = null
  private databaseProperties: Record<string, { type: string }> | null = null

  constructor() {
    // 构造函数
  }

  private async ensureDatabaseSchema(force = false): Promise<void> {
    if (!this.client || !this.config) {
      throw new Error('Notion service not initialized')
    }

    if (!force && this.databaseProperties) {
      return
    }

    try {
      const database = await this.client.databases().retrieve(this.config.databaseId)
      this.databaseProperties = (database as any)?.properties ?? {}
    } catch (error) {
      console.error('Failed to load Notion database schema:', error)
      this.databaseProperties = {}
    }
  }

  private getTitlePropertyName(): string {
    if (!this.databaseProperties) {
      return 'title'
    }

    const entry = Object.entries(this.databaseProperties).find(
      ([, schema]) => schema?.type === 'title'
    )
    if (entry) {
      return entry[0]
    }

    console.warn('Notion database title property not found, defaulting to "title"')
    return 'title'
  }

  private getPropertyKey(
    preferredName: string | string[],
    expectedType: string
  ): string | undefined {
    if (!this.databaseProperties) {
      return undefined
    }

    const preferredNames = Array.isArray(preferredName) ? preferredName : [preferredName]

    for (const name of preferredNames) {
      const preferred = this.databaseProperties[name]
      if (preferred?.type === expectedType) {
        return name
      }
    }

    const matches = Object.entries(this.databaseProperties).filter(
      ([, schema]) => schema?.type === expectedType
    )
    if (matches.length === 1) {
      return matches[0][0]
    }

    return undefined
  }
  /**
   * 初始化Notion服务
   */
  async initialize(config: NotionServiceConfig): Promise<void> {
    try {
      this.config = config
      this.client = new NotionClient(config.apiToken)

      // 测试连接
      await this.testConnection()

      await this.ensureDatabaseSchema(true)
    } catch (error) {
      console.error('Failed to initialize Notion service:', error)
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      throw new Error(`Failed to initialize Notion service: ${errorMessage}`)
    }
  }

  /**
   * 测试Notion连接
   */
  async testConnection(): Promise<boolean> {
    if (!this.client) {
      throw new Error('Notion client not initialized')
    }

    try {
      const response = await this.client.users().me()
      console.log('Notion connection test successful:', response)
      return true
    } catch (error) {
      console.error('Notion connection test failed:', error)
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      throw new Error(`Failed to connect to Notion API: ${errorMessage}`)
    }
  }

  /**
   * 导出对话到Notion
   */
  async exportConversation(
    conversation: ChatConversation,
    options: {
      includeMetadata?: boolean
      format?: 'markdown' | 'plain'
    } = {}
  ): Promise<NotionExportResult> {
    if (!this.client || !this.config) {
      throw new Error('Notion service not initialized')
    }

    try {
      const { includeMetadata = true, format = 'markdown' } = options

      // 准备页面属性
      const pageProperties = this.preparePageProperties(conversation, includeMetadata)

      // 准备页面内容
      const pageContent = this.preparePageContent(conversation, format)

      // 创建Notion页面
      const page = await this.createPage(pageProperties, pageContent)

      const pageUrl = `https://www.notion.so/${page.id.replace(/-/g, '')}`

      return {
        success: true,
        message: t('notification_export_success', ['Notion', 'Markdown']),
        pageId: page.id,
        pageUrl: pageUrl,
        data: {
          id: page.id,
          url: pageUrl,
          title: conversation.title,
        },
      }
    } catch (error) {
      console.error('Failed to export conversation to Notion:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      }
    }
  }

  /**
   * 准备页面属性
   */
  private preparePageProperties(
    conversation: ChatConversation,
    includeMetadata: boolean
  ): NotionPageProperties {
    const platformLabel = resolvePlatformLabel(conversation)
    const hasKnownPlatform = platformLabel !== UNKNOWN_PLATFORM_LABEL
    const messageCount = conversation.messages.length
    const userMessageCount = conversation.messages.filter(m => m.role === 'user').length
    const assistantMessageCount = conversation.messages.filter(m => m.role === 'assistant').length

    const properties: NotionPageProperties = {
      title: conversation.title,
      content: this.generateConversationSummary({
        messageCount,
        userMessageCount,
        assistantMessageCount,
      }),
      messageCount,
      userMessageCount,
      assistantMessageCount,
    }

    if (includeMetadata) {
      properties.url = conversation.url
      properties.exportedAt = new Date(conversation.extractedAt).toISOString()
      properties.platform = platformLabel
      properties.messageType =
        conversation.messages.length > 0
          ? hasKnownPlatform
            ? `${platformLabel} Conversation`
            : 'Chat Conversation'
          : 'Empty Conversation'
    }

    return properties
  }

  /**
   * 生成对话摘要
   */
  private generateConversationSummary(counts: {
    messageCount: number
    userMessageCount: number
    assistantMessageCount: number
  }): string {
    const { messageCount, userMessageCount, assistantMessageCount } = counts
    return `${messageCount} messages (${userMessageCount} user, ${assistantMessageCount} assistant)`
  }

  /**
   * 准备页面内容
   */
  private preparePageContent(
    conversation: ChatConversation,
    format: 'markdown' | 'plain'
  ): Array<any> {
    if (format === 'markdown') {
      // 使用martian库处理完整的markdown内容
      return this.prepareMarkdownContent(conversation)
    } else {
      // 纯文本格式保持原有逻辑
      return this.preparePlainContent(conversation)
    }
  }

  /**
   * 准备Markdown格式的内容（使用martian库）
   */
  private prepareMarkdownContent(conversation: ChatConversation): Array<any> {
    // 构建完整的markdown文档
    let markdownContent = `# ${conversation.title}\n\n`
    const platformLabel = resolvePlatformLabel(conversation)

    // 添加元数据
    markdownContent += `## Conversation Details\n\n`
    markdownContent += `**Source:** [${conversation.url}](${conversation.url})\n\n`
    markdownContent += `**Platform:** ${platformLabel}\n\n`
    markdownContent += `**Exported at:** ${new Date(conversation.extractedAt).toLocaleString()}\n\n`
    markdownContent += `---\n\n`

    // 添加对话内容
    conversation.messages.forEach(message => {
      const role = message.role === 'user' ? 'User' : 'Assistant'
      markdownContent += `## ${role}\n\n`
      // 转换LaTeX公式格式
      const processedContent = convertMathFormula(message.content)
      markdownContent += `${processedContent}\n\n`
    })

    // 使用martian库将完整的markdown转换为Notion blocks
    return this.parseMarkdownToBlocks(markdownContent)
  }

  /**
   * 准备纯文本格式的内容
   */
  private preparePlainContent(conversation: ChatConversation): Array<any> {
    const content: Array<any> = []
    const platformLabel = resolvePlatformLabel(conversation)

    // 添加标题
    content.push({
      object: 'block',
      type: 'heading_1',
      heading_1: {
        rich_text: [{ type: 'text', text: { content: conversation.title } }],
      },
    })

    // 添加元数据
    content.push({
      object: 'block',
      type: 'heading_2',
      heading_2: {
        rich_text: [{ type: 'text', text: { content: 'Conversation Details' } }],
      },
    })

    content.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'Source: ' } },
          { type: 'text', text: { content: conversation.url, link: { url: conversation.url } } },
        ],
      },
    })

    content.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'Platform: ' } },
          { type: 'text', text: { content: platformLabel } },
        ],
      },
    })

    content.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'Exported at: ' } },
          { type: 'text', text: { content: new Date(conversation.extractedAt).toLocaleString() } },
        ],
      },
    })

    // 添加分隔线
    content.push({
      object: 'block',
      type: 'divider',
      divider: {},
    })

    // 添加对话内容
    conversation.messages.forEach(message => {
      const role = message.role === 'user' ? 'User' : 'Assistant'

      // 添加消息标题
      content.push({
        object: 'block',
        type: 'heading_2',
        heading_2: {
          rich_text: [{ type: 'text', text: { content: role } }],
        },
      })

      // 添加消息内容（纯文本），转换LaTeX公式格式
      const processedContent = convertMathFormula(message.content)
      content.push({
        object: 'block',
        type: 'paragraph',
        paragraph: {
          rich_text: [{ type: 'text', text: { content: processedContent } }],
        },
      })
    })

    return content
  }

  /**
   * 使用martian库将markdown转换为Notion blocks
   */
  private parseMarkdownToBlocks(markdown: string): Array<any> {
    try {
      // 使用martian库进行专业的markdown到Notion blocks转换
      const blocks = markdownToBlocks(markdown)
      return blocks
    } catch (error) {
      console.error('Failed to convert markdown to Notion blocks:', error)
      // 如果martian转换失败，提供一个基本的fallback
      return [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ type: 'text', text: { content: markdown } }],
          },
        },
      ]
    }
  }

  /**
   * 创建Notion页面（支持超过100个blocks的内容）
   */
  private async createPage(properties: NotionPageProperties, content: Array<any>) {
    if (!this.client || !this.config) {
      throw new Error('Notion service not initialized')
    }

    try {
      await this.ensureDatabaseSchema()

      const titlePropertyName = this.getTitlePropertyName()
      const pagePropertiesPayload: Record<string, any> = {
        [titlePropertyName]: {
          type: 'title',
          title: [{ type: 'text', text: { content: properties.title } }],
        },
      }

      if (properties.url) {
        const urlPropertyName = this.getPropertyKey(['Source', 'URL'], 'url')
        if (urlPropertyName) {
          pagePropertiesPayload[urlPropertyName] = {
            type: 'url',
            url: properties.url,
          }
        } else {
          console.warn('URL property not found in Notion database schema, skipping URL field.')
        }
      }

      if (properties.exportedAt) {
        const datePropertyName = this.getPropertyKey(
          ['Exported At', 'Exported at', 'Created'],
          'date'
        )
        if (datePropertyName) {
          pagePropertiesPayload[datePropertyName] = {
            type: 'date',
            date: { start: properties.exportedAt },
          }
        } else {
          console.warn(
            'Date property not found in Notion database schema, skipping exported timestamp field.'
          )
        }
      }

      if (properties.platform) {
        const platformPropertyName = this.getPropertyKey(['Platform', 'Source Platform'], 'select')
        if (platformPropertyName) {
          pagePropertiesPayload[platformPropertyName] = {
            type: 'select',
            select: { name: properties.platform },
          }
        } else {
          console.warn(
            'Platform property not found in Notion database schema, skipping platform field.'
          )
        }
      }

      if (properties.messageType) {
        const selectPropertyName = this.getPropertyKey(['Type', 'Category'], 'select')
        if (selectPropertyName) {
          pagePropertiesPayload[selectPropertyName] = {
            type: 'select',
            select: { name: properties.messageType },
          }
        } else {
          console.warn(
            'Select property not found in Notion database schema, skipping message type field.'
          )
        }
      }

      if (properties.content) {
        const summaryPropertyName = this.getPropertyKey(
          ['Summary', 'Description', 'Content'],
          'rich_text'
        )
        if (summaryPropertyName) {
          pagePropertiesPayload[summaryPropertyName] = {
            type: 'rich_text',
            rich_text: [{ type: 'text', text: { content: properties.content } }],
          }
        } else {
          console.warn(
            'Rich text property not found in Notion database schema, skipping summary field.'
          )
        }
      }

      if (typeof properties.messageCount === 'number') {
        const messageCountPropertyName = this.getPropertyKey(
          ['Message Count', 'Messages'],
          'number'
        )
        if (messageCountPropertyName) {
          pagePropertiesPayload[messageCountPropertyName] = {
            type: 'number',
            number: properties.messageCount,
          }
        } else {
          console.warn(
            'Number property not found in Notion database schema, skipping message count field.'
          )
        }
      }

      if (typeof properties.userMessageCount === 'number') {
        const userCountPropertyName = this.getPropertyKey(
          ['User Messages', 'User Message Count'],
          'number'
        )
        if (userCountPropertyName) {
          pagePropertiesPayload[userCountPropertyName] = {
            type: 'number',
            number: properties.userMessageCount,
          }
        } else {
          console.warn(
            'Number property not found in Notion database schema, skipping user message count field.'
          )
        }
      }

      if (typeof properties.assistantMessageCount === 'number') {
        const assistantCountPropertyName = this.getPropertyKey(
          ['Assistant Messages', 'Assistant Message Count'],
          'number'
        )
        if (assistantCountPropertyName) {
          pagePropertiesPayload[assistantCountPropertyName] = {
            type: 'number',
            number: properties.assistantMessageCount,
          }
        } else {
          console.warn(
            'Number property not found in Notion database schema, skipping assistant message count field.'
          )
        }
      }

      // Notion API 限制：一次请求最多 100 个 blocks
      const BLOCKS_LIMIT = 100
      const initialBlocks = content.slice(0, BLOCKS_LIMIT)
      const remainingBlocks = content.slice(BLOCKS_LIMIT)

      console.log(
        `[Notion] Creating page with ${initialBlocks.length} blocks (${remainingBlocks.length} remaining)`
      )

      // 创建页面，包含前 100 个 blocks
      const page = await this.client.pages().create({
        parent: {
          type: 'database_id',
          database_id: this.config.databaseId,
        },
        properties: pagePropertiesPayload,
        children: initialBlocks,
      })

      // 如果还有剩余的 blocks，分批追加
      if (remainingBlocks.length > 0) {
        console.log(`[Notion] Appending ${remainingBlocks.length} remaining blocks...`)
        await this.appendBlocksInBatches(page.id, remainingBlocks, BLOCKS_LIMIT)
      }

      return page
    } catch (error) {
      console.error('Failed to create Notion page:', error)
      throw new Error('Failed to create Notion page')
    }
  }

  /**
   * 分批追加 blocks 到页面
   */
  private async appendBlocksInBatches(
    pageId: string,
    blocks: Array<any>,
    batchSize: number
  ): Promise<void> {
    if (!this.client) {
      throw new Error('Notion client not initialized')
    }

    let offset = 0
    while (offset < blocks.length) {
      const batch = blocks.slice(offset, offset + batchSize)
      console.log(`[Notion] Appending batch: ${offset + 1}-${offset + batch.length}`)

      try {
        await this.client.blocks().children.append(pageId, {
          children: batch,
        })
      } catch (error) {
        console.error(
          `[Notion] Failed to append batch ${offset + 1}-${offset + batch.length}:`,
          error
        )
        throw error
      }

      offset += batchSize
    }

    console.log(`[Notion] Successfully appended all ${blocks.length} blocks`)
  }

  /**
   * 检查数据库是否存在和可访问
   */
  async checkDatabaseAccess(): Promise<boolean> {
    if (!this.client || !this.config) {
      throw new Error('Notion service not initialized')
    }

    try {
      const database = await this.client.databases().retrieve(this.config.databaseId)
      console.log('Database access verified:', database.id)
      return true
    } catch (error) {
      console.error('Database access check failed:', error)
      return false
    }
  }

  /**
   * 从存储的配置创建Notion服务实例
   */
  static async createFromStorage(): Promise<NotionService | null> {
    try {
      const config = await configStorage.getConfig()
      if (!config || !config.notion.enabled) {
        return null
      }

      const apiToken = await CryptoUtils.getApiToken()
      if (!apiToken || !config.notion.databaseId) {
        return null
      }

      const service = new NotionService()
      await service.initialize({
        apiToken,
        databaseId: config.notion.databaseId,
      })

      return service
    } catch (error) {
      console.error('Failed to create Notion service from storage:', error)
      return null
    }
  }
}

// 导出单例实例
export const notionService = new NotionService()
