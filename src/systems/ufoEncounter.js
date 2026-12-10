import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sampleTerrainHeight } from '../core/collision.js';
import { gameSfx } from './gameSfx.js';

const MODEL_URL = '/models/ufov2.glb';
/** Disc width in mesh units, before the rig scale. The file bakes an extra 100x on the nodes. */
const BEAM_LOCAL_RADIUS = 1.134;
const BEAM_LOCAL_LENGTH = 8.896;
const EXPORT_SCALE = 100;
/** Saucer diameter once that export scale is removed. */
const DISC_DIAMETER = 4.76;
/** Nose-to-tail size of the cat model. The saucer should read as about three cats across. */
const CAT_LENGTH = 0.72;
const BODY_SCALE = (CAT_LENGTH * 3) / DISC_DIAMETER;
const FLYBY_SCALE = BODY_SCALE;
const BEAM_RADIUS = 1.15;
const SCAN_SECONDS = 3;
/** Slower than a sprint (4.85) so the cat can run out of the light. */
const SCAN_CHASE = 3.1;
const LOCK_DWELL = 0.65;
const ESCAPE_GRACE = 6;
const HOVER = 11;
const NIGHT_LINE = 0.85;
// const NIGHT_CHANCE = 0.2;
const NIGHT_CHANCE = 1; // TEST: every deep Zen night scans. Restore 0.2 above.
// const FLYBY_CHANCE = 0.1;
const FLYBY_CHANCE = 1; // TEST: every flyby window sends a saucer. Restore 0.1 above.
const CHARGE_IN = 0.5;
const DASH_IN = 1.05;
const CHARGE_OUT = 0.55;
const DASH_OUT = 1.05;
const BURST = 38;
const LIFT_CAT = 2.15;
const ABOARD = 0.4;

const FLYBY_GAP = 40;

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

/**
 * Horizon flybys in both modes, and a Zen-night scan that can take a rat or the cat.
 * ufov2 already points the beam down. Its nodes also carry a 100x scale, removed on load.
 */
export function createUfoEncounter({ scene, player, getRats, onRatAbducted, onCatTaken, onAbductionDone, onEscaped, say }) {
    const holder = new THREE.Group();
    holder.name = 'ufo';
    holder.visible = false;
    scene.add(holder);

    const spin = new THREE.Group();
    holder.add(spin);

    const glow = new THREE.PointLight(0xdfffe8, 0, 18, 2);
    glow.position.y = -1.4;
    holder.add(glow);

    const banner = document.createElement('div');
    banner.className = 'ufo-banner';
    banner.hidden = true;
    banner.innerHTML = '<div class="ufo-banner__text"></div><div class="ufo-banner__bar" hidden><div class="ufo-banner__fill"></div></div>';
    document.body.appendChild(banner);
    const bannerText = banner.querySelector('.ufo-banner__text');
    const bannerBar = banner.querySelector('.ufo-banner__bar');
    const bannerFill = banner.querySelector('.ufo-banner__fill');

    let craft = null;
    let beamMesh = null;
    let ready = false;
    let lookYaw = 0;
    let mode = 'hunt';
    let state = 'idle';
    let elapsed = 0;
    let flyTimer = 20;
    let nightArmed = true;
    let devHandled = false;
    let intent = 'cat';
    let ratTarget = null;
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
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const frozen = new THREE.Vector2();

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

    function beamOn(on) {
        if (beamMesh) beamMesh.visible = on;
        glow.intensity = on ? 0.32 : (state === 'idle' ? 0 : 0.2);
    }

    function placeRig(x, y, z) {
        spin.position.set(x, y, z);
        glow.position.set(x, y - 1.5, z);
    }

    function fitBeam(x, z) {
        if (!beamMesh) return;
        const ground = sampleTerrainHeight(x, z);
        const hover = Math.max(1, spin.position.y - ground);
        const lengthScale = hover / (BEAM_LOCAL_LENGTH * spin.scale.x);
        const widthScale = BEAM_RADIUS / (BEAM_LOCAL_RADIUS * spin.scale.x);
        beamMesh.scale.set(widthScale, widthScale, lengthScale);
    }

    function catDistance(x, z) {
        const cat = player.container.position;
        return Math.hypot(cat.x - x, cat.z - z);
    }

    function chooseRat() {
        const rats = livingRats(getRats?.() || []);
        if (!rats.length) return null;
        return rats[Math.floor(Math.random() * rats.length)];
    }

    function showCraft(scale) {
        holder.visible = true;
        spin.scale.setScalar(scale);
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

    let passThrough = false;
    let shownScale = BODY_SCALE;

    function burst(target, scale, pass) {
        passThrough = pass;
        shownScale = scale;
        const angle = Math.random() * Math.PI * 2;
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        to.copy(target);
        from.set(target.x - dirX * BURST, target.y + 7, target.z - dirZ * BURST);
        state = 'chargeIn';
        elapsed = 0;
        beamOn(false);
        showCraft(scale);
        spin.position.copy(from);
        placeRig(from.x, from.y, from.z);
        gameSfx.playUfoEnter();
    }

    function startFlyby() {
        const spot = pointAhead(8 + Math.random() * 6, 4.2 + Math.random() * 1.4, (Math.random() - 0.5) * 10);
        burst(spot, FLYBY_SCALE, true);
        hideBanner();
    }

    function startAbduction() {
        const spot = pointAhead(6 + Math.random() * 8, HOVER, (Math.random() - 0.5) * 10);
        intent = devUfoMode() === 'scan' || Math.random() < 0.5 ? 'cat' : 'rat';
        ratTarget = chooseRat();
        if (!ratTarget) intent = 'cat';
        lockedRat = null;
        canTalk = true;
        burst(spot, BODY_SCALE, false);
        hideBanner();
    }

    function finishFlight() {
        const taken = catLost || player.isAbducted;
        catLost = false;
        state = 'idle';
        ratTarget = null;
        hideAll();
        hideBanner();
        spin.scale.setScalar(shownScale);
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
        beamOn(false);
        ratTarget = null;
        gameSfx.playUfoFlyaway();
    }

    function resumeWatch() {
        state = 'scan';
        elapsed = 0;
        ratTarget = chooseRat();
        if (!ratTarget) intent = 'cat';
        beamOn(true);
    }

    function beginCatLock() {
        frozen.set(spin.position.x, spin.position.z);
        state = 'lockCat';
        elapsed = 0;
        catDwell = 0;
        setBanner('Get out of the light', 1);
    }

    function beginRatLock(rat) {
        lockedRat = rat;
        state = 'lockRat';
        elapsed = 0;
        setBanner('Scanning a rat', 1);
    }

    function escapeCat() {
        onEscaped?.();
        setBanner('Slipped the beam');
        bannerHold = 1.7;
        catGrace = ESCAPE_GRACE;
        catDwell = 0;
        resumeWatch();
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
        beamOn(false);
    }

    function liftRat() {
        if (!lockedRat || lockedRat.isConsumed) {
            lockedRat = null;
            resumeWatch();
            return;
        }
        lockedRat.isAbducted = true;
        lockedRat.hideChat?.();
        liftFromY = lockedRat.ratContainer.position.y;
        state = 'liftRat';
        elapsed = 0;
        hideBanner();
    }

    function finishRat() {
        const rat = lockedRat;
        lockedRat = null;
        if (rat && !rat.isConsumed) onRatAbducted?.(rat);
        resumeWatch();
    }

    function hideAll() {
        holder.visible = false;
        beamOn(false);
        glow.intensity = 0;
    }

    new GLTFLoader().load(MODEL_URL, (gltf) => {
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
                beamMesh = child;
                child.castShadow = false;
                child.receiveShadow = false;
                const mat = child.material;
                mat.transparent = true;
                mat.depthWrite = false;
                mat.fog = false;
                mat.toneMapped = false;
                mat.map = null;
                mat.emissiveMap = null;
                if (mat.color) mat.color.set(0xd7f0c8);
                if (mat.emissive) mat.emissive.set(0xc6e6b0);
                mat.emissiveIntensity = 0.42;
                mat.opacity = 0.2;
                mat.blending = THREE.NormalBlending;
                mat.needsUpdate = true;
                child.visible = false;
            }
        });
        spin.add(craft);
        ready = true;
    }, undefined, (error) => console.error('ufov2.glb load failed', error));

    function craftAudio() {
        if (state === 'idle' || !holder.visible) {
            gameSfx.stopUfo();
            return;
        }
        const moving = state === 'dashIn' || state === 'dashOut' || state === 'scan' || state === 'lockRat';
        const abducting = state === 'scan' || state === 'lockCat' || state === 'lockRat' || state === 'liftRat' || state === 'liftCat' || state === 'aboard';
        gameSfx.syncUfo(spin.position, moving, abducting);
    }

    function stop() {
        if (lockedRat && !lockedRat.isConsumed) onRatAbducted?.(lockedRat);
        lockedRat = null;
        ratTarget = null;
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

    function moveToward(target, speed, delta, hover) {
        const dx = target.x - spin.position.x;
        const dz = target.z - spin.position.z;
        const dist = Math.hypot(dx, dz);
        const step = Math.min(dist, speed * delta);
        if (dist > 1e-4) {
            spin.position.x += (dx / dist) * step;
            spin.position.z += (dz / dist) * step;
        }
        const ground = sampleTerrainHeight(spin.position.x, spin.position.z);
        spin.position.y = ground + hover + Math.sin(elapsed * 2.2) * 0.16;
        placeRig(spin.position.x, spin.position.y, spin.position.z);
        fitBeam(spin.position.x, spin.position.z);
        return dist;
    }

    function update(delta, { playing = false, night = 0, canEscape = true, lookYaw: yaw = 0 } = {}) {
        lookYaw = yaw;
        craftAudio();
        if (bannerHold > 0) {
            bannerHold = Math.max(0, bannerHold - delta);
            if (bannerHold === 0 && state !== 'lockCat' && state !== 'lockRat') hideBanner();
        }

        if (!ready || !craft) return;

        if (state === 'idle') {
            if (!playing) return;
            const dev = devUfoMode();
            if (dev && !devHandled && flyTimer <= 0) {
                devHandled = true;
                if (dev === 'scan' && mode === 'zen') startAbduction();
                else startFlyby();
                return;
            }
            if (playing) flyTimer -= delta;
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
        if (mode === 'zen' && !stillNight && state === 'scan') beginLeave();

        if (state === 'chargeIn') {
            const u = Math.min(1, elapsed / CHARGE_IN);
            spin.scale.setScalar(shownScale * (1 + Math.sin(elapsed * 26) * 0.05 * u));
            glow.intensity = 0.12 + u * 1.5;
            placeRig(from.x, from.y + u * 0.4, from.z);
            if (u >= 1) {
                state = 'dashIn';
                elapsed = 0;
                spin.scale.setScalar(shownScale);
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
                if (passThrough) beginLeave();
                else {
                    state = 'scan';
                    elapsed = 0;
                    beamOn(true);
                    setBanner('Something is scanning the yard');
                    if (canTalk) {
                        canTalk = false;
                        say?.('What is that light?');
                    }
                }
            }
            return;
        }

        if (state === 'chargeOut') {
            const u = Math.min(1, elapsed / CHARGE_OUT);
            spin.scale.setScalar(shownScale * (1 + Math.sin(elapsed * 30) * 0.06 * u));
            glow.intensity = 0.2 + u * 1.8;
            placeRig(from.x, from.y + Math.sin(u * Math.PI) * 0.35, from.z);
            if (player.isAbducted) {
                player.container.position.set(spin.position.x, spin.position.y - 1.45, spin.position.z);
            }
            if (u >= 1) {
                state = 'dashOut';
                elapsed = 0;
                spin.scale.setScalar(shownScale);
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

        if (state === 'scan') {
            if (intent === 'rat' && (!ratTarget || ratTarget.isConsumed || ratTarget.isAbducted)) {
                ratTarget = chooseRat();
                if (!ratTarget) intent = 'cat';
            }
            const chasingCat = catGrace <= 0 && (intent === 'cat' || !ratTarget);
            const steer = chasingCat
                ? player.container.position
                : ratTarget?.ratContainer?.position;
            if (steer) moveToward(steer, chasingCat ? SCAN_CHASE : 6.4, delta, HOVER);
            else placeRig(spin.position.x, spin.position.y, spin.position.z);
            beamOn(true);
            const x = spin.position.x;
            const z = spin.position.z;
            const lockIn = 1.1;
            const ratPos = ratTarget?.ratContainer?.position;
            const ratUnder = intent === 'rat' && ratPos && Math.hypot(ratPos.x - x, ratPos.z - z) <= lockIn;
            const catUnder = player.isDeployed && !player.isAbducted && catDistance(x, z) <= lockIn;
            if (catUnder && catGrace <= 0) catDwell += delta;
            else catDwell = 0;
            if (catDwell >= LOCK_DWELL) beginCatLock();
            else if (ratUnder && catGrace <= 0) beginRatLock(ratTarget);
            return;
        }

        if (state === 'lockCat') {
            const ground = sampleTerrainHeight(frozen.x, frozen.y);
            const y = ground + HOVER + Math.sin(elapsed * 3) * 0.1;
            placeRig(frozen.x, y, frozen.y);
            spin.position.set(frozen.x, y, frozen.y);
            fitBeam(frozen.x, frozen.y);
            beamOn(true);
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
                lockedRat = null;
                resumeWatch();
                return;
            }
            moveToward(rat.ratContainer.position, 14, delta, HOVER);
            beamOn(true);
            setBanner('Scanning a rat', 1 - Math.min(1, elapsed / SCAN_SECONDS));
            if (elapsed >= SCAN_SECONDS) liftRat();
            return;
        }

        if (state === 'liftRat') {
            const rat = lockedRat;
            if (!rat?.ratContainer || rat.isConsumed) {
                finishRat();
                return;
            }
            const t = smooth(Math.min(1, elapsed / 1.15));
            rat.ratContainer.position.x = spin.position.x;
            rat.ratContainer.position.z = spin.position.z;
            rat.ratContainer.position.y = THREE.MathUtils.lerp(liftFromY, spin.position.y - 1.1, t);
            placeRig(spin.position.x, spin.position.y, spin.position.z);
            if (t >= 1) finishRat();
            return;
        }

        if (state === 'liftCat') {
            const t = smooth(Math.min(1, elapsed / LIFT_CAT));
            placeRig(spin.position.x, liftShipY, spin.position.z);
            beamOn(false);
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
            beamOn(false);
            if (elapsed >= ABOARD) beginLeave();
            return;
        }
    }

    return { begin, stop, update, isActive: () => state !== 'idle' };
}
