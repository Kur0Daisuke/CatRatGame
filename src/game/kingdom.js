import '../styles/kingdom.css';
import {createCommerce} from './kingdomCommerce.js';
import * as T from 'three';
import {sampleTerrainHeight} from '../core/collision.js';
import {gameSfx} from '../systems/gameSfx.js';
import {portalCat} from './protectorCollar.js';
import {createPortalGate} from '../systems/portalGate.js';
import {yardLamps} from '../world/yardLamps.js';
import {t} from '../i18n/index.js';
import {seals,SEAL_ROOMS} from './royalSeals.js';
import {loadArenaRats} from './arenaRats.js';
import {createActor} from './kingdomActors.js';
import {createKingdomFilms} from './kingdomFilm.js';
import {KINGDOM_GATE} from '../world/farmPlan.js';
import {LAST,readDefense} from './defenseRules.js';
import {campaign} from './chapterFive.js';
import {JOB_IDS} from './eveningRules.js';
import {gateProgress,invasionPreview,previewKingdom,repel} from './kingdomRules.js';
import {royalGate,palaceRat} from './kingdomCity.js';
import {protectorStatue} from './protectorStatue.js';
import {openGround,stairsAt} from './gateStairs.js';

const smooth=(v,a=0,b=1)=>T.MathUtils.smoothstep(v,a,b);
const preview=!!previewKingdom;
const pos=(x,y,z)=>new T.Vector3(x,y,z);

export function createKingdom({renderer,scene,camera,player,look,dog,rats,recall,begin,end,key,say,rank,load,casino,world:garden,commerce,keys,card,standDown,defenseHooks}) {
    let market,fair,defense;
    const defenseLabel=()=>{
        const cp=readDefense(preview?null:storage,invasionPreview);
        return t('inv.'+(defense?.label()||(cp.step===LAST?'replay':cp.started?'resume':'begin')));
    };
    async function invade(){
        if(opening||defense?.active)return;
        opening=true;
        const here=site;
        try{
            if(!await load('invasion')||!active||here!==site){end();return;}
            if(inside)leave();
            keepWatch();glints.visible=false;prompt.hidden=true;
            defense.start(story.branch(commerce.wallet.profile.saga),story.evening.help);
        }catch(error){console.error(error);defense?.stop();end();say(t('home.error'),3);}
        finally{opening=false;}
    }
    /** The yard is there already. What the loader has to prepare is the ship, the machines and everybody who fights them. */
    async function invasionRoom(){
        const {createInvasion}=await import('./invasion.js');
        library??=await loadArenaRats();
        defense??=createInvasion({scene,camera,player,look,dog,rats,keys,key,card,begin,end,local,portal,blue,garden,
            library,saveActor,storage:preview?null:storage,preview:invasionPreview,...defenseHooks});
        return {scene,ready:defense.ready,warm:async()=>{glimpse([defense.root]);await defense.warm(renderer,camera);}};
    }
    /** Draws hidden things once in a corner of two pixels, so that the graphics card knows them. */
    function glimpse(roots){
        const size=renderer.getViewport(new T.Vector4()),clear=renderer.autoClear,hidden=[];
        for(const root of roots)root.traverse(o=>{hidden.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;});
        renderer.autoClear=false;renderer.setViewport(0,0,2,2);
        try{renderer.render(scene,camera);}
        finally{renderer.setViewport(size);renderer.autoClear=clear;for(const [o,seen,culled] of hidden){o.visible=seen;o.frustumCulled=culled;}}
    }
    let storage;
    try { storage=localStorage; } catch { /* session only */ }
    const story=campaign(storage,previewKingdom,preview?new URLSearchParams(location.search).get('pawl'):null);
    const prepareAlliance=()=>{
        commerce.wallet.profile.market.allied=seals.allied=true;
        standDown();
        city?.mobilize();
    };
    if(story.allied&&!invasionPreview)commerce.wallet.profile.market.allied=seals.allied=true;
    let greeted=false;
    const glints=new T.Group();
    const spark=new T.MeshBasicMaterial({color:0x7affff,fog:false});
    for(let i=0;i<5;i++){
        const point=new T.Mesh(new T.SphereGeometry(.075,6,4),spark);
        point.position.set((i-2)*1.4,0,-Math.abs(i-2)*.78);
        glints.add(point);
    }
    scene.add(glints);glints.visible=false;
    /** Beside the house stands whoever brought the morning back. */
    let statue=null;
    function remember(){
        const site=defenseHooks.home.site,won=readDefense(preview?null:storage,null).step===LAST&&site?.visible;
        if(!won){if(statue)statue.root.visible=false;return;}
        if(!statue||Math.hypot(statue.home.x-site.position.x,statue.home.z-site.position.z)>.1){statue?.root.removeFromParent();statue={...protectorStatue(scene,player,site),home:site.position.clone()};}
        statue.root.visible=!defense?.active;
    }
    const WATCH={x:-1.95,z:2.9,yaw:.35};let watching=WATCH.yaw;
    function keepWatch(dt=0){
        glints.visible=true;glints.position.set(Math.sin(time*.09)*22,15,-14+Math.cos(time*.09)*18);
        glints.rotation.y=time*.09;
        // Portal Cat sits beside the steps. It belongs to the gate, so its place is measured from there.
        visitor.visible=true;blue.visible=false;portal.light.intensity=0;
        const spot=local(WATCH.x,0,WATCH.z),p=relative(),near=Math.hypot(p.x-WATCH.x,p.z-WATCH.z);
        const want=near<4?Math.atan2(p.x-WATCH.x,p.z-WATCH.z):WATCH.yaw,turn=want-watching;
        watching+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-5*Math.min(dt,.1)));
        visitor.position.set(WATCH.x,sampleTerrainHeight(spot.x,spot.z)-gate.root.position.y,WATCH.z);
        visitor.rotation.set(0,watching,0);visitor.scale.setScalar(1);
        const close=near<1.7;
        if(close&&!greeted)say(t('five.protect'),4);
        greeted=close;
    }
    let evening=0,glow,library=null;
    let progress=gateProgress(storage,preview);
    let gate,city,site,blue,portal,visitor,lamps,cast,films=null,guards=[],warmed=false;
    let active=false,inside=false,time=0,restore=null;
    // While the cat is in the casino it is a guest, and the city waits. `news` is what happened there.
    let guest=false,news='',newsLeft=0;
    const cat=player.container,point=pos(0,0,0);
    const filming=()=>!!defense?.filming||!!gathering?.film.active||!!films?.film.active||indoors&&palace.filming||!!fair?.film.active;
    const title=document.createElement('div');
    title.className='kingdom-title';title.hidden=true;
    document.body.append(title);
    function announce(line){
        title.textContent=line?t('gate.'+line):'';
        title.hidden=!line;
    }
    const prompt=document.createElement('button');
    prompt.className='kingdom-exit';prompt.hidden=true;prompt.type='button';
    document.body.append(prompt);
    const local=(x,y,z)=>point.set(x,y,z).applyMatrix4(gate.root.matrixWorld).clone();
    const relative=()=>gate.root.worldToLocal(cat.position.clone());
    const sound=name=>gameSfx.heistSound(name);

    function prepare(){
        if(gate)return;
        gate=royalGate();scene.add(gate.root);openGround(scene);
        lamps=[-1,1].map(()=>yardLamps(scene).add(0xffa042,6,1.8));
        glow=yardLamps(scene).add(0xffd2a3,9,1.55);
        blue=new T.Group();scene.add(blue);portal=createPortalGate(blue);
        visitor=new T.Group();gate.root.add(visitor);
        cast=Array.from({length:10},(_,i)=>palaceRat(gate.root,0,0,0,i<2));
        films=createKingdomFilms({scene,camera,player,dog,glow,blue,portal,visitor,cast,announce,sound,light,local,guards:march,
            gate:()=>gate,site:()=>site,city:()=>city,inside:()=>inside,library:()=>library});
        // The two guards of the gate and everybody else who walks on hind legs.
        void loadArenaRats().then(lib=>{
            library=lib;
            guards=[0,1].map(i=>{const a=createActor(lib,'sentinel',i);gate.root.add(a.root);return a;});
            march(.05,0,progress.opened?1:0);
            films.prepare();
        }).catch(()=>{}).then(warmGate).catch(()=>{}).then(()=>{warmed=true;});
    }
    /** Hands the gate and everybody in its film to the graphics card in good time, a little in every frame. */
    async function warmGate(){
        const pause=()=>new Promise(resolve=>requestAnimationFrame(resolve)),maps=new Set();
        for(const root of [gate.root,blue])root.traverse(o=>{for(const m of [o.material??[]].flat())for(const map of Object.values(m))if(map?.isTexture)maps.add(map);});
        await Promise.race([Promise.all([gate.root,blue].map(o=>renderer.compileAsync(o,camera,scene))),new Promise(resolve=>setTimeout(resolve,8000))]);
        for(const map of maps){if(!map.image||map.image.complete===false)continue;renderer.initTexture(map);await pause();}
        // One drawing of the stairs and the guards in a corner of two pixels, or the doors would stick while they open.
        await pause();
        glimpse([gate.root,...guards.map(g=>g.root)]);
    }
    /** `out` is how far the guards have come: 0 down on the stairs, 1 on both sides of the steps. */
    function march(dt,at,out=1){
        guards.forEach((g,i)=>{
            const s=i?1:-1,turn=smooth(out,.72,1),z=-1.5+3.14*Math.min(1,out*1.1);
            g.root.visible=gate.root.visible&&out>.02;
            g.root.position.set(s*(.4+.62*smooth(out,.45,1)),z>1?Math.max(.06,stairsAt(z)):stairsAt(z),z);
            g.root.rotation.y=out<1?s*.5*(1-turn):-s*.12;
            g.play(out<1?'walk':'guard');g.update(dt,at+i);
        });
    }
    function setup(){
        if(site)return;
        prepare();site=KINGDOM_GATE;
        gate.root.position.set(site.x,sampleTerrainHeight(site.x,site.z),site.z);
        gate.root.rotation.y=site.yaw;gate.root.updateMatrixWorld(true);
        blue.position.copy(local(-1.49,0,3.42));blue.rotation.y=site.yaw;
        portalCat(player.catModelId==='blue'?'white':'blue').then(own=>{
            visitor.clear();visitor.add(own);
        }).catch(()=>{});
        resetActors();
        gate.root.visible=progress.opened;
        gate.pose(1,1);
    }
    /** Nothing blooms on the doorstep. The flowers can arrive later than the gate, so this asks again until they are there. */
    let mown=null;
    function mow(){
        const patch=scene.getObjectByName('flowers')?.children[0];
        if(!patch?.hideWhere||mown===patch)return;
        mown=patch;patch.hideWhere(p=>Math.hypot(p.x-site.x,p.z-site.z)<2.9);
    }
    function resetActors(){
        if(!gate)return;
        glow.intensity=0;blue.visible=visitor.visible=false;portal.light.intensity=0;
        for(const r of cast)r.visible=false;
        for(const socket of gate.sockets)socket.visible=true;
        for(const l of lamps)l.intensity=0;
    }
    function light(v){
        lamps.forEach((lamp,i)=>{
            lamp.position.copy(local(i?1.24:-1.24,1.4,1.05));
            lamp.intensity=v*(4.4+.16*Math.sin(time*9+i));
        });
    }
    function saveActor(o){
        const p=o.position.clone(),q=o.quaternion.clone(),visible=o.visible;
        return ()=>{o.position.copy(p);o.quaternion.copy(q);o.visible=visible;};
    }
    function stage(o,x,z,yaw){
        o.position.copy(local(x,0,z));o.position.y=sampleTerrainHeight(o.position.x,o.position.z);
        o.rotation.set(0,site.yaw+yaw,0);
    }
    /** With `done` it is only shown again. */
    function stageGate(done=null){
        document.body.classList.add('royal-film');mow();
        glow.position.copy(local(0,2,3.4));glow.intensity=7;
        gate.root.visible=true;gate.pose(0,0);gate.lid.visible=false;
        recall();
        const actors=[cat,dog.container,...rats.map(r=>r.ratContainer).filter(Boolean)];
        const saved=actors.map(saveActor);
        // Leaves and trunks between the camera and the gate stay out of the film.
        const middle=local(0,0,4),hidden=[...garden().trees,...garden().bushes].filter(o=>(o.mesh??o.view)?.visible&&Math.hypot(o.x-middle.x,o.z-middle.z)<11).map(o=>o.mesh??o.view);
        for(const o of hidden)o.visible=false;
        restore=()=>{for(const undo of saved)undo();for(const o of hidden)o.visible=true;restore=null;};
        actors.slice(2).forEach(o=>o.visible=false);
        stage(cat,.52,4.7,Math.PI);stage(dog.container,-1.2,5.2,Math.PI);
        dog.container.visible=true;
        begin();films.opening(()=>{finishOpening();done?.();});
    }
    function finishOpening(){
        document.body.classList.remove('royal-film');
        title.hidden=true;restore?.();resetActors();gate.pose(1,1);gate.lid.visible=true;progress.open();light(1);march(.05,0);
        // Put the player just outside the gate, facing the invitation.
        stage(cat,0,4.8,Math.PI);player.headingYaw=site.yaw+Math.PI;look.yaw=site.yaw;look.pitch=.36;
        end();
    }

    /** What there is to do on the last evening, and the film at its end. */
    let jobs=null,gathering=null;
    function gather(){
        jobs.hide();market.reset();prompt.hidden=true;begin();
        gathering.start(()=>{
            story.evening.meet();story.reach('ready');end();
            cat.position.set(-.6,0,6.1);player.headingYaw=Math.PI;look.yaw=0;
            card({kicker:t('five.title'),title:t('eve.ready.title'),text:t('eve.ready.text'),note:JOB_IDS.map(id=>'✓ '+t('eve.help.'+id)).join('   ·   '),away:'later',
                buttons:[['defend',defenseLabel(),'is-go'],['later',t('eve.later'),'is-plain']]},pick=>{if(pick==='defend')void invade();});
        });
    }
    /** The city behind the curtain. Its code and its models are only fetched by a cat that goes down. */
    async function room(){
        const {buildKingdom}=await import('./kingdomTown.js');
        city??=buildKingdom(rank);
        city.life.deeds=()=>preview?SEAL_ROOMS:seals.rooms;
        city.life.mood=()=>!story.allied?'base':readDefense(preview?null:storage,invasionPreview).step>=9?'held':'eve';
        if(story.allied)city.mobilize();
        market??=createCommerce({city,player,camera,story,objectives:()=>story.objectives(preview?6:seals.count,progress.opened),...commerce});
        const {createFair}=await import('./kingdomFair.js');
        fair??=createFair({city,player,camera,look,begin,end,key,keys,card,market:()=>commerce.wallet.market,walk:stroll,
            played:(game,rounds)=>{if(game==='drill')jobs.drilled(rounds);}});
        const [{createCityEvening},{createEveningFilm}]=await Promise.all([import('./cityEvening.js'),import('./eveningFilm.js')]);
        jobs??=createCityEvening({city,player,story});
        gathering??=createEveningFilm({city,player});
        return {scene:city.scene,ready:Promise.all([city.cast.ready,fair.ready,jobs.ready,gathering.ready]),warm:city.warm};
    }
    /** The throne room is a scene of its own. While the cat is in there the city stands still. */
    let palace=null,indoors=false;
    async function palaceRoom(){
        const {createPalace}=await import('./palace.js');
        palace??=createPalace({invade,defenseLabel,story,blue,portal,yard:scene,site:()=>gate.root.position,saga:()=>commerce.wallet.profile.saga,prepare:prepareAlliance,player,camera,look,prompt,begin,end,key,keys,card,win:()=>commerce.wallet.market.win(),exit:leavePalace,upstairs:()=>express});
        return {scene:palace.scene,ready:palace.ready,warm:palace.warm};
    }
    /** The cat came down for a duel only. The way back leads straight up into the yard again. */
    let express=false;
    async function visitPalace(){
        if(opening)return;
        opening=true;const ok=await load('palace');opening=false;
        if(!ok||!inside||indoors||filming())return;
        market?.reset();city.life.clear();jobs?.hide();indoors=true;palace.enter(express);
    }
    async function duels(){
        if(opening)return;
        opening=true;const here=site,ok=await load('kingdom')&&await load('palace');opening=false;
        if(!ok||!active||site!==here||inside)return;
        express=true;descend();arrive();void visitPalace();
    }
    /** Whoever is a friend of the King does not have to walk all the way every time. */
    function atGate(){
        const picks=[['city',t('gate.to.city'),story.evening.met?t('gate.to.city.text'):t('eve.count',{n:story.evening.count(),all:JOB_IDS.length})],['duels',t('palace.duels'),t('palace.pick.duels')]];
        if(story.has('ready'))picks.push(['defend',defenseLabel(),t('palace.pick.defend')]);
        card({kicker:t('gate.label'),title:t('gate.where'),text:'',away:'stay',picks,buttons:[['stay',t('gate.stay'),'is-quit']]},pick=>{
            if(pick==='city')void enter();
            if(pick==='duels')void duels();
            if(pick==='defend')void invade();
        });
    }
    function leavePalace(){
        palace.leave();indoors=false;city.scene.add(cat);
        arrive(0,-18.35,0);
        if(express)leave();
    }
    let opening=false;
    async function enter(){
        if(opening)return;
        opening=true;const here=site,ok=await load('kingdom');opening=false;
        if(!ok||!active||site!==here||inside)return;
        descend();story.reach('city');
        if(previewKingdom==='palace'||story.resume){progress.visit();arrive();void visitPalace();return;}
        if(previewKingdom==='evening')progress.visit();
        if(progress.state==='visited'){arrive();return;}
        begin();
        films.descent(()=>{progress.visit();arrive();end();});
    }
    function descend(){
        inside=true;player.underground=true;city.scene.add(cat);
        document.body.classList.add('in-cellar','in-kingdom');
    }
    function arrive(x=0,z=17,heading=Math.PI){
        cat.position.set(x,0,z);cat.rotation.set(0,heading,0);
        player.headingYaw=heading;look.yaw=0;look.pitch=.31;
        city.shaft.visible=false;
    }
    /** Through the door of the Lucky Whisker. The city waits until the cat comes out again. */
    async function gamble(){
        if(opening)return;
        opening=true;const ok=await load('casino');opening=false;
        if(!ok||!inside||filming())return;
        market.reset();city.life.clear();jobs.hide();inside=false;guest=true;prompt.hidden=true;
        document.body.classList.remove('in-kingdom');
        casino.enter();
    }
    /** Back out on the street, with a word about how the evening went. False if the cat came from the yard. */
    function comeBack(line){
        if(!guest)return false;
        guest=false;inside=true;player.underground=true;city.scene.add(cat);
        document.body.classList.add('in-cellar','in-kingdom');
        arrive(city.casinoDoor.x-.55,city.casinoDoor.z,-Math.PI/2);
        news=line;newsLeft=4;
        return true;
    }
    function leave(){
        express=false;
        if(indoors)leavePalace();
        market.reset();fair.stop();jobs.hide();gathering.stop();
        city.life.clear();
        inside=false;player.underground=false;scene.add(cat);
        document.body.classList.remove('in-cellar','in-kingdom','is-guided');prompt.hidden=true;
        // The camera stays in the yard. Behind the cat it would stand in the dark of the gate.
        stage(cat,0,4.2,0);player.headingYaw=site.yaw;look.yaw=site.yaw;look.pitch=.36;
        end();
    }

    /** The cinema beside the house shows a film of the kingdom again. `done` is called when the cat is back in the yard. */
    async function replay(id,done){
        if(opening||inside||defense?.active)return false;
        if(!site)setup();
        opening=true;const here=site,palaces=['audience','king','machine','rescued','truth'],yard=id==='gate',below=palaces.includes(id)||['descent','evening'].includes(id);
        try{
            for(let i=0;yard&&!warmed&&i<100;i++)await new Promise(next=>setTimeout(next,100));
            const ok=yard?warmed:below?await load('kingdom')&&(!palaces.includes(id)||await load('palace')):await load('invasion');
            if(!ok||!active||here!==site)return false;
        }finally{opening=false;}
        glints.visible=false;prompt.hidden=true;if(statue)statue.root.visible=false;
        const home=()=>{leave();done();};
        if(yard){stageGate(()=>{gate.root.visible=progress.opened;done();});return true;}
        if(!below){keepWatch();glints.visible=false;return defense.replay(id,story.branch(commerce.wallet.profile.saga),done);}
        descend();begin();
        if(id==='descent')films.descent(home);
        else if(id==='evening'){jobs.hide();market.reset();gathering.start(()=>{arrive();home();});}
        else{indoors=true;palace.replay(id,home);}
        return true;
    }
    const atCasino=()=>Math.hypot(cat.position.x-city.casinoDoor.x,cat.position.z-city.casinoDoor.z)<1.25;
    const atPalace=()=>Math.abs(cat.position.x)<1.7&&cat.position.z<-18.3;
    const atExit=()=>Math.hypot(cat.position.x,cat.position.z-22)<2.5;
    function talk(){
        if(inside&&indoors){palace.pounce();return;}
        if(inside&&fair.active){fair.strike();return;}
        if(inside&&!filming()&&!atExit()&&!work()&&!market.interact())city.life.talk(cat.position);
    }
    function near(){
        if(!active||filming()||!site||!progress.opened)return false;
        if(inside&&indoors)return palace.near;
        if(inside&&fair.active)return false;
        if(inside)return atExit()||atPalace()||!!jobs?.prompt()||!!fair.prompt()||!!market.prompt()||atCasino()&&casino.open()||!!city.life.nearby(cat.position);
        const p=relative();return Math.abs(p.x)<1.9&&p.z>0&&p.z<4.6;
    }
    function work(){
        const did=jobs?.use();
        if(did==='plaza')gather();
        return !!did;
    }
    function use(){
        if(inside&&indoors){if(!filming())palace.use();return true;}
        if(inside){if(filming()||market.active||fair.active)return true;if(atPalace()){void visitPalace();return true;}if(atExit())leave();else if(work())return true;else if(atCasino()&&casino.open())void gamble();else if(fair.use()){market.reset();prompt.hidden=true;}else talk();return true;}
        if(!near())return false;
        if(story.allied)atGate();else enter();
        return true;
    }
    /** The cat walks through the streets and the camera follows. */
    function stroll(dt){
        if(dt>0)player.update(dt,[],look.yaw,[],[],[],[]);
        cat.rotation.set(0,player.headingYaw,0);
        city.constrain(cat.position);cat.position.y=city.floor(cat.position);
        const view=city.follow(cat.position,look);
        camera.position.copy(view.eye);camera.lookAt(view.target);
    }
    const eye=pos(0,0,0),aim=pos(0,0,0);
    const guide=()=>fair.active?fair.marks:jobs?.marks()??[];
    function frame(dt){
        if(defense?.active){defense.frame(dt);return defense.scene;}
        time+=dt;
        if(inside&&indoors)return palace.frame(dt);
        if(inside)city.update(time,cat.position,camera);
        if(gathering?.film.active){gathering.frame(dt,eye,aim,camera);if(gathering.film.active)return city.scene;}
        if(inside)document.body.classList.toggle('is-guided',!fair.active&&!!guide().length);
        if(inside&&market.active){jobs.frame(dt,true);market.drive(dt);return city.scene;}
        if(films?.film.active)films.frame(dt,time);
        else if(inside&&fair.frame(dt,time,eye,aim)){
            jobs.frame(dt,true);prompt.hidden=true;if(fair.marks.length)city.life.update(dt,cat.position,camera);else city.stroll(dt);
        }else if(inside){
            stroll(dt);
            city.life.update(dt,cat.position,camera);
            market.street(dt);jobs.frame(dt,false);
            const door=atCasino(),action=atExit()?t('gate.exit'):atPalace()?t('palace.enter'):jobs.prompt()||(door&&casino.open()?t('gate.casino'):fair.prompt()||market.prompt()||city.life.prompt(cat.position));
            newsLeft-=dt;
            const note=newsLeft>0?t(news):door?t('gate.poor'):cat.position.z>15?t('gate.hint'):'';
            prompt.hidden=!action&&!note;
            prompt.disabled=!action;
            const label=action&&!(newsLeft>0)?key()+'  '+action:note;
            if(prompt.textContent!==label)prompt.textContent=label;
        }
        return inside?city.scene:scene;
    }
    prompt.onclick=()=>{if(near()||indoors)use();};
    function reset(){
        defense?.stop();
        document.body.classList.remove('royal-film');
        glints.visible=greeted=false;active=false;evening=0;films?.stop();restore?.();
        if(inside)leave();
        guest=false;news='';newsLeft=0;mown=null;
        resetActors();if(gate){gate.root.visible=false;gate.lid.visible=true;}
        prompt.hidden=title.hidden=true;site=null;
    }
    return {
        talk,replay,
        start(hour){
            active=true;
            if(preview)progress=gateProgress(null,true);
            progress.start(hour);
            if(preview||seals.count>=6)setup();
        },
        reset,frame,use,room,palaceRoom,invasionRoom,comeBack,
        story,
        objectives:()=>story.objectives(preview?6:seals.count,progress.opened),
        /** Inside the palace, and what the keys can do there. */
        get indoors(){return indoors;},
        get invading(){return !!defense?.active;},
        get defense(){return defense;},
        get canPounce(){return indoors&&palace.canPounce;},
        get checking(){return inside&&!indoors&&fair.checking;},
        /** Places for the compass while the cat carries letters. */
        get marks(){return inside&&!indoors?guide():[];},
        get hushed(){return indoors&&palace.hushed;},
        get music(){
            if(defense?.active)return defense.music;
            if(indoors)return palace.music;
            if(inside)return 'city';
        },
        get fighting(){return indoors&&palace.fighting;},
        /** A fight in the palace can be ended from the settings. */
        get canGiveUp(){return indoors&&palace.canGiveUp;},
        giveUp(){return indoors&&palace.giveUp();},
        strike(){return indoors?palace.strike():inside&&fair.checking&&fair.strike();},
        get playing(){return inside&&!indoors&&fair.active;},
        get market(){return market;},
        get quiet(){return active&&!progress.opened&&evening>=3;},
        get withdraw(){return active&&!progress.opened&&evening>=2;},
        get inside(){return inside;},
        get guest(){return guest;},
        get near(){return near();},
        get filming(){return filming();},
        skip(){if(defense?.active)defense.skip();else if(indoors)palace.skip();else if(gathering?.film.active)gathering.film.skip();else if(fair?.film.active)fair.film.skip();else if(filming())films.film.skip();},
        tick(dt,hour,safe){
            if(!active||(!preview&&seals.count<6))return;
            if(progress.state==='waiting' && !preview && safe){
                if(hour>=21&&evening<1){
                    evening=1;
                    const witness=rats.find(r=>r.ratContainer?.visible&&!r.isConsumed&&r.ratContainer.position.distanceTo(cat.position)<9);
                    witness?.showChatBubble(t('gate.rumour'));
                }
                if(hour>=22&&evening<2){evening=2;recall();}
                if(hour>=23&&evening<3){evening=3;say(t('gate.uneasy'),3);gameSfx.fightBell();}
                if(hour>=23.4&&evening<4){evening=4;say(t('gate.quiet'),3);}
            }
            if(!site)setup();
            remember();
            if(progress.tick(hour,seals.count,safe&&!!site&&warmed)){
                if(invasionPreview){progress.open();progress.visit();gate.root.visible=true;void invade();}
                else if(['city','palace','rescue','truth','evening'].includes(previewKingdom)){progress.open();gate.root.visible=true;enter();}
                else stageGate();
            }
            if(site&&progress.opened&&!inside){time+=dt;light(1);mow();if(story.allied)keepWatch(dt);if(gate.root.position.distanceTo(cat.position)<26)march(dt,time);}
        },
        collide(){
            if(statue?.root.visible){const dx=cat.position.x-statue.x,dz=cat.position.z-statue.z,d=Math.hypot(dx,dz);if(d<.95&&d>.001){cat.position.x+=dx*(.95/d-1);cat.position.z+=dz*(.95/d-1);}}
            if(!site||!progress.opened||inside)return;
            const p=relative();
            repel(p,{x:0,z:.15,w:3.85,d:2.2});
            for(const x of [-1.02,1.02])repel(p,{x,z:1.64,w:.5,d:.55});
            if(story.allied)repel(p,{x:WATCH.x,z:WATCH.z,w:.4,d:.5});
            const target=local(p.x,0,p.z);cat.position.x=target.x;cat.position.z=target.z;
        },
        notes(){
            if(!site||!progress.opened||inside||filming())return [];
            return [{icon:'gate',label:t('gate.label'),at:local(0,0,1.4),prompt:near()?t('gate.enter'):''}];
        }
    };
}
