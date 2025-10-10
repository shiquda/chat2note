import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ExportService } from '../../src/services/export'
import { ChatConversation } from '../../src/types/chat'
import { ExportOptions, ExportTarget } from '../../src/types/export'
import { configStorage } from '../../src/config/storage'
import { NotionService } from '../../src/services/notion'
import { ObsidianService } from '../../src/services/obsidian'
import { SiyuanService } from '../../src/services/siyuan'
import { JoplinService } from '../../src/services/joplin'
import { CryptoUtils } from '../../src/utils/crypto'
import { DEFAULT_CONFIG } from '../../src/config/defaults'

// Mock dependencies
vi.mock('../../src/config/storage')
vi.mock('../../src/services/notion')
vi.mock('../../src/services/obsidian')
vi.mock('../../src/services/siyuan')
vi.mock('../../src/services/joplin')
vi.mock('../../src/utils/crypto')
vi.mock('../../src/i18n', () => ({
  default: (key: string, ..._args: any[]) => {
    const translations: Record<string, string> = {
      notification_export_success: 'Exported to $TARGET$ ($FORMAT$)',
      notification_export_failed: 'Export failed: $ERROR$',
      target_local: 'Local file',
      target_notion: 'Notion',
      target_obsidian: 'Obsidian',
      target_siyuan: 'Siyuan',
      target_joplin: 'Joplin',
      target_clipboard: 'Clipboard',
    }
    return translations[key] || key
  },
}))

const mockConfigStorage = vi.mocked(configStorage)
const mockNotionService = vi.mocked(NotionService)
const mockObsidianService = vi.mocked(ObsidianService)
const mockSiyuanService = vi.mocked(SiyuanService)
const mockJoplinService = vi.mocked(JoplinService)
const mockCryptoUtils = vi.mocked(CryptoUtils)

describe('ExportService', () => {
  let exportService: ExportService
  let mockConversation: ChatConversation
  let mockOptions: ExportOptions

  beforeEach(() => {
    vi.clearAllMocks()

    // Setup Chrome API mock
    global.chrome = {
      runtime: {
        id: 'test-extension-id',
        getManifest: vi.fn().mockReturnValue({ version: '1.0.0' }),
      },
      downloads: {
        download: vi.fn().mockResolvedValue({ id: 'download-id' }),
      },
    } as any

    // Setup navigator clipboard mock
    global.navigator = {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    } as any

    exportService = new ExportService()

    // Setup mock conversation
    mockConversation = {
      id: 'test-conversation-1',
      title: 'Test Conversation',
      platform: 'chatgpt',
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
      metadata: {
        model: 'gpt-4',
        totalMessages: 2,
        createdAt: Date.now() - 15000,
        updatedAt: Date.now() - 5000,
      },
    }

    // Setup mock options
    mockOptions = {
      format: 'markdown',
      target: 'local',
      includeMetadata: false,
      scope: 'all',
    }

    // Setup default config mock
    mockConfigStorage.getConfig.mockResolvedValue({
      ...DEFAULT_CONFIG,
      export: {
        ...DEFAULT_CONFIG.export,
        local: {
          format: 'markdown',
          filenameTemplate: '{{title}} - {{date}}',
          includeMetadata: false,
        },
        notion: {
          databaseId: 'test-database-id',
          enableNotionExport: true,
        },
        obsidian: {
          vaultPath: '/test/vault',
          folder: 'Chats',
          enableObsidianExport: true,
        },
        siyuan: {
          notebookId: 'test-notebook-id',
          enableSiyuanExport: true,
        },
        joplin: {
          folderId: 'test-folder-id',
          enableJoplinExport: true,
        },
      },
    })

    // Setup crypto utils mock
    mockCryptoUtils.getMembershipApiKey.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('constructor', () => {
    it('应该创建ExportService实例', () => {
      expect(exportService).toBeInstanceOf(ExportService)
    })
  })

  describe('getDefaultExportOptions', () => {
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
        local: {
          format: 'markdown' as const,
          filenameTemplate: '{{title}} - {{date}}',
          includeMetadata: false,
        },
      }

      const result = await exportService.exportToLocalFile(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(result.type).toBe('local')
      expect(result.filename).toBeDefined()
      expect(result.size).toBeGreaterThan(0)
      expect(global.chrome.downloads.download).toHaveBeenCalledWith(
        expect.objectContaining({
          filename: expect.stringContaining('Test Conversation'),
          url: expect.stringContaining('data:text/markdown;charset=utf-8,'),
        })
      )
    })

    it('应该成功导出到本地JSON文件', async () => {
      const jsonOptions = { ...mockOptions, format: 'json' as const }
      const exportConfig = {
        local: {
          format: 'json' as const,
          filenameTemplate: '{{title}}.json',
          includeMetadata: true,
        },
      }

      const result = await exportService.exportToLocalFile(
        mockConversation,
        jsonOptions,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(result.type).toBe('local')
      expect(result.filename).toContain('.json')
      expect(global.chrome.downloads.download).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining('data:application/json;charset=utf-8,'),
        })
      )
    })

    it('应该处理下载失败的情况', async () => {
      const exportConfig = {
        local: {
          format: 'markdown' as const,
          filenameTemplate: '{{title}}.md',
          includeMetadata: false,
        },
      }

      // Mock download failure
      global.chrome.downloads.download.mockRejectedValue(new Error('Download failed'))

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
        local: {
          format: 'markdown' as const,
          filenameTemplate: '{{title}}.md',
          includeMetadata: true,
        },
      }

      const result = await exportService.exportToLocalFile(
        mockConversation,
        optionsWithMetadata,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(result.content).toContain('<!--')
      expect(result.content).toContain('Metadata:')
      expect(result.content).toContain('Platform: chatgpt')
    })
  })

  describe('exportToClipboard', () => {
    it('应该成功复制到剪贴板', async () => {
      const exportConfig = {
        clipboard: {
          format: 'markdown' as const,
          includeMetadata: false,
        },
      }

      const result = await exportService.exportToClipboard(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(result.type).toBe('clipboard')
      expect(global.navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining('Hello, how are you?')
      )
    })

    it('应该处理剪贴板写入失败', async () => {
      const exportConfig = {
        clipboard: {
          format: 'markdown' as const,
          includeMetadata: false,
        },
      }

      global.navigator.clipboard.writeText.mockRejectedValue(new Error('Clipboard access denied'))

      const result = await exportService.exportToClipboard(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Clipboard access denied')
    })
  })

  describe('exportToNotion', () => {
    beforeEach(() => {
      const mockNotionInstance = {
        exportConversation: vi.fn().mockResolvedValue({
          success: true,
          type: 'notion',
          notionUrl: 'https://notion.so/test-page-id',
        }),
      }
      mockNotionService.createFromStorage.mockResolvedValue(mockNotionInstance)
    })

    it('应该成功导出到Notion', async () => {
      const exportConfig = {
        notion: {
          databaseId: 'test-database-id',
          enableNotionExport: true,
        },
      }

      const result = await exportService.exportToNotion(mockConversation, mockOptions, exportConfig)

      expect(result.success).toBe(true)
      expect(result.type).toBe('notion')
      expect(result.notionUrl).toBe('https://notion.so/test-page-id')
    })

    it('应该处理Notion服务创建失败', async () => {
      mockNotionService.createFromStorage.mockRejectedValue(new Error('Notion service unavailable'))

      const exportConfig = {
        notion: {
          databaseId: 'test-database-id',
          enableNotionExport: true,
        },
      }

      const result = await exportService.exportToNotion(mockConversation, mockOptions, exportConfig)

      expect(result.success).toBe(false)
      expect(result.error).toBe('Notion service unavailable')
    })
  })

  describe('exportToObsidian', () => {
    beforeEach(() => {
      const mockObsidianInstance = {
        exportConversation: vi.fn().mockResolvedValue({
          success: true,
          type: 'obsidian',
          filename: 'Test Conversation.md',
          vaultPath: '/test/vault',
        }),
      }
      mockObsidianService.createFromStorage.mockResolvedValue(mockObsidianInstance)
    })

    it('应该成功导出到Obsidian', async () => {
      const exportConfig = {
        obsidian: {
          vaultPath: '/test/vault',
          folder: 'Chats',
          enableObsidianExport: true,
        },
      }

      const result = await exportService.exportToObsidian(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(true)
      expect(result.type).toBe('obsidian')
      expect(result.filename).toBe('Test Conversation.md')
      expect(result.vaultPath).toBe('/test/vault')
    })

    it('应该处理Obsidian服务创建失败', async () => {
      mockObsidianService.createFromStorage.mockRejectedValue(new Error('Obsidian not configured'))

      const exportConfig = {
        obsidian: {
          vaultPath: '/test/vault',
          folder: 'Chats',
          enableObsidianExport: true,
        },
      }

      const result = await exportService.exportToObsidian(
        mockConversation,
        mockOptions,
        exportConfig
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Obsidian not configured')
    })
  })

  describe('exportToSiyuan', () => {
    beforeEach(() => {
      const mockSiyuanInstance = {
        exportConversation: vi.fn().mockResolvedValue({
          success: true,
          type: 'siyuan',
          siyuanUrl: 'siyuan://blocks/test-block-id',
        }),
      }
      mockSiyuanService.createFromStorage.mockResolvedValue(mockSiyuanInstance)
    })

    it('应该成功导出到Siyuan', async () => {
      const exportConfig = {
        siyuan: {
          notebookId: 'test-notebook-id',
          enableSiyuanExport: true,
        },
      }

      const result = await exportService.exportToSiyuan(mockConversation, mockOptions, exportConfig)

      expect(result.success).toBe(true)
      expect(result.type).toBe('siyuan')
      expect(result.siyuanUrl).toBe('siyuan://blocks/test-block-id')
    })
  })

  describe('exportToJoplin', () => {
    beforeEach(() => {
      const mockJoplinInstance = {
        exportConversation: vi.fn().mockResolvedValue({
          success: true,
          type: 'joplin',
          joplinId: 'test-note-id',
        }),
      }
      mockJoplinService.createFromStorage.mockResolvedValue(mockJoplinInstance)
    })

    it('应该成功导出到Joplin', async () => {
      const exportConfig = {
        joplin: {
          folderId: 'test-folder-id',
          enableJoplinExport: true,
        },
      }

      const result = await exportService.exportToJoplin(mockConversation, mockOptions, exportConfig)

      expect(result.success).toBe(true)
      expect(result.type).toBe('joplin')
      expect(result.joplinId).toBe('test-note-id')
    })
  })

  describe('previewExportPermissions', () => {
    it('应该预检查导出权限而不增加使用次数', async () => {
      const result = await exportService.previewExportPermissions(mockOptions)

      expect(result).toHaveProperty('allowed')
      expect(result).toHaveProperty('reason')
      expect(result).toHaveProperty('upgradeRequired')
      expect(result).toHaveProperty('remainingUsage')
    })

    it('应该处理未配置会员系统的情况', async () => {
      const result = await exportService.previewExportPermissions({
        format: 'markdown',
        target: 'local',
        includeMetadata: false,
        selectedMessages: [],
      })

      expect(result.allowed).toBe(true)
    })
  })

  describe('invalidatePermissionCaches', () => {
    it('应该清除权限缓存', async () => {
      const consoleSpy = vi.spyOn(console, 'log')

      await exportService.invalidatePermissionCaches()

      expect(consoleSpy).toHaveBeenCalledWith(
        '[ExportService] Permission cache invalidation requested'
      )

      consoleSpy.mockRestore()
    })
  })

  describe('getPermissionManager', () => {
    it('应该返回权限管理器实例', async () => {
      const permissionManager = await exportService.getPermissionManager()

      expect(permissionManager).toBeDefined()
    })

    it('应该在权限管理器不存在时初始化', async () => {
      // 创建新实例确保权限管理器未初始化
      const newExportService = new ExportService()

      const permissionManager = await newExportService.getPermissionManager()

      expect(permissionManager).toBeDefined()
    })
  })

  describe('错误处理', () => {
    it('应该处理无效的导出目标', async () => {
      const invalidOptions: ExportOptions = {
        format: 'markdown',
        target: 'invalid' as ExportTarget,
        includeMetadata: false,
        selectedMessages: [],
      }

      await expect(
        exportService.exportConversation(mockConversation, invalidOptions)
      ).rejects.toThrow()
    })

    it('应该处理配置缺失的情况', async () => {
      mockConfigStorage.getConfig.mockResolvedValue(null)

      const result = await exportService.exportToLocalFile(mockConversation, mockOptions, {
        local: {
          format: 'markdown',
          filenameTemplate: '{{title}}.md',
          includeMetadata: false,
        },
      })

      expect(result.success).toBe(true) // 应该使用默认配置
    })
  })
})
