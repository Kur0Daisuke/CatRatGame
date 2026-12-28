const KEY = 'catrat-graphics', listeners = new Set();
export const GRAPHICS = ['auto', 'low', 'medium', 'high', 'best'];

/**
 * What a level means on this screen. `ratio` is the number of rendered pixels per CSS pixel, `floor` the lowest the
 * automatic level may go when the game stutters, and `shadow` scales the size of every shadow map.
 */
export function graphicsPlan(level, { touch = false, dpr = 1 } = {}) {
    const fixed = (ratio, shadow) => ({ ratio, floor: ratio, shadow });
    if (level === 'low') return fixed(Math.min(dpr, 1), 0.5);
    if (level === 'medium') return fixed(Math.min(dpr, 1.5), 0.75);
    if (level === 'high') return fixed(Math.min(dpr, 2), 1);
    if (level === 'best') return fixed(Math.min(3, Math.max(dpr, 1.5)), 2);
    const ratio = Math.min(dpr, 2);
    return { ratio, floor: Math.min(ratio, touch ? 1.2 : 0.8), shadow: touch ? 0.75 : 1 };
}

function stored() {
    try { const level = localStorage.getItem(KEY); return GRAPHICS.includes(level) ? level : 'auto'; } catch { return 'auto'; }
}

export const graphics = {
    level: stored(),
    get plan() {
        const touch = matchMedia('(pointer: coarse)').matches || matchMedia('(hover: none)').matches;
        return graphicsPlan(graphics.level, { touch, dpr: window.devicePixelRatio || 1 });
    },
    set(level) {
        if (!GRAPHICS.includes(level) || level === graphics.level) return;
        graphics.level = level;
        try { localStorage.setItem(KEY, level); } catch { /* private mode */ }
        for (const fn of listeners) fn(level);
    },
    onChange(fn) { listeners.add(fn); }
};

/** The size of a shadow map that is `full` pixels wide on a normal computer. */
export const shadowRes = full => Math.min(4096, Math.round(full * graphics.plan.shadow));
