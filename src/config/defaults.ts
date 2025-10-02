// Core configuration defaults - safe for background scripts
// DO NOT import React or UI libraries here
import type { AppConfig } from '../types/config'
import { APP_VERSION } from '../utils/version'

export const DEFAULT_CONFIG: AppConfig = {
  version: APP_VERSION,
  notion: {
    apiToken: '',
    databaseId: '',
    enabled: false,
  },
  export: {
    defaultFormat: 'markdown',
    defaultTarget: 'local',
    includeMetadata: true,
    defaultScope: 'all',
    fileNameTemplate: '{{title}}_{{date}}',
  },
  appearance: {
    theme: 'system',
    language: 'auto',
  },
}
