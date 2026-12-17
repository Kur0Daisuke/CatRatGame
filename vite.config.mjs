import dns from 'node:dns';
import { defineConfig } from 'vite';
import netlify from '@netlify/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

// VPNs often black-hole IPv6 loopback. Node then resolves "localhost" to ::1
// and the dev server never accepts the browser. Prefer 127.0.0.1.
dns.setDefaultResultOrder('ipv4first');

/** When the site is linked (.netlify/state.json), the plugin calls Netlify's API on dev start.
 *  If that fails (offline, firewall, expired login), use: npm run dev:local  */
const useNetlifyPlugin = process.env.SKIP_NETLIFY !== '1';

export default defineConfig({
    server: {
        host: '127.0.0.1',
        port: 5173
    },
    preview: {
        host: '127.0.0.1'
    },
    plugins: [
        ...(useNetlifyPlugin
            ? [
                  netlify({
                      // This repo has no edge functions; Deno startup fails on some setups (e.g. --allow-scripts).
                      edgeFunctions: { enabled: false }
                  })
              ]
            : []),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icons/**/*.png', 'icons/**/*.svg', 'grass.jpg'],
            manifest: {
                id: '/',
                name: 'GatoRato',
                short_name: 'GatoRato',
                description: 'A little hunt. A lot of trouble.',
                theme_color: '#14110e',
                background_color: '#14110e',
                display: 'fullscreen',
                orientation: 'landscape',
                start_url: '/',
                scope: '/',
                categories: ['games', 'entertainment'],
                icons: [
                    {
                        src: '/icons/icon-192.png',
                        sizes: '192x192',
                        type: 'image/png'
                    },
                    {
                        src: '/icons/icon-512.png',
                        sizes: '512x512',
                        type: 'image/png'
                    },
                    {
                        src: '/icons/icon-512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'maskable'
                    }
                ]
            },
            workbox: {
                navigateFallback: '/index.html',
                maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
                globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,mp3,webmanifest,woff2}'],
                globIgnores: ['**/models/**', '**/*.glb', 'assets/{Bg,Bg_Night,Chase,Menu,Sugar_High_Pursuit,UFOBoss}-*.mp3'],
                runtimeCaching: [
                    {
                        urlPattern: ({ url }) => url.pathname.endsWith('.glb'),
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'game-models-v2',
                            expiration: {
                                maxEntries: 32,
                                maxAgeSeconds: 60 * 60 * 24 * 30
                            },
                            cacheableResponse: { statuses: [0, 200] }
                        }
                    },
                    {
                        urlPattern: ({ url }) => url.pathname === '/api/leaderboard',
                        handler: 'NetworkFirst',
                        method: 'GET',
                        options: {
                            cacheName: 'leaderboard-get',
                            networkTimeoutSeconds: 8,
                            cacheableResponse: { statuses: [0, 200] }
                        }
                    }
                ]
            },
            devOptions: {
                enabled: false
            }
        })
    ]
});
