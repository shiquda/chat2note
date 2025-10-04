---
title: Installation
description: Learn how to install Chat2Note in your browser.
---

# Installation Guide

Chat2Note is available for Chrome, Firefox, and other Chromium-based browsers. Follow the instructions below to install it in your browser.

## Chrome / Edge / Brave

### Install from Chrome Web Store (Recommended)

1. Visit the [Chat2Note page on Chrome Web Store](#) (coming soon)
2. Click **Add to Chrome** (or Add to Edge/Brave)
3. Confirm the installation when prompted
4. The Chat2Note icon will appear in your browser toolbar

### Install from Source (Developer Mode)

If you want to use the latest development version:

1. Download the latest release from [GitHub Releases](https://github.com/Chat2Note/releases)
2. Extract the ZIP file to a folder
3. Open your browser and navigate to:
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`
   - Brave: `brave://extensions/`
4. Enable **Developer Mode** (toggle in the top right)
5. Click **Load unpacked**
6. Select the extracted folder
7. Chat2Note is now installed!

## Firefox

### Install from Firefox Add-ons (Recommended)

1. Visit the [Chat2Note page on Firefox Add-ons](#) (coming soon)
2. Click **Add to Firefox**
3. Confirm the installation when prompted
4. The Chat2Note icon will appear in your browser toolbar

### Install from Source (Temporary)

For development or testing:

1. Download the Firefox version from [GitHub Releases](https://github.com/Chat2Note/releases)
2. Extract the ZIP file
3. Open Firefox and navigate to `about:debugging#/runtime/this-firefox`
4. Click **Load Temporary Add-on**
5. Select the `manifest.json` file from the extracted folder
6. The extension will be active until you close Firefox

## Verify Installation

After installation, you should see:

1. The Chat2Note icon in your browser toolbar
2. When you visit a supported AI chat platform (ChatGPT, Claude, etc.), you'll see an export button appear

## Next Steps

Now that Chat2Note is installed, learn how to use it in the [Quick Start Guide](/getting-started/quick-start).

## Permissions Explained

Chat2Note requires the following permissions:

- **activeTab**: To access the current tab's content and extract conversations
- **downloads**: To save exported files to your computer
- **storage**: To save your preferences and settings
- **clipboardWrite**: To copy exported content to clipboard
- **Host permissions**: To run on supported AI chat platforms

All processing happens locally - no data is sent to external servers.
