import { BaseParser } from './base';
import { SiteConfig } from './interface';
import { ChatMessage, ChatConversation } from '../../types/chat';

export class ChatGPTParser extends BaseParser {
  private static config: SiteConfig = {
    name: 'ChatGPT',
    hostnames: ['chat.openai.com', 'chatgpt.com'],
    titleSelectors: [
      'h1.text-3xl',
      'h1',
      '[data-testid="chat-title"]',
      '.text-xl.font-semibold',
      '.text-lg.font-medium',
      'title'
    ],
    messageContainerSelectors: ['article[data-testid^="conversation-turn-"]'],
    userMessageSelectors: ['[data-message-author-role="user"]'],
    assistantMessageSelectors: ['[data-message-author-role="assistant"]'],
    contentSelectors: ['.whitespace-pre-wrap', '.markdown', '.prose']
  };

  constructor() {
    super(ChatGPTParser.config);
  }

  extractConversation(): ChatConversation | null {
    try {
      console.log('[ChatGPT] Starting to extract conversation...');

      // 获取对话轮次
      const conversationTurns = document.querySelectorAll(this.config.messageContainerSelectors[0]);
      console.log(`[ChatGPT] Found ${conversationTurns.length} conversation turns`);

      if (conversationTurns.length === 0) {
        console.log('[ChatGPT] No conversation turns found');
        return null;
      }

      const messages = this.extractMessages();
      console.log(`[ChatGPT] Extracted ${messages.length} messages`);

      if (messages.length === 0) {
        console.log('[ChatGPT] No messages extracted from conversation turns');
        return null;
      }

      const conversation = this.createConversation(messages);
      console.log('[ChatGPT] Successfully extracted conversation:', {
        title: conversation.title,
        messagesCount: messages.length
      });

      return conversation;
    } catch (error) {
      console.error('[ChatGPT] Error extracting conversation:', error);
      return null;
    }
  }

  getSiteName(): string {
    return this.config.name;
  }

  // 保持向后兼容的静态方法
  static extractConversation(): ChatConversation | null {
    const parser = new ChatGPTParser();
    return parser.extractConversation();
  }

  static isChatGPTPage(): boolean {
    return window.location.hostname === 'chat.openai.com' ||
           window.location.hostname === 'chatgpt.com';
  }
}