---
title: Note-Taking Platform Integrations
description: Export your AI conversations to popular note-taking platforms.
---

# Note-Taking Platform Integrations

Chat2Note allows you to export AI conversations directly to your favorite note-taking platforms, creating a seamless workflow for knowledge management.

## Supported Platforms

### Notion

**Description:** Export conversations as structured pages in your Notion databases

**Features:**

- ✅ Create new pages in existing databases
- ✅ Automatic database schema detection
- ✅ Markdown to Notion blocks conversion
- ✅ Conversation metadata and timestamps
- ✅ Secure token storage

**Setup Required:**

- Notion account
- Database ID
- API integration token

**Learn More:** [Notion Setup Guide](notion)

### Obsidian

**Description:** Save conversations as Markdown files in your Obsidian vault

**Features:**

- ✅ Direct vault integration via URI scheme
- ✅ Automatic file creation in specified folders
- ✅ YAML frontmatter for metadata
- ✅ File name sanitization and path normalization
- ✅ Preserves Markdown formatting

**Setup Required:**

- Obsidian installed on your computer
- Local obsidian:// URL handler enabled

**Learn More:** [Obsidian Setup Guide](obsidian)

### Local Files

**Description:** Download conversations as files to your computer

**Features:**

- ✅ Multiple formats: Markdown, JSON, TXT
- ✅ Automatic file downloads
- ✅ Chinese filename support
- ✅ Organized by date and conversation
- ✅ No setup required

**Supported Formats:**

- **Markdown** - Full formatting preserved
- **JSON** - Structured data format
- **TXT** - Plain text export

### Clipboard

**Description:** Copy formatted conversations to your clipboard

**Features:**

- ✅ Instant copy-paste functionality
- ✅ Preserves formatting
- ✅ Works with any application
- ✅ No setup required
- ✅ Perfect for quick sharing

**Use Cases:**

- Paste into email clients
- Share in messaging apps
- Import into other tools
- Quick content sharing

## Comparison

| Platform    | Setup Required | Formats Supported | Offline Access | Collaboration |
| ----------- | -------------- | ----------------- | -------------- | ------------- |
| Notion      | Yes            | Markdown, JSON    | No             | ✅            |
| Obsidian    | Minimal        | Markdown          | ✅             | ✅ (via sync) |
| Local Files | No             | All formats       | ✅             | Manual        |
| Clipboard   | No             | All formats       | ✅             | Manual        |

## Choosing the Right Platform

### For Personal Knowledge Management

- **Obsidian** - Best for local, offline-first workflows
- **Local Files** - Simple and universal compatibility

### For Team Collaboration

- **Notion** - Excellent for sharing and collaboration
- **Clipboard** - Quick sharing with team members

### For Quick Access

- **Clipboard** - Instant copy-paste functionality
- **Local Files** - Download and organize as needed

### For Advanced Workflows

- **Notion** - Database integration and automation
- **Obsidian** - Linking and graph views

## Getting Started

1. **Choose your target platform** based on your workflow needs
2. **Follow the setup guide** for your chosen platform
3. **Export your first conversation** to test the integration
4. **Organize your exported content** for easy retrieval

## Security & Privacy

- All processing happens locally in your browser
- API tokens are encrypted when stored
- No data is sent to external servers
- Your conversations remain private and secure
