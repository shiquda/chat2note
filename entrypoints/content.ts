import { ParserRegistry } from '../src/content-scripts/parsers/registry';
import { notificationBoard } from '../src/services/notification-board';

export default defineContentScript({
  matches: ['*://chat.openai.com/*', '*://chatgpt.com/*', '*://chat.deepseek.com/*'],
  main() {
    console.log('Chat2Note content script loaded');

    // 检查当前页面是否被支持
    if (!ParserRegistry.isCurrentPageSupported()) {
      console.log('Chat2Note: Current page is not supported');
      return;
    }

    const siteName = ParserRegistry.getCurrentSiteName();
    console.log(`Chat2Note: Detected ${siteName} page`);

    // 创建导出按钮
    const exportButton = document.createElement('button');
    exportButton.textContent = `Export to Markdown (${siteName})`;
    exportButton.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 9999;
      padding: 10px 20px;
      background: #10b981;
      color: white;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-weight: bold;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      transition: background-color 0.2s;
    `;

    exportButton.addEventListener('mouseenter', () => {
      exportButton.style.background = '#059669';
    });

    exportButton.addEventListener('mouseleave', () => {
      exportButton.style.background = '#10b981';
    });

    exportButton.addEventListener('click', async () => {
      const parser = ParserRegistry.getCurrentParser();
      if (!parser) {
        notificationBoard.error('No parser available for ' + siteName);
        return;
      }

      const conversation = await parser.extractConversation();
      if (!conversation) {
        notificationBoard.error('No conversation found on this ' + siteName + ' page');
        return;
      }

      console.log('[' + siteName + '] Extracted conversation:', conversation);
      const progressNotice = notificationBoard.progress('Exporting conversation from ' + siteName + '...');

      try {
        const response = await chrome.runtime.sendMessage({
          type: 'EXPORT_CONVERSATION',
          data: conversation,
          site: siteName
        });

        if (response?.success) {
          const message = response.result?.message ?? 'Conversation exported successfully';
          const linkOptions = response.result?.pageUrl
            ? { link: { label: 'View in Notion', href: response.result.pageUrl } }
            : undefined;
          progressNotice.success(message, linkOptions);
        } else {
          const errorMessage = response?.result?.error ?? 'Export failed';
          progressNotice.error(errorMessage, { dismissible: true });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        progressNotice.error('Export failed: ' + message, { dismissible: true });
      }
    });

    document.body.appendChild(exportButton);

    // 监听来自 popup 的消息
    chrome.runtime.onMessage.addListener((message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
      const handleRequest = async (options?: any) => {
        const parser = ParserRegistry.getCurrentParser();
        if (!parser) {
          const errorMessage = 'No parser available for ' + siteName;
          notificationBoard.error(errorMessage);
          sendResponse({ success: false, error: errorMessage });
          return;
        }

        const conversation = await parser.extractConversation();
        if (!conversation) {
          const errorMessage = 'No conversation found on ' + siteName + ' page';
          notificationBoard.error(errorMessage);
          sendResponse({ success: false, error: errorMessage });
          return;
        }

        try {
          const response = await chrome.runtime.sendMessage({
            type: 'EXPORT_CONVERSATION',
            data: conversation,
            options,
            site: siteName
          });
          sendResponse(response);
        } catch (error) {
          const messageText = error instanceof Error ? error.message : 'Unknown error';
          notificationBoard.error('Export failed: ' + messageText);
          sendResponse({ success: false, error: messageText });
        }
      };

      if (message.type === 'EXPORT_FROM_POPUP') {
        handleRequest(message.options);
        return true;
      }

      if (message.type === 'EXPORT_FROM_CONTEXT_MENU') {
        handleRequest();
        return true;
      }

      return false;
    });

    console.log(`Chat2Note: Initialized for ${siteName} with export button`);
  },
});
