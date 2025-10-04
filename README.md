# Chat2Note

Privacy-first browser extension for exporting AI chat conversations.

> 📚 **Documentation**: See `/docs` directory for the official website and user manual

## Quick Links

- [Extension Documentation](./CLAUDE.md) - Development guide
- [Website & Docs](./docs/README.md) - Official website (Astro + Starlight)
- [Roadmap](./ROADMAP.md) - Project roadmap

## Markdown 导出模板

Chat2Note 现在支持自定义 Markdown 导出模板。您可以在扩展的设置页中调整整体 Markdown 主体以及每条消息的渲染方式，并实时预览导出的效果。

- **对话模板 (`markdownTemplate`) 可用占位符**
  - `{{title}}`：对话标题
  - `{{metadata}}`：在开启“包含元数据”时插入的整段元数据（为空时自动省略）
  - `{{messages}}`：所有消息渲染后的拼接结果
  - `{{url}}`、`{{platform}}`：来源链接与平台名称
  - `{{exportedAt}}` / `{{exportedAtISO}}`：本地化或 ISO 格式的导出时间
  - `{{messageCount}}`：消息总数

- **消息模板 (`messageTemplate`) 可用占位符**
  - `{{role}}` / `{{rawRole}}`：消息角色（如 `User` 或 `Assistant`，以及原始值 `user` / `assistant`）
  - `{{content}}`：转换后的 Markdown 内容，已处理 LaTeX 公式格式
  - `{{index}}`：当前消息的序号（从 1 开始）
  - `{{messageCount}}`：消息总数，可用于显示进度
  - `{{timestamp}}` / `{{timestampISO}}`：消息时间的本地化/ISO 字符串（若存在）

当模板留空或仅包含空白字符时，会自动回退到内置默认模板，确保导出内容保持可读。模板中出现的未知占位符会被替换为空字符串，以防止导出结果残留原始标记。
