import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import tailwind from '@astrojs/tailwind'
import icon from 'astro-icon'

// https://astro.build/config
export default defineConfig({
  site: 'https://chat2note.com',
  integrations: [
    icon(),
    tailwind({
      // Disable base styles to avoid conflicts with Starlight
      applyBaseStyles: false,
    }),
    starlight({
      title: 'Chat2Note',
      description: 'Privacy-first browser extension for exporting AI chat conversations',
      logo: {
        src: './src/assets/logo.svg',
        replacesTitle: true,
      },
      social: {
        github: 'https://github.com/Chat2Note',
      },
      defaultLocale: 'root',
      locales: {
        root: {
          label: 'English',
          lang: 'en',
        },
        'zh-cn': {
          label: '简体中文',
          lang: 'zh-CN',
        },
      },
      sidebar: [
        {
          label: 'Getting Started',
          translations: {
            'zh-CN': '快速开始',
          },
          autogenerate: { directory: 'docs/getting-started' },
        },
        {
          label: 'User Guide',
          translations: {
            'zh-CN': '用户指南',
          },
          autogenerate: { directory: 'docs/user-guide' },
        },
        {
          label: 'Integrations',
          translations: {
            'zh-CN': '集成',
          },
          autogenerate: { directory: 'docs/integrations' },
        },
        {
          label: 'Troubleshooting',
          translations: {
            'zh-CN': '故障排除',
          },
          autogenerate: { directory: 'docs/troubleshooting' },
        },
        {
          label: 'Advanced',
          translations: {
            'zh-CN': '高级',
          },
          autogenerate: { directory: 'docs/advanced' },
        },
        {
          label: 'Development',
          translations: {
            'zh-CN': '开发',
          },
          autogenerate: { directory: 'docs/development' },
        },
      ],
      customCss: [
        './src/styles/custom.css',
      ],
    }),
  ],
})
