import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sampleTerrainHeight } from '../core/collision.js';
import { YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { panicCouncilFromAbduction } from '../game/ratCouncilResponse.js';
import { gameSfx } from './gameSfx.js';
import { getSoftParticleTexture } from './softParticleTexture.js';

const MODEL_URL = '/models/ufov2.glb';
const EXPORT_SCALE = 100;
/** Saucer diameter once that export scale is removed. */
const DISC_DIAMETER = 4.76;
/** Nose-to-tail size of the cat model. The saucer should read as about three cats across. */
const CAT_LENGTH = 0.72;
const BODY_SCALE = (CAT_LENGTH * 3) / DISC_DIAMETER;
/** Ground radius of the soft beam. Wide enough to read, narrow enough to run out of. */
const BEAM_RADIUS = 2.15;
const BEAM_TIP = 0.22;
const SCAN_SECONDS = 3;
const RAT_HOLD = 2.35;
const RAT_LIFT = 2.7;
const LOCK_DWELL = 0.7;
const ESCAPE_GRACE = 6;
const HOVER = 11;
const NIGHT_LINE = 0.85;
const NIGHT_CHANCE = 0.2;
const FLYBY_CHANCE = 0.1;
const CHARGE_IN = 0.5;
const DASH_IN = 1.05;
const CHARGE_OUT = 0.55;
const DASH_OUT = 1.05;
const BURST = 38;
const LIFT_CAT = 2.15;
const ABOARD = 0.4;
const FLYBY_GAP = 40;
const WANDER_SPEED = 3.15;
const RAT_ABDUCT_CHANCE = 0.5;
const GLANCE_SECONDS = 0.85;
const PASS_SECONDS = 8;
const YARD_WANDER = 30;

function easeIn(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x;
}

function smooth(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
}

function devUfoMode() {
    if (!import.meta.env.DEV) return '';
    const value = new URLSearchParams(window.location.search).get('ufo') || '';
    if (value === 'scan' || value === 'fly') return value;
    return value ? 'fly' : '';
}

function livingRats(rats) {
    return rats.filter((rat) => rat?.ratContainer && !rat.isConsumed && !rat.isAbducted && rat.ratModel);
}

function makeBeamMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        fog: false,
        toneMapped: false,
        uniforms: {
            uColor: { value: new THREE.Color(0xb6f0a4) },
            uCore: { value: new THREE.Color(0xf4ffe8) },
            uOpacity: { value: 0.42 },
            uGlow: { value: 0.35 },
            uTip: { value: BEAM_TIP },
            uEnd: { value: BEAM_RADIUS },
            uCamLocal: { value: new THREE.Vector3(0, -0.4, 3) }
        },
        vertexShader: `
            varying vec3 vPos;
            void main() {
                vPos = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform vec3 uCore;
            uniform float uOpacity;
            uniform float uGlow;
            uniform float uTip;
            uniform float uEnd;
            uniform vec3 uCamLocal;
            varying vec3 vPos;

            void main() {
                vec3 ro = uCamLocal;
                vec3 rd = normalize(vPos - ro);
                float horiz = rd.x * rd.x + rd.z * rd.z;
                float reach = length(vPos - ro);
                float t = horiz > 1e-4 ? clamp(-(ro.x * rd.x + ro.z * rd.z) / horiz, 0.0, reach) : 0.0;
                vec3 p = ro + rd * t;
                float h = clamp(-p.y, 0.0, 1.0);
                float rad = max(mix(uTip, uEnd, h), 0.0001);
                float norm = length(p.xz) / rad;
                float radial = exp(-norm * norm * 1.15);
                float along = smoothstep(0.0, 0.12, h) * (0.55 + 0.45 * h);
                float alpha = radial * along * uOpacity * (0.72 + 0.55 * uGlow);
                if (alpha < 0.012) discard;
                vec3 col = mix(uColor, uCore, pow(radial, 0.65));
                col += uCore * uGlow * radial * 0.45;
                gl_FragColor = vec4(col, alpha);
            }
        `
    });
}

function makePool(color, opacity) {
    const mesh = new THREE.Mesh(
        new THREE.CircleGeometry(1, 40),
        new THREE.MeshBasicMaterial({
            map: getSoftParticleTexture(),
            color,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            fog: false,
            toneMapped: false
        })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.visible = false;
    return mesh;
}

/**
 * Visits in both modes. The saucer wanders and only acts on whatever sits in the beam.
 * ufov2 points a hard cylinder down; that mesh stays hidden and a soft beam is drawn instead.
 */
export function createUfoEncounter({ scene, player, getRats, onRatAbducted, onCatTaken, onAbductionDone, onEscaped, say }) {
    const holder = new THREE.Group();
    holder.name = 'ufo';
    holder.visible = false;
    scene.add(holder);

    const spin = new THREE.Group();
    holder.add(spin);

    const glow = new THREE.PointLight(0xdfffe8, 0, 16, 2);
    glow.position.y = -1.4;
    // Changing the number of visible lights recompiles materials across the
    // yard. Keep this light in the scene at zero intensity between visits.
    scene.add(glow);

    const beamGeo = new THREE.CylinderGeometry(BEAM_TIP * 2.4, BEAM_RADIUS * 1.75, 1, 48, 1, true);
    beamGeo.translate(0, -0.5, 0);
    const softBeam = new THREE.Mesh(beamGeo, makeBeamMaterial());
    softBeam.frustumCulled = false;
    softBeam.renderOrder = 3;
    softBeam.visible = false;
    const camLocal = new THREE.Vector3();
    softBeam.onBeforeRender = (_renderer, _scene, camera) => {
        softBeam.worldToLocal(camLocal.copy(camera.position));
        softBeam.material.uniforms.uCamLocal.value.copy(camLocal);
    };
    holder.add(softBeam);

    const pool = makePool(0xe7ffd4, 0.38);
    const poolOuter = makePool(0xc6f0a8, 0.18);
    holder.add(pool, poolOuter);

    const banner = document.createElement('div');
    banner.className = 'ufo-banner';
    banner.hidden = true;
    banner.innerHTML = '<div class="ufo-banner__text"></div><div class="ufo-banner__bar" hidden><div class="ufo-banner__fill"></div></div>';
    document.body.appendChild(banner);
    const bannerText = banner.querySelector('.ufo-banner__text');
    const bannerBar = banner.querySelector('.ufo-banner__bar');
    const bannerFill = banner.querySelector('.ufo-banner__fill');

    let craft = null;
    let ready = false;
    let lookYaw = 0;
    let mode = 'hunt';
    let state = 'idle';
    let elapsed = 0;
    let time = 0;
    let flyTimer = 20;
    let nightArmed = true;
    let devHandled = false;
    let lockedRat = null;
    let canTalk = true;
    let bannerHold = 0;
    let liftFromY = 0;
    let liftFromX = 0;
    let liftFromZ = 0;
    let liftShipY = 0;
    let catLost = false;
    let catGrace = 0;
    let catDwell = 0;
    let dayVisit = false;
    let allowsCat = false;
    let visitLeft = 0;
    let leaveAfter = false;
    let beamLevel = 'off';
    let actAt = null;
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const frozen = new THREE.Vector2();
    const wanderTarget = new THREE.Vector3();
    const passed = new WeakMap();

    function setBanner(text, ratio = null) {
        banner.hidden = false;
        bannerText.textContent = text;
        const showBar = ratio != null;
        bannerBar.hidden = !showBar;
        if (showBar) bannerFill.style.transform = `scaleX(${Math.min(1, Math.max(0, ratio))})`;
    }

    function hideBanner() {
        banner.hidden = true;
        bannerHold = 0;
    }

    function beamOn(level) {
        beamLevel = level;
        const on = level === 'scan' || level === 'abduct';
        const abduct = level === 'abduct';
        softBeam.visible = on;
        pool.visible = on;
        poolOuter.visible = on;
        const uniforms = softBeam.material.uniforms;
        uniforms.uOpacity.value = abduct ? 1.15 : 0.62;
        uniforms.uGlow.value = abduct ? 1.55 : 0.4;
        pool.material.opacity = abduct ? 0.95 : 0.5;
        poolOuter.material.opacity = abduct ? 0.55 : 0.22;
        glow.intensity = on ? (abduct ? 3.2 : 0.9) : (state === 'idle' ? 0 : 0.16);
        glow.distance = abduct ? 22 : 14;
    }

    function pulseBeam() {
        if (beamLevel !== 'abduct') return;
        const pulse = 0.84 + Math.sin(time * 10) * 0.16;
        softBeam.material.uniforms.uOpacity.value = 1.15 * pulse;
        softBeam.material.uniforms.uGlow.value = 1.25 + pulse * 0.6;
        pool.material.opacity = 0.95 * pulse;
        poolOuter.material.opacity = 0.58 * pulse;
        glow.intensity = 2.5 + pulse * 1.2;
    }

    function placeRig(x, y, z) {
        spin.position.set(x, y, z);
        glow.position.set(x, y - 1.35, z);
        const ground = sampleTerrainHeight(x, z);
        const hover = Math.max(1.2, y - ground);
        softBeam.position.set(x, y, z);
        softBeam.scale.set(1, hover, 1);
        const spread = BEAM_RADIUS * (beamLevel === 'abduct' ? 2.85 : 2.2);
        pool.position.set(x, ground + 0.07, z);
        pool.scale.setScalar(spread);
        poolOuter.position.set(x, ground + 0.05, z);
        poolOuter.scale.setScalar(spread * 1.65);
        pulseBeam();
    }

    function catDistance(x, z) {
        const cat = player.container.position;
        return Math.hypot(cat.x - x, cat.z - z);
    }

    function showCraft() {
        holder.visible = true;
        spin.scale.setScalar(BODY_SCALE);
        if (craft) craft.visible = true;
    }

    function viewDir() {
        return {
            x: -Math.sin(lookYaw),
            z: -Math.cos(lookYaw)
        };
    }

    function pointAhead(distance, height, side = 0) {
        const dir = viewDir();
        const x = player.container.position.x + dir.x * distance - dir.z * side;
        const z = player.container.position.z + dir.z * distance + dir.x * side;
        return new THREE.Vector3(x, sampleTerrainHeight(x, z) + height, z);
    }

    function burst(target) {
        const angle = Math.random() * Math.PI * 2;
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        to.copy(target);
        from.set(target.x - dirX * BURST, target.y + 7, target.z - dirZ * BURST);
        state = 'chargeIn';
        elapsed = 0;
        beamOn('off');
        showCraft();
        spin.position.copy(from);
        placeRig(from.x, from.y, from.z);
        gameSfx.playUfoEnter();
    }

    function pickWanderPoint() {
        const angle = Math.random() * Math.PI * 2;
        const dist = 8 + Math.random() * 10;
        let x = spin.position.x + Math.cos(angle) * dist;
        let z = spin.position.z + Math.sin(angle) * dist;
        const dx = x - YARD_CENTER_X;
        const dz = z - YARD_CENTER_Z;
        const radius = Math.hypot(dx, dz);
        if (radius > YARD_WANDER) {
            x = YARD_CENTER_X + (dx / radius) * YARD_WANDER;
            z = YARD_CENTER_Z + (dz / radius) * YARD_WANDER;
        }
        wanderTarget.set(x, 0, z);
    }

    function startFlyby() {
        dayVisit = true;
        allowsCat = false;
        leaveAfter = false;
        visitLeft = 22 + Math.random() * 12;
        actAt = null;
        const spot = pointAhead(8 + Math.random() * 6, HOVER, (Math.random() - 0.5) * 10);
        burst(spot);
        hideBanner();
    }

    function startAbduction() {
        dayVisit = false;
        allowsCat = true;
        leaveAfter = false;
        visitLeft = Infinity;
        actAt = null;
        const spot = pointAhead(6 + Math.random() * 8, HOVER, (Math.random() - 0.5) * 10);
        burst(spot);
        hideBanner();
    }

    function finishFlight() {
        const taken = catLost || player.isAbducted;
        catLost = false;
        state = 'idle';
        hideAll();
        hideBanner();
        spin.scale.setScalar(BODY_SCALE);
        gameSfx.stopUfo();
        if (!taken) return;
        player.container.visible = false;
        onAbductionDone?.();
    }

    function beginLeave() {
        const angle = Math.random() * Math.PI * 2;
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        from.copy(spin.position);
        to.set(from.x + dirX * BURST, from.y + 12, from.z + dirZ * BURST);
        state = 'chargeOut';
        elapsed = 0;
        beamOn('off');
        leaveAfter = false;
        gameSfx.playUfoFlyaway();
    }

    function beginWander() {
        state = 'wander';
        elapsed = 0;
        if (actAt == null) actAt = time + 5;
        pickWanderPoint();
        beamOn('scan');
    }

    function afterRat() {
        if (leaveAfter || (dayVisit && visitLeft <= 0)) beginLeave();
        else beginWander();
    }

    function beginGlance() {
        state = 'glance';
        elapsed = 0;
        frozen.set(spin.position.x, spin.position.z);
        beamOn('scan');
    }

    function beginCatLock() {
        frozen.set(spin.position.x, spin.position.z);
        state = 'lockCat';
        elapsed = 0;
        catDwell = 0;
        beamOn('abduct');
        hoverAt(frozen.x, frozen.y);
        setBanner('Get out of the light', 1);
    }

    function ratIgnored(rat) {
        const until = passed.get(rat);
        return until != null && time < until;
    }

    function keepRatVisible(rat) {
        rat.ratContainer?.traverse((child) => {
            child.frustumCulled = false;
        });
    }

    function beginRatLock(rat) {
        lockedRat = rat;
        rat.isAbducted = true;
        keepRatVisible(rat);
        frozen.set(spin.position.x, spin.position.z);
        state = 'lockRat';
        elapsed = 0;
        beamOn('abduct');
        hideBanner();
        hoverAt(frozen.x, frozen.y);
        panicCouncilFromAbduction(rat, spin.position);
    }

    function releaseRat() {
        if (lockedRat && !lockedRat.isConsumed) lockedRat.isAbducted = false;
        lockedRat = null;
    }

    function escapeCat() {
        onEscaped?.();
        setBanner('Slipped the beam');
        bannerHold = 1.7;
        catGrace = ESCAPE_GRACE;
        catDwell = 0;
        beamOn('scan');
        beginWander();
    }

    function holdCatUnderShip() {
        player.container.position.set(spin.position.x, spin.position.y - 1.45, spin.position.z);
    }

    function takeCat() {
        liftFromX = player.container.position.x;
        liftFromY = player.container.position.y;
        liftFromZ = player.container.position.z;
        liftShipY = spin.position.y;
        catLost = true;
        onCatTaken?.();
        setBanner('Taken');
        bannerHold = 1.4;
        state = 'liftCat';
        elapsed = 0;
        beamOn('abduct');
    }

    function liftRat() {
        if (!lockedRat || lockedRat.isConsumed) {
            releaseRat();
            afterRat();
            return;
        }
        lockedRat.isAbducted = true;
        keepRatVisible(lockedRat);
        liftFromY = lockedRat.ratContainer.position.y;
        if (lockedRat.abductLine) lockedRat.showChatBubble(lockedRat.abductLine);
        state = 'liftRat';
        elapsed = 0;
        beamOn('abduct');
        hideBanner();
    }

    function finishRat() {
        const rat = lockedRat;
        lockedRat = null;
        if (rat && !rat.isConsumed) onRatAbducted?.(rat);
        afterRat();
    }

    function hideAll() {
        holder.visible = false;
        beamOn('off');
        glow.intensity = 0;
    }

    function hoverAt(x, z) {
        const ground = sampleTerrainHeight(x, z);
        const y = ground + HOVER + Math.sin(time * 2.2) * 0.16;
        placeRig(x, y, z);
    }

    function ratUnderBeam() {
        let best = null;
        let bestD = BEAM_RADIUS;
        for (const rat of livingRats(getRats?.() || [])) {
            if (ratIgnored(rat)) continue;
            const pos = rat.ratContainer.position;
            const dist = Math.hypot(pos.x - spin.position.x, pos.z - spin.position.z);
            if (dist <= bestD) {
                best = rat;
                bestD = dist;
            }
        }
        return best;
    }

    function considerBeam() {
        const x = spin.position.x;
        const z = spin.position.z;
        const catUnder = allowsCat
            && catGrace <= 0
            && player.isDeployed
            && player.container.visible
            && !player.isAbducted
            && catDistance(x, z) <= BEAM_RADIUS;
        if (catUnder) return { kind: 'cat' };
        catDwell = 0;
        const rat = ratUnderBeam();
        if (rat) return { kind: 'rat', rat };
        return null;
    }

    const modelReady = new GLTFLoader().loadAsync(MODEL_URL).then((gltf) => {
        craft = gltf.scene;
        craft.scale.setScalar(1 / EXPORT_SCALE);
        craft.traverse((child) => {
            if (!child.isMesh) return;
            child.frustumCulled = false;
            child.castShadow = true;
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.filter(Boolean).forEach((material) => {
                material.fog = false;
            });
            const label = `${child.name} ${child.material?.name || ''}`;
            if (/lightbeam/i.test(label)) {
                child.visible = false;
                child.castShadow = false;
            }
        });
        spin.add(craft);
        ready = true;
    }).catch((error) => console.error('ufov2.glb load failed', error));

    let warmed = false;
    function warmUp(renderer, camera) {
        if (warmed || !ready || state !== 'idle') return;
        // Draw once synchronously beneath the loading screen. The regular yard
        // render immediately replaces this frame before the browser presents it.
        const scissor = renderer.getScissor(new THREE.Vector4());
        const clipped = renderer.getScissorTest();
        try {
            holder.visible = true;
            beamOn('scan');
            const ahead = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(16).add(camera.position);
            placeRig(ahead.x, ahead.y, ahead.z);
            renderer.setScissorTest(true);
            renderer.setScissor(0, 0, 1, 1);
            renderer.render(scene, camera);
            warmed = true;
        } finally {
            hideAll();
            renderer.setScissor(scissor);
            renderer.setScissorTest(clipped);
        }
    }

    function craftAudio() {
        if (state === 'idle' || !holder.visible) {
            gameSfx.stopUfo();
            return;
        }
        const moving = state === 'dashIn' || state === 'dashOut' || state === 'wander';
        const abducting = state === 'lockCat' || state === 'lockRat' || state === 'liftRat' || state === 'liftCat' || state === 'aboard';
        gameSfx.syncUfo(spin.position, moving, abducting);
    }

    function stop() {
        if (lockedRat && !lockedRat.isConsumed) onRatAbducted?.(lockedRat);
        lockedRat = null;
        state = 'idle';
        hideAll();
        hideBanner();
        gameSfx.stopUfo();
    }

    function begin(nextMode) {
        stop();
        mode = nextMode === 'zen' ? 'zen' : 'hunt';
        flyTimer = devUfoMode() ? 2.4 : 18 + Math.random() * 16;
        nightArmed = true;
        devHandled = false;
        state = 'idle';
    }

    function moveToward(target, speed, delta) {
        const dx = target.x - spin.position.x;
        const dz = target.z - spin.position.z;
        const dist = Math.hypot(dx, dz);
        const step = Math.min(dist, speed * delta);
        if (dist > 1e-4) {
            spin.position.x += (dx / dist) * step;
            spin.position.z += (dz / dist) * step;
        }
        hoverAt(spin.position.x, spin.position.z);
        return dist;
    }

    function update(delta, { playing = false, night = 0, canEscape = true, lookYaw: yaw = 0 } = {}) {
        lookYaw = yaw;
        time += delta;
        craftAudio();
        if (bannerHold > 0) {
            bannerHold = Math.max(0, bannerHold - delta);
            if (bannerHold === 0 && state !== 'lockCat') hideBanner();
        }

        const yardLive = playing && player.isDeployed && player.container.visible;
        if (!yardLive && !catLost && !player.isAbducted) {
            if (state !== 'idle') {
                releaseRat();
                state = 'idle';
                hideAll();
                hideBanner();
                gameSfx.stopUfo();
            }
            return;
        }

        if (!ready || !craft) return;

        if (state === 'idle') {
            if (!yardLive) return;
            flyTimer -= delta;
            const dev = devUfoMode();
            if (dev && !devHandled && flyTimer <= 0) {
                devHandled = true;
                flyTimer = FLYBY_GAP;
                if (dev === 'scan' && mode === 'zen') startAbduction();
                else startFlyby();
                return;
            }
            const deepNight = mode === 'zen' && night >= NIGHT_LINE;
            if (!deepNight) nightArmed = true;
            if (deepNight && nightArmed && dev !== 'scan') {
                nightArmed = false;
                if (Math.random() < NIGHT_CHANCE) {
                    startAbduction();
                    return;
                }
            }
            if (flyTimer <= 0) {
                flyTimer = FLYBY_GAP + Math.random() * 18;
                if (Math.random() < FLYBY_CHANCE) startFlyby();
            }
            return;
        }

        elapsed += delta;
        if (catGrace > 0) catGrace = Math.max(0, catGrace - delta);
        const charging = state === 'chargeIn' || state === 'chargeOut';
        spin.rotation.y += delta * (charging ? 4.8 : 0.55);
        const stillNight = mode === 'zen' && night >= NIGHT_LINE;
        if (!dayVisit && mode === 'zen' && !stillNight) {
            if (state === 'wander' || state === 'glance') beginLeave();
            else if (state === 'lockRat' || state === 'liftRat') leaveAfter = true;
        }
        if (dayVisit && (state === 'wander' || state === 'glance')) {
            visitLeft -= delta;
            if (visitLeft <= 0) beginLeave();
        }

        if (state === 'chargeIn') {
            const u = Math.min(1, elapsed / CHARGE_IN);
            spin.scale.setScalar(BODY_SCALE * (1 + Math.sin(elapsed * 26) * 0.05 * u));
            glow.intensity = 0.12 + u * 1.5;
            placeRig(from.x, from.y + u * 0.4, from.z);
            if (u >= 1) {
                state = 'dashIn';
                elapsed = 0;
                spin.scale.setScalar(BODY_SCALE);
            }
            return;
        }

        if (state === 'dashIn') {
            const u = easeIn(Math.min(1, elapsed / DASH_IN));
            placeRig(
                THREE.MathUtils.lerp(from.x, to.x, u),
                THREE.MathUtils.lerp(from.y, to.y, u),
                THREE.MathUtils.lerp(from.z, to.z, u)
            );
            if (u >= 1) {
                if (canTalk) {
                    canTalk = false;
                    say?.('What is that light?');
                }
                beginWander();
            }
            return;
        }

        if (state === 'chargeOut') {
            const u = Math.min(1, elapsed / CHARGE_OUT);
            spin.scale.setScalar(BODY_SCALE * (1 + Math.sin(elapsed * 30) * 0.06 * u));
            glow.intensity = 0.2 + u * 1.8;
            placeRig(from.x, from.y + Math.sin(u * Math.PI) * 0.35, from.z);
            if (player.isAbducted) {
                player.container.position.set(spin.position.x, spin.position.y - 1.45, spin.position.z);
            }
            if (u >= 1) {
                state = 'dashOut';
                elapsed = 0;
                spin.scale.setScalar(BODY_SCALE);
            }
            return;
        }

        if (state === 'dashOut') {
            const u = easeIn(Math.min(1, elapsed / DASH_OUT));
            placeRig(
                THREE.MathUtils.lerp(from.x, to.x, u),
                THREE.MathUtils.lerp(from.y, to.y, u),
                THREE.MathUtils.lerp(from.z, to.z, u)
            );
            if (player.isAbducted) {
                player.container.position.set(spin.position.x, spin.position.y - 1.45, spin.position.z);
            }
            if (u >= 1) finishFlight();
            return;
        }

        if (state === 'wander') {
            const dist = moveToward(wanderTarget, WANDER_SPEED, delta);
            if (dist < 1.6) pickWanderPoint();
            if (actAt != null && time < actAt) {
                catDwell = 0;
                return;
            }
            const found = considerBeam();
            if (found?.kind === 'cat') {
                catDwell += delta;
                if (catDwell >= LOCK_DWELL) beginCatLock();
            } else if (found?.kind === 'rat') {
                catDwell = 0;
                if (Math.random() < RAT_ABDUCT_CHANCE) beginRatLock(found.rat);
                else {
                    passed.set(found.rat, time + PASS_SECONDS);
                    beginGlance();
                }
            } else {
                catDwell = 0;
            }
            return;
        }

        if (state === 'glance') {
            hoverAt(frozen.x, frozen.y);
            const found = considerBeam();
            if (found?.kind === 'cat') {
                catDwell += delta;
                if (catDwell >= LOCK_DWELL) beginCatLock();
            } else if (elapsed >= GLANCE_SECONDS) beginWander();
            return;
        }

        if (state === 'lockCat') {
            hoverAt(frozen.x, frozen.y);
            const outside = catDistance(frozen.x, frozen.y) > BEAM_RADIUS;
            if (canEscape && outside) {
                escapeCat();
                return;
            }
            if (!canEscape) elapsed -= delta;
            const ratio = 1 - Math.min(1, elapsed / SCAN_SECONDS);
            setBanner('Get out of the light', ratio);
            if (elapsed >= SCAN_SECONDS) takeCat();
            return;
        }

        if (state === 'lockRat') {
            const rat = lockedRat;
            if (!rat?.ratContainer || rat.isConsumed) {
                releaseRat();
                afterRat();
                return;
            }
            hoverAt(frozen.x, frozen.y);
            const pull = 1 - Math.exp(-4 * delta);
            rat.ratContainer.position.x += (spin.position.x - rat.ratContainer.position.x) * pull;
            rat.ratContainer.position.z += (spin.position.z - rat.ratContainer.position.z) * pull;
            if (elapsed >= RAT_HOLD) liftRat();
            return;
        }

        if (state === 'liftRat') {
            const rat = lockedRat;
            if (!rat?.ratContainer || rat.isConsumed) {
                finishRat();
                return;
            }
            const t = smooth(Math.min(1, elapsed / RAT_LIFT));
            hoverAt(frozen.x, frozen.y);
            const crest = liftFromY + 2.6;
            const shipY = spin.position.y - 1.05;
            const y = t < 0.58
                ? THREE.MathUtils.lerp(liftFromY, crest, smooth(t / 0.58))
                : THREE.MathUtils.lerp(crest, shipY, smooth((t - 0.58) / 0.42));
            rat.ratContainer.position.x = spin.position.x;
            rat.ratContainer.position.z = spin.position.z;
            rat.ratContainer.position.y = y;
            if (rat.ratModel) {
                rat.ratModel.rotation.z = Math.sin(elapsed * 7) * 0.35;
                rat.ratModel.rotation.y += delta * 4;
            }
            if (t >= 1) finishRat();
            return;
        }

        if (state === 'liftCat') {
            const t = smooth(Math.min(1, elapsed / LIFT_CAT));
            placeRig(spin.position.x, liftShipY, spin.position.z);
            player.container.position.set(
                THREE.MathUtils.lerp(liftFromX, spin.position.x, t),
                THREE.MathUtils.lerp(liftFromY, liftShipY - 1.45, t),
                THREE.MathUtils.lerp(liftFromZ, spin.position.z, t)
            );
            if (player.catModel) {
                player.catModel.rotation.z = Math.sin(elapsed * 6) * 0.08 * (1 - t);
            }
            if (t >= 1) {
                state = 'aboard';
                elapsed = 0;
                holdCatUnderShip();
            }
            return;
        }

        if (state === 'aboard') {
            placeRig(spin.position.x, liftShipY, spin.position.z);
            holdCatUnderShip();
            if (elapsed >= ABOARD) beginLeave();
        }
    }

    return { modelReady, warmUp, begin, stop, update, isActive: () => state !== 'idle' };
}
