export interface NotionConfig {
  apiToken: string;
  databaseId: string;
  enabled: boolean;
}

export interface ExportConfig {
  defaultFormat: 'markdown' | 'json' | 'txt';
  defaultTarget: 'local' | 'notion' | 'clipboard';
  includeMetadata: boolean;
  fileNameTemplate: string;
}

export interface AppConfig {
  notion: NotionConfig;
  export: ExportConfig;
  version: string;
}

export interface ConfigValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface ExportTarget {
  type: 'local' | 'notion' | 'clipboard';
  label: string;
  icon?: string;
}

export interface ExportFormat {
  type: 'markdown' | 'json' | 'txt';
  label: string;
  extension: string;
  mimeType: string;
}