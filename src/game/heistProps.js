import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ringLight} from './ringLight.js';
import {textured} from '../systems/surfaces.js';

// The storeroom furniture. Every prop is a pile of small parts merged into one mesh per material,
// with box-mapped UVs in metres and a little darkening near the floor.
const TAU = Math.PI*2;
const CASTERS = new Set(['timber','beam','brick','sack','steel','rust']);
let shared = null;

function tiled(name, options = {}) {
    const load = file => {
        const map = new T.TextureLoader().load('/heist/'+file+'.jpg');
        map.wrapS = map.wrapT = T.RepeatWrapping;
        map.anisotropy = 8;
        return map;
    };
    const map = load(name);
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshStandardMaterial({map,normalMap:load(name+'_n'),roughness:.86,vertexColors:true,...options});
}

export function storeMaterials() {
    if (shared) return shared;
    const envMap = ringLight();
    const metal = (color, roughness) => new T.MeshStandardMaterial({color,roughness,metalness:.85,envMap,envMapIntensity:1.5,vertexColors:true});
    // Wood is the same photo the yard fences use.
    const wood = tint => {
        const material = textured('wood',0xffffff);
        material.color.setScalar(tint);
        material.vertexColors = true;
        return material;
    };
    shared = {
        floor:tiled('floor',{color:0xdccbb8,normalScale:new T.Vector2(1.1,1.1)}),
        brick:tiled('brick',{color:0xd6c0aa}),
        plank:wood(.98), timber:wood(.95), beam:wood(.62),
        iron:tiled('iron',{metalness:.55,roughness:.55,envMap,envMapIntensity:1.3}),
        sack:tiled('sack',{color:0xe8d6b4,roughness:.96}),
        brass:metal(0xd9a24a,.32), steel:metal(0x74797f,.42),
        rind:new T.MeshStandardMaterial({color:0xe0a04a,roughness:.62,vertexColors:true}),
        redWax:new T.MeshStandardMaterial({color:0xa32a20,roughness:.42,vertexColors:true}),
        straw:new T.MeshStandardMaterial({color:0xd9b566,roughness:1,vertexColors:true}),
        clay:new T.MeshStandardMaterial({color:0x9c6544,roughness:.8,vertexColors:true})
    };
    return shared;
}

/** Repeatable scatter, so a prop looks the same on every visit. */
export function dice(seed) {
    let s = seed*7919%2147483646+1;
    return (low = 0, high = 1) => low+(high-low)*((s = s*16807%2147483647)/2147483647);
}

// Texture repeats per metre.
const SCALE = {floor:.36, brick:.62, plank:.6, timber:.7, beam:.6, iron:1.1, sack:1.6};
const matrix = new T.Matrix4(), turn = new T.Quaternion(), euler = new T.Euler(), position = new T.Vector3(), one = new T.Vector3(1,1,1);

export class Kit {
    constructor(seed = 1, {ground = .55} = {}) {
        this.parts = new Map();
        this.random = dice(seed);
        this.ground = ground;
    }

    add(material, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, {tone = 1, along = null} = {}) {
        const geo = geometry.index ? geometry.toNonIndexed() : geometry.clone();
        for (const name of Object.keys(geo.attributes)) if (!['position','normal','uv'].includes(name)) geo.deleteAttribute(name);
        const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, scale = SCALE[material];
        if (scale) {
            // Box mapping, before the part is turned, with the grain along its longest side.
            geo.computeBoundingBox();
            const size = geo.boundingBox.getSize(new T.Vector3());
            const long = along ?? (size.x > size.y && size.x > size.z ? 0 : size.y >= size.z ? 1 : 2);
            const u0 = this.random(), v0 = this.random();
            for (let i=0;i<p.count;i+=3) {
                const a = [0,1,2].map(k => Math.abs(n.getComponent(i,k)+n.getComponent(i+1,k)+n.getComponent(i+2,k)));
                const face = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2;
                const v = face === long ? (long+1)%3 : long, u = 3-face-v;
                for (let j=i;j<i+3;j++) uv.setXY(j,p.getComponent(j,u)*scale+u0,p.getComponent(j,v)*scale+v0);
            }
        }
        geo.applyMatrix4(matrix.compose(position.set(x,y,z),turn.setFromEuler(euler.set(rx,ry,rz)),one));
        const color = new Float32Array(p.count*3), shade = tone*this.random(.86,1.1);
        for (let i=0;i<p.count;i++) color.fill(shade*(this.ground+(1-this.ground)*T.MathUtils.smoothstep(p.getY(i),-.02,.42)),i*3,i*3+3);
        geo.setAttribute('color',new T.BufferAttribute(color,3));
        if (!this.parts.has(material)) this.parts.set(material,[]);
        this.parts.get(material).push(geo);
        return this;
    }

    /** Board or block with softened edges. */
    box(material, x, y, z, w, h, d, options = {}) {
        const {rx = 0, ry = 0, rz = 0, soft = .012, ...rest} = options;
        // Thin parts stay plain boxes. Their edges are too small to show a bevel.
        const geometry = soft < .012 || Math.min(w,h,d) < .035 ? new T.BoxGeometry(w,h,d) : new RoundedBoxGeometry(w,h,d,1,Math.min(soft,w*.3,h*.3,d*.3));
        return this.add(material,geometry,x,y,z,rx,ry,rz,rest);
    }
    rod(material, x, y, z, r, length, options = {}) {
        const {rx = 0, ry = 0, rz = 0, sides = 10, top = r, ...rest} = options;
        return this.add(material,new T.CylinderGeometry(top,r,length,sides),x,y,z,rx,ry,rz,rest);
    }
    rivet(x, y, z, r = .016, material = 'steel') { return this.add(material,new T.OctahedronGeometry(r),x,y,z); }

    /** Finish as one group with a mesh per material. */
    build(castShadow = true, extra = {}) {
        const group = new T.Group(), materials = {...storeMaterials(),...extra};
        for (const [name,parts] of this.parts) {
            const mesh = new T.Mesh(mergeGeometries(parts),materials[name]);
            // Rivets, straw and cheese are too small to throw a shadow worth another draw.
            mesh.castShadow = castShadow && CASTERS.has(name);
            mesh.receiveShadow = true;
            group.add(mesh);
        }
        return group;
    }
}

const lathe = (points, sides = 20) => new T.LatheGeometry(points.map(([r,y]) => new T.Vector2(r,y)),sides);
const wheelShape = (r, h) => lathe([[0,0],[r*.93,0],[r,h*.16],[r,h*.84],[r*.93,h],[0,h]],24);
const sackShape = lathe([[0,0],[.15,.0],[.205,.05],[.215,.15],[.18,.26],[.1,.33],[.052,.36],[.07,.40],[.085,.42],[0,.41]],14);

function lumpy(geometry, random, amount) {
    const geo = geometry.clone(), p = geo.attributes.position, k = random(2,5), q = random(0,6);
    for (let i=0;i<p.count;i++) {
        const s = 1+amount*Math.sin(k*Math.atan2(p.getZ(i),p.getX(i))+q)*Math.sin(p.getY(i)*9+q);
        p.setX(i,p.getX(i)*s); p.setZ(i,p.getZ(i)*s);
    }
    geo.computeVertexNormals();
    return geo;
}

/** Plank crate with corner posts, iron brackets and either a lid or packed cheese. */
export function crate(seed, open = false) {
    const kit = new Kit(seed), s = .93, h = .9, r = kit.random;
    kit.box('beam',0,.45,0,.8,.8,.8);
    for (const side of [0,1,2,3]) {
        const a = side*Math.PI/2, c = Math.cos(a), q = Math.sin(a);
        for (let i=0;i<5;i++) {
            const y = .1+i*.176, out = .415+r(-.004,.006);
            kit.box('timber',q*out,y,c*out,.86,.16,.035,{ry:a,rz:r(-.008,.008),tone:r(.8,1.1),along:0});
        }
        // Frame and diagonal brace, proud of the boards.
        for (const x of [-.4,.4]) kit.box('timber',c*x+q*.445,.45,-q*x+c*.445,.115,h,.04,{ry:a,tone:.82});
        for (const y of [.065,.835]) kit.box('timber',q*.45,y,c*.45,.7,.105,.042,{ry:a,tone:.85,along:0});
        kit.box('timber',q*.444,.45,c*.444,.93,.095,.03,{ry:a,rz:side%2 ? .74 : -.74,tone:.78,along:0});
        for (const x of [-.4,.4]) for (const y of [.065,.835]) {
            kit.box('iron',c*x+q*.468,y,-q*x+c*.468,.13,.12,.012,{ry:a,soft:.004});
            for (const d of [-.036,.036]) kit.rivet((x+d)*c+q*.476,y+d,-(x+d)*q+c*.476,.012);
        }
    }
    if (open) {
        for (let i=0;i<60;i++) kit.box('straw',r(-.36,.36),.875+r(0,.05),r(-.36,.36),.012,.008,r(.12,.3),{ry:r(0,TAU),rx:r(-.3,.3)});
        kit.add('rind',wheelShape(.19,.13),-.13,.87,-.1,.12,0,.06);
        kit.add('redWax',wheelShape(.16,.12),.19,.88,.14,-.1,0,-.1);
        // The lid leans over one corner.
        for (let i=0;i<3;i++) kit.box('timber',-.3+i*.2,.965,.3,.17,.03,.62,{ry:.3,rx:.08,tone:1});
    } else {
        for (let i=0;i<5;i++) kit.box('timber',-.372+i*.186,.92+r(0,.006),0,.174,.036,s,{ry:r(-.01,.01),tone:r(.85,1.15)});
        for (const z of [-.33,.33]) {
            kit.box('timber',0,.955,z,.9,.035,.1,{tone:.85,along:0});
            for (let i=0;i<5;i++) kit.rivet(-.372+i*.186,.974,z,.011);
        }
    }
    return kit.build();
}

/** Oak barrel: bulged staves, four hoops and a bunged lid. */
export function barrel(seed) {
    const kit = new Kit(seed), r = kit.random, staves = 18, bulge = y => .365+.09*Math.sin(Math.PI*y/.98);
    for (let i=0;i<staves;i++) {
        const geo = new T.BoxGeometry(1,.98,.05,1,8,1), p = geo.attributes.position, half = Math.PI/staves*.975;
        for (let j=0;j<p.count;j++) {
            const y = p.getY(j)+.49, a = p.getX(j)*2*half, d = bulge(y)+p.getZ(j);
            p.setXYZ(j,Math.sin(a)*d,y,Math.cos(a)*d);
        }
        geo.computeVertexNormals();
        kit.add('timber',geo,0,0,0,0,i*TAU/staves,0,{tone:r(.72,1.02),along:1});
    }
    for (const y of [.09,.3,.68,.89]) kit.add('iron',new T.CylinderGeometry(bulge(y+.03)+.031,bulge(y-.03)+.031,.06,36,1,true),0,y,0);
    kit.add('timber',new T.CylinderGeometry(.36,.36,.03,28),0,.925,0,0,.3,0,{tone:.8,along:0});
    for (let i=-2;i<=2;i++) kit.box('beam',i*.13,.942,0,.008,.004,.64,{ry:0});
    kit.rod('beam',.12,.95,.05,.032,.05);
    return kit.build();
}

/** A slumped pile of tied sacks on a small pallet. */
export function sacks(seed) {
    const kit = new Kit(seed), r = kit.random;
    for (let i=0;i<5;i++) kit.box('timber',0,.075,-.36+i*.18,.92,.035,.14,{along:0,tone:r(.75,1)});
    for (const x of [-.36,0,.36]) kit.box('beam',x,.03,0,.09,.06,.9);
    const lay = [[-.22,.09,-.21],[.23,.09,-.22],[-.2,.09,.23],[.24,.09,.21],[.01,.4,-.05],[-.18,.42,.16]];
    for (const [i,[x,y,z]] of lay.entries()) {
        const geo = lumpy(sackShape,r,.07).scale(1.12,i > 3 ? 1.02 : 1.18,1.12), a = r(0,TAU);
        kit.add('sack',geo,x,y,z,r(-.13,.13),a,r(-.13,.13),{tone:r(.8,1.1)});
        kit.add('straw',new T.TorusGeometry(.062,.012,5,14),x,y+(i > 3 ? .365 : .42),z,Math.PI/2,0,0,{tone:.7});
    }
    return kit.build();
}

/** Open cheese rack. Posts, three deep shelves and a full load of ageing wheels. */
export function rack(w, d, seed) {
    const kit = new Kit(seed), r = kit.random, bays = 3, step = (d-.12)/bays;
    for (let i=0;i<=bays;i++) for (const x of [-w/2+.05,w/2-.05]) {
        kit.box('beam',x,.72,-d/2+.06+i*step,.1,1.44,.1,{soft:.016});
        kit.box('iron',x,.03,-d/2+.06+i*step,.125,.06,.125,{soft:.006});
    }
    // Backed boards down the middle, so the rack blocks sight as it looks like it should.
    for (let i=0;i<Math.round(d/.24);i++) kit.box('timber',r(-.006,.006),.7,-d/2+.13+i*(d-.26)/(Math.round(d/.24)-1),.03,1.3,.225,{tone:r(.5,.68)});
    for (const y of [.16,.64,1.12]) {
        for (let i=0;i<4;i++) kit.box('timber',-w/2+.11+i*(w-.22)/3,y,0,(w-.1)/4-.012,.045,d,{tone:r(.82,1.08)});
        for (const x of [-w/2,w/2]) kit.box('beam',x,y-.02,0,.04,.09,d,{soft:.008});
        for (let i=0;i<=bays;i++) for (const x of [-1,1]) kit.rivet(x*(w/2+.022),y-.02,-d/2+.06+i*step,.018,'iron');
    }
    for (let i=0;i<bays;i++) {
        const z0 = -d/2+.06+(i+.5)*step;
        for (const [shelf,y] of [.183,.663,1.143].entries()) {
            const kind = (i*2+shelf+seed)%5;
            if (kind === 1 && shelf) {
                for (let j=0;j<5;j++) {
                    const x = (j%2 ? .2 : -.2)*w/.85, z = z0+(j-2)*step*.18;
                    kit.add('clay',lathe([[0,0],[.075,0],[.1,.07],[.095,.15],[.06,.2],[.07,.225],[.05,.23],[0,.23]],14),x,y,z,0,0,0,{tone:r(.8,1.15)});
                    kit.add('sack',new T.SphereGeometry(.068,10,5,0,TAU,0,1.5),x,y+.205,z);
                }
                continue;
            }
            if (kind === 3 && shelf === 2) {
                kit.box('timber',0,y+.16,z0,w*.74,.3,step*.7,{tone:.9,along:2});
                for (const q of [-.3,.3]) kit.box('iron',0,y+.165,z0+q*step,w*.76,.315,.035,{soft:.005});
                kit.box('timber',0,y+.325,z0,w*.8,.03,step*.75,{tone:1.05,along:2});
                continue;
            }
            for (const x of [-w*.245,w*.245]) for (const q of [-.25,.25]) {
                const size = Math.min(w*.225,step*.23)*r(.9,1), stack = shelf === 2 ? 1+Math.floor(r(0,2.4)) : 2;
                for (let j=0;j<stack;j++) kit.add(kind === 2 ? 'redWax' : 'rind',wheelShape(size,.125),x+r(-.012,.012),y+j*.13,z0+q*step+r(-.012,.012),0,r(0,TAU),0,{tone:r(.72,1.12)});
            }
        }
    }
    return kit.build();
}

/** Masonry around the vault, clad in riveted iron. */
export function vaultWall(w, d, seed) {
    const kit = new Kit(seed), side = w > d;
    kit.box('brick',0,.66,0,w-.05,1.32,d-.05,{soft:.02});
    kit.box('iron',0,.1,0,w+.02,.2,d+.02,{soft:.01});
    kit.box('iron',0,1.36,0,w+.05,.13,d+.05,{soft:.02});
    const length = side ? w : d, posts = Math.max(2,Math.round(length/.75)+1);
    for (let i=0;i<posts;i++) {
        const q = -length/2+.06+i*(length-.12)/(posts-1);
        kit.box('iron',side ? q : 0,.68,side ? 0 : q,side ? .11 : w+.03,1.3,side ? d+.03 : .11,{soft:.008});
        for (const s of [-1,1]) for (const y of [.12,.4,.68,.96,1.24]) kit.rivet(side ? q : s*(w/2+.018),y,side ? s*(d/2+.018) : q,.02);
        kit.rivet(side ? q : 0,1.43,side ? 0 : q,.024,'brass');
    }
    return kit.build();
}

/** Barred vault gate with a locking wheel, or the slatted steel shutter. */
export function gate(w, d, shutter) {
    const kit = new Kit(shutter ? 71 : 70);
    if (shutter) {
        for (let i=0;i<9;i++) kit.add('steel',new T.CylinderGeometry(.085,.085,w-.12,10),0,.09+i*.155,0,0,0,Math.PI/2);
        for (const x of [-w/2+.05,w/2-.05]) kit.box('iron',x,.72,0,.11,1.46,d,{soft:.01});
        kit.box('iron',0,1.45,0,w,.09,d,{soft:.015});
        return kit.build();
    }
    for (let i=0;i<9;i++) kit.rod('steel',-w/2+.12+i*(w-.24)/8,.68,0,.027,1.3);
    for (const y of [.1,.68,1.3]) {
        kit.box('iron',0,y,0,w,.095,.1,{soft:.012});
        for (let i=0;i<9;i++) for (const s of [-1,1]) kit.rivet(-w/2+.12+i*(w-.24)/8,y,s*.055,.016,'brass');
    }
    for (const x of [-w/2+.04,w/2-.04]) kit.box('iron',x,.7,0,.08,1.4,d*.8,{soft:.012});
    kit.add('iron',new T.CylinderGeometry(.19,.19,.05,28),0,.68,.075,Math.PI/2,0,0);
    kit.add('brass',new T.TorusGeometry(.14,.018,8,28),0,.68,.13);
    for (let i=0;i<3;i++) kit.rod('brass',0,.68,.13,.012,.28,{rz:i*Math.PI/3});
    kit.add('brass',new T.SphereGeometry(.035,12,8),0,.68,.14);
    return kit.build();
}

/** Brick wall with a stone footing, timber posts, a cap beam and a few things nailed to it. */
export function wall(w, d, seed) {
    const kit = new Kit(seed,{ground:.42}), side = w > d, length = side ? w : d;
    const place = (material,q,y,out,size,h,depth,options) => side ? kit.box(material,q,y,out,size,h,depth,options) : kit.box(material,out,y,q,depth,h,size,options);
    // Long walls are laid in courses, so split them to keep the bricks level.
    kit.add('brick',new T.BoxGeometry(w,1.7,d),0,.85,0,0,0,0,{along:1});
    place('floor',0,.09,0,length,.18,.44,{soft:.03});
    for (let q=-8;q<=8;q+=2) {
        place('beam',q+kit.random(-.03,.03),.92,0,.2,1.84,.5,{soft:.025});
        place('iron',q,1.55,0,.23,.07,.53,{soft:.008});
        for (const s of [-1,1]) if (q+s*.45 > -length/2 && q+s*.45 < length/2) {
            // Knee braces up to the cap beam.
            const x = q+s*.24;
            if (side) kit.box('beam',x,1.46,0,.09,.56,.42,{rz:-s*.72});
            else kit.box('beam',0,1.46,x,.42,.56,.09,{rx:s*.72});
        }
    }
    place('beam',0,1.79,0,length+.1,.17,.52,{soft:.03});
    return kit.build();
}

/** Caged oil lamp on a bracket. Returns the group and its glass. */
export function wallLamp(glass) {
    const kit = new Kit(31,{ground:1});
    kit.box('iron',-.14,.12,0,.03,.34,.16,{soft:.006});
    kit.box('iron',0,.33,0,.3,.03,.035,{soft:.006});
    kit.add('iron',new T.ConeGeometry(.13,.1,14),.08,.27,0);
    kit.rod('iron',.08,-.07,0,.105,.045,{sides:14});
    for (let i=0;i<6;i++) kit.rod('iron',.08+.098*Math.cos(i*TAU/6),.09,.098*Math.sin(i*TAU/6),.008,.3,{sides:5});
    for (const y of [.02,.17]) kit.add('iron',new T.TorusGeometry(.1,.008,5,20),.08,y,0,Math.PI/2,0,0);
    const group = kit.build();
    const globe = new T.Mesh(lathe([[.03,-.05],[.075,-.02],[.085,.07],[.06,.17],[.03,.22]],14),glass);
    globe.position.x = .08; group.add(globe);
    return group;
}

/** Ladder up to the hatch the cat came through. */
export function ladder() {
    const kit = new Kit(41);
    for (const x of [-.4,.4]) kit.box('timber',x,.98,0,.095,1.98,.12,{rx:-.1,soft:.02});
    for (let i=0;i<7;i++) kit.rod('timber',0,.17+i*.27,.081-i*.027,.036,.8,{rz:Math.PI/2,sides:9,tone:.9});
    for (const x of [-.4,.4]) for (const y of [.3,1.7]) kit.box('iron',x,y,.07-y*.1,.12,.05,.14,{soft:.006});
    return kit.build();
}

/** Framed floor grate. The lid swings on its back edge. */
export function vent() {
    const frame = new Kit(51,{ground:1}), lid = new Kit(52,{ground:1});
    for (const s of [-1,1]) {
        frame.box('iron',s*.6,.03,0,.12,.07,1.34,{soft:.012});
        frame.box('iron',0,.03,s*.62,1.32,.07,.12,{soft:.012});
        for (const q of [-.6,0,.6]) frame.rivet(s*.6,.07,q,.022,'brass');
        lid.box('steel',s*.5,.02,.58,.05,.045,1.1,{soft:.01});
        lid.box('steel',0,.02,.58+s*.53,1.04,.045,.05,{soft:.01});
    }
    for (let i=-4;i<=4;i++) lid.box('iron',0,.02,.58+i*.11,.98,.018,.07,{rx:.6,soft:.004});
    lid.box('brass',0,.05,1.02,.2,.02,.03,{soft:.006});
    return {frame:frame.build(),lid:lid.build()};
}

/** Raised walkway boards on joists. These are the noisy ones. */
export function walkway() {
    const kit = new Kit(61,{ground:1}), r = kit.random;
    const lay = (across) => {
        for (let i=across ? -28 : -25;i<=(across ? 28 : 25);i++) {
            const q = i*.31;
            if (!across && Math.abs(q) < .8) continue;
            const long = across ? 1.5 : 1.66, gap = .285;
            const options = {rz:across ? 0 : r(-.006,.006),ry:r(-.018,.018),tone:r(.86,1.12),soft:.014};
            if (across) kit.box('plank',q,.03+r(-.004,.006),r(-.03,.03),gap,.05,long,options);
            else kit.box('plank',r(-.03,.03),.03+r(-.004,.006),q,long,.05,gap,options);
            for (const s of [-1,1]) for (const n of [-.07,.07]) {
                const e = s*(long/2-.12);
                kit.rivet(across ? q+n : e,.058,across ? e : q+n,.011,'iron');
            }
        }
    };
    lay(true); lay(false);
    return kit.build(false);
}

/** Loose straw, crumbs and gravel along the edges. */
export function litter() {
    const kit = new Kit(81,{ground:1}), r = kit.random;
    for (let i=0;i<460;i++) {
        const edge = i%3 === 0, x = edge ? (r() < .5 ? -1 : 1)*r(8,8.95) : r(-8.8,8.8), z = i%3 === 1 ? (r() < .5 ? -1 : 1)*r(7,7.95) : r(-7.8,7.8);
        if (Math.abs(x) < .9 || Math.abs(z) < .8) continue;
        kit.box('straw',x,.016+r(0,.01),z,.012,.008,r(.1,.3),{ry:r(0,TAU),tone:r(.55,1.05),soft:.002});
    }
    const pebble = new T.DodecahedronGeometry(1);
    for (let i=0;i<170;i++) {
        const s = r(.012,.05), a = r(0,TAU), out = r() < .5;
        kit.add('floor',pebble.clone().scale(s,s*.6,s*r(.8,1.3)),out ? Math.sign(Math.cos(a))*r(8.2,8.95) : r(-8.8,8.8),s*.3,out ? r(-7.8,7.8) : Math.sign(Math.sin(a))*r(7.2,7.95),0,a,0,{tone:1.3});
    }
    return kit.build(false);
}
