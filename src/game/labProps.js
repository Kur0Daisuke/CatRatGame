import * as T from 'three';
import {Kit,storeMaterials,dice} from './heistProps.js';

// Scrapyard science for Project Pawl: iron and brass, wired up to things that glow.
const TAU = Math.PI*2;
export const COLORS = {teal:0x63ffe0,red:0xff3a2e,amber:0xffc04d,green:0x7dff72,violet:0xb58cff};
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
