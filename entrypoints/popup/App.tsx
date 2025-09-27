import { useState, useEffect } from 'react';
import { ExportOptions } from '../../src/types/export';
import { configStorage } from '../../src/config/storage';
import { EXPORT_TARGETS, EXPORT_FORMATS } from '../../src/config/defaults';
import './App.css';

type ExportStatus = { type: 'success' | 'error'; message: string };

function App() {
  const [isActiveTab, setIsActiveTab] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportStatus | null>(null);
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

    if (!tab?.id) return;

    setExporting(true);
    setExportStatus(null);

    try {
      // Send export options to the content script
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'EXPORT_FROM_POPUP',
        options: exportOptions,
      });

      if (response?.success) {
        const targetLabel = EXPORT_TARGETS.find(t => t.type === exportOptions.target)?.label ?? exportOptions.target;
        const formatLabel = EXPORT_FORMATS.find(f => f.type === exportOptions.format)?.label ?? exportOptions.format;
        setExportStatus({ type: 'success', message: `Exported to ${targetLabel} (${formatLabel})` });
      } else {
        setExportStatus({ type: 'error', message: 'Export failed' });
      }
    } catch (error) {
      console.error('Error exporting:', error);
      setExportStatus({ type: 'error', message: 'Export failed' });
    } finally {
      setExporting(false);
    }
  };

  const openOptions = () => {
    // 获取扩展的URL并在新标签页中打开options页面
    const optionsUrl = chrome.runtime.getURL('options.html');
    chrome.tabs.create({ url: optionsUrl });
  };

  const updateExportOption = <K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) => {
    setExportOptions(prev => ({ ...prev, [key]: value }));
  };

  const isNotionAvailable = exportOptions.target === 'notion';

  return (
    <div className="app">
      <div className="header">
        <h1>Chat2Note</h1>
        <p className="subtitle">Export ChatGPT conversations in multiple formats</p>
      </div>

      <div className="content">
        {!isActiveTab ? (
          <div className="error">
            <p>Please open ChatGPT to export a conversation.</p>
          </div>
        ) : (
          <div className="export-section">
            {/* Export options */}
            <div className="export-options">
              <div className="option-group">
                <label>Export destination:</label>
                <select
                  value={exportOptions.target}
                  onChange={(e) => updateExportOption('target', e.target.value as ExportOptions['target'])}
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
                <label>File format:</label>
                <select
                  value={exportOptions.format}
                  onChange={(e) => updateExportOption('format', e.target.value as ExportOptions['format'])}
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
                {showAdvanced ? 'Hide advanced options' : 'Show advanced options'}
              </button>
            </div>

            {/* Advanced options */}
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
                  <label htmlFor="include-metadata">Include metadata</label>
                </div>
              </div>
            )}

            {/* Export button */}
            <button
              onClick={handleExport}
              className="export-button"
              disabled={exporting}
            >
              {exporting ? (
                <>
                  <span className="loading"></span>
                  Exporting...
                </>
              ) : (
                <>
                  Export current conversation
                  {isNotionAvailable && ' 📝'}
                </>
              )}
            </button>

            {/* Status indicator */}
            {exportStatus && (
              <div className={`status ${exportStatus.type}`}>
                {exportStatus.message}
              </div>
            )}

            {/* Notion configuration hint */}
            {isNotionAvailable && (
              <div className="notion-hint">
                <p>💡 Configure the Notion integration in Settings first.</p>
                <button onClick={openOptions} className="settings-button">
                  Open settings
                </button>
              </div>
            )}
          </div>
        )}

        {/* How-to guide */}
        <div className="info">
          <h3>How to use</h3>
          <ol>
            <li>Open ChatGPT in your browser.</li>
            <li>Choose the export destination and format.</li>
            <li>Click the export button.</li>
            <li>The conversation is exported in the selected format.</li>
          </ol>

          <div className="feature-list">
            <h4>Available features</h4>
            <ul>
              <li>📁 Download to local files</li>
              <li>📝 Notion database integration</li>
              <li>📋 Copy to clipboard</li>
              <li>📄 Markdown / JSON / TXT formats</li>
            </ul>
          </div>
        </div>

        {/* Settings button */}
        <div className="settings-section">
          <button onClick={openOptions} className="settings-button">
            ⚙️ Open settings
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
