import { ChatConversation } from '../src/types/chat';
import { ExportOptions } from '../src/types/export';
import { exportService } from '../src/services/export';
import { configStorage } from '../src/config/storage';

export default defineBackground(() => {
  const runtimeId = browser?.runtime?.id ?? chrome.runtime.id;
  console.log('Chat2Note background script loaded', { id: runtimeId });

  // Initialize configuration storage
  configStorage.init().catch(console.error);

  // Create the context menus
  createContextMenus();

  // Listen for context menu clicks
  chrome.contextMenus.onClicked.addListener((info: chrome.contextMenus.OnClickData, tab: chrome.tabs.Tab | undefined) => {
    handleContextMenuClick(info, tab);
  });

  // Listen for messages from the content script
  chrome.runtime.onMessage.addListener((message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
    if (message.type === 'EXPORT_CONVERSATION' || message.type === 'EXPORT_FROM_POPUP') {
      (async () => {
        try {
          const result = await handleExportConversation(message.data, message.options);
          sendResponse({ success: result.success, result });
        } catch (error) {
          const messageText = error instanceof Error ? error.message : 'Unknown error occurred';
          sendResponse({ success: false, result: { success: false, error: messageText } });
        }
      })();
      return true;
    }

    if (message.type === 'GET_DEFAULT_EXPORT_OPTIONS') {
      (async () => {
        try {
          const options = await exportService.getDefaultExportOptions();
          sendResponse({ success: true, result: options });
        } catch (error) {
          const messageText = error instanceof Error ? error.message : 'Unknown error occurred';
          sendResponse({ success: false, result: { success: false, error: messageText } });
        }
      })();
      return true;
    }
    return false;
  });

  async function handleExportConversation(
    conversation: ChatConversation,
    options?: ExportOptions
  ) {
    try {
      // Use provided export options or fall back to defaults
      let exportOptions: ExportOptions;
      if (options) {
        exportOptions = options;
      } else {
        exportOptions = await exportService.getDefaultExportOptions();
      }

      // Export the conversation
      const result = await exportService.exportConversation(conversation, exportOptions);

      if (result.success) {
        console.log('Conversation exported successfully:', result);
      } else {
        console.error('Export failed:', result.error);
      }

      return result;
    } catch (error) {
      console.error('Error in handleExportConversation:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  // Create context menu entries
  function createContextMenus() {
    chrome.contextMenus.create({
      id: 'chat2note-export',
      title: 'Save ChatGPT conversation',
      contexts: ['page'],
      documentUrlPatterns: ['*://chat.openai.com/*', '*://chatgpt.com/*']
    });
  }

  // Handle context menu clicks
  async function handleContextMenuClick(info: chrome.contextMenus.OnClickData, tab: chrome.tabs.Tab | undefined) {
    if (info.menuItemId === 'chat2note-export') {
      try {
        // Ensure we are on a ChatGPT page
        if (!tab || !tab.url || (!tab.url.includes('chat.openai.com') && !tab.url.includes('chatgpt.com'))) {
          console.error('Not on a ChatGPT page');
          return;
        }

        // Ask the content script to export the conversation
        const response = await chrome.tabs.sendMessage(tab.id!, { type: 'EXPORT_FROM_CONTEXT_MENU' });

        if (response && response.success) {
          console.log('Context menu export succeeded');
        } else {
          console.error('Context menu export failed');
        }
      } catch (error) {
        console.error('Error handling context menu click:', error);
      }
    }
  }
});
