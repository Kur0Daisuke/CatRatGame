import { CRASH_SECONDS, Harvester, POUNCE_REACH, STUN_SECONDS, visitSchedule } from './harvester.js';
import { Invitation, Rescue, Sabotage } from './ufoMissions.js';
import { createMissionView } from './ufoMissionView.js';
import { createHarvesterView, beamColor, boundary, column } from './harvesterView.js';
import * as THREE from 'three';
import { yardLamps } from '../world/yardLamps.js';
import { ModelLoader } from '../core/modelLoader.js';
import { sampleTerrainHeight } from '../core/collision.js';
import { YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { panicCouncilFromAbduction } from '../game/ratCouncilResponse.js';
import { gameSfx } from './gameSfx.js';
import { getSoftParticleTexture } from './softParticleTexture.js';
import { dlg } from '../i18n/say.js';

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
const RAT_HOLD = 2.35;
const RAT_LIFT = 2.7;
const HOVER = 11;
const CHARGE_IN = 0.5;
const DASH_IN = 1.05;
const CHARGE_OUT = 0.55;
const DASH_OUT = 1.05;
const BURST = 38;
const LIFT_CAT = 2.15;
const ABOARD = 0.4;
const WANDER_SPEED = 3.15;
const RAT_ABDUCT_CHANCE = 0.5;
const GLANCE_SECONDS = 0.85;
const PASS_SECONDS = 8;
const YARD_WANDER = 30;
/** Seconds between the first flicker and the ship, and how long a cat has to hide to be left alone. */
const OMEN = 20;
const HIDE = 20;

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
    if (['boss', 'scan', 'fly', 'rescue', 'sabotage', 'heist', 'showdown', 'reunion'].includes(value)) return value;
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

export function createUfoEncounter({ scene, sky, player, getRats, onRatAbducted, onCatTaken,
    onAbductionDone, onRitualFailure, onArrival, onVictory, onTruceEnd, say, visits, isClear, getDogs, getBait, getDecoys }) {
    const view = createHarvesterView(scene, sky, player, CAT_LENGTH);
    // What Pawl broke on his way out. It lasts until the next boss arrives.
    let sabotaged = {};
    const missionView = createMissionView(scene);
    let boss = null, pending = null, omen = null, hiddenFor = 0, schedule = visitSchedule(Math.random, visits.story);
    let nightFight = false, dogAway = 0, visit = 'fly';
    const holder = new THREE.Group();
    holder.name = 'ufo';
    holder.visible = false;
    scene.add(holder);

    const spin = new THREE.Group();
    holder.add(spin);

    const glow = yardLamps(scene).add(0xdfffe8, 16, 2);
    glow.position.y = -1.4;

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

    // A second ship that is not there, and the lamps of the rats' boxes for the films.
    const ghost = new THREE.Group(), ghostRing = boundary(ghost, 0.067, 0.5), ghostBeam = column(ghost), ghostCraft = new THREE.Group();
    ghost.add(ghostCraft);
    ghost.visible = false;
    scene.add(ghost);
    const boxes = Array.from({ length: 3 }, () => {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 12), new THREE.MeshBasicMaterial({ color: 0xff5a40 }));
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: getSoftParticleTexture(), color: 0xff3a20, blending: THREE.AdditiveBlending, depthWrite: false }));
        halo.scale.setScalar(1.5);
        lamp.add(halo);
        lamp.visible = false;
        holder.add(lamp);
        return lamp;
    });
    const aimRing = boundary(holder, 0.067, 0.8);
    aimRing(null);
    const smoke = Array.from({ length: 10 }, () => {
        const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: getSoftParticleTexture(), color: 0x3a3833, transparent: true, depthWrite: false }));
        puff.visible = false;
        holder.add(puff);
        return puff;
    });

    let craft = null;
    let ready = false;
    let lookYaw = 0;
    let mode = 'hunt';
    let state = 'idle';
    let elapsed = 0;
    let time = 0;
    let devTimer = 0;
    let devHandled = false;
    let lockedRat = null;
    let canTalk = true;
    let liftFromY = 0;
    let liftFromX = 0;
    let liftFromZ = 0;
    let liftShipY = 0;
    let catLost = false;
    let visitLeft = 0;
    let beamLevel = 'off';
    let actAt = null;
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const frozen = new THREE.Vector2();
    const wanderTarget = new THREE.Vector3();
    const passed = new WeakMap();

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
        if (visit === 'collect') {
            const candidates = livingRats(getRats()).filter(r => !ratIgnored(r) && !r.isPinned);
            if (candidates.length) {
                const nearest = candidates.reduce((a,b) =>
                    a.ratContainer.position.distanceToSquared(spin.position) <
                    b.ratContainer.position.distanceToSquared(spin.position) ? a : b);
                wanderTarget.copy(nearest.ratContainer.position);
                return;
            }
        }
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

    function startVisit(type, night) {
        // Even forced development visits must leave Hunt free of boss fights.
        if (mode !== 'zen') type = 'fly';
        visit = type;
        visitLeft = 22 + Math.random() * 12;
        actAt = null;
        if (type !== 'boss') {
            burst(pointAhead(10, HOVER, (Math.random() - 0.5) * 10));
            return;
        }
        const cat = player.container.position, plan = visits.next(devVisit()), cue = name => gameSfx.harvesterCue(name);
        if (plan.kind === 'reunion') {
            state = 'boarded';
            onArrival();
            hideAll();
            visits.reunion(freeSpots(1, 7, 11)[0]);
            return;
        }
        const options = { twist: plan.twist, cue };
        if (plan.kind === 'rescue') boss = new Rescue(cat, getRats(), options);
        else if (plan.kind === 'sabotage') boss = new Sabotage(cat, freeSpots(3, 9, 17), options);
        else if (plan.kind === 'heist') boss = new Invitation(cat, freeSpots(1, 8, 13)[0], options);
        else {
            boss = new Harvester(cat, view.garden.props, cue, { ...sabotaged, twist: plan.twist });
            sabotaged = {};
        }
        nightFight = boss.kind === 'showdown' && mode === 'zen' && night >= 0.45 && !devUfoMode();
        state = 'boss';
        player.harvesterActive = true;
        onArrival();
        showCraft();
        drawBoss();
        const arrived = boss;
        visits.arrive(boss, () => {
            if (boss !== arrived) return;
            if (boss.kind === 'showdown') {
                boss.last = { x: cat.x, z: cat.z };
                boss.rest(1.4);
                say?.(dlg('dlg.ufo.lure'));
            }
            showCraft();
            drawBoss();
        });
    }

    function devVisit() {
        const kind = devUfoMode(), search = new URLSearchParams(window.location.search);
        return kind ? { kind, twist: search.get('twist'), pawl: search.get('pawl') } : null;
    }

    /** Places in the open around the cat, well apart from each other. */
    function freeSpots(count, near, far) {
        const cat = player.container.position, spots = [], turn = Math.random() * Math.PI * 2;
        for (let i = 0; i < 400 && spots.length < count; i++) {
            const a = turn + spots.length * Math.PI * 2 / count + (Math.random() - 0.5) * (0.6 + i * 0.02), r = near + Math.random() * (far - near);
            const p = { x: cat.x + Math.cos(a) * r, z: cat.z + Math.sin(a) * r };
            if (isClear(p) && spots.every(q => Math.hypot(p.x - q.x, p.z - q.z) > 7)) spots.push(p);
        }
        return spots.length ? spots : [{ x: YARD_CENTER_X + 4, z: YARD_CENTER_Z + 4 }];
    }

    function settleRat(rat) {
        const p = rat.ratContainer.position;
        p.y = sampleTerrainHeight(p.x, p.z);
        if (rat.ratModel) rat.ratModel.rotation.x = rat.ratModel.rotation.z = 0;
    }

    function endFight(won = false) {
        if (!boss) return;
        if (boss.rat) {
            const p = boss.rat.ratContainer.position;
            p.y = sampleTerrainHeight(p.x,p.z);
            boss.releaseRat();
        }
        if (boss.release) {
            const held = boss.held;
            boss.release();
            for (const b of held) settleRat(b.rat);
        }
        if (boss.dog) boss.dog.container.position.y = sampleTerrainHeight(boss.dog.container.position.x, boss.dog.container.position.z);
        dismount();
        view.garden.update(null);
        missionView.hide();
        ghost.visible = false;
        const { kind } = boss, last = { x: boss.pos.x, z: boss.pos.z };
        boss = null;
        player.tractorX = player.tractorZ = player.empLeft = 0;
        player.harvesterActive = false;
        view.hide();
        spin.rotation.z = 0;
        spin.scale.setScalar(BODY_SCALE);
        beamOn('off');
        restoreBeam();
        onTruceEnd();
        if (won) {
            player.stamina = player.staminaMax;
            if (kind === 'showdown') {
                dogAway = player.lunarLeft = 30;
                onVictory();
            }
            rest();
            visits.victory(last);
        }
    }

    /** The ship is gone without a flight, because a film shows how it left. */
    function rest() {
        state = 'idle';
        hideAll();
        gameSfx.stopUfo();
    }

    let riding = false;
    const climbed = new THREE.Vector3();
    function dismount() {
        if (!riding) return;
        riding = false;
        player.isLocked = false;
        if (player.catModel) player.catModel.rotation.x = 0;
        const p = player.container.position;
        p.x += Math.sin(lookYaw) * 2.4;
        p.z += Math.cos(lookYaw) * 2.4;
        player.jumpLeft = player.hopDuration = 0.8;
    }
    /** The cat holds on to the hull while the ring closes. */
    function ride() {
        if (boss?.state !== 'ride') return dismount();
        if (!riding) climbed.copy(player.container.position);
        riding = player.isLocked = true;
        // The leap itself takes a third of a second of the time the ring needs.
        const u = Math.min(1, boss.elapsed / 0.32), p = player.container.position;
        p.set(spin.position.x + Math.sin(lookYaw) * 1.05, spin.position.y + 0.8, spin.position.z + Math.cos(lookYaw) * 1.05);
        if (u < 1) {
            const { x, y, z } = p;
            p.set(THREE.MathUtils.lerp(climbed.x, x, u), THREE.MathUtils.lerp(climbed.y, y, u) + Math.sin(Math.PI * u) * 0.8, THREE.MathUtils.lerp(climbed.z, z, u));
            player.container.rotation.set(0, Math.atan2(x - climbed.x, z - climbed.z), 0);
        }
        if (player.catModel) {
            player.catModel.rotation.x = u < 1 ? -0.6 * Math.cos(Math.PI * u) : 0.18;
            player.catModel.rotation.z = u < 1 ? 0 : 0.12 * Math.sin(time * 27);
        }
    }
    /** Pounce or skill key: up onto the fallen ship, and then one swipe at its core. */
    function act(key) {
        if (boss?.state === 'ride') {
            const hit = boss.strike();
            gameSfx.harvesterCue(hit ? 'finalHit' : 'shock');
            say?.(dlg(hit ? 'ufo.hit' : 'ufo.miss'));
            dismount();
            return true;
        }
        if (key !== 'pounce' || !boss?.mount?.(player.container.position)) return false;
        gameSfx.playJump();
        ride();
        return true;
    }

    /** What happened during a rescue or at the beacons. */
    function report(events) {
        for (const e of events.splice(0)) {
            const type = e.type ?? e;
            if (type === 'zap') { player.stun(1); say?.(dlg('ufo.zap')); }
            else if (type === 'taken') say?.(dlg('ufo.taken'));
            else if (type === 'broken') { player.catVfx?.spawnYardSmoke({ x: e.at.x, y: sampleTerrainHeight(e.at.x, e.at.z), z: e.at.z }); if (e.left) say?.(dlg('ufo.broken', { n: e.left })); }
            else if (type === 'freed') { settleRat(e.rat); player.catVfx?.spawnLandingSmoke(e.rat.ratContainer.position); }
        }
    }

    function drawMission() {
        const { pos, state: action } = boss, lift = action === 'lift';
        spin.scale.setScalar(BODY_SCALE * 2.1);
        spin.rotation.z = 0;
        beamOn(lift || boss.kind === 'heist' ? 'abduct' : 'scan');
        placeRig(pos.x, sampleTerrainHeight(pos.x, pos.z) + 5.3 + 0.18 * Math.sin(time * 3), pos.z);
        softBeam.visible = false;
        pool.material.opacity *= 0.35;
        poolOuter.material.opacity *= 0.3;
        missionView.draw(boss, player.container.position, spin.position);
    }
    /** It circles the cat, and its light does nothing at all. */
    function drawGhost() {
        ghost.visible = boss?.twist === 'decoy' && boss.state !== 'arrival';
        if (!ghost.visible) return;
        const a = time * 0.35, cat = player.container.position, p = { x: cat.x + Math.cos(a) * 7, z: cat.z + Math.sin(a * 1.3) * 7 };
        ghostCraft.position.set(p.x, sampleTerrainHeight(p.x, p.z) + 5.4, p.z);
        ghostCraft.rotation.y = -time * 0.55;
        ghostRing(p, 2.3, 0xeac58a);
        ghostBeam(ghostCraft.position, p, 2.3, 0xeac58a, time, 0.6);
    }
    function drawBoss() {
        aimRing(null);
        if (boss.kind === 'showdown') drawFight();
        else drawMission();
        drawGhost();
    }
    /** Puts the ship where a film wants it. Null hides it. */
    function stage(shot) {
        for (const lamp of boxes) lamp.visible = false;
        for (const puff of smoke) puff.visible = false;
        aimRing(shot?.ring ?? null, 2.2, 0xeac58a);
        if (!shot) { hideAll(); missionView.hide(); spin.rotation.z = 0; restoreBeam(); return; }
        time += 1 / 60;
        view.hide();
        missionView.hide();
        ghost.visible = false;
        showCraft();
        spin.scale.setScalar(BODY_SCALE * 2.1);
        spin.rotation.z = shot.tilt ?? 0;
        spin.rotation.y += 0.012;
        beamOn(shot.beam ?? 'off');
        placeRig(shot.x, shot.y, shot.z);
        pool.material.opacity *= 0.35;
        poolOuter.material.opacity *= 0.3;
        glow.color.setHex(shot.red ? 0xff5a40 : 0xdfffe8);
        if (shot.visit && boss && boss.kind !== 'showdown') {
            softBeam.visible = false;
            missionView.draw(boss, player.container.position, spin.position);
        }
        if (beamLevel === 'off') glow.intensity = shot.red ? 3 : 1.4;
        boxes.forEach((lamp, i) => {
            const a = time * 1.1 + i * Math.PI * 2 / 3;
            lamp.visible = !!shot.red;
            lamp.position.set(shot.x + Math.sin(a) * 1.42, shot.y - 0.55, shot.z + Math.cos(a) * 1.42);
        });
        smoke.forEach((puff, i) => {
            puff.visible = !!shot.smoke;
            const age = (time * 0.7 + i * 0.37) % 1;
            puff.position.set(shot.x + Math.sin(i * 2.4) * (0.5 + age), shot.y + age * 2.6, shot.z + Math.cos(i * 2.4) * (0.5 + age));
            puff.scale.setScalar(0.7 + age * 2);
            puff.material.opacity = Math.sin(age * Math.PI) * 0.6;
        });
    }

    function drawFight() {
        const { pos, elapsed: t, state: action, cfg } = boss;
        const arrival = action === 'arrival', crash = action === 'overload', stunned = action === 'stunned';
        const active = action === 'beam' || action === 'lift' || action === 'collect';
        const u = crash ? Math.min(1, boss.perfect ? 1 : t / CRASH_SECONDS, (boss.recovery - t) * 1.7) : stunned ? Math.min(1, t / CRASH_SECONDS, (STUN_SECONDS - t) * 1.7) : action === 'ride' ? 1 : 0;
        const x = pos.x + (arrival ? Math.max(0, 2.6 - t) ** 2 * 6 : 0);
        const height = 5.5 + 0.18 * Math.sin(time * 3) - u * 3.95 + (arrival ? Math.max(0, 2.6 - t) * 4 : 0);
        spin.scale.setScalar(BODY_SCALE * 2.1);
        spin.rotation.z = u * (0.3 + 0.07 * Math.sin(t * 21));
        beamOn(active ? 'abduct' : u || arrival ? 'off' : 'scan');
        placeRig(x, sampleTerrainHeight(x,pos.z) + height, pos.z);
        const color = beamColor(action);
        softBeam.visible = false;
        pool.material.color.setHex(color);
        poolOuter.material.color.setHex(color);
        glow.color.setHex(boss.boost ? 0xbf9ed7 : color);
        const radius = action === 'collect' ? 1.65 : cfg.radius;
        pool.scale.setScalar(radius * 2.5);
        pool.material.opacity *= 0.39;
        poolOuter.material.opacity *= 0.35;
        if (boss.rat) {
            const p = boss.rat.ratContainer.position;
            p.y = sampleTerrainHeight(p.x,p.z) + Math.max(0, t - 2.4) * 3.6;
        }
        if (action === 'lift' && boss.dog) {
            const p = boss.dog.container.position;
            p.y = sampleTerrainHeight(p.x, p.z) + (t / 1.2) ** 2 * 2.6;
            boss.dog.container.rotation.z = 0.3 * Math.sin(t * 16);
        }
        view.draw(boss, player.container.position, spin.position);
    }

    function restoreBeam() {
        pool.material.color.setHex(0xe7ffd4);
        poolOuter.material.color.setHex(0xc6f0a8);
        glow.color.setHex(0xdfffe8);
    }

    function finishFlight() {
        const taken = catLost || player.isAbducted;
        catLost = false;
        state = 'idle';
        hideAll();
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
        if (pending || visitLeft <= 0) beginLeave();
        else beginWander();
    }

    function beginGlance() {
        state = 'glance';
        elapsed = 0;
        frozen.set(spin.position.x, spin.position.z);
        beamOn('scan');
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
        hoverAt(frozen.x, frozen.y);
        panicCouncilFromAbduction(rat, spin.position);
    }

    function releaseRat() {
        if (lockedRat && !lockedRat.isConsumed) {
            lockedRat.isAbducted = false;
            const p = lockedRat.ratContainer.position;
            p.y = sampleTerrainHeight(p.x,p.z);
        }
        lockedRat = null;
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
            if (rat.isPinned || ratIgnored(rat)) continue;
            const pos = rat.ratContainer.position;
            const dist = Math.hypot(pos.x - spin.position.x, pos.z - spin.position.z);
            if (dist <= bestD) {
                best = rat;
                bestD = dist;
            }
        }
        return best;
    }

    const craftReady = new ModelLoader().loadAsync(MODEL_URL).then((gltf) => {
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
        const double = craft.clone();
        ghostCraft.add(double);
        ghostCraft.scale.setScalar(BODY_SCALE * 2.1);
        ready = true;
    }).catch((error) => console.error('ufov2.glb load failed', error));

    const modelReady = Promise.all([craftReady, view.ready]);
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
            view.warm(ahead);
            renderer.setScissorTest(true);
            renderer.setScissor(0, 0, 1, 1);
            renderer.render(scene, camera);
            warmed = true;
        } finally {
            hideAll();
            view.hide();
            renderer.setScissor(scissor);
            renderer.setScissorTest(clipped);
        }
    }

    function craftAudio() {
        if (state === 'idle' || !holder.visible) {
            gameSfx.stopUfo();
            return;
        }
        const moving = boss?.state === 'search' || state === 'dashIn' || state === 'dashOut' || state === 'wander';
        const abducting = beamLevel === 'abduct' || state === 'lockRat' || state === 'liftRat' || state === 'liftCat' || state === 'aboard';
        gameSfx.syncUfo(spin.position, moving, abducting);
    }

    function stop() {
        endFight();
        omen = null;
        hiddenFor = 0;
        stage(null);
        releaseRat();
        dogAway = player.lunarLeft = player.empLeft = player.jumpLeft = player.jumpHeight = 0;
        pending = null;
        catLost = false;
        state = 'idle';
        view.hide();
        hideAll();
        gameSfx.stopUfo();
    }

    function begin(nextMode) {
        stop();
        mode = nextMode === 'zen' ? 'zen' : 'hunt';
        view.garden.reset();
        schedule = visitSchedule(Math.random, visits.story, visits.wait());
        sabotaged = {};
        devTimer = 2.4;
        devHandled = false;
        canTalk = true;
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

    function update(delta, { playing, night, canEscape, council, gathering, busy = false, lookYaw: yaw }) {
        if (!playing || !player.isDeployed || !ready || !craft || delta <= 0) return;
        lookYaw = yaw;
        if (dogAway > 0 && dogAway <= delta) view.garden.reset();
        dogAway = Math.max(0, dogAway - delta);
        player.lunarLeft = Math.max(0, player.lunarLeft - delta);
        view.reward(player, player.lunarLeft);
        time += delta;
        craftAudio();
        const dev = devUfoMode();
        if (!dev && !catLost) {
            const next = schedule(delta, mode, night, council, busy || !!pending || state !== 'idle' || dogAway > 0, gathering, canEscape && !player.leapActive);
            if (['boss', 'fly', 'collect'].includes(next)) pending = next;
            else if (next) onRitualFailure(council, next);
        }
        if (!canEscape && !catLost) {
            player.tractorX = player.tractorZ = 0;
            if (boss) boss.last = player.container.position.clone();
            return;
        }
        if (state === 'boarded') return;
        if (state === 'omen') {
            // One thing at a time.
            if (busy) return;
            const hidden = player.bushCoverActive || player.invisible || player.marketGear?.effects.veil>0;
            hiddenFor = hidden ? hiddenFor + delta : 0;
            omen -= delta;
            if (Math.floor(omen / 4) !== Math.floor((omen + delta) / 4) && omen > 0) gameSfx.harvesterCue('scan');
            view.flicker(0.25 + 0.5 * Math.min(1, 1 - omen / OMEN), time);
            if (hiddenFor >= HIDE) {
                state = 'idle';
                omen = null;
                schedule.sentAway();
                gameSfx.playUfoFlyaway();
                say?.(dlg('ufo.passed'));
            } else if (omen <= 0 && !hidden && !player.leapActive && !player.isTreeClimbing) {
                omen = null;
                startVisit('boss', night);
            }
            return;
        }
        if (state === 'idle') {
            if (dev && !devHandled && (devTimer -= delta) <= 0) {
                devHandled = true;
                pending = dev === 'fly' ? dev : 'boss';
            }
            if (pending === 'boss' && mode === 'zen') {
                pending = null;
                state = 'omen';
                hiddenFor = 0;
                omen = dev ? 1.5 : OMEN;
                gameSfx.harvesterCue('arrival');
                say?.(dlg('ufo.feel'));
            } else if (pending) {
                startVisit(pending, night);
                pending = null;
            }
            return;
        }

        elapsed += delta;
        const charging = state === 'chargeIn' || state === 'chargeOut';
        spin.rotation.y += delta * (charging ? 4.8 : 0.55);
        if (boss) {
            if (boss.kind === 'showdown' && mode === 'zen' && night >= 0.85 && !dev) nightFight = true;
            const dawn = nightFight && night <= 0.34 && boss.cores > 0;
            const result = dawn ? 'dawn' : boss.tick(delta, player, getRats(), onRatAbducted, { bait: getBait(), dogs: getDogs(), decoys: [...getDecoys(), ...boss.props?.filter(p => p.kind === 2) ?? []] });
            if (boss.events) report(boss.events);
            if (boss.twist === 'fog' && scene.fog) {
                scene.fog.near = Math.min(scene.fog.near, 9);
                scene.fog.far = Math.min(scene.fog.far, 25);
            }
            if (!result) {
                drawBoss();
                ride();
            } else if (result === 'victory') endFight(true);
            else if (result === 'board') {
                const { x, z } = boss.pos;
                endFight();
                state = 'boarded';
                hideAll();
                visits.board({ x, z });
            } else {
                endFight();
                if (dawn) view.garden.reset();
                if (result === 'taken') takeCat();
                else {
                    if (result === 'giveup') say?.(dlg('dlg.ufo.giveup'));
                    else if (result === 'failed') visits.failed();
                    beginLeave();
                }
            }
            return;
        }
        // Count handling time too. A pile of sleeping rats must not extend a visit.
        if (state === 'lockRat' || state === 'liftRat') visitLeft -= delta;
        if (state === 'wander' || state === 'glance') {
            visitLeft -= delta;
            if (visitLeft <= 0 || pending) beginLeave();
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
                    say?.(dlg('dlg.ufo.light'));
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
                return;
            }
            const rat = visit === 'collect' && ratUnderBeam();
            if (rat) {
                if (Math.random() < RAT_ABDUCT_CHANCE) beginRatLock(rat);
                else {
                    passed.set(rat, time + PASS_SECONDS);
                    beginGlance();
                }
            }
            return;
        }

        if (state === 'glance') {
            hoverAt(frozen.x, frozen.y);
            if (elapsed >= GLANCE_SECONDS) beginWander();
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

    return {
        sabotage(part) {
            if (part === 'beam') sabotaged.weakBeam = true;
            else if (part === 'core') sabotaged.damaged = true;
        },
        garden: view.garden, modelReady, warmUp, begin, stop, update, restoreLights: view.restoreLights,
        get ritualBlocked() { return !!pending || state !== 'idle' || dogAway > 0 || schedule.cooldown > 0 || !!devUfoMode(); },
        /** Whether the ship would answer a call. */
        get shipDue() { return !!schedule.due; },
        invite() { pending = schedule.invite(); },
        get ritualProgress() { return schedule.progress; },
        get boss() { return boss; },
        act, stage,
        flicker(amount) { view.flicker(amount, time); },
        /** The way back from the deck. A cat that got away with the box has a film for it. */
        finish(won) {
            if (state !== 'boarded') return;
            if (won) return rest();
            showCraft();
            beginLeave();
        },
        /** Seconds until the ship is here, or null. */
        get omen() { return state === 'omen' ? omen : null; },
        get hideLeft() { return Math.max(0, HIDE - hiddenFor); },
        /** A pounce is worth something right now. */
        get canAct() { return boss?.state === 'ride' || boss?.state === 'stunned' && Math.hypot(player.container.position.x - boss.pos.x, player.container.position.z - boss.pos.z) <= POUNCE_REACH; },
        /** The world holds its breath when a core breaks under the paw. */
        get tempo() { return boss?.state === 'overload' && boss.perfect && boss.elapsed < 0.3 ? 0.28 : 1; },
        visitRoot: missionView.root,
        dogHidden: () => !!boss || dogAway > 0 || catLost,
        isActive: () => state !== 'idle' && state !== 'omen' || dogAway > 0
    };
}
