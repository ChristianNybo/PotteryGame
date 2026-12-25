import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

const pwa = () =>
  VitePWA({
    // A new version waits until the app is closed, so an update never interrupts a pot on the wheel.
    registerType: 'prompt',
    injectRegister: 'script-defer',
    workbox: { globPatterns: ['**/*.{js,css,html,png,webmanifest}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
    includeAssets: ['apple-touch-icon.png'],
    manifest: {
      name: 'Pottery Game',
      short_name: 'Pottery',
      description: 'A cosy pottery studio. Shape clay on the wheel and keep the pots you like.',
      lang: 'en',
      display: 'standalone',
      background_color: '#d9c7ae',
      theme_color: '#d9c7ae',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
  });

export default defineConfig(({ mode }) => {
  // `npm run build:single` packs the whole game into one HTML file.
  const isSingle = mode === 'single';
  return {
    // Relative paths work both on GitHub Pages (/PotteryGame/) and at a domain root.
    base: './',
    plugins: [react(), tailwindcss(), isSingle ? viteSingleFile() : pwa()],
    // The icons belong to the installable app, not to the one-file build.
    publicDir: isSingle ? false : 'public',
    build: {
      outDir: isSingle ? 'dist-single' : 'dist',
      // three.js alone exceeds the default 500 kB warning threshold.
      chunkSizeWarningLimit: 1300,
    },
  };
});
