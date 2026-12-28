const KEY = 'catrat-touch-layout';
export const TOUCH_EDGE = { min: 10, max: 25, step: 5 }, TOUCH_OPACITY = { min: 30, max: 100, step: 10 };

const snap = (value, { min, max, step }, fallback) => {
    const n = Number(value ?? NaN);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, min + Math.round((n - min) / step) * step)) : fallback;
};
/** Repairs whatever was stored. `edge` is in pixels and `opacity` in percent. */
export const readTouchLayout = raw => ({ edge: snap(raw?.edge, TOUCH_EDGE, 25), opacity: snap(raw?.opacity, TOUCH_OPACITY, 80) });

function stored() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
export const touchLayout = readTouchLayout(stored());

export function applyTouchLayout(change = null) {
    if (change) {
        Object.assign(touchLayout, readTouchLayout({ ...touchLayout, ...change }));
        try { localStorage.setItem(KEY, JSON.stringify(touchLayout)); } catch { /* private mode */ }
    }
    const { style } = document.documentElement;
    style.setProperty('--touch-edge', touchLayout.edge + 'px');
    style.setProperty('--touch-calm', String(touchLayout.opacity / 100));
}
