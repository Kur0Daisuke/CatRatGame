import * as THREE from 'three';
import { applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { gameSfx } from '../systems/gameSfx.js';

const smooth = THREE.MathUtils.smoothstep;

// Cut directly to the other side of the yard rather than flying through scenery.
export function createRitualScenes({ camera, player, dog, visitors, ritual, councilBeam,
    treeClimb, catVfx, environment, look, cameraDistance, onBegin, onEnd }) {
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
        if (shot === 'dogs') {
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
        shot = null;
        onEnd();
    }

    function update(dt) {
        elapsed += dt;
        if (shot === 'dogs') {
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
    return { dogs, summonCat, update, skip, get active() { return !!shot; } };
}
