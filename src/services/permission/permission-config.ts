/**
 * 权限配置定义
 * 基于官网Pricing页面定义的功能权限
 */

import { FeaturePermission, FeatureType, FeatureLevel } from './types'

export const FEATURE_PERMISSIONS: Record<FeatureType, FeaturePermission> = {
  /**
   * 基础导出功能
   * 免费版：每天5次导出
   * Pro版：无限制
   */
  [FeatureType.EXPORT]: {
    type: FeatureType.EXPORT,
    level: FeatureLevel.FREE,
    dailyLimit: 5, // 免费版每天5次
    description: 'Basic export functionality',
  },

  /**
   * 导出范围选择
   * 免费版：仅支持导出完整对话
   * Pro版：支持选定消息、按角色过滤
   */
  [FeatureType.EXPORT_SCOPE]: {
    type: FeatureType.EXPORT_SCOPE,
    level: FeatureLevel.PRO,
    description: 'Export selected messages or by role',
  },

  /**
   * 元数据导出
   * 免费版：不支持元数据
   * Pro版：支持平台、URL、时间戳等元数据
   */
  [FeatureType.METADATA_EXPORT]: {
    type: FeatureType.METADATA_EXPORT,
    level: FeatureLevel.PRO,
    description: 'Export with metadata (platform, URL, timestamp)',
  },

  /**
   * 自定义模板
   * 免费版：不支持
   * Pro版：支持创建自定义导出格式
   */
  [FeatureType.CUSTOM_TEMPLATE]: {
    type: FeatureType.CUSTOM_TEMPLATE,
    level: FeatureLevel.PRO,
    description: 'Create custom export templates',
  },
}

/**
 * 功能权限检查映射表
 * 用于快速判断某个操作需要什么权限
 */
export const FEATURE_PERMISSION_MAP = {
  // 导出相关权限
  'export:all': FeatureType.EXPORT,
  'export:selected': FeatureType.EXPORT_SCOPE,
  'export:user_messages': FeatureType.EXPORT_SCOPE,
  'export:assistant_messages': FeatureType.EXPORT_SCOPE,

  // 元数据相关权限
  'metadata:platform': FeatureType.METADATA_EXPORT,
  'metadata:url': FeatureType.METADATA_EXPORT,
  'metadata:timestamp': FeatureType.METADATA_EXPORT,

  // 模板相关权限
  'template:custom': FeatureType.CUSTOM_TEMPLATE,
} as const

/**
 * 错误消息定义
 */
export const PERMISSION_ERROR_MESSAGES = {
  [FeatureType.EXPORT]: {
    reason: `Daily export limit reached for Free plan. Upgrade to Pro for unlimited exports.`,
    title: 'Export Limit Reached',
  },
  [FeatureType.EXPORT_SCOPE]: {
    reason:
      'Selected message export is a Pro feature. Upgrade to export specific messages or filter by role.',
    title: 'Pro Feature Required',
  },
  [FeatureType.METADATA_EXPORT]: {
    reason:
      'Metadata export is a Pro feature. Upgrade to include platform info, URLs, and timestamps.',
    title: 'Pro Feature Required',
  },
  [FeatureType.CUSTOM_TEMPLATE]: {
    reason: 'Custom templates are a Pro feature. Upgrade to create your own export formats.',
    title: 'Pro Feature Required',
  },
} as const

/**
 * 功能描述文本
 */
export const FEATURE_DESCRIPTIONS = {
  [FeatureType.EXPORT]: {
    free: 'Up to 5 exports per day',
    pro: 'Unlimited exports',
  },
  [FeatureType.EXPORT_SCOPE]: {
    free: 'Export full conversations only',
    pro: 'Export selected messages or by role',
  },
  [FeatureType.METADATA_EXPORT]: {
    free: 'No metadata export',
    pro: 'Include platform, URL, timestamp, and more',
  },
  [FeatureType.CUSTOM_TEMPLATE]: {
    free: 'Standard export formats only',
    pro: 'Create custom export templates',
  },
} as const

/**
 * 获取功能权限配置
 */
export function getFeaturePermission(featureType: FeatureType): FeaturePermission {
  return FEATURE_PERMISSIONS[featureType]
}

/**
 * 检查功能是否需要Pro版本
 */
export function requiresPro(featureType: FeatureType): boolean {
  return getFeaturePermission(featureType).level === FeatureLevel.PRO
}

/**
 * 检查功能是否有每日限制
 */
export function hasDailyLimit(featureType: FeatureType): boolean {
  return getFeaturePermission(featureType).dailyLimit !== undefined
}

/**
 * 获取功能的每日限制
 */
export function getDailyLimit(featureType: FeatureType): number | null {
  const permission = getFeaturePermission(featureType)
  return permission.dailyLimit ?? null
}
