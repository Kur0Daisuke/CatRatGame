import * as T from 'three';
import {Kit,storeMaterials,dice} from './heistProps.js';

// Scrapyard science: the storeroom's iron and brass, wired up to things that glow.
const TAU = Math.PI*2;
export const COLORS = {teal:0x63ffe0,red:0xff3a2e,amber:0xffc04d,green:0x7dff72,violet:0xb58cff};
export const MARKS = [
    {symbol:'▲',color:'#ffc04d'}, {symbol:'●',color:'#63d8ff'}, {symbol:'■',color:'#ff8ad0'}
];

export const glow = (color,opacity = 1) => new T.MeshBasicMaterial({color,transparent:opacity < 1,opacity,depthWrite:opacity === 1,
    blending:opacity < 1 ? T.AdditiveBlending : T.NormalBlending});

function part(group,geometry,material,x = 0,y = 0,z = 0) {
    const mesh = new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
}

/** Riveted deck plates with worn seams. */
export function deck() {
    const canvas = document.createElement('canvas'), r = dice(9);
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#8b999b'; ctx.fillRect(0,0,512,512);
    for (const [x,y] of [[0,0],[256,0],[0,256],[256,256]]) {
        const v = Math.round(r(126,150));
        ctx.fillStyle = `rgb(${v-8},${v+5},${v+6})`; ctx.fillRect(x+3,y+3,250,250);
        for (let i=0;i<90;i++) {
            ctx.fillStyle = r() < .5 ? '#ffffff12' : '#1c100a1c';
            ctx.fillRect(x+r(6,220),y+r(6,246),r(6,60),r(.6,2));
        }
        const rust = ctx.createRadialGradient(x+r(40,210),y+r(40,210),4,x+128,y+128,r(80,130));
        rust.addColorStop(0,'#7a42202e'); rust.addColorStop(1,'#7a422000');
        ctx.fillStyle = rust; ctx.fillRect(x,y,256,256);
        ctx.strokeStyle = '#1d2628'; ctx.lineWidth = 5; ctx.strokeRect(x+2,y+2,252,252);
        ctx.strokeStyle = '#d7e6e330'; ctx.lineWidth = 2; ctx.strokeRect(x+7,y+7,242,242);
        for (const a of [18,238]) for (const b of [18,128,238]) {
            ctx.fillStyle = '#2b3638'; ctx.beginPath(); ctx.arc(x+a,y+b,5,0,TAU); ctx.fill();
            ctx.fillStyle = '#d2dedb'; ctx.beginPath(); ctx.arc(x+a-1,y+b-1,2.6,0,TAU); ctx.fill();
        }
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    return new T.MeshStandardMaterial({map,roughness:.68,metalness:.18,vertexColors:true});
}

/** Outer wall: footing, riveted sheets and a run of pipes. */
export function labWall(w,d,seed) {
    const kit = new Kit(seed,{ground:.5}), side = w > d, length = side ? w : d;
    const place = (material,q,y,out,size,h,depth,options) => side ? kit.box(material,q,y,out,size,h,depth,options) : kit.box(material,out,y,q,depth,h,size,options);
    place('floor',0,.09,0,length,.18,.44,{soft:.03});
    const sheets = Math.round(length/1.5), size = length/sheets;
    for (let i=0;i<sheets;i++) {
        const q = -length/2+(i+.5)*size;
        place('iron',q,.86,0,size-.03,1.5,.3,{soft:.015,tone:kit.random(.95,1.3)});
        for (const s of [-1,1]) for (const y of [.26,.86,1.46]) for (const e of [-1,1]) {
            const a = q+s*(size/2-.09), b = e*.158;
            kit.rivet(side ? a : b,y,side ? b : a,.02);
        }
    }
    for (const s of [-1,1]) {
        const lie = side ? {rz:Math.PI/2} : {rx:Math.PI/2};
        kit.rod('brass',side ? 0 : s*.2,1.24,side ? s*.2 : 0,.045,length-.3,lie);
        kit.rod('iron',side ? 0 : s*.2,1.4,side ? s*.2 : 0,.03,length-.3,lie);
    }
    place('beam',0,1.7,0,length+.1,.16,.5,{soft:.03});
    return kit.build();
}

/** Inner partition with a light strip along the top. */
export function partition(w,d,seed,strip) {
    const kit = new Kit(seed,{ground:.6}), side = w > d, length = side ? w : d;
    kit.box('iron',0,.62,0,w,1.24,d,{soft:.02,tone:1.2});
    kit.box('steel',0,.08,0,w+.05,.16,d+.05,{soft:.015});
    const ribs = Math.max(2,Math.round(length/.8)+1);
    for (let i=0;i<ribs;i++) {
        const q = -length/2+.06+i*(length-.12)/(ribs-1);
        kit.box('steel',side ? q : 0,.64,side ? 0 : q,side ? .09 : w+.04,1.2,side ? d+.04 : .09,{soft:.008});
    }
    const group = kit.build();
    part(group,new T.BoxGeometry(side ? w-.06 : .08,.05,side ? .08 : d-.06),strip,0,1.27,0);
    return group;
}

/** Shelf of humming specimen jars. */
export function jarRack(w,d,seed) {
    const kit = new Kit(seed), r = kit.random, group = new T.Group();
    for (const x of [-w/2+.05,w/2-.05]) for (const z of [-d/2+.05,d/2-.05]) kit.box('steel',x,.66,z,.07,1.32,.07,{soft:.008});
    kit.box('iron',0,.62,0,w-.12,1.16,.04);
    for (const y of [.14,.56,.98]) kit.box('iron',0,y,0,w,.05,d,{soft:.008,tone:1.2});
    const liquids = [glow(0x4de0b0),glow(0x9a7bff),glow(0xd7e35c)];
    for (const y of [.165,.585,1.005]) for (let i=0;i<5;i++) for (const s of [-1,1]) {
        if (r() < .24) continue;
        const x = -w/2+.2+i*(w-.4)/4+r(-.03,.03), h = r(.14,.24), z = s*d*.27;
        part(group,new T.CylinderGeometry(.058,.058,h,10),liquids[Math.floor(r()*3)],x,y+h/2+.02,z);
        kit.rod('brass',x,y+h+.035,z,.062,.03,{sides:10});
        kit.rod('steel',x,y+.01,z,.066,.025,{sides:10});
    }
    group.add(kit.build());
    return group;
}

/** Control desk. The screens share one animated texture. */
export function controlDesk(w,d,seed,screen) {
    const kit = new Kit(seed), r = kit.random, group = new T.Group();
    kit.box('iron',0,.32,0,w,.64,d,{soft:.03,tone:1.15});
    kit.box('steel',0,.66,.02,w+.06,.05,d+.06,{soft:.014});
    for (const x of [-w*.3,0,w*.3]) {
        kit.box('iron',x,.92,-d*.2,.56,.42,.12,{soft:.02,rx:-.42});
        const face = part(group,new T.PlaneGeometry(.47,.32),screen,x,.945,-d*.2+.065);
        face.rotation.x = -.42;
    }
    const lights = [glow(COLORS.red),glow(COLORS.amber),glow(COLORS.green)];
    for (let i=0;i<14;i++) part(group,new T.CylinderGeometry(.022,.022,.02,8),lights[Math.floor(r()*3)],r(-w*.45,w*.45),.7,r(d*.12,d*.4));
    for (const x of [-w*.4,w*.42]) { kit.rod('steel',x,.76,d*.2,.014,.2,{rz:.35}); kit.add('redWax',new T.SphereGeometry(.035,10,8),x-.035,.86,d*.2); }
    group.add(kit.build());
    return group;
}

/** Drawing for the desk screens. */
export function scope() {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 88;
    const ctx = canvas.getContext('2d'), map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    let last = -1;
    return {material:new T.MeshBasicMaterial({map}),draw(time,state) {
        const frame = Math.floor(time*8);
        if (frame === last) return;
        last = frame;
        const color = state === 'red' ? '#ff5a48' : '#62ffd0';
        ctx.fillStyle = state === 'off' ? '#050a0a' : state === 'red' ? '#2b0805' : '#04211d'; ctx.fillRect(0,0,128,88);
        if (state !== 'off') {
            ctx.strokeStyle = color+'33'; ctx.lineWidth = 1;
            for (let i=0;i<=128;i+=16) { ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i,88); ctx.moveTo(0,i); ctx.lineTo(128,i); ctx.stroke(); }
            ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.beginPath();
            for (let x=0;x<=128;x+=3) ctx.lineTo(x,44+Math.sin(x*.1+time*5)*(state === 'red' ? 30 : 17)*Math.sin(x*.031+time));
            ctx.stroke();
        }
        map.needsUpdate = true;
    }};
}

/** Generator or coolant pump. `lamp` shows whether it still runs. */
export function machine(kind,seed) {
    const kit = new Kit(seed), group = new T.Group(), lamp = glow(COLORS.green);
    kit.box('iron',0,.1,0,.9,.2,.9,{soft:.02});
    kit.box('iron',0,.42,0,.7,.5,.72,{soft:.04,tone:1.25});
    for (const x of [-.28,0,.28]) kit.box('steel',x,.42,.37,.13,.36,.03,{soft:.01});
    const spinner = new T.Group();
    spinner.position.y = .7;
    if (kind === 'valve') {
        kit.rod('brass',0,.76,0,.05,.22);
        for (const s of [-1,1]) { kit.rod('brass',s*.4,.5,0,.06,.7,{}); kit.add('brass',new T.TorusGeometry(.08,.025,6,14),s*.4,.86,0,Math.PI/2); }
        const wheel = new Kit(seed+1,{ground:1});
        wheel.add('redWax',new T.TorusGeometry(.23,.035,8,24),0,.2,0,Math.PI/2);
        for (let i=0;i<3;i++) wheel.rod('redWax',0,.2,0,.018,.44,{rz:Math.PI/2,ry:i*Math.PI/3});
        spinner.add(wheel.build());
    } else {
        for (const s of [-1,1]) {
            kit.rod('steel',s*.23,.86,0,.05,.4);
            for (let i=0;i<4;i++) kit.add('brass',new T.TorusGeometry(.095,.022,6,16),s*.23,.74+i*.085,0,Math.PI/2);
        }
        const fan = new Kit(seed+1,{ground:1});
        fan.rod('steel',0,.06,0,.07,.12);
        for (let i=0;i<4;i++) fan.box('brass',Math.sin(i*TAU/4)*.13,.09,Math.cos(i*TAU/4)*.13,.07,.015,.2,{ry:i*TAU/4,rx:.3});
        spinner.add(fan.build());
    }
    group.add(kit.build(),spinner);
    part(group,new T.SphereGeometry(.07,14,10),lamp,0,.74,.3);
    return {group,spinner,lamp};
}

/** Breaker cabinet for the cameras and lasers. */
export function breaker() {
    const kit = new Kit(301), group = new T.Group(), lamp = glow(COLORS.green), lever = new T.Group();
    kit.box('iron',0,.62,0,.5,1.24,.96,{soft:.03,tone:1.25});
    kit.box('steel',.26,.68,0,.03,.8,.74,{soft:.01});
    for (let i=0;i<5;i++) kit.box('brass',.285,.42+i*.06,-.2,.02,.03,.24,{soft:.004});
    const handle = new Kit(302,{ground:1});
    handle.rod('steel',.08,.13,0,.024,.28);
    handle.rod('redWax',.08,.28,0,.045,.18,{rx:Math.PI/2});
    lever.position.set(.24,.66,.14);
    lever.add(handle.build());
    group.add(kit.build(),lever);
    part(group,new T.SphereGeometry(.06,12,10),lamp,.28,1,-.14);
    return {group,lever,lamp};
}

/** Glass reactor column with a glowing heart. */
export function reactor() {
    const kit = new Kit(311), group = new T.Group();
    kit.box('iron',0,.14,0,1.6,.28,1.1,{soft:.03,tone:1.15});
    kit.rod('iron',0,.36,0,.5,.2,{sides:24}); kit.rod('iron',0,1.34,0,.5,.18,{sides:24});
    for (let i=0;i<4;i++) kit.rod('brass',Math.sin(i*TAU/4+.78)*.46,.85,Math.cos(i*TAU/4+.78)*.46,.035,.9);
    for (const s of [-1,1]) { kit.box('steel',s*.64,.5,.1,.24,.5,.6,{soft:.03}); kit.rod('brass',s*.55,1.2,0,.05,.4,{rz:s*.9}); }
    const heart = new T.MeshBasicMaterial({color:COLORS.teal});
    const plasma = part(group,new T.SphereGeometry(.24,20,14),heart,0,.85,0);
    part(group,new T.CylinderGeometry(.4,.4,.84,24,1,true),new T.MeshPhysicalMaterial({color:0x9ffff0,transparent:true,opacity:.2,roughness:.1,depthWrite:false}),0,.85,0);
    const halo = part(group,new T.SphereGeometry(.36,16,12),glow(COLORS.teal,.25),0,.85,0);
    group.add(kit.build());
    return {group,heart,plasma,halo};
}

/** Whirling electrified arms on a hub. */
export function turbine(length) {
    const kit = new Kit(321), group = new T.Group(), rotor = new T.Group();
    kit.rod('iron',0,.12,0,.42,.24,{sides:24,tone:1.2});
    kit.rod('steel',0,.36,0,.2,.34,{sides:18});
    for (let i=0;i<4;i++) kit.add('brass',new T.TorusGeometry(.22,.03,6,20),0,.62+i*.1,0,Math.PI/2);
    kit.add('brass',new T.SphereGeometry(.17,18,12),0,1.12,0);
    const arms = new Kit(322,{ground:1});
    arms.box('steel',0,.34,0,.09,.06,length*2,{soft:.012});
    for (const s of [-1,1]) arms.add('brass',new T.SphereGeometry(.1,14,10),0,.34,s*length);
    const spark = glow(0x9fe4ff,.75), sheet = glow(0x59bfff,.35);
    for (const s of [-1,1]) part(rotor,new T.SphereGeometry(.16,12,10),sheet,0,.34,s*length);
    part(rotor,new T.BoxGeometry(.035,.035,length*2),spark,0,.4,0);
    const trail = part(rotor,new T.PlaneGeometry(.4,length*2).rotateX(-Math.PI/2),sheet,0,.07,0);
    trail.renderOrder = 2;
    rotor.add(arms.build());
    group.add(kit.build(),rotor);
    return {group,rotor,spark,sheet};
}

/** Glass holding tube for nosy animals. */
export function chamber() {
    const kit = new Kit(331), group = new T.Group();
    kit.rod('iron',0,.08,0,.74,.16,{sides:28,tone:1.2});
    kit.add('brass',new T.TorusGeometry(.7,.035,8,32),0,.17,0,Math.PI/2);
    const lid = new Kit(332,{ground:1}), top = new T.Group();
    // An open cage on top, so the camera above can still see who is inside.
    for (const y of [-.06,.05]) lid.add('brass',new T.TorusGeometry(.67,.04,8,32),0,y,0,Math.PI/2);
    for (const a of [0,Math.PI/2]) lid.box('iron',0,.05,0,1.3,.05,.06,{ry:a,soft:.01,tone:1.2});
    lid.rod('brass',0,.1,0,.1,.12,{sides:14});
    top.add(lid.build()); top.position.y = 1.5;
    const glass = part(group,new T.CylinderGeometry(.66,.66,1.3,32,1,true),
        new T.MeshPhysicalMaterial({color:0x8dffd8,transparent:true,opacity:.2,roughness:.08,side:T.DoubleSide,depthWrite:false}),0,.82,0);
    const light = part(group,new T.CircleGeometry(.6,28).rotateX(-Math.PI/2),glow(COLORS.green,.4),0,.18,0);
    group.add(kit.build(),top);
    return {group,glass,top,light};
}

/** Two posts and the beams between them. The posts move with the barrier. */
export function laser(half,rail) {
    const group = new T.Group(), beams = new T.Group();
    for (const s of [-1,1]) {
        const kit = new Kit(341,{ground:1});
        kit.box('steel',0,.05,0,.2,.1,.2,{soft:.012});
        kit.box('iron',0,.34,0,.1,.56,.12,{soft:.012,tone:1.3});
        kit.rod('redWax',0,.65,0,.05,.07);
        const post = kit.build(); post.position.x = s*(half+.03); group.add(post);
    }
    const core = glow(0xffd0c4,.95), haze = glow(COLORS.red,.42);
    for (const y of [.16,.36,.55]) {
        for (const [r,m] of [[.013,core],[.045,haze]]) part(beams,new T.CylinderGeometry(r,r,half*2,8,1,true).rotateZ(Math.PI/2),m,0,y,0);
    }
    part(beams,new T.PlaneGeometry(half*2,.5).rotateX(-Math.PI/2),glow(COLORS.red,.24),0,.05,0).renderOrder = 2;
    group.add(beams);
    const track = rail ? new Kit(342,{ground:1}).box('steel',0,.02,0,rail*2,.03,.1,{soft:.004}).build(false) : null;
    return {group,beams,track};
}

/** Security camera. It looks along +z. */
export function securityCamera() {
    const kit = new Kit(351,{ground:1}), group = new T.Group(), lamp = glow(COLORS.teal);
    kit.box('steel',0,0,.02,.18,.17,.36,{soft:.02});
    kit.rod('iron',0,0,.24,.075,.12,{rx:Math.PI/2,sides:16});
    kit.box('iron',0,.12,0,.24,.03,.44,{soft:.006});
    group.add(kit.build());
    part(group,new T.SphereGeometry(.055,14,10),lamp,0,0,.31);
    return {group,lamp};
}

/** Pressure plate with a lit rim. */
export function pressurePlate() {
    const kit = new Kit(361,{ground:1}), group = new T.Group(), pad = new T.Group();
    kit.box('iron',0,.02,0,1.16,.04,1.16,{soft:.01});
    const top = new Kit(362,{ground:1});
    top.box('steel',0,.055,0,.88,.05,.88,{soft:.014,tone:1.3});
    top.box('brass',0,.083,0,.4,.012,.4);
    pad.add(top.build());
    const rim = glow(COLORS.amber);
    for (const s of [-1,1]) {
        part(group,new T.BoxGeometry(1.04,.02,.045),rim,0,.045,s*.5);
        part(group,new T.BoxGeometry(.045,.02,1.04),rim,s*.5,.045,0);
    }
    group.add(kit.build(),pad);
    return {group,pad,rim};
}

/** Research folder with loose sheets. */
export function folder() {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#e7c98b'; ctx.fillRect(0,0,128,160);
    ctx.fillStyle = '#f8f0dc'; ctx.fillRect(12,12,104,136);
    ctx.strokeStyle = '#3a5b78'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(64,62,38,12,0,0,TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(64,55,17,Math.PI,0); ctx.stroke();
    for (let i=0;i<4;i++) ctx.fillRect(24,98+i*11,i === 3 ? 42 : 80,3);
    ctx.fillStyle = '#5d5146'; for (let i=0;i<4;i++) ctx.fillRect(24,98+i*11,i === 3 ? 42 : 80,3);
    ctx.save(); ctx.translate(88,128); ctx.rotate(-.35); ctx.strokeStyle = '#c4352a'; ctx.lineWidth = 4; ctx.strokeRect(-26,-10,52,20); ctx.restore();
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
    const group = new T.Group();
    part(group,new T.BoxGeometry(.5,.05,.62),new T.MeshStandardMaterial({color:0xcfa765,roughness:.9}),0,.03,0);
    part(group,new T.PlaneGeometry(.5,.62).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map,roughness:.9,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.35}),0,.057,0);
    return group;
}

/** Hard hat and goggles, sized for the rat model. */
export function labGear() {
    const group = new T.Group(), shell = new T.MeshStandardMaterial({color:0xffb52e,roughness:.45});
    part(group,new T.SphereGeometry(.5,22,12,0,TAU,0,Math.PI/2),shell);
    part(group,new T.CylinderGeometry(.62,.62,.05,24),shell);
    part(group,new T.BoxGeometry(.13,.1,.95),shell,0,.47,0);
    part(group,new T.SphereGeometry(.12,12,10),glow(0xfff3b0),0,.25,-.5);
    return group;
}

/** The padlock-free bars in front of the reactor. */
export function reactorGate(w,strip) {
    const kit = new Kit(381,{ground:.8}), group = new T.Group();
    for (let i=0;i<7;i++) kit.rod('steel',-w/2+.14+i*(w-.28)/6,.62,0,.04,1.14);
    for (const y of [.08,.62,1.18]) kit.box('iron',0,y,0,w,.1,.13,{soft:.012,tone:1.3});
    group.add(kit.build());
    part(group,new T.BoxGeometry(w-.1,.05,.06),strip,0,1.26,0);
    return group;
}

/** Sawhorses and planks around the half-built saucer. */
export function trestles() {
    const kit = new Kit(391);
    for (let i=0;i<3;i++) {
        const a = i*TAU/3+.4, x = Math.sin(a)*.95, z = Math.cos(a)*.95;
        for (const s of [-1,1]) kit.box('timber',x+Math.cos(a)*s*.22,.3,z-Math.sin(a)*s*.22,.09,.64,.09,{rz:s*.18,ry:a});
        kit.box('timber',x,.6,z,.7,.09,.12,{ry:a,along:0});
    }
    kit.rod('iron',0,.03,0,1.5,.06,{sides:40,tone:1.1});
    for (let i=0;i<12;i++) kit.box('brass',Math.sin(i*TAU/12)*1.36,.065,Math.cos(i*TAU/12)*1.36,.3,.02,.07,{ry:i*TAU/12});
    return kit.build();
}
