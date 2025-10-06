/**
 * 权限验证系统类型定义
 */

export enum FeatureLevel {
  FREE = 'free',
  PRO = 'pro',
}

export enum FeatureType {
  EXPORT = 'export',
  EXPORT_SCOPE = 'export_scope',
  METADATA_EXPORT = 'metadata_export',
  CUSTOM_TEMPLATE = 'custom_template',
}

export interface FeaturePermission {
  type: FeatureType
  level: FeatureLevel
  dailyLimit?: number // 每日次数限制，undefined表示无限制
  description: string
}

export interface PermissionCheckResult {
  allowed: boolean
  reason?: string
  upgradeRequired?: boolean
  remainingUsage?: number
}

export interface UsageRecord {
  date: string // YYYY-MM-DD
  count: number
}

export interface PermissionDeniedErrorDetails {
  featureType: FeatureType
  upgradeRequired?: boolean
  reason?: string
}

export interface MembershipStatus {
  isMember: boolean
  status: 'active' | 'expired' | 'none'
  expiryDate?: string
  remainingDays?: number
}

export interface DailyUsageStats {
  featureType: FeatureType
  used: number
  limit: number | null
  remaining: number
  isLimited: boolean
}

export interface PermissionStats {
  membershipStatus: MembershipStatus
  dailyUsage: DailyUsageStats[]
  nextResetDate: string // 下次重置时间
}
