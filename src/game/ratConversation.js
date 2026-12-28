import * as THREE from 'three';
import { applyTerrainPose, clampPositionToArena } from '../core/collision.js';
import { moveRatOnGround } from './ratMovement.js';
import {
    isCouncilThreatenedByCat,
    scatterCouncilMembers
} from './ratCouncilResponse.js';
import { dlg, pickDlg } from '../i18n/say.js';
import { gossip, seals } from './royalSeals.js';
export const RAT_KIND_DEBUG_COLOR = {
    dumb: 0x44dd88,
    scout: 0x5599ff,
    pouncer: 0xff8833
};

const MEET_DISTANCE = 3.2;
const JOIN_DISTANCE = 4.8;
const CIRCLE_RADIUS = 1.05;
const MAX_GROUP = 4;
const MIN_DURATION = 2;
const MAX_DURATION = 5;
const LINE_INTERVAL_MIN = 2.2;
const LINE_INTERVAL_MAX = 3.8;

const CHAT = {
    dumb: { general: 6, pair_dumb: 3, pair_scout: 3, pair_pouncer: 3, group: 3 },
    scout: { general: 5, pair_dumb: 3, pair_scout: 3, pair_pouncer: 3, group: 3 },
    pouncer: { general: 4, pair_dumb: 3, pair_scout: 3, pair_pouncer: 3, group: 3 }
};

export function getAllConversationPhrases() {
    const set = new Set();
    for (const kind of Object.keys(CHAT)) {
        const block = CHAT[kind];
        for (const key of Object.keys(block)) {
            for (let i = 0; i < block[key]; i++) set.add(dlg(`dlg.chat.${kind}.${key}.${i}`));
        }
    }
    return [...set];
}

const _center = new THREE.Vector3();
const _slot = new THREE.Vector3();
const conversations = [];
let nextConversationId = 1;

const PANIC_ON_EAT = {
    dumb: 4,
    scout: 3,
    pouncer: 3
};

function canSocialize(rat) {
    if (!rat?.ratModel || rat.golden || rat.ritualRole || rat.isSleeping || rat.sleepBush || rat.worldTime < rat.nextChatAt) return false;
    if (rat.wizardHold > 0 || rat.isConsumed || rat.isPinned || rat.isAbducted) return false;
    if (rat.isEscorting || rat.isBeingEscorted) return false;
    if (rat.isEscaping || rat.isEngaging || rat.isWarning || rat.isInvestigating) return false;
    if (rat.threatMeter > 0.42 || rat.isAlerted) return false;
    if (rat.conversationId != null) return true;
    return rat.state === 'IDLE' || rat.state === 'WALKING' || rat.state === 'TURNING' || rat.state === 'CHATTING';
}

function pickLine(speaker, members) {
    const block = CHAT[speaker.kind] ?? CHAT.dumb;
    const others = members.filter((m) => m !== speaker);
    const kind = CHAT[speaker.kind] ? speaker.kind : 'dumb';
    if (members.length >= 3) return pickDlg(`dlg.chat.${kind}.group`, block.group);
    if (others.length === 0) return pickDlg(`dlg.chat.${kind}.general`, block.general);
    const other = others[0];
    const key =
        other.kind === 'dumb'
            ? 'pair_dumb'
            : other.kind === 'scout'
              ? 'pair_scout'
              : 'pair_pouncer';
    return pickDlg(`dlg.chat.${kind}.${key}`, block[key] ?? block.general);
}

function computeCenter(members) {
    _center.set(0, 0, 0);
    for (const m of members) {
        _center.add(m.ratContainer.position);
    }
    _center.multiplyScalar(1 / members.length);
    return _center.clone();
}

function gatherMembers(seedRats, allRats, limit) {
    const center = computeCenter(seedRats);
    const members = new Map();
    for (const r of seedRats) members.set(r, true);
    for (const r of allRats) {
        if (members.size >= limit) break;
        if (!canSocialize(r) || members.has(r)) continue;
        if (r.conversationId != null) continue;
        const d = r.ratContainer.position.distanceTo(center);
        if (d <= JOIN_DISTANCE) members.set(r, true);
    }
    return [...members.keys()];
}

function leaveConversation(rat) {
    rat.nextChatAt = rat.worldTime + 15 + Math.random() * 10;
    const angle = rat.conversationSlot * Math.PI / 2 + Math.random() * 0.6;
    rat.conversationId = null;
    rat.conversationSlot = 0;
    if (rat.state === 'CHATTING') {
        rat.state = 'TURNING';
        rat.turnTimer = 0;
        const pos = rat.ratContainer.position;
        rat.targetDestination.set(pos.x + 4 * Math.sin(angle), pos.y, pos.z + 4 * Math.cos(angle));
        clampPositionToArena(rat.targetDestination);
    }
}

function dissolveConversation(conv) {
    for (const r of conv.members) leaveConversation(r);
    const idx = conversations.indexOf(conv);
    if (idx >= 0) conversations.splice(idx, 1);
}

function startConversation(members) {
    if (members.length < 2) return;
    const id = nextConversationId++;
    const center = computeCenter(members);
    const conv = {
        id,
        members,
        center,
        elapsed: 0,
        duration: MIN_DURATION + Math.random() * (MAX_DURATION - MIN_DURATION),
        nextLineIn: 0.8 + Math.random() * 1.2,
        speakerIndex: 0,
        walkAngle: members.length === 2 && Math.random() < 0.35 ? Math.random() * Math.PI * 2 : null
    };
    conversations.push(conv);
    members.forEach((rat, i) => {
        rat.conversationId = id;
        rat.conversationSlot = i;
        rat.state = 'CHATTING';
        rat.hideChat?.();
    });
}

function layoutCircle(conv, delta) {
    const n = conv.members.length;
    const walking = conv.walkAngle != null;
    if (walking) {
        conv.center.x += Math.sin(conv.walkAngle) * delta * 0.72;
        conv.center.z += Math.cos(conv.walkAngle) * delta * 0.72;
        clampPositionToArena(conv.center);
    } else conv.center.copy(computeCenter(conv.members));
    const radius = CIRCLE_RADIUS;
    const angleStep = (Math.PI * 2) / n;
    for (let i = 0; i < n; i++) {
        const rat = conv.members[i];
        if (!rat.ratContainer || rat.isAbducted) continue;
        const angle = angleStep * i + (walking ? conv.walkAngle + Math.PI / 2 : conv.elapsed * 0.08);
        _slot.set(
            conv.center.x + Math.sin(angle) * radius,
            conv.center.y,
            conv.center.z + Math.cos(angle) * radius
        );
        const pos = rat.ratContainer.position;
        const dx = _slot.x - pos.x;
        const dz = _slot.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08) {
            const speed = Math.min(1.15, dist * 2.2);
            moveRatOnGround(rat, dx / dist, dz / dist, speed, delta);
        }
        rat.rotateTowards(walking ? _slot : conv.center, rat.kindConfig.turnSpeed * 1.35, delta);
        applyTerrainPose(rat.ratContainer, rat.headingYaw, 0, delta);
    }
}

function tryStartNewConversations(allRats, limit) {
    for (let i = 0; i < allRats.length; i++) {
        const a = allRats[i];
        if (!canSocialize(a) || a.conversationId != null) continue;
        for (let j = i + 1; j < allRats.length; j++) {
            const b = allRats[j];
            if (!canSocialize(b) || b.conversationId != null) continue;
            const dist = a.ratContainer.position.distanceTo(b.ratContainer.position);
            if (dist > MEET_DISTANCE) continue;
            const members = gatherMembers([a, b], allRats, limit);
            if (members.length >= 2) {
                startConversation(members);
                return;
            }
        }
    }
}

export function updateRatConversations(allRats, delta, catPos = null, rank = 0) {
    // Scattering one council can interrupt and remove other councils mid-update.
    const active = conversations.slice();
    for (let c = active.length - 1; c >= 0; c--) {
        const conv = active[c];
        if (!conversations.includes(conv)) continue;
        conv.members = conv.members.filter((r) => !r.isConsumed && !r.isAbducted && r.ratContainer);
        if (conv.members.length < 2) {
            dissolveConversation(conv);
            continue;
        }

        if (catPos && isCouncilThreatenedByCat(conv, catPos)) {
            const members = [...conv.members];
            dissolveConversation(conv);
            scatterCouncilMembers(members, catPos, allRats);
            continue;
        }

        const broken = conv.members.some(
            (r) =>
                !canSocialize(r) ||
                r.conversationId !== conv.id ||
                r.threatMeter > 0.5 ||
                r.isEscaping ||
                r.isEngaging ||
                r.isWarning ||
                r.isInvestigating ||
                r.isEscorting ||
                r.isBeingEscorted
        );
        if (broken || conv.elapsed + delta >= conv.duration) {
            dissolveConversation(conv);
            continue;
        }

        conv.elapsed += delta;
        layoutCircle(conv, delta);

        conv.nextLineIn -= delta;
        if (conv.nextLineIn <= 0) {
            conv.nextLineIn = LINE_INTERVAL_MIN + Math.random() * (LINE_INTERVAL_MAX - LINE_INTERVAL_MIN);
            const speaker = conv.members[conv.speakerIndex % conv.members.length];
            conv.speakerIndex += 1;
            if (speaker?.showChatBubble) {
                const rumour = rank ? gossip(seals) : null;
                const line = rumour ? pickDlg(...rumour) : rank && Math.random()<.32
                ? pickDlg('dlg.fame.'+(rank===10?3:rank>=7?2:rank>=4?1:0),3)
                : pickLine(speaker, conv.members);
                speaker.showChatBubble(line);
                speaker.isSpeaking = true;
            }
        }
    }

    const available = allRats.filter(r => r.ratModel && !r.isPinned && !r.isConsumed && !r.isAbducted && !r.ritualRole && !r.isSleeping).length;
    const budget = Math.floor(available / 4);
    let chatting = conversations.reduce((sum, c) => sum + c.members.length, 0);
    while (chatting > budget) {
        const last = conversations.at(-1);
        chatting -= last.members.length;
        dissolveConversation(last);
    }
    if (budget - chatting >= 2) tryStartNewConversations(allRats, Math.min(MAX_GROUP, budget - chatting));
}

export function resetConversations() {
    while (conversations.length) dissolveConversation(conversations.at(-1));
}

export function interruptRatConversation(rat) {
    if (rat.conversationId == null) return;
    const conv = conversations.find((c) => c.id === rat.conversationId);
    if (conv) dissolveConversation(conv);
    else leaveConversation(rat);
}

/** Dissolve the victim's circle chat and return former members (if any). */
export function dissolveConversationForVictim(victim) {
    if (!victim || victim.conversationId == null) return [];
    const conv = conversations.find((c) => c.id === victim.conversationId);
    if (!conv) {
        leaveConversation(victim);
        return [];
    }
    const members = [...conv.members];
    dissolveConversation(conv);
    return members;
}

export function getAllEatPanicPhrases() {
    const set = new Set();
    for (const [kind, count] of Object.entries(PANIC_ON_EAT)) {
        for (let i = 0; i < count; i++) set.add(dlg(`dlg.eat.${kind}.${i}`));
    }
    return [...set];
}
