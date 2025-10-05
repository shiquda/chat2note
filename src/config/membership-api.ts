/**
 * 账户系统配置
 * 在生产环境中，这些值应该通过构建时的环境变量注入
 */

// 后端API端点配置（开发者配置，不暴露给用户）
export const MEMBERSHIP_API_CONFIG = {
  // 后端API基础URL
  apiUrl: import.meta.env.VITE_MEMBERSHIP_API_URL || 'https://billing.example.com',

  // API版本
  apiVersion: 'v1',

  // 请求超时时间（毫秒）
  timeout: 30000,

  // 是否启用调试模式
  debug: import.meta.env.DEV || false,

  // 注册页面URL（用于引导用户注册）
  registerUrl:
    import.meta.env.VITE_MEMBERSHIP_REGISTER_URL ||
    'https://billing.example.com/order/service/title/chat2note',
} as const

/**
 * 在生产构建时，请设置以下环境变量：
 * VITE_MEMBERSHIP_API_URL - 后端API的完整URL
 *
 * 示例 .env 文件：
 * VITE_MEMBERSHIP_API_URL=https://your-billing-server.com
 */
