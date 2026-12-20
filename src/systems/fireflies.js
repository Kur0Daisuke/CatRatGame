import * as THREE from 'three';
import { sampleTerrainHeight } from '../core/collision.js';
import { YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { SpeechBubble } from '../ui/speechBubble.js';
import { createSoftPointsMaterial, getSoftParticleTexture } from './softParticleTexture.js';

const MAX_FLIES = 120;
const MAX_LAMPS = 10;
const TALK_RANGE = 1.25;
const FAIRY_NEAR = 6.5;
const TALK_CHANCE = 0.34;
const TALK_COOLDOWN = 20;

const FIREFLY_LINES = [
    'Watch where u going cat',
    'Why are you still awake.',
    'Some of us are trying to glow in peace.',
    'The dog is out there. Walk softer.',
    'Rats are asleep. You could be too.',
    'Hey. Tail. Watch the tail.'
];

function pushFly(flies, x, z, orbit, yLift) {
    if (flies.length >= MAX_FLIES) return;
    flies.push({
        x,
        z,
        ground: sampleTerrainHeight(x, z),
        orbit,
        yLift,
        phase: Math.random() * Math.PI * 2,
        speed: 0.28 + Math.random() * 0.45,
        bob: 0.12 + Math.random() * 0.28,
        blink: Math.random() * Math.PI * 2,
        chatty: Math.random() < 0.2,
        near: false
    });
}

function addCluster(flies, x, z, count, orbit, yLift) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = orbit * (0.25 + Math.random() * 0.85);
        pushFly(flies, x + Math.cos(angle) * radius, z + Math.sin(angle) * radius, orbit, yLift + Math.random() * 0.7);
    }
}

function makeBug(scene, color, haloColor) {
    const root = new THREE.Group();
    const spriteOpts = {
        map: getSoftParticleTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
    };
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...spriteOpts, color: haloColor, opacity: 0.5 }));
    halo.scale.set(0.78, 0.78, 1);
    const wingL = new THREE.Sprite(new THREE.SpriteMaterial({ ...spriteOpts, color, opacity: 0.38 }));
    wingL.scale.set(0.34, 0.16, 1);
    wingL.position.set(-0.14, 0.02, 0);
    const wingR = new THREE.Sprite(new THREE.SpriteMaterial({ ...spriteOpts, color, opacity: 0.38 }));
    wingR.scale.set(0.34, 0.16, 1);
    wingR.position.set(0.14, 0.02, 0);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ ...spriteOpts, color, opacity: 0.95 }));
    core.scale.set(0.2, 0.2, 1);
    root.add(halo, wingL, wingR, core);
    root.visible = false;
    scene.add(root);
    return { root, halo, wingL, wingR, core };
}

function nearestRat(cat, rats) {
    let best = null;
    let bestDist = Infinity;
    if (!rats) return null;
    for (const rat of rats) {
        if (!rat || rat.isConsumed || !rat.ratContainer) continue;
        const pos = rat.ratContainer.position;
        const dist = Math.hypot(pos.x - cat.x, pos.z - cat.z);
        if (dist < bestDist) {
            bestDist = dist;
            best = rat;
        }
    }
    return best ? { rat: best, dist: bestDist } : null;
}

function pick(pool) {
    return pool[Math.floor(Math.random() * pool.length)];
}

export function createFireflies({ scene, puddles = [], trees = [] }) {
    const flies = [];
    const lamps = [];

    function clearLamps() {
        for (const lamp of lamps) {
            scene.remove(lamp.orb);
            lamp.orb.material.dispose();
        }
        lamps.length = 0;
    }

    function seedGarden(nextPuddles) {
        flies.length = 0;
        clearLamps();
        for (const puddle of nextPuddles) {
            addCluster(flies, puddle.x, puddle.z, 2 + Math.floor(Math.random() * 2), puddle.radius + 0.8, 0.35);
        }
        for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2 + 0.3;
            const radius = 12 + (i % 3) * 7;
            addCluster(
                flies,
                YARD_CENTER_X + Math.cos(angle) * radius,
                YARD_CENTER_Z + Math.sin(angle) * radius,
                3,
                2.4,
                0.55
            );
        }
        const puddleStep = Math.max(1, Math.ceil(nextPuddles.length / 6));
        for (let i = 0; i < nextPuddles.length; i += puddleStep) addLamp(nextPuddles[i].x, nextPuddles[i].z);
        for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * Math.PI * 2;
            addLamp(
                YARD_CENTER_X + Math.cos(angle) * 14,
                YARD_CENTER_Z + Math.sin(angle) * 14,
                0xffc56a
            );
        }
    }

    const positions = new Float32Array(MAX_FLIES * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = createSoftPointsMaterial({
        color: new THREE.Color(0xd8ff8a),
        size: 0.22,
        opacity: 0,
        blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);

    function addLamp(x, z, color = 0xc6f56a) {
        if (lamps.length >= MAX_LAMPS) return;
        const ground = sampleTerrainHeight(x, z);
        const orb = new THREE.Sprite(new THREE.SpriteMaterial({
            map: getSoftParticleTexture(),
            color,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0
        }));
        orb.scale.set(0.85, 0.85, 1);
        orb.position.set(x, ground + 0.9, z);
        orb.visible = false;
        scene.add(orb);
        lamps.push({ orb, x, z, ground, phase: Math.random() * Math.PI * 2 });
    }

    seedGarden(puddles);

    const guide = makeBug(scene, 0x3cb4ff, 0x9ad8ff);
    const alarm = makeBug(scene, 0xff3a3a, 0xff9a78);
    // Narrow at the firefly (y = 0), wide on the rat (y = 1). A stage spotlight, not a hard tube.
    const BEAM_RADIUS_TIP = 0.02;
    const BEAM_RADIUS_END = 0.78;
    const beamGeo = new THREE.CylinderGeometry(BEAM_RADIUS_END, BEAM_RADIUS_TIP, 1, 28, 1, true);
    beamGeo.translate(0, 0.5, 0);
    const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.FrontSide,
            fog: false,
            uniforms: {
            uColor: { value: new THREE.Color(0xb9dcff) },
            uOpacity: { value: 0.9 },
            uTip: { value: BEAM_RADIUS_TIP },
            uEnd: { value: BEAM_RADIUS_END },
            uCamLocal: { value: new THREE.Vector3(0, 0.4, 2.4) }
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
            uniform float uOpacity;
            uniform float uTip;
            uniform float uEnd;
            uniform vec3 uCamLocal;
            varying vec3 vPos;

            void main() {
                vec3 ro = uCamLocal;
                vec3 rd = normalize(vPos - ro);
                float horiz = rd.x * rd.x + rd.z * rd.z;
                float t = horiz > 1e-4 ? clamp(-(ro.x * rd.x + ro.z * rd.z) / horiz, 0.0, length(vPos - ro)) : 0.0;
                vec3 p = ro + rd * t;
                float y = clamp(p.y, 0.0, 1.0);
                float rad = max(mix(uTip, uEnd, y), 0.0001);
                float norm = length(p.xz) / rad;
                float radial = exp(-norm * norm * 2.4);
                float along = smoothstep(0.0, 0.2, vPos.y) * (0.45 + 0.55 * vPos.y);
                vec3 axisOut = vec3(vPos.x, 0.0, vPos.z);
                float grazing = 1.0;
                if (dot(axisOut, axisOut) > 1e-6) {
                    grazing = pow(abs(dot(normalize(ro - vPos), normalize(axisOut))), 0.35);
                }
                float alpha = radial * along * grazing * uOpacity;
                if (alpha < 0.015) discard;
                vec3 col = mix(uColor, vec3(0.93, 0.97, 1.0), radial);
                gl_FragColor = vec4(col, alpha);
            }
        `
    }));
    beam.visible = false;
    beam.frustumCulled = false;
    beam.renderOrder = 2;
    beam.material.toneMapped = false;
    scene.add(beam);
    const pool = new THREE.Mesh(
        new THREE.CircleGeometry(1, 28),
        new THREE.MeshBasicMaterial({
            map: getSoftParticleTexture(),
            color: 0xd5ecff,
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            fog: false
        })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.material.toneMapped = false;
    pool.visible = false;
    pool.frustumCulled = false;
    pool.renderOrder = 2;
    scene.add(pool);
    const beamUp = new THREE.Vector3(0, 1, 0);
    const beamDir = new THREE.Vector3();
    const camLocal = new THREE.Vector3();
    const speakerAnchor = new THREE.Group();
    scene.add(speakerAnchor);
    const speech = new SpeechBubble(speakerAnchor, { y: 0.55, color: '#e7ffb0' });

    function roamSpot() {
        const angle = Math.random() * Math.PI * 2;
        const radius = 8 + Math.random() * 20;
        return {
            x: YARD_CENTER_X + Math.cos(angle) * radius,
            z: YARD_CENTER_Z + Math.sin(angle) * radius
        };
    }
    const guideRoam = roamSpot();
    const alarmRoam = roamSpot();
    guideRoam.tx = guideRoam.x;
    guideRoam.tz = guideRoam.z;
    guideRoam.timer = 0;
    alarmRoam.tx = alarmRoam.x;
    alarmRoam.tz = alarmRoam.z;
    alarmRoam.timer = 1.5;
    let guideHired = false;
    let seededTrees = false;
    let glow = 0;
    let talkCooldown = 8;
    let talkingIndex = -1;

    function seedTrees() {
        if (seededTrees || !trees.length) return;
        seededTrees = true;
        for (const tree of trees) {
            addCluster(flies, tree.x, tree.z, 2, 1.7, 0.9);
            addLamp(tree.x + 0.4, tree.z - 0.3, 0xd8ff9a);
        }
    }

    function hideBugs() {
        guide.root.visible = false;
        alarm.root.visible = false;
        hideBeam();
        guideHired = false;
    }

    function hideBeam() {
        beam.visible = false;
        pool.visible = false;
    }

    function showBeam(from, to, camera) {
        beamDir.set(to.x - from.x, to.y - from.y, to.z - from.z);
        const length = Math.max(0.2, beamDir.length());
        beamDir.multiplyScalar(1 / length);
        beam.position.set(from.x, from.y, from.z);
        beam.scale.set(1, length, 1);
        beam.quaternion.setFromUnitVectors(beamUp, beamDir);
        beam.visible = true;
        const flicker = 0.86 + Math.sin(performance.now() * 0.006) * 0.14;
        beam.material.uniforms.uOpacity.value = flicker * 0.28;
        if (camera) {
            beam.updateMatrixWorld(true);
            camLocal.copy(camera.position);
            beam.worldToLocal(camLocal);
            beam.material.uniforms.uCamLocal.value.copy(camLocal);
        }
        const ground = sampleTerrainHeight(to.x, to.z);
        pool.position.set(to.x, ground + 0.045, to.z);
        const poolSize = 0.72 + Math.sin(performance.now() * 0.004) * 0.03;
        pool.scale.set(poolSize, poolSize, 1);
        pool.material.opacity = 0.08 + flicker * 0.05;
        pool.visible = true;
    }

    function flap(bug, time, amount) {
        const flapScale = 0.55 + Math.abs(Math.sin(time * 7.5)) * 0.85;
        bug.wingL.scale.y = 0.08 + flapScale * 0.16;
        bug.wingR.scale.y = 0.08 + flapScale * 0.16;
        bug.halo.material.opacity = amount * (0.35 + Math.sin(time * 4.2) * 0.12);
        bug.core.material.opacity = amount * 0.95;
        bug.wingL.material.opacity = amount * 0.4;
        bug.wingR.material.opacity = amount * 0.4;
    }

    function fairyNearCat(roam, cat) {
        if (!cat) return false;
        const dx = roam.x - cat.x;
        const dz = roam.z - cat.z;
        return dx * dx + dz * dz < FAIRY_NEAR * FAIRY_NEAR;
    }

    function stepRoam(roam, delta) {
        roam.timer -= delta;
        const dx = roam.tx - roam.x;
        const dz = roam.tz - roam.z;
        if (roam.timer <= 0 || dx * dx + dz * dz < 0.45) {
            const next = roamSpot();
            roam.tx = next.x;
            roam.tz = next.z;
            roam.timer = 3.2 + Math.random() * 5;
        }
        const dist = Math.hypot(roam.tx - roam.x, roam.tz - roam.z) || 1;
        const step = Math.min(dist, 1.7 * delta);
        roam.x += ((roam.tx - roam.x) / dist) * step;
        roam.z += ((roam.tz - roam.z) / dist) * step;
    }

    function glideToward(roam, delta, targetX, targetZ) {
        const follow = 1 - Math.exp(-3.2 * delta);
        roam.x += (targetX - roam.x) * follow;
        roam.z += (targetZ - roam.z) * follow;
    }

    function placeFairy(bug, roam, time, amount, bob) {
        const ground = sampleTerrainHeight(roam.x, roam.z);
        const y = ground + bob + Math.sin(time * 2.4 + bob) * 0.16;
        bug.root.position.set(roam.x, y, roam.z);
        bug.root.visible = true;
        flap(bug, time, amount);
    }

    function updateGuide(delta, time, cat, rats, amount, camera) {
        const found = cat ? nearestRat(cat, rats) : null;
        if (fairyNearCat(guideRoam, cat) && found && found.dist < 22) guideHired = true;
        if (guideHired && (!found || found.dist > 24)) guideHired = false;

        if (guideHired && found) {
            const ratPos = found.rat.ratContainer.position;
            glideToward(guideRoam, delta, ratPos.x, ratPos.z);
            const ground = sampleTerrainHeight(guideRoam.x, guideRoam.z);
            const y = ground + 1.7 + Math.sin(time * 2.4) * 0.08;
            guide.root.position.set(guideRoam.x, y, guideRoam.z);
            guide.root.visible = true;
            flap(guide, time, amount);
            const above = Math.hypot(guideRoam.x - ratPos.x, guideRoam.z - ratPos.z) < 1.15;
            if (above) {
                const ground = sampleTerrainHeight(ratPos.x, ratPos.z);
                showBeam(guide.root.position, {
                    x: ratPos.x,
                    y: Math.max(ground + 0.08, ratPos.y + 0.16),
                    z: ratPos.z
                }, camera);
            }
            else hideBeam();
            return;
        }

        hideBeam();
        stepRoam(guideRoam, delta);
        placeFairy(guide, guideRoam, time, amount, 0.85);
    }

    function updateAlarm(delta, time, cat, dog, amount) {
        const dogPos = dog?.container?.visible === false || dog?.deployed === false || dog?.dropping
            ? null
            : dog?.container?.position;
        if (fairyNearCat(alarmRoam, cat) && dogPos) {
            const dx = dogPos.x - cat.x;
            const dz = dogPos.z - cat.z;
            const dist = Math.hypot(dx, dz) || 1;
            const lead = dist < 2.6 ? dist * 0.8 : Math.min(4.2, Math.max(1.6, dist * 0.38));
            glideToward(alarmRoam, delta, cat.x + (dx / dist) * lead, cat.z + (dz / dist) * lead);
            const pulse = 0.7 + Math.sin(time * 6.2) * 0.3;
            alarm.halo.scale.setScalar(0.95 + pulse * 0.12);
        } else {
            stepRoam(alarmRoam, delta);
            alarm.halo.scale.setScalar(0.78);
        }
        placeFairy(alarm, alarmRoam, time + 1.2, amount, 1.05);
    }

    function updateTalk(delta, cat, allowTalk, show) {
        if (talkingIndex >= 0) {
            const fly = flies[talkingIndex];
            if (!show || !fly || !speech.isShowing()) {
                speech.hide();
                talkingIndex = -1;
            } else {
                speakerAnchor.position.set(fly.drawX, fly.drawY + 0.15, fly.drawZ);
            }
        }
        if (!show || !allowTalk || !cat) return;
        talkCooldown = Math.max(0, talkCooldown - delta);
        for (let i = 0; i < flies.length; i++) {
            const fly = flies[i];
            if (fly.drawY < 0) {
                fly.near = false;
                continue;
            }
            const adx = fly.x - cat.x;
            const adz = fly.z - cat.z;
            if (adx * adx + adz * adz > 16) {
                fly.near = false;
                continue;
            }
            const dist = Math.hypot(fly.drawX - cat.x, fly.drawZ - cat.z);
            const close = dist < TALK_RANGE;
            if (close && !fly.near && fly.chatty && talkingIndex < 0 && talkCooldown <= 0) {
                if (Math.random() < TALK_CHANCE) {
                    talkingIndex = i;
                    talkCooldown = TALK_COOLDOWN;
                    speakerAnchor.position.set(fly.drawX, fly.drawY + 0.15, fly.drawZ);
                    speech.say(pick(FIREFLY_LINES), 2.6, { meow: false });
                } else {
                    talkCooldown = 4.5;
                }
            }
            fly.near = close;
        }
    }

    function update(delta, nightOrOptions = 0) {
        const options = typeof nightOrOptions === 'number' ? { night: nightOrOptions } : (nightOrOptions || {});
        const night = options.night ?? 0;
        const cat = options.cat || null;
        seedTrees();
        const target = Math.min(1, Math.max(0, night));
        glow += (target - glow) * (1 - Math.exp(-1.4 * delta));
        const show = glow > 0.03 && flies.length > 0;
        points.visible = show;
        material.opacity = glow * 0.9;
        const time = performance.now() * 0.001;

        if (!show && glow < 0.02) {
            for (const entry of lamps) entry.orb.visible = false;
            hideBugs();
            if (speech.isShowing()) speech.hide();
            talkingIndex = -1;
            return;
        }

        const attr = geometry.getAttribute('position');
        for (let i = 0; i < flies.length; i++) {
            const fly = flies[i];
            const angle = fly.phase + time * fly.speed;
            const x = fly.x + Math.cos(angle) * fly.orbit * 0.35;
            const z = fly.z + Math.sin(angle * 0.85) * fly.orbit * 0.35;
            const blink = 0.45 + Math.sin(time * 3.2 + fly.blink) * 0.55;
            const y = fly.ground + fly.yLift + Math.sin(time * 1.7 + fly.phase) * fly.bob;
            const visibleY = blink > 0.2 ? y : -4;
            fly.drawX = x;
            fly.drawY = visibleY;
            fly.drawZ = z;
            attr.setXYZ(i, x, visibleY, z);
        }
        attr.needsUpdate = true;
        geometry.setDrawRange(0, flies.length);

        for (const entry of lamps) {
            const flicker = 0.45 + Math.sin(time * 2.4 + entry.phase) * 0.16;
            const y = entry.ground + 0.95 + Math.sin(time * 1.6 + entry.phase) * 0.12;
            entry.orb.position.set(entry.x, y, entry.z);
            entry.orb.material.opacity = glow * (0.4 + flicker * 0.4);
            entry.orb.visible = glow > 0.05;
            const s = 0.75 + flicker * 0.4;
            entry.orb.scale.set(s, s, 1);
        }

        const bugAmount = Math.min(1, Math.max(0, (glow - 0.28) / 0.45));
        if (bugAmount < 0.04) {
            hideBugs();
        } else {
            updateGuide(delta, time, cat, options.rats, bugAmount, options.camera);
            updateAlarm(delta, time, cat, options.dog, bugAmount);
        }
        updateTalk(delta, cat, options.allowTalk, bugAmount > 0.2);
        if (bugAmount <= 0.2 && speech.isShowing()) {
            speech.hide();
            talkingIndex = -1;
        }
    }

    return {
        update,
        relayout(nextPuddles = []) {
            seedGarden(nextPuddles);
        }
    };
}
