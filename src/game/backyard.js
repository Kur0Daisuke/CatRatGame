import * as T from 'three';
import { surface, textured } from '../systems/surfaces.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { clearGardenSpot, distance } from '../systems/harvester.js';
import { gameSfx } from '../systems/gameSfx.js';
import { interruptRatConversation } from './ratConversation.js';
import { canTurnGold } from './backyardRules.js';
import { createCellar } from './cellar.js';
import { t } from '../i18n/index.js';
import '../styles/events.css';

export function createBackyard({scene,player,rats,camera,look,environment,powerups,treeClimb,pounce,say,garden}) {
    const cat=player.container.position;
    const header=document.createElement('div');
    const marker=document.createElement('div');
    header.className='yard-event';
    marker.className='yard-marker';
    header.hidden=marker.hidden=true;
    document.body.append(header,marker);
    const foil = surface('gold');
    const gold = new T.MeshStandardMaterial({
        map:foil, bumpMap:foil, bumpScale:.008, metalness:.76, roughness:.34,
        color:0xfff6dd, emissiveMap:foil, emissive:0xffdc92, emissiveIntensity:.16
    });
    // Approximate the reflected sky and horizon even in the moonless yard.
    gold.onBeforeCompile = shader => {
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
            vec3 reflected = reflect(-normalize(vViewPosition),normal);
            float sky = smoothstep(-.35,.45,reflected.y);
            float highlight = pow(max(0.,dot(reflected,normalize(vec3(-.4,.7,.4)))),12.);
            outgoingLight = outgoingLight * .48 + diffuseColor.rgb * (.13 + .56*sky)
                + vec3(1.,.84,.48) * highlight * .7;
            #include <opaque_fragment>
        `);
    };
    const gleam=new T.Group();
    const shape=new T.Shape();
    shape.moveTo(0,1);
    for(const [x,y] of [[.12,.15],[.76,0],[.12,-.15],[0,-1],[-.12,-.15],[-.76,0],[-.12,.15],[0,1]])shape.lineTo(x,y);
    const star=new T.ShapeGeometry(shape);
    const glint=new T.MeshBasicMaterial({color:0xfff3b4,side:T.DoubleSide});
    for(let i=0;i<12;i++){
        const spark=new T.Mesh(star,glint);
        spark.position.set(.37*Math.sin(i*2.4),.12+(i%5)*.13,.37*Math.cos(i*2.4));
        gleam.add(spark);
    }
    const hole=new T.Group();
    const rim=new T.DodecahedronGeometry(1);
    const soil=textured('ground',0xebd2bb);
    const stone=textured('rock',0xb59477);
    const lining=textured('wall',0xcbae93);
    // A sloped inner wall and darkening base give depth above the uncut terrain.
    const throat=new T.CylinderGeometry(.96,.65,.28,40,5,true);
    const uv=throat.attributes.uv, shade=[];
    for(let i=0;i<uv.count;i++){
        const v=uv.getY(i);
        uv.setXY(i,uv.getX(i)*6,v*.4);
        const light=.015+.85*v*v;
        shade.push(light,light,light);
    }
    throat.setAttribute('color',new T.Float32BufferAttribute(shade,3));
    lining.vertexColors=true;
    lining.side=T.BackSide;
    const tunnel=new T.Mesh(throat,lining);
    tunnel.position.y=.31;
    hole.add(tunnel);
    const bank=new T.RingGeometry(.95,1.65,40,6);
    const points=bank.attributes.position;
    for(let i=0;i<points.count;i++){
        const x=points.getX(i),y=points.getY(i);
        const a=Math.atan2(y,x);
        const t=(Math.hypot(x,y)-.95)/.7;
        const spread=1+t*(.056*Math.sin(a*7)+.038*Math.cos(a*11));
        const h=.448-.56*t+.07*Math.sin(t*Math.PI)*(1+Math.cos(9*a));
        points.setXYZ(i,x*spread,y*spread,h);
    }
    bank.computeVertexNormals();
    const mound=new T.Mesh(bank,soil);
    mound.rotation.x=-Math.PI/2;
    hole.add(mound);
    for(let i=0;i<27;i++){
        const a=i*2.4;
        const rock=new T.Mesh(rim,stone);
        const size=.055+.14*Math.pow(Math.cos(5*a),4);
        const radius=1.15+.38*Math.abs(Math.sin(a*3.5));
        rock.scale.set(size*1.25,size*.87,size);
        rock.position.set(radius*Math.cos(a),.49-.8*(radius-.95),radius*Math.sin(a));
        rock.rotation.y=a;
        hole.add(rock);
    }
    const pit=new T.Mesh(new T.CircleGeometry(.68,40),new T.MeshBasicMaterial({map:surface('ground'),color:0x261a14}));
    pit.rotation.x=-Math.PI/2;pit.position.y=.174;hole.add(pit);
    // Cover the intact terrain while the bottom of the tunnel is below grade.
    const opening=new T.Mesh(new T.CircleGeometry(1,40),pit.material);
    opening.rotation.x=-Math.PI/2;
    hole.add(opening);
    const lamp=new T.PointLight(0xffbd76,.55,2.6);
    lamp.position.y=.92;hole.add(lamp);
    hole.visible=false;scene.add(hole);
    let goldRat,seconds,nextGold,untilHole,age,runner,cellar,origin,view,inside,exitReady;
    const riseTime=.86;
    const steadyView=new T.Quaternion();
    const exitFocus=new T.Vector3();
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let groundY, launching=false, sinking=0;
    function setRise(rise){
        hole.position.y=groundY-.74*(1-rise);
        lamp.intensity=.55*rise;
        opening.visible=rise>.16 && rise<.85;
        opening.position.y=groundY-hole.position.y+.045;
        opening.scale.setScalar(1.09*T.MathUtils.smoothstep(rise,.16,.4));
    }
    function landingSpot(){
        // Prefer the camera's forward direction. Try nearer ground if boxed in.
        for(const range of [3.2,2.45,1.85]){
            for(let i=0;i<16;i++){
                const a=view.yaw+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8;
                const target=new T.Vector3(hole.position.x-range*Math.sin(a),0,hole.position.z-range*Math.cos(a));
                if(clearGardenSpot(target,environment,.5) &&
                    garden.props.every(p=>p.used || distance(p,target)>(p.radius??.5)+.42))return target;
            }
        }
        return origin;
    }
    function renderYard(renderer){
        if(!hole.visible || age>=riseTime || reducedMotion.matches) return renderer.render(scene,camera);
        // Keep aiming, camera smoothing and screen-space HUD independent of the tremor.
        const strength=.009*(1-age/riseTime);
        steadyView.copy(camera.quaternion);
        camera.rotateX(strength*Math.sin(age*71));
        camera.rotateY(strength*.65*Math.sin(age*49));
        renderer.render(scene,camera);
        camera.quaternion.copy(steadyView);
        camera.updateMatrixWorld();
    }
    const materials=new Map();
    function clearGold(){
        if(goldRat){
            goldRat.golden=false;
        }
        for(const [mesh,material] of materials) mesh.material=material;
        materials.clear();gleam.removeFromParent();goldRat=null;
    }
    function spot(props,min=6,yaw=look.yaw){
        for(let i=0;i<70;i++){
            const a=yaw+(Math.random()-.5)*Math.min(6.28,1+i*.13);
            const r=min+Math.random()*6;
            const pos={x:cat.x-r*Math.sin(a),z:cat.z-r*Math.cos(a)};
            if(clearGardenSpot(pos,environment,1.25)&&props.every(p=>distance(p,pos)>1.7))return pos;
        }
    }
    function summon(props){
        const pos=spot(props,11);
        const rat=rats.find(r=>canTurnGold(r)&&distance(r.ratContainer.position,cat)>5);
        if(!rat||!pos)return false;
        goldRat=rat;seconds=30;
        interruptRatConversation(rat);
        rat.wakeFromSleep();rat.hideChat();rat.golden=true;
        rat.ratContainer.position.set(pos.x,sampleTerrainHeight(pos.x,pos.z),pos.z);
        rat.ratModel.traverse(obj=>{
            if(!obj.isMesh)return;
            materials.set(obj,obj.material);
            obj.material=Array.isArray(obj.material)?obj.material.map(()=>gold):gold;
        });
        rat.ratContainer.add(gleam);
        say(t('cellar.goldSay'),3.5);
        return true;
    }
    function caught(){
        clearGold();nextGold=115+Math.random()*55;
        powerups.goldenCatch();
        say(t('cellar.goldBuff'),3.5);
    }
    function openHole(pos){
        hole.visible=true;
        hole.position.set(pos.x,0,pos.z);
        applyTerrainPose(hole,0);
        groundY=hole.position.y;
        player.catVfx.spawnYardSmoke(hole.position,true);
        hole.position.y-=.74;
        lamp.intensity=0;
        opening.visible=false;
        age=0;
        const rat=rats.find(canTurnGold);
        if(!rat)return;
        runner??=clone(rat.ratModel);
        runner.rotation.set(0,0,0);
        runner.position.set(0,.92,3);
        hole.add(runner);
        say(t('cellar.follow'),4);
    }
    function leave(win=false,announce=true){
        if(!player.underground)return;
        player.underground=false;
        document.body.classList.remove('in-cellar');
        scene.add(player.container);
        Object.assign(look,view);
        cat.copy(announce ? hole.position : origin);
        runner?.removeFromParent();
        if(announce){
            const target=landingSpot();
            player.headingYaw=Math.atan2(target.x-cat.x,target.z-cat.z);
            player.beginLeap(target,.78,1.72);
            launching=true;
            player.catVfx.spawnYardSmoke(cat,true);
        }
        camera.position.set(cat.x+6.6*Math.sin(look.yaw)*Math.cos(look.pitch),
            cat.y+6.6*Math.sin(look.pitch),cat.z+6.6*Math.cos(look.yaw)*Math.cos(look.pitch));
        camera.lookAt(cat.x,cat.y+.45,cat.z);
        applyTerrainPose(player.container,player.headingYaw);
        player.stunImmunityLeft=Math.max(player.stunImmunityLeft,1.5);
        hole.visible=announce;header.hidden=marker.hidden=true;
        untilHole=win?125:55;
        if(win)nextGold=1.5;
        if(announce)say(win?t('cellar.shiny'):t('cellar.backYard'),3);
    }
    function reset(){
        safe=false;
        if(launching)player.endPounce();
        launching=false;sinking=0;
        leave(false,false);clearGold();header.hidden=marker.hidden=true;
        hole.visible=false;nextGold=30+Math.random()*20;untilHole=12;
    }
    function enter(){
        if(player.underground){
            if(exitReady)leave(inside.done);
            return true;
        }
        if(!available() || distance(cat,hole.position)>1.8)return false;
        const rat=rats.find(r=>r.ratModel && !r.isPinned && !r.isConsumed);
        if(!rat)return false;
        cellar??=createCellar(rat.ratModel);
        cellar.reset();
        origin=cat.clone();view={...look};
        header.hidden=true;
        player.underground=true;
        document.body.classList.add('in-cellar');
        cellar.scene.add(player.container);
        look.yaw=0;look.pitch=.67;
        cat.set(0,0,5.8);exitReady=false;
        say('',0);
        pounce.hidePrompt();treeClimb.hidePrompt();
        gameSfx.stopChaseBark();gameSfx.stopAllSnores();
        marker.hidden=true;
        return true;
    }
    let safe=false;
    reset();
    function available(){return safe && !launching && !sinking && hole.visible && age>=riseTime && !player.isLocked && !pounce.isActive() && !player.isAbducted;}
    function useLabel(){
        const label=treeClimb.promptKeyLabel();
        return label==='UP' && document.body.classList.contains('touch-ui') ? t('touch.use') : label;
    }
    function cellarFrame(dt,renderer){
        if(dt){
            player.update(dt,[],look.yaw,[],[],[]);
            cat.y=0;
            if(cat.length()>8.25)cat.setLength(8.25);
            player.container.rotation.set(0,player.headingYaw,0);
            inside=cellar.update(dt,cat,player.sneakHeld||player.touchSneak||player.padSneak);
            exitReady=inside.atExit;
            const goal=inside.done?t('cellar.findRing',{arrow:direction({x:0,z:7.6})}):inside.objective;
            header.hidden=false;
            header.textContent=inside.room+'   ·   '+goal+'   ·   '+inside.seconds+'s';
            marker.hidden=false;
            marker.textContent=inside.hit?t('cellar.spotted'):exitReady?useLabel()+'  '+t('cellar.leaveLadder'):
                inside.warning+'   ·   '+t('cellar.alarms',{n:inside.alarm});
            if(inside.seconds<=0||inside.alarm>=3){leave();return;}
        }
        const pitch=T.MathUtils.clamp(look.pitch+.32,.87,1.3);
        camera.position.set(cat.x+Math.sin(look.yaw)*9*Math.cos(pitch),9*Math.sin(pitch),cat.z+Math.cos(look.yaw)*9*Math.cos(pitch));
        camera.lookAt(cat.x,.45,cat.z);
        cellar.cutaway(cat,look.yaw);
        renderer.render(cellar.scene,camera);
    }
    function direction(pos){
        const angle=Math.atan2(cat.x-pos.x,cat.z-pos.z)-look.yaw;
        return ['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(angle*4/Math.PI)%8+8)%8];
    }
    function update(dt,zen,allowed,props){
        safe=allowed;
        header.hidden=marker.hidden=true;
        if(launching){
            if(player.leapActive)return;
            launching=false;
            player.endPounce();
            player.catVfx.spawnLandingSmoke(cat);
            player.catVfx.spawnYardSmoke(hole.position,true);
            sinking=riseTime;
        }
        if(sinking>0){
            sinking=Math.max(0,sinking-dt);
            setRise(T.MathUtils.smoothstep(sinking,0,riseTime));
            if(!sinking)hole.visible=false;
            return;
        }
        if(goldRat && (!rats.includes(goldRat)||goldRat.isAbducted)){
            clearGold();nextGold=55;
        }
        if(goldRat){
            for(let i=0;i<gleam.children.length;i++){
                const s=Math.pow(Math.max(0,Math.sin(seconds*5+i*13.7)),4);
                const spark=gleam.children[i];
                spark.scale.setScalar(.072*s);
                spark.quaternion.copy(camera.quaternion);
            }
            gold.emissiveIntensity=.18+.04*Math.sin(seconds*4);
        }
        if(hole.visible && (allowed || age<2.1)){
            age+=dt;
            const rise=T.MathUtils.smoothstep(age,0,riseTime);
            setRise(rise);
            if(runner && runner.parent){
                runner.position.set(0,.74*(1-rise)+.18-Math.max(0,age-1.5),Math.max(0,3-age*2));
                if(age>2)runner.removeFromParent();
            }
        }
        if(!allowed)return;
        if(goldRat){
            seconds-=dt;
            if(seconds<=0){
                const pos=goldRat.ratContainer.position;
                player.catVfx.spawnYardSmoke(pos);
                // Return the ordinary rat away from the smoke without reducing the Hunt count.
                const exit=spot(props,16,look.yaw+Math.PI);
                if(exit)pos.set(exit.x,sampleTerrainHeight(exit.x,exit.z),exit.z);
                clearGold();
                nextGold=100+Math.random()*50;
            }
        } else {
            if(zen && !hole.visible && pounce.catches>=2 && (untilHole-=dt)<=0){
                const pos=spot(props);
                if(pos)openHole(pos);else untilHole=3;
            }
            if(hole.visible && age>60){hole.visible=false;untilHole=90;}
            if((nextGold-=dt)<=0 && (!hole.visible||age>25)){
                if(summon(props))hole.visible=false;
                else nextGold=4;
            }
        }
        const target=goldRat?.ratContainer ?? (hole.visible?hole:null);
        if(!target)return;
        const dist=distance(cat,target.position);
        const arrow=direction(target.position);
        header.hidden=false;
        header.textContent=(goldRat?t('cellar.golden',{s:Math.ceil(seconds)}):t('cellar.underground'))+'   '+arrow+'  '+Math.ceil(dist)+' m';
        if(available() && dist<1.8){
            marker.hidden=false;marker.textContent=useLabel()+'  '+t('cellar.enter');
        }
    }
    return {reset,update,caught,enter,cellarFrame,renderYard,
        get cameraFocus(){
            if(!launching && !sinking)return cat;
            const blend=launching ? 1 : T.MathUtils.smoothstep(sinking,0,.65);
            return exitFocus.set(hole.position.x,groundY,hole.position.z).lerp(cat,1-.48*blend);
        },
        get burrowPosition(){return hole.visible ? hole.position : null;},
        get near(){return player.underground?exitReady:available()&&distance(cat,hole.position)<1.8;}};
}
