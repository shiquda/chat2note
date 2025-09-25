import { ChatMessage, ChatConversation } from '../../types/chat';

export class ChatGPTParser {
  static extractConversation(): ChatConversation | null {
    try {
      console.log('Chat2Note: Starting to extract conversation...');

      // 获取对话标题 - 尝试多种选择器
      const titleSelectors = [
        'h1.text-3xl',
        'h1',
        '[data-testid="chat-title"]',
        '.text-xl.font-semibold',
        '.text-lg.font-medium',
        'title'
      ];

      let title = 'Untitled Chat';
      for (const selector of titleSelectors) {
        const titleElement = document.querySelector(selector);
        if (titleElement?.textContent?.trim()) {
          title = titleElement.textContent.trim();
          console.log('Chat2Note: Found title:', title);
          break;
        }
      }

      // 基于实际HTML结构获取对话轮次
      const conversationTurns = document.querySelectorAll('article[data-testid^="conversation-turn-"]');
      console.log(`Chat2Note: Found ${conversationTurns.length} conversation turns`);

      if (conversationTurns.length === 0) {
        console.log('Chat2Note: No conversation turns found');
        return null;
      }

      const messages = this.extractMessagesFromConversationTurns(conversationTurns);

      if (messages.length === 0) {
        console.log('Chat2Note: No messages extracted from conversation turns');
        return null;
      }

      console.log('Chat2Note: Successfully extracted conversation:', { title, messagesCount: messages.length });

      return {
        id: `conv_${Date.now()}`,
        title,
        messages,
        url: window.location.href,
        extractedAt: Date.now()
      };
    } catch (error) {
      console.error('Chat2Note: Error extracting conversation:', error);
      return null;
    }
  }

  private static extractMessagesFromConversationTurns(turns: NodeListOf<Element>): ChatMessage[] {
    const messages: ChatMessage[] = [];

    turns.forEach((turn, index) => {
      try {
        // 查找带有 data-message-author-role 属性的元素
        const messageElement = turn.querySelector('[data-message-author-role]');
        if (!messageElement) {
          console.log(`Chat2Note: No message element found in turn ${index}`);
          return;
        }

        const role = messageElement.getAttribute('data-message-author-role') as 'user' | 'assistant';
        if (!role || (role !== 'user' && role !== 'assistant')) {
          console.log(`Chat2Note: Invalid role found in turn ${index}:`, role);
          return;
        }

        // 提取消息内容 - 查找包含实际文本内容的元素
        const contentElement = turn.querySelector('.whitespace-pre-wrap, .markdown, .prose');
        if (!contentElement) {
          console.log(`Chat2Note: No content element found in turn ${index}`);
          return;
        }

        const content = this.extractTextContent(contentElement);
        console.log(`Chat2Note: Raw content from turn ${index}:`, content.substring(0, 200));

        if (!content.trim()) {
          console.log(`Chat2Note: Empty content in turn ${index}`);
          return;
        }

        const finalContent = content.trim();
        messages.push({
          id: `msg_${index}_${Date.now()}`,
          content: finalContent,
          role,
          timestamp: Date.now()
        });

        console.log(`Chat2Note: Extracted ${role} message from turn ${index}, length: ${finalContent.length}`);
      } catch (error) {
        console.warn(`Chat2Note: Error processing conversation turn ${index}:`, error);
      }
    });

    return messages;
  }

  private static extractTextContent(element: Element): string {
    // 移除不需要的元素
    const clone = element.cloneNode(true) as Element;

    // 移除按钮、输入框等交互元素
    const unwantedSelectors = ['button', 'input', 'textarea', 'select', '[role="button"]'];
    unwantedSelectors.forEach(selector => {
      const elements = clone.querySelectorAll(selector);
      elements.forEach(el => el.remove());
    });

    // 处理代码块 - 保持原有的格式化逻辑
    const codeBlocks = clone.querySelectorAll('pre, code');
    codeBlocks.forEach(block => {
      const pre = block.closest('pre');
      if (pre) {
        pre.textContent = `\n\`\`\`\n${block.textContent?.trim() || ''}\n\`\`\`\n`;
      } else {
        block.textContent = `\`${block.textContent?.trim() || ''}\``;
      }
    });

    // 获取原始文本内容
    let text = clone.textContent || '';

    // 更温和的文本清理 - 保留中文字符和格式
    text = text
      .replace(/[ \t]+/g, ' ')  // 合并空格和制表符
      .replace(/\n\s*\n/g, '\n\n')  // 合并多个换行
      .replace(/^\s+|\s+$/g, '');  // 移除首尾空白

    return text;
  }

  static isChatGPTPage(): boolean {
    return window.location.hostname === 'chat.openai.com' ||
           window.location.hostname === 'chatgpt.com';
  }
}