import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,pdf,woff2}'],
        // Alt wallpapers load on demand; keep them out of the precache budget
        globIgnores: ['wallpapers/**'],
        runtimeCaching: [
          {
            urlPattern: /\/wallpapers\/.*\.png$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'wallpapers',
              expiration: { maxEntries: 6, maxAgeSeconds: 60 * 60 * 24 * 60 },
            },
          },
        ],
      },
      manifest: {
        name: 'AbhinavOS — Abhinav Sharma Portfolio',
        short_name: 'AbhinavOS',
        description: 'Portfolio of Abhinav Sharma, styled as a desktop operating system. Windows, terminal, games and all.',
        theme_color: '#0e1116',
        background_color: '#000000',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          // Right-click shortcuts on the installed app icon — these reuse the
          // ?open= deep-link parameter handled in App.jsx
          { name: 'Terminal', url: '/?open=terminal', icons: [{ src: '/pwa-192.png', sizes: '192x192' }] },
          { name: 'Projects', url: '/?open=projects', icons: [{ src: '/pwa-192.png', sizes: '192x192' }] },
          { name: 'Contact', url: '/?open=contact', icons: [{ src: '/pwa-192.png', sizes: '192x192' }] },
        ],
      },
    }),
  ],
})
