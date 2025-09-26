import { useState, useEffect } from 'react';
import { AppConfig } from '../../src/types/config';
import { configStorage } from '../../src/config/storage';
import { CryptoUtils } from '../../src/utils/crypto';
import { NotionService } from '../../src/services/notion';
import { DEFAULT_CONFIG, NOTION_CONFIG_HELP, EXPORT_CONFIG_HELP, EXPORT_TARGETS, EXPORT_FORMATS } from '../../src/config/defaults';

export default function Options() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [activeTab, setActiveTab] = useState<'notion' | 'export'>('notion');
  const [alerts, setAlerts] = useState<Array<{ type: 'success' | 'error' | 'info'; message: string; id: number }>>([]);
  const [connectionStatus, setConnectionStatus] = useState<'unknown' | 'connected' | 'disconnected'>('unknown');

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      setLoading(true);
      const savedConfig = await configStorage.getConfig();
      if (savedConfig) {
        setConfig(savedConfig);
      }

      // Check connection status
      if (savedConfig?.notion.enabled) {
        await checkConnection();
      }
    } catch (error) {
      showAlert('error', 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async () => {
    try {
      setSaving(true);

      // Validate configuration
      const validation = await configStorage.validateConfig(config);
      if (!validation.isValid) {
        showAlert('error', `Configuration validation failed: ${validation.errors.join(', ')}`);
        return;
      }

      // Store the API token when Notion export is enabled
      if (config.notion.enabled && config.notion.apiToken) {
        await CryptoUtils.storeApiToken(config.notion.apiToken);
      } else {
        await CryptoUtils.clearApiToken();
      }

      // Save configuration without keeping the plain API token
      const configToSave = {
        ...config,
        notion: {
          ...config.notion,
          apiToken: config.notion.enabled ? '***encrypted***' : '',
        },
      };

      await configStorage.saveConfig(configToSave);
      showAlert('success', 'Settings saved successfully');

      // Check connection status
      if (config.notion.enabled) {
        await checkConnection();
      } else {
        setConnectionStatus('disconnected');
      }
    } catch (error) {
      showAlert('error', `Failed to save settings: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    try {
      setTesting(true);
      showAlert('info', 'Testing connection...');

      if (!config.notion.enabled || !config.notion.apiToken || !config.notion.databaseId) {
        showAlert('error', 'Please complete the Notion configuration first');
        return;
      }

      const service = new NotionService();
      await service.initialize({
        apiToken: config.notion.apiToken,
        databaseId: config.notion.databaseId,
      });

      const isConnected = await service.testConnection();
      if (isConnected) {
        setConnectionStatus('connected');
        showAlert('success', 'Notion connection test succeeded');
      } else {
        setConnectionStatus('disconnected');
        showAlert('error', 'Notion connection test failed');
      }
    } catch (error) {
      setConnectionStatus('disconnected');
      showAlert('error', `Connection test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setTesting(false);
    }
  };

  const checkConnection = async () => {
    try {
      const service = await NotionService.createFromStorage();
      if (service) {
        const isConnected = await service.testConnection();
        setConnectionStatus(isConnected ? 'connected' : 'disconnected');
      } else {
        setConnectionStatus('disconnected');
      }
    } catch (error) {
      setConnectionStatus('disconnected');
    }
  };

  const resetConfig = async () => {
    try {
      if (confirm('Are you sure you want to reset all settings? This cannot be undone.')) {
        await configStorage.resetConfig();
        await CryptoUtils.clearApiToken();
        setConfig(DEFAULT_CONFIG);
        setConnectionStatus('disconnected');
        showAlert('success', 'Settings have been reset');
      }
    } catch (error) {
      showAlert('error', 'Failed to reset settings');
    }
  };

  const showAlert = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now();
    setAlerts(prev => [...prev, { type, message, id }]);

    // Remove automatically after 5 seconds
    setTimeout(() => {
      setAlerts(prev => prev.filter(alert => alert.id !== id));
    }, 5000);
  };

  const updateConfig = (updates: Partial<AppConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }));
  };

  const updateNotionConfig = (updates: Partial<AppConfig['notion']>) => {
    setConfig(prev => ({
      ...prev,
      notion: { ...prev.notion, ...updates },
    }));
  };

  const updateExportConfig = (updates: Partial<AppConfig['export']>) => {
    setConfig(prev => ({
      ...prev,
      export: { ...prev.export, ...updates },
    }));
  };

  if (loading) {
    return (
      <div className="container">
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <div className="loading" style={{ width: '32px', height: '32px', margin: '0 auto' }}></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <header className="header">
        <h1>Chat2Note Settings</h1>
        <p>Configure how ChatGPT conversations are exported</p>
      </header>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div>
          {alerts.map(alert => (
            <div key={alert.id} className={`alert ${alert.type}`}>
              {alert.message}
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'notion' ? 'active' : ''}`}
          onClick={() => setActiveTab('notion')}
        >
          Notion Integration
        </button>
        <button
          className={`tab ${activeTab === 'export' ? 'active' : ''}`}
          onClick={() => setActiveTab('export')}
        >
          Export Settings
        </button>
      </div>

      {/* Notion configuration */}
      {activeTab === 'notion' && (
        <div className="section">
          <h2>
            📝 Notion Integration Settings
            <span className={`status ${connectionStatus}`}>
              {connectionStatus === 'connected' && 'Connected'}
              {connectionStatus === 'disconnected' && 'Disconnected'}
              {connectionStatus === 'unknown' && 'Unknown'}
            </span>
          </h2>

          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="notion-enabled"
                checked={config.notion.enabled}
                onChange={(e) => updateNotionConfig({ enabled: e.target.checked })}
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
                  onChange={(e) => updateNotionConfig({ apiToken: e.target.value })}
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
                  onChange={(e) => updateNotionConfig({ databaseId: e.target.value })}
                />
              </div>

              <div className="form-group">
                <div className="button-group">
                  <button
                    className="button"
                    onClick={testConnection}
                    disabled={testing || !config.notion.apiToken || !config.notion.databaseId}
                  >
                    {testing ? <span className="loading"></span> : 'Test connection'}
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="card">
            <div className="card-header">How to configure the Notion integration</div>
            <div className="card-body">
              <ol>
                <li>Visit <a href="https://www.notion.so/my-integrations" target="_blank" rel="noopener noreferrer">Notion Integrations</a></li>
                <li>Create a new integration and copy the "Internal Integration Token"</li>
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
          <h2>📤 Export Settings</h2>

          <div className="form-group">
            <label htmlFor="default-format">{EXPORT_CONFIG_HELP.defaultFormat.label}</label>
            <p className="description">{EXPORT_CONFIG_HELP.defaultFormat.description}</p>
            <select
              id="default-format"
              className="form-control"
              value={config.export.defaultFormat}
              onChange={(e) => updateExportConfig({ defaultFormat: e.target.value as any })}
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
              onChange={(e) => updateExportConfig({ defaultTarget: e.target.value as any })}
            >
              {EXPORT_TARGETS.map(target => (
                <option key={target.type} value={target.type}>
                  {target.icon} {target.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="include-metadata"
                checked={config.export.includeMetadata}
                onChange={(e) => updateExportConfig({ includeMetadata: e.target.checked })}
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
              onChange={(e) => updateExportConfig({ fileNameTemplate: e.target.value })}
            />
          </div>

          <div className="card">
            <div className="card-header">File name template variables</div>
            <div className="card-body">
              <ul>
                <li><code>{'{{title}}'}</code> - Conversation title</li>
                <li><code>{'{{date}}'}</code> - Date (YYYY-MM-DD)</li>
                <li><code>{'{{time}}'}</code> - Time (HH-MM-SS)</li>
                <li><code>{'{{timestamp}}'}</code> - Timestamp</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Save buttons */}
      <div className="section">
        <div className="button-group">
          <button
            className="button success"
            onClick={saveConfig}
            disabled={saving}
          >
            {saving ? <span className="loading"></span> : 'Save settings'}
          </button>
          <button
            className="button secondary"
            onClick={loadConfig}
            disabled={saving}
          >
            Reload
          </button>
          <button
            className="button danger"
            onClick={resetConfig}
            disabled={saving}
          >
            Reset settings
          </button>
        </div>
      </div>

      <div className="version-info">
        <p>Chat2Note v{DEFAULT_CONFIG.version}</p>
      </div>
    </div>
  );
}

