const STORAGE_SOUND = 'catrat-sound-enabled';
const STORAGE_MUSIC = 'catrat-music-volume';
const STORAGE_SFX = 'catrat-sfx-volume';
const STORAGE_VOICE = 'catrat-voice-volume';
const STORAGE_DUCKING = 'catrat-dialogue-reduction';
const listeners = new Set();

function readStoredBool(key, fallback) {
    try {
        const v = localStorage.getItem(key);
        if (v === '0') return false;
        if (v === '1') return true;
    } catch {
        /* ignore */
    }
    return fallback;
}

function readStoredVolume(key, fallback = 1) {
    try {
        const v = parseFloat(localStorage.getItem(key));
        if (Number.isFinite(v)) return clampVolume(v);
    } catch {
        /* ignore */
    }
    return fallback;
}

function clampVolume(value) {
    return Math.min(1, Math.max(0, Number(value) || 0));
}

function write(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {
        /* ignore */
    }
}

function notify() {
    listeners.forEach((fn) => fn(audioSettings));
}

export const audioSettings = {
    soundEnabled: readStoredBool(STORAGE_SOUND, true),
    musicVolume: readStoredVolume(STORAGE_MUSIC, 1),
    sfxVolume: readStoredVolume(STORAGE_SFX, 1),
    voiceVolume: readStoredVolume(STORAGE_VOICE, 1),
    dialogueReduction: readStoredVolume(STORAGE_DUCKING, .62)
};

export function isSoundEnabled() {
    return audioSettings.soundEnabled;
}

export function setSoundEnabled(enabled) {
    const next = Boolean(enabled);
    if (next === audioSettings.soundEnabled) return;
    audioSettings.soundEnabled = next;
    write(STORAGE_SOUND, next ? '1' : '0');
    notify();
}

function setLevel(field, key, value) {
    const next = clampVolume(value);
    if (next === audioSettings[field]) return;
    audioSettings[field] = next;
    write(key, String(next));
    notify();
}

export const setMusicVolume = value => setLevel('musicVolume', STORAGE_MUSIC, value);
export const setSfxVolume = value => setLevel('sfxVolume', STORAGE_SFX, value);
export const setVoiceVolume = value => setLevel('voiceVolume', STORAGE_VOICE, value);
export const setDialogueReduction = value => setLevel('dialogueReduction', STORAGE_DUCKING, value);

export function onAudioChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export function onSoundChange(fn) {
    return onAudioChange((settings) => fn(settings.soundEnabled));
}
