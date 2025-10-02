import { ChatConversation } from '../types/chat'
import { ObsidianConfig } from '../types/config'
import { ExportOptions, ObsidianExportResult } from '../types/export'
import { configStorage } from '../config/storage'
import { generateConversationMarkdown } from '../utils/markdown'
import { resolvePlatformLabel } from '../utils/platform'
import t from '../i18n'

const MAX_OBSIDIAN_URI_LENGTH = 180000
const FALLBACK_NOTE_TITLE = 'Chat2Note Export'

function escapeYaml(value: string): string {
  return value.replace(/"/g, '\\"')
}

function sanitizeFileName(value: string): string {
  return value
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

function normalizeFolderPath(folderPath: string): string {
  if (!folderPath) return ''
  return folderPath.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
}

async function openUri(uri: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    try {
      chrome.tabs.create({ url: uri, active: false }, () => {
        const lastError = chrome.runtime.lastError
        if (lastError) {
          reject(new Error(lastError.message))
        } else {
          resolve()
        }
      })
    } catch (error) {
      reject(error instanceof Error ? error : new Error('Failed to open Obsidian link'))
    }
  })
}

export class ObsidianService {
  private constructor(private readonly config: ObsidianConfig) {}

  static async createFromStorage(): Promise<ObsidianService | null> {
    const config = await configStorage.getConfig()
    if (!config?.obsidian || !config.obsidian.enabled) {
      return null
    }

    if (!config.obsidian.vaultName.trim()) {
      return null
    }

    return new ObsidianService(config.obsidian)
  }

  async exportConversation(
    conversation: ChatConversation,
    options: Pick<ExportOptions, 'includeMetadata' | 'format'> = {
      includeMetadata: true,
      format: 'markdown',
    }
  ): Promise<ObsidianExportResult> {
    if (!this.config.strictMarkdown && options.format && options.format !== 'markdown') {
      return {
        success: false,
        error: t('obsidian_format_required'),
        vault: this.config.vaultName,
      }
    }

    const folderPath = normalizeFolderPath(this.config.folderPath)
    const safeTitle = sanitizeFileName(conversation.title || FALLBACK_NOTE_TITLE)
    const fileName = `${safeTitle || FALLBACK_NOTE_TITLE}.md`
    const notePath = folderPath ? `${folderPath}/${fileName}` : fileName

    const platformLabel = resolvePlatformLabel(conversation)
    const frontmatterLines = [
      `title: "${escapeYaml(conversation.title || FALLBACK_NOTE_TITLE)}"`,
      `source: "${escapeYaml(conversation.url)}"`,
      `platform: "${escapeYaml(platformLabel)}"`,
      `exported_at: ${new Date().toISOString()}`,
    ]
    const frontmatter = `---\n${frontmatterLines.join('\n')}\n---\n\n`

    const markdownBody = generateConversationMarkdown(conversation, options.includeMetadata ?? true)
    const content = `${frontmatter}${markdownBody}`
    const encodedContent = encodeURIComponent(content)

    const obsidianUri =
      `obsidian://new?vault=${encodeURIComponent(this.config.vaultName.trim())}` +
      `&file=${encodeURIComponent(notePath)}` +
      `&content=${encodedContent}`

    if (obsidianUri.length > MAX_OBSIDIAN_URI_LENGTH) {
      return {
        success: false,
        error: t('notification_obsidian_uri_too_long'),
        vault: this.config.vaultName,
        notePath,
        data: { contentLength: content.length },
      }
    }

    const openedUris: string[] = []

    if (this.config.openMode !== 'none') {
      try {
        await openUri(obsidianUri)
        openedUris.push(obsidianUri)

        if (this.config.openMode === 'vault') {
          const openVaultUri = `obsidian://open?vault=${encodeURIComponent(
            this.config.vaultName.trim()
          )}`
          await openUri(openVaultUri)
          openedUris.push(openVaultUri)
        }
      } catch (error) {
        return {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : 'Failed to open Obsidian application via obsidian:// URI',
          vault: this.config.vaultName,
          notePath,
        }
      }
    }

    return {
      success: true,
      message: t('notification_export_obsidian_success', [notePath]),
      vault: this.config.vaultName,
      notePath,
      openedUris,
      uri: obsidianUri,
      pageUrl: this.config.openMode === 'none' ? obsidianUri : undefined,
      data: {
        contentLength: content.length,
        uri: obsidianUri,
        notePath,
        vault: this.config.vaultName,
      },
    }
  }
}
