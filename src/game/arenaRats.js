import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {ModelLoader} from '../core/modelLoader.js';
import {ringLight} from './ringLight.js';

// Built from the yard rat, with fitted gear and a small skeleton. Paws rest .66 below the origin.
const URL = '/models/arena-rats.glb';
const PAWS = ['FL','FR','HL','HR'];
const {damp} = T.MathUtils;
let pending = null;

export function loadArenaRats() {
    pending ??= new ModelLoader().loadAsync(URL).then(({scene}) => scene).catch(error => {
        pending = null;
        throw error;
    });
    return pending;
}

/** Height of the model origin above the floor, per unit of scale. */
export const standing = kind => kind === 'boxer' ? .74 : .66;

/** A posable copy of one arena rat. Faces -z like every rat in the game. */
export function arenaRat(library, name) {
    const model = clone(library.getObjectByName('rat-'+name));
    const materials = new Map(), bones = {};
    model.position.set(0,0,0);
    model.traverse(obj => {
        // The loader adds a suffix when several skeletons share bone names.
        if (obj.isBone) bones[obj.name.replace(/_\d+$/,'')] = obj;
        if (!obj.isMesh) return;
        obj.frustumCulled = false;
        const decal = obj.material.name === 'scar';
        obj.castShadow = !decal;
        if (!materials.has(obj.material)) {
            const material = obj.material.clone();
            if (material.metalness > .1 || material.metalnessMap) { material.envMap = ringLight(); material.envMapIntensity = 3.2; }
            if (decal) { material.depthWrite = false; material.polygonOffset = true; material.polygonOffsetFactor = -2; }
            materials.set(obj.material,material);
        }
        obj.material = materials.get(obj.material);
    });
    model.updateMatrixWorld(true);
    // Rotations below are written in model axes: +x lifts the nose or swings a paw forward.
    const joints = {}, turn = new T.Quaternion(), euler = new T.Euler();
    const inverse = model.getWorldQuaternion(new T.Quaternion()).invert();
    for (const [key,bone] of Object.entries(bones)) {
        const parent = bone.parent.getWorldQuaternion(new T.Quaternion()).premultiply(inverse);
        joints[key] = {bone,rest:bone.quaternion.clone(),parent,back:parent.clone().invert(),now:new T.Vector3(),goal:new T.Vector3()};
    }
    const aim = (key,x = 0,y = 0,z = 0) => joints[key]?.goal.set(x,y,z);

    /** mood: idle, walk, crouch, tense, lunge, jab, charge, dizzy, down or fall, or a function that sets its own goals. */
    function pose(mood, time, dt, side = 1) {
        const breath = Math.sin(time*2.6), run = time*(mood === 'charge' ? 26 : 13);
        aim('head',.03*breath,.10*Math.sin(time*.9)); aim('body',0,0,0);
        for (const paw of PAWS) aim(paw);
        aim('tail',0,.16*Math.sin(time*1.7)); aim('tail2',0,.24*Math.sin(time*1.7-.9));
        aim('cape',-.03-.02*breath); aim('armor');
        if (typeof mood === 'function') mood(aim,time,breath);
        else if (mood === 'walk' || mood === 'charge') {
            const reach = mood === 'charge' ? .75 : .42, step = Math.sin(run)*reach;
            aim('FL',step); aim('HR',step*.8); aim('FR',-step); aim('HL',-step*.8);
            aim('head',mood === 'charge' ? -.42 : .05*Math.sin(run*2),0);
            aim('body',0,.04*Math.sin(run),.035*Math.sin(run));
            aim('cape',(mood === 'charge' ? -.42 : -.10)+.05*Math.sin(run)); aim('armor',.02*Math.sin(run*2));
        } else if (mood === 'crouch') {
            aim('head',.22,0); aim('FL',-.22); aim('FR',-.22); aim('HL',.25); aim('HR',.25);
        } else if (mood === 'tense') {
            aim('head',-.24,.05*Math.sin(time*60)); aim('FL',-.35); aim('FR',-.35); aim('HL',.38); aim('HR',.38);
            aim('tail',-.25,.4*Math.sin(time*16)); aim('tail2',-.2,.5*Math.sin(time*16-1));
        } else if (mood === 'lunge') {
            aim('head',.30); aim('FL',1.15,0,-.12); aim('FR',1.15,0,.12); aim('HL',-.85); aim('HR',-.85);
            aim('tail',-.3); aim('cape',-.55+.08*Math.sin(time*30));
        } else if (mood === 'jab') {
            aim(side > 0 ? 'FL' : 'FR',1.5,0,side > 0 ? .1 : -.1); aim(side > 0 ? 'FR' : 'FL',-.35); aim('body',.05,side*.16,0); aim('head',-.08,-side*.12);
            aim('HL',-.4); aim('HR',-.3); aim('cape',-.35);
        } else if (mood === 'dizzy') {
            aim('head',.10*Math.sin(time*6),.42*Math.sin(time*4.4),.30*Math.cos(time*4.4));
            aim('FL',.10,0,.24); aim('FR',.10,0,-.24); aim('HL',0,0,.12); aim('HR',0,0,-.12);
            aim('armor',.05*Math.sin(time*9),0,.07*Math.sin(time*7));
        } else if (mood === 'down') {
            aim('head',.28,.15); aim('FL',.75+.05*breath,0,.2); aim('FR',.55,0,-.2); aim('HL',-.35,0,.15); aim('HR',-.55-.05*breath,0,-.15);
            aim('armor',0,0,.05);
        } else if (mood === 'fall') {
            aim('FL',.6,0,.3); aim('FR',.6,0,-.3); aim('HL',-.5); aim('HR',-.5); aim('cape',-.8);
        } else if (mood === 'speech') {
            aim('head',.10+.10*Math.sin(time*9)*Math.sin(time*2.3),.22*Math.sin(time*1.4));
            aim(side > 0 ? 'FL' : 'FR',.55+.35*Math.sin(time*5.2)); aim('body',.04*Math.sin(time*4.5));
        }
        const rate = mood === 'jab' ? 34 : 18;
        for (const j of Object.values(joints)) {
            for (const axis of ['x','y','z']) j.now[axis] = damp(j.now[axis],j.goal[axis],rate,dt);
            turn.setFromEuler(euler.set(j.now.x,j.now.y,j.now.z)).premultiply(j.back).multiply(j.parent);
            j.bone.quaternion.copy(turn).multiply(j.rest);
        }
    }
    return {model,pose,bones,materials:[...materials.values()]};
}
