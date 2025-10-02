export interface NotionConfig {
  apiToken: string
  databaseId: string
  enabled: boolean
}

export interface ExportConfig {
  defaultFormat: 'markdown' | 'json' | 'txt'
  defaultTarget: 'local' | 'notion' | 'clipboard' | 'obsidian'
  includeMetadata: boolean
  defaultScope: 'all' | 'selected'
  fileNameTemplate: string
}

export interface ObsidianConfig {
  enabled: boolean
  vaultName: string
  folderPath: string
  openMode: 'none' | 'note' | 'vault'
  strictMarkdown: boolean
}

export interface AppearanceConfig {
  theme: 'dark' | 'light' | 'system'
  language: 'auto' | 'en' | 'zh_CN' | 'fr' | 'de'
}

export interface AppConfig {
  notion: NotionConfig
  export: ExportConfig
  obsidian: ObsidianConfig
  appearance: AppearanceConfig
  version: string
}

export interface ConfigValidationResult {
  isValid: boolean
  errors: string[]
}

export interface ExportTarget {
  type: 'local' | 'notion' | 'clipboard' | 'obsidian'
  label: string
  icon?: string
}

export interface ExportFormat {
  type: 'markdown' | 'json' | 'txt'
  label: string
  extension: string
  mimeType: string
}
