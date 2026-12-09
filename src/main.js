import { setupScene } from './scene/sceneSetup.js';
import { prefersTouchControls } from './ui/touchControls.js';
import { initMobileDisplay } from './ui/mobileDisplay.js';
import { registerSW } from 'virtual:pwa-register';
import { bindVisualViewportLayout } from './ui/visualViewport.js';
import { startSession } from './game/session.js';

bindVisualViewportLayout();

if (prefersTouchControls()) {
    document.body.classList.add('touch-ui');
    initMobileDisplay();
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    registerSW({ immediate: true });
}

const { scene, camera, renderer, sky } = setupScene();
startSession({ scene, camera, renderer, sky });
