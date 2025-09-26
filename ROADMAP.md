## 阶段 1：MVP（最小可行产品）

目标：尽快验证核心功能，实现 ChatGPT 网页 → 本地 Markdown 导出。

1. **核心功能实现**

   * 抓取当前网页对话 DOM（只支持 ChatGPT）。
   * 区分 **用户消息** 和 **AI消息**，转为统一 JSON 格式。
   * 提供导出为：

     * 本地 **Markdown 文件**（Obsidian可直接使用）。

2. **浏览器扩展基础架构**

   * 技术栈：

     * **WXT 框架**（基   于 Vite，现代化开发体验）。
     * **Manifest V3**（Chrome / Chromium）。
     * Firefox 采用 **WebExtension API**（与MV3兼容度高）。
     * 前端 UI：**React + TailwindCSS**（简化 UI 开发）。
     * 构建工具：**Vite**（WXT 内置，支持跨浏览器打包）。
   * 主要模块：

     * content script（解析页面 DOM，提取对话）。
     * background script（处理数据导出逻辑、存储）。
     * popup / options page（UI，配置导出参数）。

3. **隐私优先**

   * 不上传对话数据到开发者服务器。
   * 所有数据处理在本地完成。

---

## 阶段 2：Notion API 集成 + 基础扩展

目标：实现 Notion 导出，扩展基础功能。

1. **Notion API 集成**

   * 集成 **Notion API** 写入（需用户提供 API token + database ID）。
   * API token 加密存储在浏览器 local storage。
   * 提供 Notion 数据库配置界面。

2. **导出格式扩展**

   * 增加 **JSON、TXT** 导出。
   * 增加一键 **复制 Markdown 到剪贴板**。

3. **用户体验优化**

   * 支持将文件保存到指定本地目录（可让用户选择保存路径）。
   * 增加导出进度提示和错误处理。

---

## 阶段 3：多平台支持

目标：覆盖更多 LLM 网站，增加导出方式。

1. **平台扩展**

   * 新增 Claude、Gemini、DeepSeek 网页支持。
   * 用 adapter pattern：每个平台写一个"DOM解析器"，输出统一 JSON 格式。

2. **Obsidian 深度支持**

   * 支持将文件保存到指定本地目录（可让用户选择 Obsidian vault 路径）。
   * 提供 Obsidian 插件（选做）：通过 local REST API 或文件监听自动同步。

3. **导出增强**

   * 保留对话中 **代码块、LaTeX公式、图片/附件**。
   * 支持**分段导出**（选中部分对话）。

---

## 阶段 4：高级功能 & 差异化

目标：形成竞争优势，填补市场空白。

1. **多目的地导出**

   * 集成 Evernote、OneNote、Logseq、Readwise。
   * 提供"多目的地导出选择"下拉菜单。

2. **导出增强**

   * PDF 导出（尽量本地化渲染，避免依赖服务器）。
   * 支持**批量导出**（多个对话一次性导出）。

3. **自动化**

   * 提供可选 **自动保存**（定时/实时同步）。
   * 针对 ChatGPT / Claude 的长对话支持 **分页抓取**，保证完整性。

4. **团队 &企业场景**

   * 提供批量导出、统一配置（团队共享 Notion DB ID）。
   * 考虑提供 **Pro 版**（本地+团队协作功能）。

---

## 技术栈推荐总结

* **浏览器扩展框架**：WXT（基于 Vite，现代化开发体验）。
* **浏览器扩展**：Manifest V3 + WebExtension API。
* **前端框架**：React + TypeScript + TailwindCSS（轻UI）。
* **构建**：Vite（WXT 内置，快、配置简洁）。
* **数据处理**：统一 JSON schema 表示对话。
* **API对接**：Notion API、Obsidian 本地文件写入、其他平台 API。
* **隐私**：全部本地运行，API token 本地存储，PDF导出尽量用本地渲染。

---

✅ **优先级排序**：

1. MVP：ChatGPT → 本地 Markdown 导出。
2. 阶段2：Notion API 集成 + 基础格式扩展。
3. 阶段3：Claude/Gemini/DeepSeek + Obsidian 深度支持。
4. 阶段4：多笔记平台 + 高级导出 & 自动同步。
