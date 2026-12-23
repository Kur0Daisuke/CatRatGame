import { t } from '../i18n/index.js';

/** Browser keys this game writes. Prefix match also catches anything added later. */
const PREFIX = 'catrat-';

export function resetAllSavedData() {
    try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key?.startsWith(PREFIX)) keys.push(key);
        }
        keys.forEach((key) => localStorage.removeItem(key));
    } catch {
        /* private mode */
    }
}

/** Two-step erase control for the General settings pane. Reloads so memory matches storage. */
export function mountResetDataControl(pane) {
    if (!pane || pane.querySelector('[data-reset-ask]')) return;
    const wrap = document.createElement('div');
    wrap.className = 'settings-reset';
    wrap.innerHTML = `
        <button type="button" class="wood-btn wood-btn--ghost" data-reset-ask data-i18n="settings.reset">Reset all data</button>
        <div class="settings-reset-confirm" hidden>
            <p class="settings-reset-note" data-i18n="settings.resetNote">Erases pending score uploads, tutorial progress, skill-check difficulty, achievements, unlocks, Zen, seen tips, keybinds, and sound settings saved in this browser.</p>
            <div class="settings-reset-actions">
                <button type="button" class="wood-btn wood-btn--danger" data-reset-confirm data-i18n="settings.erase">Erase everything</button>
                <button type="button" class="wood-btn wood-btn--ghost" data-reset-cancel data-i18n="settings.cancel">Cancel</button>
            </div>
        </div>`;
    pane.appendChild(wrap);
    const ask = wrap.querySelector('[data-reset-ask]');
    const confirmBox = wrap.querySelector('.settings-reset-confirm');
    ask.addEventListener('click', () => {
        ask.hidden = true;
        confirmBox.hidden = false;
        confirmBox.scrollIntoView({ block: 'nearest' });
        wrap.querySelector('[data-reset-confirm]').focus();
    });
    wrap.querySelector('[data-reset-cancel]').addEventListener('click', () => {
        confirmBox.hidden = true;
        ask.hidden = false;
        ask.focus();
    });
    wrap.querySelector('[data-reset-confirm]').addEventListener('click', () => {
        resetAllSavedData();
        window.location.reload();
    });
}
