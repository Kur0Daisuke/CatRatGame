import * as T from 'three';
import { chapters, progress } from './progress.js';
import { keys, chapterTask, chapterTaskCount, chapterTasks, guideLine, GUIDE_LINES } from './lessons.js';
import { crumple } from './paper.js';
import { makeGarden, place } from './garden.js';
import { POUNCE_ARM_DELAY, QTE_BY_KIND } from '../systems/pounce.js';
import { DOG_QTE } from '../systems/dogCatch.js';
import { initSkillQteRound, stepSkillQteMarker, skillQteTimedOut, isSkillQteMarkerInZone, applySkillQteVisuals } from '../systems/skillQteRound.js';
import { matchesBind } from '../core/keybinds.js';
import { gameSfx } from '../systems/gameSfx.js';
import { dbToMeterFill } from '../systems/catSound.js';
import { applyTerrainPose, clampPositionToArena, sampleTerrainHeight } from '../core/collision.js';
import { createHoldRepeat,navigateDialog,onInputDeviceChange,PAD_BINDS,usingGamepad } from '../core/gamepad.js';
import { applyI18n, mountLanguageSettings, onLanguageChange, t } from '../i18n/index.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const kinds=['dumb','scout','pouncer'];

// Keep the four directions in keyboard order, even after a rebind.
function createMovementGuide(ui,player) {
    const panel=document.createElement('div');
    panel.className='move-guide';
    panel.hidden=true;
    panel.innerHTML='<div class="move-layout"></div><div class="dodge-sides"></div>';
    const [layout,sides]=panel.children;
    const directions=['train.forward','train.left','train.back','train.right'];
    const entries=[];
    function add(parent,index,angle){
        const item=document.createElement('div');
        item.className='move-key';
        item.innerHTML=`<svg aria-hidden="true" viewBox="0 0 64 48" style="transform:rotate(${angle}deg)">
            <path d="M3 16H34V3L61 24L34 45V32H3Z" stroke-linejoin="round" stroke-width="4"/>
            </svg><kbd></kbd><span></span>`;
        parent.append(item);
        entries.push({item,index,key:item.querySelector('kbd'),name:item.querySelector('span')});
    }
    [-90,180,90,0].forEach((angle,index)=>add(layout,index,angle));
    add(sides,1,180);
    add(sides,3,0);
    const action=document.createElement('div');
    action.className='input-cue';
    action.innerHTML='<span></span><kbd></kbd><b>+</b><kbd></kbd><strong></strong>';
    const [verb,first,plus,second,title]=action.children;
    const label=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
    function paintNames(){
        for(const {index,name} of entries) label(name,t(directions[index]));
    }
    paintNames();
    ui.append(panel,action);
    return {
        hide(){panel.hidden=action.hidden=true;},
        refresh:paintNames,
        cue(k,id,description,ready=false){
            action.hidden=!id;
            if(!id)return;
            const combo=id==='run'||id==='sneak';
            const walk=id==='move';
            const x=player.walkDirectionX,z=player.walkDirectionZ;
            const direction=z<0?0:x<0?1:z>0?2:x>0?3:0;
            const move=k.directions?.[direction]??k.move;
            const held=id==='run' ? player.shiftHeld||player.touchRun||player.padRun :
                id==='sneak' ? player.sneakHeld||player.touchSneak||player.padSneak :
                walk ? player.isMoving : player.heldHas(id);
            const down=id==='climb' && player.isTreePerched && k.climb===t('touch.tree');
            label(verb,combo||walk?t('train.hold'):ready?t('train.press'):t('train.wait'));
            label(first,walk?move:down?t('touch.down'):k[id]);
            plus.hidden=second.hidden=!combo;
            if(combo)label(second,move);
            label(title,description);
            first.classList.toggle('held',!!held);
            second.classList.toggle('held',player.isMoving);
            action.classList.toggle('ready',ready);
        },
        update(k,walking,dodging,now){
            const showDirections=!!k.directions;
            panel.hidden=!dodging && !(walking && showDirections);
            if(panel.hidden)return;
            layout.hidden=dodging;
            sides.hidden=!dodging;
            sides.classList.toggle('dodge-now',now);
            const x=player.walkDirectionX,z=player.walkDirectionZ;
            const pressed=[z<0,x<0,z>0,x>0];
            for(const {item,index,key} of entries){
                if(item.parentElement.hidden)continue;
                const bind=showDirections?k.directions[index]:k.move;
                if(key.textContent!==bind){
                    key.textContent=bind;
                    key.classList.toggle('wide-bind',bind.length>2);
                }
                item.classList.toggle('pressed',pressed[index]);
            }
        }
    };
}

export function createTraining({terrain,scene,camera,player,renderer,environment,rats,dog,pounce,treeClimb,onExit}) {
    const ui=document.createElement('div');
    ui.className='training-ui';
    ui.hidden=true;
    ui.innerHTML=`<aside class="training-paper practice-card" hidden></aside>
        <button class="practice-button" data-i18n-aria="train.pauseAria" aria-label="Pause training" data-i18n="train.pause">Pause</button>
        <div class="lesson-target" hidden></div><div class="lesson-hint" hidden></div>
        <div class="zen-caption" hidden><p class="zen-caption__kicker" data-i18n="zen.captionKicker">A cat from the door</p>
            <p class="zen-caption__line"></p><button type="button" class="zen-caption__skip">Press Space to skip</button></div>
        <div class="pounce-qte-overlay" hidden><div class="pounce-qte">
            <div class="pounce-qte-label"></div>
            <div class="pounce-qte-track"><div class="pounce-qte-zone"></div><div class="pounce-qte-marker"></div></div>
            <div class="pounce-qte-timer"><div class="pounce-qte-timer-fill"></div></div>
            <kbd class="pounce-qte-key"></kbd></div></div>
        <div class="settings lesson-window" hidden>
        <section class="settings-panel wood-board" role="dialog" aria-modal="true" aria-labelledby="training-pause-title">
            <p class="wood-kicker" data-i18n="menu.takeBreather">Take a breather</p>
            <h2 id="training-pause-title" data-i18n="train.paused">Training paused</h2>
            <div class="settings-actions">
                <button class="resume-game wood-btn" data-resume><span data-i18n="train.resume">Resume</span> <span></span></button>
                <button class="settings-secondary wood-btn wood-btn--ghost" data-again data-i18n="train.restart">Restart chapter</button>
                <button class="settings-secondary wood-btn wood-btn--ghost" data-back data-i18n="train.chapterList">Chapter list</button>
            </div>
            <p class="settings-help" data-i18n="train.saved">Completed chapters are saved.</p>
        </section></div>`;
    document.body.append(ui);
    mountLanguageSettings(ui.querySelector('.settings-panel'), {
        after: ui.querySelector('#training-pause-title')
    });
    const movement=createMovementGuide(ui,player);
    const find=s=>ui.querySelector(s);
    const card=find('.practice-card'), target=find('.lesson-target'), hint=find('.lesson-hint'), pause=find('.lesson-window');
    const caption=find('.zen-caption'), overlay=find('.pounce-qte-overlay'), skipButton=find('.zen-caption__skip');
    const skillKey=find('.pounce-qte-key'),skillLabel=find('.pounce-qte-label');
    const bar={overlay,zoneEl:find('.pounce-qte-zone'),markerEl:find('.pounce-qte-marker'),timerFillEl:find('.pounce-qte-timer-fill')};
    const pos=player.container.position, screen=new T.Vector3(), desired=new T.Vector3();
    const horizontal=createHoldRepeat(),vertical=createHoldRepeat();
    const normalTrees=treeClimb.trees,normalLand=treeClimb.onLand;
    let scoutAlarm=false;
    let normalVfx, yard, active=false, chapter, step, replay, state, time, idle, yaw, pitch, turned, charge, misses, talk, line, warning;
    let actor, kind, aim, goal, message, hold, qte, retry, motion, approach, spotted, gameTime, paper, finishing;
    const block=()=>player.setControlsBlocked(state!=='walk'||!pause.hidden);
    function mode(name) {
        state=name;time=0;target.hidden=true;hint.hidden=true;
        movement.hide();
        overlay.hidden=name!=='qte';caption.hidden=name!=='talk';
        if(name==='talk' && document.pointerLockElement===renderer.domElement)document.exitPointerLock();
        if(name!=='walk') treeClimb.hidePrompt();
        block();
    }
    let hintKey, hintVars;
    function tell(key,seconds=2,vars) {
        hintKey=key;hintVars=vars;message=t(key,vars);hold=seconds;
    }
    function refreshHint() {
        if(hold<=0 || !hintKey) return;
        const k=keys();
        const vars=hintKey==='train.holdSneakFirst'?{sneak:k.sneak}:
            hintKey==='train.runHeld'?{run:k.run}:
            hintKey==='train.pawPrints'?{move:k.move}:
            hintKey==='train.missHeadStart'||hintKey==='train.missWatch'?{reason:t(hintVars.reasonKey)}:
            hintVars;
        message=t(hintKey,vars);
        hint.textContent=message;
    }
    function list() {
        card.classList.add('live-notes');
        const paperText=paper?.textContent||'';
        card.innerHTML='<div class="practice-kicker">'+t('train.kicker',{n:chapter+1})+'</div><h2>'+t('chapter.'+chapter+'.name')+'</h2>'+
            chapterTasks(chapter).map((task,i)=>'<div data-task="'+i+'">'+task+'</div>').join('')+
            '<p></p><div class="lesson-meter practice-sound" hidden><i></i></div>';
        paper=card.querySelector('p');
        paper.textContent=paperText;
        card.hidden=false;
        mark();
    }
    function mark() {
        card.querySelectorAll('[data-task]').forEach((b,i)=>{
            b.className=i<step?'complete':i===step?'current':'';
            b.textContent=(i<step?'✓  ':i===step?'›  ':'□  ')+chapterTask(chapter,i);
        });
    }
    function hideActors() {
        for(const obj of Object.values(yard.actors)) obj.visible=false;
        yard.bush.mesh.visible=true;
        yard.speech.hide();
        yard.mark(null,pos,false);
        actor=goal=null;
    }
    function resetPlayer(x=0,z=4) {
        treeClimb.cancelForReset();
        player.prepareDrop(x,z);
        player.isDeployed=true;
        // prepareDrop blocks input, even when resetting in the middle of a walk.
        block();
        player.headingYaw=Math.PI;
        place(player.container,x,z,Math.PI);
        yaw=0;pitch=0.39;turned=0;
        charge=0;aim=false;spotted=false;approach=0;motion=null;
    }
    function creature(id,x=0,z=0) {
        kind=id;
        actor=yard.actors[id]; actor.visible=true;
        place(actor,x,z,Math.PI);
        actor.scale.setScalar(1);
        goal=actor.position;
    }
    function say() {
        const text=guideLine(talk,line);
        find('.zen-caption__line').textContent=text;
        updateSkipPrompt();
        yard.speech.say(text,5,{meow:true});
        time=0;
    }
    function intro(id) {
        talk=id;line=0;
        hideActors();resetPlayer(-1.45,1);
        yard.bush.mesh.visible=false;
        const guide=yard.actors.guide;
        guide.visible=true;place(guide,-0.9,0,0.35);
        creature(id==='timing'?'dumb':id,1,0);
        place(actor,1,0,-0.8);
        card.hidden=true;
        mode('talk');
        say();
    }
    function updateSkipPrompt() {
        const controls=keys();
        const label=usingGamepad()?t('train.skipPad',{key:controls.skill}):controls.skill===t('touch.tap')?t('train.skipTap'):t('train.skipSpace');
        if(skipButton.textContent!==label)skipButton.textContent=label;
    }
    function skipDialogue() {
        if(state!=='talk'||!pause.hidden)return;
        yard.speech.hide();
        card.hidden=false;
        exercise();
    }
    function begin(i) {
        scoutAlarm=false;
        chapter=i;step=0;misses=0;hold=0;idle=0;
        finishing=false;
        treeClimb.trees=[];
        paper=null;
        list();
        if(i===4) intro('dumb');
        else if(i===6) intro('dog');
        else if(i===3) intro('timing');
        else exercise();
    }
    function exercise() {
        hideActors();resetPlayer();mode('walk');
        warning='';hold=0;idle=0;
        if(chapter===0) goal=new T.Vector3(0,0,0);
        if(chapter===1||chapter===2) creature('dumb',0,-1);
        if(chapter===3) {
            resetPlayer(0,0.55);creature('dumb');
            startCheck();
        }
        if(chapter===4||chapter===7) {
            const id=kinds[Math.min(2,step)];
            creature(id,0,0);
            if(id==='dumb') warning='fake';
            if(id==='scout') warning='scout';
            if(id==='pouncer' && step===2) startDash(false);
        }
        if(chapter===5){
            resetPlayer(-2,4);creature('pouncer',0,6);
            goal=yard.bush;
        }
        if(chapter===6){creature('dog',0,-2);startDash(true);}
        if(chapter===7){
            yard.actors.dog.visible=true;
            place(yard.actors.dog,-6,-3);
        }
        block();
    }
    async function pass() {
        if(finishing) return;
        finishing=true;
        mode('passed');
        player.endPounce();
        step=chapterTaskCount(chapter);mark();
        progress.pass(chapter);
        card.classList.remove('live-notes');
        paper.textContent=t('train.complete');
        gameSfx.tutorialSound('success');
        await new Promise(resolve=>setTimeout(resolve,650));
        await crumple(card,true);
        if(replay||chapter===chapters.length-1) leave(!replay);
        else begin(chapter+1);
    }
    function advance() {
        step++;mark();idle=0;misses=0;
        if(step>=chapterTaskCount(chapter)) void pass();
        else gameSfx.tutorialSound('success');
    }
    function leave(graduate=false) {
        if(!active) return;
        active=false;finishing=false;
        treeClimb.cancelForReset();treeClimb.hidePrompt();
        player.catVfx=normalVfx;
        player.setGamepadInput({stick:false,x:0,z:0,run:false,sneak:false});
        treeClimb.trees=normalTrees;treeClimb.onLand=normalLand;
        player.prepareDrop(); player.container.visible=false;scene.add(player.container);
        player.setControlsBlocked(true);
        ui.hidden=pause.hidden=true;
        yard?.speech.hide();
        if(document.pointerLockElement===renderer.domElement) document.exitPointerLock();
        onExit(graduate,chapter);
    }
    function prepare() {
        yard??=makeGarden(environment,rats,dog,player,terrain);
        return yard.ready;
    }
    async function start(i) {
        normalVfx=player.catVfx;
        player.catVfx=null;
        active=true;chapter=i;replay=i<progress.done;gameTime=0;ui.hidden=false;
        pause.hidden=card.hidden=true;
        mode('loading');
        hint.hidden=false;hint.textContent=t('train.growing');
        try {
            await prepare();
            yard.align();
            if(!active)return;
            yard.scene.add(player.container);
            treeClimb.onLand=null;
            begin(i);
        } catch(error) {
            console.error(error);yard=null;
            leave();
        }
    }
    function startCheck() {
        mode('qte');
        const dogCheck=kind==='dog';
        const cfg=dogCheck?DOG_QTE:QTE_BY_KIND[kind];
        const practice=chapter===3;
        const count=practice?1:dogCheck?3:cfg.rounds;
        const factor=practice?[.4,.7,1][step]:1;
        qte={round:1,count,base:cfg.speed*factor,width:practice?[.42,.3,.2][step]:cfg.zoneWidth};
        round();
    }
    function round() {
        const help=misses>=2&&!(chapter===3&&step===2);
        qte.speed=qte.base*(help?.66:1);
        initSkillQteRound(qte,{zoneWidth:qte.width+(help?.065:0)},{centerZone:qte.round===1});
        qte.wait=0.6;
        qte.hold=0;
        qte.hinted=false;
        qte.demo=misses>=4;
        showCheck();
    }
    function showCheck(){
        const key=keys().skill;
        const preview=qte.demo||qte.hold>0||(chapter===3&&step===0&&time<2.1);
        const enabled=!preview && qte.wait<=0;
        bar.enabled=enabled;
        applySkillQteVisuals(qte,bar);
        const hit=overlay.classList.contains('in-zone');
        if(hit && !qte.hinted){
            qte.hinted=true;
            gameSfx.tutorialSound('hint');
        }
        const count=chapter===3?'  ·  '+t('train.speed',{n:Math.round(qte.speed/QTE_BY_KIND[kind].speed*100)}):
            qte.count>1?'  ·  '+qte.round+' / '+qte.count:'';
        const text=(preview?t('train.watchGreen'):hit?(key===t('touch.tap')?t('train.tapNow'):t('train.pressNow')):t('train.waitGreen'))+count;
        if(skillLabel.textContent!==text)skillLabel.textContent=text;
        if(skillKey.textContent!==key)skillKey.textContent=key;
        skillKey.classList.toggle('spacebar',key==='SPACE');
        skillKey.hidden=key===t('touch.tap');
        paper.textContent=preview?t('train.striped'):key===t('touch.tap')?t('train.tapLight'):t('train.pressLight');
    }
    function checkTick(dt) {
        const frozen=chapter===3&&step===0&&time<2.1;
        if(frozen) qte.qteMarker=0.5;
        else if(qte.hold>0) {
            qte.hold-=dt;
        } else if(qte.wait>0) {
            qte.wait-=dt;
            qte.qteMarker=qte.qteDirection>0?0:1;
        } else {
            stepSkillQteMarker(qte,qte,dt);
            if(qte.demo && isSkillQteMarkerInZone(qte)) {
                qte.demo=false; qte.hold=1; qte.wait=.35;
                tell('train.rightThere',1.35);
            }
            if(skillQteTimedOut(qte)) return miss('train.tooLate');
        }
        showCheck();
    }
    function failedAttempt(){
        misses++;
        gameSfx.tutorialSound('fail');
    }
    function miss(reason) {
        failedAttempt();
        mode('miss');
        const escape=chapter===7||chapter===4||(chapter===3&&step===2);
        retry=escape?3:1.3;
        tell(escape?'train.missHeadStart':'train.missWatch',retry,{reasonKey:reason,reason:t(reason)});
        if(escape) motion={from:actor.position.clone(),x:actor.position.x+3,z:actor.position.z-3};
    }
    function skill() {
        if(!active||!pause.hidden) return;
        if(state==='talk') return skipDialogue();
        if(state!=='qte'||qte.wait>0||qte.demo) return;
        if(!isSkillQteMarkerInZone(qte)) {
            const early=qte.qteDirection>0?qte.qteMarker<qte.qteZoneStart:qte.qteMarker>qte.qteZoneStart;
            return miss(early?'train.tooEarly':'train.tooLate');
        }
        if(qte.round<qte.count){
            gameSfx.tutorialSound('success');
            qte.round++; round();return;
        }
        scoutAlarm=false;
        player.endPounce();
        advance();
        if(finishing)return;
        if(chapter===3) startCheck();
        else if(chapter===4) intro(kinds[step]);
        else exercise();
    }
    function pounceNow() {
        if(state!=='walk'||!pause.hidden||![2,4,7].includes(chapter))return;
        if(!aim||charge<POUNCE_ARM_DELAY) {
            tell(aim?'train.waitFill':'train.moveCloser');
            return;
        }
        player.beginLeap(pounce.landingSpot({ratContainer:actor}));
        mode('leap');
        hold=0;
        gameSfx.playJump();
    }
    function attackPath() {
        const from=actor.position.clone(), to=pos.clone();
        const heading=Math.atan2(to.x-from.x,to.z-from.z);
        applyTerrainPose(actor,heading);
        return {from,to,heading};
    }
    function startDash(isDog) {
        warning='windup';
        const final=chapter===7;
        const help=Math.min(misses,3);
        motion={...attackPath(),delay:(final?1.65:2.4)+help*.35,
            duration:(final ? .85 : 1.25)+help*.12, shake:final ? .85 : 1.15};
        time=0;
        if(isDog) gameSfx.dogCue('alarm',actor.position);
    }
    function dash(k) {
        const elapsed=time-motion.delay;
        if(elapsed<0) {
            indicator(actor.position,'!',true,elapsed>=-motion.shake);
            const action=k.directions ? t('train.dodgeKeys',{left:k.directions[1],right:k.directions[3]}) :
                t('train.dodgeStick');
            paper.textContent=elapsed < -motion.shake?t('train.getReady'):t('train.dodgeNow',{action});
            return;
        }
        target.hidden=true;
        const u=Math.min(1,elapsed/motion.duration);
        actor.position.lerpVectors(motion.from,motion.to,u);
        applyTerrainPose(actor,motion.heading);
        actor.position.y+=Math.sin(u*Math.PI)*(kind==='dog' ? .16 : .55);
        if(u<1) return;
        if(dist(pos,motion.to)<1.1) {
            failedAttempt();
            tell('train.shakeMove',2.6);
            resetPlayer();
            place(actor,0,kind==='dog'?-2:0);
            startDash(kind==='dog');
            return;
        }
        if(chapter===6) {
            advance();mode('grab');
            paper.textContent=t('train.practiceGrab');
            tell('train.goodDodgeGrab',1.8);
            motion=attackPath();
        } else {
            if(chapter===4) advance();
            warning='';motion=null;
            tell('train.goodDodgePounce',2);
        }
    }
    const meter=document.createElement('div'), ink=document.createElement('i');
    meter.className='lesson-meter';
    meter.append(ink);
    const targetText=document.createTextNode('');
    target.append(targetText,meter);
    function indicator(point,text,alarm=false,shake=false,fill=null) {
        screen.set(point.x,sampleTerrainHeight(point.x,point.z)+(kind==='dog'?1.32:.86),point.z).project(camera);
        const off=screen.z>1||Math.abs(screen.x)>.91||Math.abs(screen.y)>.88;
        target.className='lesson-target'+(alarm&&!off?' warning':'')+(shake?' shake':'');
        target.hidden=false;
        const sx=screen.z>1?-Math.sign(screen.x||1):screen.x;
        target.style.left=T.MathUtils.clamp((sx+1)*50,14,86)+'%';
        target.style.top=T.MathUtils.clamp((1-screen.y)*50,30,80)+'%';
        const label=off?(sx<0?t('train.turnLeft'):t('train.turnRight')):text;
        if(targetText.data!==label)targetText.data=label;
        meter.hidden=off||fill===null;
        if(!meter.hidden)ink.style.width=100*fill+'%';
    }
    function aimAtRat(dt,k) {
        const d=dist(pos,actor.position);
        if(warning==='windup') return dash(k);
        if(warning==='fake'&&d<3.8) {
            warning='sidestep';time=0;
            tell('train.fakeOut');
        }
        if(warning==='sidestep'){
            place(actor,2.35*T.MathUtils.smoothstep(time,0,.55),0,Math.PI/2);
            if(time>.55)warning='';
            return;
        }
        pounce.aimYaw=yaw;
        aim=pounce.isRatInAim({ratContainer:actor});
        charge=aim?Math.min(POUNCE_ARM_DELAY,charge+dt):0;
        if(chapter===2) {
            if(step===0&&d<=2.85) advance();
            if(step===1&&charge>=POUNCE_ARM_DELAY) advance();
        }
        if(warning==='scout'&&d<2.85&&!spotted){spotted=true;time=0;}
        const ready=charge>=POUNCE_ARM_DELAY;
        if(spotted){
            const limit=1.5+Math.min(misses,3)*.45;
            if(time>=limit) {
                scoutAlarm=true;
                failedAttempt();
                resetPlayer();mode('walk');
                tell('train.scoutDog',2.8);
                return;
            }
            indicator(actor.position,ready?t('train.catchNow'):t('train.whistle',{s:(limit-time).toFixed(1)}),false,true,charge/POUNCE_ARM_DELAY);
            target.classList.add('whistle');
        } else {
            indicator(actor.position,ready?t('train.ready'):aim?t('train.holdAim'):t('train.kind.'+kind),false,false,aim?charge/POUNCE_ARM_DELAY:null);
        }
        paper.textContent=ready?t('train.pounceEscape'):aim?t('train.stayStill'):
            d<.1?t('train.stepBack'):d<2.85?t('train.faceRat'):t('train.sneakToward',{sneak:k.sneak});
    }
    function walk(dt,k) {
        player.update(dt,[yard.bush],yaw,[],[yard.tree],yard.rocks,[]);
        if(!treeClimb.isActive()) clampPositionToArena(pos,12,0.8);
        if(chapter===5) treeClimb.update(dt);
        // Leave room to aim even when a beginner keeps walking into the rat.
        if(actor && [2,4,7].includes(chapter) && warning!=='windup' && warning!=='sidestep'){
            const d=dist(pos,actor.position);
            if(d>0 && d<.85){
                pos.x=actor.position.x+(pos.x-actor.position.x)*.85/d;
                pos.z=actor.position.z+(pos.z-actor.position.z)*.85/d;
                pos.y=sampleTerrainHeight(pos.x,pos.z);
            }
        }
        const sound=find('.practice-sound');
        sound.hidden=chapter!==1;
        if(chapter===0) {
            const forward=k.directions?t('train.walkForward',{key:k.directions[0]}):t('train.walkStick');
            paper.textContent=[t('train.lookAround',{look:k.look}),forward,t('train.nextRing')][step];
            if(step===0&&turned>.28)advance();
            if(step>0&&dist(pos,goal)<.95) {
                advance();
                if(!finishing) goal.set(3,0,-1);
            }
            // The paw trail and ring already mark the destination.
            if(step>0)indicator(goal,t('train.ring'));
        } else if(chapter===1) {
            const fill=dbToMeterFill(player.soundDecibel||0);
            sound.firstChild.style.width=(100*fill)+'%';
            sound.firstChild.style.background=fill>.48?'#b4482a':'#527448';
            paper.textContent=step===0?t('train.bothControls'):t('train.keepSneak',{sneak:k.sneak});
            const d=dist(pos,goal);
            if(!step&&player.isRunning&&d<3.9) {
                mode('bolt');
                tell('train.tooLoud',3);
            } else if(step&&player.isSneaking&&d<2.7) advance();
            else if(d<3&&!player.isSneaking&&player.isMoving){
                failedAttempt();resetPlayer();mode('walk');
                tell(step?'train.holdSneakFirst':'train.runHeld',2,step?{sneak:k.sneak}:{run:k.run});
            }
            indicator(goal,step?t('train.quietly'):t('train.runHere'));
        } else if(chapter===5) {
            if(!step) {
                const pursuer=actor.position;
                pursuer.lerp(pos,1-Math.exp(-dt*1.2));
                applyTerrainPose(actor,Math.atan2(pos.x-pursuer.x,pos.z-pursuer.z));
                if(player.bushCoverActive){
                    advance();goal=yard.tree;treeClimb.trees=[yard.tree];
                    tell('train.lostHim');
                }
            } else if(step===1){
                actor.rotation.y+=dt*2;
                if(player.isTreePerched) advance();
            } else if(!treeClimb.isActive()) return advance();
            paper.textContent=[t('train.hideBush'),t('train.climbTrunk'),t('train.climbDownFinish')][step];
            if(!treeClimb.isActive() && (!step||treeClimb.promptEl.hidden))indicator(goal,step?t('train.tree'):t('train.bush'));
            else target.hidden=true;
        } else if(chapter===6) dash(k);
        else {
            aimAtRat(dt,k);
            if(chapter===7){
                const patrol=yard.actors.dog;
                place(patrol,Math.sin(gameTime*.65)*6,-3+Math.cos(gameTime*.65)*.7,Math.cos(gameTime*.65)>0?1.57:-1.57);
                if(dist(pos,patrol.position)<1.3&&state==='walk') {
                    failedAttempt();exercise();tell('train.patrol',2);
                }
            }
        }
        if(idle>8&&state==='walk'&&goal&&dist(pos,goal)>2.8){
            const angle=Math.atan2(pos.x-goal.x,pos.z-goal.z);
            yaw+=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw))*Math.min(1,dt*2);
            if(idle>10) {tell('train.pawPrints',2,{move:k.move});idle=0;}
        }
        if(state==='walk'){
            const dodging=warning==='windup';
            movement.update(k,chapter===0,dodging,dodging && time>=motion.delay-motion.shake);
            if(dodging)movement.cue(k,null);
            else if(chapter===1)movement.cue(k,step?'sneak':'run',step?t('train.sneak'):t('train.run'));
            else if([2,4,7].includes(chapter)){
                if(aim)movement.cue(k,'pounce',t('train.pounce'),charge>=POUNCE_ARM_DELAY);
                else if(dist(pos,actor.position)<2.85)movement.cue(k,null);
                else movement.cue(k,'sneak',t('train.sneakCloser'));
            } else if(chapter===5){
                const perched=treeClimb.state==='perched';
                if(perched||!treeClimb.promptEl.hidden)movement.cue(k,'climb',perched?t('train.climbDown'):t('train.climbUp'),true);
                else if(treeClimb.isActive())movement.cue(k,null);
                else movement.cue(k,'move',step?t('train.approachTree'):t('train.hideInBush'));
            } else movement.cue(k,null);
        }
        yard.mark(state==='walk'&&warning!=='windup'?goal:null,pos,chapter===0||chapter===5||idle>5);
    }

    function view(dt) {
        yard.shade();
        yard.showCone(chapter===1 && step===1 && misses>=2 && state==='walk');
        if(state==='talk'){
            const guide=yard.actors.guide;
            const focus=line===1?actor.position:guide.position;
            const wide=line===0;
            // On phones keep the dialogue in the caption when the world bubble would be clipped.
            if(yard.speech.sprite)yard.speech.sprite.visible=camera.aspect>1 && focus===guide.position;
            desired.set(wide?0:focus.x,focus.y+(wide?1.72:1.16),Math.max(wide?4.7:3.5,(wide?3.25:1.85)/camera.aspect));
            camera.position.lerp(desired,time<.06?1:1-Math.exp(-4*dt));
            camera.lookAt(wide?0:focus.x,focus.y+.53,0);
            guide.rotation.y=.45+Math.sin(gameTime*2)*.12;
            guide.position.y=sampleTerrainHeight(guide.position.x,guide.position.z)+.025*Math.sin(gameTime*5);
            return;
        }
        const focus=pos.clone();
        focus.y+=.43;
        const close=state==='qte'||state==='grab'||state==='leap';
        const length=close?3.6:6.6;
        const angle=close?0.36:pitch;
        desired.set(pos.x+Math.sin(yaw)*Math.cos(angle)*length,pos.y+Math.sin(angle)*length,
            pos.z+Math.cos(yaw)*Math.cos(angle)*length);
        desired.y=Math.max(desired.y,sampleTerrainHeight(desired.x,desired.z)+.5);
        camera.position.lerp(desired,time<.06&&state==='walk'?1:1-Math.exp(-10*dt));
        camera.lookAt(focus);
        camera.updateMatrixWorld();
    }

    function update(dt,pad) {
        if(!active||state==='loading')return;
        if(!pause.hidden) {
            if(pad?.connected) {
                if(pad.just.b||pad.just.start) togglePause();
                else navigateDialog(pause,pad,dt,vertical,horizontal);
            }
            return;
        }
        if(pad?.connected){
            if(pad.just.start) return togglePause();
            const sneak=pad.held.lt||pad.held.lb;
            player.setGamepadInput({stick:Math.hypot(pad.moveX,pad.moveY)>0,x:pad.moveX,z:pad.moveY,sneak,run:!sneak&&(pad.held.rt||pad.held.rb)});
            look(pad.lookX*1.9*dt,pad.lookY*.95*dt);
            if(pad.just.x)pounceNow();
            if(pad.just.a)skill();
            if(pad.just.y&&chapter===5)treeClimb.requestUse();
        }
        time+=dt;gameTime+=dt;hold-=dt;idle+=dt;
        view(dt);
        if(state==='talk') {
            updateSkipPrompt();
            if(time>5){
                if(++line<GUIDE_LINES)say();
                else skipDialogue();
            }
        } else if(state==='walk')walk(dt,keys());
        else if(state==='leap') {
            player.update(dt,[],yaw,[],[],[],[]);
            if(!player.leapActive) {
                if(chapter===2) pass();
                else {gameSfx.playLand();startCheck();}
            }
        } else if(state==='qte')checkTick(dt);
        else if(state==='bolt') {
            place(actor,Math.min(4,time*4),-1-time,2);
            if(time>1.4){advance();resetPlayer();place(actor,0,-1,Math.PI);mode('walk');}
        } else if(state==='grab'){
            actor.position.lerpVectors(motion.from,motion.to,T.MathUtils.smoothstep(time,.4,1.35)*.88);
            applyTerrainPose(actor,motion.heading);
            if(time>1.85)startCheck();
        } else if(state==='miss') {
            if(retry===3) {
                const u=T.MathUtils.smoothstep(time,0,.6);
                place(actor,T.MathUtils.lerp(motion.from.x,motion.x,u),T.MathUtils.lerp(motion.from.z,motion.z,u),2);
                paper.textContent=t('train.escaped',{s:Math.max(0,3-time).toFixed(1)});
            }
            if(time>=retry) {
                if(chapter===7||chapter===4) exercise();
                else { if(chapter===3) place(actor,0,0,Math.PI);startCheck(); }
            }
        }
        const sounding=scoutAlarm && kind==='scout' && state!=='qte';
        gameSfx.syncPracticeWhistle(player,yaw,sounding?actor.position:null);
        hint.hidden=hold<=0;
        if(hold>0)hint.textContent=message;
    }

    function look(dx,dy){
        if(!active||state!=='walk'||!pause.hidden)return;
        yaw-=dx;pitch=T.MathUtils.clamp(pitch+dy,.22,1.05);
        turned+=Math.abs(dx)+Math.abs(dy);
    }
    function togglePause() {
        if(!active||finishing||state==='loading')return;
        pause.hidden=!pause.hidden;
        if(!pause.hidden)gameSfx.syncPracticeWhistle(player,yaw,null);
        block();
        if(!pause.hidden) {
            if(document.pointerLockElement)document.exitPointerLock();
            refreshPauseLabels();
            find('[data-resume]').focus();
        }
    }
    function input(e) {
        if(!active)return;
        if(e.code==='Escape') {if(!e.repeat)togglePause();}
        else if(!pause.hidden)return;
        else if(state==='talk' && (e.code==='Space'||e.code==='Enter')) {if(!e.repeat)skipDialogue();}
        else if(matchesBind('skill',e)) {if(!e.repeat)skill();}
        else if(matchesBind('pounce',e)) {if(!e.repeat)pounceNow();}
        else if(matchesBind('climb',e)){if(!e.repeat&&chapter===5)treeClimb.requestUse();}
        else return;
        e.preventDefault();e.stopImmediatePropagation();
    }
    window.addEventListener('keydown',input,true);
    renderer.domElement.addEventListener('click',()=>{
        if(active && state==='walk' && pause.hidden && !document.body.classList.contains('touch-ui')){
            renderer.domElement.requestPointerLock?.()?.catch(()=>{});
        }
    });
    document.addEventListener('pointerlockchange',()=>{
        if(active && !document.pointerLockElement && pause.hidden && state==='walk')togglePause();
    });
    function refreshPauseLabels(){
        applyI18n(ui);
        movement.refresh();
        const touch=document.body.classList.contains('touch-ui');
        const key=usingGamepad()?PAD_BINDS.pause:touch?'':'Esc';
        find('.practice-button').textContent=key?key+'  Ⅱ':t('train.pause');
        find('[data-resume] span:last-child').textContent=usingGamepad()?PAD_BINDS.back:touch?'':'ESC ↗';
        if(state==='talk') updateSkipPrompt();
    }
    function refreshLanguage(){
        refreshPauseLabels();
        if(!active) return;
        if(state==='loading') hint.textContent=t('train.growing');
        if(chapter!=null) {
            const hidden=card.hidden;
            list();
            card.hidden=hidden;
        }
        if(state==='talk' && talk!=null) {
            const text=guideLine(talk,line);
            find('.zen-caption__line').textContent=text;
            yard?.speech.say(text,5,{meow:true});
        }
        refreshPaper();
        refreshHint();
    }
    function refreshPaper(){
        if(!paper || card.hidden) return;
        const k=keys();
        if((state==='qte'||state==='miss') && qte) {
            if(state==='miss' && retry===3) paper.textContent=t('train.escaped',{s:Math.max(0,3-time).toFixed(1)});
            else showCheck();
            return;
        }
        if(state==='grab') { paper.textContent=t('train.practiceGrab'); return; }
        if(state==='passed') { paper.textContent=t('train.complete'); return; }
        if(state!=='walk') return;
        if(chapter===0){
            const forward=k.directions?t('train.walkForward',{key:k.directions[0]}):t('train.walkStick');
            paper.textContent=[t('train.lookAround',{look:k.look}),forward,t('train.nextRing')][step];
        } else if(chapter===1){
            paper.textContent=step===0?t('train.bothControls'):t('train.keepSneak',{sneak:k.sneak});
        } else if(chapter===5){
            paper.textContent=[t('train.hideBush'),t('train.climbTrunk'),t('train.climbDownFinish')][step];
        } else if((chapter===6 || warning==='windup') && motion){
            const elapsed=time-motion.delay;
            const action=k.directions ? t('train.dodgeKeys',{left:k.directions[1],right:k.directions[3]}) : t('train.dodgeStick');
            paper.textContent=elapsed < -motion.shake?t('train.getReady'):t('train.dodgeNow',{action});
        } else if(actor){
            const d=dist(pos,actor.position);
            const ready=charge>=POUNCE_ARM_DELAY;
            paper.textContent=ready?t('train.pounceEscape'):aim?t('train.stayStill'):
                d<.1?t('train.stepBack'):d<2.85?t('train.faceRat'):t('train.sneakToward',{sneak:k.sneak});
        }
    }
    onInputDeviceChange(refreshPauseLabels);
    onLanguageChange(refreshLanguage);
    refreshPauseLabels();
    find('.practice-button').onclick=togglePause;
    find('[data-back]').onclick=()=>leave();
    find('[data-resume]').onclick=togglePause;
    find('[data-again]').onclick=()=>{pause.hidden=true;begin(chapter);};
    skipButton.onclick=skipDialogue;
    function controls(){
        const walk=state==='walk'&&pause.hidden;
        return {showStick:walk,showActions:walk,showLook:walk,showPause:false,showSkill:state==='qte'&&pause.hidden,
            pounceReady:aim&&charge>=POUNCE_ARM_DELAY,climbReady:!treeClimb.promptEl.hidden,perched:player.isTreePerched};
    }
    return {prepare,start,update,look,controls,pounce:pounceNow,skill, get scene(){return yard?.scene;},
        get paused(){return !pause.hidden;},
        get active(){return active;}, get chapter(){return chapter;}};
}
