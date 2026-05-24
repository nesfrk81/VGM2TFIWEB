import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/VGM2TFIWEB/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'VGM2TFI Web',
        short_name: 'VGM2TFI',
        description: 'Extract YM2612 instrument patches from Mega Drive VGM/VGZ files as TFI',
        theme_color: '#1a1028',
        background_color: '#1a1028',
        display: 'standalone',
        start_url: '/VGM2TFIWEB/',
        scope: '/VGM2TFIWEB/',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: '/VGM2TFIWEB/index.html',
      },
    }),
  ],
  test: {
    include: ['test/**/*.test.ts'],
  },
});
