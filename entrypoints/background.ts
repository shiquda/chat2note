import { ChatConversation, ExportOptions } from './src/types/chat';

export default defineBackground(() => {
  console.log('Chat2Note background script loaded', { id: browser.runtime.id });

  // 监听来自 content script 的消息
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'EXPORT_CONVERSATION') {
      handleExportConversation(message.data);
      sendResponse({ success: true });
    }
  });

  async function handleExportConversation(conversation: ChatConversation) {
    try {
      // 生成 Markdown 内容
      const markdown = generateMarkdown(conversation);

      // 下载文件
      await downloadFile({
        filename: `${conversation.title.replace(/[^a-zA-Z0-9\s]/g, '_').replace(/\s+/g, '_')}.md`,
        content: markdown,
        mimeType: 'text/markdown'
      });

      console.log('Conversation exported successfully');
    } catch (error) {
      console.error('Error exporting conversation:', error);
    }
  }

  function generateMarkdown(conversation: ChatConversation): string {
    let markdown = `# ${conversation.title}\n\n`;
    markdown += `**Extracted from:** ${conversation.url}\n`;
    markdown += `**Exported at:** ${new Date(conversation.extractedAt).toLocaleString()}\n\n`;
    markdown += `---\n\n`;

    conversation.messages.forEach((message) => {
      const role = message.role === 'user' ? 'User' : 'Assistant';
      markdown += `## ${role}\n\n`;
      markdown += `${message.content}\n\n`;
    });

    return markdown;
  }

  async function downloadFile(options: {
    filename: string;
    content: string;
    mimeType: string;
  }) {
    // 简单清理文件名，保留中文字符
    const cleanFilename = options.filename
      .replace(/[\\/:*?"<>|]/g, '_') // 只移除文件系统不允许的字符
      .replace(/\s+/g, '_')
      .slice(0, 50);

    // 确保 .md 扩展名
    const finalFilename = cleanFilename.endsWith('.md') ? cleanFilename : `${cleanFilename}.md`;

    console.log('Downloading file:', finalFilename);

    // 创建 Blob
    const blob = new Blob([options.content], { type: options.mimeType });
    const url = URL.createObjectURL(blob);

    // 直接使用 chrome.downloads API
    await chrome.downloads.download({
      url: url,
      filename: finalFilename,
      saveAs: false
    });

    // 简单清理
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
});
