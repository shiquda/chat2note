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

interface ListNotebooksResponse {
  notebooks?: Array<{ id: string; name?: string }>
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
      const ping = await this.request('/api/system/ping')
      if (ping.code !== 0) {
        return false
      }

      if (!this.config.notebookId) {
        return true
      }

      const notebooks = await this.request<ListNotebooksResponse>('/api/notebook/lsNotebooks')
      if (notebooks.code !== 0) {
        return false
      }

      const notebookList = notebooks.data?.notebooks ?? []
      return notebookList.some(item => item.id === this.config.notebookId)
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

    const folderPath = this.normalizeFolderPath(this.config.folderPath)
    const safeTitle = this.sanitizeFileName(conversation.title || FALLBACK_NOTE_TITLE)
    const fileName = `${safeTitle || FALLBACK_NOTE_TITLE}.md`
    const notePath = `/${folderPath ? `${folderPath}/` : ''}${fileName}`.replace(/\/{2,}/g, '/')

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
      if (folderPath) {
        await this.ensureFolder(`/${folderPath}`)
      }

      const createResponse = await this.request<CreateDocResponse>('/api/block/createDocWithMd', {
        notebook: this.config.notebookId,
        path: notePath,
        markdown: sanitizedContent,
      })

      if (createResponse.code !== 0) {
        const errorMessage = createResponse.msg || 'Failed to create document in SiYuan'
        console.error('[SiYuan] createDocWithMd failed:', createResponse)
        return {
          success: false,
          error: errorMessage,
          data: { response: createResponse },
        }
      }

      const docId = createResponse.data?.id

      if (this.config.openAfterCreate) {
        try {
          await this.request('/api/filetree/openDoc', {
            notebook: this.config.notebookId,
            path: notePath,
          })
        } catch (error) {
          console.warn('[SiYuan] Failed to open document after creation:', error)
        }
      }

      const uri = docId ? `siyuan://blocks/${docId}` : undefined

      return {
        success: true,
        message: t('notification_export_siyuan_success', [notePath]),
        notebookId: this.config.notebookId,
        notePath,
        uri,
        data: {
          notebookId: this.config.notebookId,
          notePath,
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

  private async ensureFolder(path: string): Promise<void> {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    const response = await this.request('/api/filetree/mkdirs', {
      notebook: this.config.notebookId,
      path: normalizedPath,
    })

    if (response.code !== 0) {
      console.warn('[SiYuan] Failed to ensure folder exists:', response)
    }
  }

  private async request<T = unknown>(
    endpoint: string,
    payload: Record<string, unknown> | null = {}
  ): Promise<SiyuanApiResponse<T>> {
    const url = this.normalizeApiUrl(endpoint)

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${this.config.apiToken}`,
      },
      body: payload ? JSON.stringify(payload) : '{}',
    })

    if (!response.ok) {
      throw new Error(`SiYuan API request failed with status ${response.status}`)
    }

    return (await response.json()) as SiyuanApiResponse<T>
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
