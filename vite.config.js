import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { VitePWA } from 'vite-plugin-pwa'

// Resolve project root from this file so .env.local loads even if `npm run dev`
// is started with a different cwd (e.g. parent folder, IDE tasks).
const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ command }) => ({
  root: __dirname,
  envDir: __dirname,
  // Production builds leave out console.log/info/debug (the data layer logs ids and sync steps while developing); warnings and errors stay.
  esbuild: command === 'build' ? { pure: ['console.log', 'console.info', 'console.debug'] } : undefined,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      workbox: {
        // The service worker installs the app shell, not every chunk: the PDF maker (html2pdf, about 1 MB) and the charts (Chart.js) are left out, since the
        // install runs on every first visit, the landing included. They are cached the first time they are used (below), so they still work offline after that.
        globIgnores: ['**/html2pdf-*.js', '**/AnalyticsScreen-*.{js,css}'],
        runtimeCaching: [
          {
            // built JS and CSS have a content hash in their names, so a cached copy is never stale
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/assets\/[^/]+\.(?:js|css)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'dmge-chunks', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
      manifest: {
        name: 'DMGE — Freelance Rate Calculator',
        short_name: 'DMGE',
        description: 'The business OS for freelancers and creatives',
        theme_color: '#FFF6E8',
        background_color: '#FFF6E8',
        display: 'standalone',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    })
  ],
  server: {
    port: 5173,
    strictPort: true,
    host: true,
  },
}))
