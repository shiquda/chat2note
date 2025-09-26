# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Chat2Note is a browser extension that extracts ChatGPT conversations and exports them as Markdown files. Built with WXT framework, React, and TypeScript, it focuses on privacy-first local processing with no external data transmission.

## Technology Stack

- **Framework**: WXT (Web Extension Toolkit) - modern extension development framework
- **UI**: React + TypeScript with TailwindCSS for styling
- **Target**: Manifest V3 (Chrome) + Manifest V2 (Firefox compatibility)
- **Build**: Vite (built into WXT)
- **Package Manager**: pnpm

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
- Processes conversation data from content script
- Generates Markdown format
- Handles file downloads via `chrome.downloads` API

**ChatGPT Parser (`src/content-scripts/parsers/chatgpt.ts`)**
- Core DOM parsing logic for ChatGPT conversations
- Uses specific selectors: `article[data-testid^="conversation-turn-"]`
- Extracts user/assistant roles via `data-message-author-role` attribute
- Handles Chinese text preservation and code block formatting

**Popup UI (`entrypoints/popup/App.tsx`)**
- React-based extension interface
- Provides export functionality and status feedback

### Data Flow
1. Content script detects ChatGPT page and injects export button
2. User clicks button → ChatGPTParser extracts conversation data
3. Data sent to background script as ChatConversation object
4. Background script generates Markdown and triggers download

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
- Local download only (no cloud integration yet)
- No error recovery for partial DOM extraction

## Extension Permissions
- `downloads`: File download capability
- `activeTab`: Access to current tab content
- `scripting`: Content script injection
- Host permissions for ChatGPT domains

## Debugging Tips

1. **Content script debugging**: Use browser console on ChatGPT pages
2. **Background script debugging**: Use extension's background page console
3. **DOM parsing issues**: Check console for "Chat2Note:" log messages
4. **Firefox testing**: Always build with `pnpm build:firefox` and load manually