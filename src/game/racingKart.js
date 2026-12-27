import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeParts} from '../core/mergeParts.js';
import {textured} from '../systems/surfaces.js';
import {ringLight} from './ringLight.js';
import {mesh,paint,picture,plain} from './ratshotProps.js';

const tube = (r,l,top = r,sides = 24) => new T.CylinderGeometry(top,r,l,sides), box = (w,h,d,soft = .02) => new RoundedBoxGeometry(w,h,d,2,Math.min(soft,w*.4,h*.4,d*.4));
const kept = new Map(), once = (key,make) => { if (!kept.has(key)) kept.set(key,make()); return kept.get(key); };
const coat = color => once('coat'+color,() => plain(color,.45)), lamp = () => once('lamp',() => new T.MeshBasicMaterial({color:0xfff0b8}));
const flat = (geometry,axis = 'z') => axis === 'z' ? geometry.rotateZ(Math.PI/2) : geometry.rotateX(Math.PI/2);

/** Bottle caps with a crimped edge, buttons or plain rollers. */
function cap(r,w,material,hub = paint.red) {
    const spin = new T.Group(), tread = new T.CylinderGeometry(r,r,w,42), p = tread.attributes.position;
    for (let i=0;i<p.count;i++) { const k = Math.hypot(p.getX(i),p.getZ(i)) > r*.6 ? 1+.05*Math.sin(Math.atan2(p.getZ(i),p.getX(i))*14) : 1; p.setX(i,p.getX(i)*k); p.setZ(i,p.getZ(i)*k); }
    tread.computeVertexNormals(); mesh(spin,flat(tread),material); mesh(spin,flat(tube(r*.44,w*1.3)),hub);
    return spin;
}
function lamps(shell,x,y,z) { for (const s of [-1,1]) { mesh(shell,flat(tube(.055,.1,.075),'x'),paint.brass,s*x,y,z); mesh(shell,new T.CircleGeometry(.062,16),lamp(),s*x,y,z+.054,false); } }

/** The label on the side of the tin: a racing number and a fish swimming ahead of it. */
const label = (color,number) => once('label'+color+number,() => plain(0xffffff,.45,{metalness:.25,map:picture(512,128,(c,w,h) => {
    c.fillStyle = '#'+color.toString(16).padStart(6,'0'); c.fillRect(0,0,w,h);
    c.fillStyle = '#f6dfa6'; c.fillRect(0,13,w,6); c.fillRect(0,h-19,w,6); c.beginPath(); c.arc(w*.3,h/2,41,0,7); c.fill();
    c.fillStyle = '#26170e'; c.font = '700 65px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(number,w*.3,h/2+4);
    c.fillStyle = '#a9cbd6'; c.beginPath(); c.ellipse(w*.66,h/2,75,22,0,0,7); c.fill(); c.beginPath(); c.moveTo(w*.66-65,h/2); c.lineTo(w*.66-102,h/2-26); c.lineTo(w*.66-102,h/2+26); c.fill();
    c.fillStyle = '#26170e'; c.beginPath(); c.arc(w*.66+52,h/2-5,5,0,7); c.fill();
})}));

// Every builder fills `shell`, which becomes one piece, and tells where the wheels, the seat and the exhausts are.
const BUILD = {
    /** A sardine tin on four bottle caps. The lid is rolled back into a wing and the key still sticks in it. */
    sardine(shell,color,number) {
        const body = coat(color), side = label(color,number);
        for (const s of [-1,1]) {
            mesh(shell,new T.PlaneGeometry(1.12,.27),side,s*.361,.29,0).rotation.y = s*Math.PI/2;
            mesh(shell,box(.03,.27,1.14),paint.tin,s*.342,.29,0); mesh(shell,flat(tube(.022,1.02),'x'),paint.tin,s*.35,.43,0);
            mesh(shell,new T.BoxGeometry(.03,.16,.05),paint.tin,s*.27,.47,-.62).rotation.x = -.35; mesh(shell,flat(tube(.045,.26,.055),'x'),paint.dark,s*.2,.24,-.68);
        }
        for (const z of [-1,1]) { mesh(shell,box(.7,.27,.04),body,0,.29,z*.57); mesh(shell,flat(tube(.022,.62)),paint.tin,0,.43,z*.575); }
        mesh(shell,box(.7,.05,1.16),paint.tin,0,.165,0); mesh(shell,box(.6,.13,.26,.05),body,0,.235,.68).rotation.x = .16; mesh(shell,flat(tube(.035,.76)),paint.brass,0,.16,.82); lamps(shell,.25,.35,.68);
        mesh(shell,box(.84,.03,.26),paint.tin,0,.55,-.72).rotation.x = -.16; mesh(shell,flat(tube(.06,.84)),paint.tin,0,.575,-.85);
        mesh(shell,new T.TorusGeometry(.075,.018,8,18),paint.brass,.52,.575,-.85).rotation.y = Math.PI/2; mesh(shell,flat(tube(.016,.12)),paint.brass,.45,.575,-.85);
        return {seat:.34,wheels:[.17,.1,.41,.4,paint.brass,paint.dark]};
    },
    /** A shopping cart that got away. */
    cart(shell,color) {
        const wire = paint.tin, body = coat(color), bar = (a,b,r = .012) => { const from = new T.Vector3(...a), to = new T.Vector3(...b), m = mesh(shell,tube(r,from.distanceTo(to),r,6),wire); m.position.lerpVectors(from,to,.5); m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.sub(from).normalize()); };
        const low = [.27,.32,.5], high = [.37,.78,.66];
        for (const y of [0,.33,.66,1]) { const [w,h,d] = low.map((v,i) => v+(high[i]-v)*y), r = y === 1 ? .022 : .011; for (const s of [-1,1]) { bar([s*w,h,-d],[s*w,h,d],r); bar([-w,h,s*d],[w,h,s*d],r); } }
        for (let i=0;i<=8;i++) { const k = i/4-1; for (const s of [-1,1]) bar([s*low[0],low[1],k*low[2]],[s*high[0],high[1],k*high[2]]); if (i%2 === 0) for (const s of [-1,1]) bar([k*low[0],low[1],s*low[2]],[k*high[0],high[1],s*high[2]]); bar([k*low[0],low[1],-low[2]],[k*low[0],low[1],low[2]]); }
        for (const s of [-1,1]) { bar([s*.37,.78,-.66],[s*.37,.95,-.82],.02); bar([s*.3,.16,-.46],[s*.3,.16,.5],.026); bar([s*.3,.16,-.46],[s*.27,.32,-.5],.02); bar([s*.3,.16,.5],[s*.27,.32,.5],.02); }
        mesh(shell,flat(tube(.04,.8)),body,0,.95,-.82); mesh(shell,box(.5,.16,.03),body,0,.62,.62).rotation.x = .2;
        return {seat:.36,wheels:[.12,.07,.33,.44,paint.black,paint.black],exhaust:.2};
    },
    /** A cardboard box with ambitions. The windows are drawn on. */
    cruiser(shell,color) {
        const card = once('cardboard',() => plain(0xc99a63,.95)), body = coat(color), art = once('window',() => plain(0xffffff,.95,{map:picture(256,128,(c,w,h) => {
            c.fillStyle = '#c99a63'; c.fillRect(0,0,w,h); c.strokeStyle = '#3a2616'; c.lineWidth = 6; c.strokeRect(26,20,86,56); c.strokeRect(128,20,86,56); c.beginPath(); c.moveTo(40,64); c.lineTo(70,30); c.moveTo(142,64); c.lineTo(172,30); c.stroke();
            c.fillStyle = '#f07f2e'; c.beginPath(); c.moveTo(8,122); c.quadraticCurveTo(60,84,110,108); c.quadraticCurveTo(150,84,248,96); c.quadraticCurveTo(170,110,150,122); c.fill();
        })}));
        for (const s of [-1,1]) { mesh(shell,box(.03,.4,1.2),card,s*.36,.36,0); mesh(shell,new T.PlaneGeometry(1.16,.38),art,s*.377,.36,0).rotation.y = s*Math.PI/2; mesh(shell,new T.BoxGeometry(.2,.02,1.05),card,s*.46,.57,0).rotation.z = -s*.45; }
        mesh(shell,box(.72,.4,.03),card,0,.36,-.6); mesh(shell,box(.72,.34,.03),card,0,.33,.6); mesh(shell,box(.72,.04,1.2),card,0,.17,0); mesh(shell,new T.BoxGeometry(.66,.02,.24),card,0,.6,-.7).rotation.x = .5;
        mesh(shell,box(.74,.07,1.22),body,0,.26,0); lamps(shell,.24,.38,.62); for (const s of [-1,1]) mesh(shell,flat(tube(.05,.24),'x'),paint.white,s*.2,.25,-.7);
        return {seat:.36,wheels:[.17,.07,.41,.4,card,card]};
    },
    /** Seven plies of maple and no brakes. */
    skateboard(shell,color) {
        const deck = textured('wood',0xe0b27a), grip = plain(0x2a2628,.95), shape = new T.Shape(); shape.absarc(0,.5,.3,0,Math.PI); shape.absarc(0,-.5,.3,Math.PI,Math.PI*2);
        const board = (y,h,k,m) => { const g = new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:14}); g.rotateX(-Math.PI/2); g.scale(k,1,k); const p = g.attributes.position; for (let i=0;i<p.count;i++) { const z = Math.abs(p.getZ(i)); if (z > .52) p.setY(i,p.getY(i)+(z-.52)**2*1.8); } g.computeVertexNormals(); mesh(shell,g,m,0,y,0); };
        board(.2,.03,1.05,coat(color)); board(.23,.025,1.04,deck); board(.256,.006,1,grip);
        for (const z of [-.42,.42]) { mesh(shell,flat(tube(.03,.56)),paint.tin,0,.12,z); mesh(shell,box(.16,.09,.2),paint.tin,0,.17,z); }
        for (const s of [-1,1]) mesh(shell,flat(tube(.05,.34),'x'),paint.red,s*.12,.13,-.72);
        return {seat:.27,wheels:[.095,.13,.31,.42,coat(0xf4ecd9),coat(0xf4ecd9)],exhaust:.12};
    },
    /** It was only supposed to clean. Now it has a number. */
    roomba(shell,color) {
        const shellMat = plain(0x3a3f45,.35,{metalness:.4,envMap:ringLight(),envMapIntensity:.8}), body = coat(color);
        mesh(shell,new T.LatheGeometry([[0,.1],[.5,.1],[.55,.15],[.55,.3],[.5,.36],[.3,.38],[0,.38]].map(([x,y]) => new T.Vector2(x,y)),44),shellMat); mesh(shell,flat(new T.TorusGeometry(.36,.035,10,40),'x'),body,0,.385,0);
        const bumper = mesh(shell,new T.TorusGeometry(.565,.05,10,30,Math.PI),body,0,.21,0); bumper.rotation.x = Math.PI/2; mesh(shell,new T.CylinderGeometry(.06,.06,.03,18),lamp(),0,.39,.44); lamps(shell,.2,.24,.54);
        for (const s of [-1,1]) mesh(shell,flat(tube(.05,.2),'x'),paint.dark,s*.18,.22,-.58);
        return {seat:.39,wheels:[.1,.09,.4,.3,paint.black,paint.black],exhaust:.22};
    },
    /** Won on all six circuits and polished ever since. */
    cheese(shell) {
        const gold = once('gold',() => new T.MeshStandardMaterial({color:0xffc53a,roughness:.22,metalness:.75,envMap:ringLight(),envMapIntensity:2.2})), hole = once('hole',() => plain(0xc98518,.6)), shape = new T.Shape();
        shape.moveTo(-.68,0); shape.lineTo(.74,0); shape.lineTo(.74,.1); shape.lineTo(-.2,.34); shape.lineTo(-.68,.42); shape.closePath();
        const g = new T.ExtrudeGeometry(shape,{depth:.68,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2}); g.translate(0,0,-.34); g.rotateY(-Math.PI/2); mesh(shell,g,gold,0,.14,0);
        for (const [x,y,z,r] of [[.375,.27,-.35,.07],[.375,.24,.05,.05],[.375,.36,-.08,.04],[-.375,.25,-.2,.08],[-.375,.24,.3,.045],[.12,.4,.32,.06],[-.18,.36,.48,.05]]) mesh(shell,new T.SphereGeometry(r,14,10),hole,x,y,z,false);
        mesh(shell,box(.6,.2,.6),hole,0,.42,-.16); mesh(shell,box(.86,.03,.24),gold,0,.78,-.62).rotation.x = -.2; for (const s of [-1,1]) { mesh(shell,tube(.02,.26),gold,s*.3,.66,-.6); mesh(shell,flat(tube(.055,.24),'x'),paint.brass,s*.2,.26,-.74); } lamps(shell,.24,.3,.72);
        return {seat:.42,wheels:[.18,.12,.43,.42,gold,gold]};
    }
};

/** A vehicle that faces +z: `body` leans, `seat` carries the driver, `wheels` turn and `flames` burn behind it. */
export function buildKart(kind = 'sardine',{color = 0xc8452f,number = '9'} = {}) {
    const root = new T.Group(), body = new T.Group(), shell = new T.Group(), wheels = []; root.add(body); body.add(shell);
    const {seat:high,wheels:[r,w,x,z,front,back],exhaust = .24} = (BUILD[kind] ?? BUILD.sardine)(shell,color,number);
    mergeParts(shell); shell.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    for (const [s,t] of [[-1,1],[1,1],[-1,-1],[1,-1]]) { const hub = new T.Group(), spin = mergeParts(cap(r,w,t > 0 ? front : back,coat(color))); hub.position.set(s*x,r,t*z); hub.add(spin); body.add(hub); spin.traverse(o => { o.castShadow = true; }); wheels.push({hub,spin,front:t > 0}); }
    const seat = new T.Group(); seat.position.set(0,high,-.04); seat.scale.setScalar(1.25); body.add(seat);
    const jet = once('jet',() => new T.ConeGeometry(.075,.6,10).rotateX(-Math.PI/2).translate(0,0,-.3)), fire = once('fire',() => new T.MeshBasicMaterial({color:0x8fe8ff,transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending}));
    const flames = [-1,1].map(s => { const f = mesh(body,jet,fire,s*.2,exhaust,-.8,false); f.visible = false; return f; });
    return {kind,root,body,seat,wheels,flames,radius:r};
}

/** The cup of the Underground Grand Prix: a thimble on a cotton reel. */
export function raceCup() {
    const g = new T.Group(), gold = new T.MeshStandardMaterial({color:0xffc53a,roughness:.2,metalness:.85,envMap:ringLight(),envMapIntensity:2.4});
    mesh(g,tube(.2,.1),paint.wood,0,.05,0); mesh(g,tube(.13,.06),gold,0,.13,0); mesh(g,tube(.03,.12),gold,0,.21,0);
    mesh(g,new T.LatheGeometry([[0,.26],[.1,.27],[.17,.34],[.2,.46],[.215,.6],[.195,.6],[.18,.47],[.14,.36],[0,.31]].map(([x,y]) => new T.Vector2(x,y)),32),gold);
    for (const s of [-1,1]) mesh(g,new T.TorusGeometry(.09,.02,8,20),gold,s*.24,.46,0);
    return mergeParts(g);
}
