import * as THREE from 'three';
import { isCatConcealed } from './ratDetection.js';
import { moveRatOnGround } from './ratMovement.js';
import { interruptRatConversation } from './ratConversation.js';
import { clearanceFromArenaEdge } from '../core/collision.js';
import { dlg, pickDlg } from '../i18n/say.js';

const ESCORT_COUNT = 4;

// Guards join a nearby fight independently. Perception still decides whether
// to attack, and a distant guard can continue leading a dumb rat to safety.
export function assignPouncerDuties(rats, catPos, delta = 0, rng = Math.random) {
    const attackers = [];
    for (const rat of rats) {
        if (rat.kind !== 'pouncer') continue;
        if (!rat.isEngaging || rat.isConsumed || rat.isPinned || rat.isAbducted) rat.flankPlan = null;
        if (!rat.ratContainer || rat.isConsumed || rat.isPinned || rat.isAbducted) continue;
        if (!catPos) {
            rat.pouncerHunter = false;
            rat.flankPlan = null;
            continue;
        }
        if (rat.isEngaging) attackers.push(rat);
        const pos = rat.ratContainer.position;
        const range = Math.max(rat.kindConfig.visionRange, rat.kindConfig.engageRange + 0.3);
        const hunt = rat.isEngaging || Math.hypot(pos.x - catPos.x, pos.z - catPos.z) <= range;
        if (hunt && !rat.pouncerHunter) rat.pouncerEscortChat = 1.2;
        rat.pouncerHunter = hunt;
    }
    if (attackers.length < 2) {
        if (attackers.length) attackers[0].flankPlan = null;
        return;
    }
    // Roll once for the group. Keep lanes stable while the cat moves.
    let plan = attackers.find((rat) => rat.flankPlan)?.flankPlan;
    if (!plan) {
        attackers.sort((a, b) => a.ratContainer.position.distanceToSquared(catPos)
            - b.ratContainer.position.distanceToSquared(catPos));
        plan = { enabled: rng() < attackers[0].kindConfig.flankChance, strikeDelay: 0 };
    }
    // Use shared simulation time even when Zen replacements have different ages.
    plan.strikeDelay = Math.max(0, plan.strikeDelay - delta);
    for (const rat of attackers) {
        if (rat.flankPlan === plan && rat.flankSlot < attackers.length) continue;
        let slot = 0;
        while (attackers.some((other) => other.flankPlan === plan && other.flankSlot === slot)) slot++;
        rat.flankPlan = plan;
        rat.flankSlot = slot;
        rat.flankTime = 0;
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
    const awayX = catPos ? dumbPos.x - catPos.x : 0;
    const awayZ = catPos ? dumbPos.z - catPos.z : 0;
    const catDist = catPos ? Math.hypot(awayX, awayZ) : Infinity;
    if (rat.conversationId != null) {
        if (catDist < 7.5) interruptRatConversation(rat);
        else return;
    }

    if (!rat.guardClusterCenter) rat.guardClusterCenter = new THREE.Vector3();
    rat.guardClusterCenter.copy(dumbPos);
    const pos = rat.ratContainer.position;
    const awayLen = Math.hypot(awayX, awayZ) || 1;
    const dx = awayX / awayLen;
    const dz = awayZ / awayLen;

    const room = clearanceFromArenaEdge(dumbPos.x, dumbPos.z) > 6;
    const dumbFree = dumb.state !== 'PLAYING_DUMB' && !dumb.isBeingEscorted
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
        rat.showChatBubble(pickDlg('dlg.pounce.escort', ESCORT_COUNT));
    }
}

const FEINT_COUNT = 4;
const REENGAGE_COUNT = 3;
const JUKE_COUNT = 2;

export function canPouncerEngage(senses, dist, cfg) {
    const range = cfg.engageRange ?? 4.5;
    if (senses.bushHidden || dist > range || dist < 0.95) return false;
    if (senses.canSee) return true;
    return senses.proximity && dist <= (cfg.engageProximityDist ?? 2.85);
}

export function beginPouncerEngage(rat, catPos) {
    if (rat.kind !== 'pouncer' || rat.isEngaging || rat.pouncerEngageCooldown > 0) return false;
    if (!rat.pouncerHunter) return false;
    if ((rat.pouncerCatchWindow ?? 0) > 0) return false;
    if (rat.isEscaping) return false;

    interruptRatConversation(rat);

    rat.isEngaging = true;
    rat.flankPlan = null;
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
    rat.lastSeenCat = { x: catPos.x, z: catPos.z };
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
    rat.showChatBubble(dlg('dlg.pounce.bounced'));
}

function tryHitCatEffects(rat, playerEntity, cfg) {
    if (!pouncerHitsCat(rat, playerEntity)) return false;

    if (playerEntity.isStunned || playerEntity.isRecovering || playerEntity.stunImmunityLeft > 0) return false;
    if (playerEntity.consumeShield?.()) {
        repelPouncer(rat, playerEntity);
        return 'blocked';
    }

    if (!rat.hasStunnedCat && playerEntity.stun) {
        if (!playerEntity.stun(cfg.stunDuration, { staminaCost: 0.1 })) return false;
        rat.hasStunnedCat = true;
    }

    if (!rat._feintConfusedApplied) {
        rat._feintConfusedApplied = true;
        applyConfuseFromFeint(playerEntity, cfg, 1);
        rat.showChatBubble(pickDlg('dlg.pounce.feint', FEINT_COUNT));
        if (rat.pouncerJumpPhase === 'leap' || rat.pouncerJumpPhase === 'windup') {
            rat.pouncerJumpPhase = 'feint';
            rat.engageTimer = 0;
            rat.feintSign = rat.pouncerCircleSign * (Math.random() < 0.5 ? 1 : -1);
        }
    }
    return true;
}

const SEARCH_SECONDS = 3.6;

function loseCat(rat) {
    const pos = rat.ratContainer.position;
    const point = rat.lastSeenCat ?? { x: pos.x, z: pos.z };
    cancelPouncerEngage(rat);
    rat.state = 'SEARCHING';
    rat.searchTime = 0;
    rat.searchYaw = Math.atan2(point.x - pos.x, point.z - pos.z);
    rat.lastSeenCat = point;
    rat.flankPlan = rat.rallyPoint = null;
    rat.windupCommitted = false;
    rat.threatMeter = 0;
    // Only one voice when several guards lose the same target together.
    const nearbySearch = rat.getAllRats?.().some(other =>
        other !== rat && other.state === 'SEARCHING' &&
        other.ratContainer.position.distanceToSquared(pos) < 25);
    if (nearbySearch) rat.hideChat();
    else rat.showChatBubble(dlg('dlg.pounce.lost'));
}

export function updatePouncerSearch(rat, delta, catPos, senses) {
    rat.searchTime += delta;
    if (!senses.bushHidden && senses.canSee && senses.distance <= rat.kindConfig.engageRange + 0.3
        && beginPouncerEngage(rat, catPos)) {
        rat.hideChat();
        return;
    }
    if (rat.searchTime >= SEARCH_SECONDS) {
        rat.hideChat();
        rat.lastSeenCat = null;
        rat.state = 'IDLE';
        rat.idleTimer = 0;
        return;
    }

    const pos = rat.ratContainer.position;
    const point = rat.lastSeenCat;
    const dx = point.x - pos.x, dz = point.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const cfg = rat.kindConfig;
    if (rat.searchTime < 1.5 && dist > 0.85) {
        rat.rotateTowards(point, cfg.turnSpeed, delta);
        moveRatOnGround(rat, dx / dist, dz / dist, cfg.wanderSpeed * 1.6, delta);
    } else {
        const yaw = rat.searchYaw + rat.pouncerCircleSign * 1.3 * Math.sin(rat.searchTime * 4);
        rat.rotateTowards({ x: pos.x + Math.sin(yaw), z: pos.z + Math.cos(yaw) }, cfg.turnSpeed, delta);
    }
}

export function updatePouncerEngage(rat, delta, catPos, playerEntity, senses) {
    const cfg = rat.kindConfig;
    if (senses.bushHidden || isCatConcealed(playerEntity)) {
        loseCat(rat);
        return;
    }
    if (senses.canSee) {
        rat.lastSeenCat ??= {};
        rat.lastSeenCat.x = catPos.x;
        rat.lastSeenCat.z = catPos.z;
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

        const plan = rat.flankPlan?.enabled ? rat.flankPlan : null;
        const slot = plan ? rat.flankSlot : 0;
        if (plan) rat.flankTime += delta;
        const sign = slot ? (slot % 2 ? 1 : -1) : rat.pouncerCircleSign;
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
        // The lead closes directly. Wings sweep in opposite directions before
        // attacking. Later arrivals circle wider until a strike opens up.
        let sweep = 1;
        let speed = cfg.stalkSpeed;
        if (plan) {
            if (!slot) {
                sweep = 0.18;
                pull = THREE.MathUtils.clamp(dist - orbit, -1, 1);
            } else {
                const waiting = slot > 2 && rat.flankTime < 1.5;
                pull = THREE.MathUtils.clamp((dist - orbit - (waiting ? 1.25 : 0)) * 0.9, -1.5, 1.5);
                speed *= 1.65;
            }
        }
        const moveX = tangentX * sweep + toCatNormX * pull;
        const moveZ = tangentZ * sweep + toCatNormZ * pull;
        const mLen = Math.hypot(moveX, moveZ) || 1;
        moveRatOnGround(rat, moveX / mLen, moveZ / mLen, speed, delta);
        rat.rotateTowards(catPos, cfg.turnSpeed, delta);

        if (rat.ratModel) {
            rat.ratModel.position.y = 0.1;
        }

        const stalkReady = rat.circleStalkTimer >= (cfg.stalkDuration ?? 0.55);

        if (plan && (plan.strikeDelay > 1e-9 || rat.flankTime < Math.min(slot, 3) * 0.55)) return;
        if (stalkReady && leapBand(cfg, dist) && (rat.bandHoldTimer ?? 0) >= 0.12) {
            if (tryHitCatEffects(rat, playerEntity, cfg) === 'blocked') return;
            if (rat.pouncerJumpPhase === 'feint') return;
            if (plan) plan.strikeDelay = 0.5;
            rat.pouncerJumpPhase = 'windup';
            rat.engageTimer = 0;
            rat.windupCommitted = leapBand(cfg, dist);
            rat.showChatBubble(dlg(rat.pouncerTopic));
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
            rat.hasStunnedCat = false;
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
        if(playerEntity?.onPouncerDodge&&!pouncerHitsCat(rat,playerEntity))playerEntity.onPouncerDodge();
        // A dodged jump gives a short moving target, never a stationary stun.
        const pos = rat.ratContainer.position;
        const dx = pos.x - catPos.x, dz = pos.z - catPos.z;
        const sign = rat.pouncerCircleSign;
        const dir = rat.fleeBaseDir.set(dx * 0.45 - dz * sign, 0, dz * 0.45 + dx * sign);
        if (dir.lengthSq() < 0.0001) dir.set(sign, 0, 0);
        dir.normalize();
        rat.currentEscapeDir.copy(dir);
        rat.isEngaging = false;
        rat.pouncerJumpPhase = 'none';
        rat.isEscaping = true;
        rat.state = 'ESCAPING';
        rat.escapeDelay = rat.escapeTimer = 0;
        rat.escapeDuration = cfg.missDodgeDuration;
        rat.fleeJuke = rat.fleeBolt = false;
        rat.pouncerEngageCooldown = cfg.missDodgeDuration;
        rat.threatMeter = Math.max(0, rat.threatMeter - 0.45);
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
        rat.showChatBubble(pickDlg('dlg.pounce.again', REENGAGE_COUNT));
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
    rat.fleeBaseDir.copy(rat.currentEscapeDir);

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
    return [
        ...Array.from({ length: FEINT_COUNT }, (_, i) => dlg(`dlg.pounce.feint.${i}`)),
        ...Array.from({ length: REENGAGE_COUNT }, (_, i) => dlg(`dlg.pounce.again.${i}`)),
        ...Array.from({ length: JUKE_COUNT }, (_, i) => dlg(`dlg.pounce.juke.${i}`)),
        dlg('dlg.pounce.fake')
    ];
}
