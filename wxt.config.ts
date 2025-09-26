import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  entrypointsDir: 'entrypoints',
  manifest: {
    permissions: ['downloads', 'activeTab', 'scripting', 'contextMenus', 'storage'],
    host_permissions: ['*://chat.openai.com/*', '*://chatgpt.com/*'],
    options_page: 'options.html',
    options_ui: {
      page: 'options.html',
      open_in_tab: true
    }
  }
});
