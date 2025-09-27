import { BaseParser } from './base';
import { SiteConfig } from './interface';
import { ChatMessage, ChatConversation } from '../../types/chat';

export class DeepSeekParser extends BaseParser {
  private static config: SiteConfig = {
    name: 'DeepSeek',
    hostnames: ['chat.deepseek.com'],
    titleSelectors: [
      'title',
      'h1',
      '[class*="title"]',
      '[class*="heading"]'
    ],
    messageContainerSelectors: [
      '[class*="message"]',
      '[class*="conversation"]',
      'div[role="presentation"]',
      'div[class*="chat"]'
    ],
    userMessageSelectors: [
      '[data-role="user"]',
      '[class*="user"]',
      '[data-message-author-role="user"]'
    ],
    assistantMessageSelectors: [
      '[data-role="assistant"]',
      '[class*="assistant"]',
      '[data-message-author-role="assistant"]',
      '[class*="ai"]'
    ],
    contentSelectors: [
      '[class*="content"]',
      '[class*="text"]',
      'p',
      'div[class*="markdown"]',
      '[class*="prose"]'
    ]
  };

  constructor() {
    super(DeepSeekParser.config);
  }

  extractConversation(): ChatConversation | null {
    try {
      console.log('[DeepSeek] Starting to extract conversation...');

      // 基于DeepSeek的实际DOM结构获取消息
      const messages = this.extractDeepSeekMessages();
      console.log(`[DeepSeek] Extracted ${messages.length} messages`);

      if (messages.length === 0) {
        console.log('[DeepSeek] No messages found');
        return null;
      }

      const conversation = this.createConversation(messages);
      console.log('[DeepSeek] Successfully extracted conversation:', {
        title: conversation.title,
        messagesCount: messages.length
      });

      return conversation;
    } catch (error) {
      console.error('[DeepSeek] Error extracting conversation:', error);
      return null;
    }
  }

  /**
   * 专门为DeepSeek设计的消息提取逻辑
   */
  private extractDeepSeekMessages(): ChatMessage[] {
    const messages: ChatMessage[] = [];

    // 尝试多种DeepSeek可能的消息容器选择器
    const containerSelectors = [
      // DeepSeek可能的消息容器结构
      '[class*="message"]',
      '[class*="chat"] > div',
      'div[role="presentation"]',
      '[class*="conversation"] > div'
    ];

    for (const selector of containerSelectors) {
      const containers = document.querySelectorAll(selector);
      console.log(`[DeepSeek] Trying selector "${selector}": found ${containers.length} containers`);

      if (containers.length > 0) {
        const extractedMessages = this.extractMessagesFromContainers(containers);
        if (extractedMessages.length > 0) {
          messages.push(...extractedMessages);
          break;
        }
      }
    }

    return messages;
  }

  /**
   * 从容器中提取消息（重写基类方法以适配DeepSeek）
   */
  private extractMessagesFromContainers(containers: NodeListOf<Element>): ChatMessage[] {
    const messages: ChatMessage[] = [];
    const seen = new Set<Element>();

    containers.forEach((container, containerIndex) => {
      try {
        const messageElements: Element[] = container.matches('.ds-message')
          ? [container]
          : Array.from(container.querySelectorAll('.ds-message'));

        messageElements.forEach((messageElement, messageIndex) => {
          if (seen.has(messageElement)) {
            return;
          }
          seen.add(messageElement);

          const role = this.detectDeepSeekMessageRole(messageElement);
          if (!role) {
            return;
          }

          const content = this.extractDeepSeekMessageContent(messageElement);
          if (!content.trim()) {
            return;
          }

          messages.push({
            id: `msg_${containerIndex}_${messageIndex}_${Date.now()}`,
            content: content.trim(),
            role,
            timestamp: Date.now()
          });

          console.log(`[DeepSeek] Extracted ${role} message ${messages.length - 1}, length: ${content.length}`);
        });
      } catch (error) {
        console.warn('[DeepSeek] Error processing container group:', error);
      }
    });

    return messages;
  }

  /**
   * 检测DeepSeek消息的角色
   */
  private detectDeepSeekMessageRole(container: Element): 'user' | 'assistant' | null {
    const baseRole = super.detectMessageRole(container);
    if (baseRole) {
      return baseRole;
    }

    if (container.classList.contains('ds-message')) {
      const hasMarkdown = container.querySelector('.ds-markdown');
      if (hasMarkdown) {
        return 'assistant';
      }

      const plainTextContent = container.textContent?.trim();
      if (plainTextContent) {
        return 'user';
      }
    } else if (container.querySelector('.ds-markdown')) {
      // Wrapper element that contains an assistant message
      return 'assistant';
    }

    const groupedRole = this.inferRoleFromGrouping(container);
    if (groupedRole) {
      return groupedRole;
    }

    return null;
  }

  private inferRoleFromGrouping(container: Element): 'user' | 'assistant' | null {
    let ancestor: Element | null = container.parentElement;

    while (ancestor) {
      const messageGroups = Array.from(ancestor.children).filter(child =>
        child instanceof Element && child.querySelector('.ds-message')
      );

      if (messageGroups.length >= 2) {
        const targetGroup = messageGroups.find(group => group.contains(container));
        if (targetGroup) {
          const index = messageGroups.indexOf(targetGroup);
          return index % 2 === 0 ? 'user' : 'assistant';
        }
      }

      ancestor = ancestor.parentElement;
    }

    return null;
  }

  /**
   * 提取DeepSeek消息内容
   */

  private extractDeepSeekMessageContent(container: Element): string {
    // 优先尝试能包含整个消息的多个容器
    const contentSelectors = [
      '[class*="markdown"]',
      '[class*="message-body"]',
      '[class*="content"]',
      '[class*="text"]',
      '[class*="prose"]',
      'article',
      'p',
      'span:not([class*="button"]):not([class*="icon"])'
    ];

    let bestContent = '';

    for (const selector of contentSelectors) {
      if (selector === 'p') {
        const paragraphs = Array.from(container.querySelectorAll('p'));
        const paragraphText = paragraphs
          .map(el => this.extractTextContent(el).trim())
          .filter(text => text.length > 0)
          .join('\n\n');
        if (paragraphText && paragraphText.length > bestContent.length) {
          bestContent = paragraphText;
        }
      }

      const element = container.querySelector(selector);
      if (!element || !element.textContent?.trim()) {
        continue;
      }

      const textContent = this.extractTextContent(element).trim();
      if (textContent.length > bestContent.length) {
        bestContent = textContent;
      }
    }

    if (bestContent) {
      return bestContent;
    }

    // 如果没有能够采用的特定选择器，尝试从整个容器提取
    return this.extractTextContent(container);
  }

  getSiteName(): string {
    return this.config.name;
  }

  // 保持向后兼容的静态方法
  static extractConversation(): ChatConversation | null {
    const parser = new DeepSeekParser();
    return parser.extractConversation();
  }

  static isDeepSeekPage(): boolean {
    return window.location.hostname === 'chat.deepseek.com';
  }
}
