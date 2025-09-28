import { ChatConversation } from '../src/types/chat'
import { ExportOptions } from '../src/types/export'
import { exportService } from '../src/services/export'
import { configStorage } from '../src/config/storage'

export default defineBackground(() => {
  const runtimeId = browser?.runtime?.id ?? chrome.runtime.id
  console.log('Chat2Note background script loaded', { id: runtimeId })

  // Initialize configuration storage
  configStorage.init().catch(console.error)

  // Create the context menus
  createContextMenus()

  // Listen for context menu clicks
  chrome.contextMenus.onClicked.addListener(
    (info: chrome.contextMenus.OnClickData, tab: chrome.tabs.Tab | undefined) => {
      handleContextMenuClick(info, tab)
    }
  )

  // Listen for messages from the content script
  chrome.runtime.onMessage.addListener(
    (message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
      if (message.type === 'EXPORT_CONVERSATION' || message.type === 'EXPORT_FROM_POPUP') {
        ;(async () => {
          try {
            const result = await handleExportConversation(message.data, message.options, sender)
            sendResponse({ success: result.success, result })
          } catch (error) {
            const messageText = error instanceof Error ? error.message : 'Unknown error occurred'
            sendResponse({ success: false, result: { success: false, error: messageText } })
          }
        })()
        return true
      }

      if (message.type === 'GET_DEFAULT_EXPORT_OPTIONS') {
        ;(async () => {
          try {
            const options = await exportService.getDefaultExportOptions()
            sendResponse({ success: true, result: options })
          } catch (error) {
            const messageText = error instanceof Error ? error.message : 'Unknown error occurred'
            sendResponse({ success: false, result: { success: false, error: messageText } })
          }
        })()
        return true
      }
      return false
    }
  )

  async function handleExportConversation(
    conversation: ChatConversation,
    options?: ExportOptions,
    sender?: chrome.runtime.MessageSender
  ) {
    try {
      // Use provided export options or fall back to defaults
      let exportOptions: ExportOptions
      if (options) {
        exportOptions = options
      } else {
        exportOptions = await exportService.getDefaultExportOptions()
      }

      // Export the conversation
      const result = await exportService.exportConversation(conversation, exportOptions)

      // Special handling for clipboard export - needs content script
      if (result.success && result.data?.requiresContentScript && sender?.tab?.id) {
        try {
          // Send the content back to content script for clipboard operations
          const clipboardResponse = await chrome.tabs.sendMessage(sender.tab.id, {
            type: 'HANDLE_CLIPBOARD_EXPORT',
            content: result.data.content,
          })

          if (clipboardResponse?.success) {
            return {
              success: true,
              message: 'Conversation copied to clipboard successfully',
              contentLength: result.data.contentLength,
              data: { contentLength: result.data.contentLength },
            }
          } else {
            return {
              success: false,
              error: clipboardResponse?.error || 'Failed to copy to clipboard in content script',
            }
          }
        } catch (error) {
          return {
            success: false,
            error:
              error instanceof Error
                ? error.message
                : 'Failed to communicate with content script for clipboard operation',
          }
        }
      }

      if (result.success) {
        console.log('Conversation exported successfully:', result)
      } else {
        console.error('Export failed:', result.error)
      }

      return result
    } catch (error) {
      console.error('Error in handleExportConversation:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      }
    }
  }

  // Create context menu entries
  const SUPPORTED_CONTEXT_PATTERNS = [
    '*://chat.openai.com/*',
    '*://chatgpt.com/*',
    '*://claude.ai/*',
    '*://chat.deepseek.com/*',
  ]

  function createContextMenus() {
    chrome.contextMenus.create({
      id: 'chat2note-export',
      title: 'Save chat conversation',
      contexts: ['page'],
      documentUrlPatterns: SUPPORTED_CONTEXT_PATTERNS,
    })
  }

  // Handle context menu clicks
  async function handleContextMenuClick(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab | undefined
  ) {
    if (info.menuItemId === 'chat2note-export') {
      try {
        // Ensure we are on a supported chat page
        if (
          !tab ||
          !tab.url ||
          !SUPPORTED_CONTEXT_PATTERNS.some(pattern => matchUrlPattern(tab.url!, pattern))
        ) {
          console.error('Not on a supported chat page')
          return
        }

        // Ask the content script to export the conversation
        const response = await chrome.tabs.sendMessage(tab.id!, {
          type: 'EXPORT_FROM_CONTEXT_MENU',
        })

        if (response && response.success) {
          console.log('Context menu export succeeded')
        } else {
          console.error('Context menu export failed')
        }
      } catch (error) {
        console.error('Error handling context menu click:', error)
      }
    }
  }
})

function matchUrlPattern(url: string, pattern: string): boolean {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  const regex = new RegExp(`^${escaped}$`)
  return regex.test(url)
}
