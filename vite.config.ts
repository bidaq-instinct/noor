import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { DATA_CACHE, SW_AUDIO_CACHE } from './src/lib/cacheNames';
import { execSync } from 'node:child_process';

// the running bundle can say which commit it was built from (see src/lib/buildInfo.ts)
const BUILD_ID = (() => {
  try {
    return (
      execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev'
    );
  } catch {
    return 'dev';
  }
})();

/**
 * The family API lives on another host, and the page's CSP names every host it
 * may talk to. Adding it here keeps that list honest: whatever VITE_FAMILY_API
 * resolves to - from `.env.production` in CI as much as from the shell - is
 * allowed, and an offline build adds nothing.
 */
const allowFamilyApi = (origin: string | null) => ({
  name: 'allow-family-api',
  transformIndexHtml(html: string) {
    if (!origin) return html;
    return html.replace("connect-src 'self'", `connect-src 'self' ${origin}`);
  },
});

const originOf = (raw: string | undefined): string | null => {
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const familyOrigin = originOf(env.VITE_FAMILY_API ?? process.env.VITE_FAMILY_API);
  return {
  /**
   * The tests are about prayer times in an Egyptian city, so they run in Cairo's
   * zone everywhere: a CI runner in UTC and a laptop in Cairo now compute the
   * same wall clock instead of drifting two hours apart.
   */
  test: {
    env: { TZ: 'Africa/Cairo' },
  },
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  plugins: [
    react(),
    tailwindcss(),
    allowFamilyApi(familyOrigin),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'نور — مواقيت وأذكار ومصحف',
        short_name: 'نور',
        description: 'مواقيت الصلاة، الأذكار، المصحف بالتفسير، والقبلة — شغال أوفلاين',
        lang: 'ar',
        dir: 'rtl',
        theme_color: '#0f766e',
        background_color: '#f6faf9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: false,
        globPatterns: [
          '**/*.{js,css,html,png,svg,woff2}',
          // core data only (not the 22 MB of tafsir, not the 1.6 MB mushaf layout): so the Quran
          // and adhkar open offline on the first visit, and the mushaf loads on demand
          'data/{quran,pages,adhkar,cities,manifest}.json',
          // the adhan is a notification sound in the native app and the only audio the web
          // app needs offline: 1.8 MB, worth having from the first visit
          'audio/adhan-tobar.mp3',
        ],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: /\/data\/.*\.json$/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: DATA_CACHE },
          },
          {
            urlPattern: /\/audio\/.*\.mp3$/,
            handler: 'CacheFirst',
            options: { cacheName: 'noor-assets' },
          },
          {
            urlPattern: /everyayah\.com/,
            handler: 'CacheFirst',
            options: {
              cacheName: SW_AUDIO_CACHE,
              expiration: { maxEntries: 7000, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
};
});
