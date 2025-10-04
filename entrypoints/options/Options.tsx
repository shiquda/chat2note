import { useState, useEffect, useRef } from 'react'
import type { ChangeEvent } from 'react'
import { IconLoader2, IconDeviceFloppy, IconArrowBackUp } from '@tabler/icons-react'
import type { AppConfig } from '../../src/types/config'
import { configStorage } from '../../src/config/storage'
import { CryptoUtils } from '../../src/utils/crypto'
import { NotionService } from '../../src/services/notion'
import { notificationBoard } from '../../src/services/notification-board'
import { DEFAULT_CONFIG } from '../../src/config/defaults'
import { applyThemePreference } from '../../src/utils/theme'
import { useTranslation } from '../../src/i18n/react'
import { initI18n } from '../../src/i18n'
import { setStoredLanguage } from '../../src/i18n/language-manager'
import Sidebar from './components/Sidebar'
import ContentArea from './components/ContentArea'
import { SiyuanService } from '../../src/services/siyuan'

const ENCRYPTED_PLACEHOLDER = '***encrypted***'

export default function Options() {
  const t = useTranslation()
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [activeSection, setActiveSection] = useState<string>('export')
  const [connectionStatus, setConnectionStatus] = useState({
    notion: 'unknown' as 'unknown' | 'connected' | 'disconnected',
    obsidian: 'unknown' as 'unknown' | 'connected' | 'disconnected',
    siyuan: 'unknown' as 'unknown' | 'connected' | 'disconnected',
  })
  const [hasRealToken, setHasRealToken] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const cleanup = applyThemePreference(config.appearance.theme)
    return cleanup
  }, [config.appearance.theme])

  useEffect(() => {
    // Initialize i18n first, then load config
    initI18n()
      .then(() => {
        loadConfig()
      })
      .catch(error => {
        console.error('Failed to initialize i18n:', error)
        loadConfig() // Still load config even if i18n fails
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadConfig = async () => {
    try {
      setLoading(true)
      const savedConfig = await configStorage.getConfig()
      if (savedConfig) {
        setConfig(savedConfig)

        // Sync language setting to language manager (silent mode to avoid page reload)
        await setStoredLanguage(savedConfig.appearance.language, { silent: true })
      }

      const storedToken = await CryptoUtils.getApiToken()
      if (storedToken) {
        setHasRealToken(true)
        setConfig(prev => ({
          ...prev,
          notion: {
            ...prev.notion,
            apiToken: storedToken,
          },
        }))
      } else {
        setHasRealToken(false)
        setConfig(prev => ({
          ...prev,
          notion: {
            ...prev.notion,
            apiToken: '',
          },
        }))
      }

      // Check connection status asynchronously to not block loading
      if (savedConfig?.notion.enabled) {
        // Use setTimeout to make it non-blocking
        setTimeout(() => checkNotionConnection(), 100)
      }
      if (savedConfig?.obsidian.enabled) {
        setConnectionStatus(prev => ({ ...prev, obsidian: 'connected' }))
      }
      if (savedConfig?.siyuan.enabled) {
        setTimeout(() => checkSiyuanConnection(), 150)
      }
    } catch {
      notificationBoard.error(t('notification_settings_load_failed'))
    } finally {
      setLoading(false)
    }
  }

  const saveConfig = async () => {
    const savingNotice = notificationBoard.progress(t('notification_saving'))
    try {
      setSaving(true)

      const validation = await configStorage.validateConfig(config)
      if (!validation.isValid) {
        const message = t('notification_validation_failed', [validation.errors.join(', ')])
        savingNotice.error(message, { dismissible: true })
        return
      }

      const apiTokenValue = config.notion.apiToken || ''
      const isPlaceholderToken = apiTokenValue === ENCRYPTED_PLACEHOLDER

      if (config.notion.enabled) {
        if (apiTokenValue && !isPlaceholderToken) {
          await CryptoUtils.storeApiToken(apiTokenValue)
          setHasRealToken(true)
        } else if (!apiTokenValue) {
          await CryptoUtils.clearApiToken()
          setHasRealToken(false)
        } else if (isPlaceholderToken && !hasRealToken) {
          await CryptoUtils.clearApiToken()
          setHasRealToken(false)
        }
      } else {
        await CryptoUtils.clearApiToken()
        setHasRealToken(false)
      }

      const configToSave = {
        ...config,
        notion: {
          ...config.notion,
          apiToken: config.notion.enabled ? ENCRYPTED_PLACEHOLDER : '',
        },
      }

      await configStorage.saveConfig(configToSave)
      savingNotice.success(t('notification_settings_saved'))

      if (config.notion.enabled) {
        setConnectionStatus(prev => ({ ...prev, notion: 'unknown' }))
        void checkNotionConnection()
      } else {
        setConnectionStatus(prev => ({ ...prev, notion: 'disconnected' }))
      }
      if (config.obsidian.enabled) {
        setConnectionStatus(prev => ({ ...prev, obsidian: 'connected' }))
      } else {
        setConnectionStatus(prev => ({ ...prev, obsidian: 'disconnected' }))
      }
      if (config.siyuan.enabled) {
        await checkSiyuanConnection()
      } else {
        setConnectionStatus(prev => ({ ...prev, siyuan: 'disconnected' }))
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      savingNotice.error(t('notification_settings_save_failed', [message]), {
        dismissible: true,
      })
    } finally {
      setSaving(false)
    }
  }

  const testConnection = async (software: string) => {
    if (software === 'notion') {
      if (!config.notion.enabled || !config.notion.apiToken || !config.notion.databaseId) {
        notificationBoard.error(t('notification_notion_config_incomplete'))
        return
      }

      const testingNotice = notificationBoard.progress(t('notification_notion_testing'))
      try {
        setTesting(true)

        const service = new NotionService()
        await service.initialize({
          apiToken: config.notion.apiToken,
          databaseId: config.notion.databaseId,
        })

        const isConnected = await service.testConnection()
        if (isConnected) {
          setConnectionStatus(prev => ({ ...prev, notion: 'connected' }))
          testingNotice.success(t('notification_notion_test_success'))
        } else {
          setConnectionStatus(prev => ({ ...prev, notion: 'disconnected' }))
          testingNotice.error(t('notification_notion_test_failed'), { dismissible: true })
        }
      } catch (error) {
        setConnectionStatus(prev => ({ ...prev, notion: 'disconnected' }))
        const message = error instanceof Error ? error.message : 'Unknown error'
        testingNotice.error(t('notification_connection_test_failed', [message]), {
          dismissible: true,
        })
      } finally {
        setTesting(false)
      }
    } else if (software === 'obsidian') {
      // Obsidian uses URI scheme, so connection status is based on configuration
      setConnectionStatus(prev => ({
        ...prev,
        obsidian: config.obsidian.enabled ? 'connected' : 'disconnected',
      }))
      notificationBoard.info(t('obsidian_connection_note'))
    } else if (software === 'siyuan') {
      if (
        !config.siyuan.enabled ||
        !config.siyuan.apiUrl ||
        !config.siyuan.apiToken ||
        !config.siyuan.notebookId
      ) {
        notificationBoard.error(t('notification_siyuan_config_incomplete'))
        return
      }

      const testingNotice = notificationBoard.progress(t('notification_siyuan_testing'))
      try {
        setTesting(true)

        const service = SiyuanService.create(config.siyuan)
        const isConnected = await service.testConnection()
        if (isConnected) {
          setConnectionStatus(prev => ({ ...prev, siyuan: 'connected' }))
          testingNotice.success(t('notification_siyuan_test_success'))
        } else {
          setConnectionStatus(prev => ({ ...prev, siyuan: 'disconnected' }))
          testingNotice.error(t('notification_siyuan_test_failed'), { dismissible: true })
        }
      } catch (error) {
        setConnectionStatus(prev => ({ ...prev, siyuan: 'disconnected' }))
        const message = error instanceof Error ? error.message : 'Unknown error'
        testingNotice.error(t('notification_connection_test_failed', [message]), {
          dismissible: true,
        })
      } finally {
        setTesting(false)
      }
    }
  }

  const checkNotionConnection = async () => {
    try {
      const service = await NotionService.createFromStorage()
      if (service) {
        const isConnected = await service.testConnection()
        setConnectionStatus(prev => ({
          ...prev,
          notion: isConnected ? 'connected' : 'disconnected',
        }))
      } else {
        setConnectionStatus(prev => ({ ...prev, notion: 'disconnected' }))
      }
    } catch {
      setConnectionStatus(prev => ({ ...prev, notion: 'disconnected' }))
    }
  }

  const checkSiyuanConnection = async () => {
    try {
      const service = await SiyuanService.createFromStorage()
      if (service) {
        const isConnected = await service.testConnection()
        setConnectionStatus(prev => ({
          ...prev,
          siyuan: isConnected ? 'connected' : 'disconnected',
        }))
      } else {
        setConnectionStatus(prev => ({ ...prev, siyuan: 'disconnected' }))
      }
    } catch {
      setConnectionStatus(prev => ({ ...prev, siyuan: 'disconnected' }))
    }
  }

  const resetConfig = async () => {
    const confirmed = confirm(t('confirm_reset_settings'))
    if (!confirmed) {
      return
    }

    const resetNotice = notificationBoard.progress(t('notification_resetting'))
    try {
      await configStorage.resetConfig()
      await CryptoUtils.clearApiToken()
      setConfig(DEFAULT_CONFIG)
      setHasRealToken(false)
      setConnectionStatus({
        notion: 'disconnected',
        obsidian: 'disconnected',
        siyuan: 'disconnected',
      })
      resetNotice.success(t('notification_settings_reset'))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      resetNotice.error(t('notification_reset_failed', [message]), { dismissible: true })
    }
  }

  const handleExportConfig = async () => {
    // 询问用户是否包含敏感信息
    const includeSensitive = confirm(t('confirm_export_sensitive'))

    const exportingNotice = notificationBoard.progress(t('notification_exporting_config'))

    try {
      const serialized = (await configStorage.exportConfig({
        as: 'string',
        includeSensitive,
      })) as string

      const payload = JSON.parse(serialized)
      const exportedAt: string =
        typeof payload?.exportedAt === 'string' ? payload.exportedAt : new Date().toISOString()
      const safeTimestamp = exportedAt.replace(/[:.]/g, '-')
      const fileName = `chat2note-settings-${safeTimestamp}${includeSensitive ? '-sensitive' : ''}.json`

      const blob = new Blob([serialized], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = fileName
      anchor.rel = 'noopener'
      anchor.click()

      window.setTimeout(() => URL.revokeObjectURL(url), 0)

      const sensitiveInfo = includeSensitive
        ? t('config_export_with_sensitive')
        : t('config_export_without_sensitive')
      exportingNotice.success(t('notification_config_exported', [sensitiveInfo, fileName]))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      exportingNotice.error(t('notification_export_config_failed', [message]), {
        dismissible: true,
      })
    }
  }

  const handleImportConfig = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    const confirmed = confirm(t('confirm_import_config'))
    if (!confirmed) {
      return
    }

    const importingNotice = notificationBoard.progress(t('notification_importing_config'))

    try {
      const content = await file.text()
      const importedConfig = await configStorage.importConfig(content)
      setConfig(importedConfig)

      setConnectionStatus({
        notion: importedConfig.notion.enabled ? 'unknown' : 'disconnected',
        obsidian: importedConfig.obsidian.enabled ? 'connected' : 'disconnected',
        siyuan: importedConfig.siyuan.enabled ? 'unknown' : 'disconnected',
      })

      importingNotice.success(t('notification_config_imported'))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      importingNotice.error(t('notification_import_config_failed', [message]), {
        dismissible: true,
      })
    }
  }

  const updateConfig = (updates: Partial<AppConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }))
  }

  useEffect(() => {
    const shouldForceMarkdown =
      config.export.defaultTarget === 'obsidian' && config.obsidian.strictMarkdown

    if (shouldForceMarkdown && config.export.defaultFormat !== 'markdown') {
      setConfig(prev => ({
        ...prev,
        export: { ...prev.export, defaultFormat: 'markdown' },
      }))
    }
  }, [config.export.defaultTarget, config.export.defaultFormat, config.obsidian.strictMarkdown])

  if (loading) {
    return (
      <div className="container">
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <div
            className="loading"
            style={{ width: '32px', height: '32px', margin: '0 auto' }}
          ></div>
          <p>{t('loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <Sidebar
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        connectionStatus={connectionStatus}
      />

      <ContentArea
        activeSection={activeSection}
        config={config}
        onConfigUpdate={updateConfig}
        connectionStatus={connectionStatus}
        onSaveConfig={saveConfig}
        onResetConfig={resetConfig}
        onTestConnection={testConnection}
        onExportConfig={handleExportConfig}
        onImportConfig={handleImportConfig}
        testing={testing}
        saving={saving}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        style={{ display: 'none' }}
        onChange={handleImportConfig}
      />

      {/* Global save button bar */}
      <div className="global-save-bar">
        <div className="save-status">
          {config.version !== DEFAULT_CONFIG.version && (
            <span className="version-info">
              {t('config_version_info', [config.version, DEFAULT_CONFIG.version])}
            </span>
          )}
        </div>
        <div className="button-group">
          <button className="button primary" onClick={saveConfig} disabled={saving}>
            {saving ? (
              <>
                <IconLoader2 className="icon spin" />
                <span>{t('saving')}</span>
              </>
            ) : (
              <>
                <IconDeviceFloppy className="icon" />
                <span>{t('save_settings')}</span>
              </>
            )}
          </button>
          <button className="button secondary" onClick={resetConfig} disabled={saving}>
            <IconArrowBackUp className="icon" />
            <span>{t('reset_settings')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
