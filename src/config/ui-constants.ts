// UI-only constants - DO NOT import in background scripts
import type { LucideIcon } from 'lucide-react'
import { ClipboardList, FileDown, NotepadText, Vault } from 'lucide-react'
import t from '../i18n'

export type ExportTargetDefinition = {
  type: 'local' | 'notion' | 'clipboard' | 'obsidian'
  label: string
  icon: LucideIcon
  supportedFormats?: ReadonlyArray<'markdown' | 'json' | 'txt'>
}

export type ExportTargetId = ExportTargetDefinition['type']

export const EXPORT_TARGETS = [
  {
    type: 'local',
    get label() {
      return t('target_local')
    },
    icon: FileDown,
  },
  {
    type: 'notion',
    get label() {
      return t('target_notion')
    },
    icon: NotepadText,
  },
  {
    type: 'clipboard',
    get label() {
      return t('target_clipboard')
    },
    icon: ClipboardList,
  },
  {
    type: 'obsidian',
    get label() {
      return t('target_obsidian')
    },
    icon: Vault,
    supportedFormats: ['markdown'],
  },
] satisfies ReadonlyArray<ExportTargetDefinition>

export const EXPORT_FORMATS = [
  {
    type: 'markdown' as const,
    get label() {
      return t('format_markdown')
    },
    extension: 'md',
    mimeType: 'text/markdown',
  },
  {
    type: 'json' as const,
    get label() {
      return t('format_json')
    },
    extension: 'json',
    mimeType: 'application/json',
  },
  {
    type: 'txt' as const,
    get label() {
      return t('format_plain_text')
    },
    extension: 'txt',
    mimeType: 'text/plain',
  },
]

export const NOTION_CONFIG_HELP = {
  apiToken: {
    get label() {
      return t('notion_api_token')
    },
    get description() {
      return t('notion_api_token_description')
    },
    get placeholder() {
      return t('notion_api_token_placeholder')
    },
  },
  databaseId: {
    get label() {
      return t('notion_database_id')
    },
    get description() {
      return t('notion_database_id_description')
    },
    get placeholder() {
      return t('notion_database_id_placeholder')
    },
  },
}

export const EXPORT_CONFIG_HELP = {
  defaultFormat: {
    get label() {
      return t('export_default_format')
    },
    get description() {
      return t('export_default_format_description')
    },
  },
  defaultTarget: {
    get label() {
      return t('export_default_target')
    },
    get description() {
      return t('export_default_target_description')
    },
  },
  includeMetadata: {
    get label() {
      return t('include_metadata')
    },
    get description() {
      return t('export_include_metadata_description')
    },
  },
  defaultScope: {
    get label() {
      return t('export_default_scope')
    },
    get description() {
      return t('export_default_scope_description')
    },
  },
  fileNameTemplate: {
    get label() {
      return t('export_filename_template')
    },
    get description() {
      return t('export_filename_template_description')
    },
    get placeholder() {
      return t('export_filename_template_placeholder')
    },
  },
}
