import { ParserRegistry } from '../src/content-scripts/parsers/registry';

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

    exportButton.addEventListener('click', () => {
      const parser = ParserRegistry.getCurrentParser();
      if (parser) {
        const conversation = parser.extractConversation();
        if (conversation) {
          console.log(`[${siteName}] Extracted conversation:`, conversation);
          // 发送到 background script 进行处理
          chrome.runtime.sendMessage({
            type: 'EXPORT_CONVERSATION',
            data: conversation,
            site: siteName
          });
        } else {
          alert(`No conversation found on this ${siteName} page`);
        }
      } else {
        alert(`No parser available for ${siteName}`);
      }
    });

    document.body.appendChild(exportButton);

    // 监听来自 popup 的消息
    chrome.runtime.onMessage.addListener((message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
      if (message.type === 'EXPORT_FROM_POPUP') {
        const parser = ParserRegistry.getCurrentParser();
        if (parser) {
          const conversation = parser.extractConversation();
          if (conversation) {
            console.log(`[${siteName}] Extracted conversation from popup:`, conversation);
            // 发送到 background script 进行处理，包含导出选项
            chrome.runtime.sendMessage({
              type: 'EXPORT_CONVERSATION',
              data: conversation,
              options: message.options,
              site: siteName
            });
            sendResponse({ success: true });
          } else {
            sendResponse({ success: false, error: `No conversation found on ${siteName} page` });
          }
        } else {
          sendResponse({ success: false, error: `No parser available for ${siteName}` });
        }
      } else if (message.type === 'EXPORT_FROM_CONTEXT_MENU') {
        const parser = ParserRegistry.getCurrentParser();
        if (parser) {
          const conversation = parser.extractConversation();
          if (conversation) {
            console.log(`[${siteName}] Extracted conversation from context menu:`, conversation);
            // 发送到 background script 进行处理
            chrome.runtime.sendMessage({
              type: 'EXPORT_CONVERSATION',
              data: conversation,
              site: siteName
            });
            sendResponse({ success: true });
          } else {
            sendResponse({ success: false, error: `No conversation found on ${siteName} page` });
          }
        } else {
          sendResponse({ success: false, error: `No parser available for ${siteName}` });
        }
      }
    });

    console.log(`Chat2Note: Initialized for ${siteName} with export button`);
  },
});
