import { useState, useEffect, useRef, useMemo } from 'react'
import type { ChangeEvent } from 'react'
import {
  CheckCircle2,
  FileDown,
  FileInput,
  FileOutput,
  HelpCircle,
  Loader2,
  Monitor,
  NotebookPen,
  Vault,
  RefreshCw,
  Save,
  Settings,
  SlidersHorizontal,
  Moon,
  Sun,
  Undo2,
  XCircle,
  Globe,
} from 'lucide-react'
import type { AppConfig } from '../../src/types/config'
import { configStorage } from '../../src/config/storage'
import { CryptoUtils } from '../../src/utils/crypto'
import { NotionService } from '../../src/services/notion'
import { notificationBoard } from '../../src/services/notification-board'
import { DEFAULT_CONFIG } from '../../src/config/defaults'
import {
  NOTION_CONFIG_HELP,
  EXPORT_CONFIG_HELP,
  EXPORT_TARGETS,
  EXPORT_FORMATS,
} from '../../src/config/ui-constants'
import { APP_VERSION } from '../../src/utils/version'
import { applyThemePreference } from '../../src/utils/theme'
import { useTranslation } from '../../src/i18n/react'
import t from '../../src/i18n'
import { setStoredLanguage } from '../../src/i18n/language-manager'

const ENCRYPTED_PLACEHOLDER = '***encrypted***'

const LANGUAGE_CHOICES: Array<{
  value: AppConfig['appearance']['language']
  label: string
  description: string
  Icon: typeof Globe
}> = [
  {
    value: 'auto',
    get label() {
      return t('language_auto')
    },
    get description() {
      return t('language_auto_desc')
    },
    Icon: Globe,
  },
  {
    value: 'en',
    get label() {
      return t('language_en')
    },
    get description() {
      return t('language_en_desc')
    },
    Icon: Globe,
  },
  {
    value: 'zh_CN',
    get label() {
      return t('language_zh_cn')
    },
    get description() {
      return t('language_zh_cn_desc')
    },
    Icon: Globe,
  },
]

const THEME_CHOICES: Array<{
  value: AppConfig['appearance']['theme']
  label: string
  description: string
  Icon: typeof Monitor
}> = [
  {
    value: 'system',
    get label() {
      return t('theme_system')
    },
    get description() {
      return t('theme_system_desc')
    },
    Icon: Monitor,
  },
  {
    value: 'light',
    get label() {
      return t('theme_light')
    },
    get description() {
      return t('theme_light_desc')
    },
    Icon: Sun,
  },
  {
    value: 'dark',
    get label() {
      return t('theme_dark')
    },
    get description() {
      return t('theme_dark_desc')
    },
    Icon: Moon,
  },
]

export default function Options() {
  const translate = useTranslation()
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [activeTab, setActiveTab] = useState<'notion' | 'export'>('notion')
  const [connectionStatus, setConnectionStatus] = useState<
    'unknown' | 'connected' | 'disconnected'
  >('unknown')
  const [hasRealToken, setHasRealToken] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const cleanup = applyThemePreference(config.appearance.theme)
    return cleanup
  }, [config.appearance.theme])

  useEffect(() => {
    loadConfig()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadConfig = async () => {
    try {
      setLoading(true)
      const savedConfig = await configStorage.getConfig()
      if (savedConfig) {
        setConfig(savedConfig)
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

      // Check connection status
      if (savedConfig?.notion.enabled) {
        await checkConnection()
      }
    } catch {
      notificationBoard.error(translate('notification_settings_load_failed'))
    } finally {
      setLoading(false)
    }
  }

  const saveConfig = async () => {
    const savingNotice = notificationBoard.progress(translate('notification_saving'))
    try {
      setSaving(true)

      const validation = await configStorage.validateConfig(config)
      if (!validation.isValid) {
        const message = translate('notification_validation_failed', [validation.errors.join(', ')])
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
      savingNotice.success(translate('notification_settings_saved'))

      if (config.notion.enabled) {
        await checkConnection()
      } else {
        setConnectionStatus('disconnected')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      savingNotice.error(translate('notification_settings_save_failed', [message]), {
        dismissible: true,
      })
    } finally {
      setSaving(false)
    }
  }

  const testConnection = async () => {
    if (!config.notion.enabled || !config.notion.apiToken || !config.notion.databaseId) {
      notificationBoard.error(translate('notification_notion_config_incomplete'))
      return
    }

    const testingNotice = notificationBoard.progress(translate('notification_notion_testing'))
    try {
      setTesting(true)

      const service = new NotionService()
      await service.initialize({
        apiToken: config.notion.apiToken,
        databaseId: config.notion.databaseId,
      })

      const isConnected = await service.testConnection()
      if (isConnected) {
        setConnectionStatus('connected')
        testingNotice.success(translate('notification_notion_test_success'))
      } else {
        setConnectionStatus('disconnected')
        testingNotice.error(translate('notification_notion_test_failed'), { dismissible: true })
      }
    } catch (error) {
      setConnectionStatus('disconnected')
      const message = error instanceof Error ? error.message : 'Unknown error'
      testingNotice.error(translate('notification_connection_test_failed', [message]), {
        dismissible: true,
      })
    } finally {
      setTesting(false)
    }
  }

  const checkConnection = async () => {
    try {
      const service = await NotionService.createFromStorage()
      if (service) {
        const isConnected = await service.testConnection()
        setConnectionStatus(isConnected ? 'connected' : 'disconnected')
      } else {
        setConnectionStatus('disconnected')
      }
    } catch {
      setConnectionStatus('disconnected')
    }
  }

  const resetConfig = async () => {
    const confirmed = confirm(translate('confirm_reset_settings'))
    if (!confirmed) {
      return
    }

    const resetNotice = notificationBoard.progress(translate('notification_resetting'))
    try {
      await configStorage.resetConfig()
      await CryptoUtils.clearApiToken()
      setConfig(DEFAULT_CONFIG)
      setHasRealToken(false)
      setConnectionStatus('disconnected')
      resetNotice.success(translate('notification_settings_reset'))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      resetNotice.error(translate('notification_reset_failed', [message]), { dismissible: true })
    }
  }

  const handleExportConfig = async () => {
    // 询问用户是否包含敏感信息
    const includeSensitive = confirm(translate('confirm_export_sensitive'))

    const exportingNotice = notificationBoard.progress(translate('notification_exporting_config'))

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
        ? translate('config_export_with_sensitive')
        : translate('config_export_without_sensitive')
      exportingNotice.success(translate('notification_config_exported', [sensitiveInfo, fileName]))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      exportingNotice.error(translate('notification_export_config_failed', [message]), {
        dismissible: true,
      })
    }
  }

  const triggerImportDialog = () => {
    fileInputRef.current?.click()
  }

  const handleImportConfig = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    const confirmed = confirm(translate('confirm_import_config'))
    if (!confirmed) {
      return
    }

    const importingNotice = notificationBoard.progress(translate('notification_importing_config'))

    try {
      const content = await file.text()
      const importedConfig = await configStorage.importConfig(content)
      setConfig(importedConfig)

      if (importedConfig.notion.enabled) {
        setConnectionStatus('unknown')
      } else {
        setConnectionStatus('disconnected')
      }

      importingNotice.success(translate('notification_config_imported'))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      importingNotice.error(translate('notification_import_config_failed', [message]), {
        dismissible: true,
      })
    }
  }

  // const updateConfig = (updates: Partial<AppConfig>) => {
  //   setConfig(prev => ({ ...prev, ...updates }));
  // };

  const updateNotionConfig = (updates: Partial<AppConfig['notion']>) => {
    setConfig(prev => ({
      ...prev,
      notion: { ...prev.notion, ...updates },
    }))
  }

  const updateExportConfig = (updates: Partial<AppConfig['export']>) => {
    setConfig(prev => ({
      ...prev,
      export: { ...prev.export, ...updates },
    }))
  }

  const updateObsidianConfig = (updates: Partial<AppConfig['obsidian']>) => {
    setConfig(prev => ({
      ...prev,
      obsidian: { ...prev.obsidian, ...updates },
    }))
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

  const obsidianPathPreview = useMemo(() => {
    const vault = config.obsidian.vaultName?.trim()
    const folder = config.obsidian.folderPath?.trim()
    const folderSegment = folder && folder.length > 0 ? folder : translate('obsidian_folder_root')
    const noteTitle = translate('obsidian_sample_note_title')
    return translate('obsidian_note_path_hint', [
      `${folderSegment}/${noteTitle}.md`,
      vault && vault.length > 0 ? vault : translate('obsidian_vault_placeholder'),
    ])
  }, [config.obsidian.folderPath, config.obsidian.vaultName, translate])

  const updateAppearance = async (updates: Partial<AppConfig['appearance']>) => {
    setConfig(prev => ({
      ...prev,
      appearance: { ...prev.appearance, ...updates },
    }))

    // If language is being updated, apply it immediately
    if (updates.language) {
      await setStoredLanguage(updates.language)
    }
  }

  if (loading) {
    return (
      <div className="container">
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <div
            className="loading"
            style={{ width: '32px', height: '32px', margin: '0 auto' }}
          ></div>
          <p>{translate('loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <header className="header">
        <h1>
          <NotebookPen className="icon" aria-hidden />
          <span>{translate('settings_title')}</span>
        </h1>
        <p>
          <Settings className="icon" aria-hidden />
          <span>{translate('app_settings_subtitle')}</span>
        </p>
      </header>

      <section className="section theme-section">
        <h2>
          <SlidersHorizontal className="icon" aria-hidden />
          <span>{translate('appearance')}</span>
        </h2>
        <p className="help-text">{translate('appearance_description')}</p>

        {/* Language Selection */}
        <div className="form-group">
          <label htmlFor="language-select">
            <Globe className="icon" aria-hidden style={{ marginRight: '8px' }} />
            {translate('language_settings')}
          </label>
          <select
            id="language-select"
            className="form-control"
            value={config.appearance.language}
            onChange={e =>
              updateAppearance({ language: e.target.value as AppConfig['appearance']['language'] })
            }
          >
            {LANGUAGE_CHOICES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Theme Selection */}
        <div className="theme-options">
          {THEME_CHOICES.map(({ value, label, description, Icon }) => {
            const isSelected = config.appearance.theme === value
            return (
              <button
                key={value}
                type="button"
                className={`theme-option ${isSelected ? 'selected' : ''}`}
                onClick={() => updateAppearance({ theme: value })}
                aria-pressed={isSelected}
              >
                <Icon className="icon" aria-hidden />
                <span className="theme-label">{label}</span>
                <span className="theme-description">{description}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'notion' ? 'active' : ''}`}
          onClick={() => setActiveTab('notion')}
        >
          <NotebookPen className="icon" aria-hidden />
          <span>{translate('notion_integration')}</span>
        </button>
        <button
          className={`tab ${activeTab === 'export' ? 'active' : ''}`}
          onClick={() => setActiveTab('export')}
        >
          <SlidersHorizontal className="icon" aria-hidden />
          <span>{translate('export_settings')}</span>
        </button>
      </div>

      {/* Notion configuration */}
      {activeTab === 'notion' && (
        <div className="section">
          <h2>
            <NotebookPen className="icon" aria-hidden />
            <span>{translate('notion_integration_settings')}</span>
            <span className={`status ${connectionStatus}`}>
              {connectionStatus === 'connected' && (
                <>
                  <CheckCircle2 className="icon" aria-hidden />
                  <span>{translate('notion_connected')}</span>
                </>
              )}
              {connectionStatus === 'disconnected' && (
                <>
                  <XCircle className="icon" aria-hidden />
                  <span>{translate('notion_disconnected')}</span>
                </>
              )}
              {connectionStatus === 'unknown' && (
                <>
                  <HelpCircle className="icon" aria-hidden />
                  <span>{translate('notion_unknown')}</span>
                </>
              )}
            </span>
          </h2>

          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="notion-enabled"
                checked={config.notion.enabled}
                onChange={e => updateNotionConfig({ enabled: e.target.checked })}
              />
              <label htmlFor="notion-enabled">{translate('notion_enable')}</label>
            </div>
            <p className="help-text">{translate('notion_enable_description')}</p>
          </div>

          {config.notion.enabled && (
            <>
              <div className="form-group">
                <label htmlFor="notion-api-token">{NOTION_CONFIG_HELP.apiToken.label}</label>
                <p className="description">{NOTION_CONFIG_HELP.apiToken.description}</p>
                <input
                  type="password"
                  id="notion-api-token"
                  className="form-control"
                  placeholder={NOTION_CONFIG_HELP.apiToken.placeholder}
                  value={config.notion.apiToken}
                  onChange={e => updateNotionConfig({ apiToken: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label htmlFor="notion-database-id">{NOTION_CONFIG_HELP.databaseId.label}</label>
                <p className="description">{NOTION_CONFIG_HELP.databaseId.description}</p>
                <input
                  type="text"
                  id="notion-database-id"
                  className="form-control"
                  placeholder={NOTION_CONFIG_HELP.databaseId.placeholder}
                  value={config.notion.databaseId}
                  onChange={e => updateNotionConfig({ databaseId: e.target.value })}
                />
              </div>

              <div className="form-group">
                <div className="button-group">
                  <button
                    className="button"
                    onClick={testConnection}
                    disabled={testing || !config.notion.apiToken || !config.notion.databaseId}
                  >
                    {testing ? (
                      <>
                        <Loader2 className="icon" aria-hidden />
                        <span>{translate('notion_testing')}</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="icon" aria-hidden />
                        <span>{translate('notion_test_connection')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="card">
            <div className="card-header">{translate('notion_how_to_configure')}</div>
            <div className="card-body">
              <ol>
                <li>{translate('notion_setup_step1')}</li>
                <li>{translate('notion_setup_step2')}</li>
                <li>{translate('notion_setup_step3')}</li>
                <li>{translate('notion_setup_step4')}</li>
                <li>{translate('notion_setup_step5')}</li>
                <li>{translate('notion_setup_step6')}</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Export configuration */}
      {activeTab === 'export' && (
        <div className="section">
          <h2>
            <FileDown className="icon" aria-hidden />
            <span>{translate('export_settings')}</span>
          </h2>

          <div className="form-group">
            <label htmlFor="default-format">{EXPORT_CONFIG_HELP.defaultFormat.label}</label>
            <p className="description">{EXPORT_CONFIG_HELP.defaultFormat.description}</p>
            <select
              id="default-format"
              className="form-control"
              value={config.export.defaultFormat}
              onChange={e => updateExportConfig({ defaultFormat: e.target.value as any })}
            >
              {EXPORT_FORMATS.map(format => {
                const shouldLockDefaultFormat =
                  config.export.defaultTarget === 'obsidian' && config.obsidian.strictMarkdown
                const disabled = shouldLockDefaultFormat && format.type !== 'markdown'
                return (
                  <option key={format.type} value={format.type} disabled={disabled}>
                    {format.label} (.{format.extension})
                  </option>
                )
              })}
            </select>
            {config.export.defaultTarget === 'obsidian' && config.obsidian.strictMarkdown && (
              <p className="description">{translate('obsidian_format_locked')}</p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="default-target">{EXPORT_CONFIG_HELP.defaultTarget.label}</label>
            <p className="description">{EXPORT_CONFIG_HELP.defaultTarget.description}</p>
            <select
              id="default-target"
              className="form-control"
              value={config.export.defaultTarget}
              onChange={e => {
                const nextTarget = e.target.value as AppConfig['export']['defaultTarget']
                updateExportConfig({
                  defaultTarget: nextTarget,
                  ...(nextTarget === 'obsidian' ? { defaultFormat: 'markdown' } : {}),
                })
              }}
            >
              {EXPORT_TARGETS.map(target => (
                <option key={target.type} value={target.type}>
                  {target.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="default-scope">{EXPORT_CONFIG_HELP.defaultScope.label}</label>
            <p className="description">{EXPORT_CONFIG_HELP.defaultScope.description}</p>
            <select
              id="default-scope"
              className="form-control"
              value={config.export.defaultScope ?? 'all'}
              onChange={e =>
                updateExportConfig({
                  defaultScope: e.target.value as AppConfig['export']['defaultScope'],
                })
              }
            >
              <option value="all">{translate('scope_all')}</option>
              <option value="selected">{translate('scope_selected')}</option>
            </select>
          </div>

          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="include-metadata"
                checked={config.export.includeMetadata}
                onChange={e => updateExportConfig({ includeMetadata: e.target.checked })}
              />
              <label htmlFor="include-metadata">{EXPORT_CONFIG_HELP.includeMetadata.label}</label>
            </div>
            <p className="help-text">{EXPORT_CONFIG_HELP.includeMetadata.description}</p>
          </div>

          <div className="form-group">
            <label htmlFor="filename-template">{EXPORT_CONFIG_HELP.fileNameTemplate.label}</label>
            <p className="description">{EXPORT_CONFIG_HELP.fileNameTemplate.description}</p>
            <input
              type="text"
              id="filename-template"
              className="form-control"
              placeholder={EXPORT_CONFIG_HELP.fileNameTemplate.placeholder}
              value={config.export.fileNameTemplate}
              onChange={e => updateExportConfig({ fileNameTemplate: e.target.value })}
            />
          </div>

          <div className="card">
            <div className="card-header">
              <Vault className="icon" aria-hidden />
              <span>{translate('obsidian_settings')}</span>
            </div>
            <div className="card-body">
              <p className="description">{translate('obsidian_settings_description')}</p>

              <div className="form-group">
                <div className="checkbox-group">
                  <input
                    type="checkbox"
                    id="obsidian-enabled"
                    checked={config.obsidian.enabled}
                    onChange={e => updateObsidianConfig({ enabled: e.target.checked })}
                  />
                  <label htmlFor="obsidian-enabled">{translate('obsidian_enable')}</label>
                </div>
                <p className="help-text">{translate('obsidian_enable_description')}</p>
              </div>

              {config.obsidian.enabled && (
                <>
                  <div className="form-group">
                    <label htmlFor="obsidian-vault-name">
                      {translate('obsidian_vault_name_label')}
                    </label>
                    <p className="description">{translate('obsidian_vault_name_description')}</p>
                    <input
                      type="text"
                      id="obsidian-vault-name"
                      className="form-control"
                      value={config.obsidian.vaultName}
                      onChange={e => updateObsidianConfig({ vaultName: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="obsidian-folder-path">
                      {translate('obsidian_vault_folder_label')}
                    </label>
                    <p className="description">{translate('obsidian_vault_folder_description')}</p>
                    <input
                      type="text"
                      id="obsidian-folder-path"
                      className="form-control"
                      value={config.obsidian.folderPath}
                      onChange={e => updateObsidianConfig({ folderPath: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="obsidian-open-mode">
                      {translate('obsidian_open_mode_label')}
                    </label>
                    <p className="description">{translate('obsidian_open_mode_description')}</p>
                    <select
                      id="obsidian-open-mode"
                      className="form-control"
                      value={config.obsidian.openMode}
                      onChange={e =>
                        updateObsidianConfig({
                          openMode: e.target.value as AppConfig['obsidian']['openMode'],
                        })
                      }
                    >
                      <option value="note">{translate('obsidian_open_mode_note')}</option>
                      <option value="vault">{translate('obsidian_open_mode_app')}</option>
                      <option value="none">{translate('obsidian_open_mode_none')}</option>
                    </select>
                  </div>

                  <div className="form-group checkbox-group">
                    <input
                      type="checkbox"
                      id="obsidian-strict-markdown"
                      checked={config.obsidian.strictMarkdown}
                      onChange={e => updateObsidianConfig({ strictMarkdown: e.target.checked })}
                    />
                    <label htmlFor="obsidian-strict-markdown">
                      {translate('obsidian_enforce_markdown_label')}
                    </label>
                  </div>
                  <p className="description">
                    {translate('obsidian_enforce_markdown_description')}
                  </p>

                  <div className="hint">
                    <p>{obsidianPathPreview}</p>
                    <p>{translate('obsidian_target_hint')}</p>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">{translate('filename_variables_title')}</div>
            <div className="card-body">
              <ul>
                <li>
                  <code>{'{{title}}'}</code> - {translate('filename_var_title')}
                </li>
                <li>
                  <code>{'{{date}}'}</code> - {translate('filename_var_date')}
                </li>
                <li>
                  <code>{'{{time}}'}</code> - {translate('filename_var_time')}
                </li>
                <li>
                  <code>{'{{timestamp}}'}</code> - {translate('filename_var_timestamp')}
                </li>
              </ul>
            </div>
          </div>

          <div className="card">
            <div className="card-header">{translate('config_import_export_title')}</div>
            <div className="card-body">
              <ul>
                <li>{translate('config_export_info1')}</li>
                <li>{translate('config_export_info2')}</li>
                <li>{translate('config_export_info3')}</li>
                <li>{translate('config_export_info4')}</li>
                <li>{translate('config_export_info5')}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Save buttons */}
      <div className="section">
        <div className="button-group">
          <button className="button success" onClick={saveConfig} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="icon spin" aria-hidden />
                <span>{translate('saving')}</span>
              </>
            ) : (
              <>
                <Save className="icon" aria-hidden />
                <span>{translate('save_settings')}</span>
              </>
            )}
          </button>
          <button className="button secondary" onClick={loadConfig} disabled={saving}>
            <RefreshCw className="icon" aria-hidden />
            <span>{translate('reload')}</span>
          </button>
          <button className="button danger" onClick={resetConfig} disabled={saving}>
            <Undo2 className="icon" aria-hidden />
            <span>{translate('reset_settings')}</span>
          </button>
        </div>

        <div className="button-group" style={{ marginTop: '12px' }}>
          <button className="button" onClick={handleExportConfig} disabled={saving}>
            <FileOutput className="icon" aria-hidden />
            <span>{translate('export_config')}</span>
          </button>
          <button className="button" onClick={triggerImportDialog} disabled={saving}>
            <FileInput className="icon" aria-hidden />
            <span>{translate('import_config')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={handleImportConfig}
          />
        </div>
      </div>

      <div className="version-info">
        <p>{translate('version_info', [APP_VERSION])}</p>
      </div>
    </div>
  )
}
