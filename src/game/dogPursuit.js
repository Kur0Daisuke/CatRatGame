import { isPointInVisionConeFromYaw } from './ratVision.js';
import { clampPositionToArena } from '../core/collision.js';
import { scoutShareCatIntel } from './ratIntel.js';
import { interruptRatConversation } from './ratConversation.js';
import { dlg } from '../i18n/say.js';

export const DOG = {
    speed: 4.4, vision: 11, windup: 0.55, dashSpeed: 6.5, dashTime: 0.8,
    dashCooldown: 7, slide: 0.9, inspect: 2, barkCooldown: 20, scentLife: 6,
    hearing: { sneak: 1.5, walk: 5, sprint: 12, pounce: 9, miss: 14, land: 10 }
};

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const inTree = (cat) => cat.isTreeClimbing || cat.isTreePerched;
export const pursuing = (state) => ['hunt', 'windup', 'dash', 'inspect', 'slide'].includes(state);
export const committed = (state) => ['windup', 'dash', 'inspect', 'slide'].includes(state);

export function aggression(mode, catches, marks, escapes) {
    const progress = mode === 'zen' ? marks / 1000 : catches / 5;
    // Escapes raise pressure, but the last five catches always trigger the finale.
    return progress >= 4 ? 4 : Math.min(3, Math.floor(progress) + Math.floor(escapes / 2));
}

export function canGrab(dog, cat) {
    if (dog?.deployed === false || dog?.dropping) return false;
    if (!cat?.isDeployed || cat.invisible || cat.isAbducted || inTree(cat)) return false;
    if (cat.isLocked || cat.leapActive || cat.isStunned || cat.isRecovering || cat.stunImmunityLeft > 0) return false;
    if (dog.catchImmunity > 0) return false;
    if (cat.bushCoverActive) return dog.state === 'dash' && dog.bushDash;
    return dog.state === 'dash' || (dog.state === 'hunt' && dog.seeingCat);
}

export function territorialBark(origin, sighting, rats) {
    for (const rat of rats) {
        if (!rat.ratContainer || rat.isConsumed || rat.isPinned || rat.isAbducted ||
            rat.isEscaping || rat.isEngaging || rat.isWarning || rat.isInvestigating ||
            rat.isEscorting || rat.isBeingEscorted || rat.wizardHold > 0 ||
            distance(origin, rat.ratContainer.position) > 10) continue;
        interruptRatConversation(rat);
        if (rat.isSleeping || rat.sleepBush) rat.wakeFromSleep();
        rat.markAlerted(5);
        if (rat.kind === 'dumb') {
            rat.beginFlee(sighting, 'panic');
            rat.escapeDelay = 0;
        } else if (rat.kind === 'scout') {
            scoutShareCatIntel(rat, sighting, rats, 10, rat.worldTime, 9);
            rat.showChatBubble(dlg('dlg.rat.spotted'));
        } else if (rat.kind === 'pouncer' && !rat.pouncerCatchWindow) {
            rat.rallyPoint = { x: sighting.x, z: sighting.z, until: rat.worldTime + 4 };
        }
    }
}

// Only samples close enough for the nose are available to the search.
export class ScentTrail {
    points = [];
    nextSample = 0;
    clear() {
        this.points.length = 0;
        this.nextSample = 0;
    }
    record(cat, now) {
        if (!cat.isDeployed || cat.isAbducted || cat.invisible || cat.isDrinking || inTree(cat)) {
            this.clear();
            return;
        }
        while (this.points.length && this.points[0].expires <= now) this.points.shift();
        if (!cat.isMoving || cat.isLocked || cat.leapActive || now < this.nextSample) return;
        this.nextSample = now + 0.2;
        const { x, z } = cat.container.position;
        this.points.push({ x, z, radius: cat.isSneaking ? 0.4 : cat.isRunning ? 4 : 2,
            cover: cat.bushCoverActive, expires: now + DOG.scentLife });
    }
    find(pos) {
        for (let i = this.points.length - 1; i >= 0; i--) {
            const p = this.points[i];
            if (distance(p, pos) > p.radius) continue;
            this.points.splice(0, i + 1);
            return p;
        }
        return null;
    }
}

export function resetPursuit(dog) {
    dog.trail = new ScentTrail();
    dog.tier = dog.escapes = 0;
    dog.nextDash = dog.nextBark = dog.nextListen = dog.nextSniff = 0;
    dog.nextBreath = 0;
    dog.lastSeen = null;
    dog.bushDash = dog.inspectTarget = false;
    dog.velocity = { x: 0, z: 0 };
    dog.noise = null;
}

export function hear(dog, cat, action) {
    if (!cat.isDeployed || cat.invisible || cat.isAbducted || inTree(cat)) return;
    const pos = cat.container.position;
    if (distance(dog.container.position, pos) <= DOG.hearing[action] * (cat.quietPaws ?? 1)) {
        dog.noise = { x: pos.x, z: pos.z, expires: dog.worldTime + 0.65 };
    }
}

function investigate(dog, point, scent = false) {
    const starting = dog.state !== 'suspicious';
    dog.state = 'suspicious';
    dog.huntPoint.set(point.x, 0, point.z);
    dog.hasHuntPoint = true;
    dog.inspectTarget = !!point.cover;
    dog.greetRat = null;
    dog.listenUntil = dog.worldTime + (scent ? 0 : 0.35);
    dog.giveUpAt = dog.worldTime + 7;
    if (starting) {
        dog.cue(scent ? 'sniff' : 'listen');
        dog.nextSniff = dog.listenUntil + 1.3;
    }
}

function search(dog) {
    dog.state = 'search';
    dog.stopBark();
    dog.searchUntil = dog.worldTime + 6 + dog.tier;
    dog.searchOrigin = { x: dog.huntPoint.x, z: dog.huntPoint.z };
    dog.nextSweep = 0;
    dog.inspectTarget = false;
    dog.lastSeen = null;
}

function prepareDash(dog, point, bush) {
    const pos = dog.container.position;
    const len = distance(point, pos);
    dog.dashX = len > 0.01 ? (point.x - pos.x) / len : Math.sin(dog.headingYaw);
    dog.dashZ = len > 0.01 ? (point.z - pos.z) / len : Math.cos(dog.headingYaw);
    dog.bushDash = bush;
    dog.lastSeen = null;
    dog.inspectTarget = false;
    dog.state = bush ? 'inspect' : 'windup';
    dog.actionLeft = bush ? DOG.inspect : DOG.windup;
    dog.cue(bush ? 'sniff' : 'growl');
    dog.speech.hide();
}

function advanceDash(dog, delta) {
    const pos = dog.container.position;
    const step = Math.min(delta, dog.actionLeft);
    dog.actionLeft -= step;
    if (dog.state === 'inspect' || dog.state === 'windup') {
        dog.face(pos.x + dog.dashX, pos.z + dog.dashZ, delta);
        if (dog.state === 'inspect' && dog.actionLeft <= DOG.windup && dog.actionLeft + step > DOG.windup) dog.cue('growl');
        if (dog.actionLeft <= 1e-9) {
            dog.state = 'dash';
            dog.actionLeft = DOG.dashTime;
            dog.nextDash = dog.worldTime + DOG.dashCooldown - (dog.tier === 4 ? 2 : 0);
            dog.cue('dust');
        }
        return false;
    }
    const speed = dog.state === 'dash' ? DOG.dashSpeed : 2 * (dog.actionLeft / DOG.slide) ** 2;
    pos.x += dog.dashX * speed * step;
    pos.z += dog.dashZ * speed * step;
    clampPositionToArena(pos);
    if (dog.actionLeft <= 1e-9) {
        if (dog.state === 'dash') {
            dog.state = 'slide';
            dog.stopBark();
            dog.actionLeft = DOG.slide;
            dog.cue('skid');
        } else search(dog);
    }
    return true;
}

function observe(dog, cat, delta, rats) {
    const pos = dog.container.position;
    const point = cat.container.position;
    const d = distance(pos, point);
    const now = dog.worldTime;
    const seen = !inTree(cat) && !cat.bushCoverActive && (d <= 2.8 ||
        isPointInVisionConeFromYaw(pos, dog.headingYaw, point, DOG.vision, 68));
    const last = dog.lastSeen;
    dog.seeingCat = seen;
    if (!seen) {
        if (last && cat.bushCoverActive && !inTree(cat) && distance(last, point) < 0.65) {
            // Remember the entry point, never follow the hidden player.
            dog.huntPoint.set(point.x, 0, point.z);
            dog.inspectTarget = true;
        }
        dog.lastSeen = null;
        return;
    }
    const velocity = dog.velocity;
    if (last && distance(last, point) <= 12 * delta) {
        const t = 1 - Math.exp(-8 * delta);
        velocity.x += ((point.x - last.x) / delta - velocity.x) * t;
        velocity.z += ((point.z - last.z) / delta - velocity.z) * t;
    } else velocity.x = velocity.z = 0;
    dog.lastSeen = { x: point.x, z: point.z };
    dog.inspectTarget = false;
    dog.huntPoint.set(point.x, 0, point.z);
    dog.hasHuntPoint = true;
    dog.giveUpAt = now + 6;
    if (dog.state !== 'hunt') dog.beginHunt();
    if (now >= dog.nextBark) {
        dog.nextBark = now + DOG.barkCooldown;
        territorialBark(pos, point, rats);
        dog.cue('alarm');
    }
    if (d >= 3 && d <= 6 && now >= dog.nextDash && !cat.isLocked &&
        !cat.isStunned && !cat.isRecovering && !cat.stunImmunityLeft && !dog.catchImmunity) {
        prepareDash(dog, point, false);
    }
}

// Returns null for normal patrol, a movement flag otherwise.
export function pursue(dog, cat, rats, delta) {
    const now = dog.worldTime;
    const pos = dog.container.position;
    dog.seeingCat = false;
    if (!cat?.isDeployed || cat.invisible || cat.isAbducted) {
        dog.trail.clear();
        if (dog.state !== 'wander' && dog.state !== 'greet') dog.loseTrail();
        return null;
    }
    dog.trail.record(cat, now);
    if (inTree(cat)) dog.inspectTarget = false;
    if (committed(dog.state)) {
        if (inTree(cat) && dog.state === 'inspect') {
            search(dog);
            return false;
        }
        return advanceDash(dog, delta);
    }
    observe(dog, cat, delta, rats);
    if (committed(dog.state)) return false;

    if (now >= dog.nextListen && cat.isMoving && !cat.isLocked && !cat.leapActive) {
        dog.nextListen = now + 0.4;
        hear(dog, cat, cat.isSneaking ? 'sneak' : cat.isRunning ? 'sprint' : 'walk');
    }
    const noise = dog.noise;
    dog.noise = null;
    if (!dog.seeingCat && !inTree(cat) && !dog.inspectTarget) {
        if (noise && noise.expires >= now) {
            if (dog.state === 'hunt' || dog.state === 'suspicious') {
                dog.huntPoint.set(noise.x, 0, noise.z);
                dog.giveUpAt = now + 7;
            } else investigate(dog, noise);
        } else if (dog.tier >= 2 && dog.state !== 'hunt') {
            const scent = dog.trail.find(pos);
            if (scent) investigate(dog, scent, true);
        }
    }
    if (dog.state === 'wander' || dog.state === 'greet') return null;
    if (dog.state === 'search') {
        if (now >= dog.searchUntil) {
            dog.loseTrail();
            return false;
        }
        if (now >= dog.nextSweep || distance(pos, dog.huntPoint) < 0.4) {
            const angle = now * 2.4;
            dog.huntPoint.set(dog.searchOrigin.x + Math.sin(angle) * 3, 0, dog.searchOrigin.z + Math.cos(angle) * 3);
            clampPositionToArena(dog.huntPoint);
            dog.nextSweep = now + 1.65;
        }
    }
    if (dog.state === 'search' || dog.state === 'suspicious') {
        if (now >= dog.nextSniff) {
            dog.cue('sniff');
            dog.nextSniff = now + 1.3;
        }
        if (dog.state === 'suspicious' && now < dog.listenUntil) {
            dog.face(dog.huntPoint.x, dog.huntPoint.z, delta);
            return false;
        }
    }
    const target = dog.huntPoint;
    const left = distance(pos, target);
    if (dog.inspectTarget && left < 2.7 && now >= dog.nextDash) {
        prepareDash(dog, target, true);
        return false;
    }
    if (!dog.seeingCat && dog.state !== 'search' && ((!dog.inspectTarget && left < 0.65) || now >= dog.giveUpAt)) {
        search(dog);
        return false;
    }
    if (dog.inspectTarget && left < 2.4) return false;
    const lead = dog.seeingCat && dog.tier >= 3 ? Math.min(0.6, Math.max(0, (left - 2) * 0.12)) : 0;
    const speed = dog.state === 'hunt' ? DOG.speed : dog.state === 'search' ? 2.1 : 3;
    return dog.moveToward(target.x + dog.velocity.x * lead, target.z + dog.velocity.z * lead, speed, delta) > 0.15;
}
