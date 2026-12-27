import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {applyTerrainPose,clampPositionToArena,sampleTerrainHeight as ground} from '../core/collision.js';
import {resolveTreeTrunkOverlapXZ} from '../world/trees.js';
import {resolveGardenContact} from './gardenContact.js';
import {gameSfx} from '../systems/gameSfx.js';
import {getSoftParticleTexture} from '../systems/softParticleTexture.js';
import {yardLamps} from '../world/yardLamps.js';
import {t} from '../i18n/index.js';
import {createFilm} from './casinoFilm.js';
import {createFeast} from './ratFeast.js';
import {CALLS,DON_GIFT,DON_LEAST,GUESTS,PRIZES} from './ritualRules.js';

const TAU=Math.PI*2,{smoothstep:smooth,lerp}=T.MathUtils,distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const WHITE=new T.Color(0xfff2dd),COLORS=[0xc8452f,0x3d7fc4,0x4c9a52,0xd8a02c,0x8a55b5];

/**
 * Whatever a ritual brings that is neither the ship nor a dog: its model, a short film, its time in the yard and the prize.
 * The models are borrowed from the lab, the arena, the shooting range and the race track.
 */
export function createSummons({scene,renderer,camera,player,world,props,getRats,getDogs,getBait,eaten,keys,say,begin,end,bite,eat,earn,golden,duel,haunt,don,pocket,settle}){
    const cat=player.container.position,taught=new Set(),stage=new Map(),eye=new T.Vector3(),aim=new T.Vector3();
    const lamp=yardLamps(scene).add(0xffd9b0,12,1.2,0);
    let guest=null,kind='',time=0,running=false,shake=0,shot=0;

    const feast=createFeast({scene,player,getRats,lamp:yardLamps(scene).add(0xffcf4a,15,1.1,0)});
    // --- models, fetched while the rats are still gathering ------------------------------------------------------------
    const goldSkin=()=>new T.MeshStandardMaterial({color:0xffc53a,roughness:.24,metalness:.72,emissive:0xff9d1e,emissiveIntensity:.18});
    const ratModel=()=>getRats().find(r=>r.ratModel&&!r.golden&&r.kind==='dumb')?.ratModel??getRats().find(r=>r.ratModel)?.ratModel;
    function copyRat(size,material=null){
        const model=ratModel();if(!model)return new T.Group();
        const copy=clone(model),holder=new T.Group();copy.position.set(0,0,0);copy.rotation.set(0,Math.PI,0);copy.traverse(o=>{if(o.userData.glow)o.visible=false;else if(o.isMesh){o.frustumCulled=false;if(material)o.material=material;}});
        // Paws on the floor, whatever the size.
        copy.scale.multiplyScalar(size);holder.add(copy);holder.updateMatrixWorld(true);const low=new T.Box3().setFromObject(copy).min.y;copy.position.y=-low;
        return holder;
    }
    const BUILD={
        async xenorat(){const {xenorat}=await import('./xenoCast.js'),beast=xenorat();for(let i=0;i<100&&!beast.ready;i++)await new Promise(r=>setTimeout(r,60));return {root:beast.group,beast};},
        async tank(){const {sardineTank}=await import('./ratshotProps.js'),tank=sardineTank();tank.root.scale.setScalar(.82);return {root:tank.root,tank};},
        async golden(){const root=copyRat(2.7,goldSkin());return {root,rat:root};},
        async race(){
            const {buildKart}=await import('./racingKart.js'),root=new T.Group(),kinds=['cart','cruiser','skateboard','roomba','sardine'];
            const karts=kinds.map((k,i)=>{const kart=buildKart(k,{color:COLORS[i],number:String(i+2)}),driver=copyRat(.8);kart.seat.add(driver);root.add(kart.root);return kart;});
            const face=new T.CylinderGeometry(.17,.17,.05,24).rotateX(Math.PI/2),coins=Array.from({length:22},()=>{const m=new T.Mesh(face,goldSkin());m.castShadow=true;m.visible=false;root.add(m);return m;});
            return {root,karts,coins,flat:true};
        },
        async champion(){const {arenaRat,loadArenaRats,standing}=await import('./arenaRats.js'),rat=arenaRat(await loadArenaRats(),'champion'),root=new T.Group();rat.model.scale.setScalar(.42);rat.model.position.y=standing('champion')*.42;rat.model.rotation.y=Math.PI;root.add(rat.model);return {root,rat};},
        async don(){
            const {arenaRat,loadArenaRats,standing}=await import('./arenaRats.js'),rat=arenaRat(await loadArenaRats(),'champion'),root=new T.Group();
            rat.model.traverse(o=>{if(o.isMesh&&/champion_(dark|plate|gold|gem|trim)/.test(o.name))o.visible=false;});rat.model.scale.setScalar(.5);rat.model.position.y=standing('champion')*.5;rat.model.rotation.y=Math.PI;root.add(rat.model);
            // A hat, because a Don without one is just a large rat.
            const felt=new T.MeshStandardMaterial({color:0x1d1a22,roughness:.8}),hat=new T.Group();for(const [r,h,y] of [[.27,.025,0],[.165,.2,.11]]){const m=new T.Mesh(new T.CylinderGeometry(r*.94,r,h,32),felt);m.position.y=y;m.castShadow=true;hat.add(m);}
            const band=new T.Mesh(new T.CylinderGeometry(.168,.17,.05,32),new T.MeshStandardMaterial({color:0x8d2431,roughness:.6}));band.position.y=.045;hat.add(band);root.add(hat);
            return {root,rat,hat};
        }
    };
    function prepare(id){
        if(!BUILD[id]||stage.has(id))return stage.get(id);
        const job=BUILD[id]().then(async set=>{set.root.visible=false;set.root.traverse(o=>{if(o.isMesh)o.castShadow=true;});scene.add(set.root);await renderer.compileAsync(set.root,camera,scene).catch(()=>{});set.ready=true;return set;})
            .catch(error=>{stage.delete(id);console.error('Nobody answered the call for '+id,error);return null;});
        stage.set(id,job);
        return job;
    }
    let set=null;

    // --- the short film --------------------------------------------------------------------------------------------------
    const films={},cues={},during={};
    const reel=createFilm({films,cues,during,text:id=>t('ritual.film.'+id,keys())});
    let spot={x:0,z:0},side={x:1,z:0},toward={x:0,z:1};
    const at=(ahead,across,up)=>{const x=spot.x+toward.x*ahead+side.x*across,z=spot.z+toward.z*ahead+side.z*across;return [x,ground(x,z)+up,z];};
    const BIG={xenorat:[2.9,.55],tank:[4.4,.9],golden:[2.7,.5],race:[7,.5],champion:[2.5,.5],don:[2.6,.62]};
    function play(id,then){
        const [far,high]=BIG[id]??[4,.8],place=scale=>{if(!set)return;set.root.visible=true;if(!set.flat){set.root.position.set(spot.x,0,spot.z);applyTerrainPose(set.root,Math.atan2(toward.x,toward.z));set.root.scale.setScalar((set.size??=set.root.scale.x)*scale);}};
        const lesson=!taught.has(id);taught.add(id);
        films.now=[['reveal'+id,3.8,at(far*1.7,1.4,high+.9),at(far,.5,high),at(0,0,high*.95),at(0,0,high)],...(lesson&&GUESTS[id]?[['how'+id,4.6,at(far*1.15,-far*.7,high+1.3),at(far*1.25,far*.5,high+.8),at(0,0,high*.8),at(0,0,high*.8)]]:[])];
        const act=(u,dt,now)=>{shot+=dt;place(id==='race'?1:smooth(shot,.15,.75));animate(dt,now,true);shake=shot<.7?.05:.008;};
        during['reveal'+id]=during['how'+id]=act;
        cues['reveal'+id]=()=>{shot=0;player.catVfx?.spawnYardSmoke({x:spot.x,y:ground(spot.x,spot.z),z:spot.z},true);gameSfx.harvesterCue('boom');voice(id);};
        for(const r of getRats())r.hideChat?.();clearView(far*1.9);
        begin();reel.start('now',()=>{lamp.intensity=0;showAll();end();then();});
        const label=document.querySelector('.heist-skip:not([hidden])');if(label)label.textContent=(keys().skip?keys().skip+'  ·  ':'')+t('zen.skip');
    }
    /** Leaves and trunks between the camera and the circle stay out of the film. */
    const hidden=[];
    function showAll(){for(const m of hidden)m.visible=true;hidden.length=0;}
    function clearView(length){
        showAll();
        for(const item of [...world().trees,...world().bushes]){const view=item.mesh??item.view;if(!view?.visible)continue;const x=item.x-spot.x,z=item.z-spot.z,along=x*toward.x+z*toward.z,across=Math.abs(x*side.x+z*side.z);if(along>-1&&along<length+1&&across<length*.5+.6){view.visible=false;hidden.push(view);}}
    }
    function voice(id){
        if(id==='xenorat')gameSfx.harvesterCue('shock');else if(id==='champion')gameSfx.fightBell(2);else if(id==='don')gameSfx.donVoice?.();else if(id==='race')gameSfx.ratshotWhistle();else gameSfx.playRatSqueak();
    }

    // --- every frame of whoever is here ---------------------------------------------------------------------------------
    function animate(dt,now,posing=false){
        if(!set)return;
        const g=guest;
        if(kind==='xenorat')set.beast.update(Math.max(dt,.001),now,posing?0:g.speed,posing?'search':g.state==='chase'?'chase':g.state==='eat'||g.state==='pause'?'catch':g.speed>3?'chase':'search',set.root.rotation.y,false);
        else if(kind==='tank'){
            const hot=!posing&&g.state==='hot',shaking=!posing&&g.state==='aim';
            for(const w of set.tank.wheels)w.group.rotation.x+=dt*(posing?0:g.speed)/.29;set.tank.crank.rotation.z+=dt*(posing?3:hot?.4:6);
            set.tank.body.rotation.z=shaking?.018*Math.sin(now*45):0;set.tank.hull.emissive??=new T.Color();set.tank.hull.emissive.setHex(0xff3a10);set.tank.hull.emissiveIntensity=hot?.28+.14*Math.sin(now*9):0;
            for(const l of set.tank.lamps)l.emissiveIntensity=shaking?3+2*Math.sin(now*30):1.4;
        }else if(kind==='golden'){
            const running=!posing&&g.speed>.4,m=set.rat.children[0];if(m){m.rotation.z=running?.09*Math.sin(now*17):.02*Math.sin(now*3);m.rotation.x=!posing&&g.state==='puff'?.08*Math.sin(now*9):running?.05*Math.sin(now*17+1):0;}
        }else if(set.rat?.pose){
            set.rat.pose(kind==='don'?'idle':'tense',now,Math.max(dt,.001));
            if(set.hat){const head=set.rat.bones.head;head.updateWorldMatrix(true,false);head.getWorldPosition(set.hat.position);set.root.worldToLocal(set.hat.position);set.hat.position.y+=.17;}
        }
        if(kind==='race'){
            const list=g?.karts??set.karts.map((_,i)=>({...pointOnRing(i),speed:2}));
            set.karts.forEach((k,i)=>{const p=list[i];k.root.position.set(p.x,0,p.z);applyTerrainPose(k.root,p.yaw);for(const w of k.wheels)w.spin.rotation.x+=dt*(p.speed||0)/k.radius;k.body.rotation.z=.04*Math.sin(now*7+i*2);k.flames.forEach(f=>{f.visible=p.speed>5;f.scale.z=.7+.4*Math.sin(now*40+i);});});
            set.coins.forEach((m,i)=>{const c=g?.coins[i];m.visible=!!c&&(c.left>3||Math.sin(now*18)>0);if(!c)return;m.position.set(c.x,ground(c.x,c.z)+.34+.06*Math.sin(now*3+i),c.z);m.rotation.y=now*2.6+i;m.scale.setScalar(c.rare?1.7:1);});
        }
    }
    const pointOnRing=i=>{const a=i*TAU/5+shot*.5,x=spot.x+Math.sin(a)*2.2,z=spot.z+Math.cos(a)*2.2;return {x,z,yaw:a+Math.PI/2};};
    /** Keeps a guest out of trees, stones and the neighbours' fields. */
    const probe=new T.Vector3();
    const hold=size=>p=>{probe.set(p.x,0,p.z);resolveTreeTrunkOverlapXZ(probe,size,world().trees,probe);resolveGardenContact(probe,size*.8,props());clampPositionToArena(probe,undefined,1.4);p.x=probe.x;p.z=probe.z;};
    const HOLD={xenorat:hold(.45),tank:hold(.8),golden:hold(.5),race:hold(.5)};

    function depart(won){
        const id=kind;letGo();
        if(set?.root&&!set.flat)player.catVfx?.spawnYardSmoke(set.root.position,true);
        if(set)set.root.visible=false;
        for(const d of getDogs())if(d.bait?.golden)d.bait=null;
        guest=null;kind='';set=null;running=false;
        if(won==='won'||id==='xenorat'){earn(PRIZES[id]??0);gameSfx.tutorialSound('success');if(id==='golden')golden();}
        say(t('ritual.end.'+id+(won==='won'||id==='xenorat'?'':'.gone')),4.5);
    }
    function react(e){
        const {type}=e;
        if(type==='bite'){player.stun(1.3);bite();gameSfx.harvesterCue('shock');}
        else if(type==='gulp'){eat(e.prey.ref);gameSfx.playBubblePop();}
        else if(type==='seen'){gameSfx.harvesterCue('detected');say(t('ritual.say.seen'),2.5);}
        else if(type==='bait'){eaten();say(t('ritual.say.bait'),3);}
        else if(type==='ram'||type==='bump'){player.stun(1);gameSfx.harvesterCue('groundHit');say(t('ritual.say.'+type),2.4);}
        else if(type==='charge')gameSfx.harvesterCue('warning');
        else if(type==='hot')gameSfx.harvesterCue('scan');
        else if(type==='dent'||type==='boom'){gameSfx.harvesterCue(type==='boom'?'finalHit':'obstacleHit');shake=.1;if(type==='boom')player.catVfx?.spawnYardSmoke({x:guest.x,y:ground(guest.x,guest.z),z:guest.z},true);}
        else if(type==='grab'){earn(PRIZES.grab);gameSfx.tutorialSound('success');say(t('ritual.say.grab',{n:e.left}),2.4);}
        else if(type==='caught')gameSfx.heartChime();
        else if(type==='coin'){earn(e.rare?PRIZES.rare:PRIZES.coin);gameSfx.playBubblePop();}
    }
    let scared=0;
    /**
     * A pounce in three parts: through the air, a moment on its back with the claws out, and off again. The guest holds still
     * for as long as that takes.
     */
    const SEAT={tank:1.18,golden:.62},FLY=.36,HOLD_ON={tank:.42,golden:.55},OFF=.44;
    let jump=null;
    const paws=new T.Vector3();
    function pounce(){
        if(!running||jump||!guest?.can?.(cat)||player.isLocked)return false;
        jump={part:'fly',time:0};player.jumpLeft=player.jumpHeight=0;
        player.beginLeap(paws.set(guest.x,0,guest.z),FLY,.75);gameSfx.playJump();gameSfx.playMeow();
        return true;
    }
    function leap(dt){
        const seat=SEAT[kind],model=player.catModel;jump.time+=dt;
        if(jump.part==='fly'){
            // Nose up, then down onto it with all four paws.
            const u=Math.min(1,jump.time/FLY);player.container.position.y+=seat*smooth(u,.1,1);if(model)model.rotation.x=-.62*Math.cos(Math.PI*u);
            if(u>=1){jump={part:'hold',time:0};player.leapActive=false;player.isLocked=true;player.catVfx?.spawnLandingSmoke(set.root.position);guest.strike(cat);for(const e of guest.events.splice(0))react(e);}
        }else if(jump.part==='hold'){
            const buck=kind==='golden'?1:.45,k=jump.time;
            set.root.rotation.z+=.16*buck*Math.sin(k*38);set.root.position.y=ground(guest.x,guest.z)+.09*buck*Math.abs(Math.sin(k*19));
            player.container.position.set(guest.x,set.root.position.y+seat,guest.z);if(model){model.rotation.set(.3+.22*Math.sin(k*42),0,.18*Math.sin(k*31));model.position.y=0;}
            if(k>=HOLD_ON[kind]){
                const a=guest.yaw+Math.PI+(guest.random()-.5)*1.2,far=kind==='tank'?2.6:1.9;jump={part:'off',time:0,from:seat};applyTerrainPose(set.root,guest.yaw,0);
                player.beginLeap(paws.set(guest.x+Math.sin(a)*far,0,guest.z+Math.cos(a)*far),OFF,.55);
            }
        }else{
            const u=Math.min(1,jump.time/OFF);player.container.position.y+=jump.from*(1-smooth(u,0,.9));if(model)model.rotation.x=.45*Math.sin(Math.PI*u);
            if(u>=1){jump=null;player.endPounce();if(model)model.rotation.set(0,0,0);player.stunImmunityLeft=Math.max(player.stunImmunityLeft,.8);}
        }
        animate(dt,time);
    }
    function letGo(){if(!jump)return;jump=null;player.endPounce();player.catModel?.rotation.set(0,0,0);}
    function update(dt){
        time+=dt;feast.update(dt);
        if(!guest||!running)return;
        if(jump){leap(dt);if(jump||!guest)return;}
        const me={x:cat.x,z:cat.z,height:player.jumpHeight||0,running:player.isRunning,hidden:player.bushCoverActive||player.invisible||player.isTreePerched||player.isTreeClimbing};
        const rats=kind==='xenorat'?getRats().filter(r=>r.ratModel&&!r.isConsumed&&!r.isPinned&&!r.isAbducted&&!r.sleepBush).map(ref=>({ref,x:ref.ratContainer.position.x,z:ref.ratContainer.position.z})):[];
        const result=guest.tick(dt,{cat:me,rats,bait:getBait(),dogs:getDogs().map(d=>d.container.position),hold:HOLD[kind]});
        for(const e of guest.events.splice(0))react(e);
        if(result){depart(result);return;}
        if(!set.flat){set.root.position.set(guest.x,0,guest.z);applyTerrainPose(set.root,guest.yaw,0);if(kind==='golden'&&guest.state==='caught')set.root.scale.setScalar(set.size*Math.max(.05,guest.wait/1.2));}
        animate(dt,time);
        const lit=kind==='race'?guest.karts.reduce((a,b)=>distance(b,cat)<distance(a,cat)?b:a):guest;lamp.intensity=5.5;lamp.color.setHex(CALLS[kind].color).lerp(WHITE,.45);lamp.position.set(lit.x,ground(lit.x,lit.z)+1.9,lit.z);
        // The whole yard has an opinion.
        if((scared-=dt)<=0&&kind!=='golden'){scared=.45;const heads=kind==='race'?guest.karts:[guest];for(const r of getRats())if(r.ratModel&&!r.isConsumed&&!r.isPinned&&!r.isAbducted&&heads.some(h=>distance(h,r.ratContainer.position)<(kind==='xenorat'?6.5:2.6)))r.beginFlee({x:heads[0].x,y:0,z:heads[0].z},'panic');}
        if(kind==='golden')for(const d of getDogs())if(!d.bait&&d.canSnack)d.bait={x:guest.x,z:guest.z,left:99,golden:true};else if(d.bait?.golden){d.bait.x=guest.x;d.bait.z=guest.z;d.bait.eating=false;}
    }

    // --- the call is answered -----------------------------------------------------------------------------------------------
    async function call(id,p){
        spot={x:p.x,z:p.z};const dx=cat.x-p.x,dz=cat.z-p.z,d=Math.hypot(dx,dz)||1;toward={x:dx/d,z:dz/d};side={x:toward.z,z:-toward.x};
        if(id==='feast'){feast.start(spot);say(t('ritual.say.feast'),4.5);return;}
        if(id==='scarecrow'){haunt();say(t('ritual.say.scarecrow'),4.5);return;}
        kind=id;running=false;guest=null;const now=prepare(id);set=await now;
        if(!set||kind!==id){kind='';set=null;return;}
        play(id,()=>{
            if(GUESTS[id]){guest=new GUESTS[id](spot);guest.yaw=Math.atan2(toward.x,toward.z);running=true;if(set.size)set.root.scale.setScalar(set.size);return;}
            set.root.visible=false;player.catVfx?.spawnYardSmoke({x:spot.x,y:ground(spot.x,spot.z),z:spot.z},true);const was=id;kind='';set=null;
            if(was==='champion')duel(spot);
            else if(pocket()<DON_LEAST){earn(DON_GIFT);say(t('ritual.say.donGift',{n:DON_GIFT}),5);}
            else don(pocket(),settle);
        });
    }
    return {
        prepare,call,update,
        get active(){return !!kind;},get filming(){return reel.active;},get kind(){return kind;},get loud(){return running&&['xenorat','tank','race'].includes(kind);},
        get canAct(){return !!guest?.can?.(cat)&&running&&!jump;},
        /** Jumping helps against wheels. */
        get hops(){return running&&(kind==='tank'||kind==='race');},
        act:pounce,
        skip(){if(reel.active)reel.skip();},
        /** One frame of the film, or null when the yard goes on by itself. */
        frame(dt){
            if(!reel.active)return null;
            if(dt>0){
                reel.frame(dt,eye,aim,camera.aspect);if(!reel.active)return null;
                eye.y=Math.max(eye.y,ground(eye.x,eye.z)+.22);camera.position.copy(eye);camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake;camera.lookAt(aim);
                lamp.color.setHex(0xffe2c0);lamp.intensity=4;lamp.position.copy(aim).lerp(eye,.4);lamp.position.y+=.9;
            }
            return scene;
        },
        reset(){reel.stop();showAll();letGo();if(set)set.root.visible=false;for(const d of getDogs())if(d.bait?.golden)d.bait=null;guest=null;kind='';set=null;running=false;lamp.intensity=0;feast.end();},
        notes(){
            if(feast.at)return [{label:t('ritual.sign.feast')+'  '+Math.ceil(feast.left)+' s',at:feast.at}];
            if(!running||!guest)return [];
            const clock='   '+Math.ceil(Math.max(0,guest.left))+' s';
            if(kind==='race')return [{label:t('ritual.sign.race',{n:guest.taken})+clock}];
            const ready=this.canAct;
            return [{label:t('ritual.sign.'+kind,{n:kind==='tank'?guest.hp:kind==='golden'?guest.grabs:guest.meals})+clock,at:guest,key:keys().pounce,prompt:ready?t('ritual.act.'+kind):''}];
        }
    };
}
