/**
 * 权限验证系统 - 导出文件
 * 提供统一的接口供其他模块使用
 */

// 类型定义
export type {
  FeatureLevel,
  FeatureType,
  FeaturePermission,
  PermissionCheckResult,
  UsageRecord,
  PermissionDeniedErrorDetails,
  MembershipStatus,
  DailyUsageStats,
  PermissionStats,
} from './types'

// 权限配置
export {
  FEATURE_PERMISSIONS,
  FEATURE_PERMISSION_MAP,
  PERMISSION_ERROR_MESSAGES,
  FEATURE_DESCRIPTIONS,
  getFeaturePermission,
  requiresPro,
  hasDailyLimit,
  getDailyLimit,
} from './permission-config'

// 使用次数追踪器
export { UsageTracker, getUsageTracker, resetUsageTracker } from './usage-tracker'

// 权限管理器
export {
  PermissionManager,
  PermissionDeniedError,
  getPermissionManager,
  resetPermissionManager,
} from './permission-manager'

// 默认导出权限管理器
export { PermissionManager as default } from './permission-manager'
