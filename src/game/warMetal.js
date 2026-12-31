import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {dice} from './heistProps.js';

// What the war is made of. Three painted surfaces with depth (steel, hull plates and the shell of the invaders), shapes with
// soft edges, and a welder that lays the same surface over every part at the same scale, like paint on a real machine.

const {sin,cos,PI,max,min,abs,floor,sqrt} = Math,TAU = PI*2,{lerp,clamp,smoothstep} = T.MathUtils;
const once = make => { let v = null; return () => v ??= make(); };
function sheet(size,draw) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x,size); return c; }
function tile(c,color = false) { const map = new T.CanvasTexture(c); map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 8; if (color) map.colorSpace = T.SRGBColorSpace; return map; }
/** Turns light and dark into slopes. The picture closes at its edges. */
function slopes(c,strength) {
    const n = c.width,from = c.getContext('2d').getImageData(0,0,n,n).data,at = (x,y) => from[((y+n)%n*n+(x+n)%n)*4]/255;
    return tile(sheet(n,x => { const img = x.createImageData(n,n); for (let j = 0,i = 0;j < n;j++) for (let k = 0;k < n;k++,i += 4) { const dx = (at(k-1,j)-at(k+1,j))*strength,dy = (at(k,j+1)-at(k,j-1))*strength,l = 1/sqrt(dx*dx+dy*dy+1); img.data[i] = (dx*l*.5+.5)*255; img.data[i+1] = (-dy*l*.5+.5)*255; img.data[i+2] = (l*.5+.5)*255; img.data[i+3] = 255; } x.putImageData(img,0,0); }));
}
/** Draws something nine times, so that nothing is cut off at the edge of the tile. */
const wrap = (n,x,y,r,draw) => { for (const a of [-n,0,n]) for (const b of [-n,0,n]) if (x+a > -r && x+a < n+r && y+b > -r && y+b < n+r) draw(x+a,y+b); };

/** Painted steel after some years in the field: chips, scratches, streaks and dents. */
const steel = once(() => {
    const n = 512,r = dice(31),chips = Array.from({length:120},() => [r(0,n),r(0,n),r() < .08 ? r(5,10) : r(.7,2.8),r(0,3)]),scars = Array.from({length:240},() => [r(0,n),r(0,n),r(0,PI),r(6,60),r(.4,1.3)]),dents = Array.from({length:26},() => [r(0,n),r(0,n),r(12,46)]);
    const blotch = (x,a,b,s,turn) => { x.beginPath(); for (let i = 0;i <= 9;i++) { const t = i/9*TAU,k = s*(.6+.4*abs(sin(t*2.3+turn*5))); x[i ? 'lineTo' : 'moveTo'](a+cos(t+turn)*k*1.4,b+sin(t+turn)*k); } x.fill(); };
    const map = sheet(n,x => { x.fillStyle = '#d6d6d6'; x.fillRect(0,0,n,n); for (let i = 0;i < 420;i++) { const a = r(0,n),b = r(0,n),s = r(10,60),v = r() < .5; wrap(n,a,b,s,(p,q) => { const g = x.createRadialGradient(p,q,1,p,q,s); g.addColorStop(0,v ? 'rgba(255,255,255,.06)' : 'rgba(40,34,28,.07)'); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(p-s,q-s,s*2,s*2); }); }
        for (let i = 0;i < 46;i++) { const a = r(0,n),b = r(0,n),h = r(30,150),w = r(2,9); wrap(n,a,b,h,(p,q) => { const g = x.createLinearGradient(0,q,0,q+h); g.addColorStop(0,'rgba(96,52,26,.42)'); g.addColorStop(1,'rgba(96,52,26,0)'); x.fillStyle = g; x.fillRect(p,q,w,h); }); }
        for (const [a,b,s,t] of chips) wrap(n,a,b,s*2,(p,q) => { x.fillStyle = 'rgba(112,72,46,.42)'; blotch(x,p,q,s*1.4,t); x.fillStyle = '#8b847c'; blotch(x,p,q,s,t); }); for (const [a,b,t,l,w] of scars) wrap(n,a,b,l,(p,q) => { x.strokeStyle = 'rgba(245,245,245,.35)'; x.lineWidth = w; x.beginPath(); x.moveTo(p,q); x.lineTo(p+cos(t)*l,q+sin(t)*l); x.stroke(); }); });
    const deep = sheet(n,x => { x.fillStyle = '#909090'; x.fillRect(0,0,n,n); for (const [a,b,s] of dents) wrap(n,a,b,s,(p,q) => { const g = x.createRadialGradient(p,q,1,p,q,s); g.addColorStop(0,'rgba(60,60,60,.34)'); g.addColorStop(1,'rgba(144,144,144,0)'); x.fillStyle = g; x.fillRect(p-s,q-s,s*2,s*2); }); x.fillStyle = '#5c5c5c'; for (const [a,b,s,t] of chips) wrap(n,a,b,s*2,(p,q) => blotch(x,p,q,s,t)); for (const [a,b,t,l,w] of scars) wrap(n,a,b,l,(p,q) => { x.strokeStyle = 'rgba(60,60,60,.5)'; x.lineWidth = w; x.beginPath(); x.moveTo(p,q); x.lineTo(p+cos(t)*l,q+sin(t)*l); x.stroke(); }); for (let i = 0;i < 5200;i++) { x.fillStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; x.fillRect(r(0,n),r(0,n),1.5,1.5); } });
    const rough = sheet(n,x => { x.fillStyle = '#a8a8a8'; x.fillRect(0,0,n,n); for (let i = 0;i < 260;i++) { const a = r(0,n),b = r(0,n),s = r(16,70); wrap(n,a,b,s,(p,q) => { const g = x.createRadialGradient(p,q,1,p,q,s),v = r() < .5 ? 210 : 110; g.addColorStop(0,`rgba(${v},${v},${v},.2)`); g.addColorStop(1,`rgba(${v},${v},${v},0)`); x.fillStyle = g; x.fillRect(p-s,q-s,s*2,s*2); }); } x.fillStyle = '#5a5a5a'; for (const [a,b,s,t] of chips) wrap(n,a,b,s*2,(p,q) => blotch(x,p,q,s,t)); });
    return {map:tile(map,true),normalMap:slopes(deep,2.2),roughnessMap:tile(rough)};
});
/** The skin of the invaders: cells that have grown together, with something glowing far down in the cracks. */
const chitin = once(() => {
    const n = 512,k = 9,r = dice(57),seeds = Array.from({length:k*k},() => [r(.1,.9),r(.1,.9),r()]),f = new Float32Array(n*n),g = new Float32Array(n*n);
    for (let j = 0,i = 0;j < n;j++) for (let q = 0;q < n;q++,i++) { const u = q/n*k,v = j/n*k*.62,cx = floor(u),cy = floor(v); let a = 9,b = 9,id = 0; for (let dy = -1;dy < 2;dy++) for (let dx = -1;dx < 2;dx++) { const gx = cx+dx,gy = cy+dy,s = seeds[((gy%6+6)%6)*k+(gx+k)%k],x = gx+s[0]-u,y = gy+s[1]-v,d = sqrt(x*x+y*y); if (d < a) { b = a; a = d; id = s[2]; } else if (d < b) b = d; } f[i] = b-a; g[i] = id; }
    const paint = fn => sheet(n,x => { const img = x.createImageData(n,n); for (let i = 0;i < n*n;i++) { const c = fn(f[i],g[i],i%n,i/n|0); img.data[i*4] = c[0]; img.data[i*4+1] = c[1]; img.data[i*4+2] = c[2]; img.data[i*4+3] = 255; } x.putImageData(img,0,0); }),grain = (x,y) => ((sin(x*12.9+y*78.2)*43758.5)%1+1)%1;
    const deep = paint((e,id,x,y) => { const v = 60+165*smoothstep(e,0,.42)-26*smoothstep(e,.45,.9)+14*sin(e*34)*smoothstep(e,.1,.3)+grain(x,y)*10; return [v,v,v]; });
    return {map:tile(paint((e,id,x,y) => { const v = (.42+.5*smoothstep(e,.02,.3))*(.78+.3*id)+grain(x,y)*.05; return [235*v,240*v,255*v]; }),true),normalMap:slopes(deep,3.4),roughnessMap:tile(paint((e,id) => { const v = 215-125*smoothstep(e,.05,.4)+30*id; return [v,v,v]; })),emissiveMap:tile(paint((e,id,x,y) => { const v = 255*(1-smoothstep(e,.0,.055))*smoothstep(sin(x*TAU/n*2+1)*cos(y*TAU/n*3)+id*.7,.1,.7); return [v,v,v]; }),true)};
});
/** Plates of a ship as large as a village, with rows of windows. `size` is a power of two. */
const hull = once(() => {
    const n = 1024,r = dice(88),rows = 32,h = n/rows,plates = []; for (let y = 0;y < rows;y++) for (let x = 0;x < n;) { const w = min(n-x,h*(1+floor(r(0,4)))); plates.push({x,y:y*h,w,v:r(.5,1.08),a:r(),b:r(),s:r()}); x += w; }
    const vents = (x,p,c) => { x.fillStyle = c; for (let i = 0;i < p.w/6-2;i++) x.fillRect(p.x+7+i*6,p.y+8,3,h-16); },lit = (x,p,c) => { const q = dice(p.x+p.y*7+3); for (let j = 0;j < (p.s > .5 ? 2 : 1);j++) for (let i = 0;i < p.w/7-2;i++) if (q() < .66) { x.fillStyle = q() < .14 ? c[1] : c[0]; x.fillRect(p.x+8+i*7,p.y+(p.s > .5 ? 9+j*10 : 14),3.4,3); } };
    const map = sheet(n,x => { x.fillStyle = '#2a2f3a'; x.fillRect(0,0,n,n); for (const p of plates) { const v = p.v; x.fillStyle = `rgb(${126*v|0},${133*v|0},${150*v|0})`; x.fillRect(p.x+1.2,p.y+1.2,p.w-2.4,h-2.4); const g = x.createLinearGradient(0,p.y,0,p.y+h); g.addColorStop(0,'rgba(255,255,255,.1)'); g.addColorStop(1,'rgba(0,0,0,.26)'); x.fillStyle = g; x.fillRect(p.x+1,p.y+1,p.w-2,h-2); if (p.a < .22) vents(x,p,'rgba(8,10,16,.75)'); if (p.a > .9) { x.fillStyle = 'rgba(150,84,48,.4)'; x.fillRect(p.x+4,p.y+h-9,p.w-8,5); } } for (let i = 0;i < 90;i++) { const a = r(0,n),b = r(0,n),l = r(30,190),g = x.createLinearGradient(0,b,0,b+l); g.addColorStop(0,'rgba(10,12,18,.4)'); g.addColorStop(1,'rgba(10,12,18,0)'); x.fillStyle = g; x.fillRect(a,b,r(2,9),l); } });
    const deep = sheet(n,x => { x.fillStyle = '#303030'; x.fillRect(0,0,n,n); for (const p of plates) { const v = 118+floor(p.s*5)*24; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(p.x+1.5,p.y+1.5,p.w-3,h-3); if (p.a < .22) vents(x,p,'#2a2a2a'); else if (p.a < .5) { x.fillStyle = `rgb(${v+26},${v+26},${v+26})`; x.fillRect(p.x+7,p.y+7,p.w*.4,h-14); } } });
    const glow = sheet(n,x => { x.fillStyle = '#000'; x.fillRect(0,0,n,n); for (const p of plates) if (p.a >= .22 && p.b < .3) lit(x,p,['#9fe8ff','#ffb765']); else if (p.b > .965) { x.fillStyle = '#6fdcff'; x.fillRect(p.x+6,p.y+h/2-1.5,p.w-12,3); } });
    return {map:tile(map,true),normalMap:slopes(deep,2.6),emissiveMap:tile(glow,true)};
});

/** What shines on wet metal in this night: a cold ship above, fires low on the horizon, dark grass. */
export const nightSky = once(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'),g = x.createLinearGradient(0,0,0,256); for (const [s,v] of [[0,'#9fd6f2'],[.16,'#4a7ea6'],[.4,'#1c3350'],[.5,'#2a3b4c'],[.53,'#151d18'],[1,'#0a0f0a']]) g.addColorStop(s,v); x.fillStyle = g; x.fillRect(0,0,512,256);
    for (const [a,b,w,h,t] of [[60,20,150,14,'#e9fbff'],[300,34,120,10,'#c8f2ff'],[400,12,90,16,'#ffffff'],[200,60,60,5,'#8fdcff']]) { x.shadowColor = t; x.shadowBlur = 18; x.fillStyle = t; x.fillRect(a,b,w,h); } for (const [a,s] of [[90,24],[250,16],[430,30]]) { const f = x.createRadialGradient(a,124,1,a,124,s*1.8); f.addColorStop(0,'#ffd08a'); f.addColorStop(.4,'#ff8a3a99'); f.addColorStop(1,'#ff6a2000'); x.shadowBlur = 0; x.fillStyle = f; x.fillRect(a-60,70,120,100); }
    const map = new T.CanvasTexture(c); map.mapping = T.EquirectangularReflectionMapping; map.colorSpace = T.SRGBColorSpace; return map;
});

/** The paints. Every one of them needs shapes from the welder below. */
export const metals = once(() => {
    const s = steel(),sky = nightSky(),of = (color,o = {}) => new T.MeshStandardMaterial({color,...s,roughness:.85,metalness:.55,normalScale:new T.Vector2(.9,.9),envMap:sky,envMapIntensity:1.1,vertexColors:true,...o});
    return {
        olive:of(0x6f7550,{metalness:.25}),rust:of(0x8a4a30,{metalness:.35,roughness:1}),red:of(0xa03a2c,{metalness:.25}),gun:of(0x8d929b,{metalness:.62,roughness:.7}),bright:of(0xc9ced4,{metalness:.95,roughness:.45}),dark:of(0x4a4e56,{metalness:.5,roughness:.8}),brass:of(0xd8a550,{metalness:.95,roughness:.5}),copper:of(0xb8704a,{metalness:.95,roughness:.55}),rubber:new T.MeshStandardMaterial({color:0x1c1c1e,roughness:.92,vertexColors:true})
    };
});
/** `tone` is the colour of the shell, `vein` of what glows in it. */
export function shellMaterial(tone,vein,{glow = 1.6,metalness = .45,roughness = .7,iridescence = .75} = {}) { return new T.MeshPhysicalMaterial({color:tone,...chitin(),emissive:vein,emissiveIntensity:glow,metalness,roughness,normalScale:new T.Vector2(1.1,1.1),envMap:nightSky(),envMapIntensity:1.5,iridescence,iridescenceIOR:1.7,iridescenceThicknessRange:[160,420],clearcoat:.35,clearcoatRoughness:.35,vertexColors:true}); }
/** `haze` is the night air between the ship and whoever looks up. */
export function hullMaterial({color = 0xffffff,glow = 1.3,haze = null,metalness = .35} = {}) {
    const h = hull(),m = new T.MeshStandardMaterial({color,map:h.map,normalMap:h.normalMap,emissiveMap:h.emissiveMap,emissive:0xffffff,emissiveIntensity:glow,roughness:.62,metalness,normalScale:new T.Vector2(1.2,1.2),envMap:nightSky(),envMapIntensity:.8,fog:false,vertexColors:true});
    if (haze) { m.userData.haze = {value:new T.Color(haze[0])}; m.userData.deep = {value:haze[1]}; m.onBeforeCompile = s => { s.uniforms.haze = m.userData.haze; s.uniforms.deep = m.userData.deep; s.fragmentShader = 'uniform vec3 haze; uniform float deep;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight = mix(outgoingLight,haze,clamp(length(vViewPosition)*deep,0.,.8));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'hazy hull'; }
    return m;
}
export const lamp = (color,o = {}) => new T.MeshBasicMaterial({color,fog:false,...o});

// --- shapes ---
const slabs = new Map();
/** A block with rounded edges. Light needs an edge to catch. */
export function slab(w,h,d,r = .02) { const id = [w,h,d,r].join(); if (!slabs.has(id)) slabs.set(id,new RoundedBoxGeometry(w,h,d,2,min(r,w/2.01,h/2.01,d/2.01))); return slabs.get(id); }
export const pipe = (r,l,top = r,sides = 20) => new T.CylinderGeometry(top,r,l,sides);
export const turn = (points,sides = 28) => new T.LatheGeometry(points.map(([r,y]) => new T.Vector2(max(0,r),y)),sides);
export const hoop = (r,t,sides = 36) => new T.TorusGeometry(r,t,10,sides);
export const ball = (r,seg = 20) => new T.SphereGeometry(r,seg,max(8,seg*.6|0));
/** A limb, a horn or a cable: a round shape that follows points and has another thickness at each of them. */
export function limb(points,radii,{sides = 10,seg = 16,flat = 1} = {}) {
    const line = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))),frames = line.computeFrenetFrames(seg,false),pos = [],idx = [],v = new T.Vector3(),at = u => { const x = u*(radii.length-1),i = min(radii.length-2,floor(x)); return lerp(radii[i],radii[i+1],smoothstep(x-i,0,1)); };
    for (let i = 0;i <= seg;i++) { const p = line.getPointAt(i/seg),r = at(i/seg); for (let k = 0;k <= sides;k++) { const a = k/sides*TAU; v.copy(p).addScaledVector(frames.normals[i],cos(a)*r).addScaledVector(frames.binormals[i],sin(a)*r*flat); pos.push(v.x,v.y,v.z); if (i < seg && k < sides) { const q = i*(sides+1)+k,s = q+sides+1; idx.push(q,q+1,s,q+1,s+1,s); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A grown back plate: `keel` is the ridge along the middle, `ribs` the number of rings, `taper` how narrow the back end is. */
export function carapace(w,h,l,{keel = .12,ribs = 4,taper = .35,groove = .05,flare = .1,depth = .62} = {}) {
    const g = new T.SphereGeometry(1,40,26,0,TAU,0,PI*depth),p = g.attributes.position; for (let i = 0;i < p.count;i++) { let x = p.getX(i),y = p.getY(i),z = p.getZ(i); const wide = 1-taper*max(0,-z)**1.4,top = max(0,y); y += keel*Math.exp(-((x/.16)**2))*top*(1+.35*sin(z*PI*ribs)); const cut = groove*max(0,sin(z*PI*ribs))**3*top; x *= wide*(1+flare*(1-top)**3); y -= cut+.05*abs(sin(x*9))*top*top*(1-abs(z)); p.setXYZ(i,x*w,y*h,z*l); } g.computeVertexNormals(); return g;
}
/** A flat plate cut from an outline, with a soft edge. */
export function cutout(points,thick,edge = .02,curve = false) { const s = new T.Shape(); if (curve) s.splineThru([...points.slice(1),points[0]].map(p => new T.Vector2(...p))); points.forEach((p,i) => { if (!curve) s[i ? 'lineTo' : 'moveTo'](...p); }); s.closePath(); return new T.ExtrudeGeometry(s,{depth:thick,bevelEnabled:true,bevelSize:edge,bevelThickness:edge,bevelSegments:3,curveSegments:16}); }

const place = new T.Object3D(),A = new T.Vector3(),B = new T.Vector3(),C = new T.Vector3(),N = new T.Vector3();
/**
 * Welds [shape, paint, x, y, z, rx, ry, rz, size] into one mesh for every paint. `scale` is how often a surface repeats in a
 * metre, so that a rivet is as large on a barrel as on a wheel. The lower parts are darker: that is where the dirt sits.
 */
export function forge(list,{scale = 1.3,grime = .45,shadows = true} = {}) {
    const g = new T.Group(),by = new Map(); let low = Infinity,high = -Infinity;
    for (const [geo,mat,x = 0,y = 0,z = 0,rx = 0,ry = 0,rz = 0,s = 1] of list) {
        place.position.set(x,y,z); place.rotation.set(rx,ry,rz,'YXZ'); if (Array.isArray(s)) place.scale.set(...s); else place.scale.setScalar(s); place.updateMatrix(); const part = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(place.matrix); for (const k of Object.keys(part.attributes)) if (!['position','normal'].includes(k)) part.deleteAttribute(k);
        // A mirrored part would be inside out.
        if (place.matrix.determinant() < 0) for (const k of ['position','normal']) { const a = part.attributes[k].array; for (let i = 0;i < a.length;i += 9) for (let q = 0;q < 3;q++) { const t = a[i+3+q]; a[i+3+q] = a[i+6+q]; a[i+6+q] = t; } }
        const p = part.attributes.position,uv = new Float32Array(p.count*2); for (let i = 0;i < p.count;i += 3) { A.fromBufferAttribute(p,i); B.fromBufferAttribute(p,i+1); C.fromBufferAttribute(p,i+2); N.crossVectors(B.clone().sub(A),C.clone().sub(A)); const ax = abs(N.x),ay = abs(N.y),az = abs(N.z); [A,B,C].forEach((v,k) => { const [a,b] = ax > ay && ax > az ? [v.z,v.y] : ay > az ? [v.x,v.z] : [v.x,v.y]; uv[(i+k)*2] = a*scale; uv[(i+k)*2+1] = b*scale; low = min(low,v.y); high = max(high,v.y); }); }
        part.setAttribute('uv',new T.BufferAttribute(uv,2)); if (!by.has(mat)) by.set(mat,[]); by.get(mat).push(part);
    }
    for (const [mat,parts] of by) { const geo = mergeGeometries(parts),p = geo.attributes.position,n = geo.attributes.normal,c = new Float32Array(p.count*3); for (let i = 0;i < p.count;i++) { const u = (p.getY(i)-low)/(high-low || 1),v = clamp(1-grime*(1-u)*.8-.16*max(0,-n.getY(i))+.05*sin(p.getX(i)*31+p.getZ(i)*23),.25,1.08); c[i*3] = v; c[i*3+1] = v*(.985); c[i*3+2] = v*(.96); } geo.setAttribute('color',new T.BufferAttribute(c,3)); const m = new T.Mesh(geo,mat); m.castShadow = shadows && !mat.isMeshBasicMaterial; m.receiveShadow = !mat.isMeshBasicMaterial; g.add(m); }
    return g;
}
const kept = new Map();
/** Builds something once and hands out copies that share it. */
export const cast = (id,make) => { if (!kept.has(id)) kept.set(id,make()); return kept.get(id).clone(); };
