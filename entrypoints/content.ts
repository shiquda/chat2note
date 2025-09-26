import { ChatGPTParser } from '../src/content-scripts/parsers/chatgpt';

export default defineContentScript({
  matches: ['*://chat.openai.com/*', '*://chatgpt.com/*'],
  main() {
    console.log('Chat2Note content script loaded');

    // 创建导出按钮
    const exportButton = document.createElement('button');
    exportButton.textContent = 'Export to Markdown';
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
    `;

    exportButton.addEventListener('click', () => {
      const conversation = ChatGPTParser.extractConversation();
      if (conversation) {
        console.log('Extracted conversation:', conversation);
        // 发送到 background script 进行处理
        chrome.runtime.sendMessage({
          type: 'EXPORT_CONVERSATION',
          data: conversation
        });
      } else {
        alert('No conversation found on this page');
      }
    });

    document.body.appendChild(exportButton);

    // 监听来自 popup 的消息
    chrome.runtime.onMessage.addListener((message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
      if (message.type === 'EXPORT_FROM_POPUP') {
        const conversation = ChatGPTParser.extractConversation();
        if (conversation) {
          console.log('Extracted conversation from popup:', conversation);
          // 发送到 background script 进行处理，包含导出选项
          chrome.runtime.sendMessage({
            type: 'EXPORT_CONVERSATION',
            data: conversation,
            options: message.options
          });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No conversation found' });
        }
      } else if (message.type === 'EXPORT_FROM_CONTEXT_MENU') {
        const conversation = ChatGPTParser.extractConversation();
        if (conversation) {
          console.log('Extracted conversation from context menu:', conversation);
          // 发送到 background script 进行处理
          chrome.runtime.sendMessage({
            type: 'EXPORT_CONVERSATION',
            data: conversation
          });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No conversation found' });
        }
      }
    });
  },
});
