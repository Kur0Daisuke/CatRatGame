import * as T from 'three';
import {stampMap} from './royalCrest.js';
import {ratTemplate} from './rat.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {guardUniform,measureGuard} from './crownGear.js';
import {hatModels} from './hatModels.js';
import {masonry as batch,materials as kit} from './kingdomKit.js';
import {GATE_SIZE,gateStairs} from './gateStairs.js';

const cube=new T.BoxGeometry(), drum=new T.CylinderGeometry(.5,.5,1,14);
const roof=new T.ConeGeometry(.707,1,4).rotateY(Math.PI/4);
const spike=new T.ConeGeometry(.5,1,9);
const stone=new T.DodecahedronGeometry(.5);
const orb=new T.SphereGeometry(.5,12,8);
const plane=new T.PlaneGeometry();
const texture = (url, scale) => {
    const map = new T.TextureLoader().load(url);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.colorSpace=T.SRGBColorSpace; map.repeat.setScalar(scale);map.anisotropy=4;
    return map;
};
const solid=(color,map)=>new T.MeshStandardMaterial({color,map:map??null,roughness:.82});
const glow=color=>new T.MeshBasicMaterial({color});
let palette;
function materials() {
    return palette??={
        brick:solid(0xab9984,texture('/heist/brick.jpg',2)),
        floor:solid(0x928679,texture('/heist/floor.jpg',18)),
        wood:solid(0x986445,texture('/wood texture.jpg',1)),
        ash:solid(0x4e505a,texture('/rock texture.jpg',2)),
        trim:solid(0xd3b184),iron:solid(0x272431), slate:solid(0x344253),
        wine:solid(0x802734), gold:solid(0xd3a355),glass:glow(0xffdc8e),
        fire:glow(0xffac52),dark:solid(0x19151b),water:solid(0x337282)
    };
}
function group(parent,x=0,y=0,z=0) {
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
function part(parent,geo,mat,x,y,z,w,h=w,d=w) {
    const mesh=new T.Mesh(geo,mat);parent.add(mesh);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);return mesh;
}


function crest(parent,x,y,z,r) {
    const disc=part(parent,drum,materials().gold,x,y,z,r,.09,r);
    disc.rotation.x=Math.PI/2;
    return part(parent,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:stampMap(),transparent:true}),x,y,z+.05,r*.94,r*.94,1);
}

let uniformFit,statueFit;
export function palaceRat(parent,x,y,z,guard=false,statue=false) {
    const box=group(parent,x,y,z);
    ratTemplate(guard?'pouncer':'dumb').then(template=>{
        const body=clone(template);body.scale.setScalar(.15);body.rotation.y=Math.PI;
        body.position.y=.1;
        if(guard&&!uniformFit){
            const stand=new T.Group();stand.add(body);
            uniformFit=measureGuard({ratModel:body,ratContainer:stand});
        }
        box.add(body);
        if(statue){
            // A king has no use for a pointed hat.
            body.traverse(o=>{if(!o.isMesh)return;if(/accessor/i.test(o.name+(o.parent?.name??'')))o.visible=false;else o.material=kit().trim;});
            if(!statueFit){const stand=new T.Group(),model=clone(template);model.scale.setScalar(.15);model.rotation.y=Math.PI;model.position.y=.1;stand.add(model);statueFit=measureGuard({ratModel:model,ratContainer:stand}).head;}
            const crown=hatModels.crown();crown.scale.setScalar(statueFit.r*2.1);crown.position.set(0,statueFit.y+statueFit.r*.62,statueFit.z-.02);crown.rotation.x=-.1;box.add(crown);
        }
        if(guard) {
            box.add(guardUniform(false,uniformFit));
            part(box,drum,materials().wood,.225,.48,0,.035,1.04,.035);
            part(box,spike,materials().gold,.225,1.07,0,.096,.22,.096);
        }
    });
    return box;
}

export function royalGate(){
    const K=kit(),m={...materials(),brick:K.brick,ash:K.brick,trim:K.trim,gold:K.gold,iron:K.iron},root=new T.Group(),building=group(root),{add,finish}=batch(building);
    const doors=[],sockets=[],stairs=gateStairs();
    building.scale.setScalar(GATE_SIZE);building.add(stairs.root);
    // Hollow in the middle, where the stairs go down. The back wall is only there for whoever walks around the gate.
    for(const side of [-1,1])add(cube,m.ash,side*2.12,.45,-.35,1.16,1.5,1.6);
    add(plane,m.ash,0,1.5,-1.1,5.3,3.7,1,Math.PI);
    for(const side of [-1,1]){
        add(cube,m.gold,side*2.52,1.32,.41,1.02,.1,1.55);
        add(cube,m.trim,side*2.52,.12,.41,1.08,.22,1.63);
        add(cube,m.wine,side*2.52,.76,1.135,.48,.91,.04);
        crest(building,side*2.52,.85,1.17,.36);
    }
    add(cube,m.trim,0,-.02,1.1,3.7,.3,.8);
    for(const side of [-1,1]){
        const hinge=group(building,side*1.52,.14,.62);hinge.scale.y=1.058;doors.push(hinge);
        for(let i=0;i<6;i++)part(hinge,cube,m.wood,-side*(i+.5)*.252,1.44,0,.245,2.88,.135);
        for(const v of [.2,1.38,2.64])part(hinge,cube,m.iron,-side*.76,v,.08,1.51,.13,.06);
        for(let j=0;j<7;j++)add(cube,m.brick,side*1.94,j*.43+.32,0,.8,.415,1.5);
        for(const v of [.21,2.98,3.21])add(cube,m.trim,side*1.94,v,0,.98,.17,1.64);
        add(cube,m.ash,side*2.52,.65,.41,.92,1.5,1.41);
        const statue=palaceRat(building,side*2.52,1.38,.42,true,true);statue.scale.setScalar(2.4);
        add(cube,m.iron,side*1.94,2.16,1,.34,.68,.34);
        add(cube,m.glass,side*1.94,2.16,1.02,.27,.45,.37);
        for(let i=0;i<3;i++) {
            const x=side*(.87+i*.4);
            add(drum,m.gold,x,3.51,.77,.28,.1,.28);
            sockets.push(part(building,orb,m.glass,x,3.51,.85,.19));
        }
    }
    add(cube,m.ash,0,3.5,-.06,4.88,.62,1.7);
    add(cube,m.trim,0,3.86,0,5.12,.13,1.78);
    add(roof,m.slate,0,4.22,0,5.25,.68,2);
    crest(building,0,3.62,.92,1.2);
    for(let i=0;i<33;i++){
        const a=i*2.4;if(Math.abs(Math.cos(a))<.72)continue;
        add(stone,m.ash,Math.cos(a)*2.89,.03,Math.sin(a)*1.1,.25+.36*(i%5)/5,.33,.44,a);
    }
    finish();
    return {root,building,sockets,doors,lid:stairs.lid,pose(rise,open){
        building.position.y=-5.4*GATE_SIZE*(1-rise);
        stairs.root.visible=rise>.99&&open>.01;
        doors.forEach((o,i)=>o.rotation.y=(i?1:-1)*open*1.34);
    }};
}
