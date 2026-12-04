import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const BUILD_ID = String(Date.now())

export default defineConfig({
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
    // Public browser Maps key (already visible in the live site's JavaScript). The fallback lets
    // the store-app bundle built on a PC or by the live-update job match the website build.
    'import.meta.env.VITE_GOOGLE_MAPS_API_KEY': JSON.stringify(process.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyBpgPG949IRv_nCoBBijWdWAwhnUrTDoLU'),
  },
  plugins: [
    react(),
    { name: 'inject-build-id', transformIndexHtml() { return [{ tag: 'meta', attrs: { name: 'build-id', content: BUILD_ID }, injectTo: 'head' }] } },
    // Emit /version.json (NOT matched by the precache globPatterns below, so the
    // service worker never caches it). The app fetches this to detect a new
    // deploy reliably — reading index.html could return the SW's own stale copy.
    { name: 'emit-version-json', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) }) } },
    VitePWA({
      registerType: 'autoUpdate',   // new worker activates immediately (skipWaiting + clientsClaim)
      injectRegister: false,        // we register + auto-reload in main.jsx
      manifest: false,              // keep our own manifest.json + portal.webmanifest
      workbox: {
        // Precache the HASHED assets (immutable) so the app is installable + works offline.
        // HTML is NOT precached — it's fetched NetworkFirst so it always points at the
        // latest asset hashes (this is what prevents stale bundles).
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,woff2}'],  // include html so navigateFallback (offline) has it
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/functions\//, /^\/legal\//, /^\/subscriber-agreement/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',            // always fetch fresh HTML online; cache only as offline fallback
            options: { cacheName: 'html', networkTimeoutSeconds: 3 },
          },
        ],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        importScripts: ['/push-sw.js'],
        // No caching of Supabase API/functions — data stays live.
      },
      devOptions: { enabled: false },
    }),
  ],
})
