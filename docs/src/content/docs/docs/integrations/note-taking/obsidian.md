---
title: Obsidian Integration
description: Learn how to set up Chat2Note with Obsidian for local knowledge management.
---

# Obsidian Integration

Export your AI conversations directly to your Obsidian vault with Chat2Note's Obsidian integration.

## Prerequisites

- Obsidian installed on your computer
- An existing Obsidian vault
- Chat2Note browser extension installed
- Local obsidian:// URL handler enabled

## Setup Guide

### Step 1: Enable obsidian:// URLs

1. **Open Obsidian** on your computer
2. **Go to Settings** (Ctrl/Cmd + ,)
3. **Navigate to Files & Links** → **Obsidian URI handler**
4. **Enable "Allow obsidian:// URLs to open Obsidian"**
5. **Test by clicking** an obsidian:// link to ensure it works

### Step 2: Configure Chat2Note

1. **Open Chat2Note settings** in your browser
2. **Navigate to Integrations** → **Obsidian**
3. **Select your vault** from the dropdown (if multiple vaults)
4. **Choose default folder** for exported conversations
5. **Configure naming pattern** (optional)

### Step 3: Test the Integration

1. **Start a conversation** on any supported AI platform
2. **Click the Chat2Note export button**
3. **Select Obsidian** as the export target
4. **Click Export** to create the file in your vault

## Using the Integration

### Export a Conversation

1. **Have a conversation** on ChatGPT, Claude, DeepSeek, Gemini, or another supported platform (Kimi, Yuanbao, Doubao, Grok)
2. **Click the Chat2Note export button** that appears
3. **Choose Obsidian** as your export target
4. **Select format** (Markdown recommended for Obsidian)
5. **Click Export** - the file will open automatically in Obsidian

### File Organization

Chat2Note automatically organizes your exported conversations:

- **Default folder**: Chat2Note/ (configurable)
- **File naming**: `YYYY-MM-DD - Conversation Topic.md`
- **Subfolders**: Can organize by AI platform or date
- **Automatic naming**: Based on conversation content or first message

### YAML Frontmatter

Each exported file includes metadata in YAML frontmatter:

```yaml
---
source: ChatGPT
date: 2024-01-15
model: gpt-4
exported: 2024-01-15T10:30:00Z
tags:
  - ai-conversation
  - productivity
---
```

## Configuration Options

### Folder Settings

- **Default vault folder**: Choose where conversations are saved
- **Create subfolders**: Organize by platform, date, or topic
- **Custom folder path**: Use your preferred structure

### File Naming

- **Date prefix**: `YYYY-MM-DD` format
- **Topic-based naming**: Extracted from conversation content
- **Custom template**: Use your own naming pattern
- **Avoid conflicts**: Automatic suffix for duplicate names

### Content Options

- **Include metadata**: Add YAML frontmatter
- **Code block formatting**: Preserve syntax highlighting
- **Link preservation**: Keep markdown links intact
- **Image handling**: Reference or embed images

## Best Practices

### Vault Organization

- **Create dedicated folder** for AI conversations
- **Use consistent naming** patterns
- **Add relevant tags** for easy discovery
- **Create MOCs** (Maps of Content) for related topics

### Workflow Integration

- **Link conversations** to your existing notes
- **Use Obsidian's graph view** to see connections
- **Create templates** for consistent formatting
- **Set up hotkeys** for quick access

### Content Enhancement

- **Add your own annotations** to exported conversations
- **Create summary notes** with key insights
- **Link related concepts** across conversations
- **Use Dataview** for dynamic content queries

## Advanced Features

### Custom Templates

Create custom templates for exported conversations:

1. **Create a template file** in your Obsidian templates folder
2. **Include variables** like `{{source}}`, `{{date}}`, `{{title}}`
3. **Select the template** in Chat2Note settings
4. **Apply formatting** automatically to all exports

### Batch Processing

Export multiple conversations efficiently:

1. **Select multiple conversations** from chat history
2. **Choose batch export** option
3. **Configure settings** for the batch
4. **Export all** to create multiple files

### Link Preservation

Chat2Note preserves and enhances links:

- **Internal links**: Convert to Obsidian format
- **External links**: Keep original URLs
- **Image references**: Update for local paths
- **Cross-conversation links**: Automatic linking between related conversations

## Troubleshooting

### Common Issues

**"obsidian:// URLs not working"**

- Ensure Obsidian is running
- Check that URI handler is enabled in settings
- Try opening obsidian:// directly first

**"File not created"**

- Verify vault path is correct
- Check folder permissions
- Ensure Obsidian has write access

**"File opens in wrong app"**

- Set Obsidian as default for .md files
- Check browser protocol handler settings
- Clear browser cache and try again

**"Formatting issues"**

- Use Markdown format for best compatibility
- Check custom template syntax
- Verify special characters are properly encoded

### Need Help?

If you encounter issues:

1. **Check Obsidian settings** and ensure URI handler is enabled
2. **Verify folder permissions** in your vault
3. **Test with a simple export** first
4. **Check our GitHub issues** for known problems

## Example Workflow

1. **Have a productive conversation** with ChatGPT about a project
2. **Export to Obsidian** with one click
3. **Add personal notes** and action items
4. **Link to project notes** and related conversations
5. **Use the graph view** to discover connections
6. **Search across all conversations** for specific topics

## Privacy & Security

- **All files stored locally** in your Obsidian vault
- **No cloud dependencies** or external services
- **Full control** over your data and organization
- **Encrypted storage** if your vault is encrypted

Your AI conversations are now seamlessly integrated into your local knowledge management system with Obsidian!
