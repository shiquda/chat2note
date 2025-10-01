import { useState, useEffect, useRef } from 'react'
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
  RefreshCw,
  Save,
  Settings,
  SlidersHorizontal,
  Moon,
  Sun,
  Undo2,
  XCircle,
} from 'lucide-react'
import { AppConfig } from '../../src/types/config'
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

const ENCRYPTED_PLACEHOLDER = '***encrypted***'

const THEME_CHOICES: Array<{
  value: AppConfig['appearance']['theme']
  label: string
  description: string
  Icon: typeof Monitor
}> = [
  {
    value: 'system',
    label: 'System',
    description: 'Match operating system preference',
    Icon: Monitor,
  },
  {
    value: 'light',
    label: 'Light',
    description: 'Bright surfaces with dark text',
    Icon: Sun,
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Dim surfaces with light text',
    Icon: Moon,
  },
]

export default function Options() {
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
      notificationBoard.error('Failed to load settings')
    } finally {
      setLoading(false)
    }
  }

  const saveConfig = async () => {
    const savingNotice = notificationBoard.progress('Saving settings...')
    try {
      setSaving(true)

      const validation = await configStorage.validateConfig(config)
      if (!validation.isValid) {
        const message = 'Configuration validation failed: ' + validation.errors.join(', ')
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
      savingNotice.success('Settings saved successfully')

      if (config.notion.enabled) {
        await checkConnection()
      } else {
        setConnectionStatus('disconnected')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      savingNotice.error('Failed to save settings: ' + message, { dismissible: true })
    } finally {
      setSaving(false)
    }
  }

  const testConnection = async () => {
    if (!config.notion.enabled || !config.notion.apiToken || !config.notion.databaseId) {
      notificationBoard.error('Please complete the Notion configuration first')
      return
    }

    const testingNotice = notificationBoard.progress('Testing Notion connection...')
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
        testingNotice.success('Notion connection test succeeded')
      } else {
        setConnectionStatus('disconnected')
        testingNotice.error('Notion connection test failed', { dismissible: true })
      }
    } catch (error) {
      setConnectionStatus('disconnected')
      const message = error instanceof Error ? error.message : 'Unknown error'
      testingNotice.error('Connection test failed: ' + message, { dismissible: true })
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
    const confirmed = confirm('Are you sure you want to reset all settings? This cannot be undone.')
    if (!confirmed) {
      return
    }

    const resetNotice = notificationBoard.progress('Resetting settings...')
    try {
      await configStorage.resetConfig()
      await CryptoUtils.clearApiToken()
      setConfig(DEFAULT_CONFIG)
      setHasRealToken(false)
      setConnectionStatus('disconnected')
      resetNotice.success('Settings have been reset')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      resetNotice.error('Failed to reset settings: ' + message, { dismissible: true })
    }
  }

  const handleExportConfig = async () => {
    // 询问用户是否包含敏感信息
    const includeSensitive = confirm(
      'Do you want to include sensitive information (like Notion API tokens) in the export?\n\n' +
        'WARNING: Including sensitive information means the exported file will contain your API tokens.\n' +
        '   Only select this if you trust where the file will be stored and who will access it.\n\n' +
        'Click OK to include sensitive info, or Cancel to export without sensitive info.'
    )

    const exportingNotice = notificationBoard.progress('Preparing configuration export...')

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
        ? 'with sensitive information'
        : 'without sensitive information'
      exportingNotice.success(`Configuration exported ${sensitiveInfo} as ${fileName}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      exportingNotice.error('Failed to export configuration: ' + message, { dismissible: true })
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

    const confirmed = confirm(
      'Importing a configuration file will overwrite your current settings. Continue?\n\n' +
        'Note: If the file contains sensitive information (API tokens), they will be securely encrypted.\n' +
        'If the file does not contain sensitive information, any existing tokens will be cleared.'
    )
    if (!confirmed) {
      return
    }

    const importingNotice = notificationBoard.progress('Importing configuration...')

    try {
      const content = await file.text()
      const importedConfig = await configStorage.importConfig(content)
      setConfig(importedConfig)

      if (importedConfig.notion.enabled) {
        setConnectionStatus('unknown')
      } else {
        setConnectionStatus('disconnected')
      }

      importingNotice.success('Configuration imported successfully')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      importingNotice.error('Failed to import configuration: ' + message, { dismissible: true })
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

  const updateAppearance = (updates: Partial<AppConfig['appearance']>) => {
    setConfig(prev => ({
      ...prev,
      appearance: { ...prev.appearance, ...updates },
    }))
  }

  if (loading) {
    return (
      <div className="container">
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <div
            className="loading"
            style={{ width: '32px', height: '32px', margin: '0 auto' }}
          ></div>
          <p>Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <header className="header">
        <h1>
          <NotebookPen className="icon" aria-hidden />
          <span>Chat2Note Settings</span>
        </h1>
        <p>
          <Settings className="icon" aria-hidden />
          <span>Configure how ChatGPT conversations are exported</span>
        </p>
      </header>

      <section className="section theme-section">
        <h2>
          <SlidersHorizontal className="icon" aria-hidden />
          <span>Appearance</span>
        </h2>
        <p className="help-text">Choose how Chat2Note should look across all extension pages.</p>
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
          <span>Notion Integration</span>
        </button>
        <button
          className={`tab ${activeTab === 'export' ? 'active' : ''}`}
          onClick={() => setActiveTab('export')}
        >
          <SlidersHorizontal className="icon" aria-hidden />
          <span>Export Settings</span>
        </button>
      </div>

      {/* Notion configuration */}
      {activeTab === 'notion' && (
        <div className="section">
          <h2>
            <NotebookPen className="icon" aria-hidden />
            <span>Notion Integration Settings</span>
            <span className={`status ${connectionStatus}`}>
              {connectionStatus === 'connected' && (
                <>
                  <CheckCircle2 className="icon" aria-hidden />
                  <span>Connected</span>
                </>
              )}
              {connectionStatus === 'disconnected' && (
                <>
                  <XCircle className="icon" aria-hidden />
                  <span>Disconnected</span>
                </>
              )}
              {connectionStatus === 'unknown' && (
                <>
                  <HelpCircle className="icon" aria-hidden />
                  <span>Unknown</span>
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
              <label htmlFor="notion-enabled">Enable Notion integration</label>
            </div>
            <p className="help-text">
              Enable to export conversations directly to a Notion database.
            </p>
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
                        <Loader2 className="icon spin" aria-hidden />
                        <span>Testing...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="icon" aria-hidden />
                        <span>Test connection</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="card">
            <div className="card-header">How to configure the Notion integration</div>
            <div className="card-body">
              <ol>
                <li>
                  Visit{' '}
                  <a
                    href="https://www.notion.so/my-integrations"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Notion Integrations
                  </a>
                </li>
                <li>
                  Create a new integration and copy the &quot;Internal Integration Token&quot;
                </li>
                <li>Create a new database in Notion or use an existing one</li>
                <li>Share the database with your integration</li>
                <li>Copy the database ID (the 32 characters in the database URL)</li>
                <li>Fill in the information above and test the connection</li>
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
            <span>Export Settings</span>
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
              {EXPORT_FORMATS.map(format => (
                <option key={format.type} value={format.type}>
                  {format.label} (.{format.extension})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="default-target">{EXPORT_CONFIG_HELP.defaultTarget.label}</label>
            <p className="description">{EXPORT_CONFIG_HELP.defaultTarget.description}</p>
            <select
              id="default-target"
              className="form-control"
              value={config.export.defaultTarget}
              onChange={e => updateExportConfig({ defaultTarget: e.target.value as any })}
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
              <option value="all">Entire conversation</option>
              <option value="selected">Only selected messages</option>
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
            <div className="card-header">File name template variables</div>
            <div className="card-body">
              <ul>
                <li>
                  <code>{'{{title}}'}</code> - Conversation title
                </li>
                <li>
                  <code>{'{{date}}'}</code> - Date (YYYY-MM-DD)
                </li>
                <li>
                  <code>{'{{time}}'}</code> - Time (HH-MM-SS)
                </li>
                <li>
                  <code>{'{{timestamp}}'}</code> - Timestamp
                </li>
              </ul>
            </div>
          </div>

          <div className="card">
            <div className="card-header">Configuration import & export</div>
            <div className="card-body">
              <ul>
                <li>
                  Exported files include schema version, app version, and the export timestamp.
                </li>
                <li>Importing a file will replace all current settings after confirmation.</li>
                <li>
                  When exporting, you can choose whether to include sensitive information (API
                  tokens).
                </li>
                <li>
                  For security, sensitive information in imported files is automatically encrypted.
                </li>
                <li>
                  Files containing sensitive information will have &quot;-sensitive&quot; in the
                  filename.
                </li>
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
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="icon" aria-hidden />
                <span>Save settings</span>
              </>
            )}
          </button>
          <button className="button secondary" onClick={loadConfig} disabled={saving}>
            <RefreshCw className="icon" aria-hidden />
            <span>Reload</span>
          </button>
          <button className="button danger" onClick={resetConfig} disabled={saving}>
            <Undo2 className="icon" aria-hidden />
            <span>Reset settings</span>
          </button>
        </div>

        <div className="button-group" style={{ marginTop: '12px' }}>
          <button className="button" onClick={handleExportConfig} disabled={saving}>
            <FileOutput className="icon" aria-hidden />
            <span>Export config</span>
          </button>
          <button className="button" onClick={triggerImportDialog} disabled={saving}>
            <FileInput className="icon" aria-hidden />
            <span>Import config</span>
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
        <p>Chat2Note v{APP_VERSION}</p>
      </div>
    </div>
  )
}
