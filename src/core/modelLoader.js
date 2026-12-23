import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const versions = typeof __MODEL_VERSIONS__ === 'undefined' ? {} : __MODEL_VERSIONS__;
const inflight = new Map();
const scenery = new Map();

async function openCache() {
    try { return await globalThis.caches?.open('gatorato-models-v1'); }
    catch { return null; } // Private browsing or restricted storage.
}

async function readModel(url, version) {
    const cache = await openCache();
    const saved = await cache?.match(url).catch(() => null);
    if (saved?.headers.get('X-Model-Version') === version) {
        try { return { bytes: await saved.arrayBuffer(), cache, hit: true }; }
        catch { /* Fetch a fresh copy below. */ }
    }
    return download(url, version, cache);
}

async function download(url, version, cache) {
    const response = await fetch(url + '?v=' + version);
    if (!response.ok) throw new Error(url + ' returned ' + response.status);
    return { bytes: await response.arrayBuffer(), cache, hit: false };
}

// Parsed scenes are mutable. Share downloads, then let each consumer own its scene.
export class ModelLoader extends GLTFLoader {
    load(url, onLoad, onProgress, onError) {
        const version = versions[url];
        if (!version) return super.load(url, onLoad, onProgress, onError);
        this.manager.itemStart(url);
        this.readScene(url, version).then(onLoad).catch(error => {
            this.manager.itemError(url);
            onError?.(error);
        }).finally(() => this.manager.itemEnd(url));
    }

    async readScene(url, version) {
        if (!inflight.has(url)) {
            inflight.set(url, readModel(url, version).finally(() => inflight.delete(url)));
        }
        let {bytes, cache, hit} = await inflight.get(url);
        const path = url.slice(0, url.lastIndexOf('/') + 1);
        if (hit) {
            try { return await this.parseAsync(bytes, path); }
            catch {
                await cache.delete(url).catch(() => {});
                ({bytes} = await download(url, version, cache));
            }
        }
        const model = await this.parseAsync(bytes, path);
        // Never persist HTML error pages or malformed models. A full disk is nonfatal.
        if (cache) {
            const response = new Response(bytes, {headers:{'X-Model-Version':version}});
            await cache.put(url, response).catch(() => {});
        }
        return model;
    }
}

// Include wardrobe items that may first be equipped without a connection.
// Check headers only for models already saved during normal startup.
export async function prepareOfflineModels() {
    const cache = await openCache();
    if (!cache) return false;
    for (const [url, version] of Object.entries(versions)) {
        const saved = await cache.match(url);
        if (saved?.headers.get('X-Model-Version') === version) continue;
        const {bytes} = await download(url, version, cache);
        if (new DataView(bytes).getUint32(0,true) !== 0x46546c67) throw new Error('Invalid GLB: ' + url);
        await cache.put(url, new Response(bytes, {headers:{'X-Model-Version':version}}));
    }
    return true;
}

// Scenery instances share geometry and material with these three page-lifetime templates.
export function loadScenery(url, onLoad, onError) {
    if (!scenery.has(url)) {
        const pending = new ModelLoader().loadAsync(url);
        scenery.set(url, pending);
        pending.catch(() => scenery.delete(url));
    }
    scenery.get(url).then(onLoad).catch(onError);
}
