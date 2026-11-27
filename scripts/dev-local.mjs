/** Vite dev without @netlify/vite-plugin (no Netlify API / login required). */
process.env.SKIP_NETLIFY = '1';

import { spawnSync } from 'node:child_process';

const viteBin = process.platform === 'win32' ? 'vite.cmd' : 'vite';
const result = spawnSync(viteBin, [], {
    stdio: 'inherit',
    env: process.env,
    shell: true
});

process.exit(result.status ?? 1);