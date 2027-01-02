import * as T from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {applyWalkBob} from './../systems/walkBob.js';
import {distance,POUNCE_REACH,RIDE} from '../systems/harvester.js';
import {HATCH_SECONDS,DECK,DeckRun} from '../systems/ufoDeckRules.js';
import {MISSIONS,TWISTS,STORY_END,nextVisit,pickRewards,reunionDue,visitMarks} from './ufoStory.js';
import {createUfoFilm} from './ufoFilm.js';

const BLINK={heist:'invite'};
/**
 * Holds the visits of the Harvester together: which one comes, its films, the run across the deck of the ship and the
 * present at the end. The visit in the yard itself belongs to `ufoEncounter.js`.
 */
export function createUfoSaga({scene,renderer,camera,player,look,ufo,wallet,environment,home,isClear,getRats,keys,load,say,begin,end,win,present,retry,healthy,full,freed}){
    const cat=player.container.position,taught=new Set();
    let visit=null,deck=null,run=null,view=null,rider=null,cleared=false;
    const film=createUfoFilm({scene,camera,player,ufo,environment,house:home,isClear,getRats,keys});
    const saga=()=>wallet.profile.saga;

    function show(name,at,options,then){
        begin();film.play(name,at,options,()=>{end();then();});
        const label=document.querySelector('.heist-skip:not([hidden])');
        if(label)label.textContent=(keys().skip?keys().skip+'  ·  ':'')+t('zen.skip');
    }
    const once=id=>{if(taught.has(id))return false;taught.add(id);return true;};

    /** Pawl is only needed for one film. He is fetched while the ship is still on its way. */
    async function fetchPawl(){
        if(rider)return;
        const {pawl}=await import('./xenoCast.js');
        rider=pawl();rider.group.visible=false;scene.add(rider.group);film.cast(rider);
        for(let i=0;i<100&&!rider.ready;i++)await new Promise(resolve=>setTimeout(resolve,80));
        await renderer.compileAsync(rider.group,camera,scene).catch(()=>{});
    }

    // --- aboard -----------------------------------------------------------------------------------------------------
    /** The room behind the curtain. */
    async function room(){
        const {createUfoDeck}=await import('./ufoDeck.js');
        deck??=createUfoDeck();
        return {scene:deck.scene,ready:deck.ready};
    }
    async function board(at){
        const mine=visit;
        if(!await load('saucer')||visit!==mine||!visit){ufo.finish(false);return;}
        run=new DeckRun({twist:visit.twist});deck.reset(run);
        view={x:cat.x,z:cat.z,yaw:look.yaw,pitch:look.pitch,at};
        show('boarding',at,{...visit,teach:once('deck')},enter);
    }
    function enter(){
        player.underground=true;document.body.classList.add('in-cellar','in-saucer');
        deck.scene.add(player.container);cat.set(DECK.start.x,0,DECK.start.z);player.headingYaw=Math.PI;look.yaw=0;look.pitch=.42;cleared=false;
        say(t('ufo.deck.go'),4);
    }
    /** Thrown out, but the door is still open. */
    function again(){run=new DeckRun({twist:visit.twist});deck.reset(run);enter();}
    function ashore(){
        if(!view)return;
        player.underground=false;document.body.classList.remove('in-cellar','in-saucer');
        scene.add(player.container);cat.set(view.x,0,view.z);look.yaw=view.yaw;look.pitch=view.pitch;
        if(player.catModel)player.catModel.position.y=0;
        header.hidden=true;run=null;
    }
    const header=document.createElement('div');header.className='yard-event ufo-sign';header.hidden=true;document.body.append(header);
    /** The ring that closes around the core while the cat rides the ship. */
    const ring=document.createElement('div');ring.className='ufo-ring';ring.hidden=true;ring.innerHTML='<i></i>';document.body.append(ring);
    function drawRing(){
        const boss=ufo.boss,on=boss?.state==='ride';
        if(ring.hidden===on)ring.hidden=!on;
        if(!on)return;
        ring.firstChild.style.transform='scale('+(1+2.6*Math.max(-.12,1-boss.elapsed/RIDE))+')';
        ring.classList.toggle('is-now',Math.abs(boss.elapsed-RIDE)<.17);
    }
    let running=false;
    /** Sounds and words for what happens on the deck. */
    const NEWS={
        hit:['shock','hit'],swept:['shock','swept'],fell:['groundHit','fell'],core:['detected','core'],fuse:['rescue','fuse'],unlocked:['rescue','unlocked'],locked:['warning','locked'],
        bonk:['obstacleHit','bonk'],spotted:['detected',null],squeak:['scan',null],awake:['scan',null],panel:['warning',null],hatch:['rescue','open']
    };
    const target=new T.Vector3(),desired=new T.Vector3();
    function walk(dt){
        let x=player.padStick?player.padMoveX:player.walkDirectionX,z=player.padStick?player.padMoveZ:player.walkDirectionZ;
        const size=Math.hypot(x,z),s=Math.sin(look.yaw),c=Math.cos(look.yaw);running=false;
        if(size>.05){
            const fast=player.shiftHeld||player.touchRun||player.padRun,quiet=player.sneakHeld||player.touchSneak||player.padSneak,speed=(quiet?1.5:fast?4.6:2.9)*Math.min(1,size)*(run.grace>1.8?.3:1);
            running=fast&&!quiet;
            const mx=(x*c+z*s)/size,mz=(-x*s+z*c)/size;
            cat.x+=mx*speed*dt;cat.z+=mz*speed*dt;
            const turn=Math.atan2(mx,mz)-player.headingYaw;player.headingYaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-12*dt));
        }
        applyWalkBob(player.walkBob,player.catModel,size>.05,dt,0);
        player.container.rotation.set(0,player.headingYaw,0);
    }
    function deckFrame(dt){
        if(dt>0){
            walk(dt);
            const result=run.tick(dt,cat,running);
            cat.y=run.height;
            if(run.grace>1.6&&player.catModel)player.catModel.rotation.z=.25*Math.sin(run.time*40);
            for(const e of run.events.splice(0)){const [sound,line]=NEWS[e];gameSfx.harvesterCue(sound);if(line)say(t('ufo.deck.'+line,{n:DECK.hits-run.hits}),line==='core'?4:2.6);}
            deck.update(dt,run);
            const left=run.fuses.filter(f=>!f.out),goal=run.core?DECK.hatch:left.length?left.reduce((p,q)=>distance(q,cat)<distance(p,cat)?q:p):DECK.core,a=Math.atan2(goal.x-cat.x,goal.z-cat.z)-look.yaw+Math.PI;
            const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(a*4/Math.PI)%8+8)%8];
            header.hidden=false;header.textContent=t(run.core?run.hatch<1?'ufo.deck.wait':'ufo.deck.hatch':left.length?'ufo.deck.fuses':'ufo.deck.box',{n:DECK.count-left.length,total:DECK.count,s:Math.ceil((1-run.hatch)*HATCH_SECONDS)})+'   '+arrow+'\n'+Math.ceil(run.left)+' s   '+'♥'.repeat(Math.max(0,DECK.hits-run.hits));
            if(result){
                if(result!=='jumped'){
                    header.hidden=true;gameSfx.playUfoFlyaway();
                    retry(run.left<=0?'late':'thrown',yes=>{if(yes)return again();ashore();view=null;ufo.finish(false);lost('ufo.thrown');});
                    return;
                }
                const known=saga().reunited;book();
                ashore();show('escape',view.at,{...visit,known},()=>{ufo.finish(true);won();});view=null;return;
            }
        }
        const flat=Math.cos(look.pitch)*5.6;
        desired.set(cat.x+Math.sin(look.yaw)*flat,Math.min(3.3,.4+Math.sin(look.pitch)*5.6),cat.z+Math.cos(look.yaw)*flat);
        // The camera stays inside the hull.
        const r=Math.hypot(desired.x,desired.z);if(r>8.45){desired.x*=8.45/r;desired.z*=8.45/r;}
        if(dt>0)camera.position.lerp(desired,cleared?1-Math.exp(-9*dt):1);
        cleared=true;target.set(cat.x,.42,cat.z);camera.lookAt(target);deck.watch(camera.position,cat);
    }

    // --- the end of a visit --------------------------------------------------------------------------------------------
    // Decided when the ship arrives, so that film and story agree.
    let free=false,told=null;
    /** Saved before the film, so that nobody has to play it again because the page was closed too early. */
    const book=()=>{told=wallet.visitWon(visit,free);};
    function won(){
        const mine=visit;visit=null;
        const marks=visitMarks(mine);
        win(mine,marks,told);
        const go=()=>present({visit:mine,marks,told,left:STORY_END-saga().chapter,rewards:pickRewards({full:full(),healthy:healthy()})});
        go();
    }
    function lost(line){visit=null;say(t(line),4.5);}

    /** One of the films again, a few metres in front of the cat. */
    async function replay(name,options,done){
        if(visit||film.active||run)return false;
        if(name==='crash'){const known=saga().reunited;options={ending:known?'home':'open',known:false};await fetchPawl();}
        if(name==='boarding'){if(!await load('saucer'))return false;run=new DeckRun({});deck.reset(run);}
        const a=player.headingYaw,p={x:cat.x+Math.sin(a)*8,z:cat.z+Math.cos(a)*8};
        begin();film.play(name,p,{twist:null,...options},()=>{run=null;done();});return true;
    }

    return {
        room,film,replay,
        get filming(){return film.active;},
        /** The deck stays in the picture behind a card. */
        get set(){return run&&view&&!film.active?deck.scene:null;},
        get aboard(){return !!run&&!film.active&&!!view;},
        story:()=>reunionDue(saga(),freed())?'sure':saga().chapter<STORY_END,
        /** `forced` comes from the address bar of the Vite server. */
        next(forced){
            free=freed();visit=nextVisit(saga(),free);
            if(forced?.kind==='reunion'){Object.assign(saga(),{chapter:STORY_END,reunited:false});free=true;visit={kind:'reunion',twist:null,chapter:null};}
            // For the Vite server: `&pawl=1` or `&pawl=0` picks the ending.
            else if(forced?.pawl)free=forced.pawl==='1';
            if(MISSIONS.includes(forced?.kind)){
                const twist=TWISTS.includes(forced.twist)?forced.twist:null,index=MISSIONS.indexOf(forced.kind);
                if(!twist)saga().chapter=index;
                visit={kind:forced.kind,twist,chapter:twist?null:index};
            }
            if(visit.chapter===STORY_END-1||visit.kind==='reunion')void fetchPawl().catch(error=>console.error('Pawl is late',error));
            return visit;
        },
        /** The ship is here. */
        arrive(boss,then){
            const target=boss.bubbles?.[0]??boss.beacons?.[0]??boss.pos;
            boss.focus=target;
            show('arrival',boss.pos,{...visit,target,known:saga().reunited,teach:once(visit.kind)},()=>{boss.focus=null;then();});
        },
        board,
        /** She comes back once more, and this time somebody is waiting. */
        reunion(at){void fetchPawl().catch(()=>{}).then(()=>{if(visit?.kind==='reunion'){book();show('reunion',at,{},()=>{ufo.finish(true);won();});}});},
        /** A visit in the yard went well. `last` is where the ship was. */
        victory(last){
            const chapter=visit.chapter,known=saga().reunited;book();
            if(visit.kind==='showdown')show('crash',last,{ending:chapter!==STORY_END-1||!rider?null:free?'home':'open',known},won);
            else show(visit.kind,last,{chapter},won);
        },
        failed:()=>lost(visit?.kind==='heist'?'ufo.uninvited':'ufo.failed.'+(visit?.kind==='sabotage'?'sabotage':'rescue')),
        /** Draws one frame of a film or of the deck. Answers the scene to show, or null when the yard goes on as usual. */
        frame(dt){
            drawRing();
            if(film.active){if(dt>0)film.frame(dt);if(!film.active)return null;if(film.aboard&&run)deck.update(dt,run);if(film.aboard)deck.watch(DECK.start,DECK.start);return film.aboard?deck.scene:scene;}
            if(run&&view){deckFrame(dt);return run?deck.scene:null;}
            cleared=false;
            return null;
        },
        /** The deck stands in for the boss as far as the music is concerned. */
        get mood(){return run?{time:run.time}:null;},
        hop(){if(!run||film.active||!view)return false;if(run.hop())gameSfx.playJump();return true;},
        skip(){if(film.active)film.skip();},
        abort(){film.stop();if(player.underground&&run)ashore();run=view=visit=null;header.hidden=ring.hidden=true;},
        /** Lines for the board at the top of the yard. */
        notes(){
            if(ufo.omen!==null)return [{label:t(ufo.omen>0?'ufo.omen':'ufo.searching',{s:Math.ceil(Math.max(0,ufo.omen))})},{label:t('ufo.hide',{s:Math.ceil(ufo.hideLeft)})}];
            const boss=ufo.boss,key=keys().pounce;
            if(!boss)return [];
            const clock=boss.left===undefined?'':'   '+Math.ceil(boss.left)+' s';
            if(boss.kind==='rescue'){const next=boss.held.reduce((a,b)=>!a||distance(b,cat)<distance(a,cat)?b:a,null);return [{label:t('ufo.sign.rescue',{n:boss.freed,total:boss.need})+clock},...(next?[{label:t('ufo.bubble'),at:next}]:[])];}
            if(boss.kind==='sabotage'){const next=boss.beacons.filter(b=>!b.broken).reduce((a,b)=>!a||distance(b,cat)<distance(a,cat)?b:a,null);return [{label:t('ufo.sign.sabotage',{n:boss.broken,total:boss.beacons.length})+clock},...(next?[{label:t(boss.chewing?'ufo.chewing':'ufo.beacon'),at:next}]:[])];}
            if(boss.kind==='heist')return [{label:t('ufo.'+BLINK.heist)+clock,at:boss.pos}];
            if(boss.state==='stunned')return [{label:t('ufo.down'),at:boss.pos,key,prompt:distance(cat,boss.pos)<=POUNCE_REACH?t('ufo.pounce'):''}];
            if(boss.state==='ride')return [{label:t('ufo.ride'),key,prompt:t('ufo.strike')}];
            return [];
        }
    };
}
