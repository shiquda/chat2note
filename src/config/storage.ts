import { AppConfig, ConfigValidationResult } from '../types/config';
import { DEFAULT_CONFIG } from './defaults';

const STORAGE_KEY = 'chat2note_config';
const ENCRYPTION_KEY = 'chat2note_encryption_key';

class ConfigStorage {
  private isInitialized = false;

  async init(): Promise<void> {
    if (this.isInitialized) return;

    // 确保配置存在
    const config = await this.getConfig();
    if (!config) {
      await this.saveConfig(DEFAULT_CONFIG);
    }

    this.isInitialized = true;
  }

  async getConfig(): Promise<AppConfig | null> {
    try {
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
      const result = await storage.storage.sync.get(STORAGE_KEY);
      const stored = result[STORAGE_KEY];

      if (!stored) return null;

      // 如果是旧版本配置，进行迁移
      return this.migrateConfig(stored);
    } catch (error) {
      console.error('Error getting config:', error);
      return null;
    }
  }

  async saveConfig(config: AppConfig): Promise<void> {
    try {
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
      await storage.storage.sync.set({
        [STORAGE_KEY]: config
      });
    } catch (error) {
      console.error('Error saving config:', error);
      throw error;
    }
  }

  async updateConfig(updates: Partial<AppConfig>): Promise<AppConfig> {
    const current = await this.getConfig() || DEFAULT_CONFIG;
    const updated = { ...current, ...updates };

    await this.saveConfig(updated);
    return updated;
  }

  async resetConfig(): Promise<void> {
    await this.saveConfig(DEFAULT_CONFIG);
  }

  async validateConfig(config: AppConfig): Promise<ConfigValidationResult> {
    const errors: string[] = [];

    // 验证Notion配置
    if (config.notion.enabled) {
      if (!config.notion.apiToken) {
        errors.push('Notion API Token is required when Notion integration is enabled');
      }

      if (!config.notion.databaseId) {
        errors.push('Notion Database ID is required when Notion integration is enabled');
      } else if (!/^[a-f0-9]{32}$/.test(config.notion.databaseId.replace(/-/g, ''))) {
        errors.push('Notion Database ID format is invalid');
      }
    }

    // 验证导出配置
    if (!['markdown', 'json', 'txt'].includes(config.export.defaultFormat)) {
      errors.push('Invalid default export format');
    }

    if (!['local', 'notion', 'clipboard'].includes(config.export.defaultTarget)) {
      errors.push('Invalid default export target');
    }

    // 验证文件名模板
    if (!config.export.fileNameTemplate || config.export.fileNameTemplate.trim() === '') {
      errors.push('Filename template cannot be empty');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  async isNotionConfigured(): Promise<boolean> {
    const config = await this.getConfig();
    if (!config || !config.notion.enabled) return false;

    return !!(config.notion.apiToken && config.notion.databaseId);
  }

  async getEncryptedToken(): Promise<string | null> {
    try {
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
      const result = await storage.storage.local.get(ENCRYPTION_KEY);
      return result[ENCRYPTION_KEY] || null;
    } catch (error) {
      console.error('Error getting encrypted token:', error);
      return null;
    }
  }

  async saveEncryptedToken(token: string): Promise<void> {
    try {
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
      await storage.storage.local.set({
        [ENCRYPTION_KEY]: token
      });
    } catch (error) {
      console.error('Error saving encrypted token:', error);
      throw error;
    }
  }

  async clearEncryptedToken(): Promise<void> {
    try {
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
      await storage.storage.local.remove(ENCRYPTION_KEY);
    } catch (error) {
      console.error('Error clearing encrypted token:', error);
      throw error;
    }
  }

  private migrateConfig(stored: any): AppConfig {
    // 如果存储的配置是旧版本，进行迁移
    if (!stored.version) {
      // 旧版本迁移逻辑
      return {
        ...DEFAULT_CONFIG,
        ...stored,
        version: DEFAULT_CONFIG.version
      };
    }

    return stored;
  }
}

export const configStorage = new ConfigStorage();

// 初始化配置存储
configStorage.init().catch(console.error);