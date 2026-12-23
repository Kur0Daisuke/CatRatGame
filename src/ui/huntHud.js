import { bindLabel, getBind, onKeybindsChange } from '../core/keybinds.js';
import { PAD_BINDS, usingGamepad, onInputDeviceChange } from '../core/gamepad.js';
import { onLanguageChange, t } from '../i18n/index.js';
import '../styles/huntHud.css';

export function mountHuntHud(status, top) {
    const emblem = document.createElement('div');
    emblem.className = 'hud-emblem';
    emblem.setAttribute('aria-hidden','true');
    emblem.innerHTML = `<svg viewBox="0 0 36 30" fill="currentColor">
        <path d="M6 9c-3 2-4 5-3 9 1 5 6 7 13 7h12c3 0 6-2 6-4l-7-7-4-2a6 6 0 1 0-11-3c-2-1-4-1-6 0Z"/>
        <path d="M9 23C0 23 0 12 5 8S9 2 5 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="25" cy="17" r="1.6" fill="#261e17"/>
    </svg><svg viewBox="0 0 32 32" fill="currentColor">
        <path d="M16 0C18 12 20 14 32 16 20 18 18 20 16 32 14 20 12 18 0 16 12 14 14 12 16 0Z"/>
    </svg>`;
    top.prepend(emblem);
    const hints = document.createElement('div');
    hints.className = 'hunt-inputs';
    const pause = document.createElement('button');
    pause.className = 'hunt-pause';
    pause.type = 'button';
    pause.setAttribute('aria-label', t('hud.pause'));
    pause.innerHTML = '<span></span><i aria-hidden="true"></i>';
    status.append(hints,pause);
    function refresh() {
        const pad = usingGamepad();
        pause.setAttribute('aria-label', t('hud.pause'));
        pause.querySelector('span').textContent = pad ? PAD_BINDS.pause : 'Esc';
        hints.replaceChildren();
        for(const action of ['sneak','run','pounce']){
            const entry=document.createElement('span');
            const key=document.createElement('kbd');
            key.textContent=pad ? PAD_BINDS[action] : bindLabel(getBind(action));
            entry.append(key, t('hud.' + action));
            hints.append(entry);
        }
    }
    onInputDeviceChange(refresh);
    onKeybindsChange(refresh);
    onLanguageChange(refresh);
    refresh();
    return pause;
}
