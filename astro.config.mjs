import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// Temporary redirects keep old bookmarks in the visitor's language.
const previousPaths = [
  'plans', 'pricing', 'developers', 'self-hosted', 'privacy', 'guides',
  'guides/move-files-between-clouds-without-downloading',
  'guides/transfer-google-drive-to-onedrive',
  'use-cases/cloud-to-cloud-transfer', 'use-cases/business-cloud-migration',
  'use-cases/scheduled-cloud-backup', 'use-cases/private-runner',
];

export default defineConfig({
  redirects: Object.fromEntries(previousPaths.flatMap(path => [
    [`/${path}`, { status: 307, destination: '/' }],
    [`/pt-br/${path}`, { status: 307, destination: '/pt-br' }],
  ])),
  site: process.env.PUBLIC_SITE_URL || 'http://localhost:4321',
  output: 'static',
  adapter: vercel({ webAnalytics: { enabled: true } }),
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'pt-br'],
    routing: {
      prefixDefaultLocale: false,
      redirectToDefaultLocale: false,
    },
  },
  integrations: [
    mdx(),
    sitemap({
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en-US', 'pt-br': 'pt-BR' },
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
