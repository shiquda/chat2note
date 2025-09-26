import { ChatConversation } from '../src/types/chat';
import { ExportOptions } from '../src/types/export';
import { exportService } from '../src/services/export';
import { configStorage } from '../src/config/storage';

export default defineBackground(() => {
  const runtimeId = browser?.runtime?.id ?? chrome.runtime.id;
  console.log('Chat2Note background script loaded', { id: runtimeId });

  // 初始化配置存储
  configStorage.init().catch(console.error);

  // 创建右键菜单
  createContextMenus();

  // 监听右键菜单点击事件
  chrome.contextMenus.onClicked.addListener((info: chrome.contextMenus.OnClickData, tab: chrome.tabs.Tab | undefined) => {
    handleContextMenuClick(info, tab);
  });

  // 监听来自 content script 的消息
  chrome.runtime.onMessage.addListener(async (message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
    if (message.type === 'EXPORT_CONVERSATION') {
      const result = await handleExportConversation(message.data, message.options);
      sendResponse({ success: result.success, result });
    } else if (message.type === 'EXPORT_FROM_POPUP') {
      const result = await handleExportConversation(message.data, message.options);
      sendResponse({ success: result.success, result });
    }
  });

  async function handleExportConversation(
    conversation: ChatConversation,
    options?: ExportOptions
  ) {
    try {
      // 获取默认导出选项或使用传入的选项
      let exportOptions: ExportOptions;
      if (options) {
        exportOptions = options;
      } else {
        exportOptions = await exportService.getDefaultExportOptions();
      }

      // 使用导出服务进行导出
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

  // 创建右键菜单
  function createContextMenus() {
    chrome.contextMenus.create({
      id: 'chat2note-export',
      title: '保存ChatGPT对话',
      contexts: ['page'],
      documentUrlPatterns: ['*://chat.openai.com/*', '*://chatgpt.com/*']
    });
  }

  // 处理右键菜单点击事件
  async function handleContextMenuClick(info: chrome.contextMenus.OnClickData, tab: chrome.tabs.Tab | undefined) {
    if (info.menuItemId === 'chat2note-export') {
      try {
        // 检查是否在ChatGPT页面上
        if (!tab || !tab.url || (!tab.url.includes('chat.openai.com') && !tab.url.includes('chatgpt.com'))) {
          console.error('不在ChatGPT页面上');
          return;
        }

        // 向content script发送消息，要求导出对话
        const response = await chrome.tabs.sendMessage(tab.id!, { type: 'EXPORT_FROM_CONTEXT_MENU' });

        if (response && response.success) {
          console.log('右键菜单导出成功');
        } else {
          console.error('右键菜单导出失败');
        }
      } catch (error) {
        console.error('处理右键菜单点击时出错:', error);
      }
    }
  }
});
