import type {
  MembershipConfig,
  MembershipClient,
  MembershipOrder,
  MembershipSubscription,
} from '../types/config'
import { MEMBERSHIP_API_CONFIG } from '../config/membership-api'

export class MembershipService {
  private config: MembershipConfig
  private baseUrl: string
  private testHeaders: Record<string, string> = {}

  constructor(config: MembershipConfig) {
    this.config = config
    this.baseUrl = MEMBERSHIP_API_CONFIG.apiUrl.replace(/\/$/, '') // 从配置文件读取，移除末尾斜杠
  }

  /**
   * 初始化服务
   */
  async initialize(): Promise<void> {
    // API Key 方式不需要额外的初始化
  }

  /**
   * 测试 API Key 是否有效
   */
  async testConnection(): Promise<boolean> {
    if (!this.config.apiKey) {
      return false
    }

    try {
      // 尝试获取客户端信息来验证 API Key
      await this.getCurrentClient()
      return true
    } catch {
      return false
    }
  }

  /**
   * 获取当前客户端信息
   */
  async getCurrentClient(): Promise<MembershipClient | null> {
    if (!this.config.apiKey) {
      throw new Error('API Key not configured')
    }

    try {
      const response = await this.makeAuthenticatedRequest('/api/client/profile/get')
      const data = await response.json()

      // FOSSBilling 返回格式: { result: {...}, error: null }
      if (data && data.result && data.error === null) {
        return data.result as MembershipClient
      } else {
        throw new Error(data.error?.message || 'Failed to get client info')
      }
    } catch (error) {
      throw new Error(
        `Failed to get client info: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  }

  /**
   * 获取客户端的订单列表
   */
  async getClientOrders(page: number = 1, perPage: number = 25): Promise<MembershipOrder[]> {
    if (!this.config.apiKey) {
      throw new Error('API Key not configured')
    }

    try {
      const response = await this.makeAuthenticatedRequest(
        `/api/client/order/get_list?page=${page}&per_page=${perPage}`
      )
      const data = await response.json()

      // FOSSBilling 返回格式: { result: { list: [...], total, ... }, error: null }
      if (data && data.result && data.error === null) {
        return (data.result.list || []) as MembershipOrder[]
      } else {
        throw new Error(data.error?.message || 'Failed to get orders')
      }
    } catch (error) {
      throw new Error(
        `Failed to get orders: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  }

  /**
   * 获取客户端的订阅列表
   */
  async getClientSubscriptions(
    page: number = 1,
    perPage: number = 25
  ): Promise<MembershipSubscription[]> {
    if (!this.config.apiKey) {
      throw new Error('API Key not configured')
    }

    try {
      const response = await this.makeAuthenticatedRequest(
        `/api/client/order/get_list?type=subscription&page=${page}&per_page=${perPage}`
      )
      const data = await response.json()

      // FOSSBilling 返回格式: { result: { list: [...], total, ... }, error: null }
      if (data && data.result && data.error === null) {
        return (data.result.list || []) as MembershipSubscription[]
      } else {
        throw new Error(data.error?.message || 'Failed to get subscriptions')
      }
    } catch (error) {
      console.error('[MembershipService] Failed to get subscriptions:', error)
      console.error('[MembershipService] Subscription API details:', {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : String(error),
        hasApiKey: !!this.config.apiKey,
        apiKeyLength: this.config.apiKey?.length,
      })
      throw new Error(
        `Failed to get subscriptions: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  }

  /**
   * 获取会员状态信息
   */
  async getMembershipStatus(): Promise<{
    isMember: boolean
    status: 'active' | 'expired' | 'none'
    expiryDate?: string
    remainingDays?: number
    subscription?: MembershipSubscription
  }> {
    try {
      const subscriptions = await this.getClientSubscriptions()

      // 检查是否有有效或过期的订阅
      const validSubscriptions = subscriptions.filter(
        sub => sub.status === 'active' || sub.status === 'expired'
      )

      if (validSubscriptions.length === 0) {
        return {
          isMember: false,
          status: 'none',
        }
      }

      // 找到最晚到期的订阅（包括过期的）
      const latestSubscription = validSubscriptions.reduce((latest, current) => {
        if (!current.expires_at) return latest
        if (!latest.expires_at) return current

        const currentExpiry = new Date(current.expires_at)
        const latestExpiry = new Date(latest.expires_at)

        return currentExpiry > latestExpiry ? current : latest
      }, validSubscriptions[0])

      const expiryDate = latestSubscription.expires_at
      let status: 'active' | 'expired' | 'none' = 'active'
      let remainingDays: number | undefined

      if (expiryDate) {
        const now = new Date()
        const expiry = new Date(expiryDate)
        remainingDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

        if (remainingDays <= 0) {
          status = 'expired'
          remainingDays = 0
        }
      }

      return {
        isMember: status === 'active',
        status,
        expiryDate,
        remainingDays,
        subscription: latestSubscription,
      }
    } catch (error) {
      // 如果获取订阅失败，抛出错误而不是返回非会员状态
      console.error('[MembershipService] Failed to get membership status:', error)
      console.error('[MembershipService] Error details:', {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        hasApiKey: !!this.config.apiKey,
        apiKeyLength: this.config.apiKey?.length,
      })
      throw new Error(
        `Failed to get membership status: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  }

  /**
   * 通用请求方法（不需要认证）
   * 通过 background script 发送请求以绕过 CORS 限制
   */
  private async makeRequest(
    endpoint: string,
    options: Partial<{
      method: string
      headers: Record<string, string>
      body: string
    }> = {}
  ): Promise<Response> {
    const url = `${this.baseUrl}${endpoint}`

    const defaultOptions = {
      method: options.method || 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Chat2Note-Extension/1.0',
        ...options.headers,
      },
      body: options.body,
    }

    // 直接发送请求（如果在background script中）或通过消息传递
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) {
      // 检查是否在background script中运行
      try {
        // 尝试访问background script的特有API
        chrome.runtime.getManifest()

        // 在background script中，直接发送请求
        console.log('[MembershipService] Running in background script, making direct request')

        return fetch(url, {
          method: defaultOptions.method,
          headers: defaultOptions.headers as Record<string, string>,
          body: defaultOptions.body,
        })
      } catch {
        // 不在background script中，使用消息传递
        console.log('[MembershipService] Not in background script, using message passing')

        return new Promise((resolve, reject) => {
          chrome.runtime.sendMessage(
            {
              type: 'MEMBERSHIP_API_REQUEST',
              payload: {
                url,
                method: defaultOptions.method,
                headers: defaultOptions.headers as Record<string, string>,
                body: defaultOptions.body as string | undefined,
              },
            },
            response => {
              if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message))
                return
              }

              if (response.success) {
                // 模拟 Response 对象
                resolve({
                  ok: true,
                  status: 200,
                  json: async () => response.data,
                } as Response)
              } else {
                reject(new Error(response.error || 'Request failed'))
              }
            }
          )
        })
      }
    } else {
      throw new Error('Chrome APIs not available')
    }
  }

  /**
   * 认证请求方法（使用 API Key）
   */
  private async makeAuthenticatedRequest(
    endpoint: string,
    options: Partial<{
      method: string
      headers: Record<string, string>
      body: string
    }> = {}
  ): Promise<Response> {
    if (!this.config.apiKey) {
      throw new Error('API Key not configured')
    }

    // 使用 HTTP Basic Authentication
    // 格式: Authorization: Basic base64('client:API_KEY')
    const authString = `client:${this.config.apiKey}`
    const authHeader = `Basic ${btoa(authString)}`

    const authenticatedOptions = {
      method: options.method || 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: authHeader,
        'Content-Type': 'application/json',
        'User-Agent': 'Chat2Note-Extension/1.0',
        ...this.testHeaders, // 添加测试headers
        ...options.headers,
      },
      body: options.body,
    }

    return this.makeRequest(endpoint, authenticatedOptions)
  }

  /**
   * 检查是否已配置 API Key
   */
  isConfigured(): boolean {
    return !!this.config.apiKey
  }

  /**
   * 仅用于测试 - 设置测试headers
   */
  setTestHeaders(headers: Record<string, string>): void {
    this.testHeaders = headers
  }

  /**
   * 仅用于测试 - 清除测试headers
   */
  clearTestHeaders(): void {
    this.testHeaders = {}
  }

  /**
   * 从配置创建服务实例
   */
  static async createFromConfig(config: MembershipConfig): Promise<MembershipService> {
    const service = new MembershipService(config)
    await service.initialize()
    return service
  }
}
