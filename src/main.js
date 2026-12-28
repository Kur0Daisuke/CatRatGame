import { applyTouchLayout } from './core/touchLayout.js';
import { setupScene } from './scene/sceneSetup.js';
import { prefersTouchControls } from './ui/touchControls.js';
import { initMobileDisplay } from './ui/mobileDisplay.js';
import { registerSW } from 'virtual:pwa-register';
import { bindVisualViewportLayout } from './ui/visualViewport.js';
import { startSession } from './game/session.js';
import { applyI18n, initI18n } from './i18n/index.js';
import './styles/i18n.css';

await initI18n();
applyI18n(document);
bindVisualViewportLayout();
applyTouchLayout();

if (prefersTouchControls()) {
    document.body.classList.add('touch-ui');
    initMobileDisplay();
}

// A registration can exist before its first install has finished caching.
function installGame() {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return null;
    return new Promise(resolve => {
        registerSW({
            immediate: true,
            onRegisterError: () => resolve(false),
            onRegisteredSW(_, registration) {
                const worker = registration?.installing || registration?.waiting || registration?.active;
                if (!worker) return resolve(false);
                function check() {
                    if (worker.state === 'activated' || worker.state === 'redundant') {
                        worker.removeEventListener('statechange', check);
                        resolve(worker.state === 'activated');
                    }
                }
                worker.addEventListener('statechange', check);
                check();
            }
        });
    });
}

const installation = installGame();
const { scene, camera, renderer, resolution, filmFrame, sky } = setupScene();
startSession({ scene, camera, renderer, resolution, filmFrame, sky, installation });
