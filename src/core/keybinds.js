import { t } from '../i18n/index.js';

const STORAGE_KEY = 'catrat-keybinds';

export const KEY_ACTIONS = [
    { id: 'moveForward', label: 'Move forward', group: 'Movement', defaultCode: 'KeyW' },
    { id: 'moveLeft', label: 'Move left', group: 'Movement', defaultCode: 'KeyA' },
    { id: 'moveBack', label: 'Move back', group: 'Movement', defaultCode: 'KeyS' },
    { id: 'moveRight', label: 'Move right', group: 'Movement', defaultCode: 'KeyD' },
    { id: 'run', label: 'Run', group: 'Movement', defaultCode: 'Shift' },
    { id: 'sneak', label: 'Sneak', group: 'Movement', defaultCode: 'KeyC' },
    { id: 'pounce', label: 'Pounce', group: 'Actions', defaultCode: 'KeyE' },
    { id: 'item', label: 'Use item', group: 'Actions', defaultCode: 'KeyQ' },
    { id: 'climb', label: 'Climb tree', group: 'Actions', defaultCode: 'KeyF' },
    { id: 'journal', label: 'Contract journal', group: 'Actions', defaultCode: 'KeyJ' },
    { id: 'skill', label: 'Skill check', group: 'Actions', defaultCode: 'Space' }
];

const binds = Object.fromEntries(KEY_ACTIONS.map((action) => [action.id, action.defaultCode]));
const listeners = new Set();

const SPECIAL_LABELS = {
    Shift: 'SHIFT',
    Control: 'CTRL',
    Alt: 'ALT',
    Space: 'SPACE',
    Enter: 'ENTER',
    Tab: 'TAB',
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT'
};

function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        if (!saved || typeof saved !== 'object') return;
        for (const action of KEY_ACTIONS) {
            if (typeof saved[action.id] === 'string') binds[action.id] = saved[action.id];
        }
    } catch {
        /* keep defaults */
    }
}

function save() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(binds));
    } catch {
        /* private mode */
    }
}

function notify() {
    for (const listener of listeners) listener();
}

load();

export function getBind(actionId) {
    return binds[actionId] || '';
}

export function onKeybindsChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Collapse left/right modifiers into one bind, the way sprint is usually shown. */
export function normalizeKeyCode(code) {
    if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
    if (code === 'ControlLeft' || code === 'ControlRight') return 'Control';
    if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
    return code;
}

export function codeMatchesBind(bindCode, eventCode) {
    if (!bindCode || !eventCode) return false;
    if (bindCode === 'Shift') return eventCode === 'ShiftLeft' || eventCode === 'ShiftRight';
    if (bindCode === 'Control') return eventCode === 'ControlLeft' || eventCode === 'ControlRight';
    if (bindCode === 'Alt') return eventCode === 'AltLeft' || eventCode === 'AltRight';
    return bindCode === eventCode;
}

export function matchesBind(actionId, event) {
    return codeMatchesBind(getBind(actionId), event?.code);
}

export function bindLabel(code) {
    if (!code) return '—';
    if (SPECIAL_LABELS[code]) return SPECIAL_LABELS[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
    return code.replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase();
}

export function actionLabel(actionId) {
    return t('controls.' + actionId) || KEY_ACTIONS.find((action) => action.id === actionId)?.label || actionId;
}

export function groupLabel(group) {
    if (group === 'Movement') return t('controls.movement');
    if (group === 'Actions') return t('controls.actions');
    return group;
}

export function controlsBlurb() {
    const key = (id) => bindLabel(getBind(id));
    return t('controls.blurb', {
        keys: `${key('moveForward')} ${key('moveLeft')} ${key('moveBack')} ${key('moveRight')}`,
        run: key('run'),
        sneak: key('sneak'),
        pounce: key('pounce'),
        climb: key('climb'),
        skill: key('skill')
    });
}

/**
 * Assign a code. If another action already uses it, the two keys swap.
 * Returns a short note for the settings list.
 */
export function assignBind(actionId, code) {
    const previous = binds[actionId] || '';
    const owner = KEY_ACTIONS.find((action) => action.id !== actionId && binds[action.id] === code);
    binds[actionId] = code;
    let note = '';
    if (owner) {
        binds[owner.id] = previous && previous !== code ? previous : '';
        note = previous && previous !== code
            ? t('controls.swapped', { action: actionLabel(owner.id) })
            : t('controls.ownerUnbound', { action: actionLabel(owner.id) });
    }
    save();
    notify();
    return note;
}

export function resetKeybinds() {
    for (const action of KEY_ACTIONS) binds[action.id] = action.defaultCode;
    save();
    notify();
}
