import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  entrypointsDir: "entrypoints",
  manifest: () => ({
    permissions: [
      "downloads",
      "activeTab",
      "scripting",
      "contextMenus",
      "storage",
      "clipboardWrite",
      "tabs",
      "https://api.notion.com/*",
    ],
    host_permissions: [
      "*://chat.openai.com/*",
      "*://chatgpt.com/*",
      "*://chat.deepseek.com/*",
      "https://api.notion.com/*",
    ],
    options_ui: {
      page: "options.html",
      open_in_tab: true,
    },
    applications: {
      gecko: {
        id: "chat2note@shiquda.link",
        strict_min_version: "128.0",
      },
    },
  }),
    webExt: {
    binaries: {
      firefox: "D:/Program Files/Zen Browser/zen.exe",
    },
    firefoxProfile: "C:/Users/shiquda/AppData/Roaming/zen/Profiles/uuis7xox.Default (release)",
  },
});
