import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ringLight} from './ringLight.js';
import {glove} from './boxingGloves.js';
import {hatModels} from './hatModels.js';
import {mergeParts} from '../core/mergeParts.js';

// What the specialists wear. Everything comes out of a kitchen drawer, a sewing box or a toy chest.
// Measured on the arena rats with their paws at zero, facing -z, and scaled along with the rat.
const TAU = Math.PI*2, cache = new Map();
const once = (key,make) => { if (!cache.has(key)) cache.set(key,make()); return cache.get(key); };
const MATERIALS = {
    cloth:() => new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide}),
    gloss:() => new T.MeshStandardMaterial({vertexColors:true,roughness:.32,envMap:ringLight(),envMapIntensity:.5}),
    metal:() => new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.88,envMap:ringLight(),envMapIntensity:1.7}),
    glow:() => new T.MeshBasicMaterial({vertexColors:true})
};
const COLOR = {steel:0xc6ccd2,dark:0x5b6168,brass:0xe0aa4e,gold:0xffc247,cherry:0xc8242c,leaf:0x4f8a3a,leather:0x5e3420,walnut:0x8d5730,cork:0xcfa06a,cream:0xf5ead2,red:0xc4342b,navy:0x2d4a78,black:0x221d22,khaki:0xb08a52,yellow:0xf4b92c,plum:0x4c3268};

/** Collects coloured parts and welds them into one mesh for every material. */
class Bench {
    constructor() { this.parts = {}; }
    add(kind,color,geometry,[x = 0,y = 0,z = 0] = [],[rx = 0,ry = 0,rz = 0] = [],size = 1) {
        const geo = geometry.index ? geometry.toNonIndexed() : geometry.clone();
        for (const id of Object.keys(geo.attributes)) if (id !== 'position' && id !== 'normal') geo.deleteAttribute(id);
        const [sx,sy,sz] = Array.isArray(size) ? size : [size,size,size];
        geo.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz)));
        const p = geo.attributes.position, n = geo.attributes.normal, base = new T.Color(COLOR[color] ?? color), colors = new Float32Array(p.count*3);
        for (let i=0;i<p.count;i++) {
            // A little wear, and shade where the light does not reach.
            const wear = .5+.5*Math.sin(p.getX(i)*31+p.getY(i)*47+p.getZ(i)*23), shade = kind === 'glow' ? 1 : (.76+.24*(n.getY(i)*.5+.5))*(.9+.1*wear);
            colors.set([base.r*shade,base.g*shade,base.b*shade],i*3);
        }
        geo.setAttribute('color',new T.BufferAttribute(colors,3));
        (this.parts[kind] ??= []).push(geo);
        return this;
    }
    build() {
        const group = new T.Group();
        for (const [kind,list] of Object.entries(this.parts)) {
            const m = new T.Mesh(mergeGeometries(list),once('m-'+kind,MATERIALS[kind]));
            m.castShadow = kind !== 'glow'; m.receiveShadow = true; group.add(m);
        }
        return group;
    }
}

// --- shapes ---------------------------------------------------------------------------
const ball = (r,w = 16,h = 12) => new T.SphereGeometry(r,w,h), rod = (r,l,top = r,sides = 12) => new T.CylinderGeometry(top,r,l,sides);
const hoop = (r,t,arc = TAU,sides = 28) => new T.TorusGeometry(r,t,7,sides,arc), block = (w,h,d,r = .03) => new RoundedBoxGeometry(w,h,d,3,Math.min(r,w*.45,h*.45,d*.45));
const lathe = (points,sides = 24) => new T.LatheGeometry(points.map(([r,y]) => new T.Vector2(r,y)),sides);
const curve = points => new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
const tube = (points,r,steps = 16) => new T.TubeGeometry(curve(points),steps,r,7);
/** A tube that runs out into a point. */
function horn(points,r,steps = 14) {
    const path = curve(points), geo = new T.TubeGeometry(path,steps,r,10), p = geo.attributes.position, at = new T.Vector3(), v = new T.Vector3();
    for (let i=0;i<=steps;i++) { path.getPointAt(i/steps,at); for (let j=0;j<=10;j++) { const k = i*11+j; v.fromBufferAttribute(p,k).sub(at).multiplyScalar(Math.max(.04,1-(i/steps)**1.4)).add(at); p.setXYZ(k,...v.toArray()); } }
    geo.computeVertexNormals(); return geo;
}
function extrude(points,depth,bevel = .012,holes = []) {
    const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y))); for (const h of holes) shape.holes.push(new T.Path(h.map(([x,y]) => new T.Vector2(x,y))));
    return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:8}).translate(0,0,-depth/2);
}

// How far the coat reaches around the waist and the neck, every 15 degrees from the rat's side over its back.
const BODY = {
    rookie:{top:1.31,waist:[.42,.41,.41,.43,.45,.5,.52,.49,.44,.41,.38,.37,.38,.4,.42,.43,.44,.45,.45,.45,.45,.45,.44,.43],neck:[.29,.27,.27,.29,.3,.32,.34,.32,.31,.3,.29,.31,.31,.33,.37,.4,.4,.4,.4,.4,.39,.37,.33,.31]},
    rogue:{top:1.33,waist:[.47,.45,.45,.46,.47,.51,.53,.5,.46,.43,.41,.4,.41,.42,.43,.44,.45,.45,.45,.45,.46,.46,.46,.46],neck:[.32,.3,.29,.3,.31,.32,.34,.32,.32,.32,.33,.34,.36,.38,.41,.42,.41,.4,.4,.4,.4,.4,.36,.34]},
    ninja:{top:1.36,waist:[.42,.4,.4,.43,.47,.52,.56,.52,.44,.4,.37,.36,.37,.39,.41,.43,.44,.45,.45,.45,.45,.45,.43,.42],neck:[.33,.3,.31,.32,.35,.38,.4,.38,.35,.34,.33,.33,.34,.36,.41,.42,.4,.4,.4,.39,.39,.39,.36,.34]},
    boxer:{top:1.42,waist:[.49,.49,.5,.52,.54,.6,.61,.58,.53,.49,.45,.43,.43,.43,.44,.45,.45,.45,.45,.46,.47,.48,.48,.48],neck:[.37,.36,.35,.38,.4,.42,.45,.43,.41,.39,.38,.38,.39,.42,.48,.5,.5,.48,.47,.48,.48,.47,.42,.39]},
    tank:{top:1.56,waist:[.69,.69,.67,.65,.65,.68,.7,.67,.64,.63,.63,.63,.61,.6,.55,.53,.52,.52,.52,.52,.54,.58,.62,.66],neck:[.51,.46,.44,.43,.42,.42,.42,.43,.44,.45,.47,.51,.55,.54,.54,.54,.52,.46,.44,.46,.5,.51,.48,.5]},
    champion:{top:1.42,waist:[.5,.5,.52,.52,.53,.56,.59,.55,.51,.49,.49,.48,.46,.45,.45,.45,.45,.45,.45,.45,.46,.48,.48,.49],neck:[.35,.34,.34,.34,.35,.38,.42,.4,.37,.36,.36,.38,.42,.44,.46,.46,.46,.45,.45,.45,.46,.46,.42,.38]}
};
const LOOP = {waist:{at:[0,.8,.22],normal:[0,0,1],up:[0,1,0]},neck:{at:[0,1,-.3],normal:[0,-.552,.834],up:[0,.834,.552]}};
/** A point on a loop: degrees from the side over the back, distance from the coat, and how far along the body. */
function around(body,loop,degrees,extra = 0,along = 0) {
    const {at,normal,up} = LOOP[loop], reach = BODY[body][loop], k = ((degrees/15)%24+24)%24, i = Math.floor(k), r = reach[i]+(reach[(i+1)%24]-reach[i])*(k-i)+extra, a = degrees*Math.PI/180, c = Math.cos(a)*r, s = Math.sin(a)*r;
    return [at[0]+c,at[1]+normal[1]*along+up[1]*s,at[2]+normal[2]*along+up[2]*s];
}
/** A band laid over the coat. `flare` lifts its far edge. */
function strap(body,loop,width,thick,{from = 0,to = 360,along = 0,extra = 0,flare = 0,steps = 56} = {}) {
    const v = [], f = [], lift = [[0,-.5],[1,-.5],[1,.5],[0,.5]];
    for (const [a,b] of [[0,1],[1,2],[2,3]]) {
        const base = v.length/3;
        for (let i=0;i<=steps;i++) { const d = from+(to-from)*i/steps; for (const k of [a,b]) { const [t,w] = lift[k]; v.push(...around(body,loop,d,extra+t*thick+(w > 0 ? flare : 0),along+w*width)); } }
        for (let i=0;i<steps;i++) { const q = base+i*2; f.push(q,q+1,q+2,q+1,q+3,q+2); }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(v,3)); geo.setIndex(f); geo.computeVertexNormals();
    // Seen from outside, whichever way the loop runs.
    const p = geo.attributes.position, n = geo.attributes.normal, mid = new T.Vector3(...LOOP[loop].at), at = new T.Vector3(), up = new T.Vector3(); let out = 0;
    for (let i=2*(steps+1);i<4*(steps+1);i++) out += at.fromBufferAttribute(p,i).sub(mid).dot(up.fromBufferAttribute(n,i));
    if (out < 0) { geo.setIndex(f.flatMap((_,i) => i%3 ? [] : [f[i],f[i+2],f[i+1]])); geo.computeVertexNormals(); }
    return geo;
}
const HEAD = [-.045,1.38,-.6], onHead = (x = 0,y = 0,z = 0) => [HEAD[0]+x,HEAD[1]+y,HEAD[2]+z];
const heart = (w,depth) => { const s = new T.Shape(); s.moveTo(0,-.5); s.bezierCurveTo(-.9,.1,-.5,.65,0,.28); s.bezierCurveTo(.5,.65,.9,.1,0,-.5); return new T.ExtrudeGeometry(s,{depth:depth/w,bevelEnabled:false,curveSegments:10}).scale(w,w,w); };

function windupKey(b,at,turn = [0,0,0],size = 1) {
    const g = new Bench();
    g.add('metal','brass',rod(.028,.2),[0,.1,0]);
    for (const s of [-1,1]) g.add('metal','brass',hoop(.085,.026),[s*.095,.27,0],[0,0,0],[1,1.15,1]);
    const key = g.build(); key.name = 'key'; key.position.set(...at); key.rotation.set(...turn); key.scale.setScalar(size); b.add(key); return key;
}
/** A cherry with a fuse for a stem. */
export const cherryBomb = () => once('cherry',() => {
    const b = new Bench();
    b.add('gloss','cherry',lathe([[0,-.19],[.1,-.165],[.175,-.07],[.19,.03],[.15,.13],[.07,.165],[0,.14]],22)); b.add('gloss',0xffb0a4,ball(.03,8,6),[-.09,.09,-.12],[.4,.5,0],[1,1.6,.5]);
    b.add('metal','brass',rod(.045,.05,.04),[0,.165,0]); b.add('cloth','leaf',tube([[0,.17,0],[.015,.28,0],[.07,.36,.02]],.014)); b.add('cloth','leaf',ball(.09,10,8),[-.07,.24,0],[0,.4,.5],[1,.12,.45]);
    b.add('glow',0xffb52e,new T.OctahedronGeometry(.045),[.075,.375,.02]); b.add('glow',0xfff2b0,new T.OctahedronGeometry(.025),[.075,.39,.02]);
    return b.build();
}).clone();

function fork() {
    const b = new Bench(), w = .17, tine = x => [[x-.022,1.42],[x-.016,1.9],[x+.016,1.9],[x+.022,1.42]];
    const outline = [[-.05,0],[-.065,.12],[-.035,.35],[-.03,.95],[-.06,1.1],[-w,1.24],...tine(-.145),...tine(-.048).map(([x,y]) => [x,y === 1.42 ? 1.38 : y]),...tine(.048).map(([x,y]) => [x,y === 1.42 ? 1.38 : y]),...tine(.145),[w,1.24],[.06,1.1],[.03,.95],[.035,.35],[.065,.12],[.05,0]];
    const geo = extrude(outline,.018,.012), p = geo.attributes.position;
    for (let i=0;i<p.count;i++) { const y = p.getY(i); p.setZ(i,p.getZ(i)+.16*Math.sin(T.MathUtils.clamp((y-1)/.9,0,1)*Math.PI)); }
    geo.computeVertexNormals(); b.add('metal','steel',geo,[0,0,0],[-Math.PI/2,0,0]);
    // Red tape where the paw goes.
    for (let i=0;i<5;i++) b.add('cloth',i%2 ? 0x8f2420 : 'red',hoop(.052,.02,TAU,12),[0,0,-.42-i*.045]);
    return b.build();
}
const spool = (b,at,r,h,thread,turn = [0,0,0]) => { const e = new T.Euler(...turn), y = d => new T.Vector3(0,d,0).applyEuler(e).add(new T.Vector3(...at)).toArray(); b.add('cloth',thread,lathe([[0,-h*.36],[r*.78,-h*.36],[r*.84,-h*.2],[r*.8,0],[r*.84,h*.2],[r*.78,h*.36],[0,h*.36]],20),at,turn); for (const s of [-1,1]) b.add('cloth','cork',rod(r,h*.13,r*.94,22),y(s*h*.43),turn); };

// --- one wardrobe for every kind --------------------------------------------------------
const OUTFIT = {
    /** Half a walnut for a helmet, two chillies for horns and the good silver for a lance. */
    berserker() {
        const helm = new Bench(), arms = new Bench();
        helm.add('cloth','walnut',lathe([[.3,-.05],[.305,.02],[.285,.13],[.2,.24],[.08,.295],[0,.3]],20),onHead(),[-.14,0,0]);
        for (const a of [-.5,0,.5]) helm.add('cloth',0x6b3f20,hoop(.285,.014,Math.PI,18),onHead(0,-.01,0),[-.14,Math.PI/2+a,0]);
        helm.add('metal','brass',hoop(.302,.03),onHead(0,-.035,.005),[Math.PI/2-.14,0,0]); helm.add('metal','brass',block(.05,.17,.03,.01),onHead(0,-.09,-.3),[-.1,0,0]);
        for (const s of [-1,1]) {
            helm.add('gloss','red',horn([[s*.24,.06,0],[s*.44,.1,-.02],[s*.55,.27,-.06],[s*.5,.48,-.12]],.085).translate(...HEAD));
            helm.add('metal','brass',hoop(.08,.024,TAU,14),onHead(s*.27,.065,0),[0,Math.PI/2,s*.2]);
            // War paint across both cheeks.
            for (const k of [0,1]) helm.add('cloth',0xe8d9b8,block(.018,.035,.2,.008),[-.045+s*(.215-k*.012),1.17-k*.075,-.72],[.35,s*-.32,0]);
        }
        const mane = [0x7a3a20,0x9a4a26,0x5e2c1a]; for (let i=0;i<22;i++) { const d = 12+i*7.4, a = around('rookie','neck',d,.02,.06+.05*(i%3)); arms.add('cloth',mane[i%3],horn([[0,0,0],[0,.03,.12],[0,-.05,.3]],.07,5),a,[.25*Math.sin(i*4),.6*Math.cos(d*Math.PI/180),0]); }
        const lance = new T.Group(), silver = fork(); lance.add(silver); silver.position.set(.42,.72,.62); silver.rotation.set(.05,.1,.12);
        return {head:helm.build(),armor:arms.build(),body:lance,held:'body',tint:0xffb59a};
    },
    /** A corner towel, and a guard he only drops when he swings. */
    boxer() {
        const towel = new Bench();
        towel.add('cloth','cream',strap('boxer','neck',.24,.045,{from:-38,to:218,extra:.012,flare:.03}));
        for (const s of [-1,1]) { const [x,y,z] = around('boxer','neck',s > 0 ? -38 : 218,.035); towel.add('cloth','cream',block(.05,.34,.22,.02),[x+s*.005,y-.15,z+.02],[.3,0,s*.1]); for (const k of [0,1]) towel.add('cloth','navy',block(.054,.028,.224,.008),[x+s*.012,y-.22-k*.055,z+.005],[.3,0,s*.1]); }
        return {armor:towel.build()};
    },
    /** A wilderness explorer with every badge, and a whistle he cannot wait to blow. */
    scout() {
        const hat = new Bench(), kit = new Bench();
        hat.add('cloth','khaki',lathe([[0,.27],[.09,.29],[.17,.26],[.225,.14],[.25,.02],[.27,0],[.5,-.02],[.52,-.005],[.5,.012],[.26,.03]],30),onHead(0,-.02,.02),[-.16,0,0]);
        for (const a of [0,1,2,3]) hat.add('cloth',0x7d5e34,ball(.055,8,6),onHead(.12*Math.cos(a*TAU/4+.78),.235,.02+.12*Math.sin(a*TAU/4+.78)),[0,0,0],[1,.5,1]);
        hat.add('cloth',0x6b2d22,lathe([[.262,.01],[.268,.075],[.25,.085]],30),onHead(0,-.01,.02),[-.16,0,0]);
        // One feather, stolen from the yard.
        const vane = extrude([[0,0],[.05,.08],[.07,.25],[.045,.42],[0,.52],[-.045,.4],[-.05,.22],[-.03,.07]],.006,.004); hat.add('cloth',0x3f8f8a,vane,onHead(.25,.03,.05),[-.35,.5,-.42]); hat.add('cloth','cream',rod(.008,.56,.006,6),onHead(.355,.26,-.03),[-.35,.5,-.42]);
        kit.add('cloth',0xe2882c,strap('rookie','neck',.12,.05,{extra:.005})); const [x,y,z] = around('rookie','neck',270,.05); kit.add('cloth','walnut',hoop(.05,.028,TAU,12),[x-.03,y,z],[Math.PI/2+.6,0,0]);
        for (const s of [-1,1]) kit.add('cloth',0xe2882c,extrude([[0,0],[.1,-.14],[.03,-.25],[-.03,-.12]],.02,.008),[x-.03+s*.02,y-.02,z-.02],[.15,0,s*.35],[s,1,1]);
        // Binoculars made of two thread spools.
        for (const s of [-1,1]) { spool(kit,[s*.11,1.47,.12],.1,.3,'navy',[Math.PI/2,0,0]); kit.add('gloss',0x9be3ff,new T.CircleGeometry(.08,18),[s*.11,1.47,-.045],[0,Math.PI,0]); } kit.add('metal','brass',rod(.022,.12),[0,1.47,.12],[0,0,Math.PI/2]);
        kit.add('cloth','leather',strap('rookie','waist',.07,.025,{along:.1})); kit.add('metal','brass',hoop(.06,.018,TAU,4),around('rookie','waist',45,.04,.1),[0,Math.PI/2,.8]);
        const whistle = new Bench(); whistle.add('metal','gold',rod(.06,.07,.06,18),[0,0,0],[0,0,Math.PI/2]); whistle.add('metal','gold',block(.055,.045,.15,.012),[0,.035,-.07]); whistle.add('cloth','black',block(.04,.012,.03,.004),[0,.06,-.05]); whistle.add('metal','gold',hoop(.025,.008,TAU,10),[0,-.02,.075]);
        const w = whistle.build(); w.position.set(-.09,.93,-1.13); w.rotation.set(0,Math.PI+.1,0);
        const head = hat.build(); head.add(w); return {head,armor:kit.build(),prop:w,propFor:'signal',perch:1.62};
    },
    /** A mint tin of plasters and somebody's paper cap. */
    medic() {
        const cap = new Bench(), kit = new Bench();
        cap.add('cloth','cream',extrude([[-.24,0],[-.29,.17],[-.13,.22],[0,.24],[.13,.22],[.29,.17],[.24,0]],.03,.014),onHead(0,-.0,-.16),[.22,0,0]); cap.add('cloth',0xe7ddca,lathe([[.24,0],[.25,.1],[.2,.15],[0,.16]],22),onHead(0,-.01,.02),[-.1,0,0],[1,1,.8]);
        cap.add('cloth','red',heart(.12,.02),onHead(.0,.13,-.215),[.22+Math.PI*0,Math.PI,0]);
        kit.add('cloth','leather',strap('rookie','waist',.08,.025,{along:.02})); 
        const y = 1.5, z = .24; kit.add('gloss','cream',block(.72,.36,.5,.09),[0,y,z]); kit.add('gloss','red',block(.75,.07,.53,.035),[0,y+.12,z]); for (const s of [-1,1]) { kit.add('metal','brass',block(.03,.1,.12,.01),[s*.375,y+.09,z]); kit.add('gloss','red',heart(.24,.02),[s*.352,y-.07,z],[0,s*Math.PI/2,0]); } kit.add('gloss','red',heart(.24,.02),[0,y-.07,z-.268],[0,Math.PI,0]); kit.add('gloss','red',heart(.24,.02),[0,y-.07,z+.25]);
        kit.add('metal','steel',tube([[-.13,y+.17,z],[-.11,y+.27,z],[.11,y+.27,z],[.13,y+.17,z]],.018));
        for (const s of [-1,1]) kit.add('cloth','leather',block(.05,.5,.06,.015),[s*.31,y-.23,z-.12],[0,0,s*.18]);
        // A thermometer under one strap and a roll of bandage under the other.
        kit.add('cloth','cream',rod(.09,.2,.09,20),[-.44,1.28,.12],[Math.PI/2,0,.2]); kit.add('cloth',0xd9ccb2,hoop(.05,.008,TAU,16),[-.44,1.28,.018]); kit.add('gloss',0xeef6f4,rod(.022,.42,.022,8),[.43,1.3,.12],[Math.PI/2-.3,0,0]); kit.add('gloss','red',ball(.034,10,8),[.43,1.235,-.09]);
        return {head:cap.build(),armor:kit.build(),perch:1.85,tint:0xfff0e0};
    },
    /** Two letter openers and a scarf that arrives a moment later. */
    ninja() {
        const kit = new Bench();
        for (const s of [-1,1]) {
            const turn = [.5,0,s*.95], e = new T.Euler(...turn), at = d => new T.Vector3(0,d,0).applyEuler(e).add(new T.Vector3(0,1.48,.12+s*.03)).toArray();
            kit.add('gloss',0x2b1a38,block(.085,.78,.05,.02),at(-.22),turn); kit.add('metal','gold',block(.1,.05,.066,.015),at(-.6),turn); kit.add('metal','gold',lathe([[0,-.012],[.1,-.012],[.1,.012],[0,.012]],18),at(.2),turn);
            kit.add('cloth','plum',rod(.036,.34,.036,10),at(.385),turn); for (let i=0;i<4;i++) kit.add('cloth',0xe8d7ae,new T.OctahedronGeometry(.03),at(.27+i*.078),turn,[.7,1,1.35]); kit.add('metal','gold',ball(.046,10,8),at(.57));
        }
        kit.add('cloth',0xb32a3c,strap('ninja','neck',.13,.06,{extra:.004})); const [x,y,z] = around('ninja','neck',128,.06); kit.add('cloth',0xb32a3c,ball(.075,12,9),[x,y,z]);
        const armor = kit.build(), tails = new T.Group(); tails.name = 'tails'; tails.position.set(x,y,z); armor.add(tails);
        for (const s of [0,1]) { const m = new T.Mesh(new T.PlaneGeometry(.15,1.05,1,10).rotateX(-Math.PI/2).rotateY(Math.PI).translate(0,0,.52),once('m-scarf',() => new T.MeshStandardMaterial({color:0xb32a3c,roughness:.85,side:T.DoubleSide}))); m.rotation.y = -.35-.5*s; m.castShadow = true; tails.add(m); }
        return {armor,cloth:[0x3b2d62,0xc02c48],perch:1.5};
    },
    /** Cherries for lunch, a match to finish. He loves it when a plan comes together. */
    grenadier() {
        const kit = new Bench(), head = new Bench();
        kit.add('cloth','leather',strap('rogue','waist',.13,.03,{along:-.1})); kit.add('cloth',0x8a5a36,strap('rogue','waist',.02,.036,{along:-.155})); kit.add('cloth',0x8a5a36,strap('rogue','waist',.02,.036,{along:-.045}));
        const armor = kit.build(); [-8,28,62,118,152,188].forEach((d,i) => { const c = cherryBomb(); c.position.set(...around('rogue','waist',d,.13,-.1)); c.rotation.set(-.2,i,(d-90)*Math.PI/180*.8); c.scale.setScalar(.62); armor.add(c); });
        // A box of matches rides on his back.
        const box = new Bench(); box.add('cloth','navy',block(.46,.2,.32,.015),[0,1.5,.42]); box.add('cloth','cream',block(.4,.16,.36,.01),[0,1.5,.44]); box.add('cloth',0xd9a62e,new T.CircleGeometry(.075,24),[0,1.602,.42],[-Math.PI/2,0,0]); box.add('cloth',0x4a2a22,block(.01,.14,.3,.004),[.232,1.5,.42]); for (let i=0;i<5;i++) { box.add('cloth',0xe6c48c,block(.022,.022,.16,.004),[-.14+i*.07,1.53,.64+.02*(i%2)]); box.add('gloss','red',ball(.024,8,6),[-.14+i*.07,1.53,.73+.02*(i%2)]); } armor.add(box.build()); mergeParts(armor); for (const m of armor.children) m.castShadow = m.material !== cache.get('m-glow');
        head.add('cloth',0xe6c48c,block(.028,.028,.36,.006),[-.02,1.0,-1.2],[.15,-.75,0]); head.add('glow',0xff7a26,ball(.034,8,6),[.115,1.03,-1.325]);
        const held = cherryBomb(), arm = new T.Group(); held.position.set(.42,.26,-.62); held.rotation.set(0,1,.15); held.scale.setScalar(1.05); arm.add(held);
        return {armor,head:head.build(),body:arm,held:'cherry',perch:1.66,tint:0xe8c8a8};
    },
    /** Hard hat, tool belt and a toy that shoots back. */
    engineer() {
        const hat = new Bench(), kit = new Bench(), pack = new Bench();
        hat.add('gloss','yellow',lathe([[.4,-.02],[.41,0],[.31,.025],[.3,.09],[.25,.2],[.14,.27],[0,.29]],28),onHead(0,-.02,-.01),[-.14,0,0]); hat.add('gloss',0xffd25a,hoop(.283,.034,Math.PI*.92,20),onHead(0,0,-.01),[-.14,Math.PI/2,.12]); for (const s of [-1,1]) hat.add('gloss',0xffd25a,hoop(.268,.02,Math.PI*.8,18),onHead(s*.1,-.01,-.01),[-.14,Math.PI/2,.3]);
        hat.add('metal','dark',rod(.075,.07,.075,18),onHead(0,.07,-.315),[Math.PI/2-.2,0,0]); hat.add('glow',0xfff3c4,ball(.06,14,8),onHead(0,.075,-.34),[0,0,0],[1,1,.45]);
        kit.add('cloth','leather',strap('rookie','waist',.12,.03,{along:.14})); kit.add('cloth','leather',strap('rookie','neck',.08,.025,{along:.05}));
        for (const d of [8,38,142,172]) { const [x,y,z] = around('rookie','waist',d,.07,.14); kit.add('cloth',0x8a5a36,block(.09,.2,.19,.025),[x,y-.04,z],[0,0,(d < 90 ? d : d-180)*Math.PI/180*.8]); }
        // Spanner on the left, screwdriver on the right.
        const jaw = []; for (let i=0;i<=14;i++) { const a = Math.PI*.5+.55+i/14*(TAU-1.1); jaw.push([Math.cos(a)*.105,.36+Math.sin(a)*.105]); } kit.add('metal','steel',extrude([[-.032,-.3],[-.032,.27],...jaw.filter(([,y]) => y > .27).slice().reverse().map(([x,y]) => [-x,y]),[.032,.27],[.032,-.3]].filter((p,i,l) => !i || Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1]) > .004),.03,.01),[.54,1.0,.3],[-.5,Math.PI/2,0]);
        kit.add('gloss','red',rod(.045,.2,.038,8),[-.53,1.1,.34],[-.4,0,0]); kit.add('metal','steel',rod(.016,.26,.016,6),[-.53,.9,.43],[-.4,0,0]);
        spool(pack,[0,1.55,.32],.2,.38,0xd8563a,[0,0,Math.PI/2]); pack.add('cloth','cork',rod(.05,.36,.055,14),[0,1.76,.22],[Math.PI/2,0,0]); pack.add('cloth',0x4e7fb0,rod(.055,.62,.055,14),[.02,1.42,.62],[0,0,Math.PI/2]); pack.add('cloth',0xdfeaf2,rod(.042,.63,.042,14),[.02,1.42,.62],[0,0,Math.PI/2]);
        const toy = pack.build(); windupKey(toy,[.2,1.55,.32],[0,0,-Math.PI/2],.8);
        const armor = kit.build(); armor.add(toy); return {head:hat.build(),armor,held:'pack',pack:toy,perch:1.75,tint:0xffe6cc};
    },
    /** A saucepan, three hoops of a barrel and a key in the back: a tank that runs on cheese. */
    juggernaut() {
        const pan = new Bench();
        pan.add('metal',0x9aa3ac,lathe([[.4,-.05],[.42,-.045],[.42,-.02],[.385,-.01],[.375,.28],[.34,.325],[0,.335]],30),onHead(0,-.02,.05),[-.12,0,0]); pan.add('metal','brass',lathe([[.379,.03],[.389,.035],[.389,.075],[.379,.08]],30),onHead(0,-.02,.05),[-.12,0,0]);
        pan.add('metal','dark',block(.09,.03,.18,.01),onHead(.4,.14,.1),[0,-1.2,0]); pan.add('cloth','walnut',rod(.05,.55,.038,12),onHead(.72,.17,.22),[0,.33,Math.PI/2-.08]); for (const s of [-.04,.04]) pan.add('metal','brass',ball(.018,8,6),onHead(.39,.14+s,.06));
        // A dent for every cat so far.
        for (let i=0;i<4;i++) pan.add('metal','dark',block(.012,.09,.008,.002),onHead(-.2+i*.055,.17,-.325),[-.12,0,.12]);
        const armor = new T.Group(), shell = new T.Group(); shell.name = 'shell'; armor.add(shell);
        [-.18,.14,.46].forEach((along,i) => {
            const b = new Bench(), extra = .05+.03*(1-Math.abs(i-1));
            b.add('metal',[0x8b949d,0x9aa3ac,0x8b949d][i],strap('tank','waist',.31,.05,{from:-22,to:202,along,extra})); for (const e of [-.145,.145]) b.add('metal','brass',strap('tank','waist',.035,.066,{from:-23,to:203,along:along+e,extra}));
            for (const d of [-14,18,50,130,162,194]) b.add('metal','brass',ball(.03,8,6),around('tank','waist',d,extra+.05,along)); shell.add(b.build());
        });
        const rest = new Bench(); for (const s of [-1,1]) { rest.add('cloth','leather',strap('tank','waist',.06,.02,{along:s*.2+.12,extra:.01})); } armor.add(rest.build());
        const key = windupKey(armor,[0,1.5,.98],[.95,0,0],1.7); key.name = 'key';
        return {head:pan.build(),armor,shell,perch:1.75,tint:0xb9b9c4};
    },
    /** Somebody's best curtains, a rope of corks and a wooden spoon with a candle on it. */
    summoner() {
        const hood = hatModels.hood(), robe = new Bench(), staff = new Bench(), head = new T.Group(), arm = new T.Group();
        hood.rotation.set(.14,Math.PI,0); hood.position.set(...onHead(0,-.03,-.01)); hood.scale.setScalar(.8); head.add(hood);
        // The robe falls from the shoulders to the floor and drags a little.
        const v = [], f = [], rows = 10, cols = 30; for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) { const u = j/rows, d = -34+248*i/cols, [x,y,z] = around('rogue','waist',d,.045+.13*u*u+.02*Math.sin(i*1.9)*u,-.46+1.3*u); v.push(x,y-.05*u,z); } for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) { const q = j*(cols+1)+i; f.push(q,q+cols+1,q+1,q+1,q+cols+1,q+cols+2); }
        const cloth = new T.BufferGeometry(); cloth.setAttribute('position',new T.Float32BufferAttribute(v,3)); cloth.setIndex(f); cloth.computeVertexNormals(); robe.add('cloth',0x5a3180,cloth);
        robe.add('metal','gold',strap('rogue','waist',.055,.02,{from:-34,to:214,along:.84,extra:.17})); robe.add('cloth',0x3d1f59,strap('rogue','neck',.2,.05,{extra:.01,flare:.05}));
        for (let i=0;i<9;i++) { const d = 206+i*16, [x,y,z] = around('rogue','neck',d,.1); robe.add('cloth',i === 4 ? 0xffcb45 : 'cork',ball(i === 4 ? .09 : .045,10,8),[x,y-.03,z]); }
        staff.add('cloth','walnut',rod(.034,1.55,.028,10),[0,0,0]); staff.add('cloth','walnut',ball(.15,16,12),[0,.86,0],[0,0,0],[1,1.35,.45]); staff.add('cloth',0xe9dcc0,rod(.075,.26,.07,14),[0,1.12,-.02]); staff.add('cloth',0xe9dcc0,ball(.1,12,8),[0,1,-.02],[0,0,0],[1,.4,1]); staff.add('glow',0x7dffa0,horn([[0,0,0],[.02,.1,0],[0,.24,0]],.055,8),[0,1.24,-.02]); for (let i=0;i<4;i++) staff.add('metal','gold',hoop(.038,.012,TAU,12),[0,.3+i*.05,0],[Math.PI/2,0,0]);
        const spoon = staff.build(); spoon.position.set(.52,.78,-.5); spoon.rotation.set(-.12,0,-.1); arm.add(spoon);
        return {head,armor:robe.build(),body:arm,held:'body',souvenir:hood,perch:2.1,tint:0xb9a2c8};
    },
    /** He comes in peace. The whisk says otherwise. */
    alien() {
        const cap = hatModels.antenna(), face = new Bench(), suit = new Bench(), head = new T.Group(), arm = new T.Group(), ray = new Bench();
        cap.rotation.set(.14,Math.PI,0); cap.position.set(...onHead(0,.0,.0)); cap.scale.setScalar(.72); head.add(cap);
        for (const s of [-1,1]) { face.add('gloss',0x0a0d12,ball(.125,18,14),onHead(s*.165,-.03,-.2),[.25,s*-.5,s*-.55],[.85,1.45,.55]); face.add('glow',0xeafff8,ball(.02,8,6),onHead(s*.165-.03,.05,-.275)); }
        head.add(face.build());
        // A suit of baking foil, quilted, with a light for every planet he has been thrown off.
        for (const [k,along] of [-.22,-.02,.18,.38].entries()) suit.add('metal',k%2 ? 0xb8c6d2 : 0xdce8f0,strap('rookie','waist',.2,.05,{from:-30,to:210,along,extra:.03})); suit.add('metal',0xdce8f0,strap('rookie','neck',.16,.05,{extra:.02,flare:.09}));
        for (let i=0;i<7;i++) suit.add('glow',[0x6ff0ff,0xff7ad0,0xffe27a][i%3],ball(.04,10,8),around('rookie','waist',18+i*24,.1,.08));
        for (const s of [-1,1]) { suit.add('gloss',0xc93a4e,horn([[0,0,0],[s*.1,.16,.12],[s*.12,.34,.34]],.11,8),[s*.2,1.36,.3]); }
        ray.add('gloss','red',rod(.05,.36,.045,12),[0,0,0],[Math.PI/2,0,0]); for (let i=0;i<6;i++) ray.add('metal','steel',tube([[0,0,0],[Math.cos(i*TAU/6)*.12,Math.sin(i*TAU/6)*.12,-.18],[0,0,-.42]],.012,12),[0,0,-.18]); ray.add('glow',0x6ff0ff,ball(.06,12,9),[0,0,-.4]);
        const whisk = ray.build(); whisk.position.set(.44,.62,-.62); whisk.rotation.set(.1,-.12,0); arm.add(whisk);
        return {head,armor:suit.build(),body:arm,held:'body',souvenir:cap,perch:1.95,tint:0x86f062};
    }
};

/** A flat iron with its point forward, worn on one shoulder. */
function flatIron(side) {
    const b = new Bench(), sole = k => { const p = []; for (let i=0;i<=16;i++) { const u = i/16; p.push([(-.29*(1-u**2.6))*k,(-.38+.86*u)*k]); } return [...p,...p.slice(0,-1).reverse().map(([x,y]) => [-x,y])]; };
    b.add('metal',0xe2e7ec,extrude(sole(1),.04,.016)); b.add('metal','brass',extrude(sole(.93),.03,.012),[0,.01,.045]); b.add('metal',0x4a5260,extrude(sole(.82),.1,.035),[0,.01,.13]);
    b.add('metal','brass',rod(.03,.17,.024),[0,-.18,.27],[Math.PI/2,0,0]); b.add('metal','brass',rod(.03,.17,.024),[0,.2,.27],[Math.PI/2,0,0]); b.add('gloss','black',tube([[0,-.27,.34],[0,-.14,.375],[0,.1,.375],[0,.27,.33]],.05,14)); b.add('gloss','red',rod(.055,.03,.05,16),[0,.02,.215],[Math.PI/2,0,0]);
    for (const s of [-1,1]) for (const y of [-.24,-.02,.2]) b.add('metal','gold',ball(.022,8,6),[s*.205*(1-(Math.max(0,y+.2)/.75)**2),y,.185]);
    const g = b.build(); // Handle out, point forward and a little up.
    const out = new T.Vector3(side*.86,.5,-.08).normalize(), tip = new T.Vector3(0,.22,-1).addScaledVector(out,-new T.Vector3(0,.22,-1).dot(out)).normalize();
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(tip,out),tip,out)); g.position.set(side*.5,1.02,.0); return g;
}
/** The strap and gold of the house title. */
export function titleBelt(body = 'champion') {
    return once('belt-'+body,() => {
        const b = new Bench(); b.add('cloth',0x2a1512,strap(body,'neck',.2,.045,{extra:.02})); for (const s of [-1,1]) b.add('metal','gold',strap(body,'neck',.018,.056,{along:s*.085,extra:.02}));
        const plate = (w,h) => { const p = []; for (let i=0;i<28;i++) { const a = i/28*TAU, k = 1+.055*Math.cos(a*8); p.push([Math.cos(a)*w*k,Math.sin(a)*h*k]); } return p; };
        const lay = (d,w,h,front = null) => { let [x,y,z] = around(body,'neck',d,.085); const [cx,cy,cz] = around(body,'neck',d,0), out = front ? new T.Vector3(...front).normalize() : new T.Vector3(x-cx,y-cy,z-cz).normalize(); if (front) y += .1, z -= .06; const q = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),out)), turn = [q.x,q.y,q.z], at = k => [x+out.x*k,y+out.y*k,z+out.z*k];
            b.add('metal','gold',extrude(plate(w,h),.03,.014),at(0),turn); b.add('gloss',0x7c1420,extrude(plate(w*.76,h*.76),.016,.006),at(.025),turn); b.add('metal','gold',extrude(plate(w*.62,h*.62),.016,.006),at(.036),turn); return {at,turn}; };
        const {at,turn} = lay(270,.25,.2,[0,-.12,-1]), star = []; for (let i=0;i<10;i++) { const a = -Math.PI/2+i/10*TAU, r = i%2 ? .045 : .105; star.push([Math.cos(a)*r,Math.sin(a)*r]); } b.add('gloss','red',extrude(star,.02,.008),at(.056),turn); b.add('gloss',0xffe6a2,ball(.028,10,8),at(.075));
        for (const d of [220,320]) lay(d,.12,.12);
        return b.build();
    }).clone();
}
const tinCrown = () => { const b = new Bench(), p = []; for (let i=0;i<=30;i++) p.push([i/30*TAU,.13+(i%6 === 3 ? .19 : Math.abs(i%6-3) === 2 ? .07 : i%6 === 0 ? .0 : .02)]); const v = [], f = []; for (const r of [.25,.232]) for (const [a,h] of p) v.push(Math.cos(a)*r,0,Math.sin(a)*r,Math.cos(a)*(r+h*.22),h,Math.sin(a)*(r+h*.22)); for (const o of [0,62]) for (let i=0;i<30;i++) { const q = o+i*2; o ? f.push(q,q+2,q+1,q+1,q+2,q+3) : f.push(q,q+1,q+2,q+1,q+3,q+2); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(v,3)); geo.setIndex(f); geo.computeVertexNormals(); b.add('metal','gold',geo,onHead(0,.0,.03),[-.16,0,0]); b.add('metal','gold',hoop(.25,.026),onHead(0,.0,.03),[Math.PI/2-.16,0,0]);
    for (let i=0;i<5;i++) { const a = (i+.5)/5*TAU; b.add('gloss',i%2 ? 0x2d6fc4 : 'red',ball(.03,10,8),onHead(Math.cos(a)*.262,.07,.03+Math.sin(a)*.262)); b.add('metal','gold',ball(.026,8,6),onHead(Math.cos(a)*.325,.345,.03+Math.sin(a)*.325)); } return b.build(); };

// --- what an elite carries on top -------------------------------------------------------
const FLAG = 0xffcf4a;
const EXTRA = {
    enraged(b,top) { for (const s of [-1,1]) { b.add('glow',0xff5a1e,horn([[0,0,0],[s*.05,.16,.02],[s*-.02,.4,.08]],.1,8),[s*.17-.04,1.42,-.5]); b.add('glow',0xffd34a,horn([[0,0,0],[s*.03,.1,.02],[s*-.01,.24,.05]],.06,8),[s*.17-.04,1.42,-.515]); } },
    armored(b,top,body) { for (let i=0;i<5;i++) b.add('metal',i%2 ? 0x9fb4c4 : 0xd5e2ec,strap(body,'waist',.105,.035+.018*(i%2),{from:-30,to:210,along:-.1+i*.1,extra:.05})); for (const e of [-.16,.36]) b.add('metal','brass',strap(body,'waist',.03,.075,{from:-31,to:211,along:e,extra:.045})); },
    volatile(b,top) { for (const [x,y] of [[-.1,0],[.1,0],[0,.165]]) { b.add('gloss','red',rod(.09,.58,.09,16),[x,top+.12+y,.3],[Math.PI/2,0,0]); for (const s of [-1,1]) b.add('cloth','cream',rod(.093,.04,.093,16),[x,top+.12+y,.3+s*.27],[Math.PI/2,0,0]); } b.add('cloth','black',block(.42,.36,.07,.05),[0,top+.17,.3],[0,0,0],[.98,.96,1]); b.add('cloth',0xd8c49a,tube([[0,top+.28,.0],[.02,top+.42,-.08],[.1,top+.46,-.02]],.014)); b.add('glow',0xffc23a,new T.OctahedronGeometry(.07),[.1,top+.48,-.02]); },
    vampiric(b,top,body) { b.add('cloth',0x1b1218,strap(body,'neck',.4,.02,{from:-20,to:200,along:-.02,extra:.04,flare:-.02})); const v = [], f = []; for (let j=0;j<=6;j++) for (let i=0;i<=16;i++) { const u = j/6, d = -4+188*i/16; const [x,y,z] = around(body,'waist',d,.05+.07*u,-.42+1.15*u); v.push(x,y+(u > .7 ? -.05*(u-.7) : 0)+.012*Math.sin(i*2.4)*u,z); } for (let j=0;j<6;j++) for (let i=0;i<16;i++) { const q = j*17+i; f.push(q,q+17,q+1,q+1,q+17,q+18); }
        const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(v,3)); geo.setIndex(f); geo.computeVertexNormals(); b.add('cloth',0x2a1420,geo); b.add('cloth',0xb3162e,strap(body,'neck',.36,.012,{from:-18,to:198,along:-.03,extra:.022})); const [x,y,z] = around(body,'neck',270,.05); b.add('gloss',0xe01f3d,ball(.06,12,9),[x-.02,y,z]); b.add('metal','gold',hoop(.062,.016,TAU,16),[x-.02,y,z],[.5,0,0]); },
    electric(b,top) { b.add('gloss',0x24272e,block(.4,.32,.5,.04),[0,top+.17,.34]); b.add('gloss',0xd98a2c,block(.41,.33,.17,.04),[0,top+.17,.18]); b.add('metal','steel',rod(.055,.07,.055,6),[-.1,top+.17,.07],[Math.PI/2,0,0]); b.add('metal','steel',rod(.05,.07,.06,14),[.1,top+.17,.07],[Math.PI/2,0,0]); b.add('glow',0xfff08a,extrude([[0,.13],[-.075,-.02],[-.012,-.02],[-.03,-.14],[.075,.03],[.012,.03],[.03,.13]],.01,.002),[0,top+.34,.36],[-Math.PI/2,0,0]); b.add('cloth','black',strap('rookie','waist',.05,.02,{along:.12,extra:.02})); },
    commander(b,top,body) { b.add('cloth',0xe6c48c,rod(.026,1.15,.022,8),[.12,top+.5,.42]); b.add('gloss','red',ball(.05,10,8),[.12,top+1.1,.42]); const v = [], f = []; for (let i=0;i<=8;i++) { const u = i/8, w = .06*Math.sin(u*7); v.push(.12+w,top+1.02,.44+u*.72,.12+w,top+.62+(i === 8 ? .0 : 0),.44+u*.72-(i === 8 ? 0 : 0)); } for (let i=0;i<8;i++) { const q = i*2; f.push(q,q+1,q+2,q+1,q+3,q+2); } const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(v,3)); geo.setIndex(f); geo.computeVertexNormals(); b.add('cloth',FLAG,geo);
        for (const s of [-1,1]) { const [x,y,z] = around(body,'waist',s > 0 ? 40 : 140,.04,-.26); b.add('metal','gold',ball(.15,14,8),[x,y,z],[0,0,s*-.8],[1,.35,1]); for (let i=0;i<7;i++) { const a = i/6*Math.PI-Math.PI/2; b.add('metal','gold',rod(.018,.13,.014,6),[x+s*.12*Math.cos(a),y-.07,z+.14*Math.sin(a)]); } } },
    duplicating(b,top) { const doll = [[-.07,0],[-.09,.16],[-.2,.24],[-.18,.3],[-.07,.27],[-.08,.36],[-.15,.42],[-.11,.52],[-.04,.47],[.04,.47],[.11,.52],[.15,.42],[.08,.36],[.07,.27],[.18,.3],[.2,.24],[.09,.16],[.07,0],[0,.08]]; for (const [i,x] of [-.38,0,.38].entries()) b.add('cloth',i === 1 ? 0xf0dcff : 0xc79bf2,extrude(doll,.012,.004),[x,top+.06-.05*Math.abs(i-1),.3+.06*Math.abs(i-1)],[0,x*.6,0],1.15); }
};
export const ELITE = {enraged:0xff4a2a,armored:0xbfdcf0,volatile:0xff9a22,vampiric:0xff3a72,electric:0x5ce0ff,commander:0xffd84e,duplicating:0xc98cff};

/** Fasten one part to a bone, exactly where it was drawn. */
function fasten(a,part,bone) {
    const fit = new T.Group(); fit.scale.setScalar(a.size); a.body.add(fit); fit.add(part); a.root.updateMatrixWorld(true); a.rat.bones[bone].attach(part); fit.removeFromParent();
}
const furOf = a => a.rat.materials.filter(m => m.name.startsWith('fur'));

/** Dress a newly hired rat for its job. */
export function dress(a,body) {
    a.shape = body; a.fur = furOf(a); a.perch = BODY[body].top;
    if (a.kind === 'champion') {
        a.plates = []; a.rat.model.traverse(o => { if (o.isMesh && ['plate','gold','velvet','trim','gem','dark'].includes(o.material.name)) a.plates.push(o); });
        for (const side of [-1,1]) { const iron = flatIron(side); fasten(a,iron,'armor'); a.plates.push(iron); }
        a.belt = titleBelt(); fasten(a,a.belt,'body'); a.crown = tinCrown(); fasten(a,a.crown,'head');
        for (const side of [-1,1]) { const mitt = glove(side); mitt.scale.setScalar(.43); mitt.position.set(side > 0 ? .2 : -.24,.42,-.4); mitt.rotation.x = .85; fasten(a,mitt,side > 0 ? 'FL' : 'FR'); }
        return;
    }
    const make = OUTFIT[a.kind]; if (!make) return;
    const outfit = make(); for (const bone of ['head','armor','body']) if (outfit[bone]) fasten(a,outfit[bone],bone);
    a.outfit = outfit; a.perch = outfit.perch ?? a.perch; if (outfit.shell) a.shell = outfit.shell;
    if (outfit.tint) for (const m of a.fur) m.color.setHex(outfit.tint);
    if (outfit.cloth) for (const m of a.rat.materials) if (m.name === 'black') m.color.setHex(outfit.cloth[0]); else if (m.name === 'red') m.color.setHex(outfit.cloth[1]);
    a.keys = []; for (const bone of ['head','armor']) outfit[bone]?.traverse(o => { if (o.name === 'key') a.keys.push(o); if (o.name === 'tails') a.tails = o; });
    if (outfit.body) a.weapon = outfit.body, a.weaponAt = outfit.body.position.clone();
}
/** Hang an elite's trouble on whoever has it. Every pair of rat and trouble is built once. */
export function decorate(a,mod) {
    a.extras ??= {}; for (const [id,g] of Object.entries(a.extras)) g.visible = id === mod;
    const own = a.fur ?? (a.fur = furOf(a)); for (const m of own) { m.emissive.setHex(mod ? ELITE[mod] : 0xffd9b8); m.emissiveIntensity = mod ? .3 : .2; }
    if (!mod || a.extras[mod]) return;
    const top = Math.max(a.perch,BODY[a.shape].top);
    const g = once('extra-'+mod+a.shape+top,() => { const b = new Bench(); EXTRA[mod](b,top,a.shape); return b.build(); }).clone();
    // Attach in the rest pose, so the part lands where it was drawn.
    const now = Object.values(a.rat.bones).map(bone => [bone,bone.quaternion.clone()]); for (const [bone] of now) if (a.rest.has(bone)) bone.quaternion.copy(a.rest.get(bone));
    fasten(a,g,mod === 'enraged' ? 'head' : 'armor'); for (const [bone,q] of now) bone.quaternion.copy(q);
    a.extras[mod] = g;
}
/** Small life in the gear: scarves, keys, flames, and things that are gone once they are used. */
export function wear(a,r,time,game) {
    const {state} = r;
    if (a.shell) a.shell.children.forEach((band,i) => { band.visible = r.armor > (r.mod === 'armored' ? 10 : 6)*[1/3,2/3,0][i]; });
    if (a.keys) for (const k of a.keys) k.rotation.y = time*(state === 'dash' ? 26 : state === 'windup' || state === 'build' ? 12 : 2.4);
    if (a.tails) a.tails.children.forEach((m,s) => { m.rotation.x = -.1+.14*Math.sin(time*(r.moving || state === 'dash' ? 15 : 4)+s*1.7); m.rotation.z = .25*Math.sin(time*3+s); m.scale.z = state === 'dash' ? 1.35 : 1; });
    if (a.outfit?.prop) a.outfit.prop.visible = state === a.outfit.propFor;
    if (a.outfit?.held === 'cherry') a.weapon.visible = r.hp > 0 && !game.bombs.some(b => b.owner === r);
    if (a.outfit?.held === 'pack') a.outfit.pack.visible = !game.turrets.some(t => t.owner === r);
    if (a.outfit?.held === 'body') a.weapon.visible = r.hp > 0;
    if (a.outfit?.souvenir) a.outfit.souvenir.visible = !r.stripped;
    const extra = r.mod && a.extras?.[r.mod]; if (!extra) return;
    extra.visible = r.hp > 0 && (r.mod !== 'armored' || r.armor > 0 && !a.shell);
    if (r.mod === 'enraged') { const wild = r.hp < r.full/2 ? 1.5 : 1; extra.children[0].scale.y = 1; for (const m of a.fur) m.emissiveIntensity = (.26+.12*Math.sin(time*(wild > 1 ? 22 : 8)))*wild; }
    if (r.mod === 'electric' || r.mod === 'volatile') for (const m of a.fur) m.emissiveIntensity = .22+.2*Math.max(0,Math.sin(time*(r.mod === 'electric' ? 31 : 6))*Math.sin(time*7));
}

/** The engineer's toy: a soup tin on clothes pegs with a cork in the barrel and a key in its back. Faces +z. */
export function tinTurret(sheet) {
    const root = new T.Group(), top = new T.Group(), legs = new Bench(), b = new Bench(); root.add(top); top.position.y = .4;
    for (let i=0;i<3;i++) { const a = i*TAU/3+Math.PI/6, x = Math.sin(a), z = Math.cos(a); legs.add('cloth',0xd9ab6c,block(.05,.44,.075,.014),[x*.17,.19,z*.17],[z*-.55,0,x*.55]); legs.add('metal','steel',hoop(.036,.009,TAU,12),[x*.15,.24,z*.15],[0,a,0]); legs.add('gloss','red',ball(.034,10,8),[x*.28,.025,z*.28]); }
    legs.add('cloth','cork',rod(.12,.09,.1,18),[0,.36,0]); root.add(legs.build());
    const can = lathe([[0,-.24],[.17,-.24],[.182,-.23],[.182,-.21],[.17,-.2],[.17,.2],[.182,.21],[.182,.23],[.165,.235],[.16,.2],[0,.19]],28); b.add('metal','steel',can,[0,.14,0],[Math.PI/2,0,0]);
    b.add('metal','dark',lathe([[.05,0],[.06,.02],[.052,.05],[.05,.26],[.066,.28],[.066,.33],[.045,.33]],18),[0,.14,.18],[Math.PI/2,0,0]); b.add('cloth','cork',rod(.044,.08,.05,14),[0,.14,.53],[Math.PI/2,0,0]);
    for (const s of [-1,1]) { b.add('gloss','cream',ball(.05,12,9),[s*.085,.26,.215]); b.add('gloss','black',ball(.024,10,8),[s*.085,.262,.258]); b.add('metal','brass',ball(.03,8,6),[s*.17,.14,0],[0,0,0],[.6,1,1]); }
    top.add(b.build());
    const label = new T.Mesh(new T.CylinderGeometry(.174,.174,.33,28,1,true).rotateX(Math.PI/2),new T.MeshStandardMaterial({map:sheet,roughness:.5})); label.position.y = .14; label.castShadow = true; top.add(label);
    const key = windupKey(top,[0,.14,-.23],[-Math.PI/2,0,0],.72);
    return {root,top,key};
}
