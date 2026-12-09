import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const logo = join(root, 'public/icons/logo-menu.png');
const background = '#14110e';

async function writeIcon(size, padRatio) {
    const inner = Math.round(size * (1 - padRatio * 2));
    const cat = await sharp(logo).resize(inner, inner, { fit: 'inside' }).png().toBuffer();
    const out = join(root, size === 32 ? 'public/icons/favicon-32.png' : `public/icons/icon-${size}.png`);
    await sharp({
        create: { width: size, height: size, channels: 4, background }
    })
        .composite([{ input: cat, gravity: 'centre' }])
        .png()
        .toFile(out);
    console.log('wrote', out);
}

await writeIcon(32, 0.08);
for (const size of [180, 192, 512]) {
    await writeIcon(size, 0.14);
}
