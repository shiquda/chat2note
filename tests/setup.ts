import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'
import { mockClientProfiles } from './mocks/membership-mock'

// Mock Chrome API
const mockChrome = {
  runtime: {
    id: 'test-extension-id',
    getManifest: vi.fn(() => {
      // 在测试环境中抛出错误，让MembershipService使用消息传递
      throw new Error('Not in background script')
    }),
    sendMessage: vi.fn((message, callback) => {
      // Handle membership API requests
      if (message.type === 'MEMBERSHIP_API_REQUEST') {
        let response

        // 检查是否需要模拟错误情况
        const shouldSimulateError = message.payload?.headers?.['X-Test-Error'] === 'true'
        const shouldSimulateNetworkError =
          message.payload?.headers?.['X-Test-Network-Error'] === 'true'
        const shouldSimulateExpiredSubscription =
          message.payload?.headers?.['X-Test-Expired'] === 'true'
        const shouldSimulateNoSubscription =
          message.payload?.headers?.['X-Test-No-Subscription'] === 'true'

        // 模拟网络错误
        if (shouldSimulateNetworkError) {
          // 直接调用callback而不使用setTimeout，避免超时
          const error = new Error('Network error')
          if (callback) {
            callback(undefined, error)
          }
          return Promise.reject(error)
        }

        // 模拟API错误
        if (shouldSimulateError) {
          response = {
            success: false,
            data: {
              result: null,
              error: {
                code: 'API_ERROR',
                message: 'Simulated API error for testing',
              },
            },
          }
          if (callback) callback(response)
          return Promise.resolve(response)
        }

        // 模拟会员API响应
        if (message.payload?.url?.includes('/api/client/profile/get')) {
          response = {
            success: true,
            data: {
              result: mockClientProfiles.PREMIUM_USER,
              error: null,
            },
          }
        } else if (message.payload?.url?.includes('/api/client/order/get_list')) {
          if (message.payload?.url?.includes('type=subscription')) {
            let subscriptions = [
              {
                id: 'sub-123',
                client_id: 'user-123',
                product_id: 'premium-monthly',
                status: 'active',
                expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
                created_at: new Date().toISOString(),
              },
            ]

            // 模拟过期订阅
            if (shouldSimulateExpiredSubscription) {
              subscriptions[0].status = 'expired'
              subscriptions[0].expires_at = new Date(
                Date.now() - 30 * 24 * 60 * 60 * 1000
              ).toISOString()
            }

            // 模拟无订阅
            if (shouldSimulateNoSubscription) {
              subscriptions = []
            }

            response = {
              success: true,
              data: {
                result: {
                  list: subscriptions,
                },
                error: null,
              },
            }
          } else {
            response = {
              success: true,
              data: {
                result: {
                  list: [
                    {
                      id: 'order-123',
                      client_id: 'user-123',
                      product_id: 'premium-monthly',
                      status: 'paid',
                      created_at: new Date().toISOString(),
                    },
                  ],
                },
                error: null,
              },
            }
          }
        } else {
          response = { success: false, error: 'Unknown endpoint' }
        }

        // console.log('[Mock] Membership API response:', response)

        if (callback) callback(response)
        return Promise.resolve(response)
      }

      // Handle storage requests
      if (message.type === 'STORAGE_GET') {
        const result = {}
        if (callback) callback(result)
        return Promise.resolve(result)
      }

      if (message.type === 'STORAGE_SET') {
        if (callback) callback()
        return Promise.resolve()
      }

      // Default response
      if (callback) callback({ success: true })
      return Promise.resolve({ success: true })
    }),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    getURL: vi.fn(path => `chrome-extension://test-id/${path}`),
  },
  storage: {
    local: {
      get: vi.fn((keys, callback) => {
        const result = {}
        if (callback) callback(result)
        return Promise.resolve(result)
      }),
      set: vi.fn((items, callback) => {
        if (callback) callback()
        return Promise.resolve()
      }),
      remove: vi.fn((keys, callback) => {
        if (callback) callback()
        return Promise.resolve()
      }),
      clear: vi.fn(callback => {
        if (callback) callback()
        return Promise.resolve()
      }),
    },
    sync: {
      get: vi.fn((keys, callback) => {
        const result = {}
        if (callback) callback(result)
        return Promise.resolve(result)
      }),
      set: vi.fn((items, callback) => {
        if (callback) callback()
        return Promise.resolve()
      }),
    },
  },
  tabs: {
    query: vi.fn((query, callback) => {
      const tabs = [{ id: 1, url: 'https://chat.openai.com/c/123', active: true }]
      if (callback) callback(tabs)
      return Promise.resolve(tabs)
    }),
    sendMessage: vi.fn((tabId, message, callback) => {
      if (callback) callback({ success: true })
      return Promise.resolve({ success: true })
    }),
  },
  i18n: {
    getMessage: vi.fn((key, substitutions) => {
      // Simple mock for i18n - returns the key
      if (substitutions && Array.isArray(substitutions)) {
        return `${key} [${substitutions.join(', ')}]`
      }
      return key
    }),
    getUILanguage: vi.fn(() => 'en'),
  },
  downloads: {
    download: vi.fn((options, callback) => {
      if (callback) callback(1)
      return Promise.resolve(1)
    }),
  },
  contextMenus: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    removeAll: vi.fn(),
  },
  scripting: {
    executeScript: vi.fn((injection, callback) => {
      if (callback) callback([{ result: true }])
      return Promise.resolve([{ result: true }])
    }),
  },
}

// Assign to global with proper typing
;(globalThis as { chrome: unknown; browser: unknown }).chrome = mockChrome
;(globalThis as { chrome: unknown; browser: unknown }).browser = mockChrome

// Mock console methods to reduce noise in tests
vi.spyOn(console, 'warn').mockImplementation(() => {})
vi.spyOn(console, 'error').mockImplementation(() => {})

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

// Mock IntersectionObserver with proper typing
const MockIntersectionObserverClass = class {
  root: Element | null = null
  rootMargin: string = '0px'
  thresholds: ReadonlyArray<number> = [0]

  constructor(
    private _callback: unknown,
    private _options?: unknown
  ) {}

  disconnect(): void {}
  observe(_target: Element): void {}
  unobserve(_target: Element): void {}
  takeRecords(): unknown[] {
    return []
  }
}

;(globalThis as { IntersectionObserver: unknown }).IntersectionObserver =
  MockIntersectionObserverClass

// Mock ResizeObserver
globalThis.ResizeObserver = class ResizeObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
}
