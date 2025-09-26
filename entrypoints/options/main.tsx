import React from 'react';
import { createRoot } from 'react-dom/client';
import Options from './Options';
import './Options.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Failed to find the root element');
}

const root = createRoot(container);
root.render(React.createElement(Options));