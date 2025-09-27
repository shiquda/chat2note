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
    messageContainerSelectors: [], // API-only parser, no DOM selection needed
    userMessageSelectors: [],      // API-only parser, no DOM selection needed
    assistantMessageSelectors: [], // API-only parser, no DOM selection needed
    contentSelectors: []          // API-only parser, no DOM selection needed
  };

  constructor() {
    super(DeepSeekParser.config);
  }

  async extractConversation(): Promise<ChatConversation | null> {
    try {
      console.log('[DeepSeek] Starting to extract conversation...');
      console.log('[DeepSeek] Current URL:', window.location.href);
      console.log('[DeepSeek] Current hostname:', window.location.hostname);

      // 使用API方式获取数据
      console.log('[DeepSeek] Using API-only approach...');
      const apiConversation = await this.extractConversationFromAPI();
      if (apiConversation) {
        console.log('[DeepSeek] ✓ Successfully extracted conversation via API');
        console.log('[DeepSeek] API conversation details:', {
          title: apiConversation.title,
          messagesCount: apiConversation.messages.length,
          url: apiConversation.url
        });
        return apiConversation;
      }

      console.error('[DeepSeek] ✗ API method failed');
      console.error('[DeepSeek] Please check:');
      console.error('[DeepSeek] 1. Are you on a conversation page (not chat list)?');
      console.error('[DeepSeek] 2. Are you logged in to DeepSeek?');
      console.error('[DeepSeek] 3. Check browser console for specific error details');

      return null;
    } catch (error) {
      console.error('[DeepSeek] ✗ Critical error in extractConversation:', error);
      return null;
    }
  }

  /**
   * 通过API获取对话数据（唯一方法）
   */
  private async extractConversationFromAPI(): Promise<ChatConversation | null> {
    try {
      console.log('[DeepSeek] === API Extraction Started ===');

      // 从URL提取session_id
      const sessionId = this.extractSessionId();
      console.log('[DeepSeek] Session ID extraction:', sessionId ? `✓ Found: ${sessionId}` : '✗ Not found');

      if (!sessionId) {
        console.error('[DeepSeek] ✗ No session ID found in URL');
        console.error('[DeepSeek] Expected URL format: https://chat.deepseek.com/a/chat/s/{SESSION_ID}');
        console.error('[DeepSeek] Current URL:', window.location.href);
        return null;
      }

      // 获取authorization token
      const authToken = await this.getAuthToken();
      console.log('[DeepSeek] Auth token extraction:', authToken ? '✓ Found' : '✗ Not found');

      if (!authToken) {
        console.error('[DeepSeek] ✗ No auth token found');
        console.error('[DeepSeek] Make sure you are logged in to DeepSeek');
        return null;
      }

      // 调用API获取对话数据
      const apiUrl = `https://chat.deepseek.com/api/v0/chat/history_messages?chat_session_id=${sessionId}`;
      console.log('[DeepSeek] API URL:', apiUrl);

      const response = await fetch(apiUrl, {
        headers: {
          'authorization': `Bearer ${authToken}`,
          'content-type': 'application/json',
          'x-client-locale': 'zh_CN',
          'x-client-platform': 'web',
          'x-client-version': '1.4.0-fragments',
          'x-app-version': '20241129.1'
        }
      });

      console.log('[DeepSeek] API response status:', response.status, response.statusText);

      if (!response.ok) {
        console.error('[DeepSeek] ✗ API request failed:');
        console.error('[DeepSeek] Status:', response.status, response.statusText);
        try {
          const errorText = await response.text();
          console.error('[DeepSeek] Error response:', errorText);
        } catch (e) {
          console.error('[DeepSeek] Could not read error response');
        }
        return null;
      }

      const data: DeepSeekAPIResponse = await response.json();
      console.log('[DeepSeek] API response code:', data.code, 'Biz code:', data.data?.biz_code);

      if (data.code !== 0 || data.data.biz_code !== 0) {
        console.error('[DeepSeek] ✗ API returned error codes:');
        console.error('[DeepSeek] Code:', data.code);
        console.error('[DeepSeek] Biz Code:', data.data.biz_code);
        console.error('[DeepSeek] Message:', data.msg);
        console.error('[DeepSeek] Biz Message:', data.data.biz_msg);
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
      console.log('[DeepSeek] === Token Extraction Started ===');

      // 尝试从localStorage获取
      const tokenKeys = ['deepseek_token', 'auth_token', 'access_token'];
      let foundToken = null;

      for (const key of tokenKeys) {
        const token = localStorage.getItem(key);
        if (token) {
          console.log(`[DeepSeek] ✓ Found token in localStorage: ${key}`);
          foundToken = token;
          break;
        } else {
          console.log(`[DeepSeek] ✗ No token found in localStorage: ${key}`);
        }
      }

      if (foundToken) {
        console.log('[DeepSeek] ✓ Using localStorage token (first 10 chars):', foundToken.substring(0, 10) + '...');
        return foundToken;
      }

      // 尝试从cookie获取
      console.log('[DeepSeek] Checking cookies...');
      const cookies = document.cookie.split(';');
      console.log('[DeepSeek] Found cookies count:', cookies.length);

      for (const cookie of cookies) {
        const trimmedCookie = cookie.trim();
        console.log('[DeepSeek] Checking cookie:', trimmedCookie.substring(0, 50) + '...');

        if (trimmedCookie.startsWith('auth_token=') || trimmedCookie.startsWith('deepseek_token=')) {
          const tokenValue = trimmedCookie.split('=')[1]?.trim();
          if (tokenValue) {
            console.log('[DeepSeek] ✓ Found token in cookie (first 10 chars):', tokenValue.substring(0, 10) + '...');
            return tokenValue;
          }
        }
      }

      console.error('[DeepSeek] ✗ No auth token found in localStorage or cookies');
      console.error('[DeepSeek] Available localStorage keys:', Object.keys(localStorage));
      console.error('[DeepSeek] Available cookies:', cookies.length);

      // 尝试从页面中的请求头提取（需要访问页面的网络请求）
      // 这里可以通过监听网络请求来获取token
      // 由于浏览器扩展的安全限制，这可能需要background script的帮助

      return null;
    } catch (error) {
      console.error('[DeepSeek] ✗ Failed to get auth token:', error);
      return null;
    }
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
