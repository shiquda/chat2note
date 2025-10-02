# i18n 工作流优化总结

## 已完成的优化

### 1. 代码规范化

- ✅ 统一使用 `t()` 函数而非 `translate()`
  - 修改了 `entrypoints/popup/App.tsx`
  - 修改了 `entrypoints/options/Options.tsx`
- ✅ 修复了硬编码的英文文本
  - `Options.tsx` 中的 export scope 选项现已使用 i18n

### 2. 检查脚本（`scripts/check-i18n.ts`）

**功能：**

- 扫描代码库，提取所有使用的 i18n 键
- 验证所有使用的键在英文语言包中存在
- 检查所有语言包的完整性
- 识别未使用的翻译键

**使用方法：**

```bash
pnpm i18n:check
```

**检测模式：**

- 支持 `t('key')` 和 `translate('key')`
- 支持单引号、双引号和反引号
- 扫描 `src/` 和 `entrypoints/` 目录下的所有 TS/TSX/JS/JSX 文件

### 3. 翻译脚本（`scripts/translate-i18n.ts`）

**功能：**

- 为新语言生成翻译模板
- 创建 AI 翻译提示词
- 保留占位符和特殊字符
- 支持批量翻译所有语言

**使用方法：**

```bash
# 翻译单个语言
pnpm i18n:translate fr

# 翻译所有语言
pnpm i18n:translate all

# 查看帮助
pnpm i18n:translate
```

**支持的语言：**

- `zh_CN` - 简体中文（已完成）
- `fr` - 法语（模板已创建）

### 4. 法语支持

- ✅ 创建了法语翻译骨架 `public/_locales/fr/messages.json`
- ✅ 包含所有 132 个翻译键
- ⚠️ 需要使用 AI 完成实际翻译（见下文工作流程）

### 5. 文档

- ✅ 创建了 `scripts/README.md` 详细文档
  - 脚本使用说明
  - 添加新语言的步骤
  - 翻译指南和最佳实践
  - 故障排除

## 翻译完整性状态

```
✅ 代码中使用的键：130/132 已定义
⚠️  未使用的键：2 个（settings, language_settings_description）
✅ zh_CN：132/132 完整
⚠️  fr：132/132 骨架已创建，待翻译
```

## 法语翻译工作流程

### 步骤 1：生成翻译提示词

```bash
pnpm i18n:translate fr
```

脚本会输出一个完整的提示词，包含：

- 翻译指南
- 需要保留的内容（占位符、技术术语等）
- 英文源文本 JSON
- 输出格式要求

### 步骤 2：使用 AI 翻译

1. 复制脚本输出的提示词
2. 提供给 Claude/ChatGPT/DeepSeek
3. 获取翻译后的 JSON

### 步骤 3：保存翻译

1. 复制 AI 返回的 JSON
2. 保存到 `public/_locales/fr/messages.json`
3. 确保 JSON 格式正确

### 步骤 4：验证

```bash
pnpm i18n:check
```

应该看到：

```
✅ fr: Perfect match (132 keys)
```

### 步骤 5：在 UI 中添加法语选项

修改以下文件以支持法语选择：

**`src/i18n/language-manager.ts`**

```typescript
export const SUPPORTED_LOCALES = ['en', 'zh_CN', 'fr'] as const

export function getEffectiveLocale(preference: LanguagePreference): string {
  if (preference === 'auto') {
    const browserLang = getBrowserLanguage()
    if (browserLang.startsWith('zh')) return 'zh_CN'
    if (browserLang.startsWith('fr')) return 'fr'
    return 'en'
  }
  return preference
}
```

**`entrypoints/options/Options.tsx`**

```typescript
const LANGUAGE_CHOICES = [
  // ... 现有选项
  {
    value: 'fr',
    get label() {
      return t('language_fr')
    },
    get description() {
      return t('language_fr_desc')
    },
    Icon: Globe,
  },
]
```

**`public/_locales/en/messages.json`**

```json
{
  "language_fr": {
    "message": "Français",
    "description": "French language option"
  },
  "language_fr_desc": {
    "message": "Afficher l'interface en français",
    "description": "French language description"
  }
}
```

## 添加其他新语言

### 1. 在翻译脚本中注册

编辑 `scripts/translate-i18n.ts`：

```typescript
const LANGUAGES = {
  zh_CN: { name: 'Simplified Chinese', nativeName: '简体中文' },
  fr: { name: 'French', nativeName: 'Français' },
  de: { name: 'German', nativeName: 'Deutsch' }, // 新增
  ja: { name: 'Japanese', nativeName: '日本語' }, // 新增
}
```

### 2. 生成并翻译

```bash
pnpm i18n:translate de
pnpm i18n:translate ja
```

### 3. 在代码中注册（参考上述法语步骤）

## 维护建议

1. **添加新键时**：
   - 先在 `public/_locales/en/messages.json` 添加
   - 使用 `pnpm i18n:translate all` 更新所有语言
   - 运行 `pnpm i18n:check` 验证

2. **定期清理**：
   - 检查未使用的键
   - 决定是否保留或删除

3. **代码审查**：
   - 确保所有文本都使用 i18n
   - 统一使用 `t()` 函数
   - 避免硬编码文本

## 性能优化

- 使用 getter 函数实现动态翻译（已实现）
- 翻译缓存在 i18n 模块中
- 语言切换时自动重新加载

## 已知限制

- 检查脚本只能检测简单的函数调用模式
- 不支持动态键名（如 `t(variableKey)`）
- 需要手动维护 description 字段

## 参考资料

- [Web Extensions i18n API](https://developer.chrome.com/docs/extensions/reference/i18n/)
- [Firefox i18n API](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/i18n)
- [项目 i18n README](../src/i18n/README.md)
