import * as THREE from 'three';
import { moveRatOnGround } from './ratMovement.js';
import { interruptRatConversation } from './ratConversation.js';
import { clearanceFromArenaEdge } from '../core/collision.js';

/** How many pouncers may chase and stun the cat at once. */
export const POUNCER_LOCK_CAP = 3;

const ESCORT_LINES = ['Stay with me.', 'Safe ground — this way.', 'I have the slow one.', 'Keep walking.'];

/**
 * Keep up to `cap` hunters. Rats already hunting keep their slot.
 * Empty slots go to whoever is closest to the cat.
 * @param {{ id: unknown, hunter: boolean, dist: number }[]} entries
 */
export function choosePouncerHunters(entries, cap = POUNCER_LOCK_CAP) {
    const kept = [];
    for (const entry of entries) {
        if (entry.hunter && kept.length < cap) kept.push(entry.id);
    }
    const rest = entries
        .filter((entry) => !kept.includes(entry.id))
        .sort((a, b) => a.dist - b.dist);
    for (const entry of rest) {
        if (kept.length >= cap) break;
        kept.push(entry.id);
    }
    return kept;
}

function activePouncer(rat) {
    return rat?.kind === 'pouncer'
        && rat.ratContainer
        && !rat.isConsumed
        && !rat.isPinned
        && !rat.isAbducted;
}

export function assignPouncerDuties(rats, catPos) {
    const pouncers = rats.filter(activePouncer);
    const entries = pouncers.map((rat) => ({
        id: rat,
        hunter: rat.pouncerHunter === true,
        dist: rat.ratContainer.position.distanceToSquared(catPos)
    }));
    const hunters = new Set(choosePouncerHunters(entries, POUNCER_LOCK_CAP));
    for (const rat of pouncers) {
        const hunt = hunters.has(rat);
        if (hunt && !rat.pouncerHunter) rat.pouncerEscortChat = 1.2;
        rat.pouncerHunter = hunt;
        if (!hunt && rat.isEngaging && (rat.pouncerCatchWindow ?? 0) <= 0) {
            cancelPouncerEngage(rat);
        }
    }
}

function nearestDumb(rat, rats) {
    const from = rat.ratContainer.position;
    let best = null;
    let bestD = Infinity;
    for (const other of rats) {
        if (other.kind !== 'dumb' || !other.ratContainer) continue;
        if (other.isConsumed || other.isPinned || other.isAbducted) continue;
        const dist = from.distanceToSquared(other.ratContainer.position);
        if (dist < bestD) {
            bestD = dist;
            best = other;
        }
    }
    return best;
}

/** Spare pouncers walk a nearby dumb rat away from the cat, staying in the yard. */
export function updatePouncerEscort(rat, delta, catPos) {
    const rats = rat.getAllRats?.() ?? [];
    let dumb = rat.guardDumbRat;
    if (!dumb?.ratContainer || dumb.isConsumed || dumb.isPinned || dumb.isAbducted) {
        dumb = nearestDumb(rat, rats);
        rat.guardDumbRat = dumb;
    }
    if (!dumb?.ratContainer) return;
    const dumbPos = dumb.ratContainer.position;
    const catDist = Math.hypot(dumbPos.x - catPos.x, dumbPos.z - catPos.z);
    if (rat.conversationId != null) {
        if (catDist < 7.5) interruptRatConversation(rat);
        else return;
    }

    if (!rat.guardClusterCenter) rat.guardClusterCenter = new THREE.Vector3();
    rat.guardClusterCenter.copy(dumbPos);
    const pos = rat.ratContainer.position;
    const awayX = dumbPos.x - catPos.x;
    const awayZ = dumbPos.z - catPos.z;
    const awayLen = Math.hypot(awayX, awayZ) || 1;
    const dx = awayX / awayLen;
    const dz = awayZ / awayLen;

    const room = clearanceFromArenaEdge(dumbPos.x, dumbPos.z) > 6;
    const dumbFree = !dumb.isBeingEscorted
        && !dumb.isEscaping
        && !dumb.isPinned
        && dumb.conversationId == null
        && !dumb.isEngaging;
    if (dumbFree && catDist < 12 && room) {
        moveRatOnGround(dumb, dx, dz, (dumb.kindConfig?.wanderSpeed ?? 0.9) * 1.2, delta);
    }

    const lead = dumbFree && catDist < 12 && room;
    const goalX = lead ? dumbPos.x + dx * 1.35 : dumbPos.x + Math.cos(rat.pouncerCircleSign) * 1.25;
    const goalZ = lead ? dumbPos.z + dz * 1.35 : dumbPos.z + Math.sin(rat.pouncerCircleSign) * 1.25;
    const toX = goalX - pos.x;
    const toZ = goalZ - pos.z;
    const toLen = Math.hypot(toX, toZ);
    if (toLen > 0.18) {
        moveRatOnGround(rat, toX / toLen, toZ / toLen, (rat.kindConfig?.wanderSpeed ?? 1.1) * 1.05, delta);
        rat.rotateTowards(dumbPos, rat.kindConfig.turnSpeed, delta);
    }

    rat.pouncerEscortChat = (rat.pouncerEscortChat ?? 2.4) - delta;
    if (rat.pouncerEscortChat <= 0) {
        rat.pouncerEscortChat = 4.2 + Math.random() * 1.6;
        rat.showChatBubble(ESCORT_LINES[Math.floor(Math.random() * ESCORT_LINES.length)]);
    }
}

const FEINT_LINES = ['Psyche!', 'Wrong way!', 'Over here!', 'Too slow!'];
const REENGAGE_LINES = ['Again!', 'Come get me!', 'Not done!'];
const JUKE_LINES = ['Dodge this!', 'Ha!'];

export function canPouncerEngage(senses, dist, cfg) {
    const range = cfg.engageRange ?? 4.5;
    if (dist > range || dist < 0.95) return false;
    if (senses.canSee) return true;
    return senses.proximity && dist <= (cfg.engageProximityDist ?? 2.85);
}

function locksInUse(rat) {
    const all = rat.getAllRats?.() ?? [];
    let count = 0;
    for (const other of all) {
        if (other === rat || other.kind !== 'pouncer' || !other.isEngaging) continue;
        count += 1;
    }
    return count;
}

export function beginPouncerEngage(rat, catPos) {
    const cfg = rat.kindConfig;
    if (rat.kind !== 'pouncer' || rat.isEngaging || rat.pouncerEngageCooldown > 0) return false;
    if (!rat.pouncerHunter) return false;
    if ((rat.pouncerCatchWindow ?? 0) > 0) return false;
    if (locksInUse(rat) >= POUNCER_LOCK_CAP) return false;

    interruptRatConversation(rat);

    rat.isEngaging = true;
    rat.isEscaping = false;
    rat.engageTimer = 0;
    rat.leapTimer = 0;
    rat.pouncerJumpPhase = 'circle';
    rat.state = 'ENGAGING';
    rat.pouncerCircleSign = Math.random() < 0.5 ? 1 : -1;
    rat.feintSign = rat.pouncerCircleSign;
    rat._feintConfusedApplied = false;
    rat.hasStunnedCat = false;
    rat.circleStalkTimer = 0;
    rat.bandHoldTimer = 0;
    rat.windupCommitted = false;
    rat.threatMeter = Math.max(0, rat.threatMeter - 0.35);
    if (rat.ratModel) {
        rat.ratModel.rotation.z = 0;
        rat.ratModel.scale.set(0.15, 0.15, 0.15);
    }
    void catPos;
    return true;
}

function applyConfuseFromFeint(playerEntity, cfg, scale = 1) {
    if (!playerEntity?.confuse) return;
    const dur = (cfg.confuseDuration ?? 1.15) * scale;
    const str = (cfg.confuseOnFeint ?? 0.85) * scale;
    playerEntity.confuse(dur, str);
}

function pouncerHitsCat(rat, playerEntity) {
    if (!rat?.collisionSphere || !playerEntity?.collisionSphere) return false;
    return rat.collisionSphere.intersectsSphere(playerEntity.collisionSphere);
}

function leapBand(cfg, dist) {
    const minD = cfg.leapMinDist ?? 2.15;
    const maxD = cfg.leapMaxDist ?? 3.65;
    return dist >= minD && dist <= maxD;
}

function orbitBand(cfg, dist) {
    const minD = (cfg.leapMinDist ?? 2.15) - 0.12;
    const maxD = (cfg.leapMaxDist ?? 3.65) + 0.15;
    return dist >= minD && dist <= maxD;
}

function repelPouncer(rat, playerEntity) {
    const cat = playerEntity?.container?.position;
    const pos = rat.ratContainer?.position;
    if (cat && pos) {
        let dx = pos.x - cat.x;
        let dz = pos.z - cat.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) {
            dx = 1;
            dz = 0;
        } else {
            dx /= len;
            dz /= len;
        }
        pos.x += dx * 1.85;
        pos.z += dz * 1.85;
        moveRatOnGround(rat, dx, dz, 0, 0);
    }
    cancelPouncerEngage(rat);
    rat.pouncerCatchWindow = Math.max(rat.pouncerCatchWindow ?? 0, 2.6);
    rat.pouncerEngageCooldown = Math.max(rat.pouncerEngageCooldown || 0, rat.pouncerCatchWindow);
    rat.showChatBubble('Bounced!');
}

function tryHitCatEffects(rat, playerEntity, cfg) {
    if (!pouncerHitsCat(rat, playerEntity)) return false;

    if (playerEntity.consumeShield?.()) {
        repelPouncer(rat, playerEntity);
        return 'blocked';
    }

    if (!rat.hasStunnedCat && playerEntity.stun) {
        playerEntity.stun(cfg.stunDuration, { staminaCost: 0.1 });
        rat.hasStunnedCat = true;
    }

    if (!rat._feintConfusedApplied) {
        rat._feintConfusedApplied = true;
        applyConfuseFromFeint(playerEntity, cfg, 1);
        rat.showChatBubble(FEINT_LINES[Math.floor(Math.random() * FEINT_LINES.length)]);
        if (rat.pouncerJumpPhase === 'leap' || rat.pouncerJumpPhase === 'windup') {
            rat.pouncerJumpPhase = 'feint';
            rat.engageTimer = 0;
            rat.feintSign = rat.pouncerCircleSign * (Math.random() < 0.5 ? 1 : -1);
        }
    }
    return true;
}

export function updatePouncerEngage(rat, delta, catPos, playerEntity, senses) {
    const cfg = rat.kindConfig;
    if (playerEntity?.invisible && rat.pouncerJumpPhase !== 'leap') {
        cancelPouncerEngage(rat);
        return;
    }

    const loseSightDist = (cfg.engageRange ?? 5) + 2.4;
    if (
        !senses.canSee &&
        rat.pouncerJumpPhase === 'circle' &&
        senses.distance > loseSightDist
    ) {
        cancelPouncerEngage(rat);
        return;
    }

    rat.engageTimer += delta;
    const ratPos = rat.ratContainer.position;
    const dist = ratPos.distanceTo(catPos);

    const toCatX = catPos.x - ratPos.x;
    const toCatZ = catPos.z - ratPos.z;
    const toLen = Math.hypot(toCatX, toCatZ) || 1;
    const toCatNormX = toCatX / toLen;
    const toCatNormZ = toCatZ / toLen;

    if (rat.pouncerJumpPhase === 'circle') {
        rat.circleStalkTimer = (rat.circleStalkTimer ?? 0) + delta;
        if (orbitBand(cfg, dist)) {
            rat.bandHoldTimer = (rat.bandHoldTimer ?? 0) + delta;
        } else {
            rat.bandHoldTimer = Math.max(0, (rat.bandHoldTimer ?? 0) - delta * 1.5);
        }

        const sign = rat.pouncerCircleSign;
        const tangentX = -toCatNormZ * sign;
        const tangentZ = toCatNormX * sign;
        const orbit = ((cfg.leapMinDist ?? 2.15) + (cfg.leapMaxDist ?? 3.65)) * 0.5;
        const minLeap = cfg.leapMinDist ?? 2.15;
        const maxLeap = cfg.leapMaxDist ?? 3.65;
        let pull = 0;
        if (dist > maxLeap + 0.2) pull = 0.38;
        else if (dist > orbit + 0.25) pull = 0.18;
        else if (dist < minLeap) pull = -0.55;
        else if (dist < orbit - 0.2) pull = -0.22;
        const moveX = tangentX + toCatNormX * pull;
        const moveZ = tangentZ + toCatNormZ * pull;
        const mLen = Math.hypot(moveX, moveZ) || 1;
        moveRatOnGround(rat, moveX / mLen, moveZ / mLen, cfg.stalkSpeed, delta);
        rat.rotateTowards(catPos, cfg.turnSpeed, delta);

        if (rat.ratModel) {
            rat.ratModel.position.y = 0.1;
        }

        const stalkReady = rat.circleStalkTimer >= (cfg.stalkDuration ?? 0.55);

        if (stalkReady && leapBand(cfg, dist) && (rat.bandHoldTimer ?? 0) >= 0.12) {
            if (tryHitCatEffects(rat, playerEntity, cfg) === 'blocked') return;
            if (rat.pouncerJumpPhase === 'feint') return;
            rat.pouncerJumpPhase = 'windup';
            rat.engageTimer = 0;
            rat.windupCommitted = leapBand(cfg, dist);
            rat.showChatBubble(rat.pouncerTopic);
        }
        return;
    }

    if (rat.pouncerJumpPhase === 'feint') {
        const sign = rat.feintSign ?? rat.pouncerCircleSign;
        const tangentX = -toCatNormZ * sign;
        const tangentZ = toCatNormX * sign;
        const awayX = -toCatNormX * 0.35;
        const awayZ = -toCatNormZ * 0.35;
        const moveX = tangentX * 0.85 + awayX;
        const moveZ = tangentZ * 0.85 + awayZ;
        const mLen = Math.hypot(moveX, moveZ) || 1;
        moveRatOnGround(rat, moveX / mLen, moveZ / mLen, cfg.burstSpeed * 0.72, delta);
        rat.rotateTowards(catPos, cfg.turnSpeed * 1.35, delta);

        if (rat.ratModel) {
            const hop = Math.sin(rat.engageTimer * 14) * 0.08;
            rat.ratModel.position.y = 0.1 + hop;
        }

        if (rat.engageTimer >= (cfg.feintDuration ?? 0.48)) {
            rat.pouncerJumpPhase = 'circle';
            rat.engageTimer = 0;
            rat.pouncerCircleSign *= -1;
            rat.circleStalkTimer = Math.max(0, (rat.circleStalkTimer ?? 0) - (cfg.stalkDuration ?? 0.55) * 0.35);
        }
        return;
    }

    if (rat.pouncerJumpPhase === 'windup') {
        if (!rat.windupCommitted && !leapBand(cfg, dist)) {
            rat.pouncerJumpPhase = 'circle';
            rat.engageTimer = 0;
            return;
        }
        rat.windupCommitted = true;
        rat.rotateTowards(catPos, cfg.turnSpeed * 1.15, delta);
        if (rat.ratModel) {
            const t = rat.engageTimer / Math.max(cfg.windupDuration, 0.01);
            const coil = Math.sin(Math.min(t, 1) * Math.PI) * 0.12;
            rat.ratModel.position.y = 0.1 - coil * 0.15;
        }

        if (rat.engageTimer >= cfg.windupDuration) {
            rat.pouncerJumpPhase = 'leap';
            rat.leapTimer = 0;
            rat._feintConfusedApplied = false;
        }
        if (tryHitCatEffects(rat, playerEntity, cfg) === 'blocked') return;
        return;
    }

    if (rat.pouncerJumpPhase === 'leap') {
        rat.leapTimer += delta;
        const t = rat.leapTimer / cfg.jumpDuration;
        moveRatOnGround(rat, toCatNormX, toCatNormZ, cfg.burstSpeed * (1 - t * 0.35), delta);
        rat.rotateTowards(catPos, cfg.turnSpeed * 1.25, delta);

        if (rat.ratModel) {
            const height = Math.sin(Math.min(t, 1) * Math.PI) * cfg.jumpHeight;
            rat.ratModel.position.y = 0.1 + Math.max(0, height);
        }

        if (tryHitCatEffects(rat, playerEntity, cfg) === 'blocked') return;

        if (t >= 1 || (t > 0.42 && pouncerHitsCat(rat, playerEntity))) {
            finishPouncerEngage(rat, catPos, senses, playerEntity);
        }
    }
}

export function cancelPouncerEngage(rat) {
    rat.isEngaging = false;
    rat.pouncerJumpPhase = 'none';
    rat.state = 'IDLE';
    rat.idleTimer = 0;
    if (rat.ratModel) {
        rat.ratModel.position.y = 0.1;
        rat.ratModel.rotation.z = 0;
    }
}

export function finishPouncerEngage(rat, catPos, senses, playerEntity) {
    const cfg = rat.kindConfig;
    if (rat.ratModel) {
        rat.ratModel.position.y = 0.1;
        rat.ratModel.rotation.z = 0;
    }

    if (!rat.hasStunnedCat) {
        rat.isEngaging = false;
        rat.pouncerJumpPhase = 'none';
        rat.state = 'IDLE';
        rat.idleTimer = 0;
        rat.pouncerCatchWindow = 3.6;
        rat.pouncerEngageCooldown = rat.pouncerCatchWindow;
        rat.threatMeter = Math.max(0, rat.threatMeter - 0.45);
        rat.showChatBubble('Missed!');
        if (rat.ratModel) {
            rat.ratModel.position.y = 0.1;
            rat.ratModel.rotation.z = 0;
        }
        void catPos;
        void senses;
        void playerEntity;
        return;
    }

    const dist = rat.ratContainer.position.distanceTo(catPos);
    const minLeap = cfg.leapMinDist ?? 2.15;
    const inBand = leapBand(cfg, dist);
    const stillInFight =
        senses?.canSee &&
        dist <= (cfg.engageRange ?? 5) + 0.6 &&
        Math.random() < (cfg.reengageChance ?? 0.65);

    if (stillInFight && (inBand || dist >= minLeap)) {
        rat.isEngaging = true;
        rat.pouncerJumpPhase = 'circle';
        rat.engageTimer = 0;
        rat.circleStalkTimer = inBand ? (cfg.stalkDuration ?? 0.55) * 0.45 : 0;
        rat.bandHoldTimer = inBand ? 0.2 : 0;
        rat.windupCommitted = false;
        rat.pouncerEngageCooldown = cfg.engageCooldown * 0.35;
        rat.threatMeter = 0;
        rat.state = 'ENGAGING';
        rat.showChatBubble(REENGAGE_LINES[Math.floor(Math.random() * REENGAGE_LINES.length)]);
        void playerEntity;
        return;
    }

    if (senses?.canSee && dist < minLeap) {
        rat.isEngaging = true;
        rat.pouncerJumpPhase = 'circle';
        rat.engageTimer = 0;
        rat.circleStalkTimer = 0;
        rat.bandHoldTimer = 0;
        rat.windupCommitted = false;
        rat.state = 'ENGAGING';
        rat.pouncerEngageCooldown = cfg.engageCooldown * 0.25;
        void playerEntity;
        return;
    }

    rat.isEngaging = false;
    rat.pouncerJumpPhase = 'none';
    rat.pouncerEngageCooldown = cfg.engageCooldown;

    const ratPos = rat.ratContainer.position;
    const toCatX = catPos.x - ratPos.x;
    const toCatZ = catPos.z - ratPos.z;
    const toLen = Math.hypot(toCatX, toCatZ) || 1;
    const tangentX = (-toCatZ / toLen) * rat.pouncerCircleSign;
    const tangentZ = (toCatX / toLen) * rat.pouncerCircleSign;
    rat.currentEscapeDir.set(tangentX, 0, tangentZ).normalize();

    rat.isEscaping = true;
    rat.state = 'ESCAPING';
    rat.escapeTimer = 0;
    rat.escapeDelay = cfg.fleeDelay;
    rat.escapeDuration = cfg.braveRetreatDuration ?? cfg.fleeDuration;
    rat.ratSpeed = cfg.fleeSpeed * 0.92;
    rat.markAlerted(1.5);
    rat.threatMeter = Math.max(0, rat.threatMeter - 0.5);
}

export function getAllPouncerTauntPhrases() {
    return [...FEINT_LINES, ...REENGAGE_LINES, ...JUKE_LINES, 'Fake-out!'];
}
