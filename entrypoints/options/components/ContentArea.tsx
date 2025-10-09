import {
  IconCircleCheck,
  IconFileDownload,
  IconSettings,
  IconLoader2,
  IconUpload,
  IconArrowBackUp,
  IconInfoCircle,
  IconShieldCheck,
  IconExternalLink,
  IconSparkles,
  IconInfinity,
  IconLicense,
  IconPalette,
  IconDeviceDesktop,
  IconSunHigh,
  IconMoonStars,
  IconWorld,
  IconBook,
  IconMail,
  IconEye,
  IconEyeOff,
} from '@tabler/icons-react'
import { useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from '../../../src/i18n/react'
import { SELECTABLE_LANGUAGES, getLanguageNativeName } from '../../../src/i18n/supported-languages'
import { NOTEBOOK_SOFTWARES, EXPORT_TARGETS } from '../../../src/config/ui-constants'
import { DEFAULT_CONFIG } from '../../../src/config/defaults'
import { MEMBERSHIP_API_CONFIG } from '../../../src/config/membership-api'
import type { AppConfig, NotionPropertyMappings } from '../../../src/types/config'
import { APP_VERSION } from '../../../src/utils/version'
import {
  FeatureLimitBadge,
  ProBadge,
  ProIcon,
} from '../../../src/components/ui/membership-status-card'

interface OpenSourceLibrary {
  name: string
  version: string
  license: string
  link: string
}

const openSourceLibraries: OpenSourceLibrary[] = [
  {
    name: 'React',
    version: '19.1.1',
    license: 'MIT License',
    link: 'https://github.com/facebook/react',
  },
  {
    name: 'React DOM',
    version: '19.1.1',
    license: 'MIT License',
    link: 'https://github.com/facebook/react/tree/main/packages/react-dom',
  },
  {
    name: '@tabler/icons-react',
    version: '3.35.0',
    license: 'MIT License',
    link: 'https://github.com/tabler/tabler-icons',
  },
  {
    name: 'WXT',
    version: '0.20.6',
    license: 'MIT License',
    link: 'https://github.com/wxt-dev/wxt',
  },
  {
    name: 'TypeScript',
    version: '5.9.2',
    license: 'Apache License 2.0',
    link: 'https://github.com/microsoft/TypeScript',
  },
  {
    name: 'crypto-js',
    version: '4.2.0',
    license: 'MIT License',
    link: 'https://github.com/brix/crypto-js',
  },
]

interface ContentAreaProps {
  activeSection: string
  config: AppConfig
  onConfigUpdate: (updates: Partial<AppConfig>) => void
  connectionStatus: {
    notion: 'unknown' | 'connected' | 'disconnected'
    obsidian: 'unknown' | 'connected' | 'disconnected'
    siyuan: 'unknown' | 'connected' | 'disconnected'
    joplin: 'unknown' | 'connected' | 'disconnected'
    membership: 'unknown' | 'connected' | 'disconnected'
  }
  onSaveConfig?: () => void
  onResetConfig: () => void
  onTestConnection: (software: string) => void
  onExportConfig: () => void
  onImportClick: () => void
  testing: boolean
  saving: boolean
  membershipInfo?: {
    isMember: boolean
    status: 'active' | 'expired' | 'none'
    expiryDate?: string
    remainingDays?: number
  } | null
}

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'>

function PasswordInput({ id, ...props }: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div className="password-input" data-password-input-id={id}>
      <input {...props} id={id} type={isVisible ? 'text' : 'password'} className="form-control" />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setIsVisible(prev => !prev)}
        aria-label={isVisible ? 'Hide password' : 'Show password'}
      >
        {isVisible ? <IconEyeOff size={18} /> : <IconEye size={18} />}
      </button>
    </div>
  )
}

export default function ContentArea({
  activeSection,
  config,
  onConfigUpdate,
  connectionStatus,
  onSaveConfig: _onSaveConfig,
  onResetConfig,
  onTestConnection,
  onExportConfig,
  onImportClick,
  testing,
  saving,
  membershipInfo,
}: ContentAreaProps) {
  const t = useTranslation()

  // Helper function to safely update property mappings
  const updateNotionPropertyMapping = (
    key: keyof NotionPropertyMappings,
    updates: Partial<import('../../../src/types/config').NotionPropertyConfig>
  ) => {
    const currentMappings =
      config.notion.propertyMappings || DEFAULT_CONFIG.notion.propertyMappings!
    const currentProperty = currentMappings[key]

    onConfigUpdate({
      notion: {
        ...config.notion,
        propertyMappings: {
          url: currentMappings.url,
          exportedAt: currentMappings.exportedAt,
          platform: currentMappings.platform,
          messageCount: currentMappings.messageCount,
          [key]: {
            ...currentProperty,
            ...updates,
          },
        },
      },
    })
  }

  const renderNotionConfig = () => {
    const software = NOTEBOOK_SOFTWARES.find(s => s.id === 'notion')
    if (!software) return null

    return (
      <div className="content-panel">
        <div className="panel-header">
          <software.icon className="panel-icon" />
          <h2 className="panel-title">{t('notion_integration_settings')}</h2>
          <div className={`status ${connectionStatus.notion || 'unknown'}`}>
            {connectionStatus.notion === 'connected' && (
              <>
                <IconCircleCheck className="status-icon" />
                <span>{t('notion_connected')}</span>
              </>
            )}
            {connectionStatus.notion === 'disconnected' && <span>{t('notion_disconnected')}</span>}
            {connectionStatus.notion === 'unknown' && <span>{t('notion_unknown')}</span>}
          </div>
        </div>

        <div className="panel-content">
          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="notion-enabled"
                checked={config.notion.enabled}
                onChange={e =>
                  onConfigUpdate({
                    notion: { ...config.notion, enabled: e.target.checked },
                  })
                }
              />
              <label htmlFor="notion-enabled">{t('notion_enable')}</label>
            </div>
            <p className="help-text">{t('notion_enable_description')}</p>
          </div>

          {config.notion.enabled && (
            <>
              <div className="form-group">
                <label htmlFor="notion-api-token">{t('notion_api_token')}</label>
                <p className="description">{t('notion_api_token_description')}</p>
                <PasswordInput
                  id="notion-api-token"
                  placeholder={t('notion_api_token_placeholder')}
                  value={config.notion.apiToken}
                  onChange={e =>
                    onConfigUpdate({
                      notion: { ...config.notion, apiToken: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="notion-database-id">{t('notion_database_id')}</label>
                <p className="description">{t('notion_database_id_description')}</p>
                <input
                  type="text"
                  id="notion-database-id"
                  className="form-control"
                  placeholder={t('notion_database_id_placeholder')}
                  value={config.notion.databaseId}
                  onChange={e =>
                    onConfigUpdate({
                      notion: { ...config.notion, databaseId: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <button
                  className="button"
                  onClick={() => onTestConnection('notion')}
                  disabled={testing || !config.notion.apiToken || !config.notion.databaseId}
                >
                  {testing ? (
                    <>
                      <IconLoader2 className="icon spin" />
                      <span>{t('notion_testing')}</span>
                    </>
                  ) : (
                    <>
                      <IconCircleCheck className="icon" />
                      <span>{t('notion_test_connection')}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Include Properties Option */}
              <div className="form-group">
                <div className="checkbox-group">
                  <input
                    type="checkbox"
                    id="notion-include-properties"
                    checked={config.notion.includeProperties ?? true}
                    onChange={e =>
                      onConfigUpdate({
                        notion: { ...config.notion, includeProperties: e.target.checked },
                      })
                    }
                    disabled={!(membershipInfo?.isMember ?? false)}
                    title={
                      !(membershipInfo?.isMember ?? false) ? t('pro_feature_tooltip') : undefined
                    }
                  />
                  <label
                    htmlFor="notion-include-properties"
                    className={!(membershipInfo?.isMember ?? false) ? 'disabled-label' : ''}
                  >
                    {(membershipInfo?.isMember ?? false) ? (
                      <ProIcon size="xs" />
                    ) : (
                      <FeatureLimitBadge feature="metadata_export" isPro={false} />
                    )}
                    {t('notion_include_properties')}
                  </label>
                </div>
                <p className="help-text">{t('notion_include_properties_description')}</p>
              </div>

              {/* Property Mapping Settings */}
              {config.notion.includeProperties && (membershipInfo?.isMember ?? false) && (
                <div
                  className="property-mapping-section"
                  style={{
                    marginTop: '2rem',
                    padding: '1rem',
                    border: '1px solid var(--border-color, #ddd)',
                    borderRadius: '8px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      marginBottom: '0.5rem',
                    }}
                  >
                    <ProIcon size="xs" />
                    <h3 style={{ fontSize: '1rem', margin: 0 }}>{t('notion_property_mapping')}</h3>
                  </div>
                  <p className="help-text" style={{ marginBottom: '1rem' }}>
                    {t('notion_advanced_settings_description')}
                  </p>

                  {/* URL Property */}
                  <div className="property-mapping-item" style={{ marginBottom: '1.5rem' }}>
                    <div className="checkbox-group">
                      <input
                        type="checkbox"
                        id="notion-property-url-enabled"
                        checked={config.notion.propertyMappings?.url.enabled ?? true}
                        onChange={e =>
                          updateNotionPropertyMapping('url', { enabled: e.target.checked })
                        }
                      />
                      <label htmlFor="notion-property-url-enabled">
                        <strong>{t('notion_property_url')}</strong> ({t('notion_type_url')})
                      </label>
                    </div>
                    <p className="description" style={{ marginLeft: '1.5rem', fontSize: '0.9rem' }}>
                      {t('notion_property_url_description')}
                    </p>
                    {config.notion.propertyMappings?.url.enabled && (
                      <div style={{ marginLeft: '1.5rem', marginTop: '0.5rem' }}>
                        <label htmlFor="notion-property-url-name" style={{ fontSize: '0.9rem' }}>
                          {t('notion_property_column_name')}:
                        </label>
                        <input
                          type="text"
                          id="notion-property-url-name"
                          className="form-control"
                          value={config.notion.propertyMappings?.url.propertyName || 'Source URL'}
                          onChange={e =>
                            updateNotionPropertyMapping('url', { propertyName: e.target.value })
                          }
                          style={{ marginTop: '0.25rem' }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Exported At Property */}
                  <div className="property-mapping-item" style={{ marginBottom: '1.5rem' }}>
                    <div className="checkbox-group">
                      <input
                        type="checkbox"
                        id="notion-property-exportedAt-enabled"
                        checked={config.notion.propertyMappings?.exportedAt.enabled ?? true}
                        onChange={e =>
                          updateNotionPropertyMapping('exportedAt', { enabled: e.target.checked })
                        }
                      />
                      <label htmlFor="notion-property-exportedAt-enabled">
                        <strong>{t('notion_property_exported_at')}</strong> ({t('notion_type_date')}
                        )
                      </label>
                    </div>
                    <p className="description" style={{ marginLeft: '1.5rem', fontSize: '0.9rem' }}>
                      {t('notion_property_exported_at_description')}
                    </p>
                    {config.notion.propertyMappings?.exportedAt.enabled && (
                      <div style={{ marginLeft: '1.5rem', marginTop: '0.5rem' }}>
                        <label
                          htmlFor="notion-property-exportedAt-name"
                          style={{ fontSize: '0.9rem' }}
                        >
                          {t('notion_property_column_name')}:
                        </label>
                        <input
                          type="text"
                          id="notion-property-exportedAt-name"
                          className="form-control"
                          value={
                            config.notion.propertyMappings?.exportedAt.propertyName || 'Exported At'
                          }
                          onChange={e =>
                            updateNotionPropertyMapping('exportedAt', {
                              propertyName: e.target.value,
                            })
                          }
                          style={{ marginTop: '0.25rem' }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Platform Property */}
                  <div className="property-mapping-item" style={{ marginBottom: '1.5rem' }}>
                    <div className="checkbox-group">
                      <input
                        type="checkbox"
                        id="notion-property-platform-enabled"
                        checked={config.notion.propertyMappings?.platform.enabled ?? true}
                        onChange={e =>
                          updateNotionPropertyMapping('platform', { enabled: e.target.checked })
                        }
                      />
                      <label htmlFor="notion-property-platform-enabled">
                        <strong>{t('notion_property_platform')}</strong> ({t('notion_type_select')}{' '}
                        / Rich Text)
                      </label>
                    </div>
                    <p className="description" style={{ marginLeft: '1.5rem', fontSize: '0.9rem' }}>
                      {t('notion_property_platform_description')}
                    </p>
                    {config.notion.propertyMappings?.platform.enabled && (
                      <div style={{ marginLeft: '1.5rem', marginTop: '0.5rem' }}>
                        <label
                          htmlFor="notion-property-platform-name"
                          style={{ fontSize: '0.9rem' }}
                        >
                          {t('notion_property_column_name')}:
                        </label>
                        <input
                          type="text"
                          id="notion-property-platform-name"
                          className="form-control"
                          value={
                            config.notion.propertyMappings?.platform.propertyName || 'Platform'
                          }
                          onChange={e =>
                            updateNotionPropertyMapping('platform', {
                              propertyName: e.target.value,
                            })
                          }
                          style={{ marginTop: '0.25rem' }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Message Count Property */}
                  <div className="property-mapping-item" style={{ marginBottom: '1.5rem' }}>
                    <div className="checkbox-group">
                      <input
                        type="checkbox"
                        id="notion-property-messageCount-enabled"
                        checked={config.notion.propertyMappings?.messageCount.enabled ?? true}
                        onChange={e =>
                          updateNotionPropertyMapping('messageCount', { enabled: e.target.checked })
                        }
                      />
                      <label htmlFor="notion-property-messageCount-enabled">
                        <strong>{t('notion_property_message_count')}</strong> (
                        {t('notion_type_number')})
                      </label>
                    </div>
                    <p className="description" style={{ marginLeft: '1.5rem', fontSize: '0.9rem' }}>
                      {t('notion_property_message_count_description')}
                    </p>
                    {config.notion.propertyMappings?.messageCount.enabled && (
                      <div style={{ marginLeft: '1.5rem', marginTop: '0.5rem' }}>
                        <label
                          htmlFor="notion-property-messageCount-name"
                          style={{ fontSize: '0.9rem' }}
                        >
                          {t('notion_property_column_name')}:
                        </label>
                        <input
                          type="text"
                          id="notion-property-messageCount-name"
                          className="form-control"
                          value={
                            config.notion.propertyMappings?.messageCount.propertyName ||
                            'Message Count'
                          }
                          onChange={e =>
                            updateNotionPropertyMapping('messageCount', {
                              propertyName: e.target.value,
                            })
                          }
                          style={{ marginTop: '0.25rem' }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Property Mapping Pro Feature Lock for Non-Members */}
              {config.notion.includeProperties && !(membershipInfo?.isMember ?? false) && (
                <div
                  className="property-mapping-section"
                  style={{
                    marginTop: '2rem',
                    padding: '1rem',
                    border: '1px solid var(--border-color, #ddd)',
                    borderRadius: '8px',
                    backgroundColor: 'var(--background-color, #f9f9f9)',
                    opacity: 0.7,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      marginBottom: '0.5rem',
                    }}
                  >
                    <FeatureLimitBadge feature="metadata_export" isPro={false} />
                    <h3 style={{ fontSize: '1rem', margin: 0 }}>{t('notion_property_mapping')}</h3>
                  </div>
                  <p className="help-text" style={{ marginBottom: '1rem' }}>
                    {t('notion_advanced_settings_description')}
                  </p>
                  <div
                    style={{
                      padding: '1rem',
                      backgroundColor: 'var(--info-background, #e3f2fd)',
                      borderRadius: '6px',
                      border: '1px solid var(--info-border, #2196f3)',
                      textAlign: 'center',
                    }}
                  >
                    <p
                      style={{ margin: 0, color: 'var(--info-text, #1976d2)', fontSize: '0.9rem' }}
                    >
                      {t('pro_feature_tooltip')}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    )
  }

  const renderObsidianConfig = () => {
    const software = NOTEBOOK_SOFTWARES.find(s => s.id === 'obsidian')
    if (!software) return null

    const obsidianPathPreview = config.obsidian.vaultName?.trim()
      ? `${config.obsidian.folderPath?.trim() || 'root'}/${t('obsidian_sample_note_title')}.md`
      : t('obsidian_vault_placeholder')

    return (
      <div className="content-panel">
        <div className="panel-header">
          <software.icon className="panel-icon" />
          <h2 className="panel-title">{t('obsidian_settings')}</h2>
        </div>

        <div className="panel-content">
          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="obsidian-enabled"
                checked={config.obsidian.enabled}
                onChange={e =>
                  onConfigUpdate({
                    obsidian: { ...config.obsidian, enabled: e.target.checked },
                  })
                }
              />
              <label htmlFor="obsidian-enabled">{t('obsidian_enable')}</label>
            </div>
            <p className="help-text">{t('obsidian_enable_description')}</p>
          </div>

          {config.obsidian.enabled && (
            <>
              <div className="form-group">
                <label htmlFor="obsidian-vault-name">{t('obsidian_vault_name_label')}</label>
                <p className="description">{t('obsidian_vault_name_description')}</p>
                <input
                  type="text"
                  id="obsidian-vault-name"
                  className="form-control"
                  value={config.obsidian.vaultName}
                  onChange={e =>
                    onConfigUpdate({
                      obsidian: { ...config.obsidian, vaultName: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="obsidian-folder-path">{t('obsidian_vault_folder_label')}</label>
                <p className="description">{t('obsidian_vault_folder_description')}</p>
                <input
                  type="text"
                  id="obsidian-folder-path"
                  className="form-control"
                  value={config.obsidian.folderPath}
                  onChange={e =>
                    onConfigUpdate({
                      obsidian: { ...config.obsidian, folderPath: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="obsidian-open-mode">{t('obsidian_open_mode_label')}</label>
                <p className="description">{t('obsidian_open_mode_description')}</p>
                <select
                  id="obsidian-open-mode"
                  className="form-control"
                  value={config.obsidian.openMode}
                  onChange={e =>
                    onConfigUpdate({
                      obsidian: {
                        ...config.obsidian,
                        openMode: e.target.value as AppConfig['obsidian']['openMode'],
                      },
                    })
                  }
                >
                  <option value="note">{t('obsidian_open_mode_note')}</option>
                  <option value="vault">{t('obsidian_open_mode_app')}</option>
                  <option value="none">{t('obsidian_open_mode_none')}</option>
                </select>
              </div>

              <div className="form-group checkbox-group">
                <input
                  type="checkbox"
                  id="obsidian-strict-markdown"
                  checked={config.obsidian.strictMarkdown}
                  onChange={e =>
                    onConfigUpdate({
                      obsidian: { ...config.obsidian, strictMarkdown: e.target.checked },
                    })
                  }
                />
                <label htmlFor="obsidian-strict-markdown">
                  {t('obsidian_enforce_markdown_label')}
                </label>
              </div>
              <p className="description">{t('obsidian_enforce_markdown_description')}</p>

              <div className="form-group checkbox-group">
                <div className="checkbox-group">
                  <input
                    type="checkbox"
                    id="obsidian-include-yaml-frontmatter"
                    checked={config.obsidian.includeYamlFrontmatter}
                    onChange={e =>
                      onConfigUpdate({
                        obsidian: { ...config.obsidian, includeYamlFrontmatter: e.target.checked },
                      })
                    }
                    disabled={!(membershipInfo?.isMember ?? false)}
                    title={
                      !(membershipInfo?.isMember ?? false) ? t('pro_feature_tooltip') : undefined
                    }
                  />
                  <label
                    htmlFor="obsidian-include-yaml-frontmatter"
                    className={!(membershipInfo?.isMember ?? false) ? 'disabled-label' : ''}
                  >
                    {(membershipInfo?.isMember ?? false) ? (
                      <ProIcon size="xs" />
                    ) : (
                      <FeatureLimitBadge feature="metadata_export" isPro={false} />
                    )}
                    {t('obsidian_include_yaml_frontmatter_label')}
                  </label>
                </div>
                <p className="description">{t('obsidian_include_yaml_frontmatter_description')}</p>
              </div>

              <div className="hint">
                <p>{t('obsidian_target_hint')}</p>
                <p>{obsidianPathPreview}</p>
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  const renderSiyuanConfig = () => {
    const software = NOTEBOOK_SOFTWARES.find(s => s.id === 'siyuan')
    if (!software) return null

    const folderPath = config.siyuan.folderPath?.trim() ?? ''
    const noteTitle = t('siyuan_sample_note_title')
    const notePathPreview = `/${folderPath ? `${folderPath}/` : ''}${noteTitle}.md`
    const notebookPreview = config.siyuan.notebookId?.trim() || t('siyuan_notebook_placeholder')

    return (
      <div className="content-panel">
        <div className="panel-header">
          <software.icon className="panel-icon" />
          <h2 className="panel-title">{t('siyuan_settings')}</h2>
          <div className={`status ${connectionStatus.siyuan || 'unknown'}`}>
            {connectionStatus.siyuan === 'connected' && (
              <>
                <IconCircleCheck className="status-icon" />
                <span>{t('siyuan_connected')}</span>
              </>
            )}
            {connectionStatus.siyuan === 'disconnected' && <span>{t('siyuan_disconnected')}</span>}
            {connectionStatus.siyuan === 'unknown' && <span>{t('siyuan_connection_unknown')}</span>}
          </div>
        </div>

        <div className="panel-content">
          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="siyuan-enabled"
                checked={config.siyuan.enabled}
                onChange={e =>
                  onConfigUpdate({
                    siyuan: { ...config.siyuan, enabled: e.target.checked },
                  })
                }
              />
              <label htmlFor="siyuan-enabled">{t('siyuan_enable')}</label>
            </div>
            <p className="help-text">{t('siyuan_settings_description')}</p>
          </div>

          {config.siyuan.enabled && (
            <>
              <div className="form-group">
                <label htmlFor="siyuan-api-url">{t('siyuan_api_url')}</label>
                <p className="description">{t('siyuan_api_url_description')}</p>
                <input
                  type="text"
                  id="siyuan-api-url"
                  className="form-control"
                  value={config.siyuan.apiUrl}
                  placeholder="http://127.0.0.1:6806"
                  onChange={e =>
                    onConfigUpdate({
                      siyuan: { ...config.siyuan, apiUrl: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="siyuan-api-token">{t('siyuan_api_token')}</label>
                <p className="description">{t('siyuan_api_token_description')}</p>
                <PasswordInput
                  id="siyuan-api-token"
                  value={config.siyuan.apiToken}
                  onChange={e =>
                    onConfigUpdate({
                      siyuan: { ...config.siyuan, apiToken: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="siyuan-notebook-id">{t('siyuan_notebook_id')}</label>
                <p className="description">{t('siyuan_notebook_id_description')}</p>
                <input
                  type="text"
                  id="siyuan-notebook-id"
                  className="form-control"
                  value={config.siyuan.notebookId}
                  onChange={e =>
                    onConfigUpdate({
                      siyuan: { ...config.siyuan, notebookId: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="siyuan-folder-path">{t('siyuan_folder_path')}</label>
                <p className="description">{t('siyuan_folder_path_description')}</p>
                <input
                  type="text"
                  id="siyuan-folder-path"
                  className="form-control"
                  value={config.siyuan.folderPath}
                  onChange={e =>
                    onConfigUpdate({
                      siyuan: { ...config.siyuan, folderPath: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group checkbox-group">
                <input
                  type="checkbox"
                  id="siyuan-set-block-attributes"
                  checked={config.siyuan.setBlockAttributes}
                  onChange={e =>
                    onConfigUpdate({
                      siyuan: { ...config.siyuan, setBlockAttributes: e.target.checked },
                    })
                  }
                />
                <label htmlFor="siyuan-set-block-attributes">
                  {t('siyuan_set_block_attributes_label')}
                </label>
              </div>
              <p className="description">{t('siyuan_set_block_attributes_description')}</p>

              <div className="form-group">
                <button
                  className="button"
                  onClick={() => onTestConnection('siyuan')}
                  disabled={
                    testing ||
                    !config.siyuan.apiUrl ||
                    !config.siyuan.apiToken ||
                    !config.siyuan.notebookId
                  }
                >
                  {testing ? (
                    <>
                      <IconLoader2 className="icon spin" />
                      <span>{t('siyuan_testing')}</span>
                    </>
                  ) : (
                    <>
                      <IconCircleCheck className="icon" />
                      <span>{t('siyuan_test_connection')}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="hint">
                <p>{t('siyuan_target_hint')}</p>
                <p>{t('siyuan_note_path_hint', [notePathPreview, notebookPreview])}</p>
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  const renderJoplinConfig = () => {
    const software = NOTEBOOK_SOFTWARES.find(s => s.id === 'joplin')
    if (!software) return null

    return (
      <div className="content-panel">
        <div className="panel-header">
          <software.icon className="panel-icon" />
          <h2 className="panel-title">{t('joplin_settings')}</h2>
          <div className={`status ${connectionStatus.joplin || 'unknown'}`}>
            {connectionStatus.joplin === 'connected' && (
              <>
                <IconCircleCheck className="status-icon" />
                <span>{t('joplin_connected')}</span>
              </>
            )}
            {connectionStatus.joplin === 'disconnected' && <span>{t('joplin_disconnected')}</span>}
            {connectionStatus.joplin === 'unknown' && <span>{t('joplin_connection_unknown')}</span>}
          </div>
        </div>

        <div className="panel-content">
          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="joplin-enabled"
                checked={config.joplin?.enabled || false}
                onChange={e =>
                  onConfigUpdate({
                    joplin: { ...config.joplin, enabled: e.target.checked },
                  })
                }
              />
              <label htmlFor="joplin-enabled">{t('joplin_enable')}</label>
            </div>
            <p className="help-text">{t('joplin_settings_description')}</p>
          </div>

          {config.joplin?.enabled && (
            <>
              <div className="form-group">
                <label htmlFor="joplin-api-url">{t('joplin_api_url')}</label>
                <p className="description">{t('joplin_api_url_description')}</p>
                <input
                  type="text"
                  id="joplin-api-url"
                  className="form-control"
                  value={config.joplin?.apiUrl || DEFAULT_CONFIG.joplin.apiUrl}
                  placeholder="http://127.0.0.1:41184"
                  onChange={e =>
                    onConfigUpdate({
                      joplin: { ...config.joplin, apiUrl: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="joplin-api-token">{t('joplin_api_token')}</label>
                <p className="description">{t('joplin_api_token_description')}</p>
                <PasswordInput
                  id="joplin-api-token"
                  value={config.joplin.apiToken || ''}
                  onChange={e =>
                    onConfigUpdate({
                      joplin: { ...config.joplin, apiToken: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="joplin-notebook-id">{t('joplin_notebook_id')}</label>
                <p className="description">{t('joplin_notebook_id_description')}</p>
                <input
                  type="text"
                  id="joplin-notebook-id"
                  className="form-control"
                  value={config.joplin.defaultNotebookId || ''}
                  onChange={e =>
                    onConfigUpdate({
                      joplin: { ...config.joplin, defaultNotebookId: e.target.value },
                    })
                  }
                />
              </div>

              <div className="form-group">
                <button
                  className="button"
                  onClick={() => onTestConnection('joplin')}
                  disabled={testing || !config.joplin.apiUrl || !config.joplin.apiToken}
                >
                  {testing ? (
                    <>
                      <IconLoader2 className="icon spin" />
                      <span>{t('joplin_testing')}</span>
                    </>
                  ) : (
                    <>
                      <IconCircleCheck className="icon" />
                      <span>{t('joplin_test_connection')}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="hint">
                <p>{t('joplin_target_hint')}</p>
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  const renderMembershipConfig = () => {
    const software = NOTEBOOK_SOFTWARES.find(s => s.id === 'membership')
    if (!software) return null

    // 确保 membership 配置存在，如果不存在使用默认值
    const membershipConfig = config.membership || {
      enabled: false,
      apiToken: '',
      username: '',
      password: '',
      autoLogin: false,
    }
    const isActivePro = Boolean(membershipInfo?.isMember && membershipInfo?.status === 'active')

    return (
      <div className="content-panel">
        <div className="panel-header">
          <software.icon className="panel-icon" />
          <h2 className="panel-title">{t('account_section')}</h2>
          <div className={`status ${connectionStatus.membership || 'unknown'}`}>
            {connectionStatus.membership === 'connected' && (
              <>
                <IconCircleCheck className="status-icon" />
                <span>{t('account_status_member')}</span>
              </>
            )}
            {connectionStatus.membership === 'disconnected' && (
              <span>{t('account_status_not_logged_in')}</span>
            )}
            {connectionStatus.membership === 'unknown' && (
              <span>{t('account_status_unknown')}</span>
            )}
          </div>
        </div>

        <div className="panel-content">
          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="membership-enabled"
                checked={membershipConfig.enabled}
                onChange={e =>
                  onConfigUpdate({
                    membership: { ...membershipConfig, enabled: e.target.checked },
                  })
                }
              />
              <label htmlFor="membership-enabled">{t('account_enable')}</label>
            </div>
            <p className="help-text">{t('account_enable_description')}</p>
          </div>

          {membershipConfig.enabled && (
            <>
              <div className="form-group">
                <label htmlFor="membership-apikey">{t('account_api_key')}</label>
                <p className="description">{t('account_api_key_description')}</p>
                <PasswordInput
                  id="membership-apikey"
                  placeholder={t('account_api_key_placeholder')}
                  value={membershipConfig.apiKey}
                  onChange={e =>
                    onConfigUpdate({
                      membership: { ...membershipConfig, apiKey: e.target.value },
                    })
                  }
                />
              </div>
              <p className="help-text">{t('account_api_key_help')}</p>

              <div className="hint" style={{ marginBottom: '1rem' }}>
                <p>{t('account_register_hint')}</p>
                <div className="button-group">
                  <a
                    href={MEMBERSHIP_API_CONFIG.registerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="button"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                  >
                    <IconExternalLink className="icon" />
                    <span>{t('account_register')}</span>
                  </a>
                  <button
                    className="button"
                    onClick={() => onTestConnection('membership')}
                    disabled={testing || !membershipConfig.apiKey}
                  >
                    {testing ? (
                      <>
                        <IconLoader2 className="icon spin" />
                        <span>{t('account_test_connection')}</span>
                      </>
                    ) : (
                      <>
                        <IconCircleCheck className="icon" />
                        <span>{t('account_test_connection')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className={`pro-upgrade-card ${isActivePro ? 'member' : 'non-member'}`}>
                {isActivePro ? (
                  <>
                    <div className="pro-upgrade-card__header">
                      <ProBadge size="md" />
                      <span className="pro-upgrade-card__title">{t('account_member_title')}</span>
                    </div>
                    <p className="pro-upgrade-card__description">
                      {t('account_member_description')}
                    </p>
                    <div className="pro-upgrade-card__meta">
                      <IconShieldCheck className="icon" />
                      <span>
                        {membershipInfo?.remainingDays
                          ? t('account_member_days_remaining', [
                              String(membershipInfo.remainingDays),
                            ])
                          : t('account_member_active_hint')}
                        {membershipInfo?.expiryDate &&
                          ` · ${t('account_member_expiry', [
                            new Date(membershipInfo.expiryDate).toLocaleDateString(),
                          ])}`}
                      </span>
                    </div>
                    <a
                      href={MEMBERSHIP_API_CONFIG.registerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button pro-primary"
                    >
                      {t('account_manage_membership')}
                      <IconExternalLink className="icon" />
                    </a>
                  </>
                ) : (
                  <>
                    <div className="pro-upgrade-card__header">
                      <ProBadge size="md" />
                      <span className="pro-upgrade-card__title">
                        {t('account_nonmember_title')}
                      </span>
                    </div>
                    <p className="pro-upgrade-card__description">
                      {t('account_nonmember_description')}
                    </p>
                    <ul className="pro-upgrade-benefits">
                      <li>
                        <IconInfinity className="icon" />
                        <span>{t('account_nonmember_benefit_unlimited')}</span>
                      </li>
                      <li>
                        <IconSparkles className="icon" />
                        <span>{t('account_nonmember_benefit_advanced')}</span>
                      </li>
                      <li>
                        <IconShieldCheck className="icon" />
                        <span>{t('account_nonmember_benefit_priority')}</span>
                      </li>
                    </ul>
                    <a
                      href={MEMBERSHIP_API_CONFIG.registerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button pro-primary"
                    >
                      {t('account_upgrade_now')}
                      <IconExternalLink className="icon" />
                    </a>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  const renderExportConfig = () => (
    <div className="content-panel">
      <div className="panel-header">
        <IconFileDownload className="panel-icon" />
        <h2 className="panel-title">{t('export_settings')}</h2>
      </div>

      <div className="panel-content">
        <div className="form-group">
          <label htmlFor="default-format">{t('export_default_format')}</label>
          <p className="description">{t('export_default_format_description')}</p>
          <select
            id="default-format"
            className="form-control"
            value={config.export.defaultFormat}
            onChange={e =>
              onConfigUpdate({
                export: {
                  ...config.export,
                  defaultFormat: e.target.value as AppConfig['export']['defaultFormat'],
                },
              })
            }
          >
            <option value="markdown">Markdown (.md)</option>
            <option value="json">JSON (.json)</option>
            <option value="txt">Plain Text (.txt)</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="default-target">{t('export_default_target')}</label>
          <p className="description">{t('export_default_target_description')}</p>
          <select
            id="default-target"
            className="form-control"
            value={config.export.defaultTarget}
            onChange={e =>
              onConfigUpdate({
                export: {
                  ...config.export,
                  defaultTarget: e.target.value as AppConfig['export']['defaultTarget'],
                },
              })
            }
          >
            {NOTEBOOK_SOFTWARES.map(software => (
              <option key={software.id} value={software.id}>
                {software.name}
              </option>
            ))}
            <option value="local">{t('target_local')}</option>
            <option value="clipboard">{t('target_clipboard')}</option>
          </select>
        </div>

        <div className="form-group">
          <div>
            <label htmlFor="default-scope">
              {(membershipInfo?.isMember ?? false) ? (
                <ProIcon size="xs" />
              ) : (
                <FeatureLimitBadge feature="export_scope" isPro={false} />
              )}
              {t('export_default_scope')}
            </label>
            <p className="description">{t('export_default_scope_description')}</p>
          </div>
          <select
            id="default-scope"
            className="form-control"
            value={config.export.defaultScope ?? 'all'}
            onChange={e =>
              onConfigUpdate({
                export: {
                  ...config.export,
                  defaultScope: e.target.value as AppConfig['export']['defaultScope'],
                },
              })
            }
            disabled={!(membershipInfo?.isMember ?? false)}
            title={!(membershipInfo?.isMember ?? false) ? t('pro_feature_tooltip') : undefined}
          >
            <option value="all">{t('scope_all')}</option>
            <option value="selected">{t('scope_selected')}</option>
          </select>
        </div>

        <div className="form-section">
          <h3 className="section-title">
            {(membershipInfo?.isMember ?? false) ? (
              <ProIcon size="xs" />
            ) : (
              <FeatureLimitBadge feature="metadata_export" isPro={false} />
            )}
            {t('export_advanced_options')}
          </h3>

          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="include-metadata"
                checked={config.export.includeMetadata}
                onChange={e =>
                  onConfigUpdate({
                    export: { ...config.export, includeMetadata: e.target.checked },
                  })
                }
                disabled={!(membershipInfo?.isMember ?? false)}
                title={!(membershipInfo?.isMember ?? false) ? t('pro_feature_tooltip') : undefined}
              />
              <label
                htmlFor="include-metadata"
                className={!(membershipInfo?.isMember ?? false) ? 'disabled-label' : ''}
              >
                {(membershipInfo?.isMember ?? false) ? (
                  <ProIcon size="xs" />
                ) : (
                  <FeatureLimitBadge feature="metadata_export" isPro={false} />
                )}
                {t('include_metadata')}
              </label>
            </div>
            <p className="help-text">{t('export_include_metadata_description')}</p>
          </div>
        </div>

        <div className="form-section">
          <h3 className="section-title">
            {(membershipInfo?.isMember ?? false) ? (
              <ProIcon size="xs" />
            ) : (
              <FeatureLimitBadge feature="custom_template" isPro={false} />
            )}
            {t('export_template_settings')}
          </h3>

          <div className="form-group">
            <div>
              <label htmlFor="filename-template">
                {(membershipInfo?.isMember ?? false) ? (
                  <ProIcon size="xs" />
                ) : (
                  <FeatureLimitBadge feature="custom_template" isPro={false} />
                )}
                {t('export_filename_template')}
              </label>
              <p className="description">{t('export_filename_template_description')}</p>
            </div>
            <input
              type="text"
              id="filename-template"
              className="form-control"
              placeholder={t('export_filename_template_placeholder')}
              value={config.export.fileNameTemplate}
              onChange={e =>
                onConfigUpdate({
                  export: { ...config.export, fileNameTemplate: e.target.value },
                })
              }
              disabled={!(membershipInfo?.isMember ?? false)}
              title={!(membershipInfo?.isMember ?? false) ? t('pro_feature_tooltip') : undefined}
            />
          </div>

          <div className="form-group">
            <div>
              <label htmlFor="markdown-template">
                {(membershipInfo?.isMember ?? false) ? (
                  <ProIcon size="xs" />
                ) : (
                  <FeatureLimitBadge feature="custom_template" isPro={false} />
                )}
                {t('export_markdown_template')}
              </label>
              <p className="description">{t('export_markdown_template_description')}</p>
            </div>
            <textarea
              id="markdown-template"
              className="form-control"
              rows={6}
              spellCheck={false}
              placeholder={t('export_markdown_template_placeholder')}
              value={config.export.markdownTemplate}
              onChange={e =>
                onConfigUpdate({
                  export: { ...config.export, markdownTemplate: e.target.value },
                })
              }
              disabled={!(membershipInfo?.isMember ?? false)}
              title={!(membershipInfo?.isMember ?? false) ? t('pro_feature_tooltip') : undefined}
            />
          </div>

          <div className="form-group">
            <div>
              <label htmlFor="message-template">
                {(membershipInfo?.isMember ?? false) ? (
                  <ProIcon size="xs" />
                ) : (
                  <FeatureLimitBadge feature="custom_template" isPro={false} />
                )}
                {t('export_message_template')}
              </label>
              <p className="description">{t('export_message_template_description')}</p>
            </div>
            <textarea
              id="message-template"
              className="form-control"
              rows={4}
              spellCheck={false}
              placeholder={t('export_message_template_placeholder')}
              value={config.export.messageTemplate}
              onChange={e =>
                onConfigUpdate({
                  export: { ...config.export, messageTemplate: e.target.value },
                })
              }
              disabled={!(membershipInfo?.isMember ?? false)}
              title={!(membershipInfo?.isMember ?? false) ? t('pro_feature_tooltip') : undefined}
            />
          </div>
        </div>

        <div className="form-group">
          <label>{t('export_visible_targets')}</label>
          <p className="description">{t('export_visible_targets_description')}</p>
          <div className="checkbox-group-vertical">
            {EXPORT_TARGETS.map(target => (
              <div key={target.type} className="checkbox-group">
                <input
                  type="checkbox"
                  id={`visible-target-${target.type}`}
                  checked={config.export.visibleTargets.includes(
                    target.type as AppConfig['export']['defaultTarget']
                  )}
                  onChange={e => {
                    const newVisibleTargets = e.target.checked
                      ? [
                          ...config.export.visibleTargets,
                          target.type as AppConfig['export']['defaultTarget'],
                        ]
                      : config.export.visibleTargets.filter(t => t !== target.type)
                    onConfigUpdate({
                      export: { ...config.export, visibleTargets: newVisibleTargets },
                    })
                  }}
                />
                <label htmlFor={`visible-target-${target.type}`}>{target.label}</label>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )

  const renderAppearanceConfig = () => (
    <div className="content-panel">
      <div className="panel-header">
        <IconPalette className="panel-icon" />
        <h2 className="panel-title">{t('appearance')}</h2>
      </div>

      <div className="panel-content">
        <p className="help-text">{t('appearance_description')}</p>

        <div className="form-group">
          <label htmlFor="language-select">{t('language_settings')}</label>
          <select
            id="language-select"
            className="form-control"
            value={config.appearance.language}
            onChange={e =>
              onConfigUpdate({
                appearance: {
                  ...config.appearance,
                  language: e.target.value as AppConfig['appearance']['language'],
                },
              })
            }
          >
            <option value="auto">{t('language_auto')}</option>
            {SELECTABLE_LANGUAGES.map(language => (
              <option key={language} value={language}>
                {getLanguageNativeName(language)}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>{t('theme_settings')}</label>
          <div className="theme-options">
            {[
              {
                value: 'system',
                label: t('theme_system'),
                desc: t('theme_system_desc'),
                icon: IconDeviceDesktop,
              },
              {
                value: 'light',
                label: t('theme_light'),
                desc: t('theme_light_desc'),
                icon: IconSunHigh,
              },
              {
                value: 'dark',
                label: t('theme_dark'),
                desc: t('theme_dark_desc'),
                icon: IconMoonStars,
              },
            ].map(theme => (
              <button
                key={theme.value}
                type="button"
                className={`theme-option ${config.appearance.theme === theme.value ? 'selected' : ''}`}
                onClick={() =>
                  onConfigUpdate({
                    appearance: {
                      ...config.appearance,
                      theme: theme.value as AppConfig['appearance']['theme'],
                    },
                  })
                }
                aria-pressed={config.appearance.theme === theme.value}
              >
                <theme.icon className="icon theme-option-icon" aria-hidden="true" />
                <span className="theme-label">{theme.label}</span>
                <span className="theme-description">{theme.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="floating-button-position">{t('floating_button_position')}</label>
          <p className="description">{t('floating_button_position_description')}</p>
          <select
            id="floating-button-position"
            className="form-control"
            value={config.appearance.floatingButtonPosition}
            onChange={event =>
              onConfigUpdate({
                appearance: {
                  ...config.appearance,
                  floatingButtonPosition: event.target
                    .value as AppConfig['appearance']['floatingButtonPosition'],
                },
              })
            }
          >
            <option value="top-right">{t('floating_button_position_top_right')}</option>
            <option value="middle-right">{t('floating_button_position_middle_right')}</option>
            <option value="bottom-right">{t('floating_button_position_bottom_right')}</option>
            <option value="bottom-left">{t('floating_button_position_bottom_left')}</option>
            <option value="middle-left">{t('floating_button_position_middle_left')}</option>
            <option value="top-left">{t('floating_button_position_top_left')}</option>
            <option value="hidden">{t('floating_button_position_hidden')}</option>
          </select>
        </div>
      </div>
    </div>
  )

  const renderAboutSection = () => {
    const highlights = [
      {
        title: t('about_highlight_capture_title'),
        description: t('about_highlight_capture_description'),
      },
      {
        title: t('about_highlight_export_title'),
        description: t('about_highlight_export_description'),
      },
      {
        title: t('about_highlight_integrations_title'),
        description: t('about_highlight_integrations_description'),
      },
    ]

    const resourceLinks = [
      {
        icon: IconWorld,
        title: t('about_links_website'),
        description: t('about_links_website_description'),
        href: 'https://chat2note.com',
        external: true,
      },
      {
        icon: IconBook,
        title: t('about_links_user_manual'),
        description: t('about_links_user_manual_description'),
        href: 'https://chat2note.com/docs',
        external: true,
      },
      {
        icon: IconMail,
        title: t('about_links_support'),
        description: t('about_links_support_description'),
        href: 'mailto:support@chat2note.com',
        external: false,
      },
    ]

    return (
      <div className="content-panel">
        <div className="panel-header">
          <IconInfoCircle className="panel-icon" />
          <h2 className="panel-title">{t('about_title')}</h2>
        </div>

        <div className="panel-content about-content">
          <p className="about-intro">{t('about_intro')}</p>

          <div className="metadata-grid">
            <div className="metadata-card">
              <span className="metadata-label">{t('about_version_label')}</span>
              <span className="metadata-value">{APP_VERSION}</span>
            </div>
            <div className="metadata-card">
              <span className="metadata-label">{t('about_status_label')}</span>
              <span className="metadata-value">{t('about_status_value')}</span>
            </div>
            <div className="metadata-card">
              <span className="metadata-label">{t('about_website_label')}</span>
              <a
                className="metadata-link"
                href="https://chat2note.com"
                target="_blank"
                rel="noreferrer"
              >
                chat2note.com
              </a>
              <p className="metadata-description">{t('about_website_description')}</p>
            </div>
            <div className="metadata-card">
              <span className="metadata-label">{t('about_user_manual_label')}</span>
              <a
                className="metadata-link"
                href="https://chat2note.com/docs"
                target="_blank"
                rel="noreferrer"
              >
                {t('about_user_manual_link_label')}
              </a>
              <p className="metadata-description">{t('about_user_manual_description')}</p>
            </div>
            <div className="metadata-card">
              <span className="metadata-label">{t('about_support_label')}</span>
              <a className="metadata-link" href="mailto:support@chat2note.com">
                support@chat2note.com
              </a>
              <p className="metadata-description">{t('about_support_description')}</p>
            </div>
          </div>

          <section className="about-section">
            <h3 className="section-title">{t('about_highlights_title')}</h3>
            <ul className="feature-list">
              {highlights.map(highlight => (
                <li key={highlight.title} className="feature-item">
                  <span className="feature-item-title">{highlight.title}</span>
                  <p className="feature-item-description">{highlight.description}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="about-section">
            <h3 className="section-title">{t('about_links_title')}</h3>
            <p className="section-description">{t('about_links_description')}</p>
            <div className="resource-grid">
              {resourceLinks.map(link => {
                const Icon = link.icon
                return (
                  <a
                    key={link.title}
                    className="resource-card"
                    href={link.href}
                    target={link.external ? '_blank' : undefined}
                    rel={link.external ? 'noreferrer' : undefined}
                  >
                    <Icon className="resource-icon" aria-hidden="true" />
                    <div className="resource-content">
                      <span className="resource-title">{link.title}</span>
                      <p className="resource-description">{link.description}</p>
                    </div>
                    {link.external && (
                      <IconExternalLink className="resource-external-icon" aria-hidden="true" />
                    )}
                  </a>
                )
              })}
            </div>
          </section>

          <section className="about-section">
            <h3 className="section-title">{t('about_privacy_title')}</h3>
            <div className="privacy-callout">
              <IconShieldCheck className="icon" />
              <p>{t('about_privacy_description')}</p>
            </div>
          </section>
        </div>
      </div>
    )
  }

  const renderOpenSourceSection = () => (
    <div className="content-panel">
      <div className="panel-header">
        <IconLicense className="panel-icon" />
        <h2 className="panel-title">{t('open_source_nav')}</h2>
      </div>

      <div className="panel-content">
        <p className="open-source-intro">
          Chat2Note relies on the following open source projects. All information on this page is
          intentionally provided in English to preserve the original license wording.
        </p>

        <div className="table-wrapper">
          <table className="license-table">
            <thead>
              <tr>
                <th>Package</th>
                <th>Version</th>
                <th>License</th>
                <th>Repository</th>
              </tr>
            </thead>
            <tbody>
              {openSourceLibraries.map(library => (
                <tr key={library.name}>
                  <td>{library.name}</td>
                  <td>{library.version}</td>
                  <td>{library.license}</td>
                  <td>
                    <a href={library.link} target="_blank" rel="noreferrer">
                      <IconExternalLink className="icon" />
                      <span>{library.link}</span>
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="open-source-footer">
          Need something else? Reach us through the channels listed on the About page and we will
          help you with additional licensing details.
        </p>
      </div>
    </div>
  )

  const renderAdvancedConfig = () => (
    <div className="content-panel">
      <div className="panel-header">
        <IconSettings className="panel-icon" />
        <h2 className="panel-title">{t('advanced_settings')}</h2>
      </div>

      <div className="panel-content">
        <div className="card">
          <div className="card-header">{t('config_import_export_title')}</div>
          <div className="card-body">
            <ul>
              <li>{t('config_export_info1')}</li>
              <li>{t('config_export_info2')}</li>
              <li>{t('config_export_info3')}</li>
              <li>{t('config_export_info4')}</li>
              <li>{t('config_export_info5')}</li>
            </ul>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">{t('config_import_export_actions')}</label>
          <div className="button-group">
            <button className="button primary" onClick={onExportConfig} disabled={saving}>
              <IconFileDownload className="icon" />
              <span>{t('export_config')}</span>
            </button>
            <button
              className="button primary"
              type="button"
              onClick={onImportClick}
              disabled={saving}
            >
              <IconUpload className="icon" />
              <span>{t('import_config')}</span>
            </button>
          </div>
        </div>

        <div className="card warning">
          <div className="card-header">{t('config_danger_zone')}</div>
          <div className="card-body">
            <p className="warning-text">{t('config_reset_warning')}</p>
            <div className="button-group">
              <button className="button danger" onClick={onResetConfig} disabled={saving}>
                <IconArrowBackUp className="icon" />
                <span>{t('reset_settings')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  const renderContent = () => {
    switch (activeSection) {
      case 'notion':
        return renderNotionConfig()
      case 'obsidian':
        return renderObsidianConfig()
      case 'siyuan':
        return renderSiyuanConfig()
      case 'joplin':
        return renderJoplinConfig()
      case 'membership':
        return renderMembershipConfig()
      case 'export':
        return renderExportConfig()
      case 'appearance':
        return renderAppearanceConfig()
      case 'about':
        return renderAboutSection()
      case 'open-source':
        return renderOpenSourceSection()
      case 'advanced':
        return renderAdvancedConfig()
      default:
        return renderExportConfig()
    }
  }

  return (
    <main className="content-area">
      <div className="content-container">{renderContent()}</div>
    </main>
  )
}
