import * as THREE from 'three';
import { Entity } from '../core/entity.js';
import { gameSfx } from '../systems/gameSfx.js';
import { paintSpeechTexture, rememberSpeechTexture, speechCacheKey } from './speechCache.js';

const _world = new THREE.Vector3();

/** Rats and the dog only show a line when the cat is this close on the ground. */
export const SPEECH_HEAR_RANGE = 8.5;

/** Drawn after soap bubbles, puddle ripples, and the ghosted cat. */
export const SPEECH_RENDER_ORDER = 12;

// Shared guard sprites also display alert icons. Only rendered dialogue counts.
let lastLine = -Infinity;
export function markSpeech() {
    if (this.renderOrder === SPEECH_RENDER_ORDER) lastLine = performance.now();
}
export function worldSpeechVisible() {
    return performance.now() - lastLine < 120;
}

export function speakerNearCat(worldPos, range = SPEECH_HEAR_RANGE) {
    const cat = Entity.player?.entity?.container?.position;
    if (!cat || !worldPos) return false;
    const dx = cat.x - worldPos.x;
    const dz = cat.z - worldPos.z;
    return dx * dx + dz * dz <= range * range;
}

/** Short world-space line, same idea as the rat chat sprites. */
export class SpeechBubble {
    constructor(parent, { y = 0.9, color = '#f4e2b8', voice = null } = {}) {
        this.parent = parent;
        this.y = y;
        this.color = color;
        /** @type {'dog' | 'cat' | null} */
        this.voice = voice;
        this.textures = new Map();
        this.sprite = null;
        this.timer = null;
        this.showing = false;
    }

    isShowing() {
        return this.showing;
    }

    syncNear() {
        if (!this.sprite || this.voice === 'cat') return;
        this.parent.getWorldPosition(_world);
        this.sprite.visible = speakerNearCat(_world);
    }

    setHeight(y) {
        this.y = y;
        if (this.sprite) this.sprite.position.y = y;
    }

    say(text, seconds = 2.8, { meow = true, voice = true } = {}) {
        if (!text || !this.parent) return;
        this.hide();
        this.showing = true;
        const material = new THREE.SpriteMaterial({
            map: this.textureFor(text),
            transparent: true,
            depthTest: true,
            depthWrite: false
        });
        this.sprite = new THREE.Sprite(material);
        this.sprite.renderOrder = SPEECH_RENDER_ORDER;
        this.sprite.onBeforeRender = markSpeech;
        this.sprite.scale.set(1.7, 0.85, 1);
        this.sprite.position.set(0, this.y, 0);
        this.parent.add(this.sprite);
        this.parent.getWorldPosition(_world);
        if (this.voice !== 'cat') this.sprite.visible = speakerNearCat(_world);
        if (voice && this.voice === 'dog') gameSfx.playDogSpeak(_world);
        else if (this.voice === 'cat' && meow) gameSfx.playMeow();
        this.timer = setTimeout(() => this.hide(), seconds * 1000);
    }

    hide() {
        this.showing = false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        if (this.sprite) {
            this.parent.remove(this.sprite);
            this.sprite.material.dispose();
            this.sprite = null;
        }
    }

    textureFor(text) {
        const key = speechCacheKey(text, this.color);
        const cached = this.textures.get(key);
        if (cached) return cached;
        return rememberSpeechTexture(this.textures, key, paintSpeechTexture(text, this.color));
    }
}
