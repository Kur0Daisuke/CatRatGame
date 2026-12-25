import * as THREE from 'three';
import { applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { gameSfx } from '../systems/gameSfx.js';
import { entranceLine } from './dogLines.js';

const smooth = THREE.MathUtils.smoothstep;

// Cut directly to the other side of the yard rather than flying through scenery.
export function createRitualScenes({ camera, player, dog, visitors, ritual, councilBeam,
    treeClimb, catVfx, environment, look, cameraDistance, den, onBegin, onEnd }) {
    const focus = new THREE.Vector3(), direction = new THREE.Vector3();
    const savedPosition = new THREE.Vector3(), savedRotation = new THREE.Quaternion();
    const hidden = [];
    const matte = document.createElement('div');
    matte.className = 'ritual-shot';
    matte.hidden = true;
    document.body.appendChild(matte);
    let shot, elapsed, landed, group, spot, catches;

    function begin(type) {
        shot = type;
        elapsed = 0;
        savedPosition.copy(camera.position);
        savedRotation.copy(camera.quaternion);
        onBegin();
        matte.hidden = false;
        matte.style.backgroundColor = 'transparent';
    }

    function frame(range, elevation, width) {
        const half = THREE.MathUtils.degToRad(camera.fov/2);
        const radius = Math.max(range, width / (camera.aspect * Math.tan(half)));
        camera.position.copy(focus).addScaledVector(direction,radius);
        camera.position.y = Math.max(focus.y + elevation,
            sampleTerrainHeight(camera.position.x,camera.position.z) + 0.65);
        camera.lookAt(focus);
    }

    function clearForeground() {
        // Hide only foliage crossing this short camera shot, restoring it on exit.
        for (const item of [...environment.trees,...environment.bushes]) {
            const view = item.mesh ?? item.view;
            if (!view?.visible) continue;
            const dx = item.x-focus.x, dz = item.z-focus.z;
            const along = dx*direction.x + dz*direction.z;
            const across = Math.abs(dx*direction.z - dz*direction.x);
            if (along > -0.4 && along < camera.position.distanceTo(focus)+1 &&
                across < 1.8 + (item.coverRadius ?? item.trunkRadius)) {
                view.visible = false;
                hidden.push(view);
            }
        }
    }

    function dogs() {
        begin('dogs');
        const [left, right] = visitors.meetingDogs;
        const a = left.container.position, b = right.container.position;
        direction.set(b.z-a.z,0,a.x-b.x);
        if (direction.lengthSq() < 0.001) direction.set(Math.cos(dog.headingYaw),0,-Math.sin(dog.headingYaw));
        direction.normalize();
        // Keep the player out of the foreground without moving them.
        if (player.container.visible) {
            player.container.visible = false;
            hidden.push(player.container);
        }
        frameDogs();
        clearForeground();
    }

    function frameDogs() {
        const [left, right] = visitors.meetingDogs;
        focus.copy(left.container.position).lerp(right.container.position,0.5);
        focus.y += 0.83;
        frame(4.35-0.45*smooth(elapsed,0,2.6),0.68,2.28);
    }

    // Two eyes in a dark doghouse, a growl, and then a very pleased Shiba.
    const DEN = { burst: 2.1, stop: 3, line: 3.15, dash: 6.2, end: 7.1 };
    const at = new THREE.Vector3();
    function denPoint(out, side = 0) {
        at.set(den.x + Math.sin(den.yaw) * out + Math.cos(den.yaw) * side, 0, den.z + Math.cos(den.yaw) * out - Math.sin(den.yaw) * side);
        at.y = sampleTerrainHeight(at.x, at.z);
        return at;
    }

    function dogWakes() {
        begin('den');
        dog.wakeInDen(den);
        dog.container.visible = false;
        if (player.container.visible) {
            player.container.visible = false;
            hidden.push(player.container);
        }
        direction.set(Math.sin(den.yaw), 0, Math.cos(den.yaw));
        focus.copy(denPoint(0));
        frameDen();
        clearForeground();
        gameSfx.creak(player.container.position);
    }

    function frameDen() {
        const push = smooth(elapsed, 0, DEN.burst), back = smooth(elapsed, DEN.burst - 0.1, DEN.stop + 0.25);
        const drift = smooth(elapsed, DEN.stop, DEN.dash);
        // Creep toward the doorway, then fall back as the dog comes flying out.
        const out = THREE.MathUtils.lerp(4.4 - 1.5 * push, 6.2 - 0.5 * drift, back);
        camera.position.copy(denPoint(out, THREE.MathUtils.lerp(0.55, 1.1 - 0.4 * drift, back)));
        camera.position.y += THREE.MathUtils.lerp(0.62, 0.55, back);
        focus.copy(denPoint(THREE.MathUtils.lerp(0.5, 3.1, back)));
        focus.y += THREE.MathUtils.lerp(0.46, 1.02, back);
        camera.lookAt(focus);
    }

    function updateDen(dt) {
        const t = elapsed, was = t - dt, now = (moment) => was < moment && t >= moment;
        const ear = player.container.position;
        const eyes = t < 0.7 ? 0 : t < 1.05 ? 0.35 : t > 1.35 && t < 1.45 ? 0 : 1;
        if (t < DEN.burst) den.stir(t > 1.55 ? 1 : t > 0.35 && t < 0.6 ? 0.5 : 0, eyes);
        if (now(1.1)) gameSfx.dogCue('growl', ear);
        if (now(1.6)) gameSfx.dogCue('growl', ear);
        if (now(DEN.burst)) {
            den.leave();
            dog.container.visible = true;
            gameSfx.dogCue('alarm', ear);
            catVfx.spawnLandingSmoke(denPoint(0.9));
        }
        if (now(DEN.stop)) {
            gameSfx.dogCue('skid', ear);
            catVfx.spawnDogDust(denPoint(3.3));
        }
        if (now(DEN.line)) dog.speech.say(entranceLine(), DEN.dash - DEN.line - 0.1);
        if (now(DEN.dash)) gameSfx.dogCue('alarm', ear);
        if (t >= DEN.burst) {
            const run = smooth(t, DEN.burst, DEN.stop), dash = Math.max(0, t - DEN.dash);
            dog.container.position.copy(denPoint(0.1 + 3 * run + 9 * dash * dash, -0.9 * smooth(dash, 0, 0.7)));
            applyTerrainPose(dog.container, den.yaw, 0, dt);
            dog.container.scale.setScalar(0.72 + 0.28 * smooth(run, 0, 0.35));
            const talking = t > DEN.line && t < DEN.dash;
            dog.trot(dt, t < DEN.stop || dash ? 1 : talking ? 0.3 : 0);
            for (const mesh of dog.expressions ?? []) mesh.morphTargetInfluences[0] = talking ? Math.sin((t - DEN.line) * 2.6) * 0.9 : 0;
            if (dog.speech.sprite) dog.speech.sprite.visible = true;
        }
        catVfx.update(dt);
        frameDen();
        matte.style.backgroundColor = 'rgba(0,0,0,' + (1 - smooth(t, 0, 0.35) + smooth(t, DEN.end - 0.35, DEN.end - 0.05)) + ')';
        if (t >= DEN.end) finish();
    }

    function summonCat(center, score) {
        begin('cat');
        spot = center;
        catches = score;
        landed = false;
        group = ritual.current;
        treeClimb.cancelForReset();
        player.bushCoverActive = player.hiddenInBush = false;
        player.bushBlend = player.targetBushBlend = player._prevTargetBushBlend = 0;
        player.jumpLeft = player.jumpHeight = 0;
        player.headingYaw = look.yaw;
        player.container.position.set(spot.x,spot.y,spot.z);
        applyTerrainPose(player.container,player.headingYaw);
        player.container.visible = false;
        direction.set(Math.sin(look.yaw),0,Math.cos(look.yaw));
        focus.copy(player.container.position);
        focus.y += 0.45;
        frame(5.2,3.6,2.55);
        clearForeground();
        gameSfx.playTeleport();
    }

    function land() {
        if (landed) return;
        landed = true;
        player.container.visible = true;
        player.catModel.position.y = 0;
        player.catModel.rotation.set(0,0,0);
        const pos = player.container.position;
        player.aerialSphere.center.set(pos.x,pos.y+0.35,pos.z);
        player.sightSphere.center.copy(player.aerialSphere.center);
        player.collisionSphere.center.set(pos.x,pos.y+0.25,pos.z);
        ritual.misfire(catches,'cat');
        for (const rat of group.members) if (rat !== group.leader && rat.isEscaping) rat.hideChat();
        catVfx.spawnLandingSmoke(pos);
        gameSfx.playLand();
        gameSfx.playMeow();
    }

    function revealCat(dt) {
        const leader = group.leader;
        if (!landed) {
            // The central scout jumps back to make room for the player.
            const p = leader.ratContainer.position;
            const jump = smooth(elapsed,0.2,0.85);
            p.x = spot.x + direction.z * jump;
            p.z = spot.z - direction.x * jump;
            applyTerrainPose(leader.ratContainer,leader.headingYaw);
            player.container.visible = elapsed >= 0.48;
            player.catModel.position.y = 2.75 * (1 - Math.pow(smooth(elapsed,0.48,1.16),2));
            if (elapsed >= 1.16) land();
        } else {
            for (const r of group.members) {
                if (!r.isEscaping || !r.ratContainer) continue;
                const p = r.ratContainer.position;
                const away = Math.atan2(p.x-spot.x,p.z-spot.z);
                const step = dt * (r === leader ? 0.65 : 2.3) * (1-smooth(elapsed,1.7,2.4));
                p.x += step*Math.sin(away);
                p.z += step*Math.cos(away);
                applyTerrainPose(r.ratContainer,away,0,dt);
                r.collisionSphere.center.set(p.x,p.y+0.2,p.z);
            }
        }
        councilBeam.update(landed ? null : spot,dt,1);
        catVfx.update(dt);
        const push = smooth(elapsed,0.15,1.85);
        frame(5.2-2.1*push,3.6-2.65*push,2.55-0.9*push);
        const back = smooth(elapsed,2.25,3.45);
        const end = savedPosition.copy(player.container.position).addScaledVector(direction, Math.cos(look.pitch)*cameraDistance);
        end.y += Math.sin(look.pitch)*cameraDistance;
        camera.position.lerp(end,back);
        camera.lookAt(focus);
    }

    function finish() {
        if (shot === 'den') {
            den.leave();
            for (const mesh of dog.expressions ?? []) mesh.morphTargetInfluences.fill(0);
            dog.container.scale.setScalar(1);
            dog.leaveDen(player.container.position);
        }
        if (shot !== 'cat') {
            if (visitors.meeting) visitors.finishMeeting();
            camera.position.copy(savedPosition);
            camera.quaternion.copy(savedRotation);
        } else {
            if (!landed) revealCat(0);
            land();
            councilBeam.reset();
            group = null;
            camera.position.copy(player.container.position).addScaledVector(direction,Math.cos(look.pitch)*cameraDistance);
            camera.position.y += Math.sin(look.pitch)*cameraDistance;
            camera.lookAt(focus);
            player.stunImmunityLeft = Math.max(player.stunImmunityLeft,1.5);
            dog.catchImmunity = Math.max(dog.catchImmunity,1.5);
        }
        for (const mesh of hidden) mesh.visible = true;
        hidden.length = 0;
        matte.hidden = true;
        const ended = shot;
        shot = null;
        onEnd(ended);
    }

    function update(dt) {
        elapsed += dt;
        if (shot === 'den') updateDen(dt);
        else if (shot === 'dogs') {
            visitors.pointAtEachOther(dt);
            frameDogs();
            matte.style.backgroundColor = 'rgba(0,0,0,' + smooth(elapsed,2.78,3) + ')';
            if (!visitors.meeting) finish();
        } else {
            revealCat(dt);
            if (elapsed >= 3.45) finish();
        }
    }
    function skip() {
        if (!shot || elapsed < 0.75) return;
        if (shot === 'cat') elapsed = 3.45;
        finish();
    }
    matte.addEventListener('click',skip);
    return { dogs, summonCat, dogWakes, update, skip, get active() { return !!shot; } };
}
