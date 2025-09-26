import React, { useState } from 'react';
import './options/Options.css';

const App = () => {
  const [config, setConfig] = useState({
    notionEnabled: false,
    apiToken: '',
    databaseId: ''
  });

  return (
    <div className="container">
      <h1>Chat2Note 设置</h1>
      <div className="section">
        <h2>Notion 集成</h2>
        <div className="form-group">
          <label>
            <input
              type="checkbox"
              checked={config.notionEnabled}
              onChange={(e) => setConfig(prev => ({ ...prev, notionEnabled: e.target.checked }))}
            />
            启用 Notion 集成
          </label>
        </div>
        {config.notionEnabled && (
          <>
            <div className="form-group">
              <label>API Token:</label>
              <input
                type="password"
                value={config.apiToken}
                onChange={(e) => setConfig(prev => ({ ...prev, apiToken: e.target.value }))}
                className="form-control"
              />
            </div>
            <div className="form-group">
              <label>Database ID:</label>
              <input
                type="text"
                value={config.databaseId}
                onChange={(e) => setConfig(prev => ({ ...prev, databaseId: e.target.value }))}
                className="form-control"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default App;

