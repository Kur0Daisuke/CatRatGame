import * as THREE from 'three';

const LABELS = [
    [/bush\.glb/i, 'Loading bushes'],
    [/tree_/i, 'Loading trees'],
    [/flower/i, 'Loading flowers'],
    [/rat-dumb/i, 'Loading rats'],
    [/rat-scout/i, 'Loading scouts'],
    [/rat-pouncer/i, 'Loading pouncers'],
    [/shiba/i, 'Loading the dog'],
    [/cat-/i, 'Loading your cat'],
    [/hat/i, 'Loading hats'],
    [/pine_cone/i, 'Loading pine cones'],
    [/flashbang/i, 'Loading tricks'],
    [/ufo/i, 'Loading the night visitor']
];

function labelFor(url) {
    const file = decodeURIComponent(String(url).split('/').pop() || '');
    for (const [pattern, label] of LABELS) {
        if (pattern.test(file)) return label;
    }
    return 'Loading models';
}

const root = document.getElementById('boot-loader');
const titleEl = root?.querySelector('.boot-loader__title');
const detailEl = root?.querySelector('.boot-loader__detail');
const fillEl = root?.querySelector('.boot-loader__fill');
const pctEl = root?.querySelector('.boot-loader__pct');

let fileRatio = 0;
let floor = 0.04;
let shown = 0.04;
let hiding = false;
let detailLocked = false;
let raf = 0;
let hideTimer = 0;
let fadeScheduled = false;
let downloadsPending = false;
/** @type {HTMLElement | null} */
let heldMenu = null;
/** @type {Array<() => void>} */
let idleWaiters = [];

function paint() {
    if (fillEl) fillEl.style.width = `${Math.round(shown * 1000) / 10}%`;
    if (pctEl) pctEl.textContent = `${Math.round(shown * 100)}%`;
}

function tick() {
    const cap = hiding ? 1 : 0.9;
    const target = Math.min(cap, Math.max(floor, fileRatio * 0.9));
    shown += (target - shown) * (hiding ? 0.18 : 0.14);
    if (Math.abs(target - shown) < 0.004) shown = target;
    paint();
    if (hiding && shown >= 0.995 && !fadeScheduled) {
        fadeScheduled = true;
        root?.classList.add('is-leaving');
        hideTimer = window.setTimeout(() => {
            if (root) {
                root.hidden = true;
                root.classList.remove('is-leaving');
            }
            hiding = false;
            fadeScheduled = false;
            floor = 0.04;
        }, 420);
        raf = 0;
        return;
    }
    const moving = Math.abs(target - shown) > 0.004;
    if (!moving && !downloadsPending && !hiding) {
        raf = 0;
        return;
    }
    raf = requestAnimationFrame(tick);
}

function kick() {
    if (!raf) raf = requestAnimationFrame(tick);
}

const manager = THREE.DefaultLoadingManager;
const previousOnStart = manager.onStart;
const previousOnLoad = manager.onLoad;
const previousOnProgress = manager.onProgress;
const previousOnError = manager.onError;

manager.onStart = (url, loaded, total) => {
    downloadsPending = true;
    previousOnStart?.(url, loaded, total);
    kick();
};

manager.onProgress = (url, loaded, total) => {
    downloadsPending = total > 0 && loaded < total;
    fileRatio = total > 0 ? loaded / total : 0;
    if (!detailLocked && url) setDetail(labelFor(url));
    previousOnProgress?.(url, loaded, total);
    kick();
};

manager.onLoad = () => {
    downloadsPending = false;
    fileRatio = Math.max(fileRatio, 1);
    previousOnLoad?.();
    const waiters = idleWaiters;
    idleWaiters = [];
    waiters.forEach((resolve) => resolve());
    kick();
};

manager.onError = (url) => {
    previousOnError?.(url);
};

/**
 * Resolves when every file that has already started loading has finished.
 * A later load does not reopen this wait.
 */
export function whenDownloadsSettled(timeoutMs = 20000) {
    if (!downloadsPending) return Promise.resolve();
    return new Promise((resolve) => {
        const timer = window.setTimeout(resolve, timeoutMs);
        idleWaiters.push(() => {
            window.clearTimeout(timer);
            resolve();
        });
    });
}

export function setDetail(text, lock = false) {
    if (detailLocked && !lock) return;
    if (lock) detailLocked = true;
    if (detailEl && text) detailEl.textContent = text;
}

export function setFloor(value) {
    floor = Math.max(floor, value);
    kick();
}

export function holdMenu(menuEl) {
    heldMenu = menuEl;
    menuEl?.setAttribute('inert', '');
}

export function show(title, detail) {
    window.clearTimeout(hideTimer);
    hiding = false;
    fadeScheduled = false;
    detailLocked = false;
    floor = Math.max(0.04, Math.min(shown, 0.2));
    if (root) {
        root.hidden = false;
        root.classList.remove('is-leaving');
        root.setAttribute('aria-busy', 'true');
    }
    if (title && titleEl) titleEl.textContent = title;
    if (detail) setDetail(detail);
    heldMenu?.setAttribute('inert', '');
    kick();
}

export function finish() {
    detailLocked = true;
    floor = 1;
    fileRatio = 1;
    hiding = true;
    setDetail('Ready', true);
    if (root) root.setAttribute('aria-busy', 'false');
    heldMenu?.removeAttribute('inert');
    kick();
}

kick();
