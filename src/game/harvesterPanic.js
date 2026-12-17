import { applyTerrainPose } from '../core/collision.js';
import { interruptRatConversation } from './ratConversation.js';
import { moveRatOnGround } from './ratMovement.js';
import { cancelWhistle } from './ratScout.js';
import { distance } from '../systems/harvester.js';

const lines = {
    dumb: ['THE SKY IS EATING US!', "I DON'T WANT TO BE CHEESE!", 'MOM?!'],
    scout: ['Incoming! Find cover!', 'Stay out of the light!'],
    pouncer: ['Temporary truce, cat.', 'We have bigger problems.', 'Oh no. Not them again.', "I'll deal with you later."]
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
            const choices = lines[r.kind];
            r.showChatBubble(choices[Math.floor(Math.random() * choices.length)]);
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

export function fleeUfo(dog, cat, elapsed, dt) {
    if (dog.state !== 'sheltering') {
        dog.stopBark();
        dog.clearHunt();
        dog.feedback.hide();
        dog.speech.hide();
        dog.resetPose();
        dog.cue('whine');
        dog.state = 'sheltering';
        const pos = dog.container.position;
        const a = Math.atan2(pos.z - cat.z, pos.x - cat.x);
        dog.refuge = { x: Math.cos(a)*38, z: Math.sin(a)*38 };
    }
    if (elapsed >= 3) { dog.container.visible = false; return; }
    dog.moveToward(dog.refuge.x, dog.refuge.z, 7, dt);
    applyTerrainPose(dog.container, dog.headingYaw, 0, dt);
    dog.container.scale.setScalar(Math.min(1, (3 - elapsed) * 2));
}
