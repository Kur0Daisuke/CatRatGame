const STORAGE_SOUND = 'catrat-sound-enabled';
const STORAGE_MUSIC = 'catrat-music-volume';
const STORAGE_SFX = 'catrat-sfx-volume';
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
    sfxVolume: readStoredVolume(STORAGE_SFX, 1)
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

export function setMusicVolume(value) {
    const next = clampVolume(value);
    if (next === audioSettings.musicVolume) return;
    audioSettings.musicVolume = next;
    write(STORAGE_MUSIC, String(next));
    notify();
}

export function setSfxVolume(value) {
    const next = clampVolume(value);
    if (next === audioSettings.sfxVolume) return;
    audioSettings.sfxVolume = next;
    write(STORAGE_SFX, String(next));
    notify();
}

export function onAudioChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export function onSoundChange(fn) {
    return onAudioChange((settings) => fn(settings.soundEnabled));
}
