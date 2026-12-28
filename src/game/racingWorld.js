import {t} from '../i18n/index.js';
import {boardMap,sheet} from './royalCrest.js';
import * as T from 'three';
import {textured} from '../systems/surfaces.js';
import {ringLight} from './ringLight.js';
import {crate,dice,sacks,storeMaterials} from './heistProps.js';
import {mesh,paint,picture,plain} from './ratshotProps.js';
import {project} from './racingTracks.js';
import {WATER} from './racingRules.js';

const TAU = Math.PI*2, KERB = .32, CEILING = 8.5;
export const glow = (color,opacity = 1,extra = {}) => new T.MeshBasicMaterial({color,transparent:opacity < 1,opacity,...extra});
const kept = new Map(), once = (key,make) => { if (!kept.has(key)) kept.set(key,make()); return kept.get(key); };

// --- pictures --------------------------------------------------------------------
export const checks = () => once('checks',() => picture(512,96,c => { for (let x=0;x<16;x++) for (let y=0;y<3;y++) { c.fillStyle = (x+y)%2 ? '#f6ecd4' : '#1d1712'; c.fillRect(x*32,y*32,32,32); } }));
const chevrons = () => once('chevrons',() => picture(256,256,(c,w) => {
    c.strokeStyle = '#ffd45e'; c.lineWidth = 34; c.lineJoin = 'round';
    for (const y of [92,180]) { c.beginPath(); c.moveTo(34,y+46); c.lineTo(w/2,y-34); c.lineTo(w-34,y+46); c.stroke(); }
}));
const arrows = () => once('arrows',() => picture(256,160,(c,w,h) => {
    c.fillStyle = '#26170e'; c.fillRect(0,0,w,h); c.fillStyle = '#ffd05a'; c.fillRect(8,8,w-16,h-16); c.fillStyle = '#b5341f';
    for (const x of [40,126]) { c.beginPath(); c.moveTo(x,26); c.lineTo(x+44,26); c.lineTo(x+92,h/2); c.lineTo(x+44,h-26); c.lineTo(x,h-26); c.lineTo(x+48,h/2); c.fill(); }
}));
const halo = () => once('halo',() => picture(64,64,c => {
    const g = c.createRadialGradient(32,32,1,32,32,31); g.addColorStop(0,'rgba(255,255,255,.75)'); g.addColorStop(.35,'rgba(255,255,255,.2)'); g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0,0,64,64);
}));
const ripples = () => once('ripples',() => {
    const r = dice(23), map = picture(256,256,(c,w,h) => {
        c.fillStyle = '#777'; c.fillRect(0,0,w,h);
        for (let i=0;i<260;i++) {
            const x = r(0,w), y = r(0,h), s = r(8,34);
            c.strokeStyle = `rgba(${i%2 ? '255,255,255' : '0,0,0'},.16)`; c.lineWidth = r(1,3);
            for (const ox of [-w,0,w]) for (const oy of [-h,0,h]) { c.beginPath(); c.ellipse(x+ox,y+oy,s,s*.35,.2,0,TAU); c.stroke(); }
        }
    });
    map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.NoColorSpace;
    return map;
});
/** Tiles with grout, for kitchens and laboratories. */
const tiles = (key,face,grout,odd = face) => once('tiles'+key,() => {
    const r = dice(5), map = picture(256,256,c => { c.fillStyle = grout; c.fillRect(0,0,256,256); for (let x=0;x<4;x++) for (let y=0;y<4;y++) { c.fillStyle = (x+y)%2 ? face : odd; c.globalAlpha = r(.86,1); c.fillRect(x*64+2,y*64+2,60,60); c.globalAlpha = 1; } });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
});
/** A box whose picture has the same size on every side. */
function block(w,h,d,scale = .42,shade = .72) {
    const g = new T.BoxGeometry(w,h,d), {uv,normal} = g.attributes;
    for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*(Math.abs(normal.getX(i)) > .5 ? d : w)*scale,uv.getY(i)*(Math.abs(normal.getY(i)) > .5 ? d : h)*scale);
    g.setAttribute('color',new T.Float32BufferAttribute(new Array(uv.count*3).fill(shade),3));
    return g;
}
const stretch = (g,x,y) => { const {uv} = g.attributes; for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*x,uv.getY(i)*y); return g; };
const metal = (color,roughness = .4) => new T.MeshStandardMaterial({color,roughness,metalness:.8,envMap:ringLight(),envMapIntensity:1.2});

/** A flying saucer the size of a cake. Its belly glows. */
export function saucer(size = 1) {
    const g = new T.Group(), hull = metal(0xb9c4c8,.28);
    mesh(g,new T.LatheGeometry([[0,-.16],[.3,-.15],[.62,-.06],[.8,.02],[.62,.09],[.36,.15],[0,.17]].map(([x,y]) => new T.Vector2(x,y)),36),hull);
    mesh(g,new T.SphereGeometry(.34,24,12,0,TAU,0,Math.PI/2),new T.MeshStandardMaterial({color:0x8dffd9,transparent:true,opacity:.55,roughness:.1}),0,.13,0,false);
    for (let i=0;i<10;i++) mesh(g,new T.SphereGeometry(.045,8,6),glow(i%2 ? 0xffe36a : 0x7dffd0),Math.cos(i*TAU/10)*.7,-.01,Math.sin(i*TAU/10)*.7,false);
    mesh(g,new T.CircleGeometry(.3,24).rotateX(Math.PI/2),glow(0xb8fff0),0,-.158,0,false);
    g.scale.setScalar(size);
    return g;
}

/** What makes each circuit look like itself. `floor` is what lies under the road and `stand` replaces the pillars. */
const LOOKS = {
    sewer:{sky:0x0d1a17,fog:[20,62],hemi:[0xc2dccb,0x37463a,1.9],key:[0xffe2b4,2.1],road:['#c9cbbd','#bfc3b4','#d0cfc0'],kerb:['#d5452f','#f3e7cb','#8d8f7e','#7d806f'],bulb:0xffe3a0,splash:[0x86d8b8,0xe6fff4],
        floor:() => new T.MeshStandardMaterial({color:0x2f6a55,roughness:.16,metalness:.35,bumpMap:ripples(),bumpScale:1.6,envMap:ringLight(),envMapIntensity:.9}),wall:() => storeMaterials().brick,roof:0x4a5a4e,props:drains},
    rail:{sky:0x1a120d,fog:[22,66],hemi:[0xf2e0c6,0x6a5440,2.7],key:[0xffdfb0,2.7],road:['#b9aa94','#b0a08a','#c2b39c'],kerb:['#c8442e','#f0dfba','#7a6a56','#6b5c4a'],bulb:0xffc36a,splash:[0x9a8468,0xcdb796],
        floor:() => textured('ground',0x7d6650,.05),wall:() => textured('rock',0x8f7a63,.05),roof:0x5b4838,props:railway},
    kitchen:{sky:0x15191c,fog:[24,72],hemi:[0xe6eef2,0x4c4a48,1.9],key:[0xfff0d6,2.2],road:['#b9c0c4','#adb5ba','#c3c9cc'],kerb:['#d5452f','#f7f2e6','#8b9296','#7c8388'],bulb:0xfff1c8,splash:[0xb9e2ef,0xffffff],steel:true,
        floor:() => new T.MeshStandardMaterial({map:tiles('floor','#e6dfcf','#5b544a','#7d3a33'),roughness:.45}),wall:() => new T.MeshStandardMaterial({map:tiles('wall','#dfe4de','#8f948d'),roughness:.4}),roof:0x55585a,props:pipes},
    warehouse:{sky:0x17110c,fog:[24,70],hemi:[0xf0d9b8,0x4d3c2b,1.9],key:[0xffdca8,2.3],road:['#caa374','#bd9566','#d3ad80'],kerb:['#d5452f','#f3e3bd','#8a6b48','#7a5d3d'],bulb:0xffd58a,splash:[0xd9b566,0xf0dca0],wood:true,
        floor:() => { const m = storeMaterials().floor.clone(); m.vertexColors = false; m.color.set(0x8d7d6b); return m; },wall:() => storeMaterials().brick,roof:0x4f3b2a,props:stock},
    lab:{sky:0x070d12,fog:[24,72],hemi:[0xa8dce2,0x26343c,1.7],key:[0xd6f4ff,1.9],road:['#8d9aa0','#829096','#98a5aa'],kerb:['#19c9b0','#e9fffb','#4d5b62','#445158'],bulb:0x7dffe0,splash:[0x8dff6a,0xd9ffc4],steel:true,
        floor:() => new T.MeshStandardMaterial({color:0x4fbf3a,roughness:.2,metalness:.2,emissive:0x1f6a12,emissiveIntensity:.7,bumpMap:ripples(),bumpScale:1.4,envMap:ringLight(),envMapIntensity:.6}),wall:() => new T.MeshStandardMaterial({map:tiles('lab','#3e4c55','#1b252b','#46555f'),roughness:.4,metalness:.4}),roof:0x1f2a30,props:laboratory},
    yard:{sky:0x101a35,fog:[34,105],hemi:[0xa9bfe8,0x2c3a26,1.7],key:[0xcfdcff,2],road:['#a48d6e','#988263','#af987a'],kerb:['#c8442e','#efe6d0','#6f7a4c','#616c41'],bulb:0xffd68a,splash:[0x7d6a4c,0xb39c74],open:true,
        floor:() => { const map = once('grass',() => { const m = new T.TextureLoader().load('/grass.jpg'); m.colorSpace = T.SRGBColorSpace; m.wrapS = m.wrapT = T.RepeatWrapping; return m; }); return new T.MeshStandardMaterial({map,color:0x7f9a78,roughness:1}); },props:night}
};
export const lookOf = id => LOOKS[id] ?? LOOKS.sewer;

/** One circuit: both roads, the hall around them and what stands in it. `tools` is what the themes build with. */
export function createWorld(track) {
    const group = new T.Group(), look = lookOf(track.id), stone = storeMaterials(), r = dice(23), {fork,length} = track, {from,lip,far} = track.ramp;
    /** The road the UFO takes away. */
    const old = new T.Group(); group.add(old);

    // --- roads ----------------------------------------------------------------------
    const spot = (path,d,side,y) => { const p = path.point(d); return [p.x-p.tz*side,y,p.z+p.tx*side]; };
    const height = (path,d) => { const y = path.ground(d); return y === -Infinity ? track.ground(lip) : y; };
    const half = (path,d) => path.point(d).width/2;
    /** Marks every half metre from `a` to `b`, broken at the gap. */
    function cut(path,a,b) {
        const lists = [], line = (x,y) => { const list = [x]; for (let d=Math.ceil((x+.01)/path.step)*path.step;d<y-.01;d+=path.step) list.push(d); list.push(y); lists.push(list); };
        if (path === track && a < lip && b > far) { line(a,lip); line(far,b); } else line(a,b);
        return lists;
    }
    /** One strip along a road between two edges. Each edge gives [sideways, height] for a distance. */
    function strip(path,lists,a,b,tint,scale = .36,skip = null) {
        const pos = [], uv = [], color = [], c = new T.Color();
        for (const list of lists) for (let k=1;k<list.length;k++) {
            const s = list[k-1], e = list[k];
            // The very last metre of road before the gap must not borrow the height behind it.
            const y = (edge,d) => edge(d === far ? far+1e-6 : d), a0 = y(a,s), a1 = y(a,e), b0 = y(b,s), b1 = y(b,e), across = Math.hypot(b0[0]-a0[0],b0[1]-a0[1]);
            if (skip?.(path,(s+e)/2,(a0[0]+a1[0]+b0[0]+b1[0])/4)) continue;
            for (const [at,[d,h]] of [[s,a0],[s,b0],[e,a1],[e,a1],[s,b0],[e,b1]]) pos.push(...spot(path,at,d,h));
            for (const [u,v] of [[0,s],[across,s],[0,e],[0,e],[across,s],[across,e]]) uv.push(u*scale,v*scale);
            c.set(tint(s,path)); for (let i=0;i<6;i++) color.push(c.r,c.g,c.b);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setAttribute('color',new T.Float32BufferAttribute(color,3));
        g.computeVertexNormals();
        return g;
    }
    const both = (material,extra = {}) => { const m = material.clone(); m.side = T.DoubleSide; m.vertexColors = true; return Object.assign(m,extra); };
    const top = look.steel ? new T.MeshStandardMaterial({map:tiles('plate','#d7dde0','#8d979c','#cdd4d7'),roughness:.5,metalness:.35}) : look.wood ? textured('wood',0xffffff) : track.id === 'rail' || track.id === 'yard' ? textured('ground',0xffffff,.05) : stone.floor;
    const surfaceMat = both(top), forkMat = both(top,{polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:2}), side = both(look.steel ? new T.MeshStandardMaterial({color:0x7d888d,roughness:.6,metalness:.4}) : look.wood ? textured('wood',0xffffff) : stone.brick), kerbs = new T.MeshStandardMaterial({vertexColors:true,roughness:.75,side:T.DoubleSide});
    const worn = (s,path) => path === track && s > from && s < lip ? '#d8a763' : look.road[Math.floor(s/2.5)%3];
    const bendAt = (path,s) => Math.max(...[-3,-1.5,0,1.5,3].map(d => Math.abs(path.point(s+d).bend)));
    const [red,cream,dull,dim] = look.kerb, painted = (s,path) => bendAt(path,s) > .085 || path === fork ? Math.floor(s/1.1)%2 ? red : cream : Math.floor(s/1.1)%7 ? dull : dim;
    function pave(parent,path,lists,material,sink = 0) { mesh(parent,strip(path,lists,d => [-half(path,d),height(path,d)-sink],d => [half(path,d),height(path,d)-sink],worn),material).castShadow = false; }
    function fence(parent,path,lists,skip = null) {
        const g = new T.Group(); parent.add(g);
        for (const k of [-1,1]) {
            const inner = d => k*half(path,d), outer = d => k*(half(path,d)+KERB), lid = d => height(path,d)+.3;
            mesh(g,strip(path,lists,d => [inner(d),height(path,d)-.03],d => [inner(d),lid(d)],painted,.36,skip),kerbs); mesh(g,strip(path,lists,d => [inner(d),lid(d)],d => [outer(d),lid(d)],painted,.36,skip),kerbs);
            mesh(g,strip(path,lists,d => [outer(d),lid(d)],d => [outer(d),WATER-1],() => '#93a08c',.62,skip),side).castShadow = false;
        }
        return g;
    }
    /** Kerbs that would stand in the middle of the other road. */
    function inTheWay(path,d,off) { const [x,,z] = spot(path,d,off,0), other = path === fork ? track : fork, hit = project(other,x,z); return Math.abs(hit.side) < hit.width/2-.02 && (other === track || hit.d > .3 && hit.d < fork.length-.3); }
    const rest = [...cut(track,0,fork.a),...cut(track,fork.b,length)], middle = cut(track,fork.a,fork.b), way = cut(fork,0,fork.length);
    pave(group,track,rest,surfaceMat); fence(group,track,rest); pave(old,track,middle,surfaceMat); pave(group,fork,way,forkMat,.015);
    const sets = {mainFull:fence(old,track,middle),mainOpen:fence(old,track,middle,inTheWay),forkFull:fence(group,fork,way),forkOpen:fence(group,fork,way,inTheWay)};
    // End walls of the gap, with a warning stripe along each edge.
    for (const [s,k] of [[lip,-1],[far,1]]) {
        const p = track.point(s), h = track.ground(s), g = new T.PlaneGeometry(p.width+KERB*2,h-WATER+1);
        g.setAttribute('color',new T.Float32BufferAttribute(new Array(12).fill(.55),3));
        mesh(group,g,side,p.x,(h+WATER-1)/2,p.z,false).rotation.y = p.yaw;
        mesh(group,new T.BoxGeometry(p.width,.03,.2),paint.red,p.x+p.tx*k*.12,h+.012,p.z+p.tz*k*.12,false).rotation.y = p.yaw;
    }
    /** Lays a flat picture on a road. */
    function decal(path,s,w,l,map) {
        const g = new T.PlaneGeometry(w,l,1,6).rotateX(-Math.PI/2), pos = g.attributes.position;
        for (let i=0;i<pos.count;i++) { const at = s-pos.getZ(i); pos.setXYZ(i,...spot(path,at,pos.getX(i),height(path,at)+.012)); }
        g.computeVertexNormals();
        mesh(group,g,new T.MeshStandardMaterial({map,transparent:true,roughness:.8,polygonOffset:true,polygonOffsetFactor:-3,depthWrite:false}),0,0,0,false);
    }
    decal(track,0,track.point(0).width,1.1,checks());
    for (const d of [2.5,5.2,8]) decal(track,from-d,2.2,2,chevrons());

    // --- hall -----------------------------------------------------------------------
    const all = [...track.samples,...fork.samples], xs = all.map(p => p.x), zs = all.map(p => p.z);
    const area = {l:Math.min(...xs)-13,r:Math.max(...xs)+13,n:Math.min(...zs)-13,f:Math.max(...zs)+13};
    const midX = (area.l+area.r)/2, midZ = (area.n+area.f)/2, W = area.r-area.l, D = area.f-area.n, wide = look.open ? 3 : 1;
    const ground = stretch(new T.PlaneGeometry(W*wide,D*wide).rotateX(-Math.PI/2),W*wide/7,D*wide/7);
    mesh(group,ground,look.floor(),midX,WATER,midZ,false);
    if (!look.open) {
        mesh(group,stretch(new T.PlaneGeometry(W,D).rotateX(Math.PI/2),W*.2,D*.2),textured('ground',look.roof,.05),midX,CEILING,midZ,false);
        for (const [x,z,w,d] of [[midX,area.n,W,1],[midX,area.f,W,1],[area.l,midZ,1,D],[area.r,midZ,1,D]]) mesh(group,block(w,CEILING+2,d,look.steel ? .3 : .42,look.wall().vertexColors ? .72 : 1),look.wall(),x,CEILING/2-1,z,false);
    }
    const dummy = new T.Object3D();
    function instances(geometry,material,list,pose,{parent = group,shadow = false} = {}) {
        const m = new T.InstancedMesh(geometry,material,Math.max(1,list.length)); m.count = list.length;
        list.forEach((v,i) => { dummy.rotation.set(0,0,0); dummy.scale.setScalar(1); pose(v,i,dummy); dummy.updateMatrix(); m.setMatrixAt(i,dummy.matrix); });
        m.receiveShadow = true; m.castShadow = shadow; m.computeBoundingSphere(); parent.add(m);
        return m;
    }
    const clear = (x,z,gap) => all.every(p => Math.hypot(p.x-x,p.z-z) > p.width/2+gap) && !(x < 0 && x > -9 && z > 16 && z < 42), columns = [], rows = [];
    for (let x=area.l+6;x<area.r-3;x+=7) columns.push(x);
    for (let z=area.n+6;z<area.f-3;z+=7) rows.push(z);
    const stands = columns.flatMap(x => rows.map(z => [x,z])).filter(([x,z]) => clear(x,z,2.4));

    // --- along the road ---------------------------------------------------------------
    // Arrow boards on the outside of every bend point the way round.
    const post = plain(0x5a4a3c,.6,{metalness:.4}), board = plain(0xffffff,.7,{map:arrows(),side:T.DoubleSide});
    function boards(path,a,b,parent) {
        for (const left of [true,false]) {
            const list = [], g = new T.PlaneGeometry(1.15,.7), {uv} = g.attributes;
            for (let s=a;s<b;s+=2.6) { const p = path.point(s), out = Math.sign(p.bend); if (Math.abs(p.bend) > .12 && out > 0 === left && !inTheWay(path,s,out*(p.width/2+KERB+.1))) list.push({at:spot(path,s,out*(p.width/2+KERB+.1),height(path,s)+.72),turn:p.yaw+Math.PI+out*.6}); }
            if (!list.length) continue;
            if (left) for (let i=0;i<uv.count;i++) uv.setX(i,1-uv.getX(i));
            instances(g,board,list,({at,turn},i,o) => { o.position.set(...at); o.rotation.y = turn; },{parent}); instances(new T.CylinderGeometry(.04,.04,.8,8),post,list,({at:[x,y,z]},i,o) => o.position.set(x,y-.5,z),{parent});
        }
    }
    const detour = new T.Group(); group.add(detour); boards(track,0,fork.a,group); boards(track,fork.b,length,group); boards(track,fork.a,fork.b,old); boards(fork,0,fork.length,detour);
    for (const d of [3,6.5,10]) { const p = fork.point(d); const m = mesh(detour,new T.PlaneGeometry(1.7,1.7).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:chevrons(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}),p.x,fork.ground(d)+.03,p.z,false); m.rotation.y = p.yaw+Math.PI; }
    // Light bulbs on both kerbs in turn.
    function bulbs(parent,lists) {
        const list = [];
        lists.forEach(([path,a,b]) => { for (let i=0;i*4.2+1<b;i++) { const s = i*4.2+1, off = (i%2 ? 1 : -1)*(half(path,s)+KERB*.6); if (s >= a && (path !== track || s < lip-1 || s > far+1) && !inTheWay(path,s,off)) list.push(spot(path,s,off,height(path,s)+1.15)); } });
        instances(new T.CylinderGeometry(.022,.03,.9,6),post,list,([x,y,z],i,o) => o.position.set(x,y-.45,z),{parent}); instances(new T.SphereGeometry(.085,10,8),glow(look.bulb),list,(p,i,o) => o.position.set(...p),{parent});
        haze(parent,list,look.bulb,1.5);
    }
    function haze(parent,list,color,size) { const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(list.flat(),3)); const m = new T.Points(g,new T.PointsMaterial({map:halo(),color,size,transparent:true,depthWrite:false,blending:T.AdditiveBlending})); parent.add(m); return m; }
    bulbs(group,[[track,0,fork.a],[track,fork.b,length],[fork,0,fork.length]]); bulbs(old,[[track,fork.a,fork.b]]);
    // The finish arch: two stacks of cotton reels, a checkered board and a cheese.
    const line = track.point(0), reach = line.width/2+.75;
    for (const k of [-1,1]) for (let i=0;i<5;i++) {
        const [x,,z] = spot(track,0,k*reach,0);
        mesh(group,new T.CylinderGeometry(.34,.34,.12,20),paint.wood,x,.06+i*.6,z); mesh(group,new T.CylinderGeometry(.27,.27,.48,20),i%2 ? paint.blue : paint.red,x,.36+i*.6,z);
    }
    mesh(group,new T.BoxGeometry(reach*2+.7,.75,.12),plain(0xffffff,.7,{map:checks()}),line.x,3.35,line.z).rotation.y = line.yaw;
    mesh(group,new T.CylinderGeometry(.62,.62,.3,20,1,false,0,TAU*.8),plain(0xf0b13c,.55),line.x,4.05,line.z).rotation.x = Math.PI/2;

    // The big saucer waits out of sight until it is wanted.
    const thief = saucer(5.5), pull = mesh(thief,new T.CylinderGeometry(.25,.62,1.5,28,1,true).translate(0,-.9,0),glow(0x9dffe4,.16,{side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}),0,0,0,false), above = track.point((fork.a+fork.b)/2);
    thief.visible = false; group.add(thief);

    // A tunnel that is not part of any race: bars, a crown and a name nobody explains.
    {
        let best = null;
        for (let s=14;s<length-6 && !best;s+=2) for (const k of [-1,1]) {
            const p = track.point(s), off = k*(p.width/2+3.1), [x,,z] = spot(track,s,off,0);
            if (Math.abs(p.bend) < .05 && clear(x,z,2.1) && x > area.l+3 && x < area.r-3 && z > area.n+3 && z < area.f-3) { best = {x,z,y:height(track,s),turn:Math.atan2(p.x-x,p.z-z)}; break; }
        }
        if (best) {
            const g = new T.Group(), rock = plain(0x6f6a62,.95), bar = plain(0x24262a,.5,{metalness:.7}), base = best.y-WATER+1; group.add(g);
            g.position.set(best.x,best.y,best.z); g.rotation.y = best.turn;
            for (const m of [-1,1]) mesh(g,new T.BoxGeometry(.5,2.5+base,.8),rock,m*1.35,(2.5-base)/2,0);
            mesh(g,new T.BoxGeometry(3.5,.55,.95),rock,0,2.7,0); mesh(g,new T.BoxGeometry(3.2,base,.8),rock,0,-base/2,0);
            mesh(g,new T.PlaneGeometry(2.3,2.5),new T.MeshBasicMaterial({color:0x050404}),0,1.25,-.15,false);
            for (let i=0;i<7;i++) mesh(g,new T.CylinderGeometry(.035,.035,2.45,8),bar,-.96+i*.32,1.22,.12);
            for (const y of [.5,1.9]) mesh(g,new T.BoxGeometry(2.25,.07,.05),bar,0,y,.12);
            const name = sheet(boardMap(t('crest.district')),2.5,.78); name.position.set(0,3.35,.2); g.add(name);
        }
    }
    const moving = look.props({group,track,fork,look,area,midX,midZ,W,D,stands,columns,rows,instances,strip,cut,spot,half,height,clear,haze,r,old,middle,rest}) ?? (() => {});
    let shown = '';
    return {
        group,look,spot,height,detour,
        /** `course` is which roads are open, `lift` from 0 to 1 how far the old road has gone up. */
        update(time,course,ship) {
            if (course !== shown) { shown = course; sets.mainFull.visible = course === 'main'; sets.mainOpen.visible = course !== 'main'; sets.forkFull.visible = course === 'branch'; sets.forkOpen.visible = course !== 'branch'; detour.visible = course !== 'main'; }
            const lift = ship?.lift ?? 0, k = lift*lift*(3-2*lift);
            old.position.y = k*5.5; old.rotation.z = 0; thief.visible = !!ship; pull.visible = !!ship && ship.taken;
            if (ship) thief.position.set(above.x+Math.sin(time*.7)*.6,Math.max(5.6,20-ship.time*5)+k*(look.open ? 6 : 1.4)+.2*Math.sin(time*2),above.z+Math.cos(time*.6)*.6);
            thief.rotation.y = time; ripples().offset.set(time*.018,time*.011); moving(time);
        }
    };
}

// --- themes ----------------------------------------------------------------------
/** Brick pillars, beams and drain pipes. Each one still runs. */
function drains({group,area,midX,midZ,W,D,stands,columns,rows,instances}) {
    const {brick} = storeMaterials(), beams = plain(0x4b5a4d,.95), rust = plain(0x5a4a3c,.6,{metalness:.4});
    for (const [w,h,y] of [[1.1,CEILING+2,CEILING/2-1],[1.7,.5,CEILING-.75],[1.4,.4,CEILING-1.2],[1.5,.5,WATER+.2]]) instances(block(w,h,w),brick,stands,([x,z],i,o) => o.position.set(x,y,z));
    instances(new T.BoxGeometry(.6,.5,D),beams,columns,(x,i,o) => o.position.set(x,CEILING-.25,midZ)); instances(new T.BoxGeometry(W,.5,.6),beams,rows,(z,i,o) => o.position.set(midX,CEILING-.26,z));
    for (let i=0;i<8;i++) {
        const k = i%2 ? 1 : -1, x = k > 0 ? area.l+.6 : area.r-.6, z = area.n+9+(i>>1)*(D-18)/3, y = 2.4+(i%3)*.8;
        mesh(group,new T.CylinderGeometry(1.05,1.05,1.3,24,1,true),rust,x+k*.4,y,z,false).rotation.z = Math.PI/2; mesh(group,new T.CircleGeometry(1.03,24),glow(0x050807),x+k*1.02,y,z,false).rotation.y = k*Math.PI/2;
        mesh(group,new T.PlaneGeometry(1.1,y-WATER-.6),glow(0x7fc4a6,.4,{depthWrite:false}),x+k*1.12,(y-.6+WATER)/2,z,false).rotation.y = k*Math.PI/2;
    }
}
/** Rails under the wheels, sleepers, timber props and the train nobody came back for. */
function railway({group,track,fork,stands,instances,strip,rest,middle,old,spot,height,r,midZ,D,columns}) {
    const steel = metal(0xb7bcc0,.3), timber = textured('wood',0x8a6a4a), line = (parent,lists) => {
        for (const x of [-1,1]) mesh(parent,strip(track,lists,d => [x-.05,height(track,d)+.035],d => [x+.05,height(track,d)+.035],() => '#ffffff'),steel).castShadow = false;
        const list = lists.flat().filter((d,i) => i%3 === 1); instances(new T.BoxGeometry(2.7,.03,.34),timber,list,(d,i,o) => { o.position.set(...spot(track,d,0,height(track,d)+.008)); o.rotation.y = track.point(d).yaw; o.rotation.order = 'YXZ'; o.rotation.x = -Math.atan2(height(track,d+.3)-height(track,d-.3),.6); },{parent});
    };
    line(group,rest); line(old,middle);
    for (const x of [-.6,.6]) instances(new T.CylinderGeometry(.24,.3,CEILING+1.2,9),timber,stands,([a,z],i,o) => o.position.set(a+x,CEILING/2-.6,z));
    instances(new T.BoxGeometry(2.6,.4,.5),timber,stands,([x,z],i,o) => o.position.set(x,CEILING-1.1,z)); instances(new T.BoxGeometry(.5,.5,D),timber,columns,(x,i,o) => o.position.set(x,CEILING-.4,midZ));
    // Carriages made of tins and matchboxes.
    stands.filter((_,i) => i%5 === 2).slice(0,7).forEach(([x,z],n) => {
        const g = new T.Group(), body = [paint.red,paint.green,paint.blue][n%3]; g.position.set(x+2.4,WATER,z+2.2); g.rotation.y = r(0,TAU);
        if (n%3) { mesh(g,new T.BoxGeometry(1.5,1.1,2.8),body,0,1,0); mesh(g,new T.BoxGeometry(1.7,.12,3),paint.wood,0,1.6,0); for (const s of [-1,1]) for (const w of [-.8,0,.8]) mesh(g,new T.PlaneGeometry(.5,.45),glow(0xffd98a),s*.76,1.15,w,false).rotation.y = s*Math.PI/2; }
        else { const boiler = mesh(g,new T.CylinderGeometry(.62,.62,2.2,24),body,0,1.05,.3); boiler.rotation.x = Math.PI/2; mesh(g,new T.BoxGeometry(1.4,1.5,1),body,0,1.25,-1.1); mesh(g,new T.CylinderGeometry(.24,.15,.7,16),paint.black,0,1.95,1); mesh(g,new T.SphereGeometry(.25,16,10),paint.brass,0,1.7,.2); }
        for (const s of [-1,1]) for (const w of [-1,0,1]) mesh(g,new T.CylinderGeometry(.32,.32,.12,18),paint.dark,s*.78,.32,w).rotation.z = Math.PI/2;
        group.add(g);
    });
}
/** Copper pipes, valves and a leaking tap or two. */
function pipes({group,midX,midZ,W,D,stands,columns,rows,instances,haze}) {
    const copper = metal(0xc9784a,.34), chrome = metal(0xcfd6d9,.22);
    instances(new T.CylinderGeometry(.42,.42,CEILING+2,22),copper,stands,([x,z],i,o) => o.position.set(x,CEILING/2-1,z),{shadow:false}); for (const y of [.4,3.4,6.6]) instances(new T.CylinderGeometry(.58,.58,.2,22),chrome,stands,([x,z],i,o) => o.position.set(x,y,z));
    instances(new T.CylinderGeometry(.3,.3,D,16).rotateX(Math.PI/2),copper,columns,(x,i,o) => o.position.set(x,CEILING-.6,midZ)); instances(new T.CylinderGeometry(.22,.22,W,16).rotateZ(Math.PI/2),chrome,rows,(z,i,o) => o.position.set(midX,CEILING-1.2,z));
    const valves = instances(new T.TorusGeometry(.42,.07,10,26),paint.red,stands,([x,z],i,o) => o.position.set(x,1.7,z+.62));
    const steam = haze(group,stands.filter((_,i) => i%3 === 0).map(([x,z]) => [x+.5,3.7,z]),0xdfeaf0,2.6);
    return time => { steam.position.y = .5*((time*.6)%1); steam.material.opacity = .5*(1-(time*.6)%1); valves.visible = true; };
}
/** Timber posts and more crates than anybody has counted. */
function stock({stands,instances,midZ,D,columns,r}) {
    const timber = textured('wood',0xa67c50);
    instances(new T.BoxGeometry(.55,CEILING+2,.55),timber,stands,([x,z],i,o) => o.position.set(x,CEILING/2-1,z)); instances(new T.BoxGeometry(.4,.5,D),timber,columns,(x,i,o) => o.position.set(x,CEILING-.3,midZ));
    // Merged crates, copied: one drawing per material for all of them.
    const make = [crate(3),crate(7,true),sacks(5)], lists = make.map(() => []);
    stands.forEach(([x,z],i) => { for (let k=0;k<4;k++) { const a = k*Math.PI/2+.4, tall = k%2 ? 2 : 3; for (let y=0;y<tall;y++) lists[(i+k+y)%7 === 0 ? 1 : (i+k)%5 === 0 && y === 0 ? 2 : 0].push([x+Math.cos(a)*1.15,WATER+y*1.32,z+Math.sin(a)*1.15,r(-.2,.2)+k]); } });
    make.forEach((g,i) => g.children.forEach(m => instances(m.geometry,m.material,lists[i],([x,y,z,turn],n,o) => { o.position.set(x,y,z); o.rotation.y = turn; o.scale.setScalar(1.42); })));
   
}
/** Glass tubes with something in them, and two saucers that are nearly finished. */
function laboratory({group,stands,instances,columns,rows,midX,midZ,W,D,haze}) {
    const steel = metal(0x5b6a72,.35), liquid = [glow(0x2fe0b8,.55),glow(0x8dff5a,.5)];
    instances(new T.CylinderGeometry(.85,1,1.5,26),steel,stands,([x,z],i,o) => o.position.set(x,WATER+.75,z)); instances(new T.CylinderGeometry(1,.85,1.6,26),steel,stands,([x,z],i,o) => o.position.set(x,CEILING-.8,z));
    for (const k of [0,1]) instances(new T.CylinderGeometry(.7,.7,CEILING-2.6,26,1,true),liquid[k],stands.filter((_,i) => i%2 === k),([x,z],i,o) => o.position.set(x,(CEILING+WATER)/2-.1,z));
    const blobs = instances(new T.SphereGeometry(.42,18,12),plain(0x3d6b52,.5),stands,([x,z],i,o) => { o.position.set(x,2+(i%4)*.7,z); o.scale.set(1,1.3+.3*(i%3),1); });
    instances(new T.BoxGeometry(.18,.08,D),glow(0x59e9d3),columns,(x,i,o) => o.position.set(x+3.5,CEILING-.1,midZ)); instances(new T.BoxGeometry(W,.3,.3),steel,rows,(z,i,o) => o.position.set(midX,CEILING-.3,z));
    const ships = stands.filter((_,i) => i%7 === 3).slice(0,2).map(([x,z]) => { const s = saucer(1.7); s.position.set(x+3,2.6,z+3); group.add(s); return s; }), mist = haze(group,stands.map(([x,z]) => [x,WATER+.4,z]),0x7dff8a,5);
    return time => { ships.forEach((s,i) => { s.position.y = 2.6+.3*Math.sin(time+i*2); s.rotation.y = time*.5; }); blobs.position.y = .35*Math.sin(time*.8); mist.material.opacity = .28+.1*Math.sin(time*1.3); };
}
/** The yard itself, seen from the height of a rat: grass like palm trees, mushrooms, a fence and the moon. */
function night({group,area,midX,midZ,W,D,stands,instances,clear,haze,r}) {
    const blade = new T.ConeGeometry(.09,1,4,3), bend = blade.attributes.position; for (let i=0;i<bend.count;i++) { const y = bend.getY(i)+.5; bend.setY(i,y); bend.setX(i,bend.getX(i)+.28*y*y); } blade.computeVertexNormals();
    const tufts = [], stems = [], petals = [], caps = [];
    for (let i=0;i<900;i++) { const x = r(area.l,area.r), z = r(area.n,area.f); if (clear(x,z,.7)) for (let k=0;k<5;k++) tufts.push([x+r(-.5,.5),z+r(-.5,.5),r(.8,2.4),r(0,TAU)]); }
    instances(blade,new T.MeshStandardMaterial({color:0x53794a,roughness:.9,side:T.DoubleSide}),tufts,([x,z,h,a],i,o) => { o.position.set(x,WATER,z); o.scale.set(1.4,h,1.4); o.rotation.y = a; });
    stands.forEach(([x,z],i) => { if (i%4 === 0) for (let k=0;k<3;k++) caps.push([x+r(-1,1),z+r(-1,1),r(.7,1.7)]); else if (i%4 === 1) { const h = r(3,5); stems.push([x,z,h]); petals.push([x,z,h,i]); } });
    instances(new T.CylinderGeometry(.16,.22,1,12).translate(0,.5,0),plain(0xeadfc6,.9),caps,([x,z,h],i,o) => { o.position.set(x,WATER,z); o.scale.set(h,h*1.3,h); }); instances(new T.SphereGeometry(.62,20,10,0,TAU,0,Math.PI/2),plain(0xc8412f,.5),caps,([x,z,h],i,o) => { o.position.set(x,WATER+h*1.25,z); o.scale.set(h,h*.8,h); });
    instances(new T.CylinderGeometry(.07,.1,1,8).translate(0,.5,0),plain(0x4d7a3c,.9),stems,([x,z,h],i,o) => { o.position.set(x,WATER,z); o.scale.y = h; });
    const leaf = new T.SphereGeometry(.42,12,8).scale(1,.25,.55).translate(.55,0,0), heads = petals.flatMap(p => Array.from({length:8},(_,k) => [...p,k*TAU/8])); instances(leaf,plain(0xb79be0,.7),heads,([x,z,h,,a],i,o) => { o.position.set(x,WATER+h,z); o.rotation.set(0,a,.25); }); instances(new T.SphereGeometry(.32,14,10),plain(0xffcf5a,.7),petals,([x,z,h],i,o) => o.position.set(x,WATER+h+.05,z));
    // Garden fence and trees behind it.
    const planks = []; for (let x=area.l;x<area.r;x+=1.7) planks.push([x,area.n-1,0],[x,area.f+1,0]); for (let z=area.n;z<area.f;z+=1.7) planks.push([area.l-1,z,1],[area.r+1,z,1]);
    instances(new T.BoxGeometry(1.45,7.5,.22),textured('wood',0x7a6a5c),planks,([x,z,k],i,o) => { o.position.set(x,WATER+3.7+.15*Math.sin(i*7),z); o.rotation.y = k*Math.PI/2; });
    const trees = Array.from({length:26},(_,i) => { const a = i*TAU/26; return [midX+Math.cos(a)*(W*.5+24+r(0,14)),midZ+Math.sin(a)*(D*.5+24+r(0,14)),r(9,16)]; }), leaves = new T.MeshStandardMaterial({color:0x24402f,roughness:1});
    instances(new T.IcosahedronGeometry(1,1),leaves,trees,([x,z,h],i,o) => { o.position.set(x,h*.75,z); o.scale.set(h*.62,h*.7,h*.62); });
    mesh(group,new T.SphereGeometry(7,28,18),new T.MeshBasicMaterial({color:0xf4efd8,fog:false}),midX-40,58,midZ-120,false);
    const sky = Array.from({length:240},() => { const a = r(0,TAU), h = r(.12,1.2); return [midX+Math.cos(a)*Math.cos(h)*170,Math.sin(h)*150,midZ+Math.sin(a)*Math.cos(h)*170]; }), stars = haze(group,sky,0xdde6ff,2.4); stars.material.fog = false;
    const flies = haze(group,Array.from({length:70},() => [r(area.l,area.r),r(.3,3),r(area.n,area.f)]),0xd9ff7a,.7);
    return time => { flies.position.set(.8*Math.sin(time*.7),.4*Math.sin(time*1.1),.8*Math.cos(time*.6)); flies.material.opacity = .65+.35*Math.sin(time*2.3); };
}
