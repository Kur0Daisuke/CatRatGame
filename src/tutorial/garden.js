import * as T from 'three';
import { textured, applyWoodGrain } from '../systems/surfaces.js';
import { getSoftParticleTexture } from '../systems/softParticleTexture.js';
import { ModelLoader } from '../core/modelLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { applyTerrainPose, sampleTerrainHeight as ground } from '../core/collision.js';
import { visitorTemplate } from '../systems/zenPortal.js';
import { SpeechBubble } from '../ui/speechBubble.js';

export function place(object,x,z,yaw=0) {
    object.position.set(x,ground(x,z),z);
    applyTerrainPose(object,yaw);
    return object;
}
const mesh=(geo,color)=>new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:0.94,flatShading:true}));

// An isolated, fixed layout. Its terrain uses the player's normal height sampler.
export function makeGarden(environment, rats, dog, player, terrain) {
    const scene=new T.Scene();
    scene.background=new T.Color(0xb6dfed);
    scene.fog=new T.FogExp2(0xffefd0,0.029);
    const sun=new T.DirectionalLight(0xffebc7,2.15);
    sun.position.set(-5,10,4);
    scene.add(sun,new T.HemisphereLight(0xfff6e7,0x9dac78,1.85));
    scene.add(terrain.mesh.clone());
    const anchored=[];
    const post = new T.BoxGeometry(.35,1.55,.12);
    const wood = textured('wood', 0xfff3df, .012);
    const fence = new T.InstancedMesh(post, wood, 224);
    applyWoodGrain(fence,.23);
    const m=new T.Object3D();
    function align(){
        for(const obj of anchored) obj.position.y=ground(obj.position.x,obj.position.z);
        tree.groundY=tree.mesh.position.y;
        for(let i=0;i<224;i++){
        const a=i*Math.PI/112,x=Math.sin(a)*13,z=Math.cos(a)*13;
        m.position.set(x,ground(x,z)+0.63+0.06*Math.sin(i*5),z);
        m.rotation.y=a; m.updateMatrix(); fence.setMatrixAt(i,m.matrix);
        }
        fence.instanceMatrix.needsUpdate=true;
    }
    scene.add(fence);
    function treeAt(x,z,scale=1,climbable=false) {
        const source=environment.trees[0];
        const tree=new T.Group();
        scene.add(tree);anchored.push(tree);
        tree.position.set(x,ground(x,z),z);
        let climbHeight=source?.climbHeight??3.7;
        if (source) {
            const obj=source.mesh.clone();
            if(climbable){
                // The yard asset is a pair. Anchor the lesson on the first trunk.
                obj.position.set(0,0,0);
                obj.rotation.set(0,0,0);
                let trunk;
                obj.traverse(child=>{
                    if(!child.isMesh)return;
                    if(trunk)child.visible=false;
                    else trunk=child;
                });
                if(trunk){
                    obj.updateMatrixWorld(true);
                    const bounds=new T.Box3().setFromObject(trunk);
                    const center=bounds.getCenter(new T.Vector3());
                    obj.position.set(-center.x,-bounds.min.y,-center.z);
                    climbHeight=bounds.max.y-bounds.min.y-.35;
                }
            } else obj.position.sub(new T.Vector3(source.x,source.groundY,source.z));
            tree.add(obj);
        } else {
            const trunk=mesh(new T.CylinderGeometry(.31,.55,3.7,10),0x795031);
            trunk.position.y=1.8;
            const crown=mesh(new T.IcosahedronGeometry(1.7,1),0x467637);
            crown.position.y=4;
            tree.add(trunk,crown);
        }
        tree.scale.setScalar(scale);
        return {mesh:tree,x,z,trunkRadius:source?.trunkRadius??0.55,climbHeight,groundY:tree.position.y};
    }
    const tree=treeAt(4,-3,1,true);
    for(let i=0;i<28;i++) treeAt(16*Math.sin(3*i),16*Math.cos(3*i),1+Math.sin(i)*0.34);
    function shrub(x,z) {
        const group=new T.Group();
        scene.add(group);group.position.set(x,ground(x,z),z);
        anchored.push(group);
        const shrubModel=environment.bushes[0]?.mesh;
        if(shrubModel){
            const leaves=shrubModel.clone();
            leaves.position.set(0,0,0);
            leaves.rotation.set(0,x,0);
            const bounds=new T.Box3().setFromObject(leaves).getSize(new T.Vector3());
            leaves.scale.multiplyScalar(2.25/Math.max(bounds.x,bounds.z,.01));
            group.add(leaves);
        } else for(let i=0;i<7;i++){
            const leaf=mesh(new T.DodecahedronGeometry(0.62,1),[0x547d37,0x729238,0x689147][i%3]);
            leaf.position.set(Math.sin(i)*0.52,0.26+0.1*Math.cos(i*3),Math.cos(i)*0.52);
            group.add(leaf);
        }
        return {mesh:group,x,z,coverRadius:1.04};
    }
    const bush=shrub(-2,0);
    for(let i=0;i<14;i++)shrub(11.6*Math.sin(i*2.4),11.6*Math.cos(i*2.4));
    const rocks=[];
    const rockMaterial=textured('rock',0xcdbda7,.03);
    for(let i=0;i<35;i++){
        const x=9.8*Math.sin(i*3.17),z=9.8*Math.cos(i*3.17);
        const rock=new T.Mesh(new T.DodecahedronGeometry(0.22+(i%5)*.09),rockMaterial);
        place(rock,x,z);rock.scale.y=0.68;scene.add(rock);anchored.push(rock);
        rocks.push({x,z,radius:0.35,height:0.33});
    }
    const actors={};
    const loader=new ModelLoader();
    async function actor(kind) {
        const root=new T.Group();
        actors[kind]=root;
        root.visible=false;
        scene.add(root);
        const source=rats.find(r=>r.kind===kind&&r.ratModel)?.ratModel;
        let model;
        if (kind==='dog') { await dog.ready; if(dog.model) model=clone(dog.model); }
        else if(kind==='guide') {
            const coat=player.catModelId==='blue'?'white':'blue';
            model=clone(await visitorTemplate(coat));
        } else {
            model=source?clone(source):(await loader.loadAsync('/models/rat-'+kind+'.glb')).scene;
            model.scale.setScalar(0.15);model.position.set(0,0.1,0);model.rotation.set(0,Math.PI,0);
        }
        if(model) {
            // A cloned dog can be partway through its running animation.
            if(kind==='dog') model.position.y-=new T.Box3().setFromObject(model,true).min.y;
            root.add(model);
        }
    }
    const ready=Promise.all(['dumb','scout','pouncer','dog','guide'].map(actor));
    const speech=new SpeechBubble(actors.guide,{y:1.15,color:'#efe6ff',voice:'cat'});
    const ring=new T.Mesh(new T.RingGeometry(.55,.62,48),new T.MeshBasicMaterial({color:0xffe594,transparent:true,opacity:0.91,side:T.DoubleSide}));
    ring.geometry.rotateX(-Math.PI/2);
    scene.add(ring);
    const paw=new T.Group();
    const pad=new T.CircleGeometry(.14,12);
    for(let i=0;i<5;i++){
        const dot=new T.Mesh(pad,ring.material);
        if(i) {
            dot.scale.set(.43,.58,1);
            dot.position.set((i-2.5)*.125,.17+(i===2||i===3?.074:0),0);
        }
        paw.add(dot);
    }
    paw.rotation.x=-Math.PI/2;
    const prints=Array.from({length:6},()=>{const p=paw.clone();scene.add(p);return p;});
    function mark(target,origin,trail) {
        ring.visible=!!target;
        if(target) applyTerrainPose(place(ring,target.x,target.z),0,0.055);
        const d=target?Math.hypot(target.x-origin.x,target.z-origin.z):0;
        prints.forEach((p,i)=>{
            p.visible=trail&&d>1.8+i*.65;
            if(!p.visible) return;
            const a=Math.atan2(origin.x-target.x,origin.z-target.z), t=(1+i*.65)/d;
            const x=origin.x+(target.x-origin.x)*t+Math.cos(a)*.14*(i%2?1:-1);
            const z=origin.z+(target.z-origin.z)*t-Math.sin(a)*.14*(i%2?1:-1);
            p.position.set(x,ground(x,z)+.06,z);p.rotation.order='YXZ';p.rotation.y=a;
        });
    }
    const shadowGeometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    const shadowMaterial=new T.MeshBasicMaterial({map:getSoftParticleTexture(),color:0x241809,
        transparent:true,opacity:.56,depthWrite:false});
    const shadows=[player.container,...Object.values(actors)].map(subject=>{
        const spot=new T.Mesh(shadowGeometry,shadowMaterial);
        const radius=subject===actors.dog?2:subject===player.container||subject===actors.guide?1.32:.93;
        spot.scale.set(radius,1,radius);
        scene.add(spot);
        return {spot,subject};
    });
    function shade(){
        for(const {spot,subject} of shadows){
            spot.visible=subject.visible;
            if(!spot.visible)continue;
            spot.position.copy(subject.position);
            applyTerrainPose(spot,0,.022);
        }
    }
    const cone=new T.Mesh(new T.CircleGeometry(3,28,-Math.PI*.75,Math.PI*.5).rotateX(-Math.PI/2),
        new T.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide}));
    scene.add(cone);
    function showCone(visible){
        cone.visible=visible;
        if(visible){
            cone.position.copy(actors.dumb.position);
            applyTerrainPose(cone,0,.045);
        }
    }
    return {scene,tree,bush,rocks,actors,ready,speech,mark,align,shade,showCone};
}
