import * as T from 'three';
import {ModelLoader} from '../core/modelLoader.js';
import {ringLight} from './ringLight.js';

// The Xenorat and Pawl. Both rigs were exported with every bone axis lined up with the world,
// so rotation.x always pitches, rotation.y turns and rotation.z leans. Both models face +z.
const {lerp,clamp} = T.MathUtils;
const loads = new Map();
const load = name => { if (!loads.has(name)) loads.set(name,new ModelLoader().loadAsync('/models/'+name+'.glb')); return loads.get(name); };
export const castReady = () => Promise.all(['xenorat','pawl','locker'].map(load));
export const lockerModel = () => load('locker');

function dress(model,settings) {
    const bones = {}, skins = {};
    model.traverse(o => {
        if (o.isBone) bones[o.name] = o;
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        o.frustumCulled = false;
        const {material} = o, name = material.name.replace(/\.\d+$/,'');
        Object.assign(material,{envMap:ringLight(),...settings[name]});
        skins[name] = material;
    });
    for (const bone of Object.values(bones)) bone.userData.rest = bone.position.clone();
    return {bones,skins};
}

/** Two bones that reach for a point, bending the way they were modelled. Works in the side view (y and z). */
function limb(bones,upper,lower,foot) {
    const flat = b => ({y:b.position.y,z:b.position.z}), a = flat(bones[lower]), b = flat(bones[foot]);
    const la = Math.hypot(a.y,a.z), lb = Math.hypot(b.y,b.z), aim = v => Math.atan2(v.z,v.y);
    const restA = aim(a), restB = aim(b), end = {y:a.y+b.y,z:a.z+b.z}, side = Math.sign(a.y*b.z-a.z*b.y) || 1;
    return (dy,dz,lean = 0,toe = 0) => {
        // Undo whatever the body above is doing, so the foot stays on the floor.
        const cos = Math.cos(-lean), sin = Math.sin(-lean), wy = end.y+dy, wz = end.z+dz, y = wy*cos-wz*sin, z = wy*sin+wz*cos;
        const d = clamp(Math.hypot(y,z),Math.abs(la-lb)+.002,la+lb-.002), open = Math.acos(clamp((la*la+d*d-lb*lb)/(2*la*d),-1,1));
        const first = Math.atan2(z,y)-side*open, ky = Math.cos(first)*la, kz = Math.sin(first)*la, second = Math.atan2(z*d/Math.hypot(y,z)-kz,y*d/Math.hypot(y,z)-ky);
        const ra = first-restA, rb = second-restB-ra;
        bones[upper].rotation.x = ra; bones[lower].rotation.x = rb; bones[foot].rotation.x = -ra-rb-lean+toe;
    };
}

/** Long, wet and hungry. Built from a rat somebody should have left alone. */
export function xenorat() {
    const group = new T.Group(), out = {group,ready:false,head:null,update() {}};
    load('xenorat').then(({scene}) => {
        const {bones:b,skins} = dress(scene,{skin:{envMapIntensity:.75},teeth:{envMapIntensity:.6},eyes:{envMapIntensity:1.2,emissive:new T.Color(0xff3a10),emissiveIntensity:0}});
        const legs = [['L',1],['R',-1]].flatMap(([k,s]) => [
            {move:limb(b,'arm'+k,'fore'+k,'hand'+k),front:true,s},{move:limb(b,'thigh'+k,'shin'+k,'foot'+k),front:false,s}]);
        const tail = Array.from({length:8},(_,i) => b['tail'+i]);
        let phase = 0, jaw = .1, gape = 0, run = 0, rear = 0, look = 0, yaw = null, swerve = 0;
        for (const s of [1,-1]) {
            const pupil = new T.Mesh(new T.SphereGeometry(.0105,14,10),new T.MeshStandardMaterial({color:0x050302,roughness:.08,envMap:ringLight()}));
            pupil.position.set(s*.0838,.0425,.2025); pupil.scale.set(.75,1.15,1); b.head.add(pupil);
        }
        group.add(scene);
        out.ready = true; out.head = b.head;
        /** mood: '', 'chase', 'search' or 'catch'. `turn` is where the body points, for the tail to lag behind. */
        out.update = (dt,time,speed,mood,turn,still) => {
            const ease = rate => Math.min(1,dt*rate), caught = mood === 'catch';
            const pace = clamp(speed/1.6,0,1);
            run = lerp(run,mood === 'chase' && speed > 2 ? 1 : 0,ease(5));
            rear = lerp(rear,caught ? 1 : 0,ease(caught ? 11 : 4));
            const reach = clamp(.09+speed*.045,.1,.27);
            phase += dt*speed/(4*reach)*Math.PI*2;
            swerve = yaw === null ? 0 : lerp(swerve,clamp(Math.atan2(Math.sin(turn-yaw),Math.cos(turn-yaw))/Math.max(dt,.001)*.12,-.7,.7),ease(6));
            yaw = turn;
            const breath = Math.sin(time*(1.6+run*3)), gallop = Math.sin(phase);
            b.hips.position.y = b.hips.userData.rest.y-.03+.012*breath*(1-pace)+(still ? 0 : pace*(.018*Math.sin(phase*2)+run*.045*gallop))-.10*rear;
            const lean = -run*.10*Math.cos(phase)-.42*rear+.05, flex = run*.20*gallop;
            b.hips.rotation.set(lean,0,.05*pace*Math.sin(phase)*(1-run));
            b.spine.rotation.set(flex-.12*rear,swerve*.35,0);
            b.chest.rotation.set(-flex*.8,swerve*.35,0);
            b.chest.scale.setScalar(1+.012*breath);
            // Sniffing about, or locked on.
            look = lerp(look,mood === 'search' ? .62*Math.sin(time*1.9)+.2*Math.sin(time*5.3) : mood ? 0 : .28*Math.sin(time*.83),ease(5));
            b.neck.rotation.set(.10-.16*run+.40*rear+(mood === 'search' ? .22 : 0),look*.5+swerve*.4,0);
            b.head.rotation.set(-.02-lean*.8+(mood === 'search' ? .1+.05*Math.sin(time*11) : .05*Math.sin(time*1.3))+.08*rear,look*.6,.10*Math.sin(time*.9)*(1-rear)+rear*.10*Math.sin(time*31));
            const snap = caught ? .72+.10*Math.sin(time*27) : mood === 'chase' ? .34+.16*Math.sin(phase*2) : .09+.05*breath;
            jaw = lerp(jaw,snap,ease(12)); b.jaw.rotation.x = jaw;
            gape = lerp(gape,caught ? Math.max(0,Math.sin(time*7.5))**3 : 0,ease(20));
            b.inner.position.z = b.inner.userData.rest.z+.21*gape;
            b.inner.visible = true;
            for (const {move,front,s} of legs) {
                // Walk on diagonal pairs. At a gallop the front legs land together, then the hind legs.
                const walk = phase+(front === s > 0 ? 0 : Math.PI), beat = lerp(walk,phase+(front ? 0 : 2.4)+s*.35,run);
                const lift = Math.max(0,Math.cos(beat))*(.045+.05*run)*pace, swing = Math.sin(beat)*reach*pace;
                const claw = front ? rear : 0;
                move(lift-(b.hips.position.y-b.hips.userData.rest.y)*(1-claw)+claw*.42,swing+claw*(.30+.05*Math.sin(time*23+s)),front ? lean+flex*.2-.12*rear : lean,-lift*4-claw*.9);
            }
            tail.forEach((bone,i) => {
                const u = i/7;
                bone.rotation.set((i ? .055 : .12)*Math.sin(time*1.4-u*2.2)+(i < 3 ? .10 : -.10)-(i ? 0 : lean)-rear*.16,(.07+.09*u)*Math.sin(time*(2.1+run*4)-u*3.4)-swerve*.22,0);
            });
            skins.eyes.emissiveIntensity = lerp(skins.eyes.emissiveIntensity,mood === 'chase' || caught ? 1.7 : .35,ease(6));
        };
    });
    return out;
}

// Arms hang at the sides in `stand`. Missing bones rest. The left side is +x.
const mirror = pose => { for (const k of Object.keys(pose)) if (k.endsWith('L') && !pose[k.slice(0,-1)+'R']) { const [x,y,z] = pose[k]; pose[k.slice(0,-1)+'R'] = [x,-y,-z]; } return pose; };
const POSES = {
    stand:mirror({armL:[0,0,-.42],foreL:[-.25,0,-.1]}),
    ride:mirror({chest:[.22,0,0],head:[-.18,0,0],thighL:[-1.05,0,.95],shinL:[1.15,0,-.25],armL:[-.95,0,-.35],foreL:[-.55,0,-.35],armR:[-1.55,.1,.35],foreR:[-.22,0,.2]}),
    hush:mirror({chest:[.42,0,0],head:[-.05,0,0],thighL:[-1.05,0,.95],shinL:[1.15,0,-.25],armL:[-1.0,0,-.5],foreL:[-1.5,0,-.6]}),
    hack:mirror({chest:[.1,0,0],head:[-.12,0,0],thighL:[-1.05,0,.95],shinL:[1.15,0,-.25],armL:[-1.45,0,.1],foreL:[-.3,0,.1]}),
    sneak:mirror({chest:[.38,0,0],head:[-.30,0,0],armL:[-.75,0,-.25],foreL:[-1.15,0,-.3]}),
    alarm:mirror({chest:[-.12,0,0],head:[-.30,0,0],armL:[-2.3,0,.35],foreL:[-.5,0,.2]}),
    flat:mirror({head:[.25,.3,0],armL:[-.2,0,.75],foreL:[-.2,0,.4],thighL:[-.35,0,.55],shinL:[.5,0,0]}),
    sit:mirror({chest:[.12,0,0],head:[.05,0,.12],thighL:[-1.42,0,.28],shinL:[.65,0,0],armL:[.35,0,-.1],foreL:[-.2,0,0],armR:[-1.5,0,.9],foreR:[-2.0,0,.4]}),
    explain:mirror({chest:[.05,0,0],head:[.02,0,.08],armL:[-.75,0,-.05],foreL:[-1.0,0,.15]}),
    point:mirror({chest:[0,.15,0],head:[0,.1,0],armL:[0,0,-.42],foreL:[-.9,0,-.5],armR:[-1.5,0,.25],foreR:[-.05,0,.05]}),
    grin:mirror({chest:[-.06,0,0],head:[.04,0,-.14],armL:[.15,0,-.12],foreL:[-1.25,0,-1.3]})
};
const JOINTS = ['hips','chest','neck','head','armL','foreL','handL','thighL','shinL','footL','armR','foreR','handR','thighR','shinR','footR'];

/** Small, grey, and very pleased with himself. */
export function pawl() {
    const group = new T.Group(), out = {group,ready:false,pose:'stand',talk:0,held:0,wide:0,step:0,update() {},fade() {}};
    const tip = new T.Mesh(new T.SphereGeometry(.0062,12,10),new T.MeshBasicMaterial({color:0xffa65c,transparent:true}));
    out.tip = tip;
    load('pawl').then(({scene}) => {
        const {bones:b,skins} = dress(scene,{skin:{envMapIntensity:.45},eyes:{envMapIntensity:1.5}});
        // The tip of his pointing finger.
        tip.position.set(-.0215,-.0535,.028); b.handR.add(tip);
        let blink = 0, next = 2, mouth = 0, puff = 1, stride = 0;
        group.add(scene);
        out.ready = true; out.bones = b;
        out.update = (dt,time,snap = false) => {
            const pose = POSES[out.pose], ease = snap ? 1 : Math.min(1,dt*9), swing = Math.sin(time*9)*out.step;
            stride = out.step;
            for (const name of JOINTS) {
                const bone = b[name], [x,y,z] = pose[name] ?? [0,0,0];
                let ax = x, ay = y, az = z;
                if (stride && name.startsWith('thigh')) ax += (name.endsWith('L') ? 1 : -1)*swing*.75-.25*stride;
                if (stride && name.startsWith('shin')) ax += Math.max(0,(name.endsWith('L') ? -1 : 1)*Math.cos(time*9))*stride*.9+.35*stride;
                if (out.talk > 0) {
                    // He cannot talk without his hands.
                    if (name === 'head') { ax += .07*Math.sin(time*5.1); ay += .13*Math.sin(time*2.3); az += .07*Math.sin(time*3.1); }
                    if (name.startsWith('fore') && (out.pose === 'explain' || out.pose === 'sit')) ax += .28*Math.sin(time*4.3+(name.endsWith('L') ? 0 : 1.7));
                } else if (name === 'head' && !out.held) ay += .22*Math.sin(time*.7)*Math.max(0,Math.sin(time*.31));
                bone.rotation.x = lerp(bone.rotation.x,ax,ease); bone.rotation.y = lerp(bone.rotation.y,ay,ease); bone.rotation.z = lerp(bone.rotation.z,az,ease);
            }
            b.hips.position.y = b.hips.userData.rest.y-(out.pose === 'sneak' ? .012 : 0)+Math.abs(swing)*.008;
            // Holding his breath swells his whole head.
            puff = lerp(puff,out.held ? 1.13+.012*Math.sin(time*30)*out.held : 1,ease);
            b.head.scale.set(puff*1.02,puff,puff);
            b.chest.scale.setScalar(1+.012*Math.sin(time*2.1));
            const sound = out.talk > 0 ? Math.max(0,.18+.16*Math.sin(time*17)+.12*Math.sin(time*26.7)+.08*Math.sin(time*7.3)) : 0;
            mouth = lerp(mouth,out.held ? -.05 : Math.max(sound,out.wide*.34),Math.min(1,dt*18));
            b.jaw.rotation.x = mouth;
            if ((next -= dt) < 0) { next = 1.6+Math.random()*3; blink = .16; }
            blink = Math.max(0,blink-dt);
            const lid = out.held ? .95 : blink ? .95*Math.sin(Math.PI*blink/.16) : -.42*out.wide;
            for (const k of ['lidL','lidR']) b[k].rotation.x = lerp(b[k].rotation.x,lid,Math.min(1,dt*30));
        };
        out.fade = alpha => { for (const m of [...Object.values(skins),tip.material]) { if (m.transparent !== alpha < 1 && m !== tip.material) { m.transparent = alpha < 1; m.needsUpdate = true; } m.opacity = alpha; } };
    });
    return out;
}
