// Core configuration defaults - safe for background scripts
// DO NOT import React or UI libraries here
import type { AppConfig } from '../types/config'
import { APP_VERSION } from '../utils/version'
import { DEFAULT_MARKDOWN_TEMPLATE, DEFAULT_MESSAGE_TEMPLATE } from '../utils/markdown'

export const DEFAULT_CONFIG: AppConfig = {
  version: APP_VERSION,
  notion: {
    apiToken: '',
    databaseId: '',
    enabled: false,
  },
  obsidian: {
    enabled: false,
    vaultName: '',
    folderPath: '',
    openMode: 'note',
    strictMarkdown: true,
    includeYamlFrontmatter: false,
  },
  siyuan: {
    enabled: false,
    apiUrl: '',
    apiToken: '',
    notebookId: '',
    folderPath: '',
    openAfterCreate: false,
  },
  export: {
    defaultFormat: 'markdown',
    defaultTarget: 'local',
    includeMetadata: true,
    defaultScope: 'all',
    fileNameTemplate: '{{title}}_{{date}}',
    markdownTemplate: DEFAULT_MARKDOWN_TEMPLATE,
    messageTemplate: DEFAULT_MESSAGE_TEMPLATE,
    visibleTargets: ['local', 'notion', 'clipboard', 'obsidian', 'siyuan'],
  },
  appearance: {
    theme: 'system',
    language: 'auto',
    floatingButtonPosition: 'top-right',
  },
}
