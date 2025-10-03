import { ChatConversation } from '../types/chat'
import { SiyuanConfig } from '../types/config'
import { ExportOptions, SiyuanExportResult } from '../types/export'
import { configStorage } from '../config/storage'
import { generateConversationMarkdown } from '../utils/markdown'
import { resolvePlatformLabel } from '../utils/platform'
import t from '../i18n'

const FALLBACK_NOTE_TITLE = 'Chat2Note Export'

interface SiyuanApiResponse<T = unknown> {
  code: number
  msg?: string
  data?: T
}

interface CreateDocResponse {
  id?: string
  path?: string
}

export class SiyuanService {
  private constructor(private readonly config: SiyuanConfig) {}

  static async createFromStorage(): Promise<SiyuanService | null> {
    const appConfig = await configStorage.getConfig()
    if (!appConfig?.siyuan || !appConfig.siyuan.enabled) {
      return null
    }

    const { apiUrl, apiToken, notebookId } = appConfig.siyuan
    if (!apiUrl?.trim() || !apiToken?.trim() || !notebookId?.trim()) {
      return null
    }

    return new SiyuanService({
      ...appConfig.siyuan,
      apiUrl: apiUrl.trim(),
      apiToken: apiToken.trim(),
      notebookId: notebookId.trim(),
      folderPath: appConfig.siyuan.folderPath?.trim() ?? '',
    })
  }

  static create(config: SiyuanConfig): SiyuanService {
    return new SiyuanService({
      ...config,
      apiUrl: config.apiUrl?.trim() ?? '',
      apiToken: config.apiToken?.trim() ?? '',
      notebookId: config.notebookId?.trim() ?? '',
      folderPath: config.folderPath?.trim() ?? '',
    })
  }

  async testConnection(): Promise<boolean> {
    try {
      console.log('[SiYuan] Testing connection to:', this.config.apiUrl)

      if (!this.config.apiUrl) {
        console.error('[SiYuan] API URL is not configured')
        return false
      }

      // 使用用户提供的curl格式测试打开notebook
      const openNotebookUrl = `${this.config.apiUrl}/api/notebook/openNotebook`
      console.log('[SiYuan] Testing openNotebook with ID:', this.config.notebookId)

      try {
        const response = await fetch(openNotebookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notebook: this.config.notebookId }),
        })

        console.log('[SiYuan] openNotebook response status:', response.status)
        const responseText = await response.text()
        console.log('[SiYuan] openNotebook response:', responseText.substring(0, 200))

        if (response.ok && responseText.trim()) {
          console.log('[SiYuan] ✓ Successfully accessed notebook!')

          // 尝试解析JSON响应
          try {
            const parsed = JSON.parse(responseText)
            console.log('[SiYuan] Parsed response:', parsed)

            // 检查返回码是否符合文档格式
            if (parsed.code === 0) {
              console.log('[SiYuan] ✓ API response format is correct (code: 0)')
              return true
            } else {
              console.error('[SiYuan] API returned error code:', parsed.code)
              console.error('[SiYuan] Error message:', parsed.msg)
              return false
            }
          } catch (parseError) {
            console.log(
              '[SiYuan] Failed to parse JSON response:',
              parseError instanceof Error ? parseError.message : parseError
            )
            console.log('[SiYuan] Raw response:', responseText)
            return false
          }
        } else {
          console.error('[SiYuan] Failed to open notebook - HTTP status:', response.status)
          return false
        }
      } catch (error) {
        console.error('[SiYuan] openNotebook test failed:', error)
        return false
      }
    } catch (error) {
      console.error('[SiYuan] Connection test failed:', error)
      return false
    }
  }

  async exportConversation(
    conversation: ChatConversation,
    options: Pick<ExportOptions, 'includeMetadata' | 'format'>
  ): Promise<SiyuanExportResult> {
    if (options.format && options.format !== 'markdown') {
      return {
        success: false,
        error: t('siyuan_format_required'),
      }
    }

    if (!this.config.apiUrl || !this.config.apiToken || !this.config.notebookId) {
      return {
        success: false,
        error: t('notification_siyuan_not_configured'),
      }
    }

    // 处理路径：如果用户未提供folderPath，则默认使用"Chat2Note"
    const folderPath = this.normalizeFolderPath(this.config.folderPath) || 'Chat2Note'
    const safeTitle = this.sanitizeFileName(conversation.title || FALLBACK_NOTE_TITLE)
    const fileName = `${safeTitle || FALLBACK_NOTE_TITLE}.md`
    const path = `/${folderPath}/${fileName}`.replace(/\/{2,}/g, '/')

    const platformLabel = resolvePlatformLabel(conversation)
    const frontmatterLines = [
      `title: "${this.escapeYaml(conversation.title || FALLBACK_NOTE_TITLE)}"`,
      `source: "${this.escapeYaml(conversation.url)}"`,
      `platform: "${this.escapeYaml(platformLabel)}"`,
      `exported_at: ${new Date().toISOString()}`,
    ]
    const frontmatter = `---\n${frontmatterLines.join('\n')}\n---\n\n`
    const markdownBody = generateConversationMarkdown(conversation, options.includeMetadata ?? true)
    const fullContent = `${frontmatter}${markdownBody}`

    const sanitizedContent = fullContent
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')

    try {
      // 使用正确的API接口创建文档
      const createUrl = `${this.config.apiUrl}/api/filetree/createDocWithMd`
      const createResponse = await fetch(createUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Token ${this.config.apiToken}`,
        },
        body: JSON.stringify({
          notebook: this.config.notebookId,
          path: path,
          markdown: sanitizedContent,
        }),
      })

      if (!createResponse.ok) {
        throw new Error(`SiYuan createDocWithMd API failed with status ${createResponse.status}`)
      }

      const responseText = await createResponse.text()
      if (!responseText.trim()) {
        throw new Error('SiYuan createDocWithMd API returned empty response')
      }

      const createResponseParsed = JSON.parse(responseText) as SiyuanApiResponse<CreateDocResponse>

      if (createResponseParsed.code !== 0) {
        const errorMessage = createResponseParsed.msg || 'Failed to create document in SiYuan'
        console.error('[SiYuan] createDocWithMd failed:', createResponseParsed)
        return {
          success: false,
          error: errorMessage,
          data: { response: createResponseParsed },
        }
      }

      const docId = createResponseParsed.data?.id

      if (this.config.openAfterCreate) {
        try {
          await this.request('/api/filetree/openDoc', {
            notebook: this.config.notebookId,
            path: path,
          })
        } catch (error) {
          console.warn('[SiYuan] Failed to open document after creation:', error)
        }
      }

      const uri = docId ? `siyuan://blocks/${docId}` : undefined

      return {
        success: true,
        message: t('notification_export_siyuan_success', [path]),
        notebookId: this.config.notebookId,
        notePath: path,
        uri,
        data: {
          notebookId: this.config.notebookId,
          notePath: path,
          uri,
          docId,
          openAfterCreate: this.config.openAfterCreate,
        },
      }
    } catch (error) {
      console.error('[SiYuan] Export failed:', error)
      const message = error instanceof Error ? error.message : 'Unknown SiYuan export error'
      return {
        success: false,
        error: message,
      }
    }
  }

  private async request<T = unknown>(
    endpoint: string,
    payload: Record<string, unknown> | null = {}
  ): Promise<SiyuanApiResponse<T>> {
    const url = this.normalizeApiUrl(endpoint)

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    // SiYuan API uses token-based authentication
    if (this.config.apiToken) {
      headers['Authorization'] = `token ${this.config.apiToken}`
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: payload ? JSON.stringify(payload) : '{}',
    })

    if (!response.ok) {
      throw new Error(`SiYuan API request failed with status ${response.status}`)
    }

    const responseText = await response.text()

    if (!responseText || responseText.trim() === '') {
      throw new Error('SiYuan API returned empty response')
    }

    try {
      return JSON.parse(responseText) as SiyuanApiResponse<T>
    } catch {
      throw new Error(`SiYuan API returned invalid JSON: ${responseText}`)
    }
  }

  private normalizeApiUrl(endpoint: string): string {
    const base = this.config.apiUrl.replace(/\/+$/, '')
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
    return `${base}${path}`
  }

  private normalizeFolderPath(folderPath: string | undefined): string {
    if (!folderPath) return ''
    return folderPath
      .replace(/\\/g, '/')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\/+/, '')
      .replace(/\/+$/, '')
  }

  private sanitizeFileName(value: string): string {
    return value
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80)
  }

  private escapeYaml(value: string): string {
    return value.replace(/"/g, '\\"')
  }
}
