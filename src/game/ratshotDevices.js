import * as T from 'three';
import {mesh,picture} from './ratshotProps.js';
import {ELITE,cherryBomb,decorate,tinTurret,wear} from './ratshotGear.js';

const TAU = Math.PI*2, light = (color,opacity = 1) => new T.MeshBasicMaterial({color,transparent:opacity < 1,opacity,depthWrite:false});

// The same dark buttons as the warning mark, with one picture for every kind of trouble.
const ICON = {
    enraged(c) { c.moveTo(48,14); c.bezierCurveTo(50,34,74,40,70,62); c.bezierCurveTo(68,78,56,84,48,84); c.bezierCurveTo(36,84,26,76,26,60); c.bezierCurveTo(26,50,34,46,36,36); c.bezierCurveTo(42,40,42,46,42,50); c.bezierCurveTo(50,42,50,28,48,14); },
    armored(c) { c.moveTo(48,16); c.lineTo(76,26); c.bezierCurveTo(76,56,68,72,48,84); c.bezierCurveTo(28,72,20,56,20,26); c.closePath(); },
    volatile(c) { c.arc(44,56,24,0,TAU); c.moveTo(56,34); c.lineTo(64,22); c.lineTo(80,18); c.lineTo(74,28); c.lineTo(66,30); c.lineTo(62,40); },
    vampiric(c) { c.moveTo(18,34); c.quadraticCurveTo(48,20,78,34); c.quadraticCurveTo(48,48,18,34); c.moveTo(28,42); c.lineTo(36,74); c.lineTo(44,45); c.moveTo(52,45); c.lineTo(60,74); c.lineTo(68,42); },
    electric(c) { c.moveTo(56,12); c.lineTo(26,54); c.lineTo(45,54); c.lineTo(38,86); c.lineTo(70,40); c.lineTo(51,40); c.closePath(); },
    commander(c) { for (let i=0;i<10;i++) { const a = -Math.PI/2+i*TAU/10, r = i%2 ? 15 : 36; c.lineTo(48+Math.cos(a)*r,49+Math.sin(a)*r); } c.closePath(); },
    duplicating(c) { for (const [x,y,r] of [[34,58,17],[22,40,9],[46,40,9]]) { c.moveTo(x+r,y); c.arc(x,y,r,0,TAU); } for (const [x,y,r] of [[66,50,12],[58,35,6.5],[75,35,6.5]]) { c.moveTo(x+r,y); c.arc(x,y,r,0,TAU); } }
};
const badges = new Map(), feet = new Map();
const button = mod => { if (!badges.has(mod)) badges.set(mod,new T.SpriteMaterial({transparent:true,depthTest:false,map:picture(96,96,c => { const color = '#'+ELITE[mod].toString(16).padStart(6,'0'); c.fillStyle = '#21150eed'; c.beginPath(); c.arc(48,48,44,0,TAU); c.fill(); c.strokeStyle = color; c.lineWidth = 5; c.stroke(); c.fillStyle = color; c.beginPath(); ICON[mod](c); c.fill(); })})); return badges.get(mod); };
const foot = mod => { if (!feet.has(mod)) feet.set(mod,light(ELITE[mod],.85)); return feet.get(mod); };

/** Dress an elite in its trouble, and keep everybody's gear moving. */
export function insignia(a,r,time,game) {
    const mod = r.hp > 0 ? r.mod : null;
    if (a.mod !== mod && (mod || a.mod)) { decorate(a,mod); a.mod = mod; }
    wear(a,r,time,game);
    a.plainFoot ??= a.foot.material; a.foot.material = mod ? foot(mod) : a.plainFoot; a.foot.scale.setScalar(mod ? 1.18 : 1);
    if (!mod) { if (a.badge) a.badge.visible = a.reach.visible = false; return; }
    if (!a.badge) {
        a.badge = new T.Sprite(button(mod)); a.badge.renderOrder = 4; a.root.add(a.badge);
        a.reach = mesh(a.root,new T.RingGeometry(3.94,4,72).rotateX(-Math.PI/2),light(ELITE.commander,.28),0,.03,0,false);
    }
    a.badge.material = button(mod); a.badge.visible = true; a.reach.visible = mod === 'commander';
    a.badge.position.y = a.perch*a.size+(mod === 'commander' ? .6 : .34)+.02*Math.sin(time*3);
    a.badge.scale.setScalar(.25*(mod === 'enraged' && r.hp < r.full/2 ? 1.12+.14*Math.sin(time*18) : 1));
}

const SPAN = 1.6, tape = () => picture(256,256,(c,w) => {
    // A soup tin label that has been through the wash.
    c.fillStyle = '#c8352b'; c.fillRect(0,0,w,w); c.fillStyle = '#f7e6c2'; c.fillRect(0,w*.5,w,w*.5); c.fillStyle = '#e2ab45'; c.fillRect(0,w*.47,w,w*.06); c.fillRect(0,0,w,8); c.fillRect(0,w-8,w,8);
    c.font = '600 54px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff1cf'; for (const x of [64,192]) c.fillText('CHEESE',x,88,112); c.fillStyle = '#a02a22'; for (const x of [64,192]) { c.beginPath(); c.moveTo(x-34,214); c.lineTo(x+36,214); c.lineTo(x+36,184); c.lineTo(x-34,206); c.fill(); }
});
/** Where something is about to go off: a filled circle, its edge, and a ring that closes in on it. */
function danger(scene) {
    const root = new T.Group(); scene.add(root);
    const flat = geo => geo.rotateX(-Math.PI/2), fill = mesh(root,flat(new T.CircleGeometry(1,48)),light(0xffffff,.16),0,.03,0,false), edge = mesh(root,flat(new T.RingGeometry(.955,1,56)),light(0xffffff,.95),0,.04,0,false), timer = mesh(root,flat(new T.RingGeometry(.93,1,48)),light(0xffffff,.6),0,.045,0,false);
    return {root,fill,edge,timer};
}
export function devices(scene,g) {
    const mines = [], guns = [], sheet = tape(); let time = 0, last = performance.now();
    return () => {
        const now = performance.now(); time += Math.min(.05,(now-last)/1000); last = now;
        for (const m of mines) m.root.visible = false;
        for (const t of guns) t.root.visible = false;
        g.bombs.forEach((b,i) => {
            if (!mines[i]) { const m = mines[i] = danger(scene); m.bomb = cherryBomb(); m.bomb.scale.setScalar(SPAN); m.root.add(m.bomb); }
            const {root,fill,edge,timer,bomb} = mines[i], left = b.t/b.total, color = b.type === 'electric' ? ELITE.electric : b.type === 'volatile' ? ELITE.volatile : 0xff4a2a;
            root.visible = true; root.position.set(b.x,0,b.z);
            for (const m of [fill,edge,timer]) m.material.color.setHex(color);
            fill.scale.setScalar(b.radius); edge.scale.setScalar(b.radius); timer.scale.setScalar(b.radius*left);
            fill.material.opacity = .12+.2*(1-left)+(left < .35 ? .1*Math.sin(b.t*40) : 0);
            bomb.visible = b.type === 'grenade'; if (!bomb.visible) return;
            const u = Math.max(0,1-(b.total-b.t)/.85), throb = u ? 1 : 1+.1*Math.max(0,Math.sin(b.t*30));
            bomb.position.set((b.from.x-b.x)*u,.3+.2*u+9*u*(1-u),(b.from.z-b.z)*u); bomb.rotation.set(7*u,0,u ? 0 : .35); bomb.scale.setScalar(SPAN*throb);
        });
        g.turrets.forEach((t,i) => {
            if (!guns[i]) { const toy = tinTurret(sheet); guns[i] = toy; toy.laser = mesh(toy.root,new T.BoxGeometry(.022,.018,1).translate(0,0,.5),light(0xff3e22,.8),0,.54,.5,false); scene.add(toy.root); }
            const {root,top,key,laser} = guns[i];
            if (guns[i].owner !== t) { guns[i].owner = t; guns[i].age = 0; } guns[i].age = Math.min(1,guns[i].age+.06);
            root.visible = true; root.position.set(t.x,0,t.z); root.rotation.y = t.yaw; root.scale.setScalar(guns[i].age*(1+.35*Math.sin(guns[i].age*Math.PI)));
            // The key winds while it takes aim. The tin sags when it has been hit.
            key.rotation.z = time*(t.lock ? 14 : 2); top.rotation.z = (3-t.hp)*.13; top.rotation.x = t.lock ? .05*Math.sin(time*50) : 0;
            laser.visible = !!t.lock; if (t.lock) laser.scale.z = Math.max(.1,Math.hypot(t.lock.x-t.x,t.lock.z-t.z)-.5);
        });
    };
}
