/**
 * Membership测试数据工厂
 * 用于生成各种会员状态和权限的测试数据
 */

import type {
  MembershipStatus,
  MembershipApiResponse,
  FeatureLevel,
  ApiKeyStatus,
  UsageStats,
  MembershipConfig,
} from '../../src/services/membership'

import {
  MOCK_API_KEYS,
  mockClientProfiles,
  createMockMembershipResponse,
  createMockErrorResponse,
} from '../mocks/membership-mock'

/**
 * 会员测试数据工厂
 */
export class MembershipFactory {
  /**
   * 创建活跃会员状态
   * @param daysLeft 剩余天数，默认30天
   */
  static createActiveMembership(daysLeft: number = 30): MembershipStatus {
    const endDate = new Date()
    endDate.setDate(endDate.getDate() + daysLeft)

    return {
      isMember: true,
      isActive: true,
      planType: 'premium',
      expiresAt: endDate.toISOString(),
      daysLeft,
      level: 'premium' as FeatureLevel,
      canAccessPremiumFeatures: true,
      status: 'active' as ApiKeyStatus,
      lastChecked: new Date().toISOString(),
      usageStats: this.createUsageStats('premium'),
    }
  }

  /**
   * 创建过期会员状态
   * @param daysOverdue 过期天数，默认5天
   */
  static createExpiredMembership(daysOverdue: number = 5): MembershipStatus {
    const endDate = new Date()
    endDate.setDate(endDate.getDate() - daysOverdue)

    return {
      isMember: true,
      isActive: false,
      planType: 'premium',
      expiresAt: endDate.toISOString(),
      daysLeft: -daysOverdue,
      level: 'free' as FeatureLevel,
      canAccessPremiumFeatures: false,
      status: 'expired' as ApiKeyStatus,
      lastChecked: new Date().toISOString(),
      usageStats: this.createUsageStats('free'),
    }
  }

  /**
   * 创建免费用户状态
   */
  static createFreeMembership(): MembershipStatus {
    return {
      isMember: false,
      isActive: false,
      planType: 'free',
      expiresAt: null,
      daysLeft: 0,
      level: 'free' as FeatureLevel,
      canAccessPremiumFeatures: false,
      status: 'not_configured' as ApiKeyStatus,
      lastChecked: new Date().toISOString(),
      usageStats: this.createUsageStats('free'),
    }
  }

  /**
   * 创建未配置用户状态
   */
  static createUnconfiguredMembership(): MembershipStatus {
    return {
      isMember: false,
      isActive: false,
      planType: 'free',
      expiresAt: null,
      daysLeft: 0,
      level: 'free' as FeatureLevel,
      canAccessPremiumFeatures: false,
      status: 'not_configured' as ApiKeyStatus,
      lastChecked: new Date().toISOString(),
      usageStats: this.createUsageStats('free'),
    }
  }

  /**
   * 创建即将过期的会员状态
   * @param daysLeft 剩余天数，默认3天
   */
  static createExpiringMembership(daysLeft: number = 3): MembershipStatus {
    const endDate = new Date()
    endDate.setDate(endDate.getDate() + daysLeft)

    return {
      isMember: true,
      isActive: true,
      planType: 'premium',
      expiresAt: endDate.toISOString(),
      daysLeft,
      level: 'premium' as FeatureLevel,
      canAccessPremiumFeatures: true,
      status: 'active' as ApiKeyStatus,
      lastChecked: new Date().toISOString(),
      usageStats: this.createUsageStats('premium'),
    }
  }

  /**
   * 创建使用统计
   * @param planType 计划类型
   */
  static createUsageStats(planType: 'free' | 'premium'): UsageStats {
    if (planType === 'free') {
      return {
        today: {
          used: 3,
          limit: 10,
          percentage: 30,
          remaining: 7,
        },
        month: {
          used: 45,
          limit: 100,
          percentage: 45,
          remaining: 55,
        },
      }
    } else {
      return {
        today: {
          used: 45,
          limit: 1000,
          percentage: 4.5,
          remaining: 955,
        },
        month: {
          used: 1234,
          limit: 10000,
          percentage: 12.34,
          remaining: 8766,
        },
      }
    }
  }

  /**
   * 创建会员配置
   * @param apiKey API密钥
   * @param hasValidKey 是否有有效密钥
   */
  static createMembershipConfig(
    apiKey: string = MOCK_API_KEYS.VALID,
    hasValidKey: boolean = true
  ): MembershipConfig {
    return {
      apiKey: hasValidKey ? apiKey : '',
      lastCheck: new Date().toISOString(),
      checkInterval: 3600000, // 1小时
      autoCheck: true,
    }
  }

  /**
   * 创建API响应数据
   * @param membershipType 会员类型
   */
  static createApiMembershipResponse(
    membershipType: 'active' | 'expired' | 'free' | 'expiring' = 'active'
  ): MembershipApiResponse {
    switch (membershipType) {
      case 'active':
        return createMockMembershipResponse(mockClientProfiles.PREMIUM_USER)
      case 'expired':
        return createMockMembershipResponse(mockClientProfiles.EXPIRED_USER)
      case 'free':
        return createMockMembershipResponse(mockClientProfiles.FREE_USER)
      case 'expiring': {
        // 创建即将过期的用户数据
        const expiringProfile = {
          ...mockClientProfiles.PREMIUM_USER,
          id: 'user-expiring-999',
          current_period_end: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), // 3天后过期
        }
        return createMockMembershipResponse(expiringProfile)
      }
      default:
        return createMockMembershipResponse(mockClientProfiles.FREE_USER)
    }
  }

  /**
   * 创建错误API响应
   * @param errorType 错误类型
   */
  static createErrorApiResponse(
    errorType: 'invalid_key' | 'rate_limit' | 'network' | 'server' = 'invalid_key'
  ): MembershipApiResponse {
    switch (errorType) {
      case 'invalid_key':
        return createMockErrorResponse('INVALID_API_KEY', 'API key is invalid')
      case 'rate_limit':
        return createMockErrorResponse('RATE_LIMIT', 'API rate limit exceeded')
      case 'network':
        return createMockErrorResponse('NETWORK_ERROR', 'Network connection failed')
      case 'server':
        return createMockErrorResponse('SERVER_ERROR', 'Internal server error')
      default:
        return createMockErrorResponse('UNKNOWN_ERROR', 'Unknown error occurred')
    }
  }

  /**
   * 创建边界情况测试数据
   */
  static createEdgeCases() {
    return {
      // 刚过期的会员
      justExpired: this.createExpiredMembership(1),

      // 刚激活的会员
      justActivated: this.createActiveMembership(30),

      // 即将过期（1天）
      expiringTomorrow: this.createExpiringMembership(1),

      // 使用量接近限制的免费用户
      freeUserNearLimit: {
        ...this.createFreeMembership(),
        usageStats: {
          today: { used: 9, limit: 10, percentage: 90, remaining: 1 },
          month: { used: 95, limit: 100, percentage: 95, remaining: 5 },
        },
      },

      // 使用量已达限制的免费用户
      freeUserAtLimit: {
        ...this.createFreeMembership(),
        usageStats: {
          today: { used: 10, limit: 10, percentage: 100, remaining: 0 },
          month: { used: 100, limit: 100, percentage: 100, remaining: 0 },
        },
      },

      // 长期会员
      longTermMember: {
        ...this.createActiveMembership(365),
        planType: 'premium',
        level: 'premium' as FeatureLevel,
      },

      // 空API Key
      emptyApiKey: this.createMembershipConfig('', false),

      // 无效API Key
      invalidApiKey: this.createMembershipConfig(MOCK_API_KEYS.INVALID, false),
    }
  }

  /**
   * 获取所有预定义的测试场景
   */
  static getAllTestScenarios() {
    return {
      // 正常场景
      activeMember: this.createActiveMembership(),
      freeUser: this.createFreeMembership(),
      expiredMember: this.createExpiredMembership(),
      expiringMember: this.createExpiringMembership(),
      unconfiguredUser: this.createUnconfiguredMembership(),

      // 边界场景
      ...this.createEdgeCases(),

      // API响应场景
      apiResponses: {
        success: this.createApiMembershipResponse('active'),
        expired: this.createApiMembershipResponse('expired'),
        free: this.createApiMembershipResponse('free'),
        invalidKey: this.createErrorApiResponse('invalid_key'),
        rateLimit: this.createErrorApiResponse('rate_limit'),
        networkError: this.createErrorApiResponse('network'),
        serverError: this.createErrorApiResponse('server'),
      },
    }
  }
}
