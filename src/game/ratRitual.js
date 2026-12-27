import { Vector3 } from 'three';
import { clearGardenSpot, distance } from '../systems/harvester.js';
import { moveRatOnGround } from './ratMovement.js';
import { applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { interruptRatConversation } from './ratConversation.js';
import { dlg } from '../i18n/say.js';

const position = rat => rat.ratContainer.position;
const invitations = ['dlg.ritual.invite.0', 'dlg.ritual.invite.1', 'dlg.ritual.invite.2', 'dlg.ritual.invite.3'];
const panic = ['dlg.ritual.panic.0', 'dlg.ritual.panic.1', 'dlg.ritual.panic.2'];

/** Seconds an escape with Pawl adds before the rats can gather again. */
export const RITUAL_DELAY = 120;
/** Seconds the circle waits for somebody to take the leader's place. */
export const SEAT_SECONDS = 6;

export function ritualTactics(catches) {
    return { interval: catches >= 30 ? 60 : 90, invite: catches >= 10 ? 0.42 : 0.85,
        guards: catches >= 20 ? 2 : 0, secluded: catches >= 30 };
}

function available(r) {
    return r.ratModel && !r.golden && !r.isConsumed && !r.isAbducted && !r.isPinned && !r.isEscaping &&
        !r.isInvestigating && !r.isWarning && !r.isEscorting && !r.isBeingEscorted &&
        !(r.wizardHold > 0) && r.state !== 'WHISTLING';
}

function clearing(leader, cat, world, props, secluded, random) {
    let best, score = -Infinity;
    for (let i = 0; i < 100; i++) {
        const angle = random() * 2 * Math.PI, radius = 33 * Math.sqrt(random());
        const p = new Vector3(Math.sin(angle)*radius, 0, Math.cos(angle)*radius);
        const separation = distance(p, cat);
        if (separation < 12 || !clearGardenSpot(p, world, 2.35) ||
            props.some(q => !q.used && distance(p,q) < 2.6 + (q.radius || 0))) continue;
        const cover = secluded && world.bushes.some(b => distance(p,b) < b.coverRadius + 6);
        const value = (cover ? 12 : 0) + separation * (secluded ? 0.7 : 0.2) - distance(p,position(leader));
        if (value > score) { best = p; score = value; }
    }
    if (best) best.y = sampleTerrainHeight(best.x,best.z);
    return best;
}

function enlist(event, rat, role) {
    interruptRatConversation(rat);
    if (rat.sleepBush || rat.isSleeping) rat.wakeFromSleep();
    rat.ritualRole = role;
    rat.hideChat();
    event.members.push(rat);
}

function release(r) {
    r.ritualRole = null;
    if (r.ratModel?.rotation) r.ratModel.rotation.x = 0;
    r.nextChatAt = r.worldTime + 15;
    if (available(r) && !r.isEngaging && r.state !== 'SEARCHING') {
        r.state = 'IDLE';
        r.idleTimer = 0;
        r.idleDuration = 0.3;
    }
}

function travel(r, target, speed, dt, center) {
    const p = position(r), d = distance(p,target);
    if (d > 0.04) moveRatOnGround(r,(target.x-p.x)/d,(target.z-p.z)/d,Math.min(speed,d/dt),dt);
    if (r.ritualRole === 'lookout' && d < 0.5) {
        target.x += target.x - center.x;
        target.z += target.z - center.z;
        r.rotateTowards(target,r.kindConfig.turnSpeed,dt);
    } else r.rotateTowards(d > 0.45 ? target : center, r.kindConfig.turnSpeed, dt);
    applyTerrainPose(r.ratContainer,r.headingYaw,0,dt);
    r.collisionSphere.center.set(p.x,p.y+0.2,p.z);
}

// One invitation at a time. The UFO scheduler owns charge and boss cooldown.
// `plan` decides at the first invitation what will be called. Without it the scheduler rolls at the end.
export function createRatRitual(random = Math.random, plan = null) {
    let event, wait, serial = 0, accelerated, earliest;
    function reset(delay = 90 + random()*60) {
        event?.members.forEach(release);
        event = null;
        wait = delay;
        accelerated = false;
        earliest = delay >= 90 ? 90 : 0;
    }
    reset();

    function abort(cat, tactics, outcome) {
        const lines = {
            cat: ['dlg.ritual.cat.0', 'dlg.ritual.cat.1', 'dlg.ritual.cat.2'],
            dog: ['dlg.ritual.dog.0', 'dlg.ritual.dog.1', 'dlg.ritual.dog.2'],
            misfire: ['dlg.ritual.misfire.0', 'dlg.ritual.misfire.1', 'dlg.ritual.misfire.2'],
            called: ['dlg.ritual.called.0', 'dlg.ritual.called.1', 'dlg.ritual.called.2'],
            doggy: ['dlg.ritual.doggy.0', 'dlg.ritual.doggy.1', 'dlg.ritual.doggy.2']
        }[outcome] ?? panic;
        const members = event.members;
        reset(60 + random()*30);
        if (tactics.secluded) { wait *= 0.75; accelerated = true; }
        // Nobody runs from cheese.
        if (outcome === 'feast') return;
        let spoken = 0;
        for (const r of members) {
            if (!available(r) || r.isEngaging) continue;
            r.beginFlee(cat,'panic');
            if (spoken < lines.length) r.showChatBubble(dlg(lines[spoken++]));
            else if (outcome) r.hideChat();
        }
    }

    function update(dt, { rats, catches, cat, visible, world, props, whistle, progress, blocked, dogs = [], cheese = null }) {
        if (dt <= 0) return null;
        const tactics = ritualTactics(catches);
        earliest = Math.max(0, earliest-dt);
        if (tactics.secluded && !accelerated && !event) {
            wait = Math.max(earliest, Math.min(wait, tactics.interval + random()*30));
            accelerated = true;
        }
        if (blocked) {
            if (event) reset(tactics.interval + random() * (tactics.secluded ? 30 : 60));
            wait = Math.max(0,wait-dt);
            return null;
        }
        if (!event && (wait -= dt) > 0) return null;
        const eligible = r => available(r) && !r.ritualRole && !r.isEngaging && !r.isAlerted &&
            r.state !== 'SEARCHING' && (!visible || distance(position(r),cat) > 6);
        if (!event) {
            const pool = rats.filter(eligible);
            const scouts = pool.filter(r => r.kind === 'scout');
            const leader = scouts[Math.floor(random()*scouts.length)];
            const center = leader && pool.filter(r => r.kind !== 'pouncer').length >= 11 &&
                clearing(leader,cat,world,props,tactics.secluded,random);
            if (!center) { wait = 4; return null; }
            event = { id: ++serial, leader, center, members: [], elapsed: 0, next: 0, chant: 0, started: false, vacant: 0, outcome: plan?.() ?? null };
            enlist(event,leader,'leader');
            leader.showChatBubble(dlg(invitations[0]));
        }
        const e = event, { center, leader } = e;
        e.elapsed += dt;
        // Cheese in the circle, and nobody remembers what they came for.
        if (plan && cheese && distance(cheese,center) < 3.4) e.outcome = 'feast';
        if (plan && e.elapsed > 2 && dogs.some(d => distance(d,center) < 4.2)) {
            abort(center, tactics, 'doggy');
            return null;
        }
        // Caught in the middle of the song. The others look at the empty place for a while.
        if (plan && e.started && (!available(leader) || !rats.includes(leader))) {
            const held = leader.isPinned && rats.includes(leader);
            if (!e.vacant || held) e.vacant = SEAT_SECONDS;
            else if ((e.vacant -= dt) <= 0) { abort(cat, tactics); return null; }
            return { id:e.id, count:0, x:center.x, y:center.y, z:center.z, vacant:true, outcome:e.outcome };
        }
        e.vacant = 0;
        if (!available(leader) || !rats.includes(leader) || (!e.started && e.elapsed > 35) ||
            (e.started && progress <= 0)) {
            abort(visible ? cat : center, tactics);
            return null;
        }
        e.members = e.members.filter(r => {
            if (available(r) && rats.includes(r)) return true;
            release(r);
            return false;
        });
        const guards = e.members.filter(r => r.ritualRole === 'guard');
        if (!e.started && e.members.length < 14 && (e.next -= dt) <= 0) {
            e.next = tactics.invite;
            // Scouts relay invitations from their own positions, pulling in
            // groups outside the leader's immediate neighbourhood.
            const callers = e.members.filter(r => r.kind === 'scout');
            const caller = callers[e.members.length % callers.length];
            const origin = position(caller);
            const pool = rats.filter(eligible).sort((a,b) => distance(position(a),origin)-distance(position(b),origin));
            const guard = guards.length < tactics.guards && pool.find(r => r.kind === 'pouncer');
            const scout = callers.length < 2 && pool.filter(r => r.kind === 'scout').find(r => distance(position(r),origin) > 9);
            const recruit = guard || scout || pool.find(r => r.kind !== 'pouncer');
            if (recruit) {
                enlist(e,recruit,guard ? 'guard' : recruit.kind === 'scout' ? 'lookout' : 'circle');
                if (guard) guards.push(recruit);
                else if (e.members.length <= 5) recruit.showChatBubble(dlg(invitations[(e.members.length-1)%4]));
                else if (caller !== leader && e.members.length % 3 === 0) caller.showChatBubble(dlg('dlg.ritual.thisWay'));
            }
        }

        const circle = e.members.filter(r => r !== leader && r.ritualRole !== 'guard');
        const target = center.clone();
        let count = 0;
        for (const r of e.members) {
            const guard = r.ritualRole === 'guard';
            if (guard) {
                if (!visible) r.rallyPoint = null;
                if (r.pouncerHunter || r.isEngaging || r.state === 'SEARCHING' || r.rallyPoint?.until > r.worldTime) continue;
            }
            const angle = guard ? guards.indexOf(r)*Math.PI + e.elapsed*0.48 :
                circle.indexOf(r)*2*Math.PI/Math.max(1,circle.length) + e.elapsed*0.34;
            const radius = guard ? 4.6 : 1.62;
            target.copy(center);
            if (r !== leader) {
                target.x += radius*Math.sin(angle);
                target.z += radius*Math.cos(angle);
            }
            travel(r,target,guard ? 3.5 : r.kind === 'scout' ? 3.2 : 2.35,dt,center);
            if (!guard && distance(position(r),center) <= (r === leader ? 0.45 : 2.05)) count++;
            if (visible && !e.warned && r.kind === 'scout' && distance(position(r),cat) < 8) {
                e.warned = true;
                whistle(r);
                for (const g of guards) g.rallyPoint = { x:cat.x, z:cat.z, until:g.worldTime+3 };
            }
        }
        if (distance(position(leader),center) > 0.45) count = 0;
        if (count >= 11) e.started = true;
        if (!e.started) return null;
        if (count >= 11 && (e.chant -= dt) <= 0) {
            e.chant = 2.4;
            circle[Math.floor(random()*circle.length)].showChatBubble(dlg('dlg.ritual.chant.'+Math.floor(random()*7)));
        }
        return { id:e.id, count, x:center.x, y:center.y, z:center.z, outcome:e.outcome };
    }
    /** Push the next gathering back, and break up one that has already begun. */
    function postpone(seconds) {
        const left = event ? 0 : Math.max(0, wait);
        reset(left + seconds);
        // Late-game rats normally cut the wait short. A dead generator stops that too.
        accelerated = true;
        earliest = wait;
    }
    /** Somebody talked: the next gathering is close, and `wait` tells how close. */
    function foretell(seconds) {
        if (event) return;
        wait = Math.min(wait, seconds);
        earliest = Math.min(earliest, seconds);
        accelerated = true;
    }
    function misfire(catches, outcome = 'misfire') {
        if (event) abort(event.center, ritualTactics(catches), outcome);
    }
    return { update, reset, postpone, foretell, misfire, get wait() { return wait; }, get current() { return event; },
        /** The empty place, while the circle waits. */
        get seat() { return event?.vacant > 0 && !event.leader.isPinned ? event.center : null; } };
}
