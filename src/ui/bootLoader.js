import * as THREE from 'three';
import { t } from '../i18n/index.js';

const LABELS = [
    [/bush\.glb/i, 'boot.loading.bushes'],
    [/tree_/i, 'boot.loading.trees'],
    [/flower/i, 'boot.loading.flowers'],
    [/rat-dumb/i, 'boot.loading.rats'],
    [/rat-scout/i, 'boot.loading.scouts'],
    [/rat-pouncer/i, 'boot.loading.pouncers'],
    [/shiba/i, 'boot.loading.dog'],
    [/cat-/i, 'boot.loading.cat'],
    [/hat/i, 'boot.loading.hats'],
    [/pine_cone/i, 'boot.loading.cones'],
    [/flashbang/i, 'boot.loading.tricks'],
    [/ufo/i, 'boot.loading.ufo']
];

function labelFor(url) {
    const file = decodeURIComponent(String(url).split('/').pop() || '');
    for (const [pattern, label] of LABELS) {
        if (pattern.test(file)) return t(label);
    }
    return t('boot.loading.models');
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
const failedModels = new Set();
const retry = document.createElement('button');
retry.className = 'wood-btn';
retry.textContent = t('boot.retry');
retry.hidden = true;
retry.onclick = () => location.reload();
pctEl?.after(retry);

// The playable yard is ready at this point. Slow storage or a stalled
// service-worker install should not trap the player behind the loader.
export async function waitForOfflineSave(saving) {
    setDetail(t('boot.savingOffline'), true);
    retry.hidden = true;
    const play = document.createElement('button');
    play.className = 'wood-btn';
    play.textContent = t('boot.playWhileSaving');
    const timer = setTimeout(() => pctEl?.after(play), 15000);
    try {
        return await Promise.race([saving, new Promise(resolve => {
            play.onclick = () => resolve(null);
        })]);
    } finally {
        clearTimeout(timer);
        play.remove();
    }
}

export function offerRetry(failed = false) {
    if (failed) {
        if (titleEl) titleEl.textContent = t('boot.couldNotLoad');
        root?.setAttribute('aria-busy', 'false');
    }
    setDetail(failed ? t('boot.assetFailed') : t('boot.stillPreparing'), true);
    retry.hidden = false;
}
/** @type {HTMLElement | null} */
let heldMenu = null;
/** @type {Array<() => void>} */
let idleWaiters = [];

function paint() {
    if (fillEl) fillEl.style.width = `${Math.round(shown * 1000) / 10}%`;
    if (pctEl) pctEl.textContent = `${Math.round(shown * 100)}%`;
}

function tick() {
    const cap = hiding ? 1 : 0.97;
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
            heldMenu?.removeAttribute('inert');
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
    if (/(?:\.glb|texture\.jpg)(?:[?#]|$)/i.test(url) && !root?.hidden) failedModels.add(url);
    previousOnError?.(url);
};

/**
 * Resolves when every file that has already started loading has finished.
 * A later load does not reopen this wait.
 */
export async function whenDownloadsSettled() {
    while (downloadsPending) await new Promise(resolve => idleWaiters.push(resolve));
    if (failedModels.size) throw new Error('Model download failed: ' + [...failedModels].join(', '));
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
    retry.hidden = true;
    failedModels.clear();
    shown = floor = 0.04;
    fileRatio = 0;
    paint();
    hiding = false;
    fadeScheduled = false;
    detailLocked = false;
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
    setDetail(t('boot.ready'), true);
    if (root) root.setAttribute('aria-busy', 'false');
    retry.hidden = true;
    kick();
}

kick();

/** True while the first loading screen still covers the game. */
export const booting = () => !!root && !root.hidden;
