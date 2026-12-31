import {SEAL_ROOMS} from './royalSeals.js';

// The minigames under the lawn stay a secret in the main menu until the cat has been down there in Zen.

export const foundKey = 'catrat-found-rooms-v1';

export function createFound(storage) {
    try { storage ??= globalThis.localStorage; } catch { /* session only */ }
    let rooms = new Set();
    try { const saved = JSON.parse(storage?.getItem(foundKey) ?? '[]'); if (Array.isArray(saved)) rooms = new Set(SEAL_ROOMS.filter(id => saved.includes(id))); } catch { /* session only */ }
    /** True if this one is new. */
    function find(id) {
        if (!SEAL_ROOMS.includes(id) || rooms.has(id)) return false;
        rooms.add(id); try { storage?.setItem(foundKey,JSON.stringify([...rooms])); } catch { /* session only */ } return true;
    }
    return {find,has:id => rooms.has(id),get rooms() { return SEAL_ROOMS.filter(id => rooms.has(id)); },get count() { return rooms.size; },
        /** Whoever has won a room already knows where it is. */
        adopt(list) { for (const id of list) find(id); }};
}
export const found = createFound();
