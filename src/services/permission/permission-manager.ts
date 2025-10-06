/**
 * 权限管理器
 * 核心逻辑：检查功能权限、管理会员状态、处理使用限制
 */

import { FeatureType, PermissionCheckResult, MembershipStatus, PermissionStats } from './types'
import { MembershipService } from '../membership'
import { UsageTracker, getUsageTracker } from './usage-tracker'
import {
  getFeaturePermission,
  PERMISSION_ERROR_MESSAGES,
  FEATURE_PERMISSIONS,
  requiresPro,
  hasDailyLimit,
  getDailyLimit,
} from './permission-config'

/**
 * 权限拒绝错误
 */
export class PermissionDeniedError extends Error {
  public details: {
    featureType: FeatureType
    upgradeRequired?: boolean
    reason?: string
  }

  constructor(
    message: string,
    details: {
      featureType: FeatureType
      upgradeRequired?: boolean
      reason?: string
    }
  ) {
    super(message)
    this.name = 'PermissionDeniedError'
    this.details = details
  }
}

/**
 * 权限管理器
 */
export class PermissionManager {
  private membershipService: MembershipService
  private usageTracker: UsageTracker
  private membershipStatus: MembershipStatus | null = null
  private lastStatusCheck: number = 0
  private readonly STATUS_CACHE_DURATION = 5 * 60 * 1000 // 5分钟缓存

  constructor(membershipService: MembershipService) {
    this.membershipService = membershipService
    this.usageTracker = getUsageTracker()
    // 初始化时清除旧的缓存，确保获取最新的会员状态
    this.clearMembershipCache()
  }

  /**
   * 检查功能权限
   * @param featureType 功能类型
   * @param options 选项配置
   * @returns 权限检查结果
   */
  async checkPermission(
    featureType: FeatureType,
    options: {
      skipUsageIncrement?: boolean
      skipMemberCheck?: boolean
      forceRefresh?: boolean
    } = {}
  ): Promise<PermissionCheckResult> {
    console.log('[PermissionManager] checkPermission called:', { featureType, options })

    try {
      // 1. 如果强制刷新，清除缓存
      if (options.forceRefresh) {
        console.log('[PermissionManager] Force refresh requested, clearing cache')
        this.clearMembershipCache()
      }

      // 2. 获取会员状态
      const membershipStatus = options.skipMemberCheck
        ? { isMember: false, status: 'none' as const }
        : await this.getMembershipStatus()

      console.log('[PermissionManager] Membership status:', membershipStatus)
      console.log(
        '[PermissionManager] Feature type:',
        featureType,
        'requiresPro:',
        requiresPro(featureType)
      )

      // 2. Pro功能检测
      if (requiresPro(featureType)) {
        if (!membershipStatus.isMember || membershipStatus.status !== 'active') {
          return {
            allowed: false,
            reason: PERMISSION_ERROR_MESSAGES[featureType].reason,
            upgradeRequired: true,
          }
        }
        // Pro会员直接放行
        return { allowed: true, remainingUsage: -1 } // -1 表示无限制
      }

      // 3. 免费功能 - 检查每日限制
      if (hasDailyLimit(featureType)) {
        const limit = getDailyLimit(featureType)!
        console.log('[PermissionManager] Feature has daily limit:', { featureType, limit })

        // Pro会员无限制
        if (membershipStatus.isMember && membershipStatus.status === 'active') {
          console.log('[PermissionManager] Active Pro member detected, allowing unlimited usage')
          // 增加使用次数（为了统计），但不限制
          if (!options.skipUsageIncrement) {
            await this.usageTracker.incrementUsage(featureType)
          }
          return { allowed: true, remainingUsage: -1 } // -1 表示无限制
        }

        console.log('[PermissionManager] Not an active Pro member, checking daily limit')
        // 免费用户检查次数限制
        const canUse = await this.usageTracker.checkDailyLimit(featureType, limit)
        console.log('[PermissionManager] Daily limit check result:', { canUse, limit, featureType })

        if (!canUse) {
          return {
            allowed: false,
            reason: PERMISSION_ERROR_MESSAGES[featureType].reason,
            upgradeRequired: true,
            remainingUsage: 0,
          }
        }

        // 增加使用次数（可选）
        if (!options.skipUsageIncrement) {
          await this.usageTracker.incrementUsage(featureType)
        }

        const remaining = await this.usageTracker.getRemainingUsage(featureType, limit)

        console.log('[PermissionManager] Free user usage allowed, remaining:', remaining)
        return {
          allowed: true,
          remainingUsage: remaining,
        }
      }

      // 4. 无限制的免费功能
      console.log('[PermissionManager] Feature has no limits, allowing')
      return { allowed: true }
    } catch (error) {
      console.error('[PermissionManager] Error checking permission:', error)

      // 在错误情况下，为了保护用户体验，允许基本功能但记录错误
      if (featureType === FeatureType.EXPORT) {
        return {
          allowed: false,
          reason: 'Unable to verify permission. Please try again.',
        }
      }

      return { allowed: true }
    }
  }

  /**
   * 清除会员状态缓存
   */
  clearMembershipCache(): void {
    console.log('[PermissionManager] Clearing membership status cache')
    this.membershipStatus = null
    this.lastStatusCheck = 0
  }

  /**
   * 批量检查多个功能权限
   */
  async checkMultiplePermissions(
    featureTypes: FeatureType[],
    options: { skipUsageIncrement?: boolean } = {}
  ): Promise<Record<FeatureType, PermissionCheckResult>> {
    const results: Record<FeatureType, PermissionCheckResult> = {} as Record<
      FeatureType,
      PermissionCheckResult
    >

    for (const featureType of featureTypes) {
      results[featureType] = await this.checkPermission(featureType, options)
    }

    return results
  }

  /**
   * 获取会员状态（带缓存）
   */
  async getMembershipStatus(): Promise<MembershipStatus> {
    const now = Date.now()

    // 缓存检查
    if (this.membershipStatus && now - this.lastStatusCheck < this.STATUS_CACHE_DURATION) {
      console.log('[PermissionManager] Using cached membership status:', this.membershipStatus)
      return this.membershipStatus
    }

    try {
      // 检查API Key是否配置
      const isConfigured = this.membershipService.isConfigured()
      console.log('[PermissionManager] Membership service configured:', isConfigured)

      if (!isConfigured) {
        console.log('[PermissionManager] Membership API key not configured, treating as free user')
        this.membershipStatus = {
          isMember: false,
          status: 'none',
        }
        this.lastStatusCheck = now
        return this.membershipStatus
      }

      // 获取会员状态
      console.log('[PermissionManager] Fetching membership status...')
      const status = await this.membershipService.getMembershipStatus()
      console.log('[PermissionManager] Membership status fetched:', status)

      this.membershipStatus = status
      this.lastStatusCheck = now

      return this.membershipStatus
    } catch (error) {
      console.error('[PermissionManager] Error getting membership status:', error)

      // 错误时返回非会员状态，但不设置缓存，让下次可以重试
      console.log('[PermissionManager] Treating as free user due to error, not caching result')
      return {
        isMember: false,
        status: 'none',
      }
    }
  }

  /**
   * 强制刷新会员状态
   */
  async refreshMembershipStatus(): Promise<MembershipStatus> {
    this.lastStatusCheck = 0
    this.membershipStatus = null
    return this.getMembershipStatus()
  }

  /**
   * 获取权限统计信息
   */
  async getPermissionStats(): Promise<PermissionStats> {
    const membershipStatus = await this.getMembershipStatus()

    // 获取有每日限制的功能类型
    const limitedFeatures = Object.entries(FEATURE_PERMISSIONS)
      .filter(([_, permission]) => hasDailyLimit(permission.type))
      .map(([_, permission]) => permission.type)

    const limits: Record<FeatureType, number> = {} as Record<FeatureType, number>
    limitedFeatures.forEach(feature => {
      limits[feature] = getDailyLimit(feature)!
    })

    const dailyUsage = await this.usageTracker.getTodayUsageStats(limitedFeatures, limits)

    return {
      membershipStatus,
      dailyUsage,
      nextResetDate: this.usageTracker.getNextResetDate(),
    }
  }

  /**
   * 检查会员是否即将过期
   */
  async checkExpiryWarning(): Promise<{ showWarning: boolean; daysLeft?: number }> {
    const membershipStatus = await this.getMembershipStatus()

    if (membershipStatus.isMember && membershipStatus.remainingDays !== undefined) {
      const daysLeft = membershipStatus.remainingDays
      return {
        showWarning: daysLeft <= 7 && daysLeft > 0,
        daysLeft,
      }
    }

    return { showWarning: false }
  }

  /**
   * 获取功能限制提示
   */
  getFeatureLimitMessage(featureType: FeatureType): string {
    const permission = getFeaturePermission(featureType)
    const errorMessage = PERMISSION_ERROR_MESSAGES[featureType]

    if (requiresPro(featureType)) {
      return errorMessage.reason
    }

    if (hasDailyLimit(featureType)) {
      const limit = getDailyLimit(featureType)!
      return `Free plan: ${limit} ${permission.description.toLowerCase()} per day.`
    }

    return permission.description
  }

  /**
   * 预检查操作是否会被阻止（不增加使用次数）
   */
  async previewPermissionCheck(featureType: FeatureType): Promise<{
    allowed: boolean
    reason?: string
    upgradeRequired?: boolean
    remainingUsage?: number
  }> {
    return this.checkPermission(featureType, { skipUsageIncrement: true })
  }

  /**
   * 重置使用次数（管理员功能）
   */
  async resetUsage(featureType?: FeatureType): Promise<void> {
    if (featureType) {
      await this.usageTracker.resetUsage(featureType)
    } else {
      // 重置所有功能的使用次数
      const features = Object.values(FEATURE_PERMISSIONS)
      for (const permission of features) {
        if (hasDailyLimit(permission.type)) {
          await this.usageTracker.resetUsage(permission.type)
        }
      }
    }
  }

  /**
   * 获取调试信息
   */
  async getDebugInfo(): Promise<{
    membershipStatus: MembershipStatus
    usageRecords: Record<string, { date: string; count: number }>
    cacheInfo: { lastStatusCheck: number; cacheDuration: number }
  }> {
    return {
      membershipStatus: await this.getMembershipStatus(),
      usageRecords: await this.usageTracker.getAllUsageRecords(),
      cacheInfo: {
        lastStatusCheck: this.lastStatusCheck,
        cacheDuration: this.STATUS_CACHE_DURATION,
      },
    }
  }
}

// 创建单例实例
let permissionManagerInstance: PermissionManager | null = null

/**
 * 获取权限管理器单例
 */
export function getPermissionManager(membershipService?: MembershipService): PermissionManager {
  if (!permissionManagerInstance) {
    if (!membershipService) {
      throw new Error('MembershipService is required to create PermissionManager instance')
    }
    permissionManagerInstance = new PermissionManager(membershipService)
  }
  return permissionManagerInstance
}

/**
 * 重置权限管理器单例（主要用于测试）
 */
export function resetPermissionManager(): void {
  permissionManagerInstance = null
}

/**
 * 清除所有权限管理器缓存（全局方法）
 */
export function clearAllPermissionCaches(): void {
  if (permissionManagerInstance) {
    console.log('[PermissionManager] Global cache clear requested')
    permissionManagerInstance.clearMembershipCache()
  }
}
