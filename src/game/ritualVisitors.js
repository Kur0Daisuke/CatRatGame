import * as THREE from 'three';
import { Dog } from './dog.js';
import { dogIsPresent } from './huntDog.js';
import { committed } from './dogPursuit.js';
import { applyTerrainPose, clampPositionToArena, resolveSphereOverlapXZ } from '../core/collision.js';
import { resolveGardenContact } from './gardenContact.js';
import { distance } from '../systems/harvester.js';
import { dlg } from '../i18n/say.js';

const canMeet = d => !committed(d.state) && !['stunned','recover','caught','sheltering','denIn','sleep','denOut'].includes(d.state);
const MEET_RANGE = 2.3;
// The yard dog plus two summons.
const MAX_DOGS = 3;

export function createRitualVisitors(scene, player, dog, dogCatch, catVfx) {
    const extras = [
        new Dog(scene, 0, 0, dog, 0x524c65),
        new Dog(scene, 0, 0, dog, 0x7a5848)
    ];
    for (const shadow of extras) {
        shadow.onDust = dog.onDust;
        shadow.container.name = 'shadow-shiba';
    }
    let meeting = 0, pair = null;
    const metPairs = new Set();
    const pack = () => [...(dogIsPresent(dog) ? [dog] : []), ...extras.filter(d => d.container.visible)];

    function idOf(d) {
        if (d === dog) return 0;
        const index = extras.indexOf(d);
        return index < 0 ? 9 : index + 1;
    }
    function pairKey(a, b) {
        const i = idOf(a), j = idOf(b);
        return i < j ? i + '-' + j : j + '-' + i;
    }

    function finishMeeting() {
        meeting = 0;
        const greeted = pair ?? [];
        pair = null;
        for (const d of greeted) {
            for (const mesh of d.expressions ?? []) mesh.morphTargetInfluences.fill(0);
            d.speech.hide();
            d.catchImmunity = Math.max(0.8, d.catchImmunity);
        }
    }

    function reset() {
        if (meeting || pair) finishMeeting();
        metPairs.clear();
        for (const shadow of extras) {
            if (shadow.chasing && !dog.chasing) shadow.stopBark();
            shadow.speech.hide();
            shadow.feedback.hide();
            shadow.container.visible = false;
        }
    }

    /** Sends every summoned dog back where it came from. The one from the yard stays. */
    function banish() {
        const summoned = extras.filter(d => d.container.visible);
        for (const shadow of summoned) {
            catVfx.spawnYardSmoke(shadow.container.position, true);
            shadow.cue('whine');
            shadow.hideOffstage();
        }
        return summoned.length;
    }

    function spawn(spot) {
        if (pack().length >= MAX_DOGS) return false;
        const shadow = extras.find(d => !d.container.visible && d.model);
        if (!shadow) return false;
        shadow.resetFar(spot.x, spot.z);
        shadow.container.position.set(spot.x, 0, spot.z);
        applyTerrainPose(shadow.container, shadow.headingYaw);
        shadow.catchImmunity = 2;
        shadow.cue('alarm');
        return true;
    }

    function pointAtEachOther(dt) {
        if (!pair) return;
        // Leave room for the extended forelegs even after a dash crosses
        // the visitor or a catch finishes with both dogs on the same spot.
        const [a, b] = pair;
        const ap = a.container.position, bp = b.container.position;
        const gap = distance(ap, bp);
        if (gap < 2.05) {
            const yaw = gap > 0.01 ? Math.atan2(bp.x-ap.x, bp.z-ap.z) : a.headingYaw;
            const step = Math.min(2.05-gap, dt*5);
            bp.x += Math.sin(yaw)*step;
            bp.z += Math.cos(yaw)*step;
            clampPositionToArena(bp);
        }
        const t = meeting;
        const lift = THREE.MathUtils.smoothstep(t,0.5,0.83)*(1-THREE.MathUtils.smoothstep(t,2.5,2.95));
        for (const d of pair) {
            const other = d === a ? b : a;
            const p = other.container.position;
            d.face(p.x, p.z, dt);
            applyTerrainPose(d.container, d.headingYaw, 0, dt);

            for (const mesh of d.expressions ?? []) {
                mesh.morphTargetInfluences[0] = Math.sin(t*6)*0.75*(1-lift);
                mesh.morphTargetInfluences[1] = 0;
                mesh.morphTargetInfluences[2] = lift;
            }
        }
        if (t < 0.55 && t+dt >= 0.55) a.speech.say(dlg('dlg.visit.you'), 1.8);
        if (t < 1 && t+dt >= 1) b.speech.say(dlg('dlg.visit.me'), 1.8);
        // The camera is with the dogs even when the player is across the yard.
        for (const d of pair) if (d.speech.sprite) d.speech.sprite.visible = true;
        meeting += dt;
        if (meeting >= 3) meeting = 0;
    }

    function closestPair() {
        const all = pack();
        let best = null, bestD = MEET_RANGE;
        for (let i = 0; i < all.length; i++) {
            for (let j = i+1; j < all.length; j++) {
                const a = all[i], b = all[j];
                if (metPairs.has(pairKey(a, b)) || !canMeet(a) || !canMeet(b)) continue;
                const gap = distance(a.container.position, b.container.position);
                if (gap < bestD) { bestD = gap; best = [a, b]; }
            }
        }
        return best;
    }

    function update(dt, rats, props, catches, score, canFilm) {
        const summoned = extras.filter(d => d.container.visible);
        if (!summoned.length) return;
        const busy = dogCatch.isActive();
        if (!pair && canFilm && !busy) {
            const found = closestPair();
            if (found) {
                pair = found;
                metPairs.add(pairKey(found[0], found[1]));
                meeting = 0.001;
                for (const d of found) {
                    d.stopBark();
                    d.clearHunt();
                    d.state = 'wander';
                    d.idleLeft = 0.4;
                    d.resetPose();
                    d.feedback.hide();
                    d.speech.hide();
                    d.pickWander();
                }
            }
        }
        if (meeting) return;

        for (const shadow of summoned) {
            shadow.setProgress('zen', catches, score);
            shadow.update(dt, player, rats);
        }
        if (!busy) {
            const all = pack();
            for (let i = 0; i < all.length; i++) {
                for (let j = i+1; j < all.length; j++) {
                    const ap = all[i].container.position, bp = all[j].container.position;
                    resolveSphereOverlapXZ(ap, 0.52, bp, 0.52, ap, bp);
                }
            }
        }
        for (const shadow of summoned) {
            resolveGardenContact(shadow.container.position, shadow.collisionRadius, props);
            applyTerrainPose(shadow.container, shadow.headingYaw, 0, dt);
        }
    }

    function threat() {
        const p = player.container.position;
        let best = null, bestD = Infinity;
        for (const shadow of extras) {
            if (!shadow.container.visible || !shadow.chasing) continue;
            const gap = Math.hypot(p.x-shadow.container.position.x, p.z-shadow.container.position.z);
            if (gap < bestD) { best = shadow; bestD = gap; }
        }
        return best;
    }

    return { spawn, banish, reset, update, pointAtEachOther, finishMeeting,
        get active() { return extras.some(d => d.container.visible); },
        get meeting() { return meeting > 0; },
        get meetingDogs() { return pair; },
        get extras() { return extras.filter(d => d.container.visible); },
        get threat() { return threat(); },
        get dog() { return pair ? pair.find(d => d !== dog) || pair[1] : threat(); } };
}
