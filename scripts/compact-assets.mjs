import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const COMPACT_VERSION = '-c1';
const MAX_SIZE = 1024;

/** Full-size downloads that were packed into `farm.glb`. They stay out of the build. */
export const SOURCE_MODELS = ['an_old_pickup_truck.glb', 'crow.glb', 'old_wooden_barn.glb', 'rusted_water_tower.glb'];

/** Rebuild a GLB with smaller WebP textures. Geometry, animation and names stay as they are. */
export async function compactGlb(bytes, sharp) {
    if (bytes.readUInt32LE(0) !== 0x46546c67) return bytes;
    const jsonLength = bytes.readUInt32LE(12);
    const json = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
    const bin = bytes.subarray(28 + jsonLength);
    if (!json.images?.length || !json.bufferViews || json.buffers.length !== 1) return bytes;

    const replaced = new Map(), webp = new Set();
    for (const [i, image] of json.images.entries()) {
        if (image.bufferView === undefined) continue;
        const view = json.bufferViews[image.bufferView], start = view.byteOffset ?? 0;
        const source = bin.subarray(start, start + view.byteLength);
        const small = await sharp(source)
            .resize({ width: MAX_SIZE, height: MAX_SIZE, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 88, alphaQuality: 95, smartSubsample: true }).toBuffer();
        if (small.length > view.byteLength * 0.9) continue;
        replaced.set(image.bufferView, small);
        image.mimeType = 'image/webp';
        webp.add(i);
    }
    if (!webp.size) return bytes;
    for (const texture of json.textures ?? []) {
        if (!webp.has(texture.source)) continue;
        texture.extensions = { ...texture.extensions, EXT_texture_webp: { source: texture.source } };
        delete texture.source;
    }
    for (const list of ['extensionsUsed', 'extensionsRequired']) {
        json[list] = [...new Set([...(json[list] ?? []), 'EXT_texture_webp'])];
    }

    // Pack every view again, on four-byte boundaries.
    const chunks = [];
    let offset = 0;
    json.bufferViews.forEach((view, i) => {
        const start = view.byteOffset ?? 0;
        const data = replaced.get(i) ?? bin.subarray(start, start + view.byteLength);
        const pad = Buffer.alloc((4 - data.length % 4) % 4);
        view.byteOffset = offset;
        view.byteLength = data.length;
        chunks.push(data, pad);
        offset += data.length + pad.length;
    });
    json.buffers[0].byteLength = offset;
    let text = Buffer.from(JSON.stringify(json));
    text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]);
    const head = Buffer.alloc(20), binHead = Buffer.alloc(8);
    head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
    head.writeUInt32LE(28 + text.length + offset, 8);
    head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
    binHead.writeUInt32LE(offset, 0); binHead.writeUInt32LE(0x004e4942, 4);
    return Buffer.concat([head, text, binHead, ...chunks]);
}

/** Shrinks textures in the build output. The files in `public` are never touched. */
export function compactAssets() {
    let out;
    return {
        name: 'compact-assets',
        apply: 'build',
        configResolved(config) { out = join(config.root, config.build.outDir); },
        async writeBundle() {
            for (const name of SOURCE_MODELS) await rm(join(out, 'models', name), { force: true });
            let sharp;
            try { ({ default: sharp } = await import('sharp')); }
            catch { this.warn('sharp is not installed, so the textures keep their full size.'); return; }
            let before = 0, after = 0;
            const save = async (file, work) => {
                try {
                    const source = await readFile(file), result = await work(source);
                    const best = result.length < source.length ? result : source;
                    before += source.length; after += best.length;
                    if (best !== source) await writeFile(file, best);
                } catch (error) { this.warn(file + ' was left as it is: ' + error.message); }
            };
            for (const dir of ['', 'models']) {
                for (const name of await readdir(join(out, dir))) {
                    if (name.endsWith('.glb')) await save(join(out, dir, name), (source) => compactGlb(source, sharp));
                }
            }
            for (const name of await readdir(out)) {
                if (!name.endsWith('.jpg')) continue;
                await save(join(out, name), async (source) => {
                    const { width, height } = await sharp(source).metadata();
                    if (Math.max(width, height) <= MAX_SIZE) return source;
                    return sharp(source).resize({ width: MAX_SIZE, height: MAX_SIZE, fit: 'inside' }).jpeg({ quality: 84 }).toBuffer();
                });
            }
            const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
            this.info(`models and photos: ${mb(before)} to ${mb(after)}`);
        }
    };
}
