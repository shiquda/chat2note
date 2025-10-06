/**
 * 使用次数追踪器
 * 负责跟踪每日功能使用次数
 */

import type { FeatureType, UsageRecord, DailyUsageStats } from './types'

/**
 * 使用次数追踪器
 */
export class UsageTracker {
  private storageKey = 'chat2note_usage_tracker'

  /**
   * 获取今日使用次数
   */
  async getTodayUsage(featureType: FeatureType): Promise<number> {
    const today = this.getToday()
    const record = await this.getUsageRecord(featureType)

    if (record?.date === today) {
      return record.count
    }
    return 0
  }

  /**
   * 增加使用次数
   */
  async incrementUsage(featureType: FeatureType): Promise<number> {
    const today = this.getToday()
    const record = await this.getUsageRecord(featureType)

    if (record?.date === today) {
      const updatedRecord = { ...record, count: record.count + 1 }
      await this.saveUsageRecord(featureType, updatedRecord)
      return updatedRecord.count
    } else {
      // 新的一天，重置计数
      const newRecord = { date: today, count: 1 }
      await this.saveUsageRecord(featureType, newRecord)
      return newRecord.count
    }
  }

  /**
   * 检查是否超过每日限制
   */
  async checkDailyLimit(featureType: FeatureType, limit: number): Promise<boolean> {
    const todayUsage = await this.getTodayUsage(featureType)
    return todayUsage < limit
  }

  /**
   * 获取剩余次数
   */
  async getRemainingUsage(featureType: FeatureType, limit: number): Promise<number> {
    const todayUsage = await this.getTodayUsage(featureType)
    return Math.max(0, limit - todayUsage)
  }

  /**
   * 获取所有功能的今日使用统计
   */
  async getTodayUsageStats(
    featureTypes: FeatureType[],
    limits: Record<FeatureType, number>
  ): Promise<DailyUsageStats[]> {
    const today = this.getToday()
    const stats: DailyUsageStats[] = []

    for (const featureType of featureTypes) {
      const record = await this.getUsageRecord(featureType)
      const limit = limits[featureType]
      const used = record?.date === today ? record.count : 0
      const remaining = Math.max(0, limit - used)

      stats.push({
        featureType,
        used,
        limit,
        remaining,
        isLimited: limit !== Infinity,
      })
    }

    return stats
  }

  /**
   * 获取下次重置时间（明天0点）
   */
  getNextResetDate(): string {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(0, 0, 0, 0)
    return tomorrow.toISOString()
  }

  /**
   * 清理旧的使用记录（可选的维护功能）
   */
  async cleanupOldRecords(daysToKeep: number = 7): Promise<void> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)
    cutoffDate.setHours(0, 0, 0, 0)

    try {
      const allStorage = await chrome.storage.local.get()
      const keysToDelete: string[] = []

      for (const [key, value] of Object.entries(allStorage)) {
        if (key.startsWith(`${this.storageKey}_`)) {
          const record = value as UsageRecord
          if (record && new Date(record.date) < cutoffDate) {
            keysToDelete.push(key)
          }
        }
      }

      if (keysToDelete.length > 0) {
        await chrome.storage.local.remove(keysToDelete)
        console.log(`[UsageTracker] Cleaned up ${keysToDelete.length} old usage records`)
      }
    } catch (error) {
      console.error('[UsageTracker] Error during cleanup:', error)
    }
  }

  /**
   * 重置指定功能的使用次数（调试用）
   */
  async resetUsage(featureType: FeatureType): Promise<void> {
    const key = `${this.storageKey}_${featureType}`
    await chrome.storage.local.remove(key)
    console.log(`[UsageTracker] Reset usage for ${featureType}`)
  }

  /**
   * 获取所有使用记录（调试用）
   */
  async getAllUsageRecords(): Promise<Record<string, UsageRecord>> {
    const allStorage = await chrome.storage.local.get()
    const records: Record<string, UsageRecord> = {}

    for (const [key, value] of Object.entries(allStorage)) {
      if (key.startsWith(`${this.storageKey}_`)) {
        records[key] = value as UsageRecord
      }
    }

    return records
  }

  /**
   * 导出使用数据（调试/数据迁移用）
   */
  async exportUsageData(): Promise<Record<string, UsageRecord>> {
    return this.getAllUsageRecords()
  }

  /**
   * 导入使用数据（调试/数据迁移用）
   */
  async importUsageData(data: Record<string, UsageRecord>): Promise<void> {
    await chrome.storage.local.set(data)
    console.log(`[UsageTracker] Imported ${Object.keys(data).length} usage records`)
  }

  // 私有方法实现
  private getToday(): string {
    return new Date().toISOString().split('T')[0]
  }

  private async getUsageRecord(featureType: FeatureType): Promise<UsageRecord | null> {
    try {
      const key = `${this.storageKey}_${featureType}`
      const data = await chrome.storage.local.get(key)
      return data[key] || null
    } catch (error) {
      console.error(`[UsageTracker] Error getting usage record for ${featureType}:`, error)
      return null
    }
  }

  private async saveUsageRecord(featureType: FeatureType, record: UsageRecord): Promise<void> {
    try {
      const key = `${this.storageKey}_${featureType}`
      await chrome.storage.local.set({
        [key]: record,
      })
    } catch (error) {
      console.error(`[UsageTracker] Error saving usage record for ${featureType}:`, error)
      throw error
    }
  }
}

// 创建单例实例
let usageTrackerInstance: UsageTracker | null = null

/**
 * 获取使用次数追踪器单例
 */
export function getUsageTracker(): UsageTracker {
  if (!usageTrackerInstance) {
    usageTrackerInstance = new UsageTracker()
  }
  return usageTrackerInstance
}

/**
 * 重置单例实例（主要用于测试）
 */
export function resetUsageTracker(): void {
  usageTrackerInstance = null
}
