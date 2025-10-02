import type { ChatConversation } from '../../types/chat'
import type { ExportOptions } from '../../types/export'
import type { MessageSelectionManager } from '../ui/selection-manager'
import { notificationBoard } from '../../services/notification-board'
import t from '../../i18n'

/**
 * Export handler for managing conversation export flow
 */
export class ExportHandler {
  private selectionManager: MessageSelectionManager
  private cachedDefaultOptions: ExportOptions
  private siteName: string
  private getConversation: () => Promise<{ conversation: ChatConversation | null; error?: string }>

  constructor(
    selectionManager: MessageSelectionManager,
    cachedDefaultOptions: ExportOptions,
    siteName: string,
    getConversation: () => Promise<{ conversation: ChatConversation | null; error?: string }>
  ) {
    this.selectionManager = selectionManager
    this.cachedDefaultOptions = cachedDefaultOptions
    this.siteName = siteName
    this.getConversation = getConversation
  }

  /**
   * Prepare export payload with conversation data and options
   */
  async prepareExportPayload(overrides?: Partial<ExportOptions>): Promise<
    | {
        payload: { conversation: ChatConversation; options: ExportOptions }
        error?: undefined
      }
    | { payload?: undefined; error: string }
  > {
    const resolvedScope = overrides?.scope ?? this.selectionManager.getScope()
    this.selectionManager.setScope(resolvedScope)

    const { conversation, error } = await this.getConversation()
    if (!conversation) {
      return { error: error ?? 'No conversation available' }
    }

    let conversationToExport = conversation
    if (resolvedScope === 'selected') {
      // In "selected only" mode, use selected messages or return error
      if (!this.selectionManager.hasSelection()) {
        const message = '请选择至少一条消息后再导出'
        notificationBoard.info(message)
        return { error: message }
      }
      conversationToExport = this.selectionManager.filterConversation(conversation)
      if (!conversationToExport.messages.length) {
        const message = '选中的消息无法导出,请重新选择'
        notificationBoard.error(message)
        return { error: message }
      }
    }

    const resolvedOptions: ExportOptions = {
      ...this.cachedDefaultOptions,
      scope: resolvedScope,
      ...overrides,
    }

    if (resolvedOptions.target === 'obsidian') {
      resolvedOptions.format = 'markdown'
    }

    if (typeof resolvedOptions.includeMetadata !== 'boolean') {
      resolvedOptions.includeMetadata = this.cachedDefaultOptions.includeMetadata ?? true
    }

    return {
      payload: {
        conversation: conversationToExport,
        options: resolvedOptions,
      },
    }
  }

  /**
   * Send export request to background script
   */
  async sendExportRequest(conversation: ChatConversation, options: ExportOptions) {
    return chrome.runtime.sendMessage({
      type: 'EXPORT_CONVERSATION',
      data: conversation,
      options,
      site: this.siteName,
    })
  }

  /**
   * Handle export response and show notification
   */
  handleExportResponse(
    response: any,
    progressNotice: ReturnType<typeof notificationBoard.progress>
  ) {
    if (response?.success) {
      const message = response.result?.message ?? 'Conversation exported successfully'
      progressNotice.success(message)
    } else {
      const errorMessage = response?.result?.error ?? t('notification_export_failed')
      progressNotice.error(errorMessage, { dismissible: true })
    }
  }

  /**
   * Handle export error and show notification
   */
  handleExportError(error: unknown, progressNotice: ReturnType<typeof notificationBoard.progress>) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    progressNotice.error(t('notification_export_failed') + ': ' + message, {
      dismissible: true,
    })
  }
}
