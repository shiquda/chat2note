import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ExportService } from '../../src/services/export'
import { ChatConversation } from '../../src/types/chat'
import { ExportOptions } from '../../src/types/export'
import { configStorage } from '../../src/config/storage'
import { DEFAULT_CONFIG } from '../../src/config/defaults'

// Mock dependencies
vi.mock('../../src/config/storage')
vi.mock('../../src/utils/crypto', () => ({
  CryptoUtils: {
    getMembershipApiKey: vi.fn().mockResolvedValue(undefined),
  },
}))

vi.mock('../../src/i18n', () => ({
  default: (key: string, ..._args: any[]) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const translations: Record<string, string> = {
      notification_export_success: 'Exported to $TARGET$ ($FORMAT$)',
      notification_export_failed: 'Export failed: $ERROR$',
      target_local: 'Local file',
      target_clipboard: 'Clipboard',
    }
    return translations[key] || key
  },
}))

// Mock Chrome APIs
const mockChromeDownload = vi.fn()
global.chrome = {
  runtime: {
    id: 'test-extension-id',
    getManifest: vi.fn().mockReturnValue({ version: '1.0.0' }),
    lastError: null,
  },
  downloads: {
    download: mockChromeDownload,
  },
} as any

// Mock navigator clipboard
const mockClipboardWriteText = vi.fn()
global.navigator = {
  clipboard: {
    writeText: mockClipboardWriteText,
  },
} as any

const mockConfigStorage = vi.mocked(configStorage)

describe('ExportService - Core Tests', () => {
  let exportService: ExportService
  let mockConversation: ChatConversation
  let mockOptions: ExportOptions

  beforeEach(() => {
    vi.clearAllMocks()

    // Reset mock implementations
    mockChromeDownload.mockResolvedValue({ id: 'download-id' })
    mockClipboardWriteText.mockResolvedValue(undefined)

    exportService = new ExportService()

    // Setup mock conversation
    mockConversation = {
      id: 'test-conversation-1',
      title: 'Test Conversation',
      url: 'https://chat.openai.com/c/test-conversation-1',
      extractedAt: Date.now(),
      messages: [
        {
          id: 'msg-1',
          role: 'user',
          content: 'Hello, how are you?',
          timestamp: Date.now() - 10000,
        },
        {
          id: 'msg-2',
          role: 'assistant',
          content: 'I am doing well, thank you!',
          timestamp: Date.now() - 5000,
        },
      ],
    }

    // Setup mock options
    mockOptions = {
      format: 'markdown',
      target: 'local',
      includeMetadata: false,
      scope: 'all',
    }

    // Setup default config mock
    mockConfigStorage.getConfig.mockResolvedValue(DEFAULT_CONFIG)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Basic functionality', () => {
    it('应该创建ExportService实例', () => {
      expect(exportService).toBeInstanceOf(ExportService)
    })

    it('应该返回默认导出选项', async () => {
      const options = await exportService.getDefaultExportOptions()

      expect(options).toEqual({
        format: 'markdown',
        target: 'local',
        includeMetadata: false,
        scope: 'all',
      })
    })

    it('应该处理配置不存在的情况', async () => {
      mockConfigStorage.getConfig.mockResolvedValue(null)

      const options = await exportService.getDefaultExportOptions()

      expect(options).toEqual({
        format: 'markdown',
        target: 'local',
        includeMetadata: true,
        scope: 'all',
      })
    })
  })

  describe('exportToLocalFile', () => {
    it('应该成功导出到本地Markdown文件', async () => {
      const exportConfig = {
        defaultFormat: 'markdown' as const,
        defaultTarget: 'local' as const,
        defaultScope: 'all' as const,
        includeMetadata: false,
        fileNameTemplate: '{{title}} - {{date}}',
        markdownTemplate: '',
        messageTemplate: '',
        visibleTargets: ['local'] as ('local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin')[],
      }

      const result = await exportService.exportToLocalFile(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(result.filename).toBeDefined()
      expect(result.fileSize).toBeGreaterThan(0)
      expect(mockChromeDownload).toHaveBeenCalledWith(
        expect.objectContaining({
          filename: expect.stringContaining('Test Conversation'),
          url: expect.stringContaining('data:text/markdown;charset=utf-8,'),
        })
      )
    })

    it('应该成功导出到本地JSON文件', async () => {
      const jsonOptions = { ...mockOptions, format: 'json' as const }
      const exportConfig = {
        defaultFormat: 'json' as const,
        defaultTarget: 'local' as const,
        defaultScope: 'all' as const,
        includeMetadata: true,
        fileNameTemplate: '{{title}}.json',
        markdownTemplate: '',
        messageTemplate: '',
        visibleTargets: ['local'] as ('local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin')[],
      }

      const result = await exportService.exportToLocalFile(
        mockConversation,
        jsonOptions,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(result.filename).toContain('.json')
      expect(mockChromeDownload).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining('data:application/json;charset=utf-8,'),
        })
      )
    })

    it('应该处理下载失败的情况', async () => {
      const exportConfig = {
        defaultFormat: 'markdown' as const,
        defaultTarget: 'local' as const,
        defaultScope: 'all' as const,
        includeMetadata: false,
        fileNameTemplate: '{{title}}.md',
        markdownTemplate: '',
        messageTemplate: '',
        visibleTargets: ['local'] as ('local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin')[],
      }

      // Mock download failure
      mockChromeDownload.mockRejectedValue(new Error('Download failed'))

      const result = await exportService.exportToLocalFile(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Download failed')
    })

    it('应该正确处理包含元数据的导出', async () => {
      const optionsWithMetadata = { ...mockOptions, includeMetadata: true }
      const exportConfig = {
        defaultFormat: 'markdown' as const,
        defaultTarget: 'local' as const,
        defaultScope: 'all' as const,
        includeMetadata: true,
        fileNameTemplate: '{{title}}.md',
        markdownTemplate: '',
        messageTemplate: '',
        visibleTargets: ['local'] as ('local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin')[],
      }

      const result = await exportService.exportToLocalFile(
        mockConversation,
        optionsWithMetadata,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(result.filename).toContain('.md')
    })
  })

  describe('exportToClipboard', () => {
    it('应该成功复制到剪贴板', async () => {
      const exportConfig = {
        defaultFormat: 'markdown' as const,
        defaultTarget: 'local' as const,
        includeMetadata: false,
        defaultScope: 'all' as const,
        fileNameTemplate: '{{title}} - {{date}}',
        markdownTemplate: '',
        messageTemplate: '',
        visibleTargets: ['local'] as ('local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin')[],
      }

      const result = await exportService.exportToClipboard(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(mockClipboardWriteText).toHaveBeenCalledWith(
        expect.stringContaining('Hello, how are you?')
      )
    })

    it('应该处理剪贴板写入失败', async () => {
      const exportConfig = {
        defaultFormat: 'markdown' as const,
        defaultTarget: 'local' as const,
        includeMetadata: false,
        defaultScope: 'all' as const,
        fileNameTemplate: '{{title}} - {{date}}',
        markdownTemplate: '',
        messageTemplate: '',
        visibleTargets: ['local'] as ('local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin')[],
      }

      mockClipboardWriteText.mockRejectedValue(new Error('Clipboard access denied'))

      const result = await exportService.exportToClipboard(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Clipboard access denied')
    })
  })

  describe('permission and utility methods', () => {
    it('应该预检查导出权限', async () => {
      const result = await exportService.previewExportPermissions(mockOptions)

      expect(result).toHaveProperty('allowed')
      expect(result.allowed).toBe(true) // 应该允许基础导出
    })

    it('应该清除权限缓存', async () => {
      const consoleSpy = vi.spyOn(console, 'log')

      await exportService.invalidatePermissionCaches()

      expect(consoleSpy).toHaveBeenCalledWith(
        '[ExportService] Permission cache invalidation requested'
      )

      consoleSpy.mockRestore()
    })

    it('应该返回权限管理器实例', async () => {
      const permissionManager = await exportService.getPermissionManager()

      expect(permissionManager).toBeDefined()
    })
  })

  describe('error handling', () => {
    it('应该处理导出目标无效的情况', async () => {
      const invalidOptions: ExportOptions = {
        format: 'markdown',
        target: 'invalid' as any,
        includeMetadata: false,
        scope: 'all',
      }

      const result = await exportService.exportConversation(mockConversation, invalidOptions)

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('应该处理配置缺失的情况', async () => {
      mockConfigStorage.getConfig.mockResolvedValue(null)

      const result = await exportService.exportToLocalFile(mockConversation, mockOptions, {
        defaultFormat: 'markdown' as const,
        defaultTarget: 'local' as const,
        includeMetadata: false,
        defaultScope: 'all' as const,
        fileNameTemplate: '{{title}}.md',
        markdownTemplate: '',
        messageTemplate: '',
        visibleTargets: ['local'] as ('local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan' | 'joplin')[],
      })

      expect(result.success).toBe(true) // 应该使用默认配置继续工作
    })
  })
})
