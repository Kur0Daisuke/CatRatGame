import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { PLAY_RADIUS, YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { bindLabel, getBind } from '../core/keybinds.js';
import { usingGamepad } from '../core/gamepad.js';
import { createSoftPointsMaterial } from './softParticleTexture.js';
import { SpeechBubble } from '../ui/speechBubble.js';
import { gameSfx } from './gameSfx.js';
import { isZenUnlocked, shouldOfferPortal, unlockZen } from '../game/zenRules.js';
import { unlockHat } from '../game/wardrobe.js';
import { applyEquippedHat } from '../game/catHats.js';

const ENTER_RANGE = 1.7;
const PARTICLE_COUNT = 56;

const VISITOR_COATS = {
    blue: '/models/cat-blue.glb',
    white: '/models/cat-white.glb'
};

const SHOTS = [
    { id: 'establish', duration: 1.05 },
    { id: 'emerge', duration: 3.15 },
    { id: 'talk', duration: 2.7, line: 'You found the quiet door.' },
    { id: 'talk', duration: 3.35, line: 'In there, the rats never run out. Catch them until your lives do.' },
    { id: 'talk', duration: 2.7, line: 'That hunt is called Zen. It waits on the menu.' },
    { id: 'dog', duration: 2.45, line: 'Watch out for the dog.', warn: true },
    { id: 'talk', duration: 2.55, line: 'It still takes lives. That part never changed.', warn: true },
    { id: 'mystery', duration: 3.05, line: 'And watch out for the other thing.', warn: true },
    { id: 'mystery', duration: 2.7, line: 'I will not name it. You will know.', warn: true },
    { id: 'leave', duration: 1.75 },
    { id: 'close', duration: 1.05 }
];

function smooth(t) {
    const x = THREE.MathUtils.clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
}

function portalForced() {
    if (!import.meta.env.DEV) return false;
    return new URLSearchParams(window.location.search).has('portal');
}

function pickSpot() {
    for (let i = 0; i < 16; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 9 + Math.random() * 12;
        const x = YARD_CENTER_X + Math.cos(angle) * dist;
        const z = YARD_CENTER_Z + Math.sin(angle) * dist;
        if (Math.hypot(x, z) < PLAY_RADIUS - 6) return { x, z };
    }
    return { x: YARD_CENTER_X - 10, z: YARD_CENTER_Z + 4 };
}

function loadCoat(url) {
    return new GLTFLoader().loadAsync(url).then(({ scene }) => {
        scene.traverse((child) => {
            if (child.isMesh) child.castShadow = true;
        });
        return scene;
    });
}

function makeFallbackCat() {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: 0x6f8eaa, roughness: 0.55 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), material);
    body.scale.set(1, 0.72, 1.35);
    body.position.y = 0.28;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), material);
    head.position.set(0, 0.5, 0.18);
    head.castShadow = true;
    const earGeo = new THREE.ConeGeometry(0.06, 0.14, 6);
    const earL = new THREE.Mesh(earGeo, material);
    const earR = new THREE.Mesh(earGeo, material);
    earL.position.set(-0.08, 0.66, 0.12);
    earR.position.set(0.08, 0.66, 0.12);
    group.add(body, head, earL, earR);
    return group;
}

function cloneVisitor(template) {
    const model = template.clone(true);
    model.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        child.castShadow = true;
        child.material = Array.isArray(child.material)
            ? child.material.map((material) => material.clone())
            : child.material.clone();
    });
    return model;
}

export function createZenPortal({ scene, player, camera, getDogPosition, canInteract, onBegin, onEnd }) {
    const coats = {
        blue: loadCoat(VISITOR_COATS.blue).catch((error) => {
            console.error('Could not load the portal cat:', error);
            return null;
        }),
        white: loadCoat(VISITOR_COATS.white).catch(() => null)
    };

    const root = new THREE.Group();
    root.visible = false;
    scene.add(root);

    const ringMat = new THREE.MeshStandardMaterial({
        color: 0xc9b6ff,
        emissive: 0x6a48d8,
        emissiveIntensity: 1.35,
        roughness: 0.28,
        metalness: 0.15
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 14, 48), ringMat);
    const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.08, 0.02, 10, 40),
        new THREE.MeshBasicMaterial({ color: 0xe7dcff, transparent: true, opacity: 0.85 })
    );
    const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.84, 40),
        new THREE.MeshBasicMaterial({
            color: 0x7a5cff,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
    );
    const glow = new THREE.Mesh(
        new THREE.CircleGeometry(1.45, 40),
        new THREE.MeshBasicMaterial({
            color: 0xcbb6ff,
            transparent: true,
            opacity: 0.34,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
    );
    glow.position.z = -0.01;
    disc.position.z = 0.01;
    ring.position.z = 0.02;
    halo.position.z = 0.035;
    const ringPivot = new THREE.Group();
    ringPivot.rotation.x = -Math.PI / 2;
    ringPivot.position.y = 0.06;
    ringPivot.add(glow, disc, ring, halo);
    root.add(ringPivot);

    const motePositions = new Float32Array(PARTICLE_COUNT * 3);
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const motes = new THREE.Points(moteGeo, createSoftPointsMaterial({
        color: new THREE.Color(0xefe6ff),
        size: 0.16,
        opacity: 0.9,
        blending: THREE.AdditiveBlending
    }));
    root.add(motes);

    const light = new THREE.PointLight(0xb794ff, 0, 7, 2);
    light.position.y = 0.45;
    root.add(light);

    const visitorAnchor = new THREE.Group();
    visitorAnchor.visible = false;
    scene.add(visitorAnchor);
    const visitorModel = new THREE.Group();
    visitorAnchor.add(visitorModel);
    const speech = new SpeechBubble(visitorAnchor, { y: 1.15, color: '#efe6ff', voice: 'cat' });

    const promptEl = document.createElement('div');
    promptEl.className = 'pounce-prompt portal-prompt';
    promptEl.hidden = true;
    document.body.appendChild(promptEl);

    const captionEl = document.createElement('div');
    captionEl.className = 'zen-caption';
    captionEl.hidden = true;
    captionEl.innerHTML = `
        <p class="zen-caption__kicker">A cat from the door</p>
        <p class="zen-caption__line"></p>
        <button type="button" class="zen-caption__skip" hidden>Skip</button>
    `;
    document.body.appendChild(captionEl);
    const captionLine = captionEl.querySelector('.zen-caption__line');
    const captionSkip = captionEl.querySelector('.zen-caption__skip');
    captionSkip.addEventListener('click', () => skip());

    const screen = new THREE.Vector3();
    const camDesired = new THREE.Vector3();
    const lookDesired = new THREE.Vector3();
    const look = new THREE.Vector3();
    const side = new THREE.Vector3();
    const moteSpin = new Float32Array(PARTICLE_COUNT);

    let placed = false;
    let used = false;
    let running = false;
    let shot = 0;
    let shotTime = 0;
    let skipArmed = 0;
    let spin = 0;
    let portalYaw = 0;
    let visitorReady = false;
    let visitorToken = 0;
    const spot = { x: 0, z: 0 };

    for (let i = 0; i < PARTICLE_COUNT; i++) moteSpin[i] = Math.random() * Math.PI * 2;

    function promptKeyLabel() {
        if (usingGamepad()) return 'Y';
        return document.body.classList.contains('touch-ui') ? 'UP' : bindLabel(getBind('climb'));
    }

    function hidePrompt() {
        promptEl.hidden = true;
    }

    function clearVisitor() {
        visitorToken += 1;
        speech.hide();
        visitorModel.clear();
        visitorAnchor.visible = false;
        visitorReady = false;
    }

    function hideDoor() {
        placed = false;
        root.visible = false;
        light.intensity = 0;
        hidePrompt();
        clearVisitor();
        if (document.body.dataset.door === 'open') delete document.body.dataset.door;
    }

    function place(at = pickSpot()) {
        used = false;
        running = false;
        placed = true;
        spot.x = at.x;
        spot.z = at.z;
        const ground = sampleTerrainHeight(spot.x, spot.z);
        root.position.set(spot.x, ground, spot.z);
        root.visible = true;
        root.scale.setScalar(1);
        ringPivot.scale.setScalar(1);
        disc.material.opacity = 0.55;
        glow.material.opacity = 0.34;
        const dx = YARD_CENTER_X - spot.x;
        const dz = YARD_CENTER_Z - spot.z;
        portalYaw = Math.atan2(dx, dz);
        light.intensity = 2.4;
        clearVisitor();
        document.body.dataset.door = 'open';
    }

    function dismiss() {
        running = false;
        hideDoor();
        captionEl.hidden = true;
    }

    function rollForHunt(mode) {
        hideDoor();
        captionEl.hidden = true;
        if (!shouldOfferPortal({
            unlocked: isZenUnlocked(),
            mode,
            roll: Math.random(),
            force: portalForced()
        })) return;
        place();
    }

    function inRange() {
        if (!placed || used || running) return false;
        const pos = player.container.position;
        return Math.hypot(pos.x - spot.x, pos.z - spot.z) <= ENTER_RANGE;
    }

    function showPrompt() {
        const y = sampleTerrainHeight(spot.x, spot.z) + 1.15;
        screen.set(spot.x, y, spot.z);
        screen.project(camera);
        if (screen.z > 1) {
            hidePrompt();
            return;
        }
        const sx = (screen.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-screen.y * 0.5 + 0.5) * window.innerHeight;
        promptEl.hidden = false;
        promptEl.innerHTML = `<span class="pounce-prompt-key">${promptKeyLabel()}</span><span class="portal-prompt-label">Door</span>`;
        promptEl.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -130%)`;
    }

    function standVisitor() {
        visitorAnchor.position.set(spot.x, 0, spot.z);
    }

    async function mountVisitor() {
        const token = ++visitorToken;
        const coatId = player.catModelId === 'blue' ? 'white' : 'blue';
        const template = await coats[coatId];
        if (token !== visitorToken || !running) return;
        visitorModel.clear();
        const model = template ? cloneVisitor(template) : makeFallbackCat();
        model.position.y = -0.72;
        model.scale.setScalar(0.2);
        visitorModel.add(model);
        standVisitor();
        visitorAnchor.visible = true;
        visitorReady = true;
    }

    function faceAnchor(anchor, targetX, targetZ) {
        const yaw = Math.atan2(targetX - anchor.position.x, targetZ - anchor.position.z);
        applyTerrainPose(anchor, yaw, 0);
    }

    function setCaption(line, warn = false) {
        captionEl.hidden = false;
        captionLine.textContent = line || '';
        captionEl.classList.toggle('is-warning', warn);
    }

    function enterShot(spec) {
        if (spec.line) {
            setCaption(spec.line, spec.warn === true);
            speech.say(spec.line, Math.max(1.4, spec.duration - 0.2), { meow: spec.id !== 'dog' });
            if (spec.id === 'dog') gameSfx.playMeow();
        } else if (spec.id === 'leave' || spec.id === 'close') {
            speech.hide();
            captionLine.textContent = '';
        }
        if (spec.id === 'emerge') {
            gameSfx.playTeleport();
            standVisitor();
            visitorAnchor.visible = true;
            void mountVisitor();
        }
    }

    function beginCutscene() {
        if (!placed || used || running) return false;
        used = true;
        running = true;
        shot = 0;
        shotTime = 0;
        skipArmed = 0;
        hidePrompt();
        captionSkip.hidden = true;
        setCaption('');
        look.set(spot.x, sampleTerrainHeight(spot.x, spot.z) + 1.1, spot.z);
        const faceYaw = Math.atan2(spot.x - player.container.position.x, spot.z - player.container.position.z);
        player.headingYaw = faceYaw;
        applyTerrainPose(player.container, faceYaw, 0);
        onBegin?.();
        enterShot(SHOTS[0]);
        return true;
    }

    function tryInteract() {
        if (!inRange() || !canInteract?.()) return false;
        return beginCutscene();
    }

    function portalFocus(y = 1.15) {
        lookDesired.set(spot.x, sampleTerrainHeight(spot.x, spot.z) + y, spot.z);
    }

    function offsetAround(angle, radius, height, target) {
        const ground = sampleTerrainHeight(spot.x, spot.z);
        target.set(
            spot.x + Math.sin(angle) * radius,
            ground + height,
            spot.z + Math.cos(angle) * radius
        );
    }

    function twoShot(target, focus) {
        const cat = player.container.position;
        const guest = visitorAnchor.position;
        const midX = (cat.x + guest.x) * 0.5;
        const midZ = (cat.z + guest.z) * 0.5;
        side.set(guest.z - cat.z, 0, cat.x - guest.x);
        if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
        side.normalize();
        const ground = sampleTerrainHeight(midX, midZ);
        target.set(midX, ground, midZ).addScaledVector(side, 3.35);
        target.y = ground + 1.55;
        focus.set(midX, ground + 0.62, midZ);
    }

    function mysteryShot(target, focus, u) {
        const ground = sampleTerrainHeight(spot.x, spot.z);
        const angle = portalYaw + Math.PI * 0.85 + u * 0.35;
        target.set(
            spot.x + Math.sin(portalYaw + 0.6) * 3.1,
            ground + 1.05,
            spot.z + Math.cos(portalYaw + 0.6) * 3.1
        );
        focus.set(
            spot.x + Math.sin(angle) * 16,
            ground + 0.35,
            spot.z + Math.cos(angle) * 16
        );
    }

    function dogShot(target, focus) {
        const dog = getDogPosition?.() ?? { x: YARD_CENTER_X, y: 0, z: YARD_CENTER_Z };
        const dx = dog.x - spot.x;
        const dz = dog.z - spot.z;
        const len = Math.hypot(dx, dz) || 1;
        const ground = sampleTerrainHeight(dog.x, dog.z);
        target.set(
            dog.x + (dx / len) * 2.4 + 1.6,
            ground + 1.35,
            dog.z + (dz / len) * 2.4 - 1.1
        );
        focus.set(dog.x, ground + 0.7, dog.z);
    }

    function applyShot(spec, u, delta) {
        const eased = smooth(u);
        let speed = 2.4;
        if (spec.id === 'establish') {
            offsetAround(portalYaw + Math.PI * 0.72, 5.1, 2.15, camDesired);
            portalFocus(1.2);
        } else if (spec.id === 'emerge') {
            const sweep = portalYaw + Math.PI * 0.72 + eased * Math.PI * 1.15;
            const lift = 1.35 + Math.sin(eased * Math.PI) * 0.85;
            offsetAround(sweep, 4.35 - eased * 0.45, lift, camDesired);
            const rise = sampleTerrainHeight(visitorAnchor.position.x, visitorAnchor.position.z);
            lookDesired.set(visitorAnchor.position.x, rise + 0.35 + eased * 0.45, visitorAnchor.position.z);
            speed = 2.1;
        } else if (spec.id === 'dog') {
            dogShot(camDesired, lookDesired);
            speed = 4.6;
        } else if (spec.id === 'mystery') {
            mysteryShot(camDesired, lookDesired, eased);
            speed = 1.6;
        } else if (spec.id === 'close') {
            const cat = player.container.position;
            const yaw = player.headingYaw || portalYaw;
            camDesired.set(
                cat.x + Math.sin(yaw) * 5.4,
                cat.y + 2.3,
                cat.z + Math.cos(yaw) * 5.4
            );
            lookDesired.set(cat.x, cat.y + 0.5, cat.z);
            speed = 2.6;
        } else {
            twoShot(camDesired, lookDesired);
            speed = spec.id === 'leave' ? 2.2 : 2.8;
        }

        const blend = 1 - Math.exp(-speed * delta);
        camera.position.lerp(camDesired, blend);
        look.lerp(lookDesired, blend);
        camera.lookAt(look);

        const model = visitorModel.children[0];
        if (model && visitorReady) {
            if (spec.id === 'emerge') {
                model.position.y = THREE.MathUtils.lerp(-0.72, 0, eased);
                model.scale.setScalar(THREE.MathUtils.lerp(0.18, 1, eased));
                model.rotation.y = (1 - eased) * Math.PI * 2;
            } else if (spec.id === 'leave' || spec.id === 'close') {
                const sink = spec.id === 'close' ? 1 : eased;
                model.position.y = THREE.MathUtils.lerp(0, -0.8, sink);
                model.scale.setScalar(THREE.MathUtils.lerp(1, 0.16, sink));
            } else {
                model.position.y = Math.sin(spin * 2.1) * 0.035;
                model.scale.setScalar(1);
                model.rotation.y = 0;
            }
            const lookAway = spec.id === 'dog' || spec.id === 'mystery';
            const lookX = lookAway ? lookDesired.x : player.container.position.x;
            const lookZ = lookAway ? lookDesired.z : player.container.position.z;
            faceAnchor(visitorAnchor, lookX, lookZ);
        }

        if (spec.id === 'close') {
            const s = 1 - eased;
            root.scale.setScalar(Math.max(0.04, s));
            disc.material.opacity = 0.55 * s;
            glow.material.opacity = 0.34 * s;
            light.intensity = 2.4 * s;
        } else {
            const pulse = 1 + Math.sin(spin * 3.2) * 0.035;
            ringPivot.scale.setScalar(spec.id === 'establish' ? THREE.MathUtils.lerp(1, 1.12, eased) : pulse);
        }
    }

    function finishCutscene() {
        if (!running) return;
        running = false;
        placed = false;
        speech.hide();
        captionEl.hidden = true;
        if (document.body.dataset.door === 'open') delete document.body.dataset.door;
        root.visible = false;
        light.intensity = 0;
        clearVisitor();
        unlockZen();
        if (unlockHat('fisher', { equip: true })) applyEquippedHat(player.catModel, { roll: false });
        const focus = player.container.position;
        const dx = camera.position.x - focus.x;
        const dz = camera.position.z - focus.z;
        const dist = Math.hypot(dx, dz) || 1;
        const yaw = Math.atan2(dx, dz);
        const pitch = THREE.MathUtils.clamp(Math.atan2(camera.position.y - focus.y, dist), 0.22, 1.15);
        onEnd?.({ yaw, pitch });
    }

    function skip() {
        if (!running || skipArmed < 0.75) return false;
        finishCutscene();
        return true;
    }

    function update(delta) {
        spin += delta;
        if (placed && root.visible) {
            ring.rotation.z = spin * 0.85;
            halo.rotation.z = -spin * 1.35;
            const attr = moteGeo.getAttribute('position');
            for (let i = 0; i < PARTICLE_COUNT; i++) {
                const lane = i % 3;
                const speed = (0.7 + lane * 0.45) * (i % 2 === 0 ? 1 : -1);
                const a = moteSpin[i] + spin * speed;
                const radius = 0.22 + lane * 0.28 + (i % 5) * 0.035;
                const y = 0.08 + Math.sin(spin * 2.4 + moteSpin[i]) * 0.045 + lane * 0.03;
                attr.setXYZ(i, Math.cos(a) * radius, y, Math.sin(a) * radius);
            }
            attr.needsUpdate = true;
            if (!running) {
                const pulse = 0.5 + Math.sin(spin * 2.6) * 0.12;
                disc.material.opacity = pulse;
                glow.material.opacity = 0.26 + Math.sin(spin * 1.7) * 0.1;
                light.intensity = 2.1 + Math.sin(spin * 3.1) * 0.55;
                ringMat.emissiveIntensity = 1.15 + Math.sin(spin * 2.2) * 0.4;
            }
        }

        if (running) {
            skipArmed += delta;
            captionSkip.hidden = skipArmed < 0.75;
            const spec = SHOTS[shot];
            shotTime += delta;
            applyShot(spec, shotTime / spec.duration, delta);
            if (shotTime >= spec.duration) {
                shot += 1;
                shotTime = 0;
                if (shot >= SHOTS.length) finishCutscene();
                else enterShot(SHOTS[shot]);
            }
            return;
        }

        if (placed && inRange() && canInteract?.()) showPrompt();
        else hidePrompt();
    }

    return {
        rollForHunt,
        dismiss,
        update,
        tryInteract,
        debugBegin() {
            if (!import.meta.env.DEV) return false;
            if (!placed) place();
            return beginCutscene();
        },
        skip,
        controlsCamera: () => running,
        isRunning: () => running
    };
}
