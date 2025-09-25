import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  entrypointsDir: 'entrypoints',
  manifest: {
    permissions: ['downloads', 'activeTab', 'scripting', 'contextMenus'],
    host_permissions: ['*://chat.openai.com/*', '*://chatgpt.com/*']
  }
});
