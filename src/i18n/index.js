import en from './en.js';
import dialogEn from './dialog-en.js';
import notesEn from './notes-en.js';
import storyEn from './story-en.js';

export const LANGUAGES = [
    { id: 'en', native: 'English' },
    { id: 'my', native: 'မြန်မာ' },
    { id: 'ja', native: '日本語' }
];

// English is always there to fall back on. The other languages are fetched when somebody plays in them.
const DICTS = { en: { ...en, ...dialogEn, ...notesEn, ...storyEn } };
const FETCH = {
    my: () => Promise.all([import('./my.js'), import('./dialog-my.js'), import('./notes-my.js'), import('./story-my.js')]),
    ja: () => Promise.all([import('./ja.js'), import('./dialog-ja.js'), import('./notes-ja.js'), import('./story-ja.js')])
};

async function fetchTexts(lang) {
    if (DICTS[lang]) return;
    const files = await FETCH[lang]();
    DICTS[lang] = Object.assign({}, ...files.map((file) => file.default));
}

const FONT_HREF = {
    my: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Myanmar:wght@400;700&display=swap',
    ja: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=swap'
};
const loadedFonts = new Set();
const STORAGE_KEY = 'catrat-lang';
const listeners = new Set();

let current = 'en', wanted = 'en';

function storage() {
    try {
        return globalThis.localStorage;
    } catch {
        return null;
    }
}

function normalize(code) {
    const value = String(code || '').toLowerCase();
    if (value === 'my' || value.startsWith('my-')) return 'my';
    if (value === 'ja' || value.startsWith('ja-')) return 'ja';
    if (value === 'en' || value.startsWith('en-')) return 'en';
    return '';
}

function detect() {
    const saved = normalize(storage()?.getItem(STORAGE_KEY));
    if (saved) return saved;
    const nav = globalThis.navigator;
    const list = [...(nav?.languages || []), nav?.language].filter(Boolean);
    for (const code of list) {
        const hit = normalize(code);
        if (hit) return hit;
    }
    return 'en';
}

function interpolate(text, vars) {
    if (!vars) return text;
    return String(text).replace(/\{(\w+)\}/g, (_, key) =>
        vars[key] == null ? `{${key}}` : String(vars[key])
    );
}

export function getLanguage() {
    return current;
}

export function t(key, vars) {
    const dict = DICTS[current] || DICTS.en;
    const text = dict[key] ?? DICTS.en[key] ?? key;
    return interpolate(text, vars);
}

export function ensureLocaleFonts(lang = current) {
    const href = FONT_HREF[lang];
    const doc = globalThis.document;
    if (!href || !doc?.head || loadedFonts.has(lang)) return;
    loadedFonts.add(lang);
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.localeFont = lang;
    doc.head.appendChild(link);
}

export function applyI18n(root = globalThis.document) {
    if (!root?.querySelectorAll) return;
    root.querySelectorAll('[data-i18n]').forEach((el) => {
        el.textContent = t(el.getAttribute('data-i18n'));
    });
    root.querySelectorAll('[data-i18n-html]').forEach((el) => {
        el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
        el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
        el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
}

function paintDocument() {
    const doc = globalThis.document;
    if (!doc) return;
    doc.documentElement.lang = current === 'my' ? 'my' : current === 'ja' ? 'ja' : 'en';
    ensureLocaleFonts(current);
    applyI18n(doc);
}

/** Resolves once the texts are on the page. The last call wins. */
export async function setLanguage(code) {
    const next = wanted = normalize(code) || 'en';
    if (!DICTS[next]) {
        try { await fetchTexts(next); }
        catch (error) {
            console.error('Could not load the language', error);
            listeners.forEach((fn) => fn(current));
            return current;
        }
        if (wanted !== next) return current;
    }
    if (next === current) {
        paintDocument();
        return current;
    }
    current = next;
    try {
        storage()?.setItem(STORAGE_KEY, current);
    } catch {
        /* private mode */
    }
    paintDocument();
    listeners.forEach((fn) => {
        try {
            fn(current);
        } catch (error) {
            console.error(error);
        }
    });
    return current;
}

export function onLanguageChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export async function initI18n() {
    const lang = detect();
    // Without its texts the game still starts, in English.
    try { await fetchTexts(lang); current = lang; } catch (error) { console.error('Could not load the language', error); }
    paintDocument();
    return current;
}

export function mountLanguageSettings(pane, { after, before } = {}) {
    if (!pane || pane.querySelector('[data-language-select]')) return;
    const wrap = document.createElement('label');
    wrap.className = 'language-setting';
    wrap.innerHTML = `<span data-i18n="settings.language">Language</span>
        <select data-language-select>
            ${LANGUAGES.map((lang) => `<option value="${lang.id}">${lang.native}</option>`).join('')}
        </select>`;
    if (after?.parentNode === pane) after.after(wrap);
    else if (before?.parentNode === pane) pane.insertBefore(wrap, before);
    else pane.append(wrap);
    const select = wrap.querySelector('[data-language-select]');
    const sync = () => {
        select.value = current;
    };
    sync();
    select.addEventListener('change', () => setLanguage(select.value));
    onLanguageChange(sync);
}
