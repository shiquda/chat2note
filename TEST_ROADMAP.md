# Chat2Note 测试体系规划

## 1. 项目概况与现状

- **扩展主工程**：基于 WXT 构建的浏览器扩展，使用 React 组件和丰富的业务服务，例如会员状态卡片组件会调用会员与用量服务，并通过 Tabler 图标和 i18n 文案渲染复杂 UI。【F:src/components/ui/membership-status-card.tsx†L1-L199】
- **业务服务层**：封装了多个外部服务和后端 API 调用，例如 `MembershipService` 需要对会员订阅接口做鉴权、分页和错误回退处理，逻辑分支较多。【F:src/services/membership.ts†L1-L199】
- **内容脚本与导出流程**：`ExportHandler` 负责选区过滤、参数归并和消息派发，是导出链路的核心步骤之一。【F:src/content-scripts/handlers/export-handler.ts†L1-L137】
- **现有自动化测试**：仓库当前仅有基于 Node.js 原生 `node:test` 的 Markdown 工具单元测试，覆盖自定义模板和数学公式处理等功能，尚未形成体系化策略。【F:tests/markdown.test.ts†L1-L107】
- **文档子工程**：`docs/` 使用 Astro + Starlight 构建，目前只有构建、类型检查等脚本，缺乏针对内容或 UI 的自动化校验。【F:docs/package.json†L1-L28】

目前的测试覆盖仅限于 Markdown 工具函数，无法保障 React 组件、浏览器扩展交互、服务调用以及文档站构建的质量，需要系统化的测试策略。

## 2. 测试目标

1. **核心功能稳定**：导出流程、会员鉴权、选择器逻辑等关键链路可被快速回归。
2. **跨浏览器兼容**：Chrome/Firefox 双浏览器运行模式需要保证内容脚本和背景脚本行为一致。
3. **UI 与国际化正确性**：React 组件在不同状态、不同语言下呈现正确。
4. **文档可信度**：文档站构建稳定、关键链接与示例不失效。
5. **持续集成友好**：测试可在 CI 中并行运行、提供覆盖率数据，并与现有 `pnpm`/`wxt` 流程无缝结合。【F:package.json†L7-L26】

## 3. 测试金字塔与覆盖矩阵

| 层级          | 目标范围                               | 主要示例                                           | 推荐工具                                   |
| ------------- | -------------------------------------- | -------------------------------------------------- | ------------------------------------------ |
| 单元测试      | 纯函数、React hooks、服务方法          | Markdown 处理、MembershipService、选择器工具       | Vitest + Testing Library                   |
| 集成测试      | 内容脚本交互、背景脚本消息流、服务组合 | ExportHandler + NotificationBoard、Notion 导出流程 | Vitest + jsdom/happy-dom + MSW             |
| 端到端（E2E） | 浏览器扩展安装及 UI 操作               | Chrome/Firefox 中导出操作、设置页切换、会员刷新    | Playwright（配合 `wxt build` / `web-ext`） |
| 文档校验      | Astro 页面构建、关键链接               | 内容编译、导航可用性、外链检查                     | `astro check`、Linkinator/Playwright       |

## 4. 工具与基础设施选型

### 4.1 单元与组件测试

- **测试框架：Vitest** —— 与 Vite/WXT 生态兼容，可重用 Vite 别名和 TypeScript 配置，比 `node:test` 更适合 React 组件测试。
- **断言与快照**：沿用 Vitest 内置断言，结合 `@testing-library/jest-dom` 提供 DOM 匹配器。
- **React 测试库**：`@testing-library/react` + `@testing-library/user-event`，覆盖交互和可访问性。
- **DOM 环境**：使用 `happy-dom`（更接近浏览器 API）或 `jsdom`，通过 `vitest.config.ts` 配置。
- **覆盖率**：开启 `vitest --coverage`（默认使用 c8），可在 CI 中输出 lcov 报告。

### 4.2 服务与 API 测试

- **Mock 层**：`msw`（Mock Service Worker）在单元/集成层面模拟 HTTP 返回，覆盖会员 API、Notion/Obsidian 导出等服务调用。
- **时间与缓存**：使用 `@vitest/use` 的时间旅行或 `vi.setSystemTime` 验证过期逻辑、限流重置。
- **多语言**：通过注入假的 `useTranslation` hook 或加载真实字典验证国际化文案。

### 4.3 浏览器扩展集成测试

- **执行框架**：Playwright（支持 Chrome/Firefox），借助其扩展测试能力载入 `wxt build` 生成的扩展包。
- **辅助工具**：使用 `web-ext` CLI 启动 Firefox 扩展，或 Playwright 的 `chromium.launchPersistentContext` 加载 unpacked 扩展。
- **数据固化**：利用既有的 `.wxt/chrome-data` 配置复用登录状态，测试前清理或复制基线配置。【F:DEVELOPMENT.md†L1-L61】

### 4.4 文档站测试

- **静态校验**：现有 `astro check` 已做类型校验，建议增加 `pnpm astro check --watch` 至 CI 以及链接检查脚本。【F:docs/package.json†L5-L12】
- **视觉回归（可选）**：Playwright + `@playwright/test` 对关键页面截图，保证 UI 主题与多语言导航正确。

### 4.5 开发体验

- 在 `package.json` 中新增脚本：

  ```json
  {
    "scripts": {
      "test": "vitest run",
      "test:watch": "vitest",
      "test:coverage": "vitest run --coverage",
      "test:e2e": "playwright test",
      "test:docs": "pnpm --filter docs astro check"
    }
  }
  ```

- 通过 Husky 在 `pre-commit` 钩子中运行 `pnpm test --runInBand --filter unit` 或只针对受影响包的快速测试，避免拖慢提交流程。

## 5. 分阶段实施路线

### 阶段 0：基础设施搭建（1 人日）

1. 安装依赖：`pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom happy-dom msw c8`。
2. 新建 `vitest.config.ts`，复用 WXT 的别名/TS 配置，并设置 `test.environment = 'happy-dom'`。
3. 将 `tests/markdown.test.ts` 迁移到 `vitest`（或在 `vitest` 中直接运行原文件），建立 `pnpm test` 脚本。
4. 配置 `setupTests.ts` 引入 `@testing-library/jest-dom`、全局 mock（如 `chrome.runtime`）。

### 阶段 1：单元测试覆盖（2-3 人日）

- **Markdown 工具**：补充 `convertMathFormula` 对 block/inline 公式、空输入、异常输入的用例，并验证 YAML frontmatter 逻辑。【F:src/utils/markdown.ts†L4-L177】
- **服务类**：
  - `MembershipService`：验证 API Key 缺失、正常返回、异常分支、订阅过期等场景。【F:src/services/membership.ts†L18-L199】
  - 导出服务、通知服务等可通过 `msw` 模拟 HTTP 回应。
- **工具类**：选择器、平台解析、错误处理等纯函数，确保覆盖率达到 80% 以上。

### 阶段 2：组件测试（2-3 人日）

- 针对 `MembershipStatusCard`、`UpgradePrompt` 等组件编写状态驱动测试：
  - 渲染免费用户、专业版、已过期、加载失败等状态文本与样式。【F:src/components/ui/membership-status-card.tsx†L64-L185】
  - 模拟点击刷新按钮触发 `onRefresh` 回调及错误提示。
  - 验证 `ProBadge` 不同尺寸的渲染。
- 使用 `Testing Library` 验证多语言内容，通过 mock `useTranslation` 返回不同语言字符串。

### 阶段 3：内容脚本与服务集成测试（3-4 人日）

- 结合 `ExportHandler` 与 `MessageSelectionManager`：
  - 验证选中消息为空、选中非法、导出目标为 Obsidian 时强制 Markdown 等逻辑。【F:src/content-scripts/handlers/export-handler.ts†L45-L125】
  - 使用 `msw` 模拟后台返回成功/失败响应，检测通知板行为。
- 对后台脚本的消息监听器进行测试，确保 `chrome.runtime.sendMessage` 调用的 payload 正确。
- 若存在存储/配置服务，使用 Vitest 的 `vi.mock()` 模拟 `chrome.storage` 行为。

### 阶段 4：端到端测试（按需 3-5 人日）

1. **Playwright 配置**：
   - 通过 `playwright.config.ts` 在 `beforeAll` 中调用 `wxt build --mode development`，将生成的扩展目录加载到 `chromium.launchPersistentContext`。
   - 创建测试用浏览器配置目录，复用 `.wxt/chrome-data` 或独立的临时目录，避免污染开发者本地数据。【F:DEVELOPMENT.md†L21-L59】
2. **测试场景**：
   - 安装扩展后在 ChatGPT 页面执行“导出选中消息”，验证下载成功提示。
   - 切换导出目标（Notion/Obsidian/SiYuan）检查 UI 更新。
   - 设置页修改模板并立即预览。
   - Firefox 上的回归：使用 Playwright 的 Firefox 引擎或 `web-ext run --headless` 结合断言日志。
3. **文档站**：使用 Playwright 对 `/`、`/getting-started/installation`、`/zh-cn` 等关键页面截图对比，验证导航链接可点击。

### 阶段 5：CI 集成与质量门槛

- 在 `.github/workflows/test.yml` 中配置矩阵：
  1. `pnpm install --frozen-lockfile`
  2. `pnpm lint` / `pnpm typecheck`
  3. `pnpm test -- --run`（单元+组件）
  4. `pnpm test:coverage`
  5. `pnpm test:e2e`（仅在主分支或 nightly 运行，避免 PR 阻塞）
  6. `pnpm --filter docs astro check`
- 设置最小覆盖率（例如 statements 80%、branches 70%），CI 未达标时失败。
- 输出测试报告到 GitHub Actions 的 Artifacts / Summary，便于追踪。

## 6. 目录组织与命名规范

- 建议在对应目录下新增 `__tests__` 文件夹或以 `.test.ts(x)` 命名，靠近被测文件：
  - `src/utils/__tests__/markdown.test.ts`
  - `src/services/__tests__/membership.test.ts`
  - `src/components/ui/__tests__/membership-status-card.test.tsx`
- 端到端测试统一放在 `e2e/` 目录，根据场景命名（如 `e2e/export-flow.spec.ts`）。
- 文档站测试可放置于 `docs/tests/`，利用 Astro 或 Playwright。

## 7. Mock 与测试数据策略

- **服务 Mock**：集中在 `tests/mocks/` 目录维护 `msw` handlers，按服务拆分。
- **翻译字典**：提供简化的 `en`/`zh` JSON，避免引用真实大字典。
- **浏览器 API**：通过 `vitest` 提供的 `vi.stubGlobal('chrome', mockChromeAPI)` 统一注入。
- **时间/UUID**：使用 `vi.useFakeTimers()`、`vi.spyOn(globalThis.crypto, 'randomUUID')` 控制随机性。

## 8. 文档站专项建议

1. **内容链接检查**：集成 `linkinator` 或 `astro check --link`（社区插件）验证外链有效性。
2. **代码示例测试**：针对重要 CLI 片段，可通过 `doctest` 脚本（例如 `pnpm run --filter docs docs:validate-examples`）解析 `mdx`，确保命令正确。
3. **国际化一致性**：编写脚本检查中英文目录结构对应关系，避免漏译。

## 9. 里程碑与验收指标

| 里程碑 | 目标                      | 验收标准                                                         |
| ------ | ------------------------- | ---------------------------------------------------------------- |
| M1     | 完成测试基础设施搭建      | `pnpm test` 可运行，迁移现有 Markdown 测试，覆盖率报告生成       |
| M2     | 单元/组件测试覆盖核心模块 | Markdown、服务、UI 关键分支覆盖率 ≥ 80%                          |
| M3     | 集成测试覆盖导出链路      | `ExportHandler`、背景消息流程、会员刷新流程的集成用例稳定运行    |
| M4     | 端到端测试上线            | Playwright 测试覆盖 Chrome 导出主 happy path，并在 CI 中定期运行 |
| M5     | 文档站测试纳入 CI         | `pnpm --filter docs astro check`、链接检查通过，并生成报告       |

## 10. 重构与测试顺序建议

- **优先补齐关键回归测试再动手重构**：对于准备调整的模块，先用单元或集成测试锁定现有行为，哪怕只覆盖主流程，也能为重构提供“安全网”。配合 `msw` 等工具，快速建立外部依赖的假数据。
- **以“小步提交”方式推进**：先提交测试与小规模重构，确认测试全部通过后再继续拆解复杂逻辑，避免一次性大改导致难以定位问题。
- **必要时进行“探索性 spike”**：如果历史代码缺乏结构、不易直接加测，可先创建实验性分支验证新设计，但最终合并前仍需补回测试，保证 CI 稳定。
- **保持覆盖率门槛**：重构前后比较覆盖率，确保核心分支不下降；必要时新增针对边界情况的测试，用来驱动逻辑拆分与接口调整。

## 11. 后续优化方向

- 引入视觉回归（Chromatic/Applitools）对 Options 页面进行截图比对。
- 将 Playwright 结果上报到 Slack/飞书，形成夜间回归。
- 对关键服务（会员、Notion）引入契约测试，确保接口 schema 改动被及时发现。
- 长期目标是将测试覆盖率提升至 85%+，并实现变更自动触发对应子系统的选择性测试。

---

该方案结合现有项目结构与依赖，给出了从基础设施到端到端的渐进式测试策略，可在不影响现有开发流程的前提下逐步提升质量保障能力。
