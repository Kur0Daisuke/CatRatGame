import dns from 'node:dns';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { compactAssets, COMPACT_VERSION, SOURCE_MODELS } from './scripts/compact-assets.mjs';

// Only a changed GLB should require another download after deployment.
// The farm's downloaded originals are only sources for `farm.glb`, so players never fetch them.
const modelVersions = {};
for (const dir of ['', 'models/']) {
    const folder = new URL('./public/' + dir, import.meta.url);
    for (const name of readdirSync(folder).filter(name => name.endsWith('.glb') && !SOURCE_MODELS.includes(name))) {
        const data = readFileSync(new URL(name, folder));
        modelVersions['/' + dir + name] = createHash('sha256').update(data).digest('hex');
    }
}
import { defineConfig } from 'vite';
import netlify from '@netlify/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

// VPNs often black-hole IPv6 loopback. Node then resolves "localhost" to ::1
// and the dev server never accepts the browser. Prefer 127.0.0.1.
dns.setDefaultResultOrder('ipv4first');

/** When the site is linked (.netlify/state.json), the plugin calls Netlify's API on dev start.
 *  If that fails (offline, firewall, expired login), use: npm run dev:local  */
const useNetlifyPlugin = process.env.SKIP_NETLIFY !== '1';

export default defineConfig(({ command }) => ({
    // A build also shrinks the textures inside the models, so mark those copies as new.
    define: { __MODEL_VERSIONS__: JSON.stringify(command === 'build'
        ? Object.fromEntries(Object.entries(modelVersions).map(([url, hash]) => [url, hash + COMPACT_VERSION]))
        : modelVersions) },
    server: {
        host: '127.0.0.1',
        port: 5173
    },
    preview: {
        host: '127.0.0.1'
    },
    plugins: [
        compactAssets(),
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
            strategies: 'injectManifest',
            srcDir: 'src',
            filename: 'sw.js',
            injectManifest: {
                maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
                globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webp,mp3,webmanifest,woff2}'],
                globIgnores: ['**/models/**', '**/*.glb']
            },
            devOptions: {
                enabled: false
            }
        })
    ]
}));
