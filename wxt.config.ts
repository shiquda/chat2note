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
  transformManifest(manifest) {
    // 确保options_ui包含open_in_tab属性
    if (manifest.options_ui) {
      manifest.options_ui.open_in_tab = true;
    }
    return manifest;
  },
  webExt: {
    binaries: {
      firefox: "D:/Program Files/Zen Browser/zen.exe",
    },
    firefoxProfile: "C:/Users/shiquda/AppData/Roaming/zen/Profiles/uuis7xox.Default (release)",
  },
});
