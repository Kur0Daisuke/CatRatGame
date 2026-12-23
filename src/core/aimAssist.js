import { onLanguageChange, t } from '../i18n/index.js';

const STORAGE_ENABLED = 'catrat-aim-assist';
const STORAGE_STRENGTH = 'catrat-aim-assist-strength';
const listeners = new Set();

function readStoredBool(key) {
    try {
        const value = localStorage.getItem(key);
        if (value === '0') return false;
        if (value === '1') return true;
    } catch {
        /* private mode */
    }
    return null;
}

function readStoredStrength() {
    try {
        const value = parseFloat(localStorage.getItem(STORAGE_STRENGTH));
        if (Number.isFinite(value)) return clampStrength(value);
    } catch {
        /* private mode */
    }
    return 1;
}

function clampStrength(value) {
    return Math.min(1, Math.max(0, Number(value) || 0));
}

function write(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {
        /* private mode */
    }
}

function notify() {
    listeners.forEach((fn) => fn(aimAssistSettings));
}

/** Phone starts with assist on. Desktop starts off until the player turns it on. */
function defaultEnabled() {
    return document.body.classList.contains('touch-ui');
}

const storedEnabled = readStoredBool(STORAGE_ENABLED);

export const aimAssistSettings = {
    enabled: storedEnabled == null ? null : storedEnabled,
    strength: readStoredStrength()
};

export function isAimAssistEnabled() {
    if (aimAssistSettings.enabled == null) return defaultEnabled();
    return aimAssistSettings.enabled;
}

/** 0 when assist is off. Otherwise the saved strength, where 1 matches the original pull. */
export function aimAssistAmount() {
    if (!isAimAssistEnabled()) return 0;
    return aimAssistSettings.strength;
}

export function setAimAssistEnabled(enabled) {
    const next = Boolean(enabled);
    if (next === isAimAssistEnabled() && aimAssistSettings.enabled != null) return;
    aimAssistSettings.enabled = next;
    write(STORAGE_ENABLED, next ? '1' : '0');
    notify();
}

export function setAimAssistStrength(value) {
    const next = clampStrength(value);
    if (next === aimAssistSettings.strength) return;
    aimAssistSettings.strength = next;
    write(STORAGE_STRENGTH, String(next));
    notify();
}

export function onAimAssistChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

/** Checkbox plus strength slider. `before` inserts the controls at that node. */
export function mountAimAssistControls(pane, { before = null } = {}) {
    if (!pane || pane.querySelector('[data-aim-assist]')) return;
    const wrap = document.createElement('div');
    wrap.className = 'aim-assist-settings';
    wrap.innerHTML = `
        <label class="wood-toggle"><input type="checkbox" data-aim-assist> <span data-i18n="settings.aimAssist">Aim assist</span> <span class="about-hint" data-i18n="settings.aimHint">(turns toward a nearby rat)</span></label>
        <label class="wood-slider"><span data-i18n="settings.strength">Strength</span><input type="range" data-aim-strength min="0" max="100" step="5"></label>
    `;
    pane.insertBefore(wrap, before);
    const toggle = wrap.querySelector('[data-aim-assist]');
    const slider = wrap.querySelector('[data-aim-strength]');

    function sync() {
        toggle.checked = isAimAssistEnabled();
        slider.value = String(Math.round(aimAssistSettings.strength * 100));
        slider.disabled = !toggle.checked;
        wrap.classList.toggle('is-off', !toggle.checked);
    }
    sync();
    toggle.addEventListener('change', () => setAimAssistEnabled(toggle.checked));
    slider.addEventListener('input', () => setAimAssistStrength(Number(slider.value) / 100));
    onAimAssistChange(sync);
    onLanguageChange(() => {
        wrap.querySelector('[data-i18n="settings.aimAssist"]').textContent = t('settings.aimAssist');
        wrap.querySelector('[data-i18n="settings.aimHint"]').textContent = t('settings.aimHint');
        wrap.querySelector('[data-i18n="settings.strength"]').textContent = t('settings.strength');
    });
}
