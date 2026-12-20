const storageKey = 'catrat-menu-seen-v1';

// Snapshot existing saves on upgrade. After that, only opening a section
// or starting a mode acknowledges its unlocks, even across page reloads.
export function createMenuHighlights(initial, storage) {
    let seen;
    try {
        storage ??= globalThis.localStorage;
        const saved = JSON.parse(storage.getItem(storageKey));
        if (Array.isArray(saved)) seen = new Set(saved);
    } catch { /* In-memory tracking when browser storage is unavailable. */ }

    function save() {
        try { storage.setItem(storageKey, JSON.stringify([...seen])); } catch { /* session only */ }
    }

    if (!seen) {
        seen = new Set(initial);
        save();
    }
    return {
        pending(ids) {
            return ids.filter(id => !seen.has(id));
        },
        acknowledge(ids) {
            const count = seen.size;
            for (const id of ids) seen.add(id);
            if (count !== seen.size) save();
        }
    };
}
