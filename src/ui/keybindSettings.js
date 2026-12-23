import {
    KEY_ACTIONS,
    actionLabel,
    assignBind,
    bindLabel,
    getBind,
    groupLabel,
    normalizeKeyCode,
    onKeybindsChange,
    resetKeybinds
} from '../core/keybinds.js';
import { PAD_BINDS, gamepadConnected, onInputDeviceChange } from '../core/gamepad.js';
import { onLanguageChange, t } from '../i18n/index.js';

/**
 * Click-a-key rebinding, laid out like the controls pages in Apex, Valorant, and Overwatch:
 * action on the left, keycap on the right, click the cap and press a replacement.
 */
export function mountKeybindSettings(host) {
    host.classList.add('kb-panel');
    let listeningId = null;
    let note = '';

    const defaultNote = () => t('controls.note');

    function render() {
        const groups = [];
        for (const action of KEY_ACTIONS) {
            if (!groups.length || groups[groups.length - 1].name !== action.group) {
                groups.push({ name: action.group, actions: [] });
            }
            groups[groups.length - 1].actions.push(action);
        }

        host.innerHTML = `
            <div class="kb-list">
                ${groups.map((group) => `
                    <p class="kb-group">${groupLabel(group.name)}</p>
                    ${group.actions.map((action) => `
                        <div class="kb-row" data-bind-row="${action.id}">
                            <span class="kb-action">${actionLabel(action.id)}</span>
                            <span class="kb-binds">
                                <button type="button" class="kb-key" data-bind="${action.id}"></button>
                                <span class="kb-key kb-key--pad" data-pad="${action.id}" hidden>${PAD_BINDS[action.id]}</span>
                            </span>
                        </div>
                    `).join('')}
                `).join('')}
                <div class="kb-row kb-row--locked" data-pad-only>
                    <span class="kb-action">${t('controls.back')}</span>
                    <span class="kb-key kb-key--pad" data-pad="back" hidden></span>
                </div>
                <div class="kb-row kb-row--locked">
                    <span class="kb-action">${t('controls.pause')}</span>
                    <span class="kb-binds">
                        <span class="kb-key kb-key--locked" aria-label="${t('controls.pauseEsc')}">ESC</span>
                        <span class="kb-key kb-key--pad" data-pad="pause" hidden>${PAD_BINDS.pause}</span>
                    </span>
                </div>
            </div>
            <p class="kb-note"></p>
            <button type="button" class="kb-reset" data-bind-reset>${t('controls.resetDefault')}</button>
        `;
        sync();
    }

    function sync() {
        const padOn = gamepadConnected();
        host.querySelector('[data-pad-only]').hidden = !padOn;
        host.querySelectorAll('[data-pad]').forEach((cap) => {
            cap.hidden = !padOn;
            cap.tabIndex = -1;
            cap.textContent = PAD_BINDS[cap.dataset.pad];
        });
        host.querySelectorAll('[data-bind]').forEach((button) => {
            const id = button.dataset.bind;
            const listening = listeningId === id;
            const label = listening ? t('controls.press') : bindLabel(getBind(id));
            const pad = padOn ? PAD_BINDS[id] : '';
            button.textContent = label;
            button.classList.toggle('is-listening', listening);
            button.closest('[data-bind-row]')?.classList.toggle('is-picked', listening);
            button.setAttribute(
                'aria-label',
                listening
                    ? t('controls.pressFor', { action: actionLabel(id) })
                    : pad
                        ? t('controls.rebindPad', { action: actionLabel(id), key: label, pad })
                        : t('controls.rebind', { action: actionLabel(id), key: label })
            );
        });
        const noteEl = host.querySelector('.kb-note');
        if (noteEl) noteEl.textContent = note || defaultNote();
    }

    function stopListen() {
        listeningId = null;
        window.removeEventListener('keydown', onListenKey, true);
        sync();
    }

    function onListenKey(event) {
        if (!listeningId) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        if (event.code === 'Escape') {
            note = t('controls.cancelled');
            stopListen();
            return;
        }
        if (event.code === 'Backspace' || event.code === 'Delete') {
            note = t('controls.unbound', { action: actionLabel(listeningId) });
            assignBind(listeningId, '');
            stopListen();
            return;
        }
        const code = normalizeKeyCode(event.code);
        const id = listeningId;
        note = assignBind(id, code) || t('controls.setTo', { action: actionLabel(id), key: bindLabel(code) });
        stopListen();
    }

    host.addEventListener('click', (event) => {
        const reset = event.target.closest('[data-bind-reset]');
        if (reset) {
            if (listeningId) stopListen();
            resetKeybinds();
            note = t('controls.restored');
            sync();
            return;
        }
        const button = event.target.closest('[data-bind]');
        if (!button) return;
        event.preventDefault();
        const id = button.dataset.bind;
        if (listeningId === id) {
            note = '';
            stopListen();
            return;
        }
        if (listeningId) window.removeEventListener('keydown', onListenKey, true);
        listeningId = id;
        note = t('controls.pressFor', { action: actionLabel(id) });
        window.addEventListener('keydown', onListenKey, true);
        sync();
    });

    host.addEventListener('mousedown', (event) => {
        if (event.target.closest('[data-bind], [data-bind-reset]')) event.preventDefault();
    });

    onKeybindsChange(() => {
        if (!listeningId) sync();
    });
    onInputDeviceChange(() => sync());
    onLanguageChange(() => render());
    render();
}

/** Two panes: General and Controls. Returns a way to jump back to General. */
export function bindSettingsTabs(root) {
    const tabs = [...root.querySelectorAll('[data-settings-tab]')];
    const panes = [...root.querySelectorAll('[data-settings-pane]')];

    function show(id) {
        tabs.forEach((tab) => {
            const on = tab.dataset.settingsTab === id;
            tab.classList.toggle('is-active', on);
            tab.setAttribute('aria-selected', String(on));
        });
        panes.forEach((pane) => {
            pane.hidden = pane.dataset.settingsPane !== id;
        });
    }

    tabs.forEach((tab) => {
        tab.addEventListener('click', () => show(tab.dataset.settingsTab));
    });

    return { show };
}
