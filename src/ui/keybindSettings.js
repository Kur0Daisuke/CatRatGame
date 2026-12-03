import {
    KEY_ACTIONS,
    actionLabel,
    assignBind,
    bindLabel,
    getBind,
    normalizeKeyCode,
    onKeybindsChange,
    resetKeybinds
} from '../core/keybinds.js';

/**
 * Click-a-key rebinding, laid out like the controls pages in Apex, Valorant, and Overwatch:
 * action on the left, keycap on the right, click the cap and press a replacement.
 */
export function mountKeybindSettings(host) {
    host.classList.add('kb-panel');
    let listeningId = null;
    let note = '';

    const defaultNote = 'Click a key, then press a new one. Esc cancels. Backspace clears it.';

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
                    <p class="kb-group">${group.name}</p>
                    ${group.actions.map((action) => `
                        <div class="kb-row" data-bind-row="${action.id}">
                            <span class="kb-action">${action.label}</span>
                            <button type="button" class="kb-key" data-bind="${action.id}"></button>
                        </div>
                    `).join('')}
                `).join('')}
                <div class="kb-row kb-row--locked">
                    <span class="kb-action">Pause</span>
                    <span class="kb-key kb-key--locked" aria-label="Pause is Escape">ESC</span>
                </div>
            </div>
            <p class="kb-note"></p>
            <button type="button" class="kb-reset" data-bind-reset>Reset to default</button>
        `;
        sync();
    }

    function sync() {
        host.querySelectorAll('[data-bind]').forEach((button) => {
            const id = button.dataset.bind;
            const listening = listeningId === id;
            const label = listening ? 'PRESS' : bindLabel(getBind(id));
            button.textContent = label;
            button.classList.toggle('is-listening', listening);
            button.closest('[data-bind-row]')?.classList.toggle('is-picked', listening);
            button.setAttribute(
                'aria-label',
                listening ? `Press a key for ${actionLabel(id)}` : `${actionLabel(id)}, ${label}. Click to rebind.`
            );
        });
        const noteEl = host.querySelector('.kb-note');
        if (noteEl) noteEl.textContent = note || defaultNote;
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
            note = 'Rebind cancelled.';
            stopListen();
            return;
        }
        if (event.code === 'Backspace' || event.code === 'Delete') {
            note = `${actionLabel(listeningId)} is unbound.`;
            assignBind(listeningId, '');
            stopListen();
            return;
        }
        const code = normalizeKeyCode(event.code);
        const id = listeningId;
        note = assignBind(id, code) || `${actionLabel(id)} set to ${bindLabel(code)}.`;
        stopListen();
    }

    host.addEventListener('click', (event) => {
        const reset = event.target.closest('[data-bind-reset]');
        if (reset) {
            if (listeningId) stopListen();
            resetKeybinds();
            note = 'Controls restored.';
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
        note = `Press a key for ${actionLabel(id)}.`;
        window.addEventListener('keydown', onListenKey, true);
        sync();
    });

    host.addEventListener('mousedown', (event) => {
        if (event.target.closest('[data-bind], [data-bind-reset]')) event.preventDefault();
    });

    onKeybindsChange(() => {
        if (!listeningId) sync();
    });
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
