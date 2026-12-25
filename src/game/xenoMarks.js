import * as T from 'three';
import {COLS,ROWS,TILE,center,dist} from './xenoRules.js';

const TAU = Math.PI*2;
// Pictures in public/lab/blood.webp, three across and two down.
const POOL = 0, SPLASH = 1, SMEAR = 2, DRIPS = 3, CLAWS = 4, PAWS = 5;

/** Old blood on the floor and walls: near the vents, by a few hiding places, and wherever somebody did not make it. */
export function stains(game,walls,random = Math.random) {
    const position = [], normal = [], uv = [], index = [];
    const at = new T.Vector3(), out = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), up0 = new T.Vector3(0,1,0);
    function stamp(kind,w,h) {
        const n = position.length/3, u = (kind%3)/3, v = kind < 3 ? .5 : 0;
        for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
            position.push(at.x+side.x*a*w/2+up.x*b*h/2,at.y+side.y*a*w/2+up.y*b*h/2,at.z+side.z*a*w/2+up.z*b*h/2);
            normal.push(out.x,out.y,out.z); uv.push(u+(a+1)/6,v+(b+1)/4);
        }
        index.push(n,n+1,n+2,n,n+2,n+3);
    }
    let layer = 0;
    /** `yaw` is the way the top of the picture points. */
    function floor(kind,x,z,yaw,w,h = w) {
        at.set(x,.012+.0012*(layer++%12),z); out.copy(up0);
        up.set(Math.sin(yaw),0,Math.cos(yaw)); side.crossVectors(up,out);
        stamp(kind,w,h);
    }
    function wall(kind,[x,z,face],y,w,h = w) {
        out.set(Math.sin(face),0,Math.cos(face)); up.copy(up0); side.crossVectors(up,out);
        at.set(x,y,z).addScaledVector(out,.056).addScaledVector(side,(random()-.5)*.5);
        stamp(kind,w,h);
    }
    const size = (a,b) => a+random()*(b-a), mix = list => { const all = [...list]; for (let i=all.length-1;i>0;i--) { const j = Math.floor(random()*(i+1)); [all[i],all[j]] = [all[j],all[i]]; } return all; };
    // Something was dragged into the vents.
    for (const v of game.vents) {
        const yaw = v.face;
        floor(SMEAR,v.x+Math.sin(yaw)*.62,v.z+Math.cos(yaw)*.62,yaw,.95,1.15);
        if (random() < .5) floor(SPLASH,v.x+Math.sin(yaw)*1.1+size(-.3,.3),v.z+Math.cos(yaw)*1.1+size(-.3,.3),random()*TAU,size(.7,1.1));
    }
    // Paw prints that stop at a locker.
    for (const h of mix(game.hides.filter(h => h.kind === 'locker')).slice(0,3)) floor(PAWS,h.x+Math.sin(h.face)*1.05,h.z+Math.cos(h.face)*1.05,h.face+Math.PI,.8,1.5);
    for (const room of game.maze.rooms) if (dist(room,game.start) > 1 && random() < .8) {
        const x = room.x+size(-1.4,1.4), z = room.z+size(-.7,.7);
        floor(POOL,x,z,random()*TAU,size(1.1,1.7));
        floor(SPLASH,x+size(-.8,.8),z+size(-.8,.8),random()*TAU,size(.8,1.3));
    }
    // And a trail of spots through the corridors.
    for (let i=0;i<16;i++) {
        const c = 1+Math.floor(random()*(COLS-2)), r = 1+Math.floor(random()*(ROWS-2));
        if (!game.maze.at(c,r) || game.maze.inRoom(c,r)) continue;
        const p = center(c,r);
        floor(random() < .3 ? POOL : SPLASH,p.x+size(-.3,.3),p.z+size(-.3,.3),random()*TAU,size(.7,1.25));
    }
    const busy = [...game.hides,...game.vents,...game.consoles], free = mix(walls.filter(([x,z]) => !busy.some(o => dist(o,{x,z}) < TILE*.62)));
    free.slice(0,34).forEach((spot,i) => {
        if (i%3 === 0) wall(CLAWS,spot,size(.75,1.5),size(.7,.95));
        else {
            wall(DRIPS,spot,size(1.35,1.75),size(.95,1.35));
            if (random() < .45) floor(POOL,spot[0]+Math.sin(spot[2])*.32,spot[1]+Math.cos(spot[2])*.32,random()*TAU,size(.5,.8));
        }
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(index);
    const mesh = new T.Mesh(geometry,paint());
    mesh.receiveShadow = true;
    return mesh;
}
let blood = null;
function paint() {
    if (blood) return blood;
    const map = new T.TextureLoader().load('/lab/blood.webp');
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    return blood = new T.MeshStandardMaterial({map,color:new T.Color(1.3,1.05,1.05),transparent:true,depthWrite:false,roughness:.32,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
}

/** Soft red arc on the floor, thickest in the middle and gone at the ends. Points along +z. */
export function dangerGlow() {
    const steps = 28, rows = [[.5,0],[.62,.9],[.7,1],[1.05,0]], position = [], color = [], index = [];
    for (let i=0;i<=steps;i++) {
        const u = i/steps*2-1, a = u*.62, edge = Math.cos(u*Math.PI/2);
        rows.forEach(([r,alpha]) => { const k = r > .8 ? .7+(r-.7)*edge : r; position.push(Math.sin(a)*k,0,Math.cos(a)*k); color.push(1,.16,.09,alpha*edge); });
        if (i < steps) for (let j=0;j<rows.length-1;j++) { const n = i*rows.length+j, m = n+rows.length; index.push(n,n+1,m,m,n+1,m+1); }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(color,4));
    geometry.setIndex(index);
    const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false}));
    mesh.frustumCulled = false; mesh.renderOrder = 3;
    return mesh;
}
