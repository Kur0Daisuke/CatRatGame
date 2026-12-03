/**
 * Standard gamepad layout (Xbox labels; PlayStation maps the same slots):
 * left stick move, right stick look, RT/RB run, LT/LB sneak,
 * X pounce, Y climb, A skill check / confirm, B back, Start pause.
 */

const DEAD_MOVE = 0.16;
const DEAD_LOOK = 0.2;
const MENU_ON = 0.62;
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

export const CONTROLLER_HELP =
    'Controller: left stick moves, right stick looks. RT or RB runs, LT or LB sneaks. X pounces, Y climbs, A hits the skill check. Start pauses. B backs out of menus.';

/** Shown beside the keyboard bind while a controller is plugged in. */
export const PAD_BINDS = {
    moveForward: 'LS ↑',
    moveLeft: 'LS ←',
    moveBack: 'LS ↓',
    moveRight: 'LS →',
    run: 'RT',
    sneak: 'LT',
    pounce: 'X',
    climb: 'Y',
    skill: 'A',
    pause: 'START'
};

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
    if (prev > 0) return axis > MENU_OFF ? 1 : 0;
    if (prev < 0) return axis < -MENU_OFF ? -1 : 0;
    if (axis > MENU_ON) return 1;
    if (axis < -MENU_ON) return -1;
    return 0;
}

function buttonDown(pad, index) {
    const button = pad.buttons[index];
    if (!button) return false;
    return button.pressed || button.value > 0.55;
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

function pickPad() {
    const list = navigator.getGamepads?.() || [];
    for (const pad of list) {
        if (pad && pad.connected && pad.buttons.length >= 4) return pad;
    }
    return null;
}

export function pollGamepad() {
    const pad = pickPad();
    const nextKey = pad ? `${pad.index}:${pad.id}` : '';
    if (nextKey !== connectedKey) {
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

    if (!pad) {
        frame = emptyFrame();
        return frame;
    }

    const [moveX, moveY] = radial(pad.axes[0] || 0, pad.axes[1] || 0, DEAD_MOVE);
    const [lookX, lookY] = radial(pad.axes[2] || 0, pad.axes[3] || 0, DEAD_LOOK);

    const held = emptyHeld();
    const just = emptyJust();
    for (const name of BUTTON_NAMES) {
        const index = BTN[name];
        const down = buttonDown(pad, index);
        held[name] = down;
        just[name] = down && !prevButtons[index];
        prevButtons[index] = down;
    }

    const prevStickX = menuStickX;
    const prevStickY = menuStickY;
    menuStickX = latch(pad.axes[0] || 0, menuStickX);
    menuStickY = latch(pad.axes[1] || 0, menuStickY);

    const menuX = held.left ? -1 : held.right ? 1 : menuStickX;
    const menuY = held.up ? -1 : held.down ? 1 : menuStickY;
    if (menuStickX < 0 && prevStickX >= 0) just.left = true;
    if (menuStickX > 0 && prevStickX <= 0) just.right = true;
    if (menuStickY < 0 && prevStickY >= 0) just.up = true;
    if (menuStickY > 0 && prevStickY <= 0) just.down = true;

    const used = moveX !== 0 || moveY !== 0 || lookX !== 0 || lookY !== 0
        || BUTTON_NAMES.some((name) => held[name]);
    markPadUsed(used);

    frame = {
        connected: true,
        moveX,
        moveY,
        lookX,
        lookY,
        menuX,
        menuY,
        held,
        just
    };
    return frame;
}

window.addEventListener('keydown', (event) => {
    if (event.repeat || !preferPad) return;
    preferPad = false;
    notifyDevice();
});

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
    return [...root.querySelectorAll('button, input, select, textarea')].filter((el) => {
        if (el.disabled || el.type === 'hidden') return false;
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
    list[index].focus();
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
    const list = focusablesIn(root);
    const y = repeatY(pad.menuY, delta);
    if (y) moveFocus(list, y);
    const x = repeatX(pad.menuX, delta);
    if (x && document.activeElement?.type === 'range') nudgeSlider(document.activeElement, x);
    if (pad.just.a) activateFocused(list);
}
