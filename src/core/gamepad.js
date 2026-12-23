/**
 * Standard gamepad layout (Xbox labels; PlayStation maps the same slots):
 * left stick move, right stick look, RT/RB run, LT/LB sneak,
 * X pounce, Y climb, A skill check / confirm, B back, Start pause.
 */

import { selectIconDevice, currentIcons, cycleIcons, captureSetup, profileFor, matchesControl } from './padSetup.js';
import { controllerLabels, buttonDown, readDpad, createPadSelector } from './controllerInput.js';

const DEAD_MOVE = 0.16;
const DEAD_LOOK = 0.2;
const MENU_ON = 0.5;
const MENU_OFF = 0.4;

const BTN = {
    a: 0,
    b: 1,
    x: 2,
    y: 3,
    lb: 4,
    rb: 5,
    lt: 6,
    rt: 7,
    back: 8,
    start: 9,
    l3: 10,
    r3: 11,
    up: 12,
    down: 13,
    left: 14,
    right: 15
};

const BUTTON_NAMES = Object.keys(BTN);

export const CONTROLLER_HELP = 'Use the right stick to scroll or move through the list one row at a time.';
let activeIcons = currentIcons();
export const PAD_BINDS = controllerLabels(activeIcons, null);
let activeProfile = null;

const deviceListeners = new Set();
let frame = null;
let preferPad = false;
let connectedKey = '';
let toastTimer = 0;
let prevButtons = new Array(16).fill(false);
let menuStickX = 0;
let menuStickY = 0;

function emptyJust() {
    return Object.fromEntries(BUTTON_NAMES.map((name) => [name, false]));
}

function emptyHeld() {
    return Object.fromEntries(BUTTON_NAMES.map((name) => [name, false]));
}

function emptyFrame() {
    return {
        connected: false,
        moveX: 0,
        moveY: 0,
        lookX: 0,
        lookY: 0,
        menuX: 0,
        menuY: 0,
        held: emptyHeld(),
        just: emptyJust()
    };
}

function notifyDevice() {
    document.body?.classList.toggle('using-pad', preferPad);
    for (const listener of deviceListeners) listener(preferPad);
}

export function usingGamepad() {
    return preferPad;
}

export function gamepadConnected() {
    return connectedKey !== '';
}

export function onInputDeviceChange(listener) {
    deviceListeners.add(listener);
    return () => deviceListeners.delete(listener);
}

export function gamepadFrame() {
    return frame;
}

function radial(x, y, dead) {
    const mag = Math.hypot(x, y);
    if (mag < dead || mag === 0) return [0, 0];
    const scaled = Math.min(1, (mag - dead) / (1 - dead));
    return [(x / mag) * scaled, (y / mag) * scaled];
}

function latch(axis, prev) {
    if (prev > 0 && axis > MENU_OFF) return 1;
    if (prev < 0 && axis < -MENU_OFF) return -1;
    if (axis > MENU_ON) return 1;
    if (axis < -MENU_ON) return -1;
    return 0;
}

function showToast(text) {
    if (typeof document === 'undefined') return;
    let el = document.querySelector('.pad-toast');
    if (!el) {
        el = document.createElement('div');
        el.className = 'pounce-toast success pad-toast';
        el.setAttribute('role', 'status');
        document.body.appendChild(el);
    }
    el.textContent = text;
    el.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
        el.hidden = true;
    }, 2200);
}

function markPadUsed(active) {
    if (!active || preferPad) return;
    preferPad = true;
    notifyDevice();
}

const selectPad = createPadSelector();
function pickPad() {
    try {
        return selectPad(navigator.getGamepads?.() || []);
    } catch {
        // Some embedded browsers forbid Gamepad API access.
        return null;
    }
}

export function pollGamepad() {
    const pad = pickPad();
    const nextKey = pad ? `${pad.index}:${pad.id}` : '';
    if (nextKey !== connectedKey) {
        activeProfile = pad ? profileFor(pad.id) : null;
        selectIconDevice(pad);
        activeIcons = currentIcons();
        Object.assign(PAD_BINDS, controllerLabels(activeIcons, activeProfile));
        const hadPad = connectedKey !== '';
        connectedKey = nextKey;
        prevButtons = new Array(16).fill(false);
        menuStickX = 0;
        menuStickY = 0;
        if (pad && !hadPad) showToast('Controller connected');
        else if (!pad && hadPad) showToast('Controller disconnected');
        else if (pad) showToast('Controller connected');
        if (!pad && preferPad) preferPad = false;
        notifyDevice();
    }

    if (captureSetup(pad) || !pad) {
        prevButtons.fill(false);
        menuStickX = menuStickY = 0;
        frame = emptyFrame();
        return frame;
    }

    const profile = profileFor(pad.id);
    if (profile !== activeProfile || activeIcons !== currentIcons()) {
        activeIcons = currentIcons();
        activeProfile = profile;
        Object.assign(PAD_BINDS, controllerLabels(activeIcons, profile));
        notifyDevice();
    }
    const assigned = name => matchesControl(pad, profile[name]);
    const [dx, dy] = profile ?
        [Number(assigned('right'))-Number(assigned('left')),Number(assigned('down'))-Number(assigned('up'))] :
        readDpad(pad);
    const [moveX, moveY] = radial(pad.axes[0] || 0, pad.axes[1] || 0, DEAD_MOVE);
    const lookAxis = i => {
        if (profile && Object.values(profile).some(binding => binding.axis === i)) return 0;
        return pad.axes[i] || 0;
    };
    const [lookX, lookY] = radial(lookAxis(2), lookAxis(3), DEAD_LOOK);

    const held = emptyHeld();
    const just = emptyJust();
    for (const name of BUTTON_NAMES) {
        const index = BTN[name];
        const down = profile?.[name] ? assigned(name) :
            name === 'up' ? dy < 0 : name === 'down' ? dy > 0 :
            name === 'left' ? dx < 0 : name === 'right' ? dx > 0 :
            (!profile || !Object.values(profile).some(binding=>binding.button===index)) && buttonDown(pad, index);
        held[name] = down;
        just[name] = down && !prevButtons[index];
        prevButtons[index] = down;
    }

    const prevStickX = menuStickX;
    const prevStickY = menuStickY;
    menuStickX = latch(pad.axes[0] || 0, menuStickX);
    menuStickY = latch(pad.axes[1] || 0, menuStickY);

    const menuX = dx || menuStickX;
    const menuY = dy || menuStickY;
    if (menuStickX < 0 && prevStickX >= 0) just.left = true;
    if (menuStickX > 0 && prevStickX <= 0) just.right = true;
    if (menuStickY < 0 && prevStickY >= 0) just.up = true;
    if (menuStickY > 0 && prevStickY <= 0) just.down = true;

    const used = moveX !== 0 || moveY !== 0 || lookX !== 0 || lookY !== 0
        || BUTTON_NAMES.some((name) => held[name]);
    markPadUsed(used);

    frame = {
        connected: true,
        moveX: dx || dy ? dx : moveX,
        moveY: dx || dy ? dy : moveY,
        lookX,
        lookY,
        menuX,
        menuY,
        held,
        just
    };
    return frame;
}

function switchToKeyboard(event) {
    if (event.repeat || !preferPad) return;
    preferPad = false;
    notifyDevice();
}
window.addEventListener('keydown', switchToKeyboard, true);
window.addEventListener('pointerdown', switchToKeyboard, true);

export function createHoldRepeat(delay = 0.32, interval = 0.14) {
    let wait = 0;
    let dir = 0;
    return (value, delta) => {
        const sign = value > 0.45 ? 1 : value < -0.45 ? -1 : 0;
        if (!sign) {
            dir = 0;
            wait = 0;
            return 0;
        }
        if (sign !== dir) {
            dir = sign;
            wait = delay;
            return sign;
        }
        wait -= delta;
        if (wait > 0) return 0;
        wait = interval;
        return sign;
    };
}

export function focusablesIn(root) {
    if (!root) return [];
    return [...root.querySelectorAll('button, input, select, textarea, [data-pad]')].filter((el) => {
        if (el.disabled || el.type === 'hidden' || el.matches('[data-bind], [data-bind-reset]')) return false;
        if (el.closest('[hidden]')) return false;
        return el.getClientRects().length > 0;
    });
}

export function moveFocus(list, step) {
    if (!list.length || !step) return;
    const current = list.indexOf(document.activeElement);
    const index = current < 0
        ? (step > 0 ? 0 : list.length - 1)
        : (current + step + list.length) % list.length;
    list[index].focus({preventScroll:true});
    list[index].scrollIntoView({block:'nearest',inline:'nearest'});
}

export function nudgeSlider(el, dir) {
    if (el?.type !== 'range' || !dir) return false;
    const min = Number(el.min);
    const max = Number(el.max);
    const stepAttr = Number(el.step);
    const step = stepAttr > 1 ? stepAttr : Math.max((max - min) / 20, 1);
    const next = Math.min(max, Math.max(min, Number(el.value) + dir * step));
    el.value = String(next);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
}

export function activateFocused(list) {
    const el = document.activeElement;
    if (!list.includes(el)) {
        list[0]?.focus();
        return;
    }
    if (el.type === 'checkbox') {
        el.checked = !el.checked;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return;
    }
    if (el.type === 'range') return;
    el.click();
}

export function navigateDialog(root, pad, delta, repeatY, repeatX) {
    const y = repeatY(pad.menuY, delta);
    const x = repeatX(pad.menuX, delta);
    if (Math.abs(pad.lookY) > .15) {
        const pane = [...root.querySelectorAll('.settings-pane:not([hidden]), .achievements-body, .wood-body, .settings-controls, .wood-board')]
            .find(el => el.clientHeight && el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY));
        (pane || root).scrollTop += pad.lookY * 540 * delta;
    }
    const tabStep = Number(pad.just.rb) - Number(pad.just.lb);
    if (!x && !y && !tabStep && !pad.just.a) return;
    const list = focusablesIn(root);
    const current = document.activeElement;
    const tabs = list.filter(el => el.matches('[role="tab"], [data-board-tab]'));
    if (tabs.length && (tabStep || (x && tabs.includes(current)))) {
        const from = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true' || t.classList.contains('is-active'));
        const tab = tabs[(Math.max(0,from) + (tabStep || x) + tabs.length) % tabs.length];
        tab.click();
        tab.focus();
        return;
    }
    if (x && current?.matches('.pad-icons') && list.includes(current)) return cycleIcons(x);
    if (y) moveFocus(list, y);
    else if (x && !nudgeSlider(current, x)) moveFocus(list, x);
    if (pad.just.a) activateFocused(list);
}
