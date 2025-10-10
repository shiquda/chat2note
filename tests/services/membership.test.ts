/**
 * MembershipService测试
 * 测试会员服务的核心功能，包括API调用、状态管理、权限验证等
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { MembershipService } from '../../src/services/membership'
import { MOCK_API_KEYS } from '../mocks/membership-mock'

describe('MembershipService', () => {
  let membershipService: MembershipService

  beforeEach(() => {
    // 重置所有mock
    vi.clearAllMocks()

    // 创建新的服务实例，提供配置
    const config = {
      enabled: true,
      apiKey: MOCK_API_KEYS.VALID,
      lastCheck: new Date().toISOString(),
      checkInterval: 3600000,
      autoCheck: true,
    }
    membershipService = new MembershipService(config)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('getMembershipStatus', () => {
    it('应该返回活跃会员状态', async () => {
      // Act
      const result = await membershipService.getMembershipStatus()

      // Assert
      expect(result.isMember).toBe(true)
      expect(result.status).toBe('active')
      expect(result.remainingDays).toBeGreaterThan(0)
      expect(result.subscription).toBeDefined()
    })

    it('应该正确处理非会员用户', async () => {
      // Arrange - 设置测试header来模拟无订阅情况
      membershipService.setTestHeaders({ 'X-Test-No-Subscription': 'true' })

      // Act
      const result = await membershipService.getMembershipStatus()

      // Assert
      expect(result.isMember).toBe(false)
      expect(result.status).toBe('none')
      expect(result.subscription).toBeUndefined()

      // Cleanup
      membershipService.clearTestHeaders()
    })

    it('应该正确处理过期会员', async () => {
      // Arrange - 设置测试header来模拟过期订阅
      membershipService.setTestHeaders({ 'X-Test-Expired': 'true' })

      // Act
      const result = await membershipService.getMembershipStatus()

      // Assert
      expect(result.isMember).toBe(false)
      expect(result.status).toBe('expired')
      expect(result.remainingDays).toBe(0)
      expect(result.subscription).toBeDefined()

      // Cleanup
      membershipService.clearTestHeaders()
    })

    it('应该处理API错误', async () => {
      // Arrange - 设置测试header来模拟API错误
      membershipService.setTestHeaders({ 'X-Test-Error': 'true' })

      // Act & Assert
      await expect(membershipService.getMembershipStatus()).rejects.toThrow(
        'Failed to get membership status'
      )

      // Cleanup
      membershipService.clearTestHeaders()
    })

    it('应该处理网络错误', async () => {
      // Arrange - 设置测试header来模拟网络错误
      membershipService.setTestHeaders({ 'X-Test-Network-Error': 'true' })

      // Act & Assert
      await expect(membershipService.getMembershipStatus()).rejects.toThrow(
        'Failed to get membership status'
      )

      // Cleanup
      membershipService.clearTestHeaders()
    })
  })

  describe('testConnection', () => {
    it('应该测试有效的API连接', async () => {
      // Act
      const result = await membershipService.testConnection()

      // Assert
      expect(result).toBe(true)
    })

    it('应该处理空的API密钥', async () => {
      // Arrange
      const emptyConfig = {
        enabled: true,
        apiKey: '',
        lastCheck: new Date().toISOString(),
        checkInterval: 3600000,
        autoCheck: true,
      }
      const emptyService = new MembershipService(emptyConfig)

      // Act
      const result = await emptyService.testConnection()

      // Assert
      expect(result).toBe(false)
    })
  })

  describe('getCurrentClient', () => {
    it('应该获取当前客户端信息', async () => {
      // Act
      const result = await membershipService.getCurrentClient()

      // Assert
      expect(result).toBeDefined()
      expect(result?.id).toBe('user-premium-456')
    })
  })

  describe('getClientOrders', () => {
    it('应该获取客户端订单列表', async () => {
      // Act
      const result = await membershipService.getClientOrders()

      // Assert
      expect(result).toHaveLength(1)
      expect(result[0].id).toBe('order-123')
      expect(result[0].status).toBe('paid')
    })
  })

  describe('getClientSubscriptions', () => {
    it('应该获取客户端订阅列表', async () => {
      // Act
      const result = await membershipService.getClientSubscriptions()

      // Assert
      expect(result).toHaveLength(1)
      expect(result[0].id).toBe('sub-123')
      expect(result[0].status).toBe('active')
    })
  })

  describe('isConfigured', () => {
    it('应该返回true当有API密钥时', () => {
      // Act
      const result = membershipService.isConfigured()

      // Assert
      expect(result).toBe(true)
    })

    it('应该返回false当没有API密钥时', () => {
      // Arrange
      const emptyConfig = {
        enabled: true,
        apiKey: '',
        lastCheck: new Date().toISOString(),
        checkInterval: 3600000,
        autoCheck: true,
      }
      const emptyService = new MembershipService(emptyConfig)

      // Act
      const result = emptyService.isConfigured()

      // Assert
      expect(result).toBe(false)
    })
  })

  describe('createFromConfig', () => {
    it('应该从配置创建服务实例', async () => {
      // Arrange
      const config = {
        enabled: true,
        apiKey: MOCK_API_KEYS.VALID,
        lastCheck: new Date().toISOString(),
        checkInterval: 3600000,
        autoCheck: true,
      }

      // Act
      const service = await MembershipService.createFromConfig(config)

      // Assert
      expect(service).toBeInstanceOf(MembershipService)
      expect(service.isConfigured()).toBe(true)
    })
  })
})
