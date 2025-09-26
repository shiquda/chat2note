export interface ErrorContext {
  component?: string;
  action?: string;
  timestamp?: number;
  userId?: string;
}

export interface ErrorReport {
  message: string;
  stack?: string;
  context?: ErrorContext;
  timestamp: number;
}

export class ErrorHandler {
  private static instance: ErrorHandler;
  private errorReports: ErrorReport[] = [];

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * 处理错误并生成报告
   */
  handleError(error: Error | string, context?: ErrorContext): ErrorReport {
    const report: ErrorReport = {
      message: typeof error === 'string' ? error : error.message,
      stack: typeof error === 'object' && error.stack ? error.stack : undefined,
      context: {
        ...context,
        timestamp: Date.now(),
      },
      timestamp: Date.now(),
    };

    this.errorReports.push(report);
    console.error('Chat2Note Error:', report);

    // 限制错误报告数量
    if (this.errorReports.length > 100) {
      this.errorReports = this.errorReports.slice(-50);
    }

    return report;
  }

  /**
   * 获取最近的错误报告
   */
  getRecentErrors(limit: number = 10): ErrorReport[] {
    return this.errorReports.slice(-limit);
  }

  /**
   * 清除错误报告
   */
  clearErrors(): void {
    this.errorReports = [];
  }

  /**
   * 格式化错误消息给用户显示
   */
  formatErrorMessage(error: Error | string, context?: ErrorContext): string {
    const report = this.handleError(error, context);

    // 根据错误类型返回用户友好的消息
    if (report.message.includes('NetworkError')) {
      return '网络连接失败，请检查您的网络连接';
    }

    if (report.message.includes('Notion') || report.message.includes('API')) {
      return 'Notion API调用失败，请检查您的配置';
    }

    if (report.message.includes('storage') || report.message.includes('权限')) {
      return '存储权限失败，请检查扩展权限设置';
    }

    if (report.message.includes('parsing') || report.message.includes('解析')) {
      return '页面解析失败，请确保在正确的ChatGPT页面上操作';
    }

    return '导出失败，请稍后重试';
  }

  /**
   * 创建用户友好的错误对象
   */
  createUserError(
    message: string,
    userFriendlyMessage: string,
    context?: ErrorContext
  ): Error {
    const error = new Error(message);
    error.name = 'UserError';

    // 添加用户友好消息属性
    (error as any).userMessage = userFriendlyMessage;

    this.handleError(error, context);
    return error;
  }

  /**
   * 验证API配置
   */
  validateApiConfig(config: { apiToken?: string; databaseId?: string }): void {
    const errors: string[] = [];

    if (!config.apiToken) {
      errors.push('API Token不能为空');
    } else if (!config.apiToken.startsWith('secret_')) {
      errors.push('API Token格式不正确，应以"secret_"开头');
    }

    if (!config.databaseId) {
      errors.push('Database ID不能为空');
    } else if (!/^[a-f0-9]{32}$/.test(config.databaseId.replace(/-/g, ''))) {
      errors.push('Database ID格式不正确');
    }

    if (errors.length > 0) {
      throw this.createUserError(
        `API配置验证失败: ${errors.join(', ')}`,
        'Notion配置无效，请检查API Token和Database ID',
        { component: 'NotionService', action: 'validateConfig' }
      );
    }
  }

  /**
   * 处理Notion API错误
   */
  handleNotionError(error: any): never {
    let userMessage = 'Notion API调用失败';

    if (error.code === 'unauthorized') {
      userMessage = 'API Token无效或已过期';
    } else if (error.code === 'object_not_found') {
      userMessage = '找不到指定的数据库，请检查Database ID';
    } else if (error.code === 'rate_limited') {
      userMessage = 'API调用过于频繁，请稍后重试';
    } else if (error.code === 'validation_error') {
      userMessage = '请求数据格式错误';
    }

    throw this.createUserError(
      `Notion API错误: ${error.message}`,
      userMessage,
      { component: 'NotionService', action: 'apiCall' }
    );
  }

  /**
   * 处理存储错误
   */
  handleStorageError(error: any): never {
    let userMessage = '存储操作失败';

    if (error.message.includes('QUOTA')) {
      userMessage = '存储空间不足';
    } else if (error.message.includes('permission')) {
      userMessage = '没有存储权限，请检查扩展设置';
    }

    throw this.createUserError(
      `存储错误: ${error.message}`,
      userMessage,
      { component: 'StorageService', action: 'storage' }
    );
  }

  /**
   * 处理网络错误
   */
  handleNetworkError(error: any): never {
    const userMessage = '网络连接失败，请检查您的网络连接';

    throw this.createUserError(
      `网络错误: ${error.message}`,
      userMessage,
      { component: 'NetworkService', action: 'request' }
    );
  }

  /**
   * 异步包装器，自动处理错误
   */
  async wrapAsync<T>(
    fn: () => Promise<T>,
    context?: ErrorContext,
    fallback?: T
  ): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      this.handleError(error as Error, context);
      if (fallback !== undefined) {
        return fallback;
      }
      throw error;
    }
  }

  /**
   * 同步包装器，自动处理错误
   */
  wrapSync<T>(
    fn: () => T,
    context?: ErrorContext,
    fallback?: T
  ): T {
    try {
      return fn();
    } catch (error) {
      this.handleError(error as Error, context);
      if (fallback !== undefined) {
        return fallback;
      }
      throw error;
    }
  }
}

// 导出单例实例
export const errorHandler = ErrorHandler.getInstance();

// 便捷函数
export const handleError = (error: Error | string, context?: ErrorContext) =>
  errorHandler.handleError(error, context);

export const formatErrorMessage = (error: Error | string, context?: ErrorContext) =>
  errorHandler.formatErrorMessage(error, context);

export const wrapAsync = <T>(fn: () => Promise<T>, context?: ErrorContext, fallback?: T) =>
  errorHandler.wrapAsync(fn, context, fallback);

export const wrapSync = <T>(fn: () => T, context?: ErrorContext, fallback?: T) =>
  errorHandler.wrapSync(fn, context, fallback);