import { defineConfig } from 'wxt'
import { resolve } from 'node:path'

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  entrypointsDir: 'entrypoints',
  manifest: () => ({
    default_locale: 'en',
    permissions: [
      'downloads',
      'activeTab',
      'scripting',
      'contextMenus',
      'storage',
      'clipboardWrite',
      'tabs',
      'https://api.notion.com/*',
    ],
    host_permissions: [
      '*://chat.openai.com/*',
      '*://chatgpt.com/*',
      '*://claude.ai/*',
      '*://chat.deepseek.com/*',
      '*://gemini.google.com/*',
      'https://api.notion.com/*',
    ],
    web_accessible_resources: [
      {
        resources: [
          '_locales/en/messages.json',
          '_locales/zh_CN/messages.json',
          '_locales/fr/messages.json',
          '_locales/de/messages.json',
        ],
        matches: [
          '*://chat.openai.com/*',
          '*://chatgpt.com/*',
          '*://claude.ai/*',
          '*://chat.deepseek.com/*',
          '*://gemini.google.com/*',
        ],
      },
    ],
    options_ui: {
      page: 'options.html',
      open_in_tab: true,
    },
    applications: {
      gecko: {
        id: 'chat2note@shiquda.link',
        strict_min_version: '128.0',
      },
    },
  }),
  // 开发环境数据持久化配置
  webExt: {
    binaries: {
      firefox: 'D:/Program Files/Zen Browser/zen.exe',
    },
    firefoxProfile: 'C:/Users/shiquda/AppData/Roaming/zen/Profiles/uuis7xox.Default (release)',
    // Chrome 数据持久化配置 - 恢复但避免 Chrome DevTools Protocol 问题
    chromiumProfile: resolve('.wxt/chrome-data'),
    keepProfileChanges: true,
    // Firefox 数据持久化配置 (如果需要独立的开发环境配置文件)
    // firefoxProfile: resolve(".wxt/firefox-profile"),
  },
})
