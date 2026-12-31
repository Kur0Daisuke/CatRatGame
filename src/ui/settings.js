import { audioSettings, onAudioChange, setMusicVolume, setSfxVolume, setSoundEnabled } from '../core/audioSettings.js';
import { mountAimAssistControls } from '../core/aimAssist.js';
import { mountDisplaySettings } from './displaySettings.js';
import { bindSettingsTabs, mountKeybindSettings } from './keybindSettings.js';
import { catVoiceSettings, setCatChatterEnabled, setTutorialTipsEnabled } from './catTips.js';
import { onAchievementsChange, renderAchievementsHtml } from '../systems/achievements.js';
import { mountControllerSetup } from '../core/padSetup.js';
import { mountSkillControl, refreshSkillControls } from './skillControl.js';
import { createHoldRepeat, navigateDialog, onInputDeviceChange, PAD_BINDS, usingGamepad } from '../core/gamepad.js';
import { applyI18n, mountLanguageSettings, onLanguageChange, t } from '../i18n/index.js';

export function createSettings({ onChange, onRestart, onMenu, onJournal, canJournal, onSynergies, canEvolve, onGiveUp, canGiveUp }) {
    const touch = document.body.classList.contains('touch-ui');
    const controls = touch
        ? '<p data-i18n="settings.touch1">Left stick moves. Drag the garden to look.</p><p data-i18n-html="settings.touchPause1">Hold <kbd>RUN</kbd> to sprint, <kbd>SNEAK</kbd> for quiet steps</p><p data-i18n-html="settings.touchPause2"><kbd>POUNCE</kbd> attacks. <kbd>TREE</kbd> climbs or hops down</p><p data-i18n-html="settings.touchPause3"><kbd>TAP</kbd> in the zone for skill checks. Puddles restore stamina.</p>'
        : '';
    const help = touch ? t('settings.helpTouch') : t('settings.helpDesktop');
    const root = document.createElement('div');
    root.className = 'settings';
    root.hidden = true;
    root.innerHTML = `<section class="settings-panel wood-board" id="game-settings" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <p class="wood-kicker" data-i18n="menu.takeBreather">Take a breather</p>
        <h2 id="settings-title" data-i18n="settings.paused">Paused</h2>
        <div class="settings-tabs" role="tablist" aria-label="Settings sections">
            <button type="button" class="settings-tab is-active" role="tab" aria-selected="true" data-settings-tab="general" data-i18n="menu.general">General</button>
            <button type="button" class="settings-tab" role="tab" aria-selected="false" data-settings-tab="controls" data-i18n="menu.controls">Controls</button>
            <button type="button" class="settings-tab" role="tab" aria-selected="false" data-settings-tab="achievements" data-i18n="menu.achievements">Achievements</button>
        </div>
        <div class="settings-pane" data-settings-pane="general">
            <label class="wood-toggle"><input type="checkbox" id="sound-toggle"> <span data-i18n="menu.gameSound">Game sound</span></label>
            <label class="wood-slider"><span data-i18n="menu.music">Music</span><input type="range" id="music-volume" min="0" max="100" step="1"></label>
            <label class="wood-slider"><span data-i18n="menu.effects">Effects</span><input type="range" id="sfx-volume" min="0" max="100" step="1"></label>
            <label class="wood-toggle"><input type="checkbox" id="tutorial-toggle"> <span data-i18n="menu.tutorialTips">Tutorial tips</span> <span class="about-hint" data-i18n="menu.onceEach">(once each)</span></label>
            <label class="wood-toggle"><input type="checkbox" id="chatter-toggle"> <span data-i18n="menu.catLines">Random cat lines</span></label>
        </div>
        <div class="settings-pane" data-settings-pane="controls" hidden>
            <div class="settings-controls">${controls}</div>
            <p class="about-hint controller-help" data-i18n="settings.controllerHelp">Use the right stick to scroll or move through the list one row at a time.</p>
        </div>
        <div class="settings-pane" data-settings-pane="achievements" hidden>
            <div class="achievements-mount wood-body"></div>
        </div>
        <div class="settings-actions">
            <button class="resume-game wood-btn is-go" type="button"><span data-i18n="settings.resume">RESUME</span> <span>${touch ? 'PAUSE ↗' : 'ESC ↗'}</span></button>
            <button hidden class="settings-secondary wood-btn wood-btn--ghost" type="button" data-settings="synergies" data-i18n="evo.journal"></button>
            <button hidden class="settings-secondary wood-btn wood-btn--ghost" type="button" data-settings="journal" data-i18n="controls.journal">Contract journal</button>
            <button hidden class="settings-secondary wood-btn wood-btn--ghost" type="button" data-settings="giveup" data-i18n="palace.btn.giveup"></button>
            <button class="settings-secondary wood-btn wood-btn--ghost" type="button" data-settings="restart" data-i18n="settings.restart">RESTART HUNT</button>
            <button class="settings-secondary wood-btn is-quit" type="button" data-settings="menu" data-i18n="settings.menu">MAIN MENU</button>
        </div>
        <p class="settings-help">${help}</p>
    </section>`;
    document.body.appendChild(root);
    const controlsPane = root.querySelector('[data-settings-pane="controls"]');
    mountLanguageSettings(root.querySelector('[data-settings-pane="general"]'), {
        after: root.querySelector('#chatter-toggle')?.closest('label')
    });
    mountSkillControl(root.querySelector('[data-settings-pane="general"]'), { after: root.querySelector('#sfx-volume').closest('label') });
    mountAimAssistControls(controlsPane, { before: controlsPane.firstChild });
    mountControllerSetup(controlsPane);
    const controlsHost = root.querySelector('.settings-controls');
    if (!touch) mountKeybindSettings(controlsHost);
    mountDisplaySettings(root);
    const settingsTabs = bindSettingsTabs(root);
    const resume = root.querySelector('.resume-game');
    const soundToggle = root.querySelector('#sound-toggle');
    const musicSlider = root.querySelector('#music-volume');
    const sfxSlider = root.querySelector('#sfx-volume');
    let previousFocus;
    const settings = {
        get isOpen() { return !root.hidden; },
        setOpen(open) {
            if (open === settings.isOpen) return;
            root.hidden = !open;
            onChange(open);
            if (open) {
                root.querySelector('[data-settings="journal"]').hidden=!canJournal?.();
                root.querySelector('[data-settings="synergies"]').hidden=!canEvolve?.();
                root.querySelector('[data-settings="giveup"]').hidden=!canGiveUp?.();
                root.querySelector('[data-settings="restart"]').hidden=!!canGiveUp?.();
                tutorialToggle.checked = catVoiceSettings.tutorials;
                chatterToggle.checked = catVoiceSettings.chatter;
                refreshAchievements();
                refreshSkillControls();
                settingsTabs.show('general');
                previousFocus = document.activeElement;
                if (document.pointerLockElement) document.exitPointerLock();
                resume.focus();
            } else if (previousFocus?.isConnected) previousFocus.focus();
        }
    };
    root.querySelector('[data-settings="journal"]').onclick=()=>onJournal?.();
    root.querySelector('[data-settings="synergies"]').onclick=()=>onSynergies?.();
    root.querySelector('[data-settings="giveup"]').onclick=()=>onGiveUp?.();
    resume.addEventListener('click', () => settings.setOpen(false));
    root.querySelector('[data-settings="restart"]').addEventListener('click', () => onRestart?.());
    root.querySelector('[data-settings="menu"]').addEventListener('click', () => onMenu?.());
    root.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return;
        const focusable = [...root.querySelectorAll('button, input')];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });

    function syncAudioUi() {
        soundToggle.checked = audioSettings.soundEnabled;
        musicSlider.value = String(Math.round(audioSettings.musicVolume * 100));
        sfxSlider.value = String(Math.round(audioSettings.sfxVolume * 100));
    }
    syncAudioUi();
    soundToggle.addEventListener('change', () => setSoundEnabled(soundToggle.checked));
    musicSlider.addEventListener('input', () => setMusicVolume(Number(musicSlider.value) / 100));
    sfxSlider.addEventListener('input', () => setSfxVolume(Number(sfxSlider.value) / 100));
    onAudioChange(syncAudioUi);

    const achMount = root.querySelector('.achievements-mount');
    function refreshAchievements() {
        if (achMount) achMount.innerHTML = renderAchievementsHtml();
    }
    refreshAchievements();
    onAchievementsChange(refreshAchievements);

    const tutorialToggle = root.querySelector('#tutorial-toggle');
    const chatterToggle = root.querySelector('#chatter-toggle');
    tutorialToggle.checked = catVoiceSettings.tutorials;
    chatterToggle.checked = catVoiceSettings.chatter;
    tutorialToggle.addEventListener('change', () => setTutorialTipsEnabled(tutorialToggle.checked));
    chatterToggle.addEventListener('change', () => setCatChatterEnabled(chatterToggle.checked));

    const repeatY = createHoldRepeat();
    const repeatX = createHoldRepeat();
    const panel = root.querySelector('.settings-panel');
    function updateHelp() {
        resume.querySelectorAll('span')[1].textContent = usingGamepad() ? PAD_BINDS.back : touch ? 'PAUSE ↗' : 'ESC ↗';
        panel.querySelector('.settings-help').textContent = usingGamepad() ?
            t('settings.helpPad', { skill: PAD_BINDS.skill, back: PAD_BINDS.back }) : (touch ? t('settings.helpTouch') : t('settings.helpDesktop'));
    }
    onInputDeviceChange(updateHelp);
    onLanguageChange(() => {
        applyI18n(root);
        refreshAchievements();
        updateHelp();
    });
    applyI18n(root);
    updateHelp();
    settings.applyGamepad = (pad, delta) => {
        if (!pad?.connected || root.hidden) return;
        if (pad.just.b || pad.just.start) {
            settings.setOpen(false);
            return;
        }
        navigateDialog(panel, pad, delta, repeatY, repeatX);
    };
    return settings;
}
