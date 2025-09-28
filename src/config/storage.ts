import { AppConfig, ConfigValidationResult } from '../types/config'
import { DEFAULT_CONFIG } from './defaults'
import { CryptoUtils } from '../utils/crypto'
import {
  exportConfig as serializeConfig,
  importConfig as deserializeConfig,
  migrateConfig,
} from './serializer'

const STORAGE_KEY = 'chat2note_config'

class ConfigStorage {
  private isInitialized = false

  async init(): Promise<void> {
    if (this.isInitialized) return

    // 确保配置存在
    const config = await this.getConfig()
    if (!config) {
      await this.saveConfig(DEFAULT_CONFIG)
    }

    this.isInitialized = true
  }

  async getConfig(): Promise<AppConfig | null> {
    try {
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome
      const result = await storage.storage.sync.get(STORAGE_KEY)
      const stored = result[STORAGE_KEY]

      if (!stored) return null

      // 如果是旧版本配置，进行迁移
      return migrateConfig(stored)
    } catch (error) {
      console.error('Error getting config:', error)
      return null
    }
  }

  async saveConfig(config: AppConfig): Promise<void> {
    try {
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome
      const configToPersist: AppConfig = {
        ...config,
        version: DEFAULT_CONFIG.version,
      }
      await storage.storage.sync.set({
        [STORAGE_KEY]: configToPersist,
      })
    } catch (error) {
      console.error('Error saving config:', error)
      throw error
    }
  }

  async updateConfig(updates: Partial<AppConfig>): Promise<AppConfig> {
    const current = (await this.getConfig()) || DEFAULT_CONFIG
    const updated = { ...current, ...updates }

    await this.saveConfig(updated)
    return updated
  }

  async resetConfig(): Promise<void> {
    await this.saveConfig(DEFAULT_CONFIG)
  }

  async validateConfig(config: AppConfig): Promise<ConfigValidationResult> {
    const errors: string[] = []

    // 验证Notion配置
    if (config.notion.enabled) {
      if (!config.notion.apiToken) {
        errors.push('Notion API Token is required when Notion integration is enabled')
      }

      if (!config.notion.databaseId) {
        errors.push('Notion Database ID is required when Notion integration is enabled')
      } else if (!/^[a-f0-9]{32}$/.test(config.notion.databaseId.replace(/-/g, ''))) {
        errors.push('Notion Database ID format is invalid')
      }
    }

    // 验证导出配置
    if (!['markdown', 'json', 'txt'].includes(config.export.defaultFormat)) {
      errors.push('Invalid default export format')
    }

    if (!['local', 'notion', 'clipboard'].includes(config.export.defaultTarget)) {
      errors.push('Invalid default export target')
    }

    // 验证文件名模板
    if (!config.export.fileNameTemplate || config.export.fileNameTemplate.trim() === '') {
      errors.push('Filename template cannot be empty')
    }

    return {
      isValid: errors.length === 0,
      errors,
    }
  }

  async isNotionConfigured(): Promise<boolean> {
    const config = await this.getConfig()
    if (!config || !config.notion.enabled) return false

    // 检查数据库ID
    if (!config.notion.databaseId) return false

    // 检查API token - 如果配置中是加密占位符，则检查实际存储的加密token
    if (config.notion.apiToken) {
      return true
    }

    // 如果配置中的token为空，可能是加密存储的占位符，检查真实的加密token
    try {
      const realToken = await CryptoUtils.getApiToken()
      return !!realToken
    } catch {
      return false
    }
  }

  async exportConfig(options: { as?: 'blob' | 'string' } = {}): Promise<Blob | string> {
    const { as = 'blob' } = options
    const config = (await this.getConfig()) ?? DEFAULT_CONFIG
    const serialized = serializeConfig(config)

    if (as === 'string') {
      return serialized
    }

    return new Blob([serialized], { type: 'application/json' })
  }

  async importConfig(raw: string | Blob): Promise<AppConfig> {
    const content = typeof raw === 'string' ? raw : await raw.text()
    const { config } = deserializeConfig(content)

    const validation = await this.validateConfig(config)
    if (!validation.isValid) {
      throw new Error(validation.errors.join(', '))
    }

    await this.saveConfig(config)

    return config
  }
}

export const configStorage = new ConfigStorage()

// 初始化配置存储
configStorage.init().catch(console.error)
