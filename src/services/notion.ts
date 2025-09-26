import { Client } from '@notionhq/client';
import { ChatConversation } from '../types/chat';
import { NotionExportResult } from '../types/export';
import { configStorage } from '../config/storage';
import { CryptoUtils } from '../utils/crypto';

export interface NotionPageProperties {
  title: string;
  content: string;
  url?: string;
  exportedAt?: string;
  messageType?: string;
}

export interface NotionServiceConfig {
  apiToken: string;
  databaseId: string;
}

export class NotionService {
  private client: Client | null = null;
  private config: NotionServiceConfig | null = null;

  constructor() {
    // 构造函数
  }

  /**
   * 初始化Notion服务
   */
  async initialize(config: NotionServiceConfig): Promise<void> {
    try {
      this.config = config;
      this.client = new Client({
        auth: config.apiToken,
      });

      // 测试连接
      await this.testConnection();
    } catch (error) {
      console.error('Failed to initialize Notion service:', error);
      throw new Error('Failed to initialize Notion service');
    }
  }

  /**
   * 测试Notion连接
   */
  async testConnection(): Promise<boolean> {
    if (!this.client) {
      throw new Error('Notion client not initialized');
    }

    try {
      const response = await this.client.users.me();
      console.log('Notion connection test successful:', response);
      return true;
    } catch (error) {
      console.error('Notion connection test failed:', error);
      throw new Error('Failed to connect to Notion API');
    }
  }

  /**
   * 导出对话到Notion
   */
  async exportConversation(
    conversation: ChatConversation,
    options: {
      includeMetadata?: boolean;
      format?: 'markdown' | 'plain';
    } = {}
  ): Promise<NotionExportResult> {
    if (!this.client || !this.config) {
      throw new Error('Notion service not initialized');
    }

    try {
      const { includeMetadata = true, format = 'markdown' } = options;

      // 准备页面属性
      const pageProperties = this.preparePageProperties(conversation, includeMetadata);

      // 准备页面内容
      const pageContent = this.preparePageContent(conversation, format);

      // 创建Notion页面
      const page = await this.createPage(pageProperties, pageContent);

      const pageUrl = page.url || `https://www.notion.so/${page.id.replace(/-/g, '')}`;

      return {
        success: true,
        message: 'Conversation exported to Notion successfully',
        pageId: page.id,
        pageUrl: pageUrl,
        data: {
          id: page.id,
          url: pageUrl,
          title: conversation.title,
        }
      };
    } catch (error) {
      console.error('Failed to export conversation to Notion:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * 准备页面属性
   */
  private preparePageProperties(
    conversation: ChatConversation,
    includeMetadata: boolean
  ): NotionPageProperties {
    const properties: NotionPageProperties = {
      title: conversation.title,
      content: this.generateConversationSummary(conversation),
    };

    if (includeMetadata) {
      properties.url = conversation.url;
      properties.exportedAt = new Date(conversation.extractedAt).toISOString();
      properties.messageType = conversation.messages.length > 0 ? 'ChatGPT Conversation' : 'Empty Conversation';
    }

    return properties;
  }

  /**
   * 生成对话摘要
   */
  private generateConversationSummary(conversation: ChatConversation): string {
    const messageCount = conversation.messages.length;
    const userMessages = conversation.messages.filter(m => m.role === 'user').length;
    const assistantMessages = conversation.messages.filter(m => m.role === 'assistant').length;

    return `${messageCount} messages (${userMessages} user, ${assistantMessages} assistant)`;
  }

  /**
   * 准备页面内容
   */
  private preparePageContent(
    conversation: ChatConversation,
    format: 'markdown' | 'plain'
  ): Array<any> {
    const content: Array<any> = [];

    // 添加标题
    content.push({
      object: 'block',
      type: 'heading_1',
      heading_1: {
        rich_text: [{ type: 'text', text: { content: conversation.title } }],
      },
    });

    // 添加元数据
    content.push({
      object: 'block',
      type: 'heading_2',
      heading_2: {
        rich_text: [{ type: 'text', text: { content: 'Conversation Details' } }],
      },
    });

    content.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'Source: ' } },
          { type: 'text', text: { content: conversation.url, link: { url: conversation.url } } },
        ],
      },
    });

    content.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'Exported at: ' } },
          { type: 'text', text: { content: new Date(conversation.extractedAt).toLocaleString() } },
        ],
      },
    });

    // 添加分隔线
    content.push({
      object: 'block',
      type: 'divider',
      divider: {},
    });

    // 添加对话内容
    conversation.messages.forEach((message) => {
      const role = message.role === 'user' ? 'User' : 'Assistant';

      // 添加消息标题
      content.push({
        object: 'block',
        type: 'heading_2',
        heading_2: {
          rich_text: [{ type: 'text', text: { content: role } }],
        },
      });

      // 添加消息内容
      if (format === 'markdown') {
        // 尝试将markdown内容转换为Notion blocks
        const markdownBlocks = this.parseMarkdownToBlocks(message.content);
        content.push(...markdownBlocks);
      } else {
        // 纯文本
        content.push({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ type: 'text', text: { content: message.content } }],
          },
        });
      }
    });

    return content;
  }

  /**
   * 简单的markdown到Notion blocks转换
   */
  private parseMarkdownToBlocks(markdown: string): Array<any> {
    const blocks: Array<any> = [];
    const lines = markdown.split('\n');

    for (const line of lines) {
      const trimmedLine = line.trim();

      if (trimmedLine === '') {
        // 空行
        continue;
      } else if (trimmedLine.startsWith('```')) {
        // 代码块 - 简化处理
        const codeContent = trimmedLine.replace(/```[\w]*\n?/, '').replace(/```$/, '');
        blocks.push({
          object: 'block',
          type: 'code',
          code: {
            language: 'plain text',
            rich_text: [{ type: 'text', text: { content: codeContent } }],
          },
        });
      } else if (trimmedLine.startsWith('# ')) {
        // 标题1
        blocks.push({
          object: 'block',
          type: 'heading_1',
          heading_1: {
            rich_text: [{ type: 'text', text: { content: trimmedLine.substring(2) } }],
          },
        });
      } else if (trimmedLine.startsWith('## ')) {
        // 标题2
        blocks.push({
          object: 'block',
          type: 'heading_2',
          heading_2: {
            rich_text: [{ type: 'text', text: { content: trimmedLine.substring(3) } }],
          },
        });
      } else if (trimmedLine.startsWith('### ')) {
        // 标题3
        blocks.push({
          object: 'block',
          type: 'heading_3',
          heading_3: {
            rich_text: [{ type: 'text', text: { content: trimmedLine.substring(4) } }],
          },
        });
      } else {
        // 普通段落
        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ type: 'text', text: { content: line } }],
          },
        });
      }
    }

    return blocks;
  }

  /**
   * 创建Notion页面
   */
  private async createPage(
    properties: NotionPageProperties,
    content: Array<any>
  ) {
    if (!this.client || !this.config) {
      throw new Error('Notion service not initialized');
    }

    try {
      const page = await this.client.pages.create({
        parent: {
          type: 'database_id',
          database_id: this.config.databaseId,
        },
        properties: {
          title: {
            type: 'title',
            title: [{ type: 'text', text: { content: properties.title } }],
          },
          ...(properties.url && {
            URL: {
              type: 'url',
              url: properties.url,
            },
          }),
          ...(properties.exportedAt && {
            'Exported At': {
              type: 'date',
              date: { start: properties.exportedAt },
            },
          }),
          ...(properties.messageType && {
            Type: {
              type: 'select',
              select: { name: properties.messageType },
            },
          }),
        },
        children: content,
      });

      return page;
    } catch (error) {
      console.error('Failed to create Notion page:', error);
      throw new Error('Failed to create Notion page');
    }
  }

  /**
   * 检查数据库是否存在和可访问
   */
  async checkDatabaseAccess(): Promise<boolean> {
    if (!this.client || !this.config) {
      throw new Error('Notion service not initialized');
    }

    try {
      const database = await this.client.databases.retrieve({
        database_id: this.config.databaseId,
      });
      console.log('Database access verified:', database.id);
      return true;
    } catch (error) {
      console.error('Database access check failed:', error);
      return false;
    }
  }

  /**
   * 从存储的配置创建Notion服务实例
   */
  static async createFromStorage(): Promise<NotionService | null> {
    try {
      const config = await configStorage.getConfig();
      if (!config || !config.notion.enabled) {
        return null;
      }

      const apiToken = await CryptoUtils.getApiToken();
      if (!apiToken || !config.notion.databaseId) {
        return null;
      }

      const service = new NotionService();
      await service.initialize({
        apiToken,
        databaseId: config.notion.databaseId,
      });

      return service;
    } catch (error) {
      console.error('Failed to create Notion service from storage:', error);
      return null;
    }
  }
}

// 导出单例实例
export const notionService = new NotionService();