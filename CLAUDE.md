# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Chat2Note is a privacy-first browser extension that extracts AI chat conversations and exports them to multiple targets. Built with WXT framework, React, and TypeScript, it supports local file downloads, Notion database integration, Obsidian vault integration, and clipboard copying with complete local processing and no external data transmission. Currently supports ChatGPT, Claude, DeepSeek, Gemini, Kimi, 豆包(Doubao), 元宝(Yuanbao), and Grok platforms.

## Technology Stack

- **Framework**: WXT (Web Extension Toolkit) - modern extension development framework
- **UI**: React 19.1.1 + TypeScript 5.9.2
- **Icons**: Tabler Icons React 3.35.0 (with custom Obsidian icon)
- **Internationalization**: Web Extensions i18n API (Chrome & Firefox compatible)
- **Target**: Manifest V3 (Chrome) + Manifest V2 (Firefox compatibility)
- **Build**: Vite (built into WXT)
- **Package Manager**: pnpm
- **Key Dependencies**:
  - `@tryfabric/martian` - Markdown to Notion blocks conversion
  - `crypto-js` - Token encryption for secure storage

## Development Commands

### Essential Commands

```bash
# Development (Chrome)
pnpm dev

# Development with data persistence (recommended for daily development)
pnpm dev:persist

# Development (Firefox)
pnpm dev:firefox

# Development (Firefox) with data persistence
pnpm dev:firefox:persist

# Build for production
pnpm build

# Build Firefox version
pnpm build:firefox

# Create distributable packages
pnpm zip          # Chrome
pnpm zip:firefox   # Firefox

# Type checking and code quality
pnpm compile      # TypeScript type checking
pnpm lint         # Run ESLint
pnpm lint:fix     # Run ESLint with auto-fix
pnpm format       # Format code with Prettier
pnpm format:check # Check code formatting

# Testing
pnpm test         # Run all tests
pnpm test:watch   # Run tests in watch mode
pnpm test:ui      # Run tests with UI interface
pnpm test:coverage # Run tests with coverage report

# Internationalization tools
pnpm i18n:check     # Validate i18n translation files
pnpm i18n:translate # Auto-translate missing keys
```

### Development Notes

- **Data Persistence**: Use `pnpm dev:persist` to maintain login states and extension configuration across development sessions
- **Firefox Development**: WXT dev mode has issues with Firefox, so use `pnpm build:firefox` for testing
- **Extension builds to**: `.output/chrome-mv3/` or `.output/firefox-mv2/` directories
- **Browser data stored in**: `.wxt/chrome-data/` or `.wxt/firefox-profile/` (ignored by git)

## Architecture Overview

### Core Components

**Content Script (`entrypoints/content.ts`)**

- Injects export button into AI chat pages (ChatGPT, DeepSeek)
- Detects supported platforms and initializes appropriate parsers
- Handles user interactions and communicates with background script

**Background Script (`entrypoints/background.ts`)**

- Central coordinator for all extension operations
- Manages context menus, configuration initialization, and cross-component communication
- Orchestrates export operations to multiple targets
- Handles browser compatibility (Chrome/Firefox API differences)

**Parser System (`src/content-scripts/parsers/`)**

- **Base Parser (`base.ts`)**: Abstract interface for platform parsers
- **Parser Factory (`factory.ts`)**: Creates appropriate parser instances
- **Parser Registry (`registry.ts`)**: Manages available parsers
- **ChatGPT Parser (`chatgpt.ts`)**: DOM-based parsing for ChatGPT
- **Claude Parser (`claude.ts`)**: API-based parsing for Claude
- **DeepSeek Parser (`deepseek.ts`)**: API-based parsing for DeepSeek
- **Gemini Parser (`gemini.ts`)**: DOM-based parsing with HTML-to-Markdown conversion
- **Kimi Parser (`kimi.ts`)**: API-based parsing for Kimi
- **Doubao Parser (`doubao.ts`)**: API-based parsing for 豆包
- **Yuanbao Parser (`yuanbao.ts`)**: API-based parsing for 元宝
- **Grok Parser (`grok.ts`)**: API-based parsing for Grok

**Export Service (`src/services/export.ts`)**

- Multi-format export (Markdown, JSON, TXT)
- Multi-target support (local files, Notion, Obsidian, clipboard)
- File handling, download management, and error handling

**Notion Service (`src/services/notion.ts`)**

- Custom Notion client implementation
- Database schema detection and validation
- Markdown to Notion blocks conversion using `@tryfabric/martian`
- Secure token management with encryption

**Obsidian Service (`src/services/obsidian.ts`)**

- Obsidian vault integration via URI scheme
- Automatic file creation in specified vault folder
- YAML frontmatter generation for metadata
- File name sanitization and path normalization

**Notification System (`src/services/notification-board.ts`)**

- Unified notification management across all components
- Coordinates UI feedback and status updates

**Membership Service (`src/services/membership.ts`)**

- FOSSBilling API integration for premium features
- Subscription status validation and management
- Client profile and order tracking
- Cross-component permission checking

**Configuration System (`src/config/`)**

- **Storage (`storage.ts`)**: Configuration persistence and validation
- **Defaults (`defaults.ts`)**: Default configuration constants
- **Serializer (`serializer.ts`)**: Configuration serialization/deserialization

**Internationalization System (`src/i18n/`)**

- **Core (`index.ts`)**: Browser-compatible i18n API wrapper (Chrome & Firefox)
- **React Integration (`react.tsx`)**: React hooks (`useTranslation`, `useLocale`) and components
- **Types (`types.ts`)**: TypeScript type definitions for type safety
- **Locales (`public/_locales/`)**: Translation files for supported languages (en, zh_CN)

**UI Components**

- **Popup (`entrypoints/popup/App.tsx`)**: Main extension interface
- **Options (`entrypoints/options/Options.tsx`)**: Configuration settings page
- **Export Button (`src/content-scripts/ui/export-button.ts`)**: Floating button injected into chat pages
- **Preview Card (`src/content-scripts/ui/preview-card.ts`)**: Modal for message selection preview
- **Selection Manager (`src/content-scripts/ui/selection-manager.ts`)**: Manages message selection state
- **Membership Status Card (`src/components/ui/membership-status-card.tsx`)**: Displays membership status and upgrade prompts
- **Upgrade Prompt (`src/components/ui/upgrade-prompt.tsx`)**: UI component for membership upgrade flow

### Data Flow

1. Content script detects supported platform and injects export button
2. User clicks button → Platform-specific parser extracts conversation data
3. Data sent to background script → routed to appropriate export service
4. Export service handles target-specific operations (local/Notion/clipboard)
5. User receives feedback on export status and result via notification system

## Key Technical Details

### Multi-Platform Support

- **ChatGPT**: DOM parsing at `chat.openai.com` and `chatgpt.com`
- **Claude**: API-based parsing at `claude.ai` with conversation UUID extraction
- **DeepSeek**: API-based parsing at `chat.deepseek.com`
- **Gemini**: DOM parsing at `gemini.google.com` with HTML-to-Markdown conversion
- **Kimi**: API-based parsing at `kimi.com` and `www.kimi.com`
- **豆包(Doubao)**: API-based parsing at `doubao.com` and `www.doubao.com`
- **元宝(Yuanbao)**: API-based parsing at `yuanbao.tencent.com`
- **Grok**: API-based parsing at `grok.com` and `www.grok.com`
- **Extensible**: Factory pattern enables easy addition of new platforms

### DOM Parsing Strategy (ChatGPT & Gemini)

- **Conversation turns**: `article[data-testid^="conversation-turn-"]` (ChatGPT)
- **Message roles**: `data-message-author-role="user"` or `data-message-author-role="assistant"`
- **Message content**: `.whitespace-pre-wrap, .markdown, .prose` selectors
- **Chinese text handling**: Preserves CJK characters during text extraction
- **HTML to Markdown**: Gemini uses custom HTML-to-Markdown converter for rich content

### API-Based Parsing Strategy (Claude & DeepSeek)

- **Claude**: Extracts conversation UUID from URL, fetches via internal API
- **DeepSeek**: Uses platform's API endpoints for conversation data
- **Advantages**: More reliable than DOM parsing, better structured data

### Cross-Browser Compatibility

- **Firefox**: Manifest V2, uses `browser` API namespace
- **Chrome**: Manifest V3, uses `chrome` API namespace
- **Automatic detection**: `globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome`

### Export Formats and Targets

- **Formats**: Markdown (full formatting), JSON (structured), TXT (plain text)
- **Targets**: Local files, Notion databases, Obsidian vaults, clipboard
- **File Handling**: Blob-based generation, Chinese filename support
- **Obsidian Integration**: URI scheme for vault access, YAML frontmatter support

### Security Features

- Notion API tokens encrypted with `crypto-js`
- No external data transmission - all processing local
- Secure storage for configuration and credentials

### Message Selection and Scoped Export

- **Scope Options**: Export all messages, selected messages, or filtered by role
- **Selection Manager**: Tracks which messages to include in export
- **Preview Card**: Modal interface for reviewing selection before export
- **Dynamic Updates**: Selection state synchronized across UI components

### Markdown Template Customization

- **Conversation Template (`markdownTemplate`)**: Controls overall structure with placeholders like `{{title}}`, `{{messages}}`, `{{metadata}}`
- **Message Template (`messageTemplate`)**: Controls individual message rendering with placeholders like `{{role}}`, `{{content}}`, `{{timestamp}}`
- **Real-time Preview**: Live preview of template changes in options page
- **Fallback Support**: Automatic fallback to default templates when custom ones are empty
- **Metadata Support**: Configurable metadata inclusion with YAML frontmatter

### Membership System

- **FOSSBilling Integration**: Uses external membership API for premium features
- **Subscription Validation**: Real-time checking of membership status and expiry
- **Feature Gating**: Premium features restricted to active members
- **Cross-component Permissions**: Unified permission checking across all extension components

## Current Limitations

- Single conversation export (no batch processing)
- No error recovery for partial DOM extraction
- Limited rich media support (images not fully preserved, LaTeX formulas may have issues)
- No automatic backup or sync functionality
- Limited test coverage (unit and integration tests only, no e2e tests)

## Extension Permissions

- `downloads`: File download capability
- `activeTab`: Access to current tab content
- `scripting`: Content script injection
- `contextMenus`: Right-click menu functionality
- `storage`: Local configuration persistence
- `clipboardWrite`: Clipboard export functionality
- Host permissions for supported chat platforms and Notion API

## Debugging Tips

1. **Content script debugging**: Use browser console on chat platform pages
2. **Background script debugging**: Use extension's background page console
3. **DOM parsing issues**: Check console for "Chat2Note:" log messages
4. **Firefox testing**: Always build with `pnpm build:firefox` and load manually
5. **Configuration issues**: Check options page for proper setup
6. **Notion integration**: Verify API token and database connectivity
7. **Data persistence**: Use `pnpm dev:persist` to maintain state across sessions

## Configuration Management

- **Storage**: `src/config/storage.ts` for persistent configuration
- **Defaults**: `src/config/defaults.ts` for default configuration constants
- **Security**: Notion tokens encrypted using `crypto-js`
- **Sync**: Export preferences stored locally and synced via browser storage

## Code Quality and Maintenance

- **TypeScript**: Full type coverage throughout the codebase
- **ESLint**: Code linting with React and TypeScript rules
- **Prettier**: Code formatting with consistent style
- **Husky**: Git hooks for pre-commit quality checks
- **Lint-staged**: Staged file linting and formatting
- **Vitest**: Testing framework with coverage reporting
- **Coverage Requirements**: Minimum 60% coverage for lines, functions, branches, and statements

## Development Workflow

### Before Committing

1. Run `pnpm lint:fix` to fix any linting issues
2. Run `pnpm format` to ensure consistent formatting
3. Run `pnpm compile` to check for TypeScript errors
4. Run `pnpm test` to ensure all tests pass
5. Run `pnpm test:coverage` to check coverage requirements
6. Test functionality in both Chrome and Firefox if applicable

### Adding New Platforms

1. Create new parser in `src/content-scripts/parsers/` extending `BaseParser`
2. Register parser in `ParserRegistry`
3. Add platform detection logic in content script
4. Update configuration defaults if needed
5. Add appropriate host permissions in `wxt.config.ts`

### Testing New Features

1. Use `pnpm dev:persist` for Chrome development with state persistence
2. Use `pnpm dev:firefox:persist` for Firefox development
3. Test export functionality across all supported formats
4. Verify cross-browser compatibility
5. Check error handling and user feedback
6. Run tests with `pnpm test:watch` during development
7. Ensure coverage requirements are met with `pnpm test:coverage`

## Internationalization (i18n)

Chat2Note uses the Web Extensions i18n API for multi-language support, fully compatible with both Chrome and Firefox.

### Architecture

- **Translation files**: `public/_locales/{locale}/messages.json` (Web Extensions standard format)
- **Supported languages**: English (en), Simplified Chinese (zh_CN), French (fr), German (de), Spanish (es), Portuguese (pt), Japanese (ja), Korean (ko)
- **Core module**: `src/i18n/index.ts` - Browser-compatible API wrapper
- **React hooks**: `src/i18n/react.tsx` - `useTranslation()`, `useLocale()`
- **Automatic detection**: Uses browser language settings
- **Language Manager**: `src/i18n/language-manager.ts` - User preference management with auto-reload

### Usage Examples

**In React components:**

```tsx
import { useTranslation } from '../../src/i18n/react'

function MyComponent() {
  const t = useTranslation()
  return <h1>{t('app_name')}</h1>
}
```

**In non-React code:**

```typescript
import t from '../src/i18n'

const title = t('app_name')
const message = t('notification_export_success', ['Local file', 'Markdown'])
```

**Dynamic constants with getters:**

```typescript
export const EXPORT_TARGETS = [
  {
    type: 'local',
    get label() {
      return t('target_local')
    }, // Dynamically gets translation
    icon: FileDown,
  },
]
```

### Adding New Translations

1. Add key to `public/_locales/en/messages.json`
2. Add translations to other locale files (`zh_CN`, `fr`, `de`)
3. Use `pnpm i18n:check` to validate translation completeness
4. Use `pnpm i18n:translate` to auto-translate missing keys
5. Use in code: `t('my_key')`

### With Placeholders

```json
{
  "notification_export_success": {
    "message": "Exported to $TARGET$ ($FORMAT$)",
    "placeholders": {
      "target": { "content": "$1" },
      "format": { "content": "$2" }
    }
  }
}
```

Usage: `t('notification_export_success', ['Local file', 'Markdown'])`

For more details, see `src/i18n/README.md`.

- 在为除了英语以外的语言提供i18n支持的时候，使用pnpm i18n:translate all 而不是手动更新
