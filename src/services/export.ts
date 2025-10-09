import { ChatConversation } from '../types/chat'
import type { AppConfig } from '../types/config'
import {
  ExportOptions,
  ExportResult,
  LocalExportResult,
  ClipboardExportResult,
  ObsidianExportResult,
  SiyuanExportResult,
  JoplinExportResult,
} from '../types/export'
import { NotionService } from './notion'
import { configStorage } from '../config/storage'
import t from '../i18n'
import { resolvePlatformLabel } from '../utils/platform'
import { ObsidianService } from './obsidian'
import { SiyuanService } from './siyuan'
import { JoplinService } from './joplin'
import { DEFAULT_CONFIG } from '../config/defaults'
import { convertMathFormula, generateConversationMarkdown } from '../utils/markdown'
import { PermissionManager } from './permission/permission-manager'
import { FeatureType } from './permission/types'
import { getUsageTracker } from './permission/usage-tracker'
import { MembershipService } from './membership'
import { MEMBERSHIP_API_CONFIG } from '../config/membership-api'
import { CryptoUtils } from '../utils/crypto'

export class ExportService {
  private permissionManager: PermissionManager | null = null

  constructor() {
    this.initializePermissionManager()
  }

  /**
   * 初始化权限管理器
   */
  private async initializePermissionManager(): Promise<void> {
    try {
      const config = await configStorage.getConfig()

      // 尝试从加密存储中获取API Key
      const encryptedApiKey = await CryptoUtils.getMembershipApiKey()

      console.log('[ExportService] Initializing permission manager with config:', {
        hasMembershipConfig: !!config?.membership,
        membershipEnabled: config?.membership?.enabled,
        hasApiKeyInConfig: !!config?.membership?.apiKey,
        hasEncryptedApiKey: !!encryptedApiKey,
        encryptedApiKeyLength: encryptedApiKey?.length,
      })

      if (config?.membership && config.membership.enabled && encryptedApiKey) {
        console.log('[ExportService] Creating membership service...')
        // 创建包含API Key的临时配置
        const membershipConfigWithKey = {
          ...config.membership,
          apiKey: encryptedApiKey,
        }
        const membershipService = await MembershipService.createFromConfig(membershipConfigWithKey)

        console.log('[ExportService] Creating permission manager...')
        this.permissionManager = new PermissionManager(membershipService)

        console.log('[ExportService] Permission manager initialized successfully')
      } else {
        console.log(
          '[ExportService] Membership not configured or enabled, skipping permission manager initialization'
        )
        this.permissionManager = null
      }
    } catch (error) {
      console.error('[ExportService] Failed to initialize permission manager:', error)
      console.error('[ExportService] Error details:', {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      })
      this.permissionManager = null
    }
  }

  /**
   * 导出对话（根据选项自动选择导出方式）
   */
  async exportConversation(
    conversation: ChatConversation,
    options: ExportOptions
  ): Promise<ExportResult> {
    try {
      const config = await configStorage.getConfig()
      const exportConfig = {
        ...DEFAULT_CONFIG.export,
        ...(config?.export ?? {}),
      }

      // 首先计算实际将要使用的选项
      const normalizedOptions: ExportOptions = {
        includeMetadata: options.includeMetadata ?? exportConfig.includeMetadata,
        format: options.format ?? exportConfig.defaultFormat,
        target: options.target ?? exportConfig.defaultTarget,
        scope: options.scope ?? exportConfig.defaultScope,
      }

      // 权限检测基于实际将要使用的选项
      const permissionResult = await this.checkExportPermissions(normalizedOptions)
      if (!permissionResult.allowed) {
        return this.handlePermissionDenied(
          permissionResult.reason!,
          permissionResult.upgradeRequired
        )
      }

      // 记录剩余使用次数，用于后续通知
      const remainingUsage = permissionResult.remainingUsage
      if (normalizedOptions.target === 'obsidian') {
        const shouldForceMarkdown = config?.obsidian?.strictMarkdown !== false
        if (shouldForceMarkdown) {
          normalizedOptions.format = 'markdown'
        }
      }

      if (normalizedOptions.target === 'siyuan') {
        normalizedOptions.format = 'markdown'
      }

      if (normalizedOptions.target === 'joplin') {
        normalizedOptions.format = 'markdown'
      }

      let result: ExportResult

      switch (normalizedOptions.target) {
        case 'local':
          result = await this.exportToLocalFile(conversation, normalizedOptions, exportConfig)
          break
        case 'notion':
          result = await this.exportToNotion(conversation, normalizedOptions, exportConfig)
          break
        case 'clipboard':
          result = await this.exportToClipboard(conversation, normalizedOptions, exportConfig)
          break
        case 'obsidian':
          result = await this.exportToObsidian(conversation, normalizedOptions, exportConfig)
          break
        case 'siyuan':
          result = await this.exportToSiyuan(conversation, normalizedOptions, exportConfig)
          break
        case 'joplin':
          result = await this.exportToJoplin(conversation, normalizedOptions, exportConfig)
          break
        default:
          throw new Error(`Unsupported export target: ${options.target}`)
      }

      // 添加剩余次数信息到成功的结果中
      if (result.success && remainingUsage !== undefined) {
        const enrichedResult = {
          ...result,
          data: {
            ...result.data,
            remainingUsage,
          },
        }

        // 发送导出完成消息给background script，用于显示剩余次数通知
        try {
          chrome.runtime
            .sendMessage({
              type: 'EXPORT_COMPLETED',
              payload: {
                success: true,
                target: normalizedOptions.target,
                format: normalizedOptions.format,
                remainingUsage,
                isPro: await this.isCurrentUserPro(),
              },
            })
            .catch(error => {
              console.warn('[ExportService] Failed to send export completion message:', error)
            })
        } catch (error) {
          console.warn('[ExportService] Failed to send export completion message:', error)
        }

        return enrichedResult
      }

      return result
    } catch (error) {
      console.error('Export failed:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : t('error_unknown_error_occurred'),
      }
    }
  }

  /**
   * 导出到本地文件
   */
  async exportToLocalFile(
    conversation: ChatConversation,
    options: ExportOptions,
    exportConfig: AppConfig['export']
  ): Promise<LocalExportResult> {
    try {
      const content = this.generateContent(conversation, options, exportConfig)
      const filename = this.generateFilename(conversation, options.format)
      const mimeType = this.getMimeType(options.format)

      await this.downloadFile(filename, content, mimeType)

      return {
        success: true,
        message: 'Conversation exported to local file successfully',
        filename,
        fileSize: content.length,
        data: { filename, contentLength: content.length },
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to export to local file',
      }
    }
  }

  /**
   * 导出到Notion
   */
  async exportToNotion(
    conversation: ChatConversation,
    options: ExportOptions,
    exportConfig: AppConfig['export']
  ): Promise<ObsidianExportResult> {
    try {
      // 检查Notion是否已配置
      const isConfigured = await configStorage.isNotionConfigured()
      if (!isConfigured) {
        throw new Error(
          'Notion integration is not configured. Please configure it in the options page.'
        )
      }

      // 创建Notion服务实例
      const notion = await NotionService.createFromStorage()
      if (!notion) {
        throw new Error('Failed to initialize Notion service')
      }

      // 导出到Notion
      const result = await notion.exportConversation(conversation, {
        includeMetadata: options.includeMetadata,
        format: options.format === 'txt' ? 'plain' : 'markdown',
        templates: {
          markdownTemplate: exportConfig.markdownTemplate,
          messageTemplate: exportConfig.messageTemplate,
        },
      })

      return result
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to export to Notion',
      }
    }
  }

  /**
   * 导出到剪贴板
   */
  async exportToClipboard(
    conversation: ChatConversation,
    options: ExportOptions,
    exportConfig: AppConfig['export']
  ): Promise<ClipboardExportResult> {
    try {
      const content = this.generateContent(conversation, options, exportConfig)

      // 剪切板操作必须在content script中执行，返回需要处理的内容
      return {
        success: true,
        message: 'Clipboard content ready for content script processing',
        contentLength: content.length,
        data: {
          contentLength: content.length,
          content: content, // 传递内容给content script
          requiresContentScript: true, // 标记需要content script处理
        },
      }
    } catch (error) {
      console.error('Clipboard export error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to prepare clipboard content',
      }
    }
  }

  /**
   * 导出到 Obsidian
   */
  async exportToObsidian(
    conversation: ChatConversation,
    options: ExportOptions,
    exportConfig: AppConfig['export']
  ): Promise<ObsidianExportResult> {
    const service = await ObsidianService.createFromStorage()
    if (!service) {
      return {
        success: false,
        error:
          'Obsidian export is not configured. Please enable it in the settings before exporting.',
      }
    }

    return service.exportConversation(conversation, {
      includeMetadata: options.includeMetadata ?? true,
      format: options.format,
      templates: {
        markdownTemplate: exportConfig.markdownTemplate,
        messageTemplate: exportConfig.messageTemplate,
      },
    })
  }

  /**
   * 导出到 思源笔记
   */
  async exportToSiyuan(
    conversation: ChatConversation,
    options: ExportOptions,
    exportConfig: AppConfig['export']
  ): Promise<SiyuanExportResult> {
    const service = await SiyuanService.createFromStorage()
    if (!service) {
      return {
        success: false,
        error: t('notification_siyuan_not_configured'),
      }
    }

    return service.exportConversation(
      conversation,
      {
        includeMetadata: options.includeMetadata,
        format: 'markdown',
      },
      {
        markdownTemplate: exportConfig.markdownTemplate,
        messageTemplate: exportConfig.messageTemplate,
      }
    )
  }

  /**
   * 导出到 Joplin
   */
  async exportToJoplin(
    conversation: ChatConversation,
    options: ExportOptions,
    exportConfig: AppConfig['export']
  ): Promise<JoplinExportResult> {
    const service = await JoplinService.createFromStorage()
    if (!service) {
      return {
        success: false,
        error: t('notification_joplin_not_configured'),
      }
    }

    return service.exportConversation(conversation, {
      includeMetadata: options.includeMetadata ?? true,
      format: 'markdown',
      templates: {
        markdownTemplate: exportConfig.markdownTemplate,
        messageTemplate: exportConfig.messageTemplate,
      },
    })
  }

  /**
   * 生成内容（根据格式）
   */
  private generateContent(
    conversation: ChatConversation,
    options: ExportOptions,
    exportConfig: AppConfig['export']
  ): string {
    switch (options.format) {
      case 'markdown':
        return this.generateMarkdown(conversation, options.includeMetadata ?? true, exportConfig)
      case 'json':
        return this.generateJson(conversation, options.includeMetadata ?? true)
      case 'txt':
        return this.generatePlainText(conversation, options.includeMetadata ?? true)
      default:
        throw new Error(`Unsupported format: ${options.format}`)
    }
  }

  /**
   * 生成Markdown格式
   */
  private generateMarkdown(
    conversation: ChatConversation,
    includeMetadata: boolean,
    exportConfig: AppConfig['export']
  ): string {
    return generateConversationMarkdown(conversation, includeMetadata, {
      markdownTemplate: exportConfig.markdownTemplate,
      messageTemplate: exportConfig.messageTemplate,
    })
  }

  /**
   * 生成JSON格式
   */
  private generateJson(conversation: ChatConversation, includeMetadata: boolean): string {
    const platformLabel = resolvePlatformLabel(conversation)
    const data = {
      title: conversation.title,
      url: conversation.url,
      extractedAt: conversation.extractedAt,
      ...(includeMetadata && { exportedAt: new Date().toISOString(), platform: platformLabel }),
      messages: conversation.messages.map(message => ({
        role: message.role,
        content: message.content,
      })),
    }

    return JSON.stringify(data, null, 2)
  }

  /**
   * 生成纯文本格式
   */
  private generatePlainText(conversation: ChatConversation, includeMetadata: boolean): string {
    let text = `${conversation.title}\n`
    text += '='.repeat(conversation.title.length) + '\n\n'

    if (includeMetadata) {
      const platformLabel = resolvePlatformLabel(conversation)
      text += `Source: ${conversation.url}\n`
      text += `Platform: ${platformLabel}\n`
      text += `Exported at: ${new Date(conversation.extractedAt).toLocaleString()}\n\n`
      text += '-'.repeat(50) + '\n\n'
    }

    conversation.messages.forEach(message => {
      const role = message.role === 'user' ? 'User' : 'Assistant'
      text += `${role}:\n`
      // 转换LaTeX公式格式
      const processedContent = convertMathFormula(message.content)
      text += processedContent + '\n\n'
    })

    return text
  }

  /**
   * 生成文件名
   */
  private generateFilename(conversation: ChatConversation, format: string): string {
    const timestamp = new Date(conversation.extractedAt)
    const dateStr = timestamp.toISOString().split('T')[0]
    const timeStr = timestamp.toTimeString().split(' ')[0].replace(/:/g, '-')

    // 清理标题中的非法字符
    const cleanTitle = conversation.title
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 50)

    // 将格式映射为文件扩展名
    const extensionMap: Record<string, string> = {
      markdown: 'md',
      json: 'json',
      txt: 'txt',
    }
    const extension = extensionMap[format] || format

    return `${cleanTitle}_${dateStr}_${timeStr}.${extension}`
  }

  /**
   * 获取MIME类型
   */
  private getMimeType(format: string): string {
    switch (format) {
      case 'markdown':
        return 'text/markdown'
      case 'json':
        return 'application/json'
      case 'txt':
        return 'text/plain'
      default:
        return 'text/plain'
    }
  }

  /**
   * 下载文件
   */
  private async downloadFile(filename: string, content: string, mimeType: string): Promise<void> {
    // 使用 data URL 而不是 Blob URL，因为在扩展环境中更可靠
    const dataUrl = `data:${mimeType};charset=utf-8,${encodeURIComponent(content)}`

    try {
      // 使用chrome.downloads API
      await new Promise<void>((resolve, reject) => {
        chrome.downloads.download(
          {
            url: dataUrl,
            filename: filename,
            saveAs: false,
          },
          (_downloadId: number) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message))
            } else {
              resolve()
            }
          }
        )
      })
    } catch (error) {
      console.error('Failed to download file:', error)
      throw error
    }
  }

  /**
   * 获取默认导出选项
   */
  async getDefaultExportOptions(): Promise<ExportOptions> {
    const config = await configStorage.getConfig()
    if (!config) {
      return {
        format: 'markdown',
        target: 'local',
        includeMetadata: true,
        scope: 'all',
      }
    }

    return {
      format: config.export.defaultFormat,
      target: config.export.defaultTarget,
      includeMetadata: config.export.includeMetadata,
      scope: config.export.defaultScope ?? 'all',
    }
  }

  /**
   * 验证导出选项
   */
  validateExportOptions(options: ExportOptions): boolean {
    const validFormats = ['markdown', 'json', 'txt']
    const validTargets = ['local', 'notion', 'clipboard', 'obsidian', 'siyuan', 'joplin']
    const validScopes = ['all', 'selected']

    return (
      validFormats.includes(options.format) &&
      validTargets.includes(options.target) &&
      (typeof options.includeMetadata === 'boolean' ||
        typeof options.includeMetadata === 'undefined') &&
      validScopes.includes((options.scope ?? 'all') as string)
    )
  }

  /**
   * 检查导出权限
   */
  private async checkExportPermissions(options: ExportOptions): Promise<{
    allowed: boolean
    reason?: string
    upgradeRequired?: boolean
    remainingUsage?: number
  }> {
    console.log('[ExportService] Starting permission check for options:', options)

    // 如果权限管理器未初始化，尝试初始化
    if (!this.permissionManager) {
      console.log('[ExportService] Permission manager not initialized, attempting to initialize...')
      await this.initializePermissionManager()

      if (!this.permissionManager) {
        console.warn(
          '[ExportService] Permission manager still not available, checking membership configuration'
        )

        // 检查是否有会员配置
        const config = await configStorage.getConfig()
        const encryptedApiKey = await CryptoUtils.getMembershipApiKey()

        console.log('[ExportService] Membership config:', {
          enabled: config?.membership?.enabled,
          hasApiKeyInConfig: !!config?.membership?.apiKey,
          hasEncryptedApiKey: !!encryptedApiKey,
          encryptedApiKeyLength: encryptedApiKey?.length,
        })

        if (!config?.membership?.enabled || !encryptedApiKey) {
          console.log('[ExportService] No valid membership configuration, treating as free user')

          // 对于免费用户，只允许基础功能
          if (options.scope && options.scope !== 'all') {
            return {
              allowed: false,
              reason: 'Exporting selected messages requires Pro membership.',
              upgradeRequired: true,
            }
          }

          if (options.includeMetadata) {
            return {
              allowed: false,
              reason: 'Metadata export requires Pro membership.',
              upgradeRequired: true,
            }
          }

          // 检查自定义模板使用
          const exportConfig = {
            ...DEFAULT_CONFIG.export,
            ...(config?.export ?? {}),
          }
          const usingCustomMarkdownTemplate =
            exportConfig.markdownTemplate !== DEFAULT_CONFIG.export.markdownTemplate
          const usingCustomMessageTemplate =
            exportConfig.messageTemplate !== DEFAULT_CONFIG.export.messageTemplate
          const usingCustomFileNameTemplate =
            exportConfig.fileNameTemplate !== DEFAULT_CONFIG.export.fileNameTemplate

          if (
            usingCustomMarkdownTemplate ||
            usingCustomMessageTemplate ||
            usingCustomFileNameTemplate
          ) {
            return {
              allowed: false,
              reason: 'Custom templates require Pro membership.',
              upgradeRequired: true,
            }
          }

          // 检查基础导出次数限制
          const usageTracker = getUsageTracker()
          const dailyLimit = 5
          const canUse = await usageTracker.checkDailyLimit(FeatureType.EXPORT, dailyLimit)
          console.log('[ExportService] Free user daily limit check:', { canUse, dailyLimit })

          if (!canUse) {
            return {
              allowed: false,
              reason:
                'Daily export limit reached for Free plan. Upgrade to Pro for unlimited exports.',
              upgradeRequired: true,
            }
          }

          // 增加使用次数
          await usageTracker.incrementUsage(FeatureType.EXPORT)
          const remaining = await usageTracker.getRemainingUsage(FeatureType.EXPORT, dailyLimit)
          console.log('[ExportService] Free user usage after increment:', { remaining })

          return {
            allowed: true,
            remainingUsage: remaining,
          }
        }

        // 如果有会员配置但权限管理器初始化失败，尝试临时创建服务来检查状态
        try {
          console.log(
            '[ExportService] Attempting to check membership status with temporary service'
          )
          const membershipConfigWithKey = {
            ...config.membership,
            apiKey: encryptedApiKey,
          }
          const tempMembershipService =
            await MembershipService.createFromConfig(membershipConfigWithKey)
          const tempStatus = await tempMembershipService.getMembershipStatus()
          console.log('[ExportService] Temporary membership status check result:', tempStatus)

          // 如果是有效的Pro会员，允许所有功能
          if (tempStatus.isMember && tempStatus.status === 'active') {
            console.log('[ExportService] Valid Pro member detected, allowing all operations')
            // 即使是临时检查，也要增加使用统计
            const usageTracker = getUsageTracker()
            await usageTracker.incrementUsage(FeatureType.EXPORT)
            return { allowed: true, remainingUsage: -1 } // -1 表示无限制
          } else {
            console.log('[ExportService] Not a valid Pro member, applying free user restrictions')
            // 应用免费用户限制
            if (options.scope && options.scope !== 'all') {
              return {
                allowed: false,
                reason: 'Exporting selected messages requires Pro membership.',
                upgradeRequired: true,
              }
            }
            if (options.includeMetadata) {
              return {
                allowed: false,
                reason: 'Metadata export requires Pro membership.',
                upgradeRequired: true,
              }
            }

            // 检查自定义模板使用
            const config = await configStorage.getConfig()
            const exportConfig = {
              ...DEFAULT_CONFIG.export,
              ...(config?.export ?? {}),
            }
            const usingCustomMarkdownTemplate =
              exportConfig.markdownTemplate !== DEFAULT_CONFIG.export.markdownTemplate
            const usingCustomMessageTemplate =
              exportConfig.messageTemplate !== DEFAULT_CONFIG.export.messageTemplate
            const usingCustomFileNameTemplate =
              exportConfig.fileNameTemplate !== DEFAULT_CONFIG.export.fileNameTemplate

            if (
              usingCustomMarkdownTemplate ||
              usingCustomMessageTemplate ||
              usingCustomFileNameTemplate
            ) {
              return {
                allowed: false,
                reason: 'Custom templates require Pro membership.',
                upgradeRequired: true,
              }
            }

            return { allowed: true }
          }
        } catch (tempError) {
          console.error('[ExportService] Temporary membership check failed:', tempError)
          // 如果临时检查也失败，强制应用免费用户限制以确保安全
          if (options.scope && options.scope !== 'all') {
            return {
              allowed: false,
              reason: 'Exporting selected messages requires Pro membership.',
              upgradeRequired: true,
            }
          }
          if (options.includeMetadata) {
            return {
              allowed: false,
              reason: 'Metadata export requires Pro membership.',
              upgradeRequired: true,
            }
          }

          // 检查自定义模板使用
          const config = await configStorage.getConfig()
          const exportConfig = {
            ...DEFAULT_CONFIG.export,
            ...(config?.export ?? {}),
          }
          const usingCustomMarkdownTemplate =
            exportConfig.markdownTemplate !== DEFAULT_CONFIG.export.markdownTemplate
          const usingCustomMessageTemplate =
            exportConfig.messageTemplate !== DEFAULT_CONFIG.export.messageTemplate
          const usingCustomFileNameTemplate =
            exportConfig.fileNameTemplate !== DEFAULT_CONFIG.export.fileNameTemplate

          if (
            usingCustomMarkdownTemplate ||
            usingCustomMessageTemplate ||
            usingCustomFileNameTemplate
          ) {
            return {
              allowed: false,
              reason: 'Custom templates require Pro membership.',
              upgradeRequired: true,
            }
          }

          // 检查基础导出次数限制
          const usageTracker = getUsageTracker()
          const dailyLimit = 5
          const canUse = await usageTracker.checkDailyLimit(FeatureType.EXPORT, dailyLimit)

          if (!canUse) {
            return {
              allowed: false,
              reason:
                'Daily export limit reached for Free plan. Upgrade to Pro for unlimited exports.',
              upgradeRequired: true,
            }
          }

          // 增加使用次数
          await usageTracker.incrementUsage(FeatureType.EXPORT)
          const remaining = await usageTracker.getRemainingUsage(FeatureType.EXPORT, dailyLimit)

          return { allowed: true, remainingUsage: remaining }
        }
      }
    }

    try {
      console.log('[ExportService] Using permission manager for checks')

      // 1. 检查基础导出权限（含每日次数限制）
      console.log('[ExportService] About to check basic export permission with force refresh...')
      const exportPermission = await this.permissionManager.checkPermission(FeatureType.EXPORT, {
        forceRefresh: true,
      })
      console.log('[ExportService] Basic export permission result:', exportPermission)
      console.log('[ExportService] Permission result details:', {
        allowed: exportPermission.allowed,
        reason: exportPermission.reason,
        upgradeRequired: exportPermission.upgradeRequired,
        remainingUsage: exportPermission.remainingUsage,
      })

      if (!exportPermission.allowed) {
        return exportPermission
      }

      // 2. 检查导出范围权限（如果不是导出全部）
      if (options.scope && options.scope !== 'all') {
        console.log('[ExportService] Checking scope permission for:', options.scope)
        const scopePermission = await this.permissionManager.checkPermission(
          FeatureType.EXPORT_SCOPE,
          { skipUsageIncrement: true } // 已在EXPORT时计数
        )
        console.log('[ExportService] Scope permission result:', scopePermission)

        if (!scopePermission.allowed) {
          return scopePermission
        }
      }

      // 3. 检查元数据导出权限
      if (options.includeMetadata) {
        console.log('[ExportService] Checking metadata export permission')
        const metadataPermission = await this.permissionManager.checkPermission(
          FeatureType.METADATA_EXPORT,
          { skipUsageIncrement: true }
        )
        console.log('[ExportService] Metadata permission result:', metadataPermission)

        if (!metadataPermission.allowed) {
          return metadataPermission
        }
      }

      // 权限检查通过
      console.log('[ExportService] All permission checks passed')
      return {
        allowed: true,
        remainingUsage: exportPermission.remainingUsage,
      }
    } catch (error) {
      console.error('[ExportService] Error checking permissions:', error)

      // 在权限检查出错时，为了用户体验，只允许最基础的功能
      if (options.scope === 'all' && !options.includeMetadata) {
        console.log('[ExportService] Permission check failed, allowing basic export only')
        return { allowed: true }
      }

      console.log('[ExportService] Permission check failed for advanced features, denying access')
      return {
        allowed: false,
        reason: 'Unable to verify permissions. Please try again.',
      }
    }
  }

  /**
   * 处理权限被拒绝的情况
   */
  private handlePermissionDenied(reason: string, upgradeRequired?: boolean): ExportResult {
    console.warn('[ExportService] Permission denied:', reason)

    // TODO: 这里可以集成通知系统显示升级提示
    if (upgradeRequired) {
      // 显示升级提示，可以通过通知系统或消息传递
      this.showUpgradePrompt(reason)
    }

    return {
      success: false,
      error: reason,
    }
  }

  /**
   * 外部触发的权限缓存刷新
   */
  async invalidatePermissionCaches(): Promise<void> {
    console.log('[ExportService] Permission cache invalidation requested')

    if (this.permissionManager) {
      this.permissionManager.clearMembershipCache()
    }

    this.permissionManager = null

    try {
      await this.initializePermissionManager()
      console.log('[ExportService] Permission manager reinitialized after cache invalidation')
    } catch (error) {
      console.error('[ExportService] Failed to reinitialize permission manager:', error)
    }
  }

  /**
   * 显示升级提示
   */
  private showUpgradePrompt(reason: string): void {
    try {
      // 通过background script发送消息给content script或popup显示提示
      chrome.runtime
        .sendMessage({
          type: 'SHOW_UPGRADE_PROMPT',
          payload: {
            title: 'Upgrade Required',
            message: reason,
            upgradeUrl: MEMBERSHIP_API_CONFIG.registerUrl,
          },
        })
        .catch(error => {
          console.warn('[ExportService] Failed to send upgrade prompt message:', error)
        })
    } catch (error) {
      console.warn('[ExportService] Failed to show upgrade prompt:', error)
    }
  }

  /**
   * 获取权限管理器（用于外部调用）
   */
  async getPermissionManager(): Promise<PermissionManager | null> {
    if (!this.permissionManager) {
      await this.initializePermissionManager()
    }
    return this.permissionManager
  }

  /**
   * 预检查权限（不增加使用次数）
   */
  async previewExportPermissions(options: ExportOptions): Promise<{
    allowed: boolean
    reason?: string
    upgradeRequired?: boolean
    remainingUsage?: number
  }> {
    // 如果权限管理器未初始化，先初始化
    if (!this.permissionManager) {
      await this.initializePermissionManager()
      if (!this.permissionManager) {
        return { allowed: true }
      }
    }

    try {
      // 1. 预检查基础导出权限
      const exportPermission = await this.permissionManager.previewPermissionCheck(
        FeatureType.EXPORT
      )

      if (!exportPermission.allowed) {
        return exportPermission
      }

      // 2. 预检查导出范围权限
      if (options.scope && options.scope !== 'all') {
        const scopePermission = await this.permissionManager.previewPermissionCheck(
          FeatureType.EXPORT_SCOPE
        )

        if (!scopePermission.allowed) {
          return scopePermission
        }
      }

      // 3. 预检查元数据导出权限
      if (options.includeMetadata) {
        const metadataPermission = await this.permissionManager.previewPermissionCheck(
          FeatureType.METADATA_EXPORT
        )

        if (!metadataPermission.allowed) {
          return metadataPermission
        }
      }

      // 所有权限检查通过
      return {
        allowed: true,
        remainingUsage: exportPermission.remainingUsage,
      }
    } catch (error) {
      console.error('[ExportService] Error previewing permissions:', error)
      return {
        allowed: false,
        reason: 'Unable to verify permissions. Please try again.',
      }
    }
  }

  /**
   * 检查当前用户是否为Pro会员
   */
  private async isCurrentUserPro(): Promise<boolean> {
    if (!this.permissionManager) {
      await this.initializePermissionManager()
      if (!this.permissionManager) {
        return false
      }
    }

    try {
      const membershipStatus = await this.permissionManager.getMembershipStatus()
      return membershipStatus.isMember && membershipStatus.status === 'active'
    } catch (error) {
      console.error('[ExportService] Error checking Pro status:', error)
      return false
    }
  }
}

// 导出单例实例
export const exportService = new ExportService()
