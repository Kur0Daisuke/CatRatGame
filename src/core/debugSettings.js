const listeners = new Set();

export const debugSettings = {
    showWireframes: false
};

export function setWireframesVisible(visible) {
    if (!import.meta.env.DEV) return;
    debugSettings.showWireframes = Boolean(visible);
    listeners.forEach((fn) => fn(debugSettings.showWireframes));
}

export function onWireframesChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}
