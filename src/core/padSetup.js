import { buttonDown, controllerLabels, detectIcons, iconFamilies } from './controllerInput.js';
import { onLanguageChange, t } from '../i18n/index.js';

// Icon preferences are independent of the gameplay bindings.
const iconSelectors = new Set();
const iconKey = id => 'catrat-icons-v1-' + id;
let device = null;
let choice = 'auto';

export function currentIcons() {
    return choice === 'auto' ? device?.detected ?? 'xbox' : choice;
}

function refreshIcons() {
    const family = currentIcons();
    const icons = controllerLabels(family,null);
    for (const el of iconSelectors) {
        el.disabled = !device;
        const label = el.querySelector('span');
        const status = el.querySelector('strong');
        const keys = el.querySelector('b');
        if (!label || !status || !keys) continue;
        label.textContent = t('pad.icons');
        status.textContent = !device ? t('pad.connect') :
            choice === 'auto' ? t('pad.auto', { name: iconFamilies[family] }) : iconFamilies[choice];
        keys.textContent = device ? [icons.skill,icons.back,icons.pounce,icons.climb].join(' ') : '';
    }
}

export function selectIconDevice(pad) {
    device = pad ? {id:pad.id, detected:detectIcons(pad.id,pad.mapping === 'standard')} : null;
    choice = 'auto';
    if (device) {
        try {
            const saved = localStorage.getItem(iconKey(device.id));
            if (Object.hasOwn(iconFamilies,saved)) choice = saved;
        } catch { /* Storage may be unavailable. */ }
    }
    refreshIcons();
}

export function cycleIcons(step) {
    if (!device) return;
    const choices = Object.keys(iconFamilies);
    choice = choices[(choices.indexOf(choice)+step+choices.length)%choices.length];
    try { localStorage.setItem(iconKey(device.id),choice); } catch { /* Session only. */ }
    refreshIcons();
}

function addIconSelector(parent) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pad-icons';
    el.innerHTML = '<span>' + t('pad.icons') + '</span><strong aria-live="polite"></strong><b aria-hidden="true"></b>';
    el.onclick = () => cycleIcons(1);
    el.onkeydown = e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        cycleIcons(e.key === 'ArrowLeft' ? -1 : 1);
    };
    parent.prepend(el);
    iconSelectors.add(el);
    refreshIcons();
}

const steps = [
    ['up', 'pad.up'], ['down', 'pad.down'], ['left', 'pad.left'], ['right', 'pad.right'],
    ['a', 'pad.confirm'], ['b', 'pad.back'], ['start', 'pad.pause'],
    ['x', 'pad.pounce'], ['y', 'pad.climb'], ['rt', 'pad.run'], ['lt', 'pad.sneak'], ['back','controls.journal']
];
const profiles = new Map();
const key = id => 'catrat-pad-v1-' + id;
let setup = null;
let release = false;

export function profileFor(id) {
    if (!profiles.has(id)) {
        let saved;
        try { saved = JSON.parse(localStorage.getItem(key(id))); } catch { /* use defaults */ }
        profiles.set(id, saved?.start && saved?.right ? saved : null);
    }
    return profiles.get(id);
}

export function matchesControl(pad, binding) {
    if (binding.button != null) return buttonDown(pad,binding.button);
    const value = pad.axes[binding.axis];
    if (binding.axis === 9 || Math.abs(binding.rest) > 1) {
        return Math.abs(value - binding.value) < .12;
    }
    // Analog triggers can rest at -1. Match the direction of travel,
    // including a full press after a lighter calibration press.
    const rest = binding.rest ?? 0;
    const delta = value - rest;
    return delta * Math.sign(binding.value - rest) > .5;
}

function store(id, profile) {
    profiles.set(id,profile);
    try {
        if (profile) localStorage.setItem(key(id), JSON.stringify(profile));
        else localStorage.removeItem(key(id));
    } catch { /* Keep this session's mapping. */ }
}

export function startSetup(dialog, reset = false) {
    setup = {dialog, reset, step: 0, profile: {}, waiting: true};
    dialog.showModal();
}

function finish() {
    const dialog = setup.dialog;
    setup = null;
    release = true;
    dialog.close();
}

// Read raw input before the menu sees it. Require a return to neutral
// between prompts so one held button cannot confirm multiple actions.
export function captureSetup(pad) {
    if (release) {
        release = !!pad && (pad.buttons.some((_,i)=>buttonDown(pad,i)) ||
            Object.values(profileFor(pad.id) || {}).some(binding => matchesControl(pad,binding)));
        return true;
    }
    if (!setup) return false;
    const s = setup;
    const prompt = s.dialog.querySelector('h2');
    const note = s.dialog.querySelector('p');
    if (!pad) {
        prompt.textContent = t('pad.connect');
        note.textContent = t('pad.wake');
        return true;
    }
    if (s.id !== pad.id) {
        s.id = pad.id;
        s.step = 0;
        s.profile = {};
        s.waiting = true;
        s.rest = Array.from(pad.axes);
        // A pad may first become visible to the browser with Up still held.
        if (s.rest.length > 9 && Math.abs(s.rest[9]) <= 1 && s.rest[9] !== 0) s.rest[9] = 3.285714;
        if (s.rest[1] < -.5) s.rest[1] = 0;
    }
    if (s.reset) {
        store(s.id,null);
        finish();
        return true;
    }
    const [name, label] = steps[s.step];
    const skip=s.dialog.querySelector('[data-skip-journal]');
    if(skip)skip.hidden=name!=='back';
    const title = (s.step+1) + ' / ' + steps.length + '   ' + t(label);
    if (prompt.textContent !== title) {
        prompt.textContent = title;
        note.textContent = s.step < 4 ? t('pad.useStick') : t('pad.pressButton');
    }
    const button = pad.buttons.findIndex((_,i)=>buttonDown(pad,i));
    const axis = pad.axes.findIndex((v,i)=>Math.abs(v-s.rest[i])>.55);
    if (button < 0 && axis < 0) {
        s.waiting = false;
        return true;
    }
    if (s.waiting) return true;
    s.waiting = true;
    const binding = button >= 0 ? {button} : {axis,value:pad.axes[axis],rest:s.rest[axis]};
    if (Object.values(s.profile).some(b=>matchesControl(pad,b))) {
        note.textContent = t('pad.assigned');
        return true;
    }
    s.profile[name] = binding;
    if (++s.step === steps.length) {
        store(s.id,s.profile);
        finish();
    }
    return true;
}

export function mountControllerSetup(pane) {
    const host = document.createElement('div');
    host.className = 'pad-setup';
    host.innerHTML = `<button type="button" class="wood-btn">${t('pad.setup')}</button>
        <button type="button" class="wood-btn wood-btn--ghost">${t('pad.reset')}</button>`;
    pane.prepend(host);
    addIconSelector(pane);
    const dialog = document.createElement('dialog');
    dialog.className = 'wood-board controller-wizard';
    dialog.innerHTML = '<div class="wood-kicker">' + t('pad.kicker') + '</div><h2 aria-live="polite">' + t('pad.release') + '</h2><p></p><button type="button" class="wood-btn">' + t('pad.cancel') + '</button>';
    document.body.append(dialog);
    host.firstElementChild.onclick = () => startSetup(dialog);
    host.lastElementChild.onclick = () => startSetup(dialog,true);
    dialog.querySelector('button').onclick = finish;
    const skip=document.createElement('button');
    skip.type='button';skip.className='wood-btn';skip.dataset.skipJournal='';
    skip.textContent=t('pad.skipJournal');skip.hidden=true;dialog.append(skip);
    skip.onclick=()=>{
        if(setup&&steps[setup.step]?.[0]==='back'){
            store(setup.id,setup.profile);finish();
        }
    };
    dialog.addEventListener('close',()=>{skip.hidden=true;});
    addIconSelector(dialog);
    dialog.addEventListener('cancel', e => {e.preventDefault();finish();});
    dialog.addEventListener('keydown', e => e.stopPropagation());
    onLanguageChange(() => {
        host.firstElementChild.textContent = t('pad.setup');
        host.lastElementChild.textContent = t('pad.reset');
        dialog.querySelector('.wood-kicker').textContent = t('pad.kicker');
        skip.textContent=t('pad.skipJournal');
        dialog.querySelector('.wood-btn').textContent = t('pad.cancel');
        refreshIcons();
    });
}
