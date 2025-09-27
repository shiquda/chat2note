import { BaseParser } from './base';
import { SiteConfig } from './interface';
import { ChatMessage, ChatConversation } from '../../types/chat';

interface DeepSeekMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp?: number;
}

interface DeepSeekAPIResponse {
  code: number;
  msg: string;
  data: {
    biz_code: number;
    biz_msg: string;
    biz_data: {
      chat_session: {
        id: string;
        seq_id: number;
        agent: string;
        title: string;
        title_type: string;
        version: number;
        current_message_id: number;
        pinned: boolean;
        inserted_at: number;
        updated_at: number;
      };
      chat_messages: Array<{
        message_id: number;
        parent_id: number | null;
        model: string;
        role: 'USER' | 'ASSISTANT';
        thinking_enabled: boolean;
        ban_edit: boolean;
        ban_regenerate: boolean;
        status: string;
        accumulated_token_usage: number;
        files: any[];
        inserted_at: number;
        search_enabled: boolean;
        feedback: any;
        fragments: Array<{
          id: number;
          type: 'REQUEST' | 'RESPONSE' | 'THINK';
          content: string;
          elapsed_secs?: number;
        }>;
      }>;
      cache_valid: boolean;
      route_id: string | null;
    };
  };
}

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

  async extractConversation(): Promise<ChatConversation | null> {
    try {
      console.log('[DeepSeek] Starting to extract conversation...');

      // 首先尝试API方式获取数据
      const apiConversation = await this.extractConversationFromAPI();
      if (apiConversation) {
        console.log('[DeepSeek] Successfully extracted conversation via API');
        return apiConversation;
      }

      console.log('[DeepSeek] API method failed, falling back to DOM parsing...');

      // 如果API方式失败，回退到DOM解析
      const messages = this.extractDeepSeekMessages();
      console.log(`[DeepSeek] Extracted ${messages.length} messages via DOM`);

      if (messages.length === 0) {
        console.log('[DeepSeek] No messages found');
        return null;
      }

      const conversation = this.createConversation(messages);
      console.log('[DeepSeek] Successfully extracted conversation via DOM:', {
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
   * 通过API获取对话数据（主要方法）
   */
  private async extractConversationFromAPI(): Promise<ChatConversation | null> {
    try {
      // 从URL提取session_id
      const sessionId = this.extractSessionId();
      if (!sessionId) {
        console.log('[DeepSeek] No session ID found in URL');
        return null;
      }

      // 获取authorization token
      const authToken = await this.getAuthToken();
      if (!authToken) {
        console.log('[DeepSeek] No auth token found');
        return null;
      }

      // 调用API获取对话数据
      const response = await fetch(`https://chat.deepseek.com/api/v0/chat/history_messages?chat_session_id=${sessionId}`, {
        headers: {
          'authorization': `Bearer ${authToken}`,
          'content-type': 'application/json',
          'x-client-locale': 'zh_CN',
          'x-client-platform': 'web',
          'x-client-version': '1.4.0-fragments',
          'x-app-version': '20241129.1'
        }
      });

      if (!response.ok) {
        console.error('[DeepSeek] API request failed:', response.status, response.statusText);
        return null;
      }

      const data: DeepSeekAPIResponse = await response.json();

      if (data.code !== 0 || data.data.biz_code !== 0) {
        console.error('[DeepSeek] API returned error:', data.code, data.data.biz_code);
        return null;
      }

      const { chat_session, chat_messages } = data.data.biz_data;

      // 转换消息格式 - 处理fragments结构
      const messages: ChatMessage[] = [];

      chat_messages.forEach(msg => {
        const role = msg.role.toLowerCase() as 'user' | 'assistant';

        // 合并所有fragments的内容
        let content = '';
        msg.fragments.forEach(fragment => {
          if (fragment.type === 'REQUEST' || fragment.type === 'RESPONSE') {
            content += fragment.content + '\n\n';
          }
          // 忽略THINK类型的fragment，这是AI的内部思考过程
        });

        content = content.trim();

        if (content) {
          messages.push({
            id: `msg_${msg.message_id}`,
            content,
            role,
            timestamp: msg.inserted_at * 1000 // 转换为毫秒
          });
        }
      });

      return {
        id: `conv_${sessionId}`,
        title: chat_session.title,
        messages,
        url: window.location.href,
        extractedAt: Date.now()
      };

    } catch (error) {
      console.error('[DeepSeek] API extraction failed:', error);
      return null;
    }
  }

  /**
   * 从URL提取session ID
   */
  private extractSessionId(): string | null {
    const urlMatch = window.location.pathname.match(/\/a\/chat\/s\/([a-f0-9-]+)/);
    return urlMatch ? urlMatch[1] : null;
  }

  /**
   * 获取Authorization Token
   */
  private async getAuthToken(): Promise<string | null> {
    try {
      // 尝试从localStorage获取
      const token = localStorage.getItem('deepseek_token') ||
                   localStorage.getItem('auth_token') ||
                   localStorage.getItem('access_token');

      if (token) {
        return token;
      }

      // 尝试从cookie获取
      const cookies = document.cookie.split(';');
      const authCookie = cookies.find(cookie =>
        cookie.trim().startsWith('auth_token=') ||
        cookie.trim().startsWith('deepseek_token=')
      );

      if (authCookie) {
        return authCookie.split('=')[1]?.trim();
      }

      // 尝试从页面中的请求头提取（需要访问页面的网络请求）
      // 这里可以通过监听网络请求来获取token
      // 由于浏览器扩展的安全限制，这可能需要background script的帮助

      return null;
    } catch (error) {
      console.error('[DeepSeek] Failed to get auth token:', error);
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
  static async extractConversation(): Promise<ChatConversation | null> {
    const parser = new DeepSeekParser();
    return await parser.extractConversation();
  }

  static isDeepSeekPage(): boolean {
    return window.location.hostname === 'chat.deepseek.com';
  }
}
