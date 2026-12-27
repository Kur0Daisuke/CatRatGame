import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { THIN } from '../src/core/thinModels.js';

export const COMPACT_VERSION = '-c2';
const MAX_SIZE = 1024;

/** Full-size downloads that were packed into `farm.glb`. They stay out of the build. */
export const SOURCE_MODELS = ['an_old_pickup_truck.glb', 'crow.glb', 'old_wooden_barn.glb', 'rusted_water_tower.glb'];

/** In `public` for the project page and the like, but never shown in the game. */
const UNUSED = ['icons/logo-menu.png'];
const ARRAYS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** Rebuild a GLB with fewer triangles. For still models only: no skins, no morphs. */
export async function thinGlb(bytes, { keep = 0.25, error = 0.01, normals = 0 }) {
    await MeshoptSimplifier.ready;
    const jsonLength = bytes.readUInt32LE(12), json = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
    const bin = bytes.subarray(28 + jsonLength), views = [], accessors = [];
    const read = (i) => {
        const { bufferView, byteOffset = 0, componentType, count, type } = json.accessors[i], Kind = ARRAYS[componentType], size = SIZES[type];
        const view = json.bufferViews[bufferView], stride = view.byteStride ?? size * Kind.BYTES_PER_ELEMENT;
        const from = (view.byteOffset ?? 0) + byteOffset, data = new Kind(count * size), part = size * Kind.BYTES_PER_ELEMENT, raw = Buffer.from(data.buffer);
        for (let k = 0; k < count; k++) bin.copy(raw, k * part, from + k * stride, from + k * stride + part);
        return { data, size, type, componentType, normalized: json.accessors[i].normalized };
    };
    const write = (data, about, target) => {
        views.push({ target, data: Buffer.from(data.buffer, data.byteOffset, data.byteLength) });
        return accessors.push({ ...about, bufferView: views.length - 1 }) - 1;
    };
    for (const mesh of json.meshes) for (const part of mesh.primitives) {
        const source = Object.fromEntries(Object.entries(part.attributes).map(([name, i]) => [name, read(i)]));
        const points = source.POSITION.data, full = new Uint32Array(read(part.indices).data);
        const target = Math.floor(full.length * keep / 3) * 3;
        const [index] = normals && source.NORMAL
            ? MeshoptSimplifier.simplifyWithAttributes(full, points, 3, source.NORMAL.data, 3, [normals, normals, normals], null, target, error)
            : MeshoptSimplifier.simplify(full, points, 3, target, error);
        const [remap, count] = MeshoptSimplifier.compactMesh(index);
        for (const [name, { data, size, type, componentType, normalized }] of Object.entries(source)) {
            const kept = new data.constructor(count * size);
            remap.forEach((to, from) => { if (to !== 0xffffffff) for (let k = 0; k < size; k++) kept[to * size + k] = data[from * size + k]; });
            const about = { componentType, count, type, ...(normalized && { normalized }) };
            if (name === 'POSITION') for (const [edge, pick] of [['min', Math.min], ['max', Math.max]]) {
                about[edge] = [0, 1, 2].map((k) => { let best = kept[k]; for (let v = k; v < kept.length; v += 3) best = pick(best, kept[v]); return best; });
            }
            part.attributes[name] = write(kept, about, 34962);
        }
        const small = count < 65536 ? new Uint16Array(index) : index;
        part.indices = write(small, { componentType: count < 65536 ? 5123 : 5125, count: small.length, type: 'SCALAR' }, 34963);
    }
    for (const image of json.images ?? []) {
        const { byteOffset = 0, byteLength } = json.bufferViews[image.bufferView];
        image.bufferView = views.push({ data: bin.subarray(byteOffset, byteOffset + byteLength) }) - 1;
    }
    json.accessors = accessors;
    json.bufferViews = views.map(({ target }) => ({ buffer: 0, ...(target && { target }) }));
    json.asset.extras = { ...json.asset.extras, thin: true };
    return pack(json, views.map(({ data }) => data));
}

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

    return pack(json, json.bufferViews.map((view, i) => {
        const start = view.byteOffset ?? 0;
        return replaced.get(i) ?? bin.subarray(start, start + view.byteLength);
    }));
}

/** Write a GLB with one block of data for every view, on four-byte boundaries. */
function pack(json, blocks) {
    const chunks = [];
    let offset = 0;
    json.bufferViews.forEach((view, i) => {
        const data = blocks[i];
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
            for (const name of UNUSED) await rm(join(out, name), { force: true });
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
                    if (name.endsWith('.glb')) await save(join(out, dir, name), async (source) => compactGlb(THIN[name] ? await thinGlb(source, THIN[name]) : source, sharp));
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
            for (const name of ['farm/skins.jpg', 'gold texture.jpg']) {
                await save(join(out, name), (source) => sharp(source).jpeg({ quality: 80, mozjpeg: true }).toBuffer());
            }
            const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
            this.info(`models and photos: ${mb(before)} to ${mb(after)}`);
        }
    };
}
