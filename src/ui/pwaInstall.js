import { t } from '../i18n/index.js';

export function isStandalonePwa() {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        Boolean(navigator.standalone)
    );
}

function isIos() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/**
 * @param {{ onInstalled?: () => void }} [options]
 */
export function createPwaInstallPrompt(options = {}) {
    if (isStandalonePwa()) {
        return { root: null, destroy() {} };
    }

    let deferredPrompt = null;

    const root = document.createElement('div');
    root.className = 'pwa-install';
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const showIosHint = touch && isIos();

    if (showIosHint) root.classList.add('is-ios');
    root.innerHTML = showIosHint
        ? `
        <p class="pwa-install__label">${t('pwa.label')}</p>
        <p class="pwa-install__copy">${t('pwa.ios')}</p>
    `
        : `
        <p class="pwa-install__label">${t('pwa.label')}</p>
        <p class="pwa-install__copy">${t('pwa.copy')}</p>
        <button type="button" class="pwa-install__btn">${t('pwa.install')}</button>
    `;

    if (showIosHint) {
        root.hidden = false;
        return { root, destroy() { root.remove(); } };
    }

    root.hidden = true;
    const btn = root.querySelector('.pwa-install__btn');
    const copy = root.querySelector('.pwa-install__copy');

    async function triggerInstall() {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        root.hidden = true;
        if (choice.outcome === 'accepted') options.onInstalled?.();
    }

    btn?.addEventListener('click', () => {
        void triggerInstall();
    });

    function onBeforeInstallPrompt(event) {
        event.preventDefault();
        deferredPrompt = event;
        root.hidden = false;
        if (copy) copy.textContent = 'Fullscreen, no browser bars.';
    }

    function onInstalled() {
        deferredPrompt = null;
        root.hidden = true;
        options.onInstalled?.();
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);

    return {
        root,
        destroy() {
            window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
            window.removeEventListener('appinstalled', onInstalled);
            root.remove();
        }
    };
}
