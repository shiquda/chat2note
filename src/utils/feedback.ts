export interface FeedbackMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
  timestamp: number;
  actions?: FeedbackAction[];
}

export interface FeedbackAction {
  label: string;
  action: () => void;
  primary?: boolean;
}

export interface FeedbackOptions {
  type: FeedbackMessage['type'];
  title: string;
  message?: string;
  duration?: number;
  actions?: FeedbackAction[];
}

export class FeedbackManager {
  private static instance: FeedbackManager;
  private messages: FeedbackMessage[] = [];
  private listeners: Set<(message: FeedbackMessage) => void> = new Set();

  static getInstance(): FeedbackManager {
    if (!FeedbackManager.instance) {
      FeedbackManager.instance = new FeedbackManager();
    }
    return FeedbackManager.instance;
  }

  /**
   * 显示反馈消息
   */
  show(options: FeedbackOptions): string {
    const id = this.generateId();
    const message: FeedbackMessage = {
      id,
      type: options.type,
      title: options.title,
      message: options.message,
      duration: options.duration ?? this.getDefaultDuration(options.type),
      timestamp: Date.now(),
      actions: options.actions,
    };

    this.messages.push(message);
    this.notifyListeners(message);

    // 自动移除消息
    if (message.duration && message.duration > 0) {
      setTimeout(() => {
        this.remove(id);
      }, message.duration);
    }

    return id;
  }

  /**
   * 显示成功消息
   */
  success(title: string, message?: string, actions?: FeedbackAction[]): string {
    return this.show({ type: 'success', title, message, actions });
  }

  /**
   * 显示错误消息
   */
  error(title: string, message?: string, actions?: FeedbackAction[]): string {
    return this.show({ type: 'error', title, message, actions });
  }

  /**
   * 显示警告消息
   */
  warning(title: string, message?: string, actions?: FeedbackAction[]): string {
    return this.show({ type: 'warning', title, message, actions });
  }

  /**
   * 显示信息消息
   */
  info(title: string, message?: string, actions?: FeedbackAction[]): string {
    return this.show({ type: 'info', title, message, actions });
  }

  /**
   * 移除指定消息
   */
  remove(id: string): void {
    const index = this.messages.findIndex(msg => msg.id === id);
    if (index > -1) {
      const message = this.messages[index];
      this.messages.splice(index, 1);
      this.notifyRemoval(message);
    }
  }

  /**
   * 清除所有消息
   */
  clear(): void {
    const messages = [...this.messages];
    this.messages = [];
    messages.forEach(message => this.notifyRemoval(message));
  }

  /**
   * 获取当前消息
   */
  getMessages(): FeedbackMessage[] {
    return [...this.messages];
  }

  /**
   * 添加消息监听器
   */
  addListener(listener: (message: FeedbackMessage) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * 移除消息监听器
   */
  removeListener(listener: (message: FeedbackMessage) => void): void {
    this.listeners.delete(listener);
  }

  /**
   * 创建导出成功的反馈
   */
  showExportSuccess(target: string, format: string, details?: any): string {
    const actions: FeedbackAction[] = [];

    if (details?.pageUrl) {
      actions.push({
        label: '查看页面',
        action: () => window.open(details.pageUrl, '_blank'),
        primary: true,
      });
    }

    if (details?.filename) {
      actions.push({
        label: '打开文件',
        action: () => {
          // 尝试打开下载的文件（浏览器限制）
          this.info('文件已保存到下载文件夹', `文件名: ${details.filename}`);
        },
      });
    }

    return this.success(
      '导出成功',
      `已成功将对话导出到 ${target} (${format})`,
      actions
    );
  }

  /**
   * 创建导出失败的反馈
   */
  showExportError(error: string, suggestions?: string[]): string {
    const actions: FeedbackAction[] = [];

    if (suggestions && suggestions.length > 0) {
      actions.push({
        label: '查看帮助',
        action: () => {
          this.info(
            '故障排除',
            `建议解决方案:\n${suggestions.map((s, i) => `${i + 1}. ${s}`).join('\n')}`
          );
        },
      });
    }

    actions.push({
      label: '重试',
      action: () => {
        // 触发重试逻辑（需要在调用处实现）
        this.info('请重新尝试导出');
      },
      primary: true,
    });

    return this.error(
      '导出失败',
      error,
      actions
    );
  }

  /**
   * 创建配置验证反馈
   */
  showConfigValidation(errors: string[]): string {
    return this.error(
      '配置验证失败',
      errors.length > 0 ? `发现以下问题:\n${errors.map((e, i) => `${i + 1}. ${e}`).join('\n')}` : undefined,
      [
        {
          label: '打开设置',
          action: () => {
            if (typeof chrome !== 'undefined' && chrome.runtime) {
              chrome.runtime.openOptionsPage();
            }
          },
          primary: true,
        },
      ]
    );
  }

  /**
   * 创建连接测试反馈
   */
  showConnectionTest(success: boolean, details?: string): string {
    if (success) {
      return this.success(
        '连接测试成功',
        details || '已成功连接到Notion API'
      );
    } else {
      return this.error(
        '连接测试失败',
        details || '无法连接到Notion API，请检查配置'
      );
    }
  }

  /**
   * 创建进度反馈
   */
  showProgress(stage: string, progress: number, message?: string): string {
    return this.info(
      stage,
      message || `进度: ${Math.round(progress * 100)}%`
    );
  }

  private generateId(): string {
    return `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private getDefaultDuration(type: FeedbackMessage['type']): number {
    switch (type) {
      case 'success':
        return 3000;
      case 'error':
        return 5000;
      case 'warning':
        return 4000;
      case 'info':
        return 3000;
      default:
        return 3000;
    }
  }

  private notifyListeners(message: FeedbackMessage): void {
    this.listeners.forEach(listener => {
      try {
        listener(message);
      } catch (error) {
        console.error('Error in feedback listener:', error);
      }
    });
  }

  private notifyRemoval(message: FeedbackMessage): void {
    // 通知监听器消息已被移除
    this.listeners.forEach(listener => {
      try {
        listener({ ...message, type: 'removed' as any });
      } catch (error) {
        console.error('Error in feedback listener:', error);
      }
    });
  }
}

// 导出单例实例
export const feedbackManager = FeedbackManager.getInstance();

// 便捷函数
export const showSuccess = (title: string, message?: string, actions?: FeedbackAction[]) =>
  feedbackManager.success(title, message, actions);

export const showError = (title: string, message?: string, actions?: FeedbackAction[]) =>
  feedbackManager.error(title, message, actions);

export const showWarning = (title: string, message?: string, actions?: FeedbackAction[]) =>
  feedbackManager.warning(title, message, actions);

export const showInfo = (title: string, message?: string, actions?: FeedbackAction[]) =>
  feedbackManager.info(title, message, actions);

export const showExportSuccess = (target: string, format: string, details?: any) =>
  feedbackManager.showExportSuccess(target, format, details);

export const showExportError = (error: string, suggestions?: string[]) =>
  feedbackManager.showExportError(error, suggestions);

export const showConfigValidation = (errors: string[]) =>
  feedbackManager.showConfigValidation(errors);

export const showConnectionTest = (success: boolean, details?: string) =>
  feedbackManager.showConnectionTest(success, details);