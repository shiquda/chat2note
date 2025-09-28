import { AppConfig } from '../types/config';
import { APP_VERSION } from '../utils/version';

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
    fileNameTemplate: '{{title}}_{{date}}',
  },
};

export const EXPORT_TARGETS = [
  {
    type: 'local' as const,
    label: 'Local file',
    icon: '📁',
  },
  {
    type: 'notion' as const,
    label: 'Notion',
    icon: '📝',
  },
  {
    type: 'clipboard' as const,
    label: 'Clipboard',
    icon: '📋',
  },
];

export const EXPORT_FORMATS = [
  {
    type: 'markdown' as const,
    label: 'Markdown',
    extension: 'md',
    mimeType: 'text/markdown',
  },
  {
    type: 'json' as const,
    label: 'JSON',
    extension: 'json',
    mimeType: 'application/json',
  },
  {
    type: 'txt' as const,
    label: 'Plain text',
    extension: 'txt',
    mimeType: 'text/plain',
  },
];

export const NOTION_CONFIG_HELP = {
  apiToken: {
    label: 'Notion API Token',
    description: 'Internal Integration Token from the Notion Integrations page',
    placeholder: 'Enter your API token',
  },
  databaseId: {
    label: 'Notion Database ID',
    description: 'ID of the target database, format: xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    placeholder: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  },
};

export const EXPORT_CONFIG_HELP = {
  defaultFormat: {
    label: 'Default export format',
    description: 'Choose the default file format for exports',
  },
  defaultTarget: {
    label: 'Default export destination',
    description: 'Choose the default export destination',
  },
  includeMetadata: {
    label: 'Include metadata',
    description: 'Include source URL and export timestamps in exported files',
  },
  fileNameTemplate: {
    label: 'File name template',
    description: 'Supports variables: {{title}}, {{date}}, {{time}}, {{timestamp}}',
    placeholder: '{{title}}_{{date}}',
  },
};
