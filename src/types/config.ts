import type { LanguagePreference } from '../i18n/supported-languages'

export interface NotionPropertyConfig {
  enabled: boolean // 是否启用该属性
  propertyName: string // Notion数据库中的列名
  fallbackNames?: string[] // 备选列名（用于自动匹配）
}

export interface NotionPropertyMappings {
  url: NotionPropertyConfig
  exportedAt: NotionPropertyConfig
  platform: NotionPropertyConfig
  messageCount: NotionPropertyConfig
}

export interface NotionConfig {
  apiToken: string
  databaseId: string
  enabled: boolean
  propertyMappings?: NotionPropertyMappings
  includeProperties: boolean // 是否在数据库属性中导出元信息
}

export interface ObsidianConfig {
  enabled: boolean
  vaultName: string
  folderPath: string
  openMode: 'none' | 'note' | 'vault'
  strictMarkdown: boolean
  includeYamlFrontmatter: boolean
}

export interface SiyuanConfig {
  enabled: boolean
  apiUrl: string
  apiToken: string
  notebookId: string
  folderPath: string
  setBlockAttributes: boolean
}

export interface JoplinConfig {
  enabled: boolean
  apiUrl: string
  apiToken: string
  defaultNotebookId: string
  defaultTags: string[]
  includeMetadata: boolean
  authMethod: 'manual' | 'programmatic'
}

export interface MembershipConfig {
  enabled: boolean
  apiKey: string
}

// Base interface for notebook software configurations
export interface BaseNotebookConfig {
  enabled: boolean
}

export interface ExportConfig {
  defaultFormat: 'markdown' | 'json' | 'txt'
  defaultTarget: 'local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin'
  includeMetadata: boolean
  defaultScope: 'all' | 'selected'
  fileNameTemplate: string
  markdownTemplate: string
  messageTemplate: string
  visibleTargets: ('local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin')[]
}

export type FloatingButtonPosition =
  | 'top-right'
  | 'middle-right'
  | 'bottom-right'
  | 'bottom-left'
  | 'middle-left'
  | 'top-left'
  | 'hidden'

export interface AppearanceConfig {
  theme: 'dark' | 'light' | 'system'
  language: LanguagePreference
  floatingButtonPosition: FloatingButtonPosition
}

export interface AppConfig {
  notion: NotionConfig
  obsidian: ObsidianConfig
  siyuan: SiyuanConfig
  joplin: JoplinConfig
  membership: MembershipConfig
  export: ExportConfig
  appearance: AppearanceConfig
  version: string
}

export interface ConfigValidationResult {
  isValid: boolean
  errors: string[]
}

export interface ExportTarget {
  type: 'local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin'
  label: string
  icon?: string
}

export interface ExportFormat {
  type: 'markdown' | 'json' | 'txt'
  label: string
  extension: string
  mimeType: string
}

export interface NotebookSoftware {
  id: string
  name: string
  enabled: boolean
  configKey: keyof AppConfig
  icon?: string
  supportedFormats?: ('markdown' | 'json' | 'txt')[]
  description?: string
}

// Membership system related types
export interface MembershipUser {
  id: string
  email: string
  name: string
  created_at: string
  updated_at: string
}

export interface MembershipClient extends MembershipUser {
  company?: string
  address_1?: string
  address_2?: string
  city?: string
  state?: string
  country?: string
  postcode?: string
  phone?: string
  currency: string
  tax_exempt: boolean
  status: 'active' | 'inactive' | 'suspended'
}

export interface MembershipOrder {
  id: string
  client_id: string
  product_id: string
  title: string
  status: 'active' | 'pending_setup' | 'suspended' | 'canceled' | 'expired'
  created_at: string
  updated_at: string
  expires_at?: string
  period: string
  amount: number
  currency: string
}

export interface MembershipSubscription {
  id: string
  client_id: string
  order_id: string
  product_id: string
  title: string
  status: 'active' | 'expired' | 'canceled' | 'suspended'
  created_at: string
  expires_at?: string
  period: string
  amount: number
  currency: string
  auto_renew: boolean
}

export interface MembershipAuthResponse {
  result?: {
    id: number
    email: string
    name: string
    role: string
  }
  error?: string | null
}

export interface MembershipApiResponse<T = any> {
  result: 'success' | 'error'
  error?: string
  message?: string
  data?: T
  total?: number
  page?: number
  per_page?: number
}
