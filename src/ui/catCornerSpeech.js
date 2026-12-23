import * as THREE from 'three';
import { paintJaggedSpeech } from './jaggedSpeech.js';
import { getLanguage } from '../i18n/index.js';
import { gameSfx } from '../systems/gameSfx.js';

function createPortrait(host) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff6ea, 0x4a3022, 1.35));
    const key = new THREE.DirectionalLight(0xfff1dc, 2.6);
    key.position.set(0.8, 1.6, 2.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffc98a, 1.1);
    rim.position.set(-1.4, 0.8, -0.6);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 40);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(256, 256, false);
    renderer.setClearColor(0xe7d3b0, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'cat-corner-speech__portrait';
    host.appendChild(renderer.domElement);

    let current = null;

    return {
        render(model) {
            if (current) scene.remove(current);
            const clone = model.clone(true);
            clone.position.set(0, 0, 0);
            clone.rotation.set(0, 0, 0);
            clone.quaternion.identity();
            clone.scale.copy(model.scale);
            clone.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(clone);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            clone.position.sub(center);
            scene.add(clone);
            current = clone;

            // Muzzle points toward +Z. Crop tight on the eyes and ears.
            camera.fov = 24;
            camera.position.set(size.x * 0.08, size.y * 0.22, size.z * 0.52);
            camera.lookAt(0, size.y * 0.16, -0.02);
            camera.updateProjectionMatrix();
            renderer.render(scene, camera);
        }
    };
}

/** Desktop corner portrait: the cat's face plus a tipped line. */
export function createCatCornerSpeech(player) {
    const root = document.createElement('aside');
    root.className = 'cat-corner-speech';
    root.hidden = true;
    root.setAttribute('aria-live', 'polite');

    const bubble = document.createElement('canvas');
    bubble.className = 'cat-corner-speech__bubble';
    bubble.width = 560;
    bubble.height = 210;

    const face = document.createElement('div');
    face.className = 'cat-corner-speech__face';
    face.setAttribute('aria-hidden', 'true');
    root.append(bubble, face);
    document.body.appendChild(root);

    const portrait = createPortrait(face);
    let timer = null;
    let paintedId = null;
    let showing = false;
    let lastText = '';
    let lastLang = '';

    function syncPortrait() {
        if (!player.catModel) return;
        if (paintedId === player.catModelId) return;
        portrait.render(player.catModel);
        paintedId = player.catModelId;
    }

    player.ready?.then(syncPortrait).catch(() => {});

    return {
        say(text, seconds = 3.4, { meow = true } = {}) {
            if (!text) return;
            syncPortrait();
            const lang = getLanguage();
            if (text !== lastText || lang !== lastLang) {
                paintJaggedSpeech(bubble, text, '#f7f1e4', { tail: 'right' });
                lastText = text;
                lastLang = lang;
            }
            root.hidden = false;
            showing = true;
            root.classList.remove('is-in');
            void root.offsetWidth;
            root.classList.add('is-in');
            if (meow) gameSfx.playMeow();
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => {
                showing = false;
                root.hidden = true;
                root.classList.remove('is-in');
                timer = null;
            }, seconds * 1000);
        },
        isShowing() {
            return showing;
        },
        hide() {
            if (timer) clearTimeout(timer);
            timer = null;
            showing = false;
            root.hidden = true;
            root.classList.remove('is-in');
        }
    };
}
