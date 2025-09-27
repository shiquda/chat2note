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

    containers.forEach((container, index) => {
      try {
        // DeepSeek特有：通过CSS类名检测消息角色
        const role = this.detectDeepSeekMessageRole(container);
        if (!role) {
          return;
        }

        // DeepSeek特有：提取消息内容
        const content = this.extractDeepSeekMessageContent(container);
        if (!content.trim()) {
          return;
        }

        messages.push({
          id: `msg_${index}_${Date.now()}`,
          content: content.trim(),
          role,
          timestamp: Date.now()
        });

        console.log(`[DeepSeek] Extracted ${role} message ${index}, length: ${content.length}`);
      } catch (error) {
        console.warn(`[DeepSeek] Error processing container ${index}:`, error);
      }
    });

    return messages;
  }

  /**
   * 检测DeepSeek消息的角色
   */
  private detectDeepSeekMessageRole(container: Element): 'user' | 'assistant' | null {
    // 检查用户消息的特征
    if (
      container.querySelector('[class*="user"]') ||
      container.querySelector('[data-role="user"]') ||
      container.textContent?.includes('Human:') ||
      (container.querySelector('[class*="avatar"]') &&
       container.querySelector('[class*="avatar"]')?.getAttribute('src')?.includes('user'))
    ) {
      return 'user';
    }

    // 检查助手消息的特征
    if (
      container.querySelector('[class*="assistant"]') ||
      container.querySelector('[data-role="assistant"]') ||
      container.querySelector('[class*="ai"]') ||
      container.textContent?.includes('Assistant:') ||
      container.querySelector('[class*="bot"]')
    ) {
      return 'assistant';
    }

    // 基于位置的启发式判断：交替模式
    const parent = container.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children);
      const currentIndex = siblings.indexOf(container);
      const isEven = currentIndex % 2 === 0;

      // 假设第一个消息是用户，交替进行
      return isEven ? 'user' : 'assistant';
    }

    return null;
  }

  /**
   * 提取DeepSeek消息内容
   */
  private extractDeepSeekMessageContent(container: Element): string {
    // 尝试多种内容选择器
    const contentSelectors = [
      '[class*="content"]',
      '[class*="text"]',
      'p',
      'div[class*="message-body"]',
      '[class*="markdown"]',
      '[class*="prose"]',
      'span:not([class*="button"]):not([class*="icon"])'
    ];

    for (const selector of contentSelectors) {
      const element = container.querySelector(selector);
      if (element && element.textContent?.trim()) {
        return this.extractTextContent(element);
      }
    }

    // 如果没有找到特定选择器，尝试从容器中提取文本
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