import type { LucideIcon } from 'lucide-react'
import { ClipboardList, FileDown, NotepadText } from 'lucide-react'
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
    fileNameTemplate: '{{title}}_{{date}}',
  },
  appearance: {
    theme: 'system',
  },
}

export type ExportTargetDefinition = {
  type: 'local' | 'notion' | 'clipboard'
  label: string
  icon: LucideIcon
}

export type ExportTargetId = ExportTargetDefinition['type']

export const EXPORT_TARGETS = [
  {
    type: 'local',
    label: 'Local file',
    icon: FileDown,
  },
  {
    type: 'notion',
    label: 'Notion',
    icon: NotepadText,
  },
  {
    type: 'clipboard',
    label: 'Clipboard',
    icon: ClipboardList,
  },
] satisfies ReadonlyArray<ExportTargetDefinition>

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
]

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
}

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
}
