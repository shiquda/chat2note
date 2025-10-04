---
title: Supported Platforms
description: Learn which AI chat platforms are supported by Chat2Note.
---

# Supported Platforms

Chat2Note currently supports the following AI chat platforms. Each platform has been carefully tested to ensure reliable conversation extraction.

## ChatGPT

**URLs:**

- `https://chat.openai.com`
- `https://chatgpt.com`

**Extraction Method:** DOM-based parsing

**Features:**

- ✅ Full conversation history
- ✅ User and assistant messages
- ✅ Code blocks with syntax highlighting
- ✅ Markdown formatting
- ✅ Message timestamps
- ⚠️ Images not fully preserved

**Notes:**

- Works with both free and ChatGPT Plus accounts
- Supports conversations of any length
- Preserves formatting including lists, tables, and code

## Claude

**URL:** `https://claude.ai`

**Extraction Method:** API-based parsing

**Features:**

- ✅ Full conversation history
- ✅ User and assistant messages
- ✅ Markdown formatting
- ✅ Code blocks
- ✅ Message timestamps
- ✅ Conversation metadata

**Notes:**

- More reliable than DOM parsing
- Extracts structured data directly from Claude's API
- Supports all Claude models (Sonnet, Opus, Haiku)

## DeepSeek

**URL:** `https://chat.deepseek.com`

**Extraction Method:** API-based parsing

**Features:**

- ✅ Full conversation history
- ✅ User and assistant messages
- ✅ Code blocks
- ✅ Markdown formatting
- ✅ Message timestamps

**Notes:**

- Uses DeepSeek's internal API
- Reliable extraction for all conversation types

## Gemini

**URL:** `https://gemini.google.com`

**Extraction Method:** DOM-based parsing with HTML-to-Markdown conversion

**Features:**

- ✅ Full conversation history
- ✅ User and assistant messages
- ✅ Rich content conversion
- ✅ Code blocks
- ⚠️ LaTeX formulas may have issues

**Notes:**

- Converts HTML content to Markdown
- Preserves most formatting elements
- May require manual adjustment for complex mathematical formulas

## Platform Comparison

| Feature           | ChatGPT | Claude    | DeepSeek | Gemini |
| ----------------- | ------- | --------- | -------- | ------ |
| Extraction Method | DOM     | API       | API      | DOM    |
| Code Blocks       | ✅      | ✅        | ✅       | ✅     |
| Markdown          | ✅      | ✅        | ✅       | ✅     |
| Images            | ⚠️      | ❌        | ❌       | ⚠️     |
| LaTeX             | ✅      | ✅        | ✅       | ⚠️     |
| Reliability       | High    | Very High | High     | Medium |

## Coming Soon

We're working on adding support for more platforms:

- **Perplexity AI**
- **Anthropic API**
- **Other AI chat platforms**

Want to request a platform? [Open an issue on GitHub](https://github.com/Chat2Note/issues)!

## Technical Details

### DOM-Based Parsing

Platforms like ChatGPT and Gemini use DOM parsing, which:

- Extracts content directly from the page structure
- More susceptible to UI changes
- May have minor formatting differences

### API-Based Parsing

Platforms like Claude and DeepSeek use API parsing, which:

- Accesses conversation data via internal APIs
- More reliable and consistent
- Better structured data extraction

## Browser Compatibility

All supported platforms work with:

- ✅ Chrome (recommended)
- ✅ Edge
- ✅ Brave
- ✅ Firefox
- ✅ Other Chromium-based browsers

## Need Help?

If you encounter issues with a specific platform:

1. Check our [troubleshooting guide](/troubleshooting/common-issues)
2. Review [browser compatibility](/troubleshooting/browser-compatibility)
3. Report bugs on [GitHub Issues](https://github.com/Chat2Note/issues)
