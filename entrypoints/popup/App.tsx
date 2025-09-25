import { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [isActiveTab, setIsActiveTab] = useState(false);
  const [lastExport, setLastExport] = useState<string | null>(null);

  useEffect(() => {
    checkActiveTab();
  }, []);

  const checkActiveTab = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isChatGPT = tab.url?.includes('chat.openai.com') || tab.url?.includes('chatgpt.com');
    setIsActiveTab(isChatGPT);
  };

  const handleExport = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.id) return;

    // 向 content script 发送消息
    try {
      const response = await chrome.tabs.sendMessage(tab.id, { type: 'EXPORT_FROM_POPUP' });
      if (response?.success) {
        setLastExport(new Date().toLocaleTimeString());
      }
    } catch (error) {
      console.error('Error exporting:', error);
    }
  };

  return (
    <div className="app">
      <div className="header">
        <h1>Chat2Note</h1>
        <p className="subtitle">Export ChatGPT conversations to Markdown</p>
      </div>

      <div className="content">
        {!isActiveTab ? (
          <div className="error">
            <p>Please navigate to ChatGPT to export conversations</p>
          </div>
        ) : (
          <div className="export-section">
            <button
              onClick={handleExport}
              className="export-button"
            >
              Export Current Conversation
            </button>

            {lastExport && (
              <div className="success">
                <p>Last exported: {lastExport}</p>
              </div>
            )}
          </div>
        )}

        <div className="info">
          <h3>How to use:</h3>
          <ol>
            <li>Open ChatGPT in your browser</li>
            <li>Click the export button above</li>
            <li>Your conversation will be downloaded as a Markdown file</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

export default App;
