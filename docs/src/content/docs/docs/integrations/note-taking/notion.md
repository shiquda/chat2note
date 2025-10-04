---
title: Notion Integration
description: Learn how to set up Chat2Note with Notion for seamless conversation export.
---

# Notion Integration

Export your AI conversations directly to Notion databases with Chat2Note's Notion integration.

## Prerequisites

- Notion account (free or paid)
- Existing Notion database for conversations
- Chat2Note browser extension installed

## Setup Guide

### Step 1: Create a Notion Database

1. **Open Notion** and create a new database
2. **Choose database properties** that work for your workflow:
   - **Title** (required) - Conversation topic or summary
   - **Date** - Conversation date
   - **Select** - AI platform (ChatGPT, Claude, etc.)
   - **Text** - Key topics or tags
   - **Checkbox** - Exported status

3. **Copy the Database ID** from the URL:
   - URL format: `https://www.notion.so/your-workspace/{DATABASE_ID}?v=...`
   - The Database ID is the long string of characters

### Step 2: Generate an API Token

1. **Go to Notion Integrations** at [notion.so/create-integration](https://www.notion.so/create-integration)
2. **Create a new integration**:
   - **Name**: Chat2Note Extension
   - **Type**: Internal
   - **Capabilities**: Read content, Update content, Insert content

3. **Copy your API token** (starts with `secret_`)

### Step 3: Configure Chat2Note

1. **Open Chat2Note settings** in your browser
2. **Navigate to Integrations** → **Notion**
3. **Enter your credentials**:
   - Database ID
   - API Token

4. **Test the connection** to verify setup

### Step 4: Grant Database Access

1. **Share your database** with the integration:
   - Open your database in Notion
   - Click **Share** → **Invite**
   - **Paste your integration name** or select it from the list
   - **Grant full access** for best results

## Using the Integration

### Export a Conversation

1. **Start a conversation** on any supported AI platform
2. **Click the Chat2Note export button**
3. **Select Notion** as the export target
4. **Choose export format** (Markdown recommended)
5. **Click Export** to create the Notion page

### What Gets Exported

- **Conversation content** with formatting preserved
- **Metadata** including timestamps and platform info
- **Message structure** with user/assistant roles
- **Code blocks** and markdown formatting
- **Automatic properties** based on your database schema

## Best Practices

### Database Organization

- **Use consistent naming** for conversation titles
- **Add tags or categories** for easy filtering
- **Create views** for different AI platforms or topics
- **Set up templates** for consistent formatting

### Property Mapping

Chat2Note automatically maps conversation data to your database:

- **Title** → First message or generated summary
- **Date** → Conversation timestamp
- **Select/Multi-select** → AI platform (ChatGPT, Claude, etc.)
- **Text/Rich text** → Conversation content or key topics
- **Checkbox** → Export confirmation

### Privacy & Security

- API tokens are **encrypted locally** in your browser
- All processing happens **locally** - no data sent to external servers
- You maintain **full control** over your Notion workspace
- Can revoke access **anytime** from Notion settings

## Troubleshooting

### Common Issues

**"Invalid database ID"**

- Ensure you're using the database ID, not page ID
- Check that the database is shared with your integration

**"API token invalid"**

- Verify the token starts with `secret_`
- Ensure the integration has proper permissions
- Check that the integration is active

**"Cannot create page"**

- Confirm database is shared with the integration
- Check that required properties are set up correctly
- Ensure you have edit permissions for the database

### Need Help?

If you encounter issues:

1. **Double-check your setup** using the steps above
2. **Test the connection** in Chat2Note settings
3. **Check Notion status** at [notion.so/status](https://www.notion.so/status)
4. **Contact support** through our GitHub issues

## Advanced Features

### Custom Templates

Create custom Notion templates for consistent formatting:

1. **Design a template page** in your database
2. **Set up default properties** and formatting
3. **Reference the template** in Chat2Note settings

### Bulk Export

Export multiple conversations at once:

1. **Select multiple conversations** from your chat history
2. **Choose Notion** as the export target
3. **Configure batch settings** (prefix, properties, etc.)
4. **Export all** to create multiple Notion pages

Your AI conversations are now seamlessly integrated into your Notion knowledge management system!
