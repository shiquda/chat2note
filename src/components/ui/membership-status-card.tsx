/**
 * 会员状态卡片组件
 * 在Options页面显示当前用户的会员状态和使用统计
 */

import React, { useState, useEffect, useCallback } from 'react'
import {
  IconCrown as Crown,
  IconRefresh as RefreshCw,
  IconChartBar as BarChart3,
  IconClock as Clock,
  IconExternalLink as ExternalLink,
  IconAlertCircle as AlertCircle,
  IconCircleCheck as CheckCircle,
  IconX as XCircle,
  IconSparkles as Sparkles,
  IconLock as Lock,
} from '@tabler/icons-react'
import { MEMBERSHIP_API_CONFIG } from '../../config/membership-api'
import { getUsageTracker } from '../../services/permission/usage-tracker'
import { FeatureType } from '../../services/permission/types'
import { MembershipService } from '../../services/membership'
import { useTranslation } from '../../i18n/react'
import './pro-badge.css'

const PRO_GRADIENT_CLASSES = 'bg-gradient-to-r from-[#7c3aed] via-[#6366f1] to-[#0ea5e9]'
const PRO_GRADIENT_SOFT_CLASSES =
  'bg-gradient-to-r from-[#ede9fe] via-[#e0f2fe] to-[#cffafe] dark:from-[#1f1b4b] dark:via-[#102a43] dark:to-[#083344]'
const PRO_GLOW_CLASS = 'shadow-[0_12px_32px_rgba(99,102,241,0.28)]'

const PRO_BADGE_ICON_SIZE = {
  xs: 12,
  sm: 14,
  md: 16,
} as const

export const ProBadge: React.FC<{ size?: 'xs' | 'sm' | 'md' }> = ({ size = 'sm' }) => (
  <span className={`pro-icon-only pro-icon-only--${size}`}>
    <Crown size={PRO_BADGE_ICON_SIZE[size]} strokeWidth={2.3} />
  </span>
)

export const ProIcon: React.FC<{ size?: 'xs' | 'sm' | 'md' }> = ({ size = 'sm' }) => {
  const t = useTranslation()

  return (
    <span
      className={`pro-icon-only pro-icon-only--${size}`}
      title={size === 'xs' ? t('pro_feature_tooltip') : undefined}
    >
      <Crown size={PRO_BADGE_ICON_SIZE[size]} strokeWidth={2.3} />
    </span>
  )
}

interface MembershipStatusCardProps {
  membershipConfig?: {
    enabled: boolean
    apiKey: string
  }
  onRefresh?: () => void
}

export const MembershipStatusCard: React.FC<MembershipStatusCardProps> = ({
  membershipConfig,
  onRefresh,
}) => {
  const [membershipStatus, setMembershipStatus] = useState<{
    isMember: boolean
    status: 'active' | 'expired' | 'none'
    expiryDate?: string
    remainingDays?: number
  } | null>(null)
  const [usageStats, setUsageStats] = useState<{
    todayExports: number
    dailyLimit: number
    remaining: number
    nextReset: string
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadMembershipStatus = useCallback(async () => {
    if (!membershipConfig?.apiKey) return

    try {
      const service = new MembershipService(membershipConfig)
      const status = await service.getMembershipStatus()
      setMembershipStatus(status)
      setError(null)
    } catch {
      console.error('Failed to load membership status')
      setError('Failed to load membership status')
      setMembershipStatus(null)
    }
  }, [membershipConfig])

  useEffect(() => {
    if (membershipConfig?.enabled && membershipConfig.apiKey) {
      loadMembershipStatus()
      loadUsageStats()
    }
  }, [membershipConfig, loadMembershipStatus])

  const loadUsageStats = async () => {
    try {
      const usageTracker = getUsageTracker()
      const todayUsage = await usageTracker.getTodayUsage(FeatureType.EXPORT)
      const dailyLimit = 5 // 免费版每日限制
      const remaining = Math.max(0, dailyLimit - todayUsage)
      const nextReset = usageTracker.getNextResetDate()

      setUsageStats({
        todayExports: todayUsage,
        dailyLimit,
        remaining,
        nextReset,
      })
    } catch {
      console.error('Failed to load usage stats')
    }
  }

  const handleRefresh = async () => {
    setLoading(true)
    setError(null)

    try {
      await loadMembershipStatus()
      await loadUsageStats()
      onRefresh?.()
    } catch {
      setError('Failed to refresh status')
    } finally {
      setLoading(false)
    }
  }

  const getStatusIcon = () => {
    if (!membershipStatus) {
      return <AlertCircle size={20} className="text-gray-400" />
    }

    if (membershipStatus.isMember && membershipStatus.status === 'active') {
      return <Crown size={20} className="text-white drop-shadow-[0_4px_12px_rgba(15,23,42,0.35)]" />
    }

    if (membershipStatus.status === 'expired') {
      return <XCircle size={20} className="text-red-500" />
    }

    return <CheckCircle size={20} className="text-green-500" />
  }

  const getStatusText = () => {
    if (!membershipStatus) {
      return 'Not Connected'
    }

    if (membershipStatus.isMember && membershipStatus.status === 'active') {
      return `Pro Member${membershipStatus.remainingDays ? ` (${membershipStatus.remainingDays} days left)` : ''}`
    }

    if (membershipStatus.status === 'expired') {
      return 'Membership Expired'
    }

    return 'Free User'
  }

  const getStatusColor = () => {
    if (!membershipStatus) {
      return 'bg-gray-100 text-gray-600 border-gray-200'
    }

    if (membershipStatus.isMember && membershipStatus.status === 'active') {
      return `${PRO_GRADIENT_CLASSES} text-white border-transparent ${PRO_GLOW_CLASS}`
    }

    if (membershipStatus.status === 'expired') {
      return 'bg-red-50 text-red-700 border-red-200'
    }

    return 'bg-green-50 text-green-700 border-green-200'
  }

  const formatNextReset = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  }

  if (!membershipConfig?.enabled) {
    return (
      <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <Crown size={32} className="mx-auto mb-2 opacity-50" />
          <p className="font-medium">Membership Not Enabled</p>
          <p className="text-sm mt-1">Enable membership to access Pro features</p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
      <div
        className="pointer-events-none absolute inset-x-0 -top-12 h-32 opacity-70 blur-3xl"
        style={{
          backgroundImage:
            'radial-gradient(circle at top, rgba(124, 58, 237, 0.25), transparent 65%)',
        }}
      />
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center">
          <div className={`p-2 rounded-lg mr-3 ${getStatusColor()}`}>{getStatusIcon()}</div>
          <div>
            <div className="flex items-center gap-2">
              <ProBadge size="sm" />
              <h3 className="font-semibold text-gray-900 dark:text-white">Membership Status</h3>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">{getStatusText()}</p>
          </div>
        </div>

        <button
          onClick={handleRefresh}
          disabled={loading}
          className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors disabled:opacity-50"
          title="Refresh status"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 mb-4">
          <div className="flex items-center">
            <AlertCircle size={16} className="text-red-500 mr-2" />
            <span className="text-sm text-red-700 dark:text-red-300">{error}</span>
          </div>
        </div>
      )}

      {/* Usage Stats */}
      {usageStats && !membershipStatus?.isMember && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <BarChart3 size={16} className="text-indigo-500 dark:text-indigo-300 mr-2" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Today&apos;s Usage
              </span>
            </div>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {usageStats.todayExports} / {usageStats.dailyLimit} exports
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all duration-300 ${
                usageStats.remaining <= 1
                  ? 'bg-red-500'
                  : usageStats.remaining <= 2
                    ? 'bg-yellow-500'
                    : 'bg-green-500'
              }`}
              style={{
                width: `${Math.min((usageStats.todayExports / usageStats.dailyLimit) * 100, 100)}%`,
              }}
            />
          </div>

          {/* Remaining Info */}
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center text-gray-600 dark:text-gray-400">
              <Clock size={14} className="mr-1" />
              <span>Resets in {formatNextReset(usageStats.nextReset)}</span>
            </div>
            <span
              className={`font-medium ${
                usageStats.remaining <= 1
                  ? 'text-red-600 dark:text-red-400'
                  : usageStats.remaining <= 2
                    ? 'text-yellow-600 dark:text-yellow-400'
                    : 'text-green-600 dark:text-green-400'
              }`}
            >
              {usageStats.remaining} left
            </span>
          </div>
        </div>
      )}

      {!membershipStatus?.isMember && (
        <div
          className={`mt-4 rounded-xl border border-indigo-200/70 dark:border-indigo-900/50 p-4 ${PRO_GRADIENT_SOFT_CLASSES}`}
        >
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-lg ${PRO_GRADIENT_CLASSES} text-white ${PRO_GLOW_CLASS}`}>
              <Sparkles size={18} className="drop-shadow-[0_4px_12px_rgba(15,23,42,0.35)]" />
            </div>
            <div className="space-y-1 text-indigo-900 dark:text-indigo-100">
              <p className="text-sm font-semibold tracking-wide uppercase">Unlock Pro Mode</p>
              <p className="text-sm opacity-90">
                Enjoy unlimited exports, advanced templates, and priority support when you upgrade.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Membership Details */}
      {membershipStatus && membershipStatus.isMember && (
        <div className="space-y-3">
          {membershipStatus.expiryDate && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">Expires on</span>
              <span className="text-gray-900 dark:text-white font-medium">
                {new Date(membershipStatus.expiryDate).toLocaleDateString()}
              </span>
            </div>
          )}

          <div
            className={`rounded-lg p-3 border border-indigo-200/70 dark:border-indigo-800/60 ${PRO_GRADIENT_SOFT_CLASSES}`}
          >
            <div className="flex items-center">
              <Crown
                size={16}
                className="text-[#7c3aed] dark:text-indigo-200 mr-2 drop-shadow-[0_4px_12px_rgba(15,23,42,0.35)]"
              />
              <div className="flex-1">
                <p className="text-sm font-medium text-indigo-700 dark:text-indigo-100">
                  Pro Benefits Active
                </p>
                <p className="text-xs text-indigo-600 dark:text-indigo-200/90 mt-1">
                  Unlimited exports • Advanced features • Priority support
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      {!membershipStatus?.isMember && (
        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <a
            href={MEMBERSHIP_API_CONFIG.registerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`block w-full py-2 px-4 ${PRO_GRADIENT_CLASSES} hover:brightness-110 text-white font-semibold rounded-lg transition-all duration-200 text-center ${PRO_GLOW_CLASS}`}
          >
            Upgrade to Pro
            <ExternalLink size={14} className="inline ml-1" />
          </a>
        </div>
      )}

      {membershipStatus?.status === 'expired' && (
        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <a
            href={MEMBERSHIP_API_CONFIG.registerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full py-2 px-4 bg-red-500 hover:bg-red-600 text-white font-medium rounded-lg transition-colors text-center"
          >
            Renew Membership
            <ExternalLink size={14} className="inline ml-1" />
          </a>
        </div>
      )}
    </div>
  )
}

/**
 * 功能限制提示组件
 */
export const FeatureLimitBadge: React.FC<{
  feature: string
  isPro: boolean
  remaining?: number
}> = ({ isPro }) => {
  const t = useTranslation()

  if (isPro) {
    return <ProBadge size="sm" />
  }

  return (
    <div className="feature-lock-icon" title={t('pro_feature_tooltip')}>
      <Lock size={14} />
    </div>
  )
}
