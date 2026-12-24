import * as THREE from 'three';
import { SPEECH_RENDER_ORDER } from '../ui/speechBubble.js';

let sleepZTexture = null;

function getSleepZTexture() {
    if (sleepZTexture) return sleepZTexture;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#f7f4ea';
    ctx.font = '700 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Z', 32, 34);
    sleepZTexture = new THREE.CanvasTexture(canvas);
    sleepZTexture.colorSpace = THREE.SRGBColorSpace;
    sleepZTexture.needsUpdate = true;
    return sleepZTexture;
}

export function makeSleepZs() {
    const group = new THREE.Group();
    group.visible = false;
    const map = getSleepZTexture();
    const sprites = [];
    for (let i = 0; i < 3; i++) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map,
            transparent: true,
            depthWrite: false,
            opacity: 0
        }));
        sprite.renderOrder = SPEECH_RENDER_ORDER;
        group.add(sprite);
        sprites.push(sprite);
    }
    return { group, sprites };
}

export function tickSleepZs(effect, elapsed) {
    if (!effect) return;
    effect.group.visible = true;
    for (let i = 0; i < effect.sprites.length; i++) {
        const sprite = effect.sprites[i];
        const u = (elapsed * 0.22 + i / 3) % 1;
        sprite.position.set(0.02 + i * 0.03, 0.38 + u * 0.62, 0);
        sprite.scale.setScalar(0.15 + u * 0.16);
        sprite.material.opacity = Math.sin(u * Math.PI) * 0.92;
    }
}
