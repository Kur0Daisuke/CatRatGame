import { applyTerrainPose } from '../core/collision.js';
import { interruptRatConversation } from './ratConversation.js';
import { moveRatOnGround } from './ratMovement.js';
import { cancelWhistle } from './ratScout.js';
import { distance } from '../systems/harvester.js';
import { pickDlg } from '../i18n/say.js';

const lines = {
    dumb: 3,
    scout: 2,
    pouncer: 4
};

function shelter(pos, bushes) {
    let nearest = null, best = Infinity;
    for (const bush of bushes) {
        const p = bush.mesh?.position ?? bush;
        const d = distance(pos, p);
        if (d < best) { best = d; nearest = p; }
    }
    return nearest;
}

export function endPanic(rats) {
    for (const r of rats) {
        if (!r.panicPlan) continue;
        r.panicPlan = null;
        if (r.isPinned || r.isConsumed) continue;
        r.hideChat();
        r.ratModel.rotation.x = 0;
        r.state = 'IDLE';
        r.idleTimer = 0;
        r.threatMeter = 0;
        r.pouncerEngageCooldown = 2;
    }
}

export function panicRats(boss, rats, bushes, cat, dt) {
    for (const r of rats) {
        if (!r.ratModel || r.isConsumed || r.isAbducted) continue;
        if (r.isPinned || r.wizardHold > 0) { r.update(dt); continue; }
        const p = r.ratContainer.position;
        if (!r.panicPlan || r.state !== 'PANIC') {
            interruptRatConversation(r);
            cancelWhistle(r);
            r.wakeFromSleep();
            r.hideChat();
            r.isEscaping = r.isInvestigating = r.isEngaging = r.isWarning = false;
            r.isEscorting = r.isBeingEscorted = r.pouncerHunter = false;
            r.rallyPoint = r.flankPlan = null;
            r.pouncerJumpPhase = 'none';
            r.state = 'PANIC';
            r.panicPlan = { next: 0, cover: shelter(p, bushes) };
        }
        const plan = r.panicPlan;
        r.worldTime += dt;
        r.syncChatVisibility();
        if (distance(cat,p) < 9 && boss.time >= (boss.nextVoice || 0) && !plan.spoke) {
            const count = lines[r.kind] ?? lines.dumb;
            r.showChatBubble(pickDlg(`dlg.ufo.${lines[r.kind] ? r.kind : 'dumb'}`, count));
            plan.spoke = true;
            boss.nextVoice = boss.time + 2.8;
            if (r.kind === 'scout') {
                for (const other of rats) {
                    if (other.panicPlan && distance(p,other.ratContainer.position) < 6) other.panicPlan.warned = boss.time + 3;
                }
            }
        }
        const looking = boss.time < 1.35;
        r.ratModel.rotation.x = looking ? -0.52 : 0;
        let goal = plan.cover;
        if (looking) goal = boss.pos;
        else if (r.kind === 'pouncer' && boss.rat && boss.elapsed < 2.4) {
            goal = boss.rat.ratContainer.position;
            if (distance(p,goal) < 1.1) boss.rescued = true;
        } else if (!goal || (r.kind === 'dumb' && !(plan.warned > boss.time))) {
            if (boss.time >= plan.next) {
                const a = Math.random() * Math.PI * 2;
                plan.next = boss.time + 0.5 + Math.random();
                plan.goal = Math.random() < 0.23 ? null : { x: p.x + Math.cos(a)*6, z: p.z + Math.sin(a)*6 };
            }
            goal = plan.goal;
        }
        if (goal) {
            const dist = distance(p,goal);
            r.rotateTowards(goal, r.kindConfig.turnSpeed, dt);
            if (!looking && dist > 0.4) moveRatOnGround(r, (goal.x-p.x)/dist, (goal.z-p.z)/dist, r.kindConfig.fleeSpeed, dt);
        }
        applyTerrainPose(r.ratContainer, r.headingYaw, 0, dt);
        r.collisionSphere.center.set(p.x, p.y + 0.2, p.z);
    }
}

function pickRefuge(dog, cat) {
    const pos = dog.container.position;
    const away = Math.atan2(pos.z - cat.z, pos.x - cat.x);
    const a = (Number.isFinite(away) ? away : 0) + (Math.random() - 0.5) * 0.9;
    dog.refuge = { x: Math.cos(a) * 34, z: Math.sin(a) * 34 };
}

export function fleeUfo(dog, cat, elapsed, dt) {
    // A dog in its house pulls the blanket over its head and stays there.
    if (!dog?.container || dog.napping || dog.bait) return;
    dog.container.visible = true;
    dog.container.scale.setScalar(1);
    if (dog.state !== 'sheltering') {
        dog.stopBark();
        dog.clearHunt();
        dog.feedback.hide();
        dog.speech.hide();
        dog.resetPose();
        dog.cue('whine');
        dog.state = 'sheltering';
        pickRefuge(dog, cat);
    }
    const pos = dog.container.position;
    if (!dog.refuge || Math.hypot(dog.refuge.x - pos.x, dog.refuge.z - pos.z) < 0.8) {
        pickRefuge(dog, cat);
    }
    dog.moveToward(dog.refuge.x, dog.refuge.z, 7, dt);
    applyTerrainPose(dog.container, dog.headingYaw, 0, dt);
    if (dog.model) {
        dog.model.rotation.z = Math.sin(elapsed * 32) * 0.16;
        dog.model.rotation.x = Math.sin(elapsed * 27) * 0.08;
        dog.model.position.y = (dog.footY || 0) + Math.abs(Math.sin(elapsed * 24)) * 0.04;
    }
}

export function resumeFromShelter(dog) {
    if (!dog || dog.state !== 'sheltering') return;
    dog.container.visible = true;
    dog.container.scale.setScalar(1);
    dog.resetPose();
    dog.state = 'wander';
    dog.idleLeft = 0.2;
    dog.refuge = null;
    dog.pickWander?.();
}
