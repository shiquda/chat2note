import { ChatConversation } from '../types/chat';
import { ExportOptions, ExportResult, LocalExportResult, ClipboardExportResult } from '../types/export';
import { NotionService } from './notion';
import { configStorage } from '../config/storage';
import { resolvePlatformLabel } from '../utils/platform';

/**
 * 转换LaTeX公式格式
 * 将 LaTeX 公式语法转换为更通用的格式
 * - \[...\] -> $$...$$ (块级公式)
 * - \(...\) -> $...$ (行内公式)
 */
function convertMathFormula(input: string): string {
  if (!input) return input

  let result = input
  result = result.replaceAll('\\[', '$$$$').replaceAll('\\]', '$$$$')
  result = result.replaceAll('\\(', '$$').replaceAll('\\)', '$$')
  return result
}

export class ExportService {
  /**
   * 导出对话（根据选项自动选择导出方式）
   */
  async exportConversation(
    conversation: ChatConversation,
    options: ExportOptions
  ): Promise<ExportResult> {
    try {
      switch (options.target) {
        case 'local':
          return this.exportToLocalFile(conversation, options);
        case 'notion':
          return this.exportToNotion(conversation, options);
        case 'clipboard':
          return this.exportToClipboard(conversation, options);
        default:
          throw new Error(`Unsupported export target: ${options.target}`);
      }
    } catch (error) {
      console.error('Export failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * 导出到本地文件
   */
  async exportToLocalFile(
    conversation: ChatConversation,
    options: ExportOptions
  ): Promise<LocalExportResult> {
    try {
      const content = this.generateContent(conversation, options);
      const filename = this.generateFilename(conversation, options.format);
      const mimeType = this.getMimeType(options.format);

      await this.downloadFile(filename, content, mimeType);

      return {
        success: true,
        message: 'Conversation exported to local file successfully',
        filename,
        fileSize: content.length,
        data: { filename, contentLength: content.length },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to export to local file',
      };
    }
  }

  /**
   * 导出到Notion
   */
  async exportToNotion(
    conversation: ChatConversation,
    options: ExportOptions
  ): Promise<any> {
    try {
      // 检查Notion是否已配置
      const isConfigured = await configStorage.isNotionConfigured();
      if (!isConfigured) {
        throw new Error('Notion integration is not configured. Please configure it in the options page.');
      }

      // 创建Notion服务实例
      const notion = await NotionService.createFromStorage();
      if (!notion) {
        throw new Error('Failed to initialize Notion service');
      }

      // 导出到Notion
      const result = await notion.exportConversation(conversation, {
        includeMetadata: options.includeMetadata,
        format: options.format === 'txt' ? 'plain' : 'markdown',
      });

      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to export to Notion',
      };
    }
  }

  /**
   * 导出到剪贴板
   */
  async exportToClipboard(
    conversation: ChatConversation,
    options: ExportOptions
  ): Promise<ClipboardExportResult> {
    try {
      const content = this.generateContent(conversation, options);

      // 在浏览器扩展中，优先使用document.execCommand，因为它在右键菜单事件中更可靠
      const textArea = document.createElement('textarea');
      textArea.value = content;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.select();

      // 尝试复制
      const success = document.execCommand('copy');
      document.body.removeChild(textArea);

      if (!success) {
        // 如果execCommand失败，尝试使用Clipboard API
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(content);
        } else {
          throw new Error('Both clipboard methods failed');
        }
      }

      return {
        success: true,
        message: 'Conversation copied to clipboard successfully',
        contentLength: content.length,
        data: { contentLength: content.length },
      };
    } catch (error) {
      console.error('Clipboard export error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to copy to clipboard',
      };
    }
  }

  /**
   * 生成内容（根据格式）
   */
  private generateContent(
    conversation: ChatConversation,
    options: ExportOptions
  ): string {
    switch (options.format) {
      case 'markdown':
        return this.generateMarkdown(conversation, options.includeMetadata ?? true);
      case 'json':
        return this.generateJson(conversation, options.includeMetadata ?? true);
      case 'txt':
        return this.generatePlainText(conversation, options.includeMetadata ?? true);
      default:
        throw new Error(`Unsupported format: ${options.format}`);
    }
  }

  /**
   * 生成Markdown格式
   */
  private generateMarkdown(conversation: ChatConversation, includeMetadata: boolean): string {
    let markdown = `# ${conversation.title}\n\n`;

    if (includeMetadata) {
      const platformLabel = resolvePlatformLabel(conversation);
      markdown += `**Extracted from:** ${conversation.url}\n`;
      markdown += `**Platform:** ${platformLabel}\n`;
      markdown += `**Exported at:** ${new Date(conversation.extractedAt).toLocaleString()}\n\n`;
      markdown += `---\n\n`;
    }

    conversation.messages.forEach((message) => {
      const role = message.role === 'user' ? 'User' : 'Assistant';
      markdown += `## ${role}\n\n`;
      // 转换LaTeX公式格式
      const processedContent = convertMathFormula(message.content);
      markdown += `${processedContent}\n\n`;
    });

    return markdown;
  }

  /**
   * 生成JSON格式
   */
  private generateJson(conversation: ChatConversation, includeMetadata: boolean): string {
    const platformLabel = resolvePlatformLabel(conversation);
    const data = {
      title: conversation.title,
      url: conversation.url,
      extractedAt: conversation.extractedAt,
      ...(includeMetadata && { exportedAt: new Date().toISOString(), platform: platformLabel }),
      messages: conversation.messages.map(message => ({
        role: message.role,
        content: message.content,
      })),
    };

    return JSON.stringify(data, null, 2);
  }

  /**
   * 生成纯文本格式
   */
  private generatePlainText(conversation: ChatConversation, includeMetadata: boolean): string {
    let text = `${conversation.title}\n`;
    text += '='.repeat(conversation.title.length) + '\n\n';

    if (includeMetadata) {
      const platformLabel = resolvePlatformLabel(conversation);
      text += `Source: ${conversation.url}\n`;
      text += `Platform: ${platformLabel}\n`;
      text += `Exported at: ${new Date(conversation.extractedAt).toLocaleString()}\n\n`;
      text += '-'.repeat(50) + '\n\n';
    }

    conversation.messages.forEach((message) => {
      const role = message.role === 'user' ? 'User' : 'Assistant';
      text += `${role}:\n`;
      // 转换LaTeX公式格式
      const processedContent = convertMathFormula(message.content);
      text += processedContent + '\n\n';
    });

    return text;
  }

  /**
   * 生成文件名
   */
  private generateFilename(conversation: ChatConversation, format: string): string {
    const timestamp = new Date(conversation.extractedAt);
    const dateStr = timestamp.toISOString().split('T')[0];
    const timeStr = timestamp.toTimeString().split(' ')[0].replace(/:/g, '-');

    // 清理标题中的非法字符
    const cleanTitle = conversation.title
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 50);

    // 将格式映射为文件扩展名
    const extensionMap: Record<string, string> = {
      'markdown': 'md',
      'json': 'json',
      'txt': 'txt'
    };
    const extension = extensionMap[format] || format;

    return `${cleanTitle}_${dateStr}_${timeStr}.${extension}`;
  }

  /**
   * 获取MIME类型
   */
  private getMimeType(format: string): string {
    switch (format) {
      case 'markdown':
        return 'text/markdown';
      case 'json':
        return 'application/json';
      case 'txt':
        return 'text/plain';
      default:
        return 'text/plain';
    }
  }

  /**
   * 下载文件
   */
  private async downloadFile(
    filename: string,
    content: string,
    mimeType: string
  ): Promise<void> {
    // 使用 data URL 而不是 Blob URL，因为在扩展环境中更可靠
    const dataUrl = `data:${mimeType};charset=utf-8,${encodeURIComponent(content)}`;

    try {
      // 使用chrome.downloads API
      await new Promise<void>((resolve, reject) => {
        chrome.downloads.download(
          {
            url: dataUrl,
            filename: filename,
            saveAs: false,
          },
          (downloadId: number) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve();
            }
          }
        );
      });
    } catch (error) {
      console.error('Failed to download file:', error);
      throw error;
    }
  }

  /**
   * 获取默认导出选项
   */
  async getDefaultExportOptions(): Promise<ExportOptions> {
    const config = await configStorage.getConfig();
    if (!config) {
      return {
        format: 'markdown',
        target: 'local',
        includeMetadata: true,
      };
    }

    return {
      format: config.export.defaultFormat,
      target: config.export.defaultTarget,
      includeMetadata: config.export.includeMetadata,
    };
  }

  /**
   * 验证导出选项
   */
  validateExportOptions(options: ExportOptions): boolean {
    const validFormats = ['markdown', 'json', 'txt'];
    const validTargets = ['local', 'notion', 'clipboard'];

    return (
      validFormats.includes(options.format) &&
      validTargets.includes(options.target) &&
      typeof options.includeMetadata === 'boolean'
    );
  }
}

// 导出单例实例
export const exportService = new ExportService();