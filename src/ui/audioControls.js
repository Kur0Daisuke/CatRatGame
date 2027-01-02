import {
    audioSettings, onAudioChange, setSoundEnabled, setMusicVolume,
    setSfxVolume, setVoiceVolume, setDialogueReduction
} from '../core/audioSettings.js';

const sliders = [
    ['music-volume', 'music', 'musicVolume', setMusicVolume],
    ['sfx-volume', 'effects', 'sfxVolume', setSfxVolume],
    ['voice-volume', 'voices', 'voiceVolume', setVoiceVolume],
    ['dialogue-reduction', 'ducking', 'dialogueReduction', setDialogueReduction]
];

export function audioControls(prefix = '') {
    return sliders.map(([id, label]) => `
        <label class="wood-slider audio-level">
            <span data-i18n="menu.${label}"></span>
            <input type="range" id="${prefix}${id}" min="0" max="100" step="1">
            <b aria-hidden="true"></b>
        </label>`).join('');
}

export function bindAudioControls(root, prefix = '') {
    const toggle = root.querySelector('#' + prefix + 'sound-toggle');
    toggle.addEventListener('change', () => setSoundEnabled(toggle.checked));
    const controls = sliders.map(([id, , field, set]) => {
        const input = root.querySelector('#' + prefix + id);
        input.addEventListener('input', () => set(input.valueAsNumber / 100));
        return {input, field};
    });
    function sync() {
        toggle.checked = audioSettings.soundEnabled;
        for (const {input, field} of controls) {
            const percent = Math.round(audioSettings[field] * 100);
            input.value = String(percent);
            input.setAttribute('aria-valuetext', percent + '%');
            input.nextElementSibling.textContent = percent + '%';
        }
    }
    sync();
    onAudioChange(sync);
}
