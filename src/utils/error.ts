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
   * Handle errors and generate a report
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

    // Limit stored error reports
    if (this.errorReports.length > 100) {
      this.errorReports = this.errorReports.slice(-50);
    }

    return report;
  }

  /**
   * Get recent error reports
   */
  getRecentErrors(limit: number = 10): ErrorReport[] {
    return this.errorReports.slice(-limit);
  }

  /**
   * Clear stored error reports
   */
  clearErrors(): void {
    this.errorReports = [];
  }

  /**
   * Format an error message for users
   */
  formatErrorMessage(error: Error | string, context?: ErrorContext): string {
    const report = this.handleError(error, context);

    // Return a user-friendly message based on the error type
    if (report.message.includes('NetworkError')) {
      return 'Network connection failed. Please check your internet connection.';
    }

    if (report.message.includes('Notion') || report.message.includes('API')) {
      return 'Notion API request failed. Please check your configuration.';
    }

    if (report.message.includes('storage') || report.message.includes('permission')) {
      return 'Storage permissions failed. Please review the extension permissions.';
    }

    if (report.message.includes('parsing') || report.message.includes('parse')) {
      return 'Page parsing failed. Please make sure you are on a valid ChatGPT page.';
    }

    return 'Export failed. Please try again later.';
  }

  /**
   * Create a user-friendly error object
   */
  createUserError(
    message: string,
    userFriendlyMessage: string,
    context?: ErrorContext
  ): Error {
    const error = new Error(message);
    error.name = 'UserError';

    // Attach a user-friendly message property
    (error as any).userMessage = userFriendlyMessage;

    this.handleError(error, context);
    return error;
  }

  /**
   * Validate API configuration
   */
  validateApiConfig(config: { apiToken?: string; databaseId?: string }): void {
    const errors: string[] = [];

    if (!config.apiToken) {
      errors.push('API token cannot be empty');
    }

    if (!config.databaseId) {
      errors.push('Database ID cannot be empty');
    } else if (!/^[a-f0-9]{32}$/.test(config.databaseId.replace(/-/g, ''))) {
      errors.push('Database ID format is invalid');
    }

    if (errors.length > 0) {
      throw this.createUserError(
        `API configuration validation failed: ${errors.join(', ')}`,
        'Invalid Notion configuration. Please check your API token and database ID.',
        { component: 'NotionService', action: 'validateConfig' }
      );
    }
  }

  /**
   * Handle Notion API errors
   */
  handleNotionError(error: any): never {
    let userMessage = 'Notion API request failed';

    if (error.code === 'unauthorized') {
      userMessage = 'API token is invalid or has expired';
    } else if (error.code === 'object_not_found') {
      userMessage = 'Database not found. Please check the database ID.';
    } else if (error.code === 'rate_limited') {
      userMessage = 'API calls are rate limited. Please try again later.';
    } else if (error.code === 'validation_error') {
      userMessage = 'Request data format is invalid';
    }

    throw this.createUserError(
      `Notion API error: ${error.message}`,
      userMessage,
      { component: 'NotionService', action: 'apiCall' }
    );
  }

  /**
   * Handle storage errors
   */
  handleStorageError(error: any): never {
    let userMessage = 'Storage operation failed';

    if (error.message.includes('QUOTA')) {
      userMessage = 'Storage quota exceeded';
    } else if (error.message.includes('permission')) {
      userMessage = 'Missing storage permission. Please review the extension settings.';
    }

    throw this.createUserError(
      `Storage error: ${error.message}`,
      userMessage,
      { component: 'StorageService', action: 'storage' }
    );
  }

  /**
   * Handle network errors
   */
  handleNetworkError(error: any): never {
    const userMessage = 'Network connection failed. Please check your internet connection.';

    throw this.createUserError(
      `Network error: ${error.message}`,
      userMessage,
      { component: 'NetworkService', action: 'request' }
    );
  }

  /**
   * Async wrapper with automatic error handling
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
   * Sync wrapper with automatic error handling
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

// Export singleton instance
export const errorHandler = ErrorHandler.getInstance();

// Convenience helpers
export const handleError = (error: Error | string, context?: ErrorContext) =>
  errorHandler.handleError(error, context);

export const formatErrorMessage = (error: Error | string, context?: ErrorContext) =>
  errorHandler.formatErrorMessage(error, context);

export const wrapAsync = <T>(fn: () => Promise<T>, context?: ErrorContext, fallback?: T) =>
  errorHandler.wrapAsync(fn, context, fallback);

export const wrapSync = <T>(fn: () => T, context?: ErrorContext, fallback?: T) =>
  errorHandler.wrapSync(fn, context, fallback);