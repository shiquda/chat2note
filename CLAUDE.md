# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Chat2Note is a privacy-first browser extension that extracts ChatGPT conversations and exports them to multiple targets. Built with WXT framework, React, and TypeScript, it supports local file downloads, Notion database integration, and clipboard copying with complete local processing and no external data transmission.

## Technology Stack

- **Framework**: WXT (Web Extension Toolkit) - modern extension development framework
- **UI**: React 19.1.1 + TypeScript 5.9.2 with TailwindCSS for styling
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

# Development (Firefox) - use this for Firefox testing
pnpm dev:firefox

# Build for production
pnpm build

# Build Firefox version
pnpm build:firefox

# Create distributable packages
pnpm zip          # Chrome
pnpm zip:firefox   # Firefox

# Type checking
pnpm compile
```

### Firefox Development Notes
- Use `pnpm dev:firefox` for Firefox development
- WXT dev mode has issues with Firefox, so use `pnpm build:firefox` for testing
- Extension builds to `.output/firefox-mv2/` directory

## Architecture Overview

### Core Components

**Content Script (`entrypoints/content.ts`)**
- Injects export button into ChatGPT pages
- Handles DOM parsing via ChatGPTParser
- Communicates with background script for file downloads

**Background Script (`entrypoints/background.ts`)**
- Central coordinator for all extension operations
- Manages context menus and configuration initialization
- Handles cross-component communication
- Orchestrates export operations to multiple targets

**ChatGPT Parser (`src/content-scripts/parsers/chatgpt.ts`)**
- Core DOM parsing logic for ChatGPT conversations
- Uses specific selectors: `article[data-testid^="conversation-turn-"]`
- Extracts user/assistant roles via `data-message-author-role` attribute
- Handles Chinese text preservation and code block formatting

**Export Service (`src/services/export.ts`)**
- Multi-format export (Markdown, JSON, TXT)
- Multi-target support (local files, Notion, clipboard)
- File handling and download management

**Notion Service (`src/services/notion.ts`)**
- Custom Notion client implementation
- Database schema detection and validation
- Markdown to Notion blocks conversion
- Secure token management with encryption

**Popup UI (`entrypoints/popup/App.tsx`)**
- React-based extension interface
- Export configuration and status feedback
- Access to options page and documentation

### Data Flow
1. Content script detects ChatGPT page and injects export button
2. User clicks button → ChatGPTParser extracts conversation data
3. Data sent to background script → routed to appropriate export service
4. Export service handles target-specific operations (local/Notion/clipboard)
5. User receives feedback on export status and result

## Key Technical Details

### DOM Parsing Strategy
- **Conversation turns**: `article[data-testid^="conversation-turn-"]`
- **Message roles**: `data-message-author-role="user"` or `data-message-author-role="assistant"`
- **Message content**: `.whitespace-pre-wrap, .markdown, .prose` selectors
- **Chinese text handling**: Preserves CJK characters during text extraction

### Cross-Browser Compatibility
- Firefox: Manifest V2, uses `browser` API namespace
- Chrome: Manifest V3, uses `chrome` API namespace
- Automatic detection: `globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome`

### File Handling
- Downloads use `chrome.downloads.download` API
- Filename sanitization removes filesystem-invalid characters only
- Supports Chinese characters in filenames
- Blob-based file generation for Markdown content

## Current Limitations

- Only supports ChatGPT (chat.openai.com, chatgpt.com)
- Single conversation export (no batch processing)
- No error recovery for partial DOM extraction
- Limited rich media support (images, LaTeX formulas not preserved)
- No automatic backup or sync functionality

## Extension Permissions
- `downloads`: File download capability
- `activeTab`: Access to current tab content
- `scripting`: Content script injection
- `contextMenus`: Right-click menu functionality
- `storage`: Local configuration persistence
- `clipboardWrite`: Clipboard export functionality
- Host permissions for ChatGPT domains and Notion API

## Debugging Tips

1. **Content script debugging**: Use browser console on ChatGPT pages
2. **Background script debugging**: Use extension's background page console
3. **DOM parsing issues**: Check console for "Chat2Note:" log messages
4. **Firefox testing**: Always build with `pnpm build:firefox` and load manually
5. **Configuration issues**: Check options page for proper setup
6. **Notion integration**: Verify API token and database connectivity

## Configuration Management

- Uses `src/config/storage.ts` for persistent configuration
- Default configurations in `src/config/defaults.ts`
- Notion tokens encrypted using `crypto-js`
- Export preferences stored locally and synced via browser storage