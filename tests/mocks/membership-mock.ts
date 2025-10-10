/**
 * Membership API Mock数据
 * 用于模拟会员系统的API响应数据
 */

import type { MembershipClient, MembershipOrder, MembershipSubscription } from '../../src/types/config'

// 本地定义MembershipApiResponse
export interface MembershipApiResponse {
  success: boolean
  data: {
    result?: MembershipClient | { list: MembershipOrder[] | MembershipSubscription[] }
    client_profile?: MembershipClient
    orders?: MembershipOrder[]
    subscriptions?: MembershipSubscription[]
    error: null | { code: string; message: string }
  }
}

// Mock API Keys
export const MOCK_API_KEYS = {
  VALID: 'test-api-key-123456',
  INVALID: 'invalid-api-key',
  EMPTY: '',
  EXPIRED: 'expired-api-key-789012',
} as const

// Mock用户档案数据
export const mockClientProfiles = {
  FREE_USER: {
    id: 'user-free-123',
    name: 'Free User',
    email: 'free@example.com',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    currency: 'USD',
    tax_exempt: false,
    status: 'active' as const,
  },
  PREMIUM_USER: {
    id: 'user-premium-456',
    name: 'Premium User',
    email: 'premium@example.com',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    currency: 'USD',
    tax_exempt: false,
    status: 'active' as const,
  },
  EXPIRED_USER: {
    id: 'user-expired-789',
    name: 'Expired User',
    email: 'expired@example.com',
    created_at: '2023-01-01T00:00:00Z',
    updated_at: '2024-01-31T23:59:59Z',
    currency: 'USD',
    tax_exempt: false,
    status: 'inactive' as const,
  },
} as const

// Mock订单数据
export const mockOrders = [
  {
    id: 'order-123456',
    client_id: 'user-premium-456',
    product_id: 'plan-premium-monthly',
    title: 'Premium Monthly Plan',
    status: 'active' as const,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    expires_at: '2024-02-01T00:00:00Z',
    period: 'monthly',
    amount: 990,
    currency: 'CNY',
  },
  {
    id: 'order-789012',
    client_id: 'user-premium-456',
    product_id: 'plan-premium-yearly',
    title: 'Premium Yearly Plan',
    status: 'active' as const,
    created_at: '2023-12-01T00:00:00Z',
    updated_at: '2023-12-01T00:00:00Z',
    expires_at: '2024-12-31T23:59:59Z',
    period: 'yearly',
    amount: 9900,
    currency: 'CNY',
  },
]

// Mock订阅数据
export const mockSubscriptions = [
  {
    id: 'sub-123456',
    client_id: 'user-premium-456',
    order_id: 'order-123456',
    product_id: 'plan-premium-monthly',
    title: 'Premium Monthly Plan',
    status: 'active' as const,
    created_at: '2024-01-01T00:00:00Z',
    expires_at: '2024-12-31T23:59:59Z',
    period: 'monthly',
    amount: 990,
    currency: 'CNY',
    auto_renew: true,
  },
  {
    id: 'sub-789012',
    client_id: 'user-expired-789',
    order_id: 'order-789012',
    product_id: 'plan-premium-monthly',
    title: 'Premium Monthly Plan',
    status: 'canceled' as const,
    created_at: '2023-12-01T00:00:00Z',
    expires_at: '2024-01-31T23:59:59Z',
    period: 'monthly',
    amount: 990,
    currency: 'CNY',
    auto_renew: false,
  },
]

// 创建成功的API响应
export function createMockMembershipResponse(
  profile: MembershipClient
): MembershipApiResponse {
  return {
    success: true,
    data: {
      client_profile: profile,
      orders: mockOrders.filter(order => order.client_id === profile.id),
      subscriptions: mockSubscriptions.filter(sub => sub.client_id === profile.id),
      error: null,
    },
  }
}

// 创建失败的API响应
export function createMockErrorResponse(
  errorCode: string,
  errorMessage: string
): MembershipApiResponse {
  return {
    success: false,
    data: {
      error: {
        code: errorCode,
        message: errorMessage,
      },
    },
  }
}

// 预定义的API响应
export const mockMembershipResponses = {
  FREE_USER: createMockMembershipResponse(mockClientProfiles.FREE_USER),
  PREMIUM_USER: createMockMembershipResponse(mockClientProfiles.PREMIUM_USER),
  EXPIRED_USER: createMockMembershipResponse(mockClientProfiles.EXPIRED_USER),
  INVALID_API_KEY: createMockErrorResponse('INVALID_API_KEY', 'API key is invalid'),
  RATE_LIMIT: createMockErrorResponse('RATE_LIMIT', 'API rate limit exceeded'),
  NETWORK_ERROR: createMockErrorResponse('NETWORK_ERROR', 'Network connection failed'),
  SERVER_ERROR: createMockErrorResponse('SERVER_ERROR', 'Internal server error'),
} as const

// 模拟网络延迟
export const MOCK_NETWORK_DELAY = {
  FAST: 100, // 快速响应
  NORMAL: 500, // 正常响应
  SLOW: 2000, // 慢速响应
  TIMEOUT: 10000, // 超时
} as const

// Chrome扩展消息Mock
export function createMockChromeMessages() {
  return {
    // 会员API请求
    MEMBERSHIP_API_REQUEST: {
      type: 'MEMBERSHIP_API_REQUEST',
      action: 'get_membership_status',
      data: { api_key: MOCK_API_KEYS.VALID },
    },

    // 存储操作
    STORAGE_SET: {
      type: 'STORAGE_SET',
      data: {
        membership_api_key: MOCK_API_KEYS.VALID,
        membership_status: mockMembershipResponses.PREMIUM_USER,
      },
    },

    STORAGE_GET: {
      type: 'STORAGE_GET',
      data: {
        keys: ['membership_api_key', 'membership_status'],
      },
    },
  }
}
