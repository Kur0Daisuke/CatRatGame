import * as THREE from 'three';
import { getLanguage, onLanguageChange } from '../i18n/index.js';
import { paintJaggedSpeech } from './jaggedSpeech.js';

export const ratChatColors = ['#ff5733', '#33ff57', '#3357ff', '#f3ff33', '#ff33f3', '#33fff3', '#ff9133'];
const CACHE_LIMIT = 48;
const caches = new Set();

export function speechCacheKey(text, color) {
    return `${getLanguage()}\n${color}\n${text}`;
}

function trimCache(cache) {
    while (cache.size > CACHE_LIMIT) {
        const oldest = cache.keys().next().value;
        cache.get(oldest)?.dispose?.();
        cache.delete(oldest);
    }
}

export function rememberSpeechTexture(cache, key, texture) {
    caches.add(cache);
    cache.set(key, texture);
    trimCache(cache);
    return texture;
}

export function paintSpeechTexture(text, color, { width = 512, height = 256, tail = 'bottom', compact = false } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paintJaggedSpeech(canvas, text, color, { tail, compact });
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
}

export function clearSpeechCaches() {
    for (const cache of caches) {
        for (const texture of cache.values()) texture?.dispose?.();
        cache.clear();
    }
}

onLanguageChange(() => {
    clearSpeechCaches();
    globalThis.document?.fonts?.ready?.then(() => clearSpeechCaches()).catch(() => {});
});
