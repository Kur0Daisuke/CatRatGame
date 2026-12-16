import * as THREE from 'three';
import { PLAY_RADIUS, YARD_CENTER_X, YARD_CENTER_Z, randomPointInDisk } from '../core/worldBounds.js';
import { applyTerrainPose, clampPositionToArena, sampleTerrainHeight } from '../core/collision.js';
import { createSoftPointsMaterial, getSoftParticleTexture } from './softParticleTexture.js';
import { gameSfx } from './gameSfx.js';
import { getHuntDog } from '../game/huntDog.js';

const BUBBLE_COUNT = 6;
const BUBBLE_RADIUS = 0.26;
const HIT_RADIUS = 0.7;
const RESPAWN_MIN = 9;
const RESPAWN_MAX = 15;
const SPEED_SECONDS = 8;
const SPEED_MUL = 1.62;
const INVULN_SECONDS = 6;
const SLOW_SECONDS = 6;
const SLOW_MUL = 0.5;
const STUN_SECONDS = 1.55;
const BUBBLE_LIFE_MIN = 10;
const BUBBLE_LIFE_MAX = 15;
const EXPIRE_RESPAWN_MIN = 2.2;
const EXPIRE_RESPAWN_MAX = 4;
const BOUNCE_PERIOD = 2.35;
const KINDS = ['stamina', 'speed', 'shield', 'invuln', 'slow', 'teleport', 'stun'];

const LINES = {
    stamina: [
        'Full stamina. The puddles can wait.',
        'Pep restored. I could sprint a lap.',
        'Tank is full. Time to be a problem.'
    ],
    speed: [
        'Zoom zoom. The rats will not see this.',
        'Paws are lightning. Briefly.',
        'Speed bubble. I am the wind now.'
    ],
    shield: [
        'One free save. Do not waste it, me.',
        'A bubble shield. The dog gets one bounce.',
        'Saved a bubble for the next bite.'
    ],
    invuln: [
        'They cannot see me. For a moment.',
        'Gone. The yard is looking through me.',
        'Invisible. I should do something bold.'
    ],
    slow: [
        'My paws are stuck in honey.',
        'Why is the grass so heavy?',
        'Slow. This is rude.'
    ],
    teleport: [
        'Where did the garden go?',
        'I did not agree to this trip.',
        'Put me back. No, wait. Maybe not.'
    ],
    stun: [
        'The bubble hit back.',
        'Stars. I see stars.',
        'Down I go. Embarrassing.'
    ]
};

const POP_COLORS = [0xfff6d8, 0xb7f3ff, 0xffc6ea, 0xd7ffb0, 0xffffff];
const SOAP_TINTS = [0xe7f7ff, 0xfff4fb, 0xf3fff0, 0xfff9e8, 0xf4f4ff, 0xfff1ea];

const ICONS = {
    speed: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M9.4 1.1 3.2 8.7h3.4L5.8 14.9 13 6.6H9.3l.1-5.5z"/></svg>',
    shield: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.3 13.2 3.2v4.3c0 3.3-2.2 5.6-5.2 7-3-1.4-5.2-3.7-5.2-7V3.2L8 1.3z"/></svg>',
    invuln: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.1 9.2 6.1 14.2 7.2 9.2 8.5 8 13.6 6.8 8.5 1.8 7.2 6.8 6.1 8 1.1z"/></svg>',
    slow: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M7.1 1.2h1.8v7.1l2.6-2.6 1.3 1.3L8 12.8 3.2 6.9l1.3-1.3 2.6 2.6V1.2z"/></svg>'
};

function pick(pool) {
    return pool[Math.floor(Math.random() * pool.length)];
}

function makeShadowTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const mid = size / 2;
    const gradient = ctx.createRadialGradient(mid, mid, size * 0.08, mid, mid, mid);
    gradient.addColorStop(0, 'rgba(0,0,0,0.45)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.18)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function makeShellMaterial(tint) {
    return new THREE.MeshPhysicalMaterial({
        color: tint,
        roughness: 0.06,
        metalness: 0.04,
        iridescence: 0.85,
        iridescenceIOR: 1.25,
        iridescenceThicknessRange: [120, 320],
        emissive: new THREE.Color(0xfff3c4),
        emissiveIntensity: 0,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
    });
}

function makePie(kind, label) {
    const el = document.createElement('div');
    el.className = `powerup-pie powerup-pie--${kind}`;
    el.hidden = true;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', label);
    el.innerHTML = `<span class="powerup-pie__fill"></span><span class="powerup-pie__icon">${ICONS[kind]}</span>`;
    return el;
}

/**
 * Small soap bubbles bounce in the garden. Touching one bursts it
 * and grants a random powerup.
 */
export function createPowerups({ scene, player, trees, say, hooks = {} }) {
    const shellGeo = new THREE.SphereGeometry(BUBBLE_RADIUS, 20, 14);
    const shadowMap = makeShadowTexture();

    const bubbles = [];
    for (let i = 0; i < BUBBLE_COUNT; i++) {
        const group = new THREE.Group();
        const shell = new THREE.Mesh(shellGeo, makeShellMaterial(SOAP_TINTS[i % SOAP_TINTS.length]));
        // Above puddle ripples, under speech sprites and the ghosted cat.
        shell.renderOrder = 3;
        group.add(shell);

        const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 18), new THREE.MeshBasicMaterial({
            map: shadowMap,
            transparent: true,
            depthWrite: false,
            opacity: 0.85
        }));
        shadow.rotation.x = -Math.PI / 2;
        shadow.renderOrder = 1;
        scene.add(shadow);

        const scale = 0.86 + (i % 3) * 0.08;
        group.scale.setScalar(scale);

        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
            map: getSoftParticleTexture(),
            color: 0xfff4c8,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0,
            fog: false
        }));
        halo.scale.set(2.4, 2.4, 1);
        halo.renderOrder = 2;
        halo.visible = false;
        scene.add(halo);

        scene.add(group);
        bubbles.push({
            group,
            shadow,
            halo,
            baseScale: scale,
            anchorX: 0,
            anchorZ: 0,
            phase: Math.random() * BOUNCE_PERIOD,
            life: 0,
            cooldown: 0,
            alive: true
        });
    }

    const state = {
        speedLeft: 0,
        shield: false,
        invulnLeft: 0,
        slowLeft: 0
    };

    const sparkCount = 12;
    const sparkPositions = new Float32Array(sparkCount * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = createSoftPointsMaterial({
        color: new THREE.Color(0xd7ecff),
        size: 0.07,
        opacity: 0.85,
        blending: THREE.NormalBlending
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.visible = false;
    sparks.frustumCulled = false;
    player.container.add(sparks);

    const pies = document.createElement('div');
    pies.className = 'powerup-pies';
    pies.hidden = true;
    const speedPie = makePie('speed', 'Speed boost');
    const shieldPie = makePie('shield', 'Shield');
    const invulnPie = makePie('invuln', 'Hidden');
    const slowPie = makePie('slow', 'Slowed');
    pies.append(speedPie, shieldPie, invulnPie, slowPie);

    const arrowGeo = new THREE.ConeGeometry(0.04, 0.14, 4);
    const bursts = [];
    const bolts = [];
    const arrows = [];
    let time = 0;
    let nightGlow = 0;
    let boltCooldown = 0;
    let arrowCooldown = 0;
    const lastCat = new THREE.Vector3();
    let hasLastCat = false;

    function spotClear(x, z, ignore) {
        if (Math.hypot(x, z) > PLAY_RADIUS - 4.5) return false;
        for (const tree of trees || []) {
            if (Math.hypot(x - tree.x, z - tree.z) < (tree.trunkRadius || 0.5) + 1.5) return false;
        }
        for (const bubble of bubbles) {
            if (bubble === ignore || !bubble.alive) continue;
            if (Math.hypot(x - bubble.anchorX, z - bubble.anchorZ) < 6.2) return false;
        }
        return true;
    }

    function randomAnchor(nearCat, ignore) {
        for (let attempt = 0; attempt < 36; attempt++) {
            let x;
            let z;
            if (nearCat && attempt < 16) {
                const angle = Math.random() * Math.PI * 2;
                const radius = 3.4 + Math.random() * 5.5;
                x = YARD_CENTER_X + Math.cos(angle) * radius;
                z = YARD_CENTER_Z + Math.sin(angle) * radius;
            } else {
                const point = randomPointInDisk(PLAY_RADIUS - 6);
                x = point.x;
                z = point.z;
            }
            if (spotClear(x, z, ignore)) return { x, z };
        }
        return randomPointInDisk(PLAY_RADIUS - 6);
    }

    function place(bubble, nearCat) {
        const spot = randomAnchor(nearCat, bubble);
        bubble.anchorX = spot.x;
        bubble.anchorZ = spot.z;
        bubble.phase = Math.random() * BOUNCE_PERIOD;
        bubble.life = BUBBLE_LIFE_MIN + Math.random() * (BUBBLE_LIFE_MAX - BUBBLE_LIFE_MIN);
        bubble.cooldown = 0;
        bubble.alive = true;
        const shell = bubble.group.children[0];
        if (shell?.material) shell.material.opacity = 0.32;
        bubble.group.visible = true;
        bubble.shadow.visible = true;
    }

    function hideBubble(bubble) {
        bubble.alive = false;
        bubble.group.visible = false;
        bubble.shadow.visible = false;
        bubble.halo.visible = false;
    }

    function spawnPoints(x, y, z, count, colorPool, life, kick) {
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const velocities = [];
        for (let i = 0; i < count; i++) {
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
            const tint = new THREE.Color(pick(colorPool));
            colors[i * 3] = tint.r;
            colors[i * 3 + 1] = tint.g;
            colors[i * 3 + 2] = tint.b;
            const angle = Math.random() * Math.PI * 2;
            velocities.push(kick(angle, i));
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const material = createSoftPointsMaterial({
            size: 0.16,
            opacity: 0.9,
            vertexColors: true,
            blending: THREE.NormalBlending
        });
        const points = new THREE.Points(geometry, material);
        scene.add(points);
        bursts.push({
            points,
            geometry,
            material,
            velocities,
            life,
            maxLife: life,
            gravity: 4.2,
            drag: 0.98
        });
    }

    function spawnBurst(x, y, z) {
        spawnPoints(x, y, z, 16, POP_COLORS, 0.4, (angle) => {
            const speed = 0.6 + Math.random() * 1.1;
            return new THREE.Vector3(Math.cos(angle) * speed, 0.45 + Math.random() * 0.9, Math.sin(angle) * speed);
        });
    }

    function spawnWaterSplash(x, y, z) {
        spawnPoints(x, y + 0.08, z, 22, [0x9fd8ff, 0xd7f3ff, 0x6eb6ea, 0xffffff], 0.55, (angle) => {
            const speed = 0.7 + Math.random() * 1.5;
            return new THREE.Vector3(
                Math.cos(angle) * speed,
                1.1 + Math.random() * 1.6,
                Math.sin(angle) * speed
            );
        });
        for (let i = 0; i < 2; i++) {
            const ring = new THREE.Mesh(
                new THREE.RingGeometry(0.08, 0.13, 24),
                new THREE.MeshBasicMaterial({
                    color: 0x9fd4ff,
                    transparent: true,
                    opacity: 0.55,
                    depthWrite: false,
                    side: THREE.DoubleSide
                })
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(x, y + 0.03, z);
            scene.add(ring);
            bursts.push({
                ring: true,
                mesh: ring,
                life: 0.5 + i * 0.08,
                maxLife: 0.5 + i * 0.08,
                delay: i * 0.06
            });
        }
    }

    function spawnBolt(x, y, z, dirX, dirZ) {
        const count = 4;
        const positions = new Float32Array(count * 3);
        let px = x;
        let py = y + 0.12 + Math.random() * 0.18;
        let pz = z;
        for (let i = 0; i < count; i++) {
            positions[i * 3] = px;
            positions[i * 3 + 1] = py;
            positions[i * 3 + 2] = pz;
            px -= dirX * 0.1 + (Math.random() - 0.5) * 0.1;
            pz -= dirZ * 0.1 + (Math.random() - 0.5) * 0.1;
            py += (Math.random() - 0.45) * 0.14;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const material = new THREE.LineBasicMaterial({
            color: Math.random() < 0.35 ? 0xffffff : 0xbdf4ff,
            transparent: true,
            opacity: 0.9,
            depthWrite: false
        });
        const line = new THREE.Line(geometry, material);
        scene.add(line);
        bolts.push({ line, geometry, material, life: 0.16, maxLife: 0.16 });
    }

    function grant(kind) {
        const pos = player.container.position;
        if (kind === 'stamina') {
            player.stamina = player.staminaMax;
            spawnWaterSplash(pos.x, pos.y, pos.z);
        } else if (kind === 'speed') {
            state.speedLeft = SPEED_SECONDS;
        } else if (kind === 'shield') {
            state.shield = true;
            gameSfx.playShield();
        } else if (kind === 'invuln') {
            state.invulnLeft = INVULN_SECONDS;
            player.invisible = true;
            player.applyInvulnLook?.(true, 1);
            if (getHuntDog()?.chasing) hooks.onInvulnSave?.();
        } else if (kind === 'slow') {
            state.slowLeft = SLOW_SECONDS;
        } else if (kind === 'teleport') {
            teleportCat();
            hooks.onTeleport?.();
        } else if (kind === 'stun') {
            if (!player.stun(STUN_SECONDS)) return;
            hooks.onBubbleStun?.();
        }
        say?.(pick(LINES[kind]), 2.6, { meow: false });
    }

    function teleportCat() {
        const from = player.container.position.clone();
        const spot = randomYardPoint(from);
        spawnBurst(from.x, from.y + 0.4, from.z);
        player.container.position.x = spot.x;
        player.container.position.z = spot.z;
        applyTerrainPose(player.container, player.headingYaw, 0);
        const to = player.container.position;
        spawnBurst(to.x, to.y + 0.4, to.z);
        gameSfx.playTeleport();
    }

    function randomYardPoint(awayFrom) {
        for (let attempt = 0; attempt < 24; attempt++) {
            const point = randomPointInDisk(PLAY_RADIUS - 5);
            if (awayFrom && Math.hypot(point.x - awayFrom.x, point.z - awayFrom.z) < 8) continue;
            let blocked = false;
            for (const tree of trees || []) {
                if (Math.hypot(point.x - tree.x, point.z - tree.z) < (tree.trunkRadius || 0.5) + 1.2) {
                    blocked = true;
                    break;
                }
            }
            if (!blocked) return point;
        }
        return randomPointInDisk(PLAY_RADIUS - 5);
    }

    function pop(bubble, { grantEffect = true, cooldownMin = RESPAWN_MIN, cooldownMax = RESPAWN_MAX, sound = true } = {}) {
        const pos = bubble.group.position;
        spawnBurst(pos.x, pos.y, pos.z);
        if (sound) gameSfx.playBubblePop();
        hideBubble(bubble);
        bubble.cooldown = cooldownMin + Math.random() * (cooldownMax - cooldownMin);
        if (grantEffect) grant(pick(KINDS));
    }

    function repelDog(dog) {
        const cat = player.container.position;
        const dogPos = dog.container.position;
        let dx = dogPos.x - cat.x;
        let dz = dogPos.z - cat.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) {
            dx = 1;
            dz = 0;
        } else {
            dx /= len;
            dz /= len;
        }
        const push = (dog.catchRadius || 1.6) + 1.35;
        dogPos.x = cat.x + dx * push;
        dogPos.z = cat.z + dz * push;
        clampPositionToArena(dogPos);
        applyTerrainPose(dog.container, dog.headingYaw, 0);
        dog.stopBark();
        dog.clearHunt();
        dog.state = 'stunned';
        dog.stunTimer = 1.35;
        dog.stunEntry = 0;
        dog.recover = 0;
        dog.greetRat = null;
        dog.catchImmunity = 1.15;
        dog.say('Bounced off!');
        gameSfx.playDogStun(dog.container.position);
    }

    function syncSparks() {
        const ghost = state.invulnLeft > 0;
        const shielded = state.shield;
        sparks.visible = ghost || shielded;
        if (!sparks.visible) return;
        sparkMat.color.set(ghost ? 0xffe29a : 0xd7f2ff);
        sparkMat.size = ghost ? 0.085 : 0.06;
        sparkMat.opacity = ghost ? 0.9 : 0.72;
        const attr = sparkGeo.attributes.position;
        const arr = attr.array;
        for (let i = 0; i < sparkCount; i++) {
            const orbit = time * (ghost ? 2.4 : 1.15) + i * 1.7;
            const radius = 0.16 + (i % 4) * 0.045;
            const height = 0.22 + (i / sparkCount) * 0.48;
            arr[i * 3] = Math.cos(orbit) * radius;
            arr[i * 3 + 1] = height + Math.sin(time * 4 + i) * 0.03;
            arr[i * 3 + 2] = Math.sin(orbit * 0.85) * radius;
        }
        attr.needsUpdate = true;
    }

    function syncPies() {
        const speedOn = state.speedLeft > 0;
        const shieldOn = state.shield;
        const invulnOn = state.invulnLeft > 0;
        const slowOn = state.slowLeft > 0;
        speedPie.hidden = !speedOn;
        shieldPie.hidden = !shieldOn;
        invulnPie.hidden = !invulnOn;
        slowPie.hidden = !slowOn;
        if (speedOn) speedPie.style.setProperty('--p', String(state.speedLeft / SPEED_SECONDS));
        if (invulnOn) invulnPie.style.setProperty('--p', String(state.invulnLeft / INVULN_SECONDS));
        if (slowOn) slowPie.style.setProperty('--p', String(state.slowLeft / SLOW_SECONDS));
        shieldPie.style.setProperty('--p', '1');
        pies.hidden = !speedOn && !shieldOn && !invulnOn && !slowOn;
    }

    function bounceBubble(bubble) {
        const cycle = ((time + bubble.phase) % BOUNCE_PERIOD) / BOUNCE_PERIOD;
        const lift = Math.abs(Math.sin(cycle * Math.PI));
        const ground = sampleTerrainHeight(bubble.anchorX, bubble.anchorZ);
        const y = ground + 0.16 + lift * lift * 0.48;
        bubble.group.position.set(bubble.anchorX, y, bubble.anchorZ);
        const squat = 1 - (1 - lift) * 0.16;
        const wide = bubble.baseScale * (1 + (1 - lift) * 0.08);
        bubble.group.scale.set(wide, bubble.baseScale * squat, wide);

        const height = y - ground;
        const ageFade = bubble.life < 2 ? Math.max(0.2, bubble.life / 2) : 1;
        const shell = bubble.group.children[0];
        if (shell?.material) {
            shell.material.opacity = 0.32 * ageFade;
            shell.material.emissiveIntensity = nightGlow * 0.22 * ageFade;
        }
        const pulse = 0.82 + Math.sin(time * 2.2 + bubble.phase) * 0.18;
        bubble.halo.position.set(bubble.anchorX, y + 0.05, bubble.anchorZ);
        bubble.halo.material.opacity = nightGlow * 0.28 * pulse * ageFade;
        bubble.halo.visible = bubble.halo.material.opacity > 0.02;
        const haloScale = 2.35 + Math.sin(time * 1.6 + bubble.phase) * 0.2;
        bubble.halo.scale.set(haloScale, haloScale, 1);
        const fade = (0.72 - Math.min(height, 0.7) * 0.4) * ageFade;
        bubble.shadow.position.set(bubble.anchorX, ground + 0.025, bubble.anchorZ);
        const spread = 0.85 + height * 0.7;
        bubble.shadow.scale.set(spread, spread, 1);
        bubble.shadow.material.opacity = Math.max(0.08, fade);
    }

    function touchesCat(bubble) {
        const cat = player.container.position;
        const pos = bubble.group.position;
        const dx = pos.x - cat.x;
        const dy = pos.y - (cat.y + 0.42);
        const dz = pos.z - cat.z;
        return dx * dx + dy * dy + dz * dz < HIT_RADIUS * HIT_RADIUS;
    }

    function updateTrail(delta) {
        const cat = player.container.position;
        if (state.speedLeft > 0 && hasLastCat) {
            const dx = cat.x - lastCat.x;
            const dz = cat.z - lastCat.z;
            const moved = Math.hypot(dx, dz);
            boltCooldown -= delta;
            if (moved > 0.03 && boltCooldown <= 0) {
                const len = moved || 1;
                spawnBolt(lastCat.x, lastCat.y, lastCat.z, dx / len, dz / len);
                boltCooldown = 0.045;
            }
        } else {
            boltCooldown = 0;
        }
        lastCat.copy(cat);
        hasLastCat = true;

        for (let i = bolts.length - 1; i >= 0; i--) {
            const bolt = bolts[i];
            bolt.life -= delta;
            bolt.material.opacity = Math.max(0, bolt.life / bolt.maxLife);
            if (bolt.life <= 0) {
                scene.remove(bolt.line);
                bolt.geometry.dispose();
                bolt.material.dispose();
                bolts.splice(i, 1);
            }
        }
    }

    function spawnArrow() {
        const cat = player.container.position;
        const mesh = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({
            color: 0xb7a6ff,
            transparent: true,
            opacity: 0.9,
            depthWrite: false
        }));
        mesh.rotation.x = Math.PI;
        mesh.position.set(
            cat.x + (Math.random() - 0.5) * 0.7,
            cat.y + 1.05 + Math.random() * 0.45,
            cat.z + (Math.random() - 0.5) * 0.7
        );
        scene.add(mesh);
        arrows.push({ mesh, life: 0.65, maxLife: 0.65, vy: 0.85 + Math.random() * 0.45 });
    }

    function updateArrows(delta) {
        if (state.slowLeft > 0) {
            arrowCooldown -= delta;
            if (arrowCooldown <= 0) {
                spawnArrow();
                arrowCooldown = 0.14;
            }
        } else {
            arrowCooldown = 0;
        }

        for (let i = arrows.length - 1; i >= 0; i--) {
            const arrow = arrows[i];
            arrow.life -= delta;
            arrow.mesh.position.y -= arrow.vy * delta;
            arrow.mesh.material.opacity = Math.max(0, arrow.life / arrow.maxLife);
            if (arrow.life <= 0) {
                scene.remove(arrow.mesh);
                arrow.mesh.material.dispose();
                arrows.splice(i, 1);
            }
        }
    }

    function updateBursts(delta) {
        for (let i = bursts.length - 1; i >= 0; i--) {
            const burst = bursts[i];
            if (burst.delay > 0) {
                burst.delay -= delta;
                continue;
            }
            burst.life -= delta;
            const fade = Math.max(0, burst.life / burst.maxLife);
            if (burst.ring) {
                const grown = 1 - fade;
                const scale = 0.4 + grown * 2.4;
                burst.mesh.scale.set(scale, scale, 1);
                burst.mesh.material.opacity = fade * 0.5;
                if (burst.life <= 0) {
                    scene.remove(burst.mesh);
                    burst.mesh.geometry.dispose();
                    burst.mesh.material.dispose();
                    bursts.splice(i, 1);
                }
                continue;
            }
            burst.material.opacity = fade * 0.9;
            const attr = burst.geometry.attributes.position;
            const arr = attr.array;
            for (let p = 0; p < burst.velocities.length; p++) {
                const v = burst.velocities[p];
                v.y -= delta * burst.gravity;
                v.x *= burst.drag;
                v.z *= burst.drag;
                arr[p * 3] += v.x * delta;
                arr[p * 3 + 1] += v.y * delta;
                arr[p * 3 + 2] += v.z * delta;
            }
            attr.needsUpdate = true;
            if (burst.life <= 0) {
                scene.remove(burst.points);
                burst.geometry.dispose();
                burst.material.dispose();
                bursts.splice(i, 1);
            }
        }
    }

    bubbles.forEach((bubble, index) => place(bubble, index === 0));

    player.consumeShield = () => {
        if (!player?.isDeployed || !state.shield) return false;
        state.shield = false;
        gameSfx.playShieldBreak();
        say?.('The bubble took that pounce.', 2.4, { meow: false });
        return true;
    };

    return {
        chipsEl: pies,
        state,

        reset() {
            state.speedLeft = 0;
            state.shield = false;
            state.invulnLeft = 0;
            state.slowLeft = 0;
            player.speedBoostMul = 1;
            player.slowMul = 1;
            player.invisible = false;
            player.applyInvulnLook?.(false, 0);
            hasLastCat = false;
            bubbles.forEach((bubble, index) => place(bubble, index === 0));
            syncSparks();
            syncPies();
        },

        /** Returns true when the dog's grab is blocked. */
        tryBlockCatch(dog) {
            if (!dog || !player?.isDeployed) return false;
            if (!state.shield) return false;
            state.shield = false;
            repelDog(dog);
            gameSfx.playShieldBreak();
            say?.('The bubble took that bite.', 2.4, { meow: false });
            hooks.onShieldSave?.();
            return true;
        },

        update(delta, { canCollect = false, night = 0 } = {}) {
            time += delta;
            const targetNight = Math.min(1, Math.max(0, night));
            nightGlow += (targetNight - nightGlow) * (1 - Math.exp(-2.2 * delta));
            if (state.speedLeft > 0) state.speedLeft = Math.max(0, state.speedLeft - delta);
            if (state.invulnLeft > 0) state.invulnLeft = Math.max(0, state.invulnLeft - delta);
            if (state.slowLeft > 0) state.slowLeft = Math.max(0, state.slowLeft - delta);
            player.speedBoostMul = state.speedLeft > 0 ? SPEED_MUL : 1;
            player.slowMul = state.slowLeft > 0 ? SLOW_MUL : 1;
            player.invisible = state.invulnLeft > 0;
            const ghostPulse = state.invulnLeft > 0 ? 0.5 + 0.5 * Math.sin(time * 5.5) : 0;
            player.applyInvulnLook?.(state.invulnLeft > 0, ghostPulse);
            syncSparks();
            syncPies();
            updateTrail(delta);
            updateArrows(delta);

            const collect = canCollect
                && player.isDeployed
                && !player.isLocked
                && !player.isStunned
                && !player.isRecovering
                && !player.leapActive;

            for (const bubble of bubbles) {
                if (!bubble.alive) {
                    bubble.cooldown -= delta;
                    if (bubble.cooldown <= 0) place(bubble, false);
                    continue;
                }
                bounceBubble(bubble);
                if (collect && touchesCat(bubble)) {
                    pop(bubble);
                    continue;
                }
                bubble.life -= delta;
                if (bubble.life <= 0) {
                    pop(bubble, {
                        grantEffect: false,
                        sound: false,
                        cooldownMin: EXPIRE_RESPAWN_MIN,
                        cooldownMax: EXPIRE_RESPAWN_MAX
                    });
                }
            }

            updateBursts(delta);
        }
    };
}
