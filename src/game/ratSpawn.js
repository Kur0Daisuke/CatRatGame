import * as THREE from 'three';
import { Rat } from './rat.js';
import { randomPointInDisk, PLAY_RADIUS } from '../core/worldBounds.js';
import { applyTerrainPose, clampPositionToArena } from '../core/collision.js';
import { rollRatRoster } from './ratRoster.js';

export { RAT_TOTAL, rollRatRoster } from './ratRoster.js';

const POUNCER_ORBIT_MIN = 1.85;
const POUNCER_ORBIT_MAX = 2.75;

/** A point on the play disk, kept off the fence. */
function playPoint(margin = 8) {
    return randomPointInDisk(Math.max(8, PLAY_RADIUS - margin));
}

function placeRatOnTerrain(rat, x, z, yaw = Math.random() * Math.PI * 2) {
    rat.ratContainer.position.set(x, 0, z);
    clampPositionToArena(rat.ratContainer.position, PLAY_RADIUS, 6);
    rat.headingYaw = yaw;
    applyTerrainPose(rat.ratContainer, rat.headingYaw, 0);
}

/**
 * Small groups of dumb rats scattered across the yard. Pouncers orbit one of them.
 * Scouts start anywhere on the play disk. Kind counts are rolled per hunt unless a roster is passed in.
 */
export function spawnRats(scene, terrain = null, roster = null) {
    const kinds = roster ? [...roster] : rollRatRoster();
    const dumbCount = kinds.filter((k) => k === 'dumb').length;
    const scoutCount = kinds.filter((k) => k === 'scout').length;
    const pouncerCount = kinds.filter((k) => k === 'pouncer').length;

    const rats = [];
    let index = 0;
    const groupSize = 4;
    const groupCount = Math.max(1, Math.ceil(dumbCount / groupSize));
    const groupCenters = [];
    for (let g = 0; g < groupCount; g++) groupCenters.push(playPoint(12));

    const dumbRats = [];
    for (let i = 0; i < dumbCount; i++) {
        const rat = new Rat(scene, 'dumb', index++);
        const center = groupCenters[Math.floor(i / groupSize) % groupCount];
        const ang = Math.random() * Math.PI * 2;
        const r = 0.45 + Math.random() * 1.15;
        placeRatOnTerrain(rat, center.x + Math.cos(ang) * r, center.z + Math.sin(ang) * r);
        dumbRats.push(rat);
        rats.push(rat);
    }

    for (let p = 0; p < pouncerCount; p++) {
        const rat = new Rat(scene, 'pouncer', index++);
        const orbitAngle = (p / Math.max(1, pouncerCount)) * Math.PI * 2 + p * 0.9 + Math.random() * 0.4;
        const dumb = dumbRats.length ? dumbRats[p % dumbRats.length] : null;
        if (dumb) {
            const dumbPos = dumb.ratContainer.position;
            const orbitDist = POUNCER_ORBIT_MIN + Math.random() * (POUNCER_ORBIT_MAX - POUNCER_ORBIT_MIN);
            const px = dumbPos.x + Math.cos(orbitAngle) * orbitDist;
            const pz = dumbPos.z + Math.sin(orbitAngle) * orbitDist;
            placeRatOnTerrain(rat, px, pz, orbitAngle + Math.PI);
            rat.guardDumbRat = dumb;
            rat.guardClusterCenter = new THREE.Vector3(dumbPos.x, dumbPos.y, dumbPos.z);
        } else {
            const pt = playPoint(10);
            placeRatOnTerrain(rat, pt.x, pt.z, orbitAngle);
        }
        rats.push(rat);
    }

    for (let s = 0; s < scoutCount; s++) {
        const rat = new Rat(scene, 'scout', index++);
        const pt = playPoint(8);
        placeRatOnTerrain(rat, pt.x, pt.z);
        rats.push(rat);
    }

    rats.forEach((rat) => {
        rat.getAllRats = () => rats;
    });

    return rats;
}

/** Drop one rat back into the yard, away from the cat, so a Zen hunt never runs dry. */
export function spawnReplacementRat(scene, rats, kind, avoid = null) {
    const rat = new Rat(scene, kind, rats.length + 1 + Math.floor(Math.random() * 1000));
    let x = 0;
    let z = 0;
    for (let i = 0; i < 8; i++) {
        const pt = playPoint(8);
        x = pt.x;
        z = pt.z;
        if (!avoid || Math.hypot(x - avoid.x, z - avoid.z) > 10) break;
    }
    placeRatOnTerrain(rat, x, z);
    if (rat.kind === 'pouncer') {
        const dumb = rats.find((other) => other.kind === 'dumb');
        if (dumb) {
            rat.guardDumbRat = dumb;
            const pos = dumb.ratContainer.position;
            rat.guardClusterCenter = new THREE.Vector3(pos.x, pos.y, pos.z);
        }
    }
    rat.getAllRats = () => rats;
    rats.push(rat);
    return rat;
}

export function syncPouncerGuardAnchor(pouncer) {
    if (!pouncer.guardDumbRat?.ratContainer) return;
    const pos = pouncer.guardDumbRat.ratContainer.position;
    if (!pouncer.guardClusterCenter) {
        pouncer.guardClusterCenter = new THREE.Vector3();
    }
    pouncer.guardClusterCenter.set(pos.x, pos.y, pos.z);
}
