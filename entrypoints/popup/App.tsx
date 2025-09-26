import { useState, useEffect } from 'react';
import { ExportOptions } from '../../src/types/export';
import { configStorage } from '../../src/config/storage';
import { EXPORT_TARGETS, EXPORT_FORMATS } from '../../src/config/defaults';
import './App.css';

function App() {
  const [isActiveTab, setIsActiveTab] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: 'markdown',
    target: 'local',
    includeMetadata: true,
  });
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    checkActiveTab();
    loadDefaultOptions();
  }, []);

  const checkActiveTab = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isChatGPT = tab.url && (tab.url.includes('chat.openai.com') || tab.url.includes('chatgpt.com'));
    setIsActiveTab(!!isChatGPT);
  };

  const loadDefaultOptions = async () => {
    try {
      const config = await configStorage.getConfig();
      if (config) {
        setExportOptions({
          format: config.export.defaultFormat,
          target: config.export.defaultTarget,
          includeMetadata: config.export.includeMetadata,
        });
      }
    } catch (error) {
      console.error('Error loading default options:', error);
    }
  };

  const handleExport = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.id) return;

    setExporting(true);
    setExportStatus(null);

    try {
      // 向 content script 发送消息，包含导出选项
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'EXPORT_FROM_POPUP',
        options: exportOptions
      });

      if (response?.success) {
        const targetLabel = EXPORT_TARGETS.find(t => t.type === exportOptions.target)?.label || exportOptions.target;
        const formatLabel = EXPORT_FORMATS.find(f => f.type === exportOptions.format)?.label || exportOptions.format;
        setExportStatus(`已导出到 ${targetLabel} (${formatLabel})`);
      } else {
        setExportStatus('导出失败');
      }
    } catch (error) {
      console.error('Error exporting:', error);
      setExportStatus('导出失败');
    } finally {
      setExporting(false);
    }
  };

  const openOptions = () => {
    chrome.runtime.openOptionsPage();
  };

  const updateExportOption = (key: keyof ExportOptions, value: any) => {
    setExportOptions(prev => ({ ...prev, [key]: value }));
  };

  const isNotionAvailable = exportOptions.target === 'notion';

  return (
    <div className="app">
      <div className="header">
        <h1>Chat2Note</h1>
        <p className="subtitle">将ChatGPT对话导出为多种格式</p>
      </div>

      <div className="content">
        {!isActiveTab ? (
          <div className="error">
            <p>请导航到ChatGPT页面以导出对话</p>
          </div>
        ) : (
          <div className="export-section">
            {/* 导出选项 */}
            <div className="export-options">
              <div className="option-group">
                <label>导出目标:</label>
                <select
                  value={exportOptions.target}
                  onChange={(e) => updateExportOption('target', e.target.value)}
                  disabled={exporting}
                >
                  {EXPORT_TARGETS.map(target => (
                    <option key={target.type} value={target.type}>
                      {target.icon} {target.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="option-group">
                <label>文件格式:</label>
                <select
                  value={exportOptions.format}
                  onChange={(e) => updateExportOption('format', e.target.value)}
                  disabled={exporting}
                >
                  {EXPORT_FORMATS.map(format => (
                    <option key={format.type} value={format.type}>
                      {format.label} (.{format.extension})
                    </option>
                  ))}
                </select>
              </div>

              <button
                className="advanced-toggle"
                onClick={() => setShowAdvanced(!showAdvanced)}
              >
                {showAdvanced ? '隐藏' : '显示'}高级选项
              </button>
            </div>

            {/* 高级选项 */}
            {showAdvanced && (
              <div className="advanced-options">
                <div className="checkbox-group">
                  <input
                    type="checkbox"
                    id="include-metadata"
                    checked={exportOptions.includeMetadata}
                    onChange={(e) => updateExportOption('includeMetadata', e.target.checked)}
                    disabled={exporting}
                  />
                  <label htmlFor="include-metadata">包含元数据</label>
                </div>
              </div>
            )}

            {/* 导出按钮 */}
            <button
              onClick={handleExport}
              className="export-button"
              disabled={exporting}
            >
              {exporting ? (
                <>
                  <span className="loading"></span>
                  导出中...
                </>
              ) : (
                <>
                  导出当前对话
                  {isNotionAvailable && ' 📝'}
                </>
              )}
            </button>

            {/* 状态提示 */}
            {exportStatus && (
              <div className={`status ${exportStatus.includes('成功') ? 'success' : 'error'}`}>
                {exportStatus}
              </div>
            )}

            {/* Notion配置提示 */}
            {isNotionAvailable && (
              <div className="notion-hint">
                <p>💡 需要先在设置中配置Notion集成</p>
                <button onClick={openOptions} className="settings-button">
                  打开设置
                </button>
              </div>
            )}
          </div>
        )}

        {/* 使用说明 */}
        <div className="info">
          <h3>使用说明:</h3>
          <ol>
            <li>在浏览器中打开ChatGPT</li>
            <li>选择导出目标和格式</li>
            <li>点击导出按钮</li>
            <li>对话将被导出为所选格式</li>
          </ol>

          <div className="feature-list">
            <h4>支持的功能:</h4>
            <ul>
              <li>📁 本地文件下载</li>
              <li>📝 Notion数据库集成</li>
              <li>📋 复制到剪贴板</li>
              <li>📄 Markdown/JSON/TXT格式</li>
            </ul>
          </div>
        </div>

        {/* 设置按钮 */}
        <div className="settings-section">
          <button onClick={openOptions} className="settings-button">
            ⚙️ 打开设置
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
