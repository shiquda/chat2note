import { useState, useEffect } from 'react';
import { AppConfig } from '../../src/types/config';
import { configStorage } from '../../src/config/storage';
import { CryptoUtils } from '../../src/utils/crypto';
import { notionService } from '../../src/services/notion';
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

      // 检查连接状态
      if (savedConfig?.notion.enabled) {
        await checkConnection();
      }
    } catch (error) {
      showAlert('error', '加载配置失败');
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async () => {
    try {
      setSaving(true);

      // 验证配置
      const validation = await configStorage.validateConfig(config);
      if (!validation.isValid) {
        showAlert('error', `配置验证失败: ${validation.errors.join(', ')}`);
        return;
      }

      // 如果启用了Notion，保存API token
      if (config.notion.enabled && config.notion.apiToken) {
        await CryptoUtils.storeApiToken(config.notion.apiToken);
      } else {
        await CryptoUtils.clearApiToken();
      }

      // 保存配置（但不包含明文API token）
      const configToSave = {
        ...config,
        notion: {
          ...config.notion,
          apiToken: config.notion.enabled ? '***encrypted***' : '',
        },
      };

      await configStorage.saveConfig(configToSave);
      showAlert('success', '配置保存成功');

      // 检查连接状态
      if (config.notion.enabled) {
        await checkConnection();
      } else {
        setConnectionStatus('disconnected');
      }
    } catch (error) {
      showAlert('error', `保存配置失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    try {
      setTesting(true);
      showAlert('info', '正在测试连接...');

      if (!config.notion.enabled || !config.notion.apiToken || !config.notion.databaseId) {
        showAlert('error', '请先完成Notion配置');
        return;
      }

      const service = new (notionService as any)();
      await service.initialize({
        apiToken: config.notion.apiToken,
        databaseId: config.notion.databaseId,
      });

      const isConnected = await service.testConnection();
      if (isConnected) {
        setConnectionStatus('connected');
        showAlert('success', 'Notion连接测试成功');
      } else {
        setConnectionStatus('disconnected');
        showAlert('error', 'Notion连接测试失败');
      }
    } catch (error) {
      setConnectionStatus('disconnected');
      showAlert('error', `连接测试失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setTesting(false);
    }
  };

  const checkConnection = async () => {
    try {
      const service = await notionService.createFromStorage();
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
      if (confirm('确定要重置所有配置吗？此操作不可撤销。')) {
        await configStorage.resetConfig();
        await CryptoUtils.clearApiToken();
        setConfig(DEFAULT_CONFIG);
        setConnectionStatus('disconnected');
        showAlert('success', '配置已重置');
      }
    } catch (error) {
      showAlert('error', '重置配置失败');
    }
  };

  const showAlert = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now();
    setAlerts(prev => [...prev, { type, message, id }]);

    // 5秒后自动移除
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
          <p>加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <header className="header">
        <h1>Chat2Note 设置</h1>
        <p>配置ChatGPT对话导出选项</p>
      </header>

      {/* 警告提示 */}
      {alerts.length > 0 && (
        <div>
          {alerts.map(alert => (
            <div key={alert.id} className={`alert ${alert.type}`}>
              {alert.message}
            </div>
          ))}
        </div>
      )}

      {/* 标签页 */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'notion' ? 'active' : ''}`}
          onClick={() => setActiveTab('notion')}
        >
          Notion 集成
        </button>
        <button
          className={`tab ${activeTab === 'export' ? 'active' : ''}`}
          onClick={() => setActiveTab('export')}
        >
          导出设置
        </button>
      </div>

      {/* Notion 配置 */}
      {activeTab === 'notion' && (
        <div className="section">
          <h2>
            📝 Notion 集成设置
            <span className={`status ${connectionStatus}`}>
              {connectionStatus === 'connected' && '已连接'}
              {connectionStatus === 'disconnected' && '未连接'}
              {connectionStatus === 'unknown' && '未知状态'}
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
              <label htmlFor="notion-enabled">启用 Notion 集成</label>
            </div>
            <p className="help-text">
              启用后，您可以直接将对话导出到Notion数据库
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
                    {testing ? <span className="loading"></span> : '测试连接'}
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="card">
            <div className="card-header">如何配置Notion集成</div>
            <div className="card-body">
              <ol>
                <li>访问 <a href="https://www.notion.so/my-integrations" target="_blank" rel="noopener noreferrer">Notion Integrations</a></li>
                <li>创建新的Integration，复制"Internal Integration Token"</li>
                <li>在Notion中创建一个新的数据库或使用现有数据库</li>
                <li>将数据库分享给您的Integration</li>
                <li>复制数据库ID（数据库URL中的32位字符）</li>
                <li>在上方填写配置信息并测试连接</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* 导出配置 */}
      {activeTab === 'export' && (
        <div className="section">
          <h2>📤 导出设置</h2>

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
            <div className="card-header">文件名模板变量</div>
            <div className="card-body">
              <ul>
                <li><code>{'{{title}}'}</code> - 对话标题</li>
                <li><code>{'{{date}}'}</code> - 日期 (YYYY-MM-DD)</li>
                <li><code>{'{{time}}'}</code> - 时间 (HH-MM-SS)</li>
                <li><code>{'{{timestamp}}'}</code> - 时间戳</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 保存按钮 */}
      <div className="section">
        <div className="button-group">
          <button
            className="button success"
            onClick={saveConfig}
            disabled={saving}
          >
            {saving ? <span className="loading"></span> : '保存配置'}
          </button>
          <button
            className="button secondary"
            onClick={loadConfig}
            disabled={saving}
          >
            重新加载
          </button>
          <button
            className="button danger"
            onClick={resetConfig}
            disabled={saving}
          >
            重置配置
          </button>
        </div>
      </div>

      <div className="version-info">
        <p>Chat2Note v{DEFAULT_CONFIG.version}</p>
      </div>
    </div>
  );
}