import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'MacroPulse — Nutrição Adaptativa',
        short_name: 'MacroPulse',
        description: 'Diário alimentar que aprende o seu gasto calórico real. Offline, gratuito e privado.',
        theme_color: '#090B10',
        background_color: '#090B10',
        display: 'standalone',
        orientation: 'portrait-primary',
        lang: 'pt-BR',
        categories: ['health', 'food', 'fitness'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        // O motor de OCR (~6 MB) só é baixado, e então cacheado, no primeiro uso.
        globIgnores: ['**/ocr/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/ocr/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'ocr-engine',
              expiration: { maxEntries: 6 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url }) => url.hostname.endsWith('.openfoodfacts.org'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'open-food-facts',
              networkTimeoutSeconds: 8,
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        assetFileNames: ({ originalFileNames }) => {
          const [source = ''] = originalFileNames;
          // O Tesseract monta a URL do dicionário a partir da pasta: o nome não pode levar hash.
          if (source.endsWith('.traineddata.gz')) return 'ocr/[name][extname]';
          return source.includes('tesseract') ? 'ocr/[name]-[hash][extname]' : 'assets/[name]-[hash][extname]';
        },
        manualChunks: {
          'vendor-react': ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', 'react-router-dom'],
          'vendor-dexie': ['dexie', 'dexie-react-hooks'],
          'vendor-recharts': ['recharts'],
        },
      },
    },
  },
});
