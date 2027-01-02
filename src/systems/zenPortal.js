import * as THREE from 'three';
import { ModelLoader } from '../core/modelLoader.js';
import { applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { PLAY_RADIUS, YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { bindLabel, getBind } from '../core/keybinds.js';
import { PAD_BINDS, usingGamepad } from '../core/gamepad.js';
import { createPortalGate } from './portalGate.js';
import { gameSfx } from './gameSfx.js';
import { isZenUnlocked, portalOpens, portalSpot, unlockZen } from '../game/zenRules.js';
import { unlockHat } from '../game/wardrobe.js';
import { createFilm } from '../game/casinoFilm.js';
import { t } from '../i18n/index.js';

const ENTER_RANGE = 1.8;
/** Where both cats stand during the film, in metres in front of the portal. The player's cat waits outside the range. */
const GUEST = 1.15, CAT = 2.75;

const VISITOR_COATS = {
    blue: '/models/cat-blue.glb',
    white: '/models/cat-white.glb'
};

// The portal visitor and training guide share model data, never scene nodes.
const coatTemplates = new Map();
export function visitorTemplate(id) {
    if (coatTemplates.has(id)) return coatTemplates.get(id);
    const pending = new ModelLoader().loadAsync(VISITOR_COATS[id]).then(({ scene }) => {
        scene.traverse((child) => {
            if (child.isMesh) child.castShadow = true;
        });
        return scene;
    });
    coatTemplates.set(id, pending);
    return pending;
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

/**
 * The portal to Zen. While Zen is locked it is open in every hunt, in front of the cat when it lands. When a cat walks up
 * to it, another cat comes out and tells a short film. Then the portal closes for good.
 */
export function createZenPortal({ scene, player, camera, isClear, getDogPosition, canInteract, onBegin, onEnd }) {
    const coats = {
        blue: visitorTemplate('blue').catch((error) => { console.error('Could not load the portal cat:', error); return null; }),
        white: visitorTemplate('white').catch(() => null)
    };

    const root = new THREE.Group();
    root.name = 'Zen portal';
    root.visible = false;
    scene.add(root);
    const gate = createPortalGate(root);

    const visitor = new THREE.Group();
    visitor.visible = false;
    scene.add(visitor);

    const promptEl = document.createElement('div');
    promptEl.className = 'pounce-prompt portal-prompt';
    promptEl.hidden = true;
    document.body.appendChild(promptEl);

    const screen = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
    const spot = { x: 0, z: 0, yaw: 0, ground: 0 };
    let placed = false, ready = false, token = 0, time = 0, opening = 1;

    /** From the portal's own directions (right, up, forward) to the yard. */
    function local(x, y, z) {
        const sin = Math.sin(spot.yaw), cos = Math.cos(spot.yaw);
        return [spot.x + x * cos + z * sin, spot.ground + y, spot.z - x * sin + z * cos];
    }

    const films = {}, cues = {}, during = {};
    const film = createFilm({ films, cues, during, wait: () => ready, text: id => /^\d$/.test(id) ? t('dlg.zen.' + id) : '' });

    function pose(z, yaw, step = 0) {
        const [x, , depth] = local(0, 0, z);
        visitor.position.set(x, 0, depth);
        applyTerrainPose(visitor, spot.yaw + yaw, 0);
        const model = visitor.children[0];
        if (model) { model.position.y = Math.abs(Math.sin(step)) * 0.05; model.rotation.z = Math.sin(step) * 0.05; }
    }
    function stand(u, dt, clock) {
        visitor.visible = true;
        pose(GUEST, 0);
        if (visitor.children[0]) visitor.children[0].position.y = Math.sin(clock * 2.1) * 0.012;
    }
    during.opening = () => { visitor.visible = false; };
    // The slime is opaque, so a cat right behind it only shows once it has come through.
    during.emerge = u => {
        const k = THREE.MathUtils.clamp((u - 0.18) / 0.62, 0, 1);
        visitor.visible = k > 0;
        pose(THREE.MathUtils.lerp(-0.55, GUEST, k), 0, k < 1 ? k * 15 : 0);
    };
    during.leave = u => {
        const k = THREE.MathUtils.clamp((u - 0.22) / 0.6, 0, 1), turn = THREE.MathUtils.smoothstep(u, 0, 0.22);
        pose(THREE.MathUtils.lerp(GUEST, -0.7, k), Math.PI * turn, k * 15);
        visitor.visible = k < 1;
    };
    during.close = u => { visitor.visible = false; opening = 1 - THREE.MathUtils.smoothstep(u, 0.1, 0.75); };
    for (let i = 0; i < 9; i++) during[i] = stand;
    cues.opening = cues.emerge = cues.leave = cues.close = () => gameSfx.playTeleport();
    for (const i of [0, 2, 5, 8]) cues[i] = () => gameSfx.playMeow();

    function shots() {
        const dog = getDogPosition?.(), shot = (id, seconds, a, b, c, d) => [id, seconds, local(...a), local(...b), local(...c), local(...d)];
        let warning = shot('5', 3, [0.8, 0.5, 2.7], [0.6, 0.48, 2.45], [0, 0.36, GUEST], [0, 0.38, GUEST]);
        if (dog) {
            const dx = spot.x - dog.x, dz = spot.z - dog.z, d = Math.hypot(dx, dz) || 1, g = sampleTerrainHeight(dog.x, dog.z);
            const at = (far, side, up) => [dog.x + dx / d * far - dz / d * side, g + up, dog.z + dz / d * far + dx / d * side];
            warning = ['5', 3, at(3.2, 1.6, 1.1), at(2.5, 1.3, 0.9), at(0, 0, 0.6), at(0, 0, 0.6)];
        }
        return [
            shot('opening', 2.5, [1.5, 0.75, 5.6], [1, 0.7, 4.7], [0, 1.25, 0], [0, 1.35, 0]),
            shot('emerge', 3, [-1.35, 0.55, 3.1], [-1.05, 0.5, 2.75], [0, 0.95, 0], [0, 0.45, 0.8]),
            shot('0', 3, [0.8, 0.5, 2.7], [0.65, 0.47, 2.5], [0, 0.36, GUEST], [0, 0.36, GUEST]),
            shot('1', 3.7, [3, 1.05, 2], [2.7, 0.95, 1.9], [0, 0.5, 1.8], [0, 0.5, 1.8]),
            shot('2', 3.2, [-0.75, 0.6, 4.1], [-0.6, 0.65, 3.8], [0.1, 0.7, 0.6], [0.05, 0.75, 0.6]),
            shot('3', 3.3, [-0.8, 0.5, 2.6], [-0.95, 0.48, 2.4], [0, 0.36, GUEST], [0, 0.36, GUEST]),
            shot('4', 3.7, [-2.7, 1.7, 3.6], [-2.4, 1.45, 3.3], [0, 0.4, 1.8], [0, 0.4, 1.8]),
            warning,
            shot('6', 3, [0.7, 0.5, 1.15], [0.8, 0.5, 1.3], [0, 0.4, CAT], [0, 0.4, CAT]),
            shot('7', 3, [0.9, 0.35, 3.9], [0.8, 0.3, 3.7], [0.2, 1.6, 0], [0.5, 4.4, 0]),
            shot('8', 3.2, [0.6, 0.46, 2.35], [0.45, 0.44, 2.1], [0, 0.38, GUEST], [0, 0.38, GUEST]),
            shot('leave', 2.8, [1.7, 0.7, 4.6], [1.3, 0.65, 4.2], [0, 0.6, 0.9], [0, 1.2, 0]),
            shot('close', 2.4, [-1.4, 0.75, 5.2], [-1.2, 0.8, 5.6], [0, 1.3, 0], [0, 1.1, 0])
        ];
    }

    async function mountVisitor() {
        const mine = ++token;
        ready = false;
        const coat = player.catModelId === 'blue' ? 'white' : 'blue', template = await coats[coat];
        // The collar is cut to the coat, and its code only comes along when somebody meets this cat.
        const dressed = template && await import('../game/protectorCollar.js').then(m => m.portalCat(coat)).catch(() => cloneVisitor(template));
        if (mine !== token || !film.active) return;
        visitor.clear();
        visitor.add(dressed || makeFallbackCat());
        ready = true;
    }

    function clearVisitor() {
        token += 1;
        visitor.clear();
        visitor.visible = false;
        ready = false;
    }

    function place(yaw) {
        const at = portalSpot({ yaw, center: { x: YARD_CENTER_X, z: YARD_CENTER_Z }, limit: PLAY_RADIUS - 6, isClear, height: sampleTerrainHeight });
        Object.assign(spot, at, { ground: sampleTerrainHeight(at.x, at.z) });
        root.position.set(spot.x, spot.ground, spot.z);
        root.rotation.y = spot.yaw;
        root.visible = placed = true;
        opening = 0;
        gate.update(time, opening);
        clearVisitor();
    }

    function dismiss() {
        if (film.active) encore = null;
        film.stop();
        placed = root.visible = false;
        gate.light.intensity = 0;
        promptEl.hidden = true;
        clearVisitor();
    }

    /** `yaw` is the direction from the cat to the camera. The portal opens on the other side, in plain view. */
    function openForHunt(mode, yaw = 0) {
        dismiss();
        if (portalOpens(mode, isZenUnlocked())) place(yaw);
    }

    const away = () => Math.hypot(player.container.position.x - spot.x, player.container.position.z - spot.z);

    const near = () => placed && !film.active && away() <= ENTER_RANGE;

    function showPrompt() {
        screen.set(spot.x, spot.ground + 1.15, spot.z).project(camera);
        promptEl.hidden = screen.z > 1;
        if (promptEl.hidden) return;
        const key = usingGamepad() ? PAD_BINDS.climb : document.body.classList.contains('touch-ui') ? t('touch.use') : bindLabel(getBind('climb'));
        const html = `<span class="pounce-prompt-key">${key}</span><span class="portal-prompt-label">${t('zen.door')}</span>`;
        if (promptEl.dataset.shown !== html) promptEl.innerHTML = promptEl.dataset.shown = html;
        promptEl.style.transform = `translate(${(screen.x * 0.5 + 0.5) * innerWidth}px, ${(0.5 - screen.y * 0.5) * innerHeight}px) translate(-50%, -130%)`;
    }

    function beginFilm() {
        if (!placed || film.active) return false;
        promptEl.hidden = true;
        opening = 1;
        const [x, , z] = local(0, 0, CAT);
        player.container.position.set(x, 0, z);
        player.headingYaw = spot.yaw + Math.PI;
        applyTerrainPose(player.container, player.headingYaw, 0);
        films.now = shots();
        onBegin?.();
        film.start('now', finish);
        void mountVisitor();
        return true;
    }

    /** The film once more, for somebody who has been through the portal long ago. */
    let encore = null;
    function replay(done) {
        dismiss();
        place(0);
        encore = done;
        return beginFilm();
    }

    function finish() {
        dismiss();
        if (encore) { const done = encore; encore = null; done(); return; }
        unlockZen();
        unlockHat('fisher');
        onEnd?.({ yaw: spot.yaw, pitch: 0.3 });
    }

    function tryInteract() {
        return near() && canInteract?.() ? beginFilm() : false;
    }

    function update(delta) {
        if (!placed) return;
        time += delta;
        if (!film.active) opening = Math.min(1, opening + delta * 0.8);
        gate.update(time, 1 - (1 - opening) ** 3);
        if (film.active) {
            film.frame(delta, eye, aim, camera.aspect);
            if (film.active) { camera.position.copy(eye); camera.lookAt(aim); }
            return;
        }
        if (near() && canInteract?.()) showPrompt();
        else promptEl.hidden = true;
    }

    return {
        replay,
        openForHunt,
        dismiss,
        update,
        tryInteract,
        debugBegin() {
            if (!import.meta.env.DEV) return false;
            if (!placed) place(0);
            return beginFilm();
        },
        skip() { if (film.active) film.skip(); },
        controlsCamera: () => film.active,
        isRunning: () => film.active,
        get near() { return near(); }
    };
}
