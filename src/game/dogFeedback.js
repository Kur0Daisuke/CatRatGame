import * as THREE from 'three';
import { DOG } from './dogPursuit.js';

// The Shiba is a static mesh with local +Z up and -Y forward. Blend the
// neck into the shoulders and keep the paws fixed for both expressions.
export function prepareDogExpressions(model) {
    const parts = [];
    model.traverse((mesh) => {
        if (!mesh.isMesh) return;
        const geo = mesh.geometry;
        const p = geo.attributes.position;
        const tilt = new Float32Array(p.count * 3);
        const point = new Float32Array(p.count * 3);
        const sniff = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), front = -p.getY(i), h = p.getZ(i);
            const weight = THREE.MathUtils.smoothstep(front, 0.10, 0.54) * THREE.MathUtils.smoothstep(h, -0.18, 0.27);
            const ear = THREE.MathUtils.smoothstep(h, 0.70, 0.96);
            const j = i * 3;
            // Rotate the right foreleg forward around its shoulder. The chest
            // blends into the pose while the other three paws stay grounded.
            const paw = THREE.MathUtils.smoothstep(x, -0.08, 0) *
                THREE.MathUtils.smoothstep(front, 0.05, 0.14) *
                (1 - THREE.MathUtils.smoothstep(h, -0.45, -0.13));
            const reach = front - 0.27, drop = h + 0.24;
            point[j + 1] = (reach + drop) * paw;
            point[j + 2] = (reach - drop) * paw;
            tilt[j] = -0.28 * (h - 0.35) * weight;
            tilt[j + 2] = (0.28 * x + 0.08 * ear) * weight;
            sniff[j + 1] = (0.16 * (front - 0.25) - 0.5 * (h - 0.26)) * weight;
            sniff[j + 2] = -(0.18 + 0.55 * (front - 0.25) + 0.14 * (h - 0.26)) * weight;
        }
        geo.morphTargetsRelative = true;
        geo.morphAttributes.position = [new THREE.BufferAttribute(tilt, 3), new THREE.BufferAttribute(sniff, 3), new THREE.BufferAttribute(point, 3)];
        mesh.updateMorphTargets();
        parts.push(mesh);
    });
    return parts;
}

export function poseDog(dog) {
    const { state, worldTime: t, model, footY } = dog;
    const curious = state === 'suspicious' && t < dog.listenUntil;
    const sniff = (state === 'suspicious' && !curious) || state === 'search' || state === 'inspect';
    const crouch = state === 'windup' || (state === 'inspect' && dog.actionLeft < DOG.windup);
    for (const part of dog.expressions) {
        part.morphTargetInfluences[0] = curious ? 1 : state === 'greet' ? 0.45 : 0;
        part.morphTargetInfluences[1] = sniff ? 0.87 + 0.12 * Math.sin(t * 21) : crouch ? 0.3 : 0;
    }
    if (crouch || state === 'slide') {
        const amount = crouch ? 1 - dog.actionLeft / DOG.windup : dog.actionLeft / DOG.slide;
        model.scale.y = model.scale.x * (1 - 0.26 * amount);
        model.position.y = footY * (model.scale.y / model.scale.x);
        model.rotation.x = (crouch ? 0.17 : -0.22) * amount;
        model.rotation.z = 0;
    } else if (state === 'dash') {
        const arc = Math.sin(Math.PI * dog.actionLeft / DOG.dashTime);
        model.position.y = footY + 0.27 * arc;
        model.rotation.x = 0.2 * Math.cos(Math.PI * dog.actionLeft / DOG.dashTime);
    } else if (state === 'hunt' && dog.tier === 4) {
        model.rotation.x = 0.05 + Math.sin(t * 16) * 0.045;
    }
}

export function createDogFeedback(parent) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = '900 112px Arial';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#fff7dc';
    ctx.fillStyle = '#de2310';
    ctx.strokeText('!', 48, 105);
    ctx.fillText('!', 48, 105);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
    alert.visible = false;
    alert.scale.set(0.55, 0.74, 1);
    parent.add(alert);
    alert.name = 'dogWarning';

    function hide() {
        alert.visible = false;
        alert.material.rotation = 0;
        alert.scale.set(0.55, 0.74, 1);
    }

    function update(dog, cat) {
        const { state, actionLeft } = dog;
        const preparing = state === 'windup' || state === 'inspect';
        if (!cat.isDeployed || cat.isAbducted || cat.invisible ||
            !(preparing || (state === 'hunt' && dog.seeingCat))) return hide();

        alert.visible = true;
        alert.position.y = dog.modelHeight + (dog.speech.isShowing() ? 1.05 : 0.36);
        // Sync the shake with the growl, including the end of a bush inspection.
        const urgent = preparing && actionLeft <= DOG.windup;
        const wave = urgent ? Math.sin((DOG.windup - actionLeft) * 54) : 0;
        alert.material.rotation = wave * 0.32;
        const size = urgent ? 1.25 + Math.abs(wave) * 0.14 : 1;
        alert.scale.set(0.55 * size, 0.74 * size, 1);
    }
    return { hide, update };
}
