import { cheeseWheel } from './cheese.js';
import * as T from 'three';
import { textured } from '../systems/surfaces.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { inBeam } from './backyardRules.js';
import { gameSfx } from '../systems/gameSfx.js';
import { t } from '../i18n/index.js';

// The tunnel opens into a cutaway cellar. Reuse this scene between visits.
export function createCellar(rat) {
    const scene = new T.Scene();
    scene.background = new T.Color(0x17111c);
    scene.fog = new T.FogExp2(0x211422,.058);
    scene.add(new T.HemisphereLight(0xffdfbd,0x73506a,1.15));
    const stone = new T.DodecahedronGeometry(1);
    const timber = new T.BoxGeometry();
    const materials = new Map();
    const floorMaterial = textured('ground',0xfff3dd,.045);
    const wallMaterial = textured('wall',0xf9e6d3,.065);
    const boulder = textured('rock',0xb8a493,.045);
    const gravel = textured('rock',0x9b8068);
    const wood = textured('wood',0xc3a892,.015);
    const darkWood = textured('wood',0x997b62,.015);
    for(const code of [0x402620,0x66402a,0x422e23,0x6e4026]) materials.set(code,darkWood);
    for(const code of [0x835635,0xb38450,0x93623a,0x7d4e33,0xd6a15d]) materials.set(code,wood);
    materials.set(0x483129,gravel);
    const horizontal = timber.clone();
    const plankUv = horizontal.attributes.uv;
    for(let i=0;i<plankUv.count;i++)plankUv.setXY(i,plankUv.getY(i)*.32,plankUv.getX(i));
    const boards = Array.from({length:6},(_,index)=>{
        const board = horizontal.clone();
        const uv = board.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+index*.31);
        return board;
    });
    function add(parent, geo, color,x,y,z,w,h,d) {
        if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,flatShading:true}));
        const obj = new T.Mesh(geo===timber && w>h ? horizontal : geo,materials.get(color));
        obj.position.set(x,y,z);
        obj.scale.set(w,h,d);
        parent.add(obj);
        return obj;
    }
    function lamp(x,y,z,color,power) {
        const light=new T.PointLight(color,power,9,1.65);
        light.position.set(x,y,z);
        scene.add(light);
        if (Math.hypot(x,z)<7.8) return;
        const lantern=new T.Group();scene.add(lantern);
        lantern.position.set(x,y,z);
        const bulb = new T.Mesh(new T.CylinderGeometry(.09,.09,.25,8),new T.MeshBasicMaterial({color}));
        lantern.add(bulb);
        for(const side of [-1,1])add(lantern,timber,0x302225,0,side*.16,0,.28,.06,.28);
        add(lantern,timber,0x271c18,0,.45,0,.038,.62,.038);
    }
    const floor = new T.CircleGeometry(10,96);
    const floorUv = floor.attributes.uv;
    for(let i=0;i<floorUv.count;i++){
        floorUv.setXY(i,floorUv.getX(i)*6.5,floorUv.getY(i)*6.5);
    }
    const dirt = new T.Mesh(floor,floorMaterial);
    dirt.rotation.x=-Math.PI/2;
    dirt.position.y=-.02;
    scene.add(dirt);

    // Center each wall section at the perimeter so the camera cutaway can hide it.
    wallMaterial.side = T.BackSide;
    const segments=24, arc=2*Math.PI/segments, radius=9.42;
    const section=new T.CylinderGeometry(radius,radius,4,6,1,true,-arc/2,arc);
    section.translate(0,0,-radius);
    for(let i=0;i<segments;i++){
        const a=i*arc;
        const wall=new T.Mesh(section,wallMaterial);
        wall.position.set(radius*Math.sin(a),1.93,radius*Math.cos(a));
        wall.rotation.y=a;
        wall.scale.x=i%2?-1:1;
        scene.add(wall);
    }
    for(let i=0;i<76;i++){
        const a=i*2.4,r=9.35+Math.random()*.24;
        const rock=new T.Mesh(stone,boulder);
        rock.position.set(r*Math.sin(a),0,r*Math.cos(a));
        rock.scale.set(.5+Math.random()*.52,.3+Math.random()**3*1.9,.46+Math.random()*.4);
        rock.rotation.y=a;
        scene.add(rock);
    }
    for(let i=0;i<210;i++){
        const a=i*2.4,r=Math.sqrt(Math.random())*8.7;
        add(scene,stone,0x483129,r*Math.sin(a),0,r*Math.cos(a),.04+Math.random()*.11,.046,.1);
    }
    // Mine supports, stacked cargo and amber lamps.
    for(let i=0;i<12;i++){
        const a=i*Math.PI/6, x=Math.sin(a),z=Math.cos(a);
        add(scene,timber,0x402620,x*8.95,1.2,z*8.95,.32,2.6,.33).rotation.y=a;
        add(scene,timber,0x66402a,x*8.95,2.4,z*8.95,4.75,.25,.4).rotation.y=a;
        if(i%2===0) lamp(x*8,1.7,z*8,0xffbe83,8);
        else for(let j=0;j<3;j++) {
            const crate=new T.Group();
            crate.position.set(x*8.35+(j-1)*z,.48,z*8.35-(j-1)*x);
            crate.rotation.y=a;scene.add(crate);
            add(crate,timber,0x835635,0,0,0,.96,.92,.93);
            for(const side of [-1,1]){
                add(crate,timber,0x422e23,0,side*.37,-.47,.96,.09,.08);
                add(crate,timber,0xb38450,0,0,-.48,1.1,.085,.05).rotation.z=side*.7;
            }
        }
    }
    for(let i=-10;i<=10;i++){
        for (const angle of [0,Math.PI/2]){
            const board=add(scene,boards[(i+10)%boards.length],i%2?0x93623a:0x7d4e33,Math.sin(angle)*i*.67,.01,Math.cos(angle)*i*.67,1.85,.055,.615);
            board.rotation.y=angle+.03*Math.sin(i);
        }
    }
    const ladder = new T.Group();
    scene.add(ladder);ladder.position.set(0,0,7.6);
    for(const x of [-.5,.5]) add(ladder,timber,0x6e4026,x,1.5,0,.12,3.2,.12);
    for(let i=0;i<8;i++) add(ladder,timber,0xd6a15d,0,i*.38+.2,0,1.05,.09,.14);
    lamp(0,2.4,6.9,0x70f5ec,11);
    const beacon=new T.Mesh(new T.RingGeometry(.96,1.05,40),new T.MeshBasicMaterial({color:0x70f5ec}));
    beacon.position.set(0,.065,7.45);beacon.rotation.x=-Math.PI/2;scene.add(beacon);
    const wheel=cheeseWheel();
    const targets=[];
    const guards=[];
    for(let i=0;i<3;i++){
        const angle=Math.PI+i*2*Math.PI/3;
        const x=Math.sin(angle), z=Math.cos(angle);
        const cheese=wheel.clone();
        scene.add(cheese);
        // One wheel rests on the raised walkway, the others on bare soil.
        cheese.position.set(x*6.4,i===0 ? .0375 : -.02,z*6.4);
        cheese.rotation.y=angle+Math.PI-.95;
        targets.push(cheese);
        lamp(x*6.4,1.7,z*6.4,0xffc145,6);
        const guard=new T.Group();
        guard.position.set(x*3.65,0,z*3.65);
        const body=clone(rat);
        body.scale.setScalar(.19);body.position.set(0,.14,0);body.rotation.set(0,Math.PI,0);
        guard.add(body);
        const cone=new T.Mesh(new T.CircleGeometry(4.8,32,Math.PI*1.5-.42,.84),
            new T.MeshBasicMaterial({color:0xff5330,transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide}));
        cone.rotation.x=-Math.PI/2;cone.position.y=.06;
        guard.add(cone);
        scene.add(guard);
        guards.push(guard);
    }
    lamp(0,3,0,0x9dbbff,13);
    // Rotate jobs on repeat visits. Each room has its own rules and fittings.
    const cells = targets.map(t=>{
        const cell=new T.Group();
        scene.add(cell);
        cell.position.set(t.position.x,.48,t.position.z);
        const cylinder=new T.CylinderGeometry(.36,.36,1,16);
        for(const y of [-.37,.37])add(cell,cylinder,0x425064,0,y,0,1.3,.18,1.3);
        const core=add(cell,cylinder,0x26ffce,0,0,0,.88,.64,.88);
        core.material.emissive.setHex(0x17ba96);
        return cell;
    });
    const ring=new T.Group();scene.add(ring);
    for(const radius of [5.7,5.85,2.1]){
        const line=new T.Mesh(new T.RingGeometry(radius,radius+.085,64),new T.MeshBasicMaterial({color:0xe09a4e}));
        line.rotation.x=-Math.PI/2;line.position.y=.06;ring.add(line);
    }
    for(let i=0;i<18;i++){
        const a=i*Math.PI/9+.16;
        const fan=clone(rat);
        fan.position.set(7.55*Math.sin(a),.13,7.55*Math.cos(a));
        fan.scale.setScalar(.17);fan.rotation.set(0,a,0);
        ring.add(fan);
    }
    const guardsAtRest=guards.map(g=>g.position.clone());
    const walls=scene.children.filter(obj=>obj.position.length()>8 && !obj.isLight);
    function cutaway(pos,yaw){
        const sx=Math.sin(yaw),sz=Math.cos(yaw);
        for(const obj of walls){
            const x=obj.position.x-pos.x,z=obj.position.z-pos.z;
            obj.visible=!(x*sx+z*sz>0 && Math.abs(x*sz-z*sx)<3.6);
        }
        ladder.visible=(ladder.position.z-pos.z)*sz-pos.x*sx<.35;
    }
    const names=() => [t('cellar.cheese'), t('cellar.lab'), t('cellar.fight')];
    let clock,loot,alarm,grace,job=-1,strike,heading;
    function reset(){
        clock=loot=alarm=grace=0;
        job=(job+1)%names().length;
        scene.fog.color.setHex([0x211422,0x061927,0x2e1013][job]);
        floorMaterial.color.setHex([0xfff6e7,0xb4d6ee,0xffdbcb][job]);
        targets.forEach(t=>t.visible=job===0);
        cells.forEach(t=>t.visible=job===1);
        ring.visible=job===2;
        ladder.visible=true;
        strike=-1;
        guards.forEach((g,i)=>{
            g.position.copy(guardsAtRest[i]);
            g.visible=true;
            g.children[1].visible=true;
            g.children[1].scale.setScalar(1);
            g.children[1].material.opacity=.36;
            g.children[1].material.color.setHex(job===1?0x57f9ef:0xff5330);
        });
    }
    function update(dt,pos,sneaking) {
        clock+=dt;grace-=dt;
        for(const t of job===1?cells:targets){
            if(!t.visible)continue;
            if(job===1){
                t.rotation.y+=dt*1.8;
                t.position.y=.46+.085*Math.sin(clock*3);
            }
            if((job!==1||sneaking) && Math.hypot(t.position.x-pos.x,t.position.z-pos.z)<1.05){
                t.visible=false;loot++;gameSfx.playSkillHit(loot);
            }
        }
        function caught(){
            if(grace>0)return;
            alarm++;grace=1.8;gameSfx.playLaugh();
        }
        if(job===2){
            // Take turns aiming, committing to a straight line, then lunging.
            const turn=Math.floor(clock/2.5), t=clock%2.5;
            loot=Math.min(6,turn);
            guards.forEach((g,i)=>{
                const start=guardsAtRest[i];
                g.position.copy(start);
                const active=i===turn%3 && turn<6;
                g.children[1].visible=active && t<1.6;
                if(!active)return;
                if(t<1||strike!==turn){
                    heading=Math.atan2(pos.x-start.x,pos.z-start.z);
                    strike=turn;
                }
                g.rotation.y=heading;
                g.children[1].scale.set(.52,2.8,1);
                g.children[1].material.opacity=t<1?.25:.65;
                if(t>=1.6){
                    const u=Math.min(1,(t-1.6)/.9);
                    const travel=Math.sin(Math.PI*u)*Math.min(10,8.1-start.x*Math.sin(heading)-start.z*Math.cos(heading));
                    g.position.x+=travel*Math.sin(heading);
                    g.position.z+=travel*Math.cos(heading);
                    g.position.y=Math.sin(Math.PI*u)*.55;
                    if(Math.hypot(pos.x-g.position.x,pos.z-g.position.z)<1.18)caught();
                }
            });
        } else {
            guards.forEach((g,i)=>{
                const a=g.rotation.y=i*2.1+clock*(i===1?-.94:.84);
                if(inBeam(pos.x-g.position.x,pos.z-g.position.z,a))caught();
            });
        }
        const atExit=Math.hypot(pos.x,pos.z-7.6)<1.55;
        const goal=job===2?6:3;
        const action=[t('cellar.steal'), t('cellar.sneak'), t('cellar.dodge')][job];
        return {loot,alarm,atExit,hit:grace>1.15,seconds:Math.ceil(55-clock),done:loot===goal,
            room:names()[job],objective:action+'  '+loot+' / '+goal,
            warning:[t('cellar.avoidRed'), t('cellar.avoidBlue'), t('cellar.stepOut')][job]};
    }
    return {scene,reset,update,cutaway};
}
