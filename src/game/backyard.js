import * as T from 'three';
import {bestiary} from './bestiary.js';
import { surface, textured } from '../systems/surfaces.js';
import { yardLamps } from '../world/yardLamps.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { clearGardenSpot, distance } from '../systems/harvester.js';
import { gameSfx } from '../systems/gameSfx.js';
import { interruptRatConversation } from './ratConversation.js';
import { found } from './foundRooms.js';
import { burrowSchedule, canTurnGold, pickBurrow } from './backyardRules.js';
import {clear,heistClockText} from './heistRules.js';
import {guardKind} from './heist.js';
import {CIRCUIT_IDS} from './racingTracks.js';
import {raceCareer} from './racingRules.js';
import {heistDirector} from './heistDirector.js';
import {breakHeistStreak,noteDelivery} from '../systems/achievements.js';
import { createRoomLoader } from './roomLoader.js';
import { t } from '../i18n/index.js';
// The styles of the minigames stay with the page, so that their order never depends on what was played first.
import '../styles/casino.css';
import '../styles/minigames.css';
import '../styles/xeno.css';
import '../styles/ratshot.css';
import '../styles/racing.css';
import '../styles/events.css';

export function createBackyard({kingdom,palace,invasion,scene,renderer,player,rats,camera,look,environment,powerups,treeClimb,pounce,say,garden,onHeistEnd,onFightOffer,onFightWin,onFightEnd,onXenoEnd,onShotOffer,onShotEnd,onRaceEnd,casinoHooks,saucer}) {
    const cat=player.container.position;
    const header=document.createElement('div');
    const marker=document.createElement('div');
    header.className='yard-event';
    marker.className='yard-marker';
    header.hidden=marker.hidden=true;
    const heistClock=document.createElement('span');
    const progress=document.createTextNode(''), statusText=document.createTextNode('');
    const glow=document.createElement('div');
    glow.className='heist-glow';
    document.body.append(header,glow,marker);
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
    const lamp=yardLamps(scene).add(0xffbd76,2.6,2,.55);
    hole.visible=false;scene.add(hole);
    let goldRat,seconds,nextGold,scheduleHole,age,runner,origin,view,exitReady;
    const riseTime=.86;
    const steadyView=new T.Quaternion();
    const exitFocus=new T.Vector3();
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let groundY, launching=false, sinking=0, exitSink=false;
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
        lamp.visible=hole.visible;
        lamp.position.copy(hole.position).y+=.92;
        const tremor=sinking>0?riseTime-sinking:age;
        if(!hole.visible || tremor>=riseTime || reducedMotion.matches) return renderer.render(scene,camera);
        // Keep aiming, camera smoothing and screen-space HUD independent of the tremor.
        const strength=.009*(1-tremor/riseTime);
        steadyView.copy(camera.quaternion);
        camera.rotateX(strength*Math.sin(tremor*71));
        camera.rotateY(strength*.65*Math.sin(tremor*49));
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
            if(hole.visible && distance(hole.position,pos)<2.5)continue;
            if(goldRat && distance(goldRat.ratContainer.position,pos)<2.5)continue;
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
            if(!obj.isMesh || obj.userData.glow)return;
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
    function spawnHole(){
        const pos=spot(garden.props);
        if(!pos)return false;
        openHole(pos);
        return true;
    }
    /** Digs a burrow to one game right now. False while another one is open or there is no room. */
    function digBurrow(name){
        if(hole.visible || launching || sinking || !BURROWS.includes(name))return false;
        chosen=name;
        if(spawnHole())return true;
        chosen=null;
        return false;
    }
    function sinkHole(afterExit){
        exitSink=afterExit;
        sinking=riseTime;
        player.catVfx.spawnYardSmoke(hole.position,true);
        if(!afterExit)say(t('cellar.vanished'+Math.floor(Math.random()*3)),3.5);
    }
    function openHole(pos){
        casinoDoor=!chosen && casinoHooks.eligible() && lastBurrow!==CASINO && Math.random()<.33;
        hole.visible=true;
        hole.position.set(pos.x,0,pos.z);
        applyTerrainPose(hole,0);
        groundY=hole.position.y;
        player.catVfx.spawnYardSmoke(hole.position,true);
        hole.position.y-=.74;
        lamp.intensity=0;
        opening.visible=false;
        age=0;
        const rat=rats.find(r=>!r.golden && canTurnGold(r));
        if(!rat)return;
        runner??=clone(rat.ratModel);
        runner.rotation.set(0,0,0);
        runner.position.set(0,.92,3);
        hole.add(runner);
        say(t('cellar.follow'),4);
    }
    function leave(win=false,announce=true,line=win?'cellar.heistExit':'cellar.backYard'){
        if(!player.underground)return;
        stopShot();
        player.underground=false;
        document.body.classList.remove('in-cellar','in-heist');
        casino?.stop();
        club?.stop();
        xeno?.stop();
        shooter?.stop();
        racer?.stop();
        if(heistActive){director.clear();gameSfx.stopAllSnores();}
        heistActive=false;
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
        if(announce)say(t(line),line.startsWith('xeno.') ? 5 : 3);
    }
    const subtitle=document.createElement('div');
    subtitle.className='heist-subtitle';
    subtitle.setAttribute('role','status');
    document.body.append(subtitle);
    let shot=null;
    function stopShot(){
        if(!shot)return;
        player.container.visible=true;
        player.container.rotation.x=0;
        subtitle.textContent='';
        document.body.classList.remove('heist-film');
        shot=null;
    }
    function beginShot(trip){
        shot={trip,time:0,start:cat.clone(),yaw:look.yaw,pitch:look.pitch};
        header.hidden=marker.hidden=true;
        exitReady=false;
        if(!trip){
            document.body.classList.add('heist-film');
            subtitle.textContent=t('heist.dilemma');
        }
    }
    let reel=null,warehouse,director,heistActive=false,introPending=false;
    const BURROWS=['heist','lab','fight','ratshot','race'],CASINO=BURROWS.length;
    let club=null,xeno=null,shooter=null,racer=null,lastBurrow=-1,filmSeen=false;
    let casino,casinoDoor=false,chosen=null;
    // The code of a minigame is fetched the first time somebody goes there. `load` always comes before `start`.
    const code={},fetchCode=async get=>{
        try{Object.assign(code,await get());}catch(error){throw Object.assign(error,{missing:true});}
    };
    const theCasino=()=>casino??=code.createCasino({player,camera,look,hooks:casinoHooks,useLabel,load:name=>load(name)});
    const theHunt=()=>xeno??=code.createXenoRun({player,camera,look,onEnd:onXenoEnd});
    const theArmory=()=>shooter??=code.createRatshotRun({player,camera,look,onOffer:onShotOffer,onEnd:onShotEnd});
    const theCircuit=()=>racer??=code.createRacingRun({player,camera,look,onEnd:onRaceEnd});
    const theClub=()=>club??=code.createFightClub({player,camera,look,onOffer:onFightOffer,onWin:onFightWin,onEnd:onFightEnd});
    const theWarehouse=()=>warehouse??=code.createHeistRoom();
    const loader=createRoomLoader({renderer,camera,player,rooms:{
        casino:async()=>{await fetchCode(()=>import('./casino.js'));return {scene:theCasino().scene,ready:casino.ready};},
        don:async()=>({scene:theCasino().lair.scene,ready:casino.lair.ready}),
        lab:async()=>{await fetchCode(()=>import('./xenoRun.js'));return {scene:theHunt().room.scene,ready:xeno.ready};},
        fight:async()=>{await fetchCode(()=>import('./fightClub.js'));await fetchCode(()=>import('./arenaRats.js'));return {scene:theClub().room.scene,ready:Promise.all([club.room.ready,code.loadArenaRats()])};},
        ratshot:async()=>{await fetchCode(()=>import('./ratshotRun.js'));return {scene:theArmory().room.scene,ready:shooter.ready,warm:shooter.warm};},
        // The race office shows the sewer behind it. Every other circuit is a room of its own.
        ...Object.fromEntries(['race',...CIRCUIT_IDS.map(id=>'race-'+id)].map(name=>[name,async()=>{
            await fetchCode(()=>import('./racingRun.js'));
            return {scene:theCircuit().room.scene,ready:racer.ready,warm:renderer=>racer.warm(renderer,name.slice(5)||'sewer')};
        }])),
        /** The deck of the Harvester. */
        saucer,
        /** The city of the rats. */
        kingdom,
        /** The throne room of the Rat King. */
        palace,
        /** The night of the invasion, on the lawn itself. */
        invasion,
        heist:async()=>{await fetchCode(()=>import('./heistRoom.js'));return {scene:theWarehouse().scene};}
    }});
    const TITLES={invasion:'inv.title',kingdom:'gate.city',palace:'palace.title',saucer:'ufo.title',casino:'casino.title',don:'lw.rat.don',lab:'xeno.title',fight:'fight.title',ratshot:'ratshot.title',race:'race.title',heist:'heist.title'};
    const load=name=>loader.load(name,TITLES[name.split('-')[0]]);
    function startCasino(zen=false){
        if(zen)found.find('casino');
        theCasino();
        goUnder();
        casino.start(zen);
        return true;
    }
    /** Project Pawl. Pawl explains the plan the first time, replays go straight in. `backdrop` only fills the screen behind the menu. */
    function startXeno(level,backdrop=false){
        if(!rats.some(r=>r.ratModel) && !xeno)return false;
        theHunt();
        goUnder();
        xeno.start(level,!backdrop && !filmSeen);
        filmSeen||=!backdrop;
        return true;
    }
    /** Ratshot. The film plays once per visit to the page. */
    function startRatshot(){
        theArmory();
        goUnder();
        shooter.start();
        return true;
    }
    /** The Underground Grand Prix. Without a `setup` the road only fills the screen behind the menu. */
    function startRace(setup){
        theCircuit();
        goUnder();
        racer.start(setup);
        return true;
    }
    function goUnder(){
        origin=cat.clone();view={...look};
        header.hidden=marker.hidden=true;
        exitReady=false;
        player.underground=true;
        document.body.classList.add('in-cellar');
        say('',0);
        pounce.hidePrompt();treeClimb.hidePrompt();
        gameSfx.stopChaseBark();gameSfx.stopAllSnores();
    }
    function startFight(duel=false){
        if(!rats.some(r=>r.ratModel) && !club)return false;
        theClub();
        origin=cat.clone();view={...look};
        header.hidden=marker.hidden=true;
        exitReady=false;
        player.underground=true;
        document.body.classList.add('in-cellar');
        say('',0);
        pounce.hidePrompt();treeClimb.hidePrompt();
        gameSfx.stopChaseBark();gameSfx.stopAllSnores();
        club.start(duel);
        return true;
    }
    function startHeist(level){
        const rat=rats.find(r=>r.ratModel);
        if(!rat && !warehouse)return false;
        theWarehouse();
        origin=cat.clone();view={...look};
        heistActive=introPending=true;
        warehouse.reset(level);
        director??=heistDirector(warehouse,player,camera,subtitle);
        header.hidden=marker.hidden=true;
        player.underground=true;
        document.body.classList.add('in-cellar','in-heist');
        warehouse.scene.add(player.container);
        look.yaw=0;look.pitch=.67;
        cat.set(0,0,6.55);exitReady=false;
        player.headingYaw=Math.PI;
        say('',0);
        pounce.hidePrompt();treeClimb.hidePrompt();
        gameSfx.stopChaseBark();gameSfx.stopAllSnores();
        return true;
    }
    function reset(){
        safe=false;reel=null;
        if(launching)player.endPounce();
        launching=false;sinking=0;
        leave(false,false);clearGold();header.hidden=marker.hidden=true;
        hole.visible=false;casinoDoor=false;chosen=null;lastBurrow=-1;nextGold=30+Math.random()*20;scheduleHole=burrowSchedule();
    }
    function enter(){
        if(player.underground){
            if(casino?.active){casino.use();return true;}
            if(club?.active){club.swipe();return true;}
            if(xeno?.active){xeno.use();return true;}
            if(shooter?.active){shooter.swap();return true;}
            if(racer?.active){racer.recover();return true;}
            if(heistActive && director.active){director.finishIntro();return true;}
            if(shot)return true;
            const item=warehouse.game.action;
            const trip=warehouse.game.use(cat);
            if(trip){gameSfx.heistSound('vent');beginShot(trip);}
            else if(item?.used)warehouse.breakBottle(item);
            return true;
        }
        if(!available() || distance(cat,hole.position)>1.8)return false;
        if(casinoDoor && casinoHooks.eligible()){
            casinoDoor=false;
            lastBurrow=CASINO;
            return descend('casino',()=>startCasino(true));
        }
        lastBurrow=chosen?BURROWS.indexOf(chosen):pickBurrow(lastBurrow===CASINO?-1:lastBurrow,Math.random,BURROWS.flatMap((id,i)=>found.has(id)?[]:[i]));
        chosen=null;
        if(BURROWS[lastBurrow]==='race'){
            // One quick race on any circuit, in the vehicle that was driven last.
            const circuit=CIRCUIT_IDS[Math.floor(Math.random()*CIRCUIT_IDS.length)];
            return descend('race-'+circuit,()=>startRace({circuit,vehicle:raceCareer().vehicle,level:1}));
        }
        return descend(BURROWS[lastBurrow],[()=>startHeist(1),()=>startXeno(0),startFight,startRatshot][lastBurrow]);
    }
    /** The yard waits at the burrow while the room below gets ready. */
    function descend(name,start){
        void load(name).then(ok=>{ if(ok && safe && hole.visible && !player.underground){found.find(name.split('-')[0]);start();} });
        return true;
    }
    /** Somebody drags the cat down by the tail. The burrow opens right there, and that is also the way back. */
    function pullDown(name,pos,start){
        sinking=0;hole.visible=false;chosen=name;openHole(pos);chosen=null;age=riseTime+2;setRise(1);runner?.removeFromParent();
        void load(name).then(ok=>{if(ok&&!player.underground){found.find(name.split('-')[0]);start();}});
    }
    let safe=false;
    reset();
    function available(){return safe && !launching && !sinking && hole.visible && age>=riseTime && !player.isLocked && !pounce.isActive() && !player.isAbducted;}
    function useLabel(){
        const label=treeClimb.promptKeyLabel();
        return label==='UP' && document.body.classList.contains('touch-ui') ? t('touch.use') : label;
    }
    function travelVent({trip,time,start}){
        const {from,to}=trip;
        const enter=T.MathUtils.smoothstep(time,0,.31);
        const travel=T.MathUtils.smoothstep(time,.46,1.25);
        const depth=T.MathUtils.smoothstep(time,.19,.46)*(1-T.MathUtils.smoothstep(time,1.25,1.58));
        cat.set(T.MathUtils.lerp(start.x,from.x,enter)+(to.x-from.x)*travel,-.93*depth,
            T.MathUtils.lerp(start.z,from.z,enter)+(to.z-from.z)*travel);
        player.container.visible=depth<.99;
        player.container.rotation.x=.48*Math.sin(depth*Math.PI)*(time<.85?1:-1);
        if(time>=1.75){
            warehouse.game.finishVent(cat,to);
            warehouse.animateShot(0,cat,null,0);
            stopShot();
        }
    }
    /** One of the opening films again, without the game behind it. `done` is called when it is over, and the cat is back where it was. */
    const REELS={
        heist:{go:()=>startHeist(1),on:()=>introPending||!!director?.active},fight:{go:()=>startFight(),on:()=>club.filming},casino:{go(){theCasino();goUnder();casino.start(false,true);},on:()=>casino.filming},
        lab:{go(){theHunt();goUnder();xeno.start(0,true);},on:()=>xeno.film.active},ratshot:{go(){theArmory();goUnder();shooter.start(true,true);},on:()=>shooter.film.active},
        race:{go(){theCircuit();goUnder();racer.start({circuit:'sewer',vehicle:raceCareer().vehicle,level:1},true);},on:()=>racer.filming}
    };
    async function playReel(name,done){
        if(!await load(name==='race'?'race-sewer':name)||player.underground)return false;
        REELS[name].go();reel={...REELS[name],done,seen:false};return true;
    }
    function watchReel(){
        if(!reel||!player.underground)return;
        if(reel.on()){reel.seen=true;return;}
        if(!reel.seen)return;
        const {done}=reel;reel=null;leave(false,false);done();
    }
    function cellarFrame(dt,renderer){
        drawCellar(dt,renderer);watchReel();
    }
    function drawCellar(dt,renderer){
        if(casino?.active)casino.frame(dt,renderer);
        else if(club?.active)club.frame(dt,renderer);
        else if(xeno?.active)xeno.frame(dt,renderer);
        else if(shooter?.active)shooter.frame(dt,renderer);
        else if(racer?.active)racer.frame(dt,renderer);
        else heistFrame(dt,renderer);
    }
    function heistFrame(dt,renderer){
        if(!heistActive)return;
        const {game}=warehouse;
        if(!dt || shot || director.active)gameSfx.stopAllSnores();
        if(dt && introPending){director.intro();introPending=false;}
        if(!introPending && director.frame(dt,renderer,onHeistEnd))return;
        if(dt && !shot){
            const alarms=game.alarm,bank=game.bank;
            const oldX=cat.x,oldZ=cat.z;
            player.update(dt,[],look.yaw,[],[],[]);
            if(game.carry){
                cat.x=oldX+(cat.x-oldX)*.77;
                cat.z=oldZ+(cat.z-oldZ)*.77;
            }
            cat.y=0;player.container.rotation.set(0,player.headingYaw,0);
            game.guards.forEach((g,i)=>{if(Math.hypot(g.x-cat.x,g.z-cat.z)<5.5&&clear(g,cat,game.boxes))bestiary.see('heist-'+guardKind(i,game.level));});
            const {result,cue,destination,reveal}=warehouse.update(dt,cat,player,useLabel());
            if(result || reveal || game.alarm>alarms)gameSfx.stopAllSnores();
            else gameSfx.syncSnores(warehouse.guards,player,null,look.yaw);
            if(bank===0 && game.bank===1)game.firstDelivery=noteDelivery();
            exitReady=!!game.action;
            header.hidden=marker.hidden=false;
            const label=t(game.lockdown?'heist.lockdown':'heist.title');
            if(heistClock.parentNode!==header)header.replaceChildren(progress,heistClock,statusText);
            progress.data=label+'   '+Math.min(3,game.bank)+'/3   ·   ';
            const seconds=Math.ceil(game.time);
            heistClock.textContent=heistClockText(seconds);
            heistClock.classList.toggle('heist-urgent',seconds>0 && seconds<=10 && !result);
            statusText.data='   ·   '+t('heist.alarms')+' '+game.alarm+'/'+game.strikes+'    '+direction(destination)+' '+Math.round(distance(cat,destination))+' m';
            marker.textContent=cue;
            if(game.alarm>alarms){
                breakHeistStreak();
                header.hidden=marker.hidden=true;
                exitReady=false;
                director.escape(result);
                director.frame(0,renderer,onHeistEnd);
                return;
            }
            if(reveal)beginShot(null);
            if(result){
                onHeistEnd(result,game);
                return;
            }
        }
        if(shot){
            if(dt)shot.time+=dt;
            look.yaw=shot.yaw;look.pitch=shot.pitch;
            if(shot.trip)travelVent(shot);
            else if(shot.time>=4.6)stopShot();
        }
        const pitch=T.MathUtils.clamp(look.pitch+.44,1.0,1.38);
        const margin=Math.min(1,camera.aspect);
        const x=T.MathUtils.clamp(cat.x,-9+3.4*margin,9-3.4*margin);
        const z=T.MathUtils.clamp(cat.z,-8+2.9*margin,8-3.4*margin);
        camera.position.set(x+Math.sin(look.yaw)*12*Math.cos(pitch),12*Math.sin(pitch),
            z+Math.cos(look.yaw)*12*Math.cos(pitch));
        const target=new T.Vector3(x,.3,z);
        if(shot){
            const {trip,time}=shot;
            if(trip){
                const open=T.MathUtils.smoothstep(time,0,.18)*(1-T.MathUtils.smoothstep(time,1.52,1.75));
                warehouse.animateShot(dt,cat,time<.85?trip.from:trip.to,open);
                const pan=T.MathUtils.smoothstep(time,0,.56)*(1-T.MathUtils.smoothstep(time,1.13,1.75));
                camera.position.y+=pan*2.35;
                target.lerp(new T.Vector3(cat.x,0,cat.z),pan*.6);
            }else{
                warehouse.animateShot(dt,cat,null,0);
                const zoom=T.MathUtils.smoothstep(time,0,1.35)*(1-T.MathUtils.smoothstep(time,3.42,4.6));
                camera.position.lerp(new T.Vector3(.94-.35*time,1.77,-4.32),zoom);
                target.lerp(new T.Vector3(0,.21,-6.4),zoom);
            }
        }
        camera.lookAt(target);
        renderer.render(warehouse.scene,camera);
    }
    function direction(pos){
        const angle=Math.atan2(cat.x-pos.x,cat.z-pos.z)-look.yaw;
        return ['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(angle*4/Math.PI)%8+8)%8];
    }
    /** Places for the compass. Only words that belong to no place are still written on the board. */
    const marks=[];
    /** `notes` are lines from elsewhere for the same board: a label, perhaps a place and a prompt. */
    function update(dt,zen,allowed,props,notes=[]){
        safe=allowed;
        if(zen)scheduleHole(dt,allowed && !hole.visible && !launching && !sinking,spawnHole);
        header.hidden=marker.hidden=true;marks.length=0;
        if(launching){
            if(player.leapActive)return;
            launching=false;
            player.endPounce();
            player.catVfx.spawnLandingSmoke(cat);
            sinkHole(true);
        }
        if(sinking>0){
            sinking=Math.max(0,sinking-dt);
            setRise(T.MathUtils.smoothstep(sinking,0,riseTime));
            if(!sinking){hole.visible=false;chosen=null;}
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
        if(hole.visible && !sinking && (allowed || age<2.1)){
            age+=dt;
            const rise=T.MathUtils.smoothstep(age,0,riseTime);
            setRise(rise);
            if(runner && runner.parent){
                runner.position.set(0,.74*(1-rise)+.18-Math.max(0,age-1.5),Math.max(0,3-age*2));
                if(age>2)runner.removeFromParent();
            }
        }
        // With the Harvester overhead only its own lines matter.
        if(!allowed){notes=notes.filter(n=>n.urgent);if(notes.length)board(notes);return;}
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
            if((nextGold-=dt*(player.marketGear?.effects.lure>0?3:1))<=0 && !summon(props))nextGold=4;
        }
        if(hole.visible && !sinking && age>=60)sinkHole(false);
        const showHole=hole.visible && !sinking;
        if(!goldRat && !showHole && !notes.length)return;
        board(notes,showHole);
        if(available() && distance(cat,hole.position)<1.8){
            marker.hidden=false;marker.textContent=useLabel()+'  '+t('cellar.enter');
        }
    }
    function board(notes,showHole=null){
        const lines=[];
        if(goldRat&&showHole!==null)marks.push({icon:'gold',label:t('cellar.golden',{s:Math.ceil(seconds)}),at:goldRat.ratContainer.position});
        if(showHole)marks.push({icon:'burrow',label:t(casinoDoor && casinoHooks.eligible()?'casino.title':'cellar.underground'),at:hole.position});
        for(const n of notes){if(n.at)marks.push({icon:n.urgent?'ufo':'gold',...n});else lines.push(n.label);}
        header.hidden=!lines.length;
        header.textContent=lines.join('\n');
        const offer=notes.find(n=>n.prompt);
        if(offer){marker.hidden=false;marker.textContent=(offer.key??useLabel())+'  '+offer.prompt;}
    }
    return {marks,reset,update,playReel,caught,summon:digBurrow,burrowNames:Object.fromEntries(BURROWS.map(id=>[id,TITLES[id]])),enter,load,get loading(){return loader.busy;},pullDown,startCasino,startHeist,startFight,startXeno,startRatshot,startRace,leave,cellarFrame,renderYard,
        get xeno(){return xeno?.active ? xeno : null;},
        get ratshot(){return shooter?.active ? shooter : null;},
        get race(){return racer?.active ? racer : null;},
        get casino(){return casino?.active ? casino : null;},
        get casinoBalance(){return casino?.active?casino.balance:0;},
        get fight(){return club?.active ? club : null;},
        get cameraFocus(){
            if(!launching && !(sinking && exitSink))return cat;
            const blend=launching ? 1 : T.MathUtils.smoothstep(sinking,0,.65);
            return exitFocus.set(hole.position.x,groundY,hole.position.z).lerp(cat,1-.48*blend);
        },
        get caveChase(){return casino?.active ? casino.mood : shooter?.active && !shooter.film.active ? 'ratshot' : club?.active && club.loud ? 'fight' : xeno?.active ? xeno.loud ? 'hunted' : 'hunt' : racer?.active ? 'race' : heistActive && warehouse.game.lockdown;},
        get burrowPosition(){return hole.visible ? hole.position : null;},
        get near(){return player.underground?(casino?.active?casino.near:xeno?.active?xeno.near:shooter?.active?shooter.canSwap||shooter.film.active:racer?.active?racer.stuck:exitReady):available()&&distance(cat,hole.position)<1.8;}};
}
