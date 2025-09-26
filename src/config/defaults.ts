import { AppConfig } from '../types/config';

export const DEFAULT_CONFIG: AppConfig = {
  version: '1.0.0',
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
    label: '本地文件',
    icon: '📁',
  },
  {
    type: 'notion' as const,
    label: 'Notion',
    icon: '📝',
  },
  {
    type: 'clipboard' as const,
    label: '剪贴板',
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
    label: '纯文本',
    extension: 'txt',
    mimeType: 'text/plain',
  },
];

export const NOTION_CONFIG_HELP = {
  apiToken: {
    label: 'Notion API Token',
    description: '在Notion integrations页面获取，格式：secret_xxxxxxxxxxxx',
    placeholder: 'secret_xxxxxxxxxxxx',
  },
  databaseId: {
    label: 'Notion Database ID',
    description: '目标数据库的ID，格式：xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    placeholder: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  },
};

export const EXPORT_CONFIG_HELP = {
  defaultFormat: {
    label: '默认导出格式',
    description: '选择默认的导出文件格式',
  },
  defaultTarget: {
    label: '默认导出目标',
    description: '选择默认的导出目标位置',
  },
  includeMetadata: {
    label: '包含元数据',
    description: '在导出文件中包含来源URL和导出时间等信息',
  },
  fileNameTemplate: {
    label: '文件名模板',
    description: '支持变量：{{title}}, {{date}}, {{time}}, {{timestamp}}',
    placeholder: '{{title}}_{{date}}',
  },
};