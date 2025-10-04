import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import tailwind from '@astrojs/tailwind'

// https://astro.build/config
export default defineConfig({
  site: 'https://chat2note.com',
  integrations: [
    tailwind({
      // Disable base styles to avoid conflicts with Starlight
      applyBaseStyles: false,
    }),
    starlight({
      title: 'Chat2Note',
      description: 'Privacy-first browser extension for exporting AI chat conversations',
      logo: {
        src: './public/logo.svg',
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
          autogenerate: { directory: 'getting-started' },
        },
        {
          label: 'User Guide',
          translations: {
            'zh-CN': '用户指南',
          },
          autogenerate: { directory: 'user-guide' },
        },
        {
          label: 'Integrations',
          translations: {
            'zh-CN': '集成',
          },
          autogenerate: { directory: 'integrations' },
        },
        {
          label: 'Troubleshooting',
          translations: {
            'zh-CN': '故障排除',
          },
          autogenerate: { directory: 'troubleshooting' },
        },
        {
          label: 'Advanced',
          translations: {
            'zh-CN': '高级',
          },
          autogenerate: { directory: 'advanced' },
        },
        {
          label: 'Development',
          translations: {
            'zh-CN': '开发',
          },
          autogenerate: { directory: 'development' },
        },
      ],
      customCss: [
        './src/styles/custom.css',
      ],
    }),
  ],
})
