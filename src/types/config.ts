export interface NotionConfig {
  apiToken: string
  databaseId: string
  enabled: boolean
}

export interface ExportConfig {
  defaultFormat: 'markdown' | 'json' | 'txt'
  defaultTarget: 'local' | 'notion' | 'clipboard'
  includeMetadata: boolean
  defaultScope: 'all' | 'selected'
  fileNameTemplate: string
}

export interface AppearanceConfig {
  theme: 'dark' | 'light' | 'system'
  language: 'auto' | 'en' | 'zh_CN'
}

export interface AppConfig {
  notion: NotionConfig
  export: ExportConfig
  appearance: AppearanceConfig
  version: string
}

export interface ConfigValidationResult {
  isValid: boolean
  errors: string[]
}

export interface ExportTarget {
  type: 'local' | 'notion' | 'clipboard'
  label: string
  icon?: string
}

export interface ExportFormat {
  type: 'markdown' | 'json' | 'txt'
  label: string
  extension: string
  mimeType: string
}
