import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mergeParts} from '../core/mergeParts.js';
import {mesh,paint,picture,plain} from './ratshotProps.js';
import {beamReach} from './ratshotBosses.js';

// The Summoner's chamber, the visitor's laboratory, and everything their owners switch on in there.
const TAU = Math.PI*2, SPELL = 0x7dffa0, RAY = 0x6ff0ff, WARN = 0xff5a34;
const glow = (color,opacity = 1,extra = {}) => new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,...extra});
const lay = (g,map,w,h,y = .018) => { const m = mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,y,0,false); m.rotation.x = -Math.PI/2; return m; };
/** The circle from the yard, with a wedge of cheese where the moon should be. */
const circle = (color,rings = true) => picture(rings ? 1024 : 512,rings ? 1024 : 512,(c,w) => {
    c.translate(w/2,w/2); c.scale(w/1024,w/1024); c.strokeStyle = c.fillStyle = color; c.lineCap = 'round';
    for (const [r,t] of rings ? [[490,7],[462,3],[330,4],[150,6]] : [[480,16],[400,8]]) { c.lineWidth = t; c.beginPath(); c.arc(0,0,r,0,TAU); c.stroke(); }
    c.lineWidth = rings ? 4 : 14; for (const k of [0,1]) { c.beginPath(); for (let i=0;i<=3;i++) { const a = -Math.PI/2+k*Math.PI+i*TAU/3, r = rings ? 330 : 400; c.lineTo(Math.cos(a)*r,Math.sin(a)*r); } c.stroke(); }
    if (rings) for (let i=0;i<24;i++) { c.save(); c.rotate(i*TAU/24); c.translate(0,-396); c.lineWidth = 6; c.beginPath(); if (i%4 === 0) { c.arc(0,0,22,0,TAU); c.moveTo(0,-34); c.lineTo(0,34); } else if (i%4 === 1) { c.moveTo(-20,22); c.lineTo(0,-24); c.lineTo(20,22); } else if (i%4 === 2) { c.moveTo(-18,-22); c.lineTo(18,-22); c.lineTo(-18,22); c.lineTo(18,22); } else { c.moveTo(0,-26); c.lineTo(0,26); c.moveTo(-18,-8); c.lineTo(18,8); } c.stroke(); c.restore(); }
    c.lineWidth = 9; c.beginPath(); c.moveTo(-70,50); c.lineTo(80,50); c.lineTo(80,10); c.lineTo(-70,-40); c.closePath(); c.stroke(); for (const [x,y,r] of [[-30,18,12],[25,30,9],[52,20,6]]) { c.beginPath(); c.arc(x,y,r,0,TAU); c.fill(); }
});
function candles(g,x,z,seed,flames) {
    const wax = new T.MeshStandardMaterial({color:0xe9dcc0,roughness:.6});
    for (let i=0;i<5;i++) { const a = seed+i*1.9, r = i ? .3+.07*i : 0, h = [1.3,.85,.6,.95,.45][i], q = .1+.02*(i%3), px = x+Math.cos(a)*r, pz = z+Math.sin(a)*r; mesh(g,new T.CylinderGeometry(q*.92,q,h,12),wax,px,h/2,pz); mesh(g,new T.CylinderGeometry(q*1.5,q*1.8,.06,12),wax,px,.03,pz,false); flames.push([px,h+.09,pz]); }
}
export function chamberDecor(g) {
    lay(g,circle('#9dffb6'),12.6,12.6).material.opacity = .34;
    const flames = [], still = new T.Group(); g.add(still);
    for (const s of [-1,1]) {
        for (const f of [-1,1]) candles(still,s*6.35,f*8.3,s+f,flames);
        candles(still,s*6.6,.2,s*2,flames);
        // Curtains borrowed from the pantry window.
        const cloth = new T.MeshStandardMaterial({color:0x4a2a66,roughness:.95,side:T.DoubleSide}), trim = plain(0xd9a54a,.5);
        for (const z of [-5.6,-2.6,2.6,5.6]) {
            const fold = new T.PlaneGeometry(1.9,2.3,18,1), p = fold.attributes.position; for (let i=0;i<p.count;i++) p.setZ(i,.08*Math.sin(p.getX(i)*13)); fold.computeVertexNormals();
            const m = mesh(still,fold,cloth,s*6.86,1.35,z,false); m.rotation.y = -s*Math.PI/2; mesh(still,new T.BoxGeometry(.05,.07,1.92),trim,s*6.8,.24,z,false); mesh(still,new T.BoxGeometry(.08,.08,2.1),trim,s*6.82,2.5,z,false);
        }
    }
    for (const x of [-4.6,4.6]) { const banner = picture(384,640,(c,w,h) => { c.fillStyle = '#3a2152'; c.fillRect(0,0,w,h); c.strokeStyle = '#d9a54a'; c.lineWidth = 12; c.strokeRect(18,18,w-36,h-36); c.lineWidth = 8; c.beginPath(); c.arc(w/2,h*.42,110,0,TAU); c.stroke(); c.fillStyle = '#f0c04a'; c.beginPath(); c.moveTo(w/2-70,h*.42+42); c.lineTo(w/2+76,h*.42+42); c.lineTo(w/2+76,h*.42-4); c.lineTo(w/2-70,h*.42-52); c.fill(); c.fillStyle = '#3a2152'; for (const [q,y,r] of [[-28,14,13],[24,26,10],[48,4,8]]) { c.beginPath(); c.arc(w/2+q,h*.42+y,r,0,TAU); c.fill(); } c.fillStyle = '#d9a54a'; for (let i=0;i<5;i++) c.fillRect(w/2-60+i*28,h*.76,12,12); }); mesh(still,new T.PlaneGeometry(1.3,2.1),plain(0xffffff,.95,{map:banner}),x,1.45,-8.9,false); }
    mergeParts(still);
    const fire = new T.InstancedMesh(new T.SphereGeometry(.06,8,8).scale(.8,1.7,.8),glow(0xffd27a,.95),flames.length), m = new T.Matrix4(); flames.forEach((p,i) => fire.setMatrixAt(i,m.makeTranslation(...p))); g.add(fire);
}
export function labDecor(g) {
    lay(g,picture(1024,1316,(c,w,h) => {
        c.translate(w/2,h/2-73); c.strokeStyle = '#1d2c33'; c.lineWidth = 16; for (const s of [-1,1]) for (const q of [-14,14]) { c.beginPath(); c.moveTo(s*70,q); c.bezierCurveTo(s*200,q-60,s*260,q+30,s*380,q-58); c.stroke(); }
        c.strokeStyle = '#e8b13a'; c.lineWidth = 9; c.setLineDash([42,26]); for (const r of [120,300]) { c.beginPath(); c.arc(0,0,r,0,TAU); c.stroke(); } c.setLineDash([]); c.strokeStyle = '#7fe9ff66'; c.lineWidth = 3; for (let i=0;i<24;i++) { c.save(); c.rotate(i*TAU/24); c.beginPath(); c.moveTo(0,-310); c.lineTo(0,i%2 ? -326 : -346); c.stroke(); c.restore(); }
    }),13.9,17.9);
    const still = new T.Group(); g.add(still);
    const glass = new T.MeshStandardMaterial({color:0xbff7ff,transparent:true,opacity:.24,roughness:.08,depthWrite:false}), goo = new T.MeshStandardMaterial({color:0x59d98a,emissive:0x1f9a55,emissiveIntensity:.7,roughness:.25,transparent:true,opacity:.7});
    const things = [];
    for (const s of [-1,1]) {
        for (const [i,z] of [-6.6,4.4,6.4].entries()) {
            // Pickle jars, and what was found in them.
            const x = s*6.35; mesh(still,new T.CylinderGeometry(.48,.52,.18,24),paint.dark,x,.09,z); mesh(still,new T.CylinderGeometry(.42,.42,1.05,24),goo,x,.72,z,false); mesh(still,new T.CylinderGeometry(.46,.46,1.35,24,1,true),glass,x,.85,z,false); mesh(still,new T.CylinderGeometry(.48,.48,.16,24),paint.tin,x,1.58,z);
            const o = new T.Group(); o.position.set(x-s*.05,.75,z); g.add(o); things.push(o);
            if (i === 0) { const w = mesh(o,new T.CylinderGeometry(.2,.2,.2,3),plain(0xffcb45,.5),0,0,0,false); w.rotation.x = .4; } else if (i === 1) { const f = mesh(o,new T.SphereGeometry(.18,14,10),plain(0xff8f4a,.45),0,0,0,false); f.scale.set(.5,.8,1.3); const t = mesh(o,new T.ConeGeometry(.14,.2,4),plain(0xff8f4a,.45),0,0,-.28,false); t.rotation.x = Math.PI/2; } else { mesh(o,new T.SphereGeometry(.17,14,10),plain(0xffe04a,.4),0,-.05,0,false); mesh(o,new T.SphereGeometry(.11,12,9),plain(0xffe04a,.4),0,.14,.08,false); mesh(o,new T.ConeGeometry(.05,.1,8),plain(0xff7a2a,.4),0,.13,.21,false).rotation.x = Math.PI/2; }
        }
        const chart = picture(760,480,(c,w,h) => {
            c.fillStyle = '#0e2026'; c.fillRect(0,0,w,h); c.strokeStyle = '#3f7f86'; c.lineWidth = 2; for (let x=0;x<w;x+=40) { c.beginPath(); c.moveTo(x,0); c.lineTo(x,h); c.stroke(); } for (let y=0;y<h;y+=40) { c.beginPath(); c.moveTo(0,y); c.lineTo(w,y); c.stroke(); }
            c.strokeStyle = c.fillStyle = '#8dffb0'; c.lineWidth = 6;
            if (s < 0) { c.beginPath(); c.ellipse(w/2,h*.55,150,42,0,0,TAU); c.stroke(); c.beginPath(); c.arc(w/2,h*.5,74,Math.PI,0); c.stroke(); for (let i=-2;i<3;i++) { c.beginPath(); c.arc(w/2+i*52,h*.56,8,0,TAU); c.fill(); } c.setLineDash([14,12]); c.beginPath(); c.moveTo(w/2-40,h*.66); c.lineTo(w/2-90,h*.95); c.moveTo(w/2+40,h*.66); c.lineTo(w/2+90,h*.95); c.stroke(); }
            else { c.beginPath(); for (let x=0;x<w;x+=6) c.lineTo(x,h*.36+46*Math.sin(x*.03)*Math.sin(x*.011)); c.stroke(); c.lineWidth = 4; for (let i=0;i<9;i++) c.strokeRect(70+i*70,h*.86-(40+((i*53)%120)),38,40+((i*53)%120)); }
        });
        const screen = mesh(still,new T.PlaneGeometry(3,1.9),new T.MeshBasicMaterial({map:chart}),s*6.93,1.45,1.6,false); screen.rotation.y = -s*Math.PI/2; const frame = mesh(still,new T.BoxGeometry(.06,2.04,3.16),paint.dark,s*6.98,1.45,1.6,false); frame.castShadow = false;
    }
    mergeParts(still);
    return time => things.forEach((o,i) => { o.position.y = .74+.09*Math.sin(time*.9+i*1.7); o.rotation.y = time*.35+i; });
}
/** A gumball machine, rewired. */
export function emitterCover() {
    const g = new T.Group(); mesh(g,new T.CylinderGeometry(.42,.56,.5,28),paint.red,0,.25,0); mesh(g,new T.CylinderGeometry(.6,.62,.1,28),paint.dark,0,.05,0); for (const y of [.52,.62,.72]) { const r = mesh(g,new T.TorusGeometry(.36-(y-.52)*.4,.045,8,28),paint.brass,0,y,0); r.rotation.x = Math.PI/2; } mesh(g,new T.BoxGeometry(.2,.16,.1),paint.tin,0,.28,.5); mesh(g,new T.CylinderGeometry(.12,.3,.14,24),paint.tin,0,1.62,0); mergeParts(g);
    const globe = mesh(g,new T.SphereGeometry(.44,28,20),new T.MeshStandardMaterial({color:0xc6faff,transparent:true,opacity:.28,roughness:.05,depthWrite:false}),0,1.16,0,false); globe.renderOrder = 2;
    mesh(g,new T.IcosahedronGeometry(.2,1),glow(RAY,.9),0,1.16,0,false); return g;
}
function battery() {
    const g = new T.Group(), body = new T.Group(); g.add(body); mesh(body,new T.CylinderGeometry(.27,.27,.95,26),plain(0x25282e,.35),0,.6,0); mesh(body,new T.CylinderGeometry(.275,.275,.3,26),plain(0xe0a23a,.3,{metalness:.7}),0,.94,0); mesh(body,new T.CylinderGeometry(.11,.11,.09,18),paint.tin,0,1.12,0); mesh(body,new T.CylinderGeometry(.34,.38,.14,26),paint.dark,0,.07,0);
    const bolt = new T.Shape(); [[.05,.24],[-.12,-.03],[-.01,-.03],[-.05,-.24],[.12,.05],[.01,.05]].forEach(([x,y],i) => i ? bolt.lineTo(x,y) : bolt.moveTo(x,y)); for (const s of [0,1,2]) { const m = mesh(body,new T.ShapeGeometry(bolt),plain(0xffe07a,.4),Math.sin(s*TAU/3)*.283,.5,Math.cos(s*TAU/3)*.283,false); m.rotation.y = s*TAU/3; } mergeParts(body);
    const lamp = mesh(g,new T.SphereGeometry(.1,14,10),new T.MeshBasicMaterial({color:RAY}),0,1.24,0,false), ring = mesh(g,new T.RingGeometry(.42,.5,40).rotateX(-Math.PI/2),glow(RAY,.8),0,.03,0,false);
    return {root:g,body,lamp,ring};
}

const SEGMENTS = 40;
/** Sigils, relays, the beam and the well. Every warning has a shape and a movement of its own, not just a colour. */
export function bossEffects(scene,game) {
    const root = new T.Group(); scene.add(root); const runes = circle('#ffffff',false);
    const pads = [0,1,2].map(() => {
        const g = new T.Group(); root.add(g);
        const mark = mesh(g,new T.PlaneGeometry(1.9,1.9).rotateX(-Math.PI/2),glow(SPELL,.3,{map:runes}),0,.03,0,false);
        const shaft = mesh(g,new T.CylinderGeometry(.62,.72,2.6,28,1,true),glow(SPELL,.16),0,1.3,0,false), timer = mesh(g,new T.RingGeometry(.93,1,48).rotateX(-Math.PI/2),glow(0xffffff,.8),0,.045,0,false);
        const focus = new T.Group(); g.add(focus); const core = mesh(focus,new T.OctahedronGeometry(.2),new T.MeshBasicMaterial({color:0xeafff0}),0,0,0,false), cage = mesh(focus,new T.IcosahedronGeometry(.34,0),new T.MeshBasicMaterial({color:SPELL,wireframe:true}),0,0,0,false), aim = mesh(g,new T.TorusGeometry(.46,.022,6,36),new T.MeshBasicMaterial({color:0xffe27a}),0,.62,0,false);
        return {g,mark,shaft,timer,focus,core,cage,aim};
    });
    const relays = [battery(),battery()]; for (const r of relays) root.add(r.root);
    const wires = relays.map(() => mesh(root,new T.CylinderGeometry(.035,.035,1,6).rotateX(Math.PI/2).translate(0,0,.5),glow(RAY,.6),0,0,0,false));
    const shield = mesh(root,new T.IcosahedronGeometry(.95,1),glow(RAY,.28,{wireframe:true}),0,0,0,false), shell = mesh(shield,new T.SphereGeometry(.9,22,16),glow(RAY,.12),0,0,0,false);
    // The lane, its two edges, arrows running the way it will sweep, and the beam.
    const wedge = new T.BufferGeometry(); wedge.setAttribute('position',new T.BufferAttribute(new Float32Array((SEGMENTS+2)*3),3)); wedge.setIndex(Array.from({length:SEGMENTS},(_,i) => [0,i+1,i+2]).flat());
    const lane = mesh(root,wedge,new T.MeshBasicMaterial({color:WARN,transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide}),0,.028,0,false); lane.frustumCulled = false;
    const edgeLine = mesh(root,new T.PlaneGeometry(.09,1).rotateX(-Math.PI/2).translate(0,0,.5),new T.MeshBasicMaterial({color:0xffe27a,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}),0,.036,0,false);
    const chevron = new T.Shape(); [[-.16,-.26],[.12,0],[-.16,.26],[.02,.26],[.3,0],[.02,-.26]].forEach(([x,y],i) => i ? chevron.lineTo(x,y) : chevron.moveTo(x,y));
    const arrows = new T.InstancedMesh(new T.ShapeGeometry(chevron).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xfff0b0,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}),18); arrows.frustumCulled = false; root.add(arrows);
    const beam = new T.Group(); root.add(beam); const strip = mergeGeometries([new T.CylinderGeometry(.05,.05,1,8).rotateX(Math.PI/2).translate(0,0,.5)]);
    mesh(beam,strip,new T.MeshBasicMaterial({color:0xffffff}),0,.45,0,false); mesh(beam,new T.CylinderGeometry(.17,.17,1,12).rotateX(Math.PI/2).translate(0,0,.5),glow(RAY,.55),0,.45,0,false); mesh(beam,new T.PlaneGeometry(.55,1).rotateX(-Math.PI/2).translate(0,0,.5),glow(RAY,.5),0,.04,0,false);
    const well = new T.Group(); root.add(well); const swirl = picture(512,512,(c,w) => { c.translate(w/2,w/2); c.lineCap = 'round'; for (let k=0;k<5;k++) { c.rotate(TAU/5); for (let i=0;i<60;i++) { const u = i/60, a = u*4.2, r = 246*(1-u); c.strokeStyle = `rgba(255,255,255,${.12+.75*u})`; c.lineWidth = 3+9*u; c.beginPath(); c.moveTo(Math.cos(a)*r,Math.sin(a)*r); c.lineTo(Math.cos(a+.08)*r*.98,Math.sin(a+.08)*r*.98); c.stroke(); } } });
    const disc = mesh(well,new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),glow(0xb58cff,.8,{map:swirl}),0,.04,0,false), rim = mesh(well,new T.RingGeometry(.965,1,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xd8b8ff,transparent:true,opacity:.9,depthWrite:false}),0,.045,0,false), hole = mesh(well,new T.SphereGeometry(.26,20,14),new T.MeshBasicMaterial({color:0x0c0614}),0,.55,0,false), halo = mesh(well,new T.TorusGeometry(.36,.04,8,36),new T.MeshBasicMaterial({color:0xd8b8ff}),0,.55,0,false);
    const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0,1,0), at = new T.Vector3(), one = new T.Vector3(1,1,1); let drawn = null;
    return time => {
        const {boss,nodes,beam:b,field:f} = game; root.visible = !!boss && boss.kind !== 'champion'; if (!root.visible) return;
        const sigils = boss.kind === 'summoner';
        pads.forEach((p,i) => {
            const n = sigils ? nodes[i] : null; p.g.visible = !!n; if (!n) return; p.g.position.set(n.x,0,n.z);
            const on = n.live, left = n.t/3; p.mark.material.opacity = on ? .75+.2*Math.sin(time*9) : .22; p.mark.rotation.y = on ? time*1.4 : 0; p.shaft.visible = p.timer.visible = p.focus.visible = p.aim.visible = on; if (!on) return;
            p.shaft.material.opacity = .1+.2*(1-left); p.shaft.scale.y = .5+.5*(1-left); p.shaft.position.y = 1.3*p.shaft.scale.y; p.timer.scale.setScalar(Math.max(.05,left)*1.15);
            p.focus.position.y = .62+.06*Math.sin(time*4); p.focus.scale.setScalar((n.hp < n.full ? .82 : 1)*(1+.1*Math.sin(time*12))); p.cage.rotation.set(time*2,time*3,0); p.core.rotation.y = -time*4; p.aim.rotation.y = time*2.4;
        });
        relays.forEach((r,i) => {
            const n = sigils ? null : nodes[i]; r.root.visible = !!n; wires[i].visible = !!n?.live && !!boss.shield; if (!n) return;
            const dead = n.hp <= 0; r.root.position.set(n.x,0,n.z); r.body.rotation.z = dead ? (i ? -1 : 1)*.5 : n.live && n.hp < n.full ? .02*Math.sin(time*50)*(1-n.hp/n.full) : 0; r.lamp.visible = r.ring.visible = n.live; r.ring.scale.setScalar(1+.14*Math.sin(time*7)); r.lamp.scale.setScalar(1+.3*Math.max(0,Math.sin(time*7)));
            if (wires[i].visible) { const w = wires[i], d = Math.hypot(boss.x-n.x,boss.z-n.z); w.position.set(n.x,1.24,n.z); at.set(boss.x,.75,boss.z); w.lookAt(at); w.scale.set(1+.5*Math.sin(time*31+i),1+.5*Math.sin(time*31+i),Math.hypot(d,.5)); }
        });
        shield.visible = !!boss.shield; if (shield.visible) { shield.position.set(boss.x,.72,boss.z); shield.rotation.y = time*.7; shell.material.opacity = .1+.05*Math.sin(time*5); }
        lane.visible = edgeLine.visible = arrows.visible = !!b && b.phase !== 'sweep'; beam.visible = b?.phase === 'sweep';
        if (b) {
            if (drawn !== b) {
                drawn = b; const p = wedge.attributes.position; p.setXYZ(0,b.x,0,b.z);
                // Furniture throws a shadow in the lane, and the shadow is safe.
                for (let i=0;i<=SEGMENTS;i++) { const a = b.from+b.dir*b.arc*i/SEGMENTS, r = beamReach(game,a); p.setXYZ(i+1,b.x+Math.sin(a)*r,0,b.z+Math.cos(a)*r); } p.needsUpdate = true;
            }
            const locked = b.phase === 'lock'; lane.material.opacity = locked ? .46+.16*Math.sin(time*34) : .32; edgeLine.position.set(b.x,.036,b.z); edgeLine.rotation.y = b.from; edgeLine.scale.set(locked ? 3 : 1.4,1,beamReach(game,b.from));
            for (let i=0;i<18;i++) { const u = ((i%6)/6+time*(locked ? 1.1 : .55))%1, a = b.from+b.dir*b.arc*u, r = 2.2+Math.floor(i/6)*1.9; at.set(b.x+Math.sin(a)*r,.05,b.z+Math.cos(a)*r); q.setFromAxisAngle(up,a+(b.dir < 0 ? Math.PI : 0)); one.setScalar(r > beamReach(game,a) ? .001 : .75+.25*Math.sin(u*Math.PI)); arrows.setMatrixAt(i,m.compose(at,q,one)); } arrows.instanceMatrix.needsUpdate = true;
            beam.position.set(b.x,0,b.z); beam.rotation.y = b.angle; const wide = 1+.2*Math.sin(time*60); beam.scale.set(wide,1,beamReach(game,b.angle));
        }
        well.visible = !!f; if (f) { const warm = Math.min(1,f.t/f.warm), s = f.r*(.35+.65*warm); well.position.set(f.x,0,f.z); disc.visible = warm === 1; disc.scale.setScalar(s); disc.rotation.y = time*3.2; rim.scale.setScalar(s); rim.material.opacity = warm < 1 ? .5+.4*Math.sin(time*24) : .9; hole.scale.setScalar(warm*(1+.06*Math.sin(time*13))); halo.rotation.set(time*2,time*3,0); }
    };
}
