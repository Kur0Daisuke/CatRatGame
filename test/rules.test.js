import { INSTINCTS, SOFT_PAWS } from '../src/game/instincts.js';
import { GOODS as TRADE_GOODS, STAKE_CATCHES, STAY_SECONDS, createNightVisits, createStake, openTin, pickStock } from '../src/game/nightTrader.js';
import { createPatrol } from '../src/game/zenPatrol.js';
import { FRESH, isWinded, recoverStamina } from '../src/game/stamina.js';
import { ratLure, setRatLure } from '../src/game/ratLure.js';
import { PuddleWaveSystem } from '../src/systems/puddleWaves.js';
import { Vector4 } from 'three';
import { detectIcons, controllerLabels, readDpad, createPadSelector } from '../src/core/controllerInput.js';
import { matchesControl } from '../src/core/padSetup.js';
import { createMenuHighlights } from '../src/ui/menuHighlights.js';
import { trainingProgress, chapters } from '../src/tutorial/progress.js';
import { createRatRitual, ritualTactics } from '../src/game/ratRitual.js';
import { updateRatConversations, resetConversations } from '../src/game/ratConversation.js';
import { createGardenRemarks, resolveGardenContact, setPropBounds } from '../src/game/gardenContact.js';
import { aggression, canGrab, hear, pursue, resetPursuit, ScentTrail, territorialBark } from '../src/game/dogPursuit.js';
import assert from 'node:assert/strict';
import { createDogNaps } from '../src/game/dogNaps.js';
import { createHaunt, HAUNT_STEPS, NIGHT_CHANCE } from '../src/game/scarecrowHaunt.js';
import { moonPath, sunHeight } from '../src/systems/dayNight.js';
import { DOG_ENTRANCE, entranceLine } from '../src/game/dogLines.js';
import { adaptiveResolution } from '../src/core/adaptiveResolution.js';
import { instanceModel } from '../src/world/instances.js';
import { createYardLamps } from '../src/world/yardLamps.js';
import { mergeParts } from '../src/core/mergeParts.js';
import { burrowChance, burrowSchedule, pickBurrow, canTurnGold, inBeam, wakesDog } from '../src/game/backyardRules.js';
import {DIZZY,HZ,Ratshot,sees,shotFeats,shotMarks,STAMINA,STARTERS,UPGRADES,PERK_RARITY,WEAPONS} from '../src/game/ratshotRules.js';
import {ENCOUNTERS,bossRecord,recordBoss,hitNode} from '../src/game/ratshotBosses.js';
import {promote} from '../src/game/ratshotElites.js';
import { Harvester, scatterProps, clearGardenSpot, visitSchedule, distance, SEARCH_GIVE_UP } from '../src/systems/harvester.js';
import { Fight, fightAwards, fightFeats, HAZARDS, MAX_HEARTS, PURSE } from '../src/game/fightRules.js';
import { DUEL_SETS, FILM_SETS, HURT_TAUNTS, TAUNTS, fightChatter, shuffled } from '../src/game/fightChatter.js';
import { BREATH_SECONDS, COLS, HEARTBEAT_RANGE, Hunt, LIFT_SECONDS, PAWL_PRIZES, ROWS, TILE, huntFeats, huntTiers } from '../src/game/xenoRules.js';
import { CIRCUITS, CIRCUIT_IDS, DRIFT_TIERS, GATES, LAPS, MAX_CANS, Racer, SEWER, VEHICLES, autopilot, buildTrack, hasGolden, noteCup, noteRaceWin, pickRace, raceCareer, raceClock, raceRecord, raceTrophy, recordRace, wrapAngle } from '../src/game/racingRules.js';
import { CUP_POINTS, CUP_RACES, Cup, GrandPrix, ITEMS, RIVAL_IDS, pickEvent, pickItem, raceFeats, raceMarks } from '../src/game/racingGrandPrix.js';
import { MISSIONS, STORY_END, TWISTS, nextVisit, noteVisitWon, pickRewards, readSaga, reunionDue, visitMarks } from '../src/game/ufoStory.js';
import { Invitation, Rescue, Sabotage } from '../src/systems/ufoMissions.js';
import { DECK, DeckRun, TUBES, beamReach, covered, panelAt, spot } from '../src/systems/ufoDeckRules.js';
import { RIDE, STUN_SECONDS } from '../src/systems/harvester.js';
import dialogEn from '../src/i18n/dialog-en.js';
import dialogJa from '../src/i18n/dialog-ja.js';
import dialogMy from '../src/i18n/dialog-my.js';
import { CALLS, DERBY, DerbyGuest, GOLDEN, GoldenGuest, SUMMONS, TANK, TankGuest, XENO, XenoGuest, createPace, danceStep, dealFaces, feastPlace, planCall, seatChoices, settleFaces } from '../src/game/ritualRules.js';
import { describe, it } from 'node:test';

it('shows actual mapped inputs for tutorial and HUD prompts', () => {
    const profile = {a:{button:2}, rt:{button:4}, left:{axis:9,value:5/7,rest:3.28571},
        up:{axis:1,value:-1,rest:0}, lt:{axis:4,value:.85,rest:-1}};
    const usb = controllerLabels('numbered',profile);
    assert.equal(usb.skill,'③');
    assert.equal(usb.run,'⑤');
    assert.equal(usb.moveLeft,'D ←');
    assert.equal(usb.moveForward,'LS ↑');
    assert.equal(usb.sneak,'Axis 5+');
    assert.equal(controllerLabels('xbox',profile).skill,'Ⓧ');
    assert.equal(controllerLabels('xbox',null).skill,'Ⓐ');
    assert.equal(controllerLabels('playstation',profile).skill,'□');
    assert.equal(controllerLabels('playstation',profile).run,'L1');
    assert.equal(controllerLabels('playstation',null).skill,'✕');
});

it('recognizes common controller IDs and falls back by mapping', () => {
    assert.equal(detectIcons('Wireless Controller (Vendor: 054c Product: 09cc)',true),'playstation');
    assert.equal(detectIcons('DualSense Edge',false),'playstation');
    assert.equal(detectIcons('Xbox Wireless Controller',false),'xbox');
    assert.equal(detectIcons('Generic USB',false),'numbered');
    assert.equal(detectIcons('Standard pad',true),'xbox');
});
import * as THREE from 'three';
import {
    clampPositionToArena,
    computeBushBlend,
    isInBushCover,
    pullInsideHome,
    resolveSphereOverlapXZ,
    setTerrainSampler
} from '../src/core/collision.js';
import { RAT_HOME_RADIUS, YARD_CENTER_X, YARD_CENTER_Z } from '../src/core/worldBounds.js';
import { assignPouncerDuties, beginPouncerEngage, finishPouncerEngage, updatePouncerEngage, updatePouncerSearch } from '../src/game/ratPouncer.js';
import { startWhistle, updateWhistle } from '../src/game/ratScout.js';
import { RAT_KIND } from '../src/game/ratConfig.js';
import { releaseAfterMiss, breakawaySpeed } from '../src/game/ratRoast.js';
import { steerEscape } from '../src/game/ratMovement.js';
import { DUMB_BOLT_CHANCE, jukedFleeDir, rollFleeStyle, tryFakeStupidity } from '../src/game/ratFlee.js';
import { PLAY_RADIUS } from '../src/core/worldBounds.js';
import {
    canRatHearCat,
    computeCatSourceDecibels,
    computePerceivedDecibels,
    hearingRangeFromSourceDb
} from '../src/systems/catSound.js';
import { effectiveVisionHalfAngle, isPointInVisionConeFromYaw } from '../src/game/ratVision.js';
import {
    applySkillQteVisuals,
    initSkillQteRound,
    isSkillQteMarkerInZone,
    skillQteTimedOut,
    stepSkillQteMarker
} from '../src/systems/skillQteRound.js';
import {
    QTE_DEFAULT_LEVEL,
    QTE_LEVELS,
    QTE_SKILL_KEY,
    QTE_TOP_LEVEL,
    createQteSkill,
    initialQteSkill,
    loadQteSkill,
    qteRankInfo,
    recordQteResult,
    scaleQteConfig
} from '../src/systems/qteDifficulty.js';
import {
    compareScores,
    compareZenScores,
    rankInTopList,
    validateScoreBody,
    validateZenScoreBody
} from '../netlify/functions/_shared/leaderboard.ts';
import { RAT_TOTAL, rollRatRoster } from '../src/game/ratRoster.js';
import { DOG_ARRIVAL_CATCHES, DOG_ARRIVAL_RANGE_MIN, farPatrolStart } from '../src/game/dogArrival.js';
import { dogHasArrived, dogIsPresent } from '../src/game/huntDog.js';
import { fleeUfo, resumeFromShelter } from '../src/game/harvesterPanic.js';
import { catNightLightIntensity } from '../src/systems/dayNight.js';

import { dumbTrickChance, rollDumbTrick } from '../src/game/dumbTrickChance.js';
import './royalMarket.test.js';
import './chapterFive.test.js';
import './story.test.js';
import './defense.test.js';
import './collector.test.js';
import './finale.test.js';
import './kingdomFair.test.js';
import {readMarket} from '../src/game/royalMarket.js';
import {population, moveCitizens, closestCitizen, meet, personalLine} from '../src/game/kingdomPeople.js';

describe('Crown Plaza residents',()=>{
    it('gives every citizen a costume and something to do',async()=>{
        const {jobOf,moveOf}=await import('../src/game/kingdomActors.js');
        for(const r of population()){
            const job=jobOf(r.role);assert.ok(job.cast&&job.busy,r.role);
            for(const [,,,task] of r.route)assert.equal(typeof moveOf({...r,task:task??'walk',walking:false}),'string');
            assert.equal(moveOf({...r,walking:true}),r.speed>1.5?'trot':'walk');
            assert.equal(moveOf({...r,salute:1}),'salute');
        }
        assert.notDeepEqual(jobOf('child',0),jobOf('child',1));
    });
    it('lets every mobile resident finish a circuit around the fountain and market',()=>{
        const people=population();
        assert.equal(people.length,24);
        const walls=[{x:0,z:1,w:4.7,d:4.7},{x:-3.72,z:15.37,w:1.27,d:.22}];
        for(const s of [-1,1]){
            walls.push({x:s*4.53,z:9.15,w:.62,d:1.68},{x:s*5,z:-11,w:.88,d:1.6});
            for(let j=0;j<9;j++)walls.push({x:s*4.65,z:21-j*5.4,w:.28,d:.28});
            for(let i=0;i<5;i++)walls.push({x:s*8.8,z:18-i*8.5,w:6.2,d:5.4});
        }
        const visits=people.map(()=>new Set());
        for(let j=0;j<2400;j++){
            moveCitizens(people,walls,{x:0,z:17},.05);
            people.forEach((r,i)=>{
                visits[i].add(r.index);
                assert.ok(Math.max(Math.abs(r.x),Math.abs(r.z-1))>=2.35);
            });
        }
        people.forEach((r,i)=>assert.equal(visits[i].size,r.route.length,r.role));
    });
    it('allows a chat over low counters but never through a wall',()=>{
        const r={x:1,z:0},cat={x:0,z:0},wall={x:.5,z:0,w:.2,d:1};
        assert.equal(closestCitizen([r],cat,[wall]),null);
        assert.equal(closestCitizen([r],cat,[{...wall,low:true}]),r);
        assert.equal(closestCitizen([r],{x:4,z:0},[]),null);
    });
    it('holds both speakers, freezes on pause and releases them to resume their route',()=>{
        const kids=population().filter(r=>r.role==='child'),[a,b]=kids;
        meet(a,b,2);
        const cat={x:0,z:17};
        moveCitizens(kids,[],cat,0);
        assert.equal(b.hold,2);
        moveCitizens(kids,[],cat,1);
        assert.equal(a.look,b);
        assert.equal(b.look,a);
        assert.equal(a.walking,false);
        moveCitizens(kids,[],cat,1);
        moveCitizens(kids,[],cat,.05);
        assert.ok(a.walking&&b.walking);
        assert.equal(a.look,null);
    });
    it('salutes once per approach and only recognizes earned milestones',()=>{
        const guard=population().find(r=>r.role==='sentinel');
        const approach=dz=>moveCitizens([guard],[],{x:guard.x,z:guard.z+dz},.1);
        approach(2);
        assert.ok(guard.salute>0);
        for(let i=0;i<20;i++)approach(2);
        assert.equal(guard.salute,0);
        approach(5);approach(2);
        assert.ok(guard.salute>0);
        const seen=new Set();
        assert.equal(personalLine({rank:1},seen),undefined);
        for(const id of ['thief','boxing','casino','famous']){
            assert.equal(personalLine({rank:7,hat:'thief',champion:true,jackpot:true},seen),id);
            seen.add(id);
        }
    });
});

import {CAPTAIN,COLUMNS,KING_STAGES,RoyalDuel,STAGES,charges,keepInHall,palaceFloor,palaceRecord,strikes} from '../src/game/throneRules.js';

describe('The throne room',()=>{
    const dice=seed=>()=>(seed=seed*16807%2147483647)/2147483647,gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    /** Plays a whole fight. `act` is the player, called before every step. */
    const play=(seed,act,seconds=240,who='captain')=>{
        const cat={x:0,z:1.2},duel=new RoyalDuel(cat,dice(seed),who),seen=[];
        for(let i=0;i<seconds*60&&!duel.over;i++){act?.(duel,cat);duel.update(1/60,cat);seen.push(...duel.drain());for(const q of [cat,duel.main]){const r={x:q.x,z:q.z,def:q.def};assert.ok(!duel.contain(r)||gap(r,q)<.05,'nobody leaves the hall');}}
        return {duel,cat,seen,count:type=>seen.filter(e=>e.type===type).length};
    };
    const walk=(cat,to,speed)=>{const d=gap(cat,to);if(d>.05){cat.x+=(to.x-cat.x)/d*Math.min(d,speed/60);cat.z+=(to.z-cat.z)/d*Math.min(d,speed/60);}keepInHall(cat);};
    /** Dodges in the last moment, and only attacks somebody who is open. */
    const master=(d,cat)=>{const foe=d.main,first=d.foes.reduce((a,b)=>d.impact(b,cat)<d.impact(a,cat)?b:a);if(d.impact(first,cat)<.1)d.dodge(cat,Math.cos(first.yaw),-Math.sin(first.yaw));if(foe.state==='open'){if(!d.pounce(cat)&&!d.act)walk(cat,foe,4);d.swipe(cat);}};
    it('gives the cat time before the bell and throws out one that never moves',()=>{
        const {duel,seen,count}=play(7);
        assert.equal(duel.phase,'lost');assert.equal(count('hurt'),5);assert.ok(seen.findIndex(e=>e.type==='bell')<seen.findIndex(e=>e.type==='alert'));
        const early=new RoyalDuel({x:0,z:1.2},dice(7));for(let i=0;i<150;i++)early.update(1/60,early.cat);assert.equal(early.phase,'enter');assert.equal(early.dodge(early.cat),false);
    });
    it('can be won without a scratch by a cat that dodges late, and gets harder twice on the way',()=>{
        for(const who of ['captain','king'])for(const seed of [3,11,29,71]){
            const {duel,count,seen}=play(seed,master,240,who);
            assert.equal(duel.phase,'cleared','seed '+seed);assert.ok(duel.hearts>=4);assert.ok(count('perfect')>4);
            assert.deepEqual(seen.filter(e=>e.type==='stage').map(e=>e.n),[1,2]);assert.ok(duel.elapsed>25,'not over in a moment');
        }
    });
    it('asks for stamina: early dodges cost a third of it, and an empty cat stays where it is',()=>{
        const cat={x:0,z:9},duel=new RoyalDuel(cat,dice(5));for(let i=0;i<170;i++)duel.update(1/60,cat);
        for(let n=0;n<3;n++){assert.ok(duel.dodge(cat,1,0));for(let i=0;i<40;i++)duel.update(1/60,cat);}
        assert.ok(duel.stamina<1);assert.equal(duel.dodge(cat,1,0),false);assert.ok(duel.drain().some(e=>e.type==='tired'));
        const panic=play(13,(d,q)=>{if(d.main.state==='windup')d.dodge(q,1,0);});assert.equal(panic.duel.phase,'lost','rolling around does not help');
        for(const at of [{x:6.9,z:3.7},{x:-6.6,z:-.7},{x:7.4,z:12.3},{x:3,z:-11.9},{x:4.4,z:-9},{x:-4.6,z:6}]){const duel=new RoyalDuel({...at},dice(9));for(let i=0;i<9000&&!duel.over;i++)duel.update(1/60,duel.cat);assert.equal(duel.phase,'lost','no hiding at '+at.x+' '+at.z);}
    });
    it('stops a charge at columns and at the throne and leaves the Captain open for it',()=>{
        assert.equal(strikes({x:0,z:3},Math.PI).what,'throne');assert.equal(strikes({x:0,z:3},0).what,'wall');assert.equal(strikes({x:0,z:COLUMNS[0].z},-Math.PI/2).what,'column');
        for(const [at,from,what] of [[{x:0,z:-7.6},{x:0,z:-3},'throne'],[{x:3.4,z:3.75},{x:-1,z:3.75},'column']]){
            const cat={...at},duel=new RoyalDuel(cat,dice(2)),foe=duel.main;for(let i=0;i<160;i++)duel.update(1/60,cat);
            Object.assign(cat,at);Object.assign(foe,from,{state:'shake',move:'charge',t:.2,span:.2,bluff:false});duel.track(foe,cat);assert.ok(duel.baited);
            const seen=[];for(let i=0;i<120&&foe.state!=='open';i++){if(foe.state==='strike'&&gap(foe,cat)<1.5)duel.dodge(cat,Math.cos(foe.yaw),-Math.sin(foe.yaw));duel.update(1/60,cat);seen.push(...duel.drain());}
            assert.equal(seen.find(e=>e.type==='crash')?.what,what);assert.equal(foe.state,'open');assert.ok(foe.t>CAPTAIN.open+.9);assert.equal(duel.hearts,5);
        }
        assert.equal(palaceFloor({x:0,z:0}),0);assert.ok(palaceFloor({x:0,z:-9})>.3);
        const p={x:0,z:-10.7};assert.ok(keepInHall(p));assert.ok(Math.abs(p.z+10.7)>1.2||Math.abs(p.x)>1.7);
    });
    it('sends squires one after the other, far enough apart to dodge each, and leaves the caller open if none of them hits',()=>{
        for(const who of ['captain','king'])for(const seed of [4,8,15]){
            const cat={x:0,z:1.2},duel=new RoyalDuel(cat,dice(seed),who),foe=duel.main;for(let i=0;i<170;i++)duel.update(1/60,cat);
            Object.assign(cat,{x:0,z:1.2});duel.hearts=5;duel.safe=0;duel.act=null;duel.stage=2;duel.next='call';foe.guard=0;duel.begin(foe);assert.equal(foe.state,'call');duel.drain();
            const seen=[],lands=[];for(let i=0;i<1200&&foe.state==='call';i++){for(const q of duel.squires)if(q.state==='strike'&&!q.noted){q.noted=1;lands.push(i/60+duel.impact(q,cat));}
                const first=duel.foes.reduce((a,b)=>duel.impact(b,cat)<duel.impact(a,cat)?b:a);if(duel.impact(first,cat)<.1)duel.dodge(cat,Math.cos(first.yaw),-Math.sin(first.yaw));duel.update(1/60,cat);const now=duel.drain();for(const e of now)if(e.type==='squire')assert.ok(gap(e,cat)>2.4,'they come from a distance');seen.push(...now);}
            const n=(who==='king'?KING_STAGES:STAGES)[2].squires;assert.equal(seen.filter(e=>e.type==='squire').length,n);assert.ok(!seen.some(e=>e.type==='hurt'));assert.ok(seen.some(e=>e.type==='clean'));assert.equal(foe.state,'open');
            assert.equal(lands.length,n);for(let i=1;i<n;i++)assert.ok(lands[i]-lands[i-1]>.4,'time for the next one');
            for(let i=0;i<120;i++)duel.update(1/60,cat);assert.equal(duel.squires.length,0,'nobody stays behind');
        }
        const cat={x:0,z:1.2},duel=new RoyalDuel(cat,dice(4));for(let i=0;i<170;i++)duel.update(1/60,cat);duel.hearts=5;duel.stage=1;duel.next='call';duel.begin(duel.main);let kicked=0;
        for(let i=0;i<400&&duel.main.state==='call';i++){const q=duel.squires.find(f=>f.state==='shake'&&gap(f,cat)<1.2);if(q){duel.swipe(cat);if(q.state==='ko')kicked++;}else{const f=duel.squires.find(f=>f.state==='shake');if(f&&!duel.act){const d=gap(f,cat);cat.x+=(f.x-cat.x)/d*4.8/60;cat.z+=(f.z-cat.z)/d*4.8/60;}}duel.update(1/60,cat);}
        assert.ok(kicked>0,'one kick is enough for a squire');
    });
    it('makes the King answer a cat that strikes first, and throws a crown that comes back',()=>{
        const ready=()=>{const cat={x:0,z:-3.9},duel=new RoyalDuel(cat,dice(6),'king');for(let i=0;i<157;i++)duel.update(1/60,cat);duel.phase='fight';Object.assign(cat,{x:0,z:-3.9});Object.assign(duel.main,{x:0,z:-5,state:'stalk',guard:0});duel.safe=duel.swipeCool=0;duel.act=null;duel.hearts=5;duel.drain();return {cat,duel,foe:duel.main};};
        {const {cat,duel,foe}=ready();duel.next='stance';duel.begin(foe);const hp=foe.hp;assert.ok(duel.swipe(cat));assert.equal(foe.hp,hp,'the blade is up');assert.ok(duel.drain().some(e=>e.type==='riposte'));for(let i=0;i<40;i++)duel.update(1/60,cat);assert.equal(duel.hearts,4);}
        {const {cat,duel,foe}=ready();duel.next='stance';duel.begin(foe);for(let i=0;i<110&&foe.state==='stance';i++)duel.update(1/60,cat);assert.equal(foe.state,'open','patience is rewarded');assert.equal(duel.hearts,5);}
        {const {cat,duel,foe}=ready();duel.next='lure';duel.begin(foe);assert.equal(duel.pounceTarget(cat),null,'he only looks open');}
        {const {cat,duel,foe}=ready();cat.z=-.5;duel.next='crown';duel.begin(foe);let passes=0,was=false;for(let i=0;i<500&&foe.state!=='open';i++){duel.safe=9;duel.update(1/60,cat);const near=foe.state==='strike'&&gap(duel.crownAt(foe),cat)<.5;if(near&&!was)passes++;was=near;}assert.equal(passes,2,'out and back');}
    });
    it('only learns moves the rules know, and says everything in three languages',async()=>{
        const all=await Promise.all(['en','ja','my'].map(async l=>(await import('../src/i18n/'+l+'.js')).default));
        for(const {moves} of [...STAGES,...KING_STAGES])for(const m of moves)assert.ok(['combo','lunge','charge','spin','feint','slam','dash','lure','crown','stance','call'].includes(m));
        for(const k of ['captain','captain.line','captain.tip','captain.charge','captain.stage1','captain.stage2','captain.call','captain.clean','king','king.line','king.tip','king.stage1','king.stage2','king.call','king.stance','king.lure','king.crown','k.last','k.rise','k.blade','k.eyes','k.well','k.earned','f.remove','f.lesson','kinglost.title','knight','knight.leg','knight.arm','knight.core','knight.hot','knight.last','climb.title','climb.key','rescue.title','rescue.key','m.board','m.pilot','m.trick','m.flicker','m.why','m.what','m.whyme','m.dunno','m.laugh','knightwon.title','knightwon.text','knightlost.title','duels','choose.title','duel.captain','duel.king','duel.knight','duel.won','duel.lost','btn.other','btn.giveup','lost.title'])for(const text of all)assert.ok(text['palace.'+k],k);
        for(const text of all)for(const key of ['{dodge}','{kick}','{pounce}'])assert.ok(text['palace.f.lesson'].includes(key));
    });
    it('reads out only what was saved, three charges at most, and remembers a victory',async()=>{
        const ids=c=>c.list.map(x=>x.id);
        assert.deepEqual(ids(charges()),['subjects','supplies','pride']);
        assert.deepEqual(charges({catches:12}).list[0],{id:'catches',n:12});
        assert.deepEqual(ids(charges({catches:5,chips:1000})),['catches','supplies','pride']);
        const all=charges({catches:5,chips:9000,jackpot:true,cups:1,raceWins:2,hat:'helmet',deeds:['fries-included','cheese-runner']});
        assert.deepEqual(ids(all),['catches','cup','helmet']);assert.equal(all.answer,'gift');
        assert.equal(charges({cups:1}).answer,'fair');assert.equal(charges({raceWins:1}).answer,'rather');
        let saved=null;const store={getItem:()=>saved,setItem:(_,v)=>{saved=v;}};
        assert.equal(palaceRecord(store).captain,false);palaceRecord(store).beat('captain');assert.equal(palaceRecord(store).captain,true);assert.equal(palaceRecord(store).king,false);
        palaceRecord(store).beat('king');palaceRecord(store).beat('captain');assert.equal(palaceRecord(store).king,true,'never forgotten');saved='won';assert.equal(palaceRecord(store).captain,true,'an older save still counts');
        const en=(await import('../src/i18n/en.js')).default;
        for(const {id} of [...all.list,...charges().list,...charges({raceWins:1,chips:5000}).list])assert.ok(en['palace.c.'+id],id);
    });
});

import {Check,FRONT,KnightDuel,PARTS,SPOTS,SWEEPS} from '../src/game/knightRules.js';

describe('The mechanical knight',()=>{
    const dice=seed=>()=>(seed=seed*16807%2147483647)/2147483647,gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    const go=(cat,to,v)=>{const d=gap(cat,to);if(d>.05){cat.x+=(to.x-cat.x)/d*Math.min(d,v/60);cat.z+=(to.z-cat.z)/d*Math.min(d,v/60);}};
    /** Walks at the pace of a cat, dodges late, kicks missiles back and pounces on the open core. */
    const careful=(d,cat)=>{
        const foe=d.main;if(d.check){const b=d.check.bar;if(b.qteMarker>b.qteZoneStart+.03&&b.qteMarker<b.qteZoneStart+b.qteRoundZoneWidth-.03)d.press();return;}
        if(d.missiles.some(m=>m.state==='strike'&&gap(m,cat)<1.7))d.swipe(cat);
        const [left,q]=d.foes.map(f=>[d.impact(f,cat),f]).sort((a,b)=>a[0]-b[0])[0];if(q.kind!=='missile'&&left<.1){const a=Math.atan2(cat.x-foe.x,cat.z-foe.z)+1.2;d.dodge(cat,Math.sin(a),Math.cos(a));}
        if(d.thieves.some(f=>f.state!=='ko'&&gap(f,cat)<1.6))d.swipe(cat);
        if(d.act)return;if(foe.state==='open'){if(!d.pounce(cat))go(cat,foe,2);return;}
        if(foe.move==='vacuum'&&foe.state==='strike'&&d.drawn(foe,cat)){const s=cat.x>foe.x?1:-1;go(cat,{x:cat.x+Math.cos(foe.yaw)*s,z:cat.z-Math.sin(foe.yaw)*s},2);return;}
        if(!d.part&&d.barrels.length){const b=[...d.barrels].sort((a,b)=>gap(a,foe)-gap(b,foe))[0];if(gap(b,cat)>.8)go(cat,b,2);}
    };
    const play=(seed,act,part=0,seconds=200)=>{const cat={x:0,z:2.6},d=new KnightDuel(cat,dice(seed),part),seen=[];for(let i=0;i<seconds*60&&!d.over;i++){act?.(d,cat,i);d.update(1/60,cat);seen.push(...d.drain());assert.ok(Math.abs(cat.x)<5&&cat.z>-6.2&&cat.z<11,'nobody leaves the hall');}return {d,cat,seen,count:t=>seen.filter(e=>e.type===t).length};};
    const start=part=>{const cat={x:0,z:2.6},d=new KnightDuel(cat,dice(5),part);for(let i=0;i<160;i++)d.update(1/60,cat);d.drain();d.hearts=5;d.safe=0;return {cat,d,foe:d.main};};
    it('falls apart in three steps for a careful cat, and flattens one that stands still or only hits buttons',()=>{
        for(const seed of [3,11,29,71]){const {d,seen}=play(seed,careful);assert.equal(d.phase,'cleared','seed '+seed);assert.deepEqual(seen.filter(e=>e.type==='break').map(e=>e.id),PARTS.map(p=>p.id));assert.ok(d.hearts>=3);assert.ok(d.elapsed>25&&d.elapsed<100,'neither short nor endless');}
        assert.equal(play(3).d.phase,'lost');assert.equal(play(3,(d,cat,i)=>{if(i%20===0)d.swipe(cat);if(i%45===0)d.dodge(cat,Math.sin(i),Math.cos(i));if(i%50===0)d.pounce(cat);if(i%30===0)d.press();}).d.phase,'lost');
    });
    it('loses its leg only to powder, and there is always another keg',()=>{
        const {cat,d,foe}=start(0);assert.equal(d.barrels.length,3);foe.x=0;foe.z=-3;
        const stamp=()=>{d.safe=9;foe.state='stalk';foe.wait=0;d.turn=0;d.begin(foe);for(let i=0;i<200&&foe.state!=='reel'&&foe.state!=='stalk';i++)d.update(1/60,cat);};
        d.barrels=[];d.nextBarrel=99;Object.assign(cat,{x:0,z:1});stamp();assert.equal(d.parts[0].hp,3,'the floor does not hurt it');
        d.barrels=[];d.place([.8,1],1);Object.assign(cat,{x:0,z:1});stamp();assert.equal(d.parts[0].hp,2);assert.equal(d.barrels.length,0);d.raidClock=99;
        foe.state='held';for(let i=0;i<60*12;i++)d.update(1/60,cat);assert.equal(d.barrels.length,3);for(const b of d.barrels)assert.ok(SPOTS.some(([x,z])=>x===b.x&&z===b.z));
        assert.ok(d.swipe(Object.assign(cat,{x:foe.x,z:foe.z+2}))||true);assert.equal(d.parts[0].hp,2,'claws do nothing');
    });
    it('gets its own missiles back from a kick, and only from a kick in time',()=>{
        const {cat,d,foe}=start(1);d.launch(foe,cat,1);foe.state='held';const m=d.missiles[0];for(let i=0;i<200&&!(m.state==='strike'&&gap(m,cat)<1.4);i++)d.update(1/60,cat);
        assert.equal(m.state,'strike');assert.ok(d.swipe(cat));assert.equal(m.state,'back');for(let i=0;i<90;i++)d.update(1/60,cat);assert.equal(d.parts[1].hp,2);assert.equal(d.hearts,5);
        const late=start(1);late.d.launch(late.foe,late.cat,1);late.foe.state='held';late.d.swipe(late.cat);for(let i=0;i<200;i++)late.d.update(1/60,late.cat);assert.equal(late.d.hearts,4,'too early is too early');assert.equal(late.d.parts[1].hp,3);
    });
    it('can be climbed when it overheats, shakes the cat off after a miss, and overheats again',()=>{
        const {cat,d,foe}=start(2);assert.equal(d.pounceTarget(cat),null);d.turn=2;foe.state='stalk';d.begin(foe);assert.equal(foe.state,'open');Object.assign(cat,{x:foe.x,z:foe.z+3});assert.ok(d.pounce(cat));for(let i=0;i<40&&!d.check;i++)d.update(1/60,cat);
        assert.ok(d.check);d.check.bar.qteMarker=0;assert.equal(d.press(),'miss');d.update(1/60,cat);assert.ok(d.check,'the answer stays on the screen for a moment');for(let i=0;i<32;i++)d.update(1/60,cat);assert.equal(d.check,null);assert.equal(d.parts[2].hp,3);assert.equal(d.hearts,5,'a slip costs time, not a heart');
        let again=false;for(let i=0;i<60*20&&!again;i++){d.safe=9;d.update(1/60,cat);again=foe.state==='open';}assert.ok(again);
    });
    it('says at every moment what to do, and holds time until a trick has worked once',async()=>{
        const {cat,d,foe}=start(0),en=(await import('../src/i18n/en.js')).default;Object.assign(foe,{x:0,z:-3,state:'stalk',wait:9});d.barrels=[];d.place([.8,1],1);Object.assign(cat,{x:-2,z:4});assert.equal(d.hint(cat).id,'go');Object.assign(cat,{x:0,z:1});assert.equal(d.hint(cat).id,'wait');
        d.turn=0;d.begin(foe);const ids=new Set();for(let i=0;i<300&&!d.lesson;i++){d.update(1/60,cat);ids.add(d.hint(cat).id);}assert.ok(ids.has('still'));assert.equal(d.lesson,'dodge');assert.equal(d.hint(cat).cue,'dodge');assert.ok(d.scale(1)<.1);
        d.stamina=1;assert.ok(d.dodge(cat,-1,0));for(let i=0;i<60;i++)d.update(1/60,cat);assert.ok(d.learnt.has('dodge'));assert.equal(d.hearts,5);assert.equal(d.parts[0].hp,2);
        const arm=start(1);arm.d.launch(arm.foe,arm.cat,1);arm.foe.state='held';for(let i=0;i<200&&!arm.d.lesson;i++)arm.d.update(1/60,arm.cat);assert.equal(arm.d.lesson,'kick');assert.equal(arm.d.hint(arm.cat).cue,'kick');assert.ok(arm.d.swipe(arm.cat));assert.ok(arm.d.learnt.has('kick'));assert.equal(arm.d.lesson,'');
        const core=start(2);Object.assign(core.foe,{state:'stalk',wait:9});assert.deepEqual([core.d.hint(core.cat).id,core.d.hint(core.cat).n],['heat',2]);core.foe.state='open';assert.equal(core.d.hint(core.cat).id,'open');
        for(const id of ['go','wait','still','now','tail','laser','vacuum','arm','volley','kick','heat','open','thief','bluff'])assert.ok(en['palace.hint.'+id],id);for(const p of PARTS)assert.ok(en['palace.part.'+p.id]&&en['palace.knight.'+p.id]);
    });
    it('sends squires for the powder after the first hit, and one kick makes them drop it',()=>{
        const {cat,d,foe}=start(0);foe.state='held';d.barrels=[];d.nextBarrel=99;d.place([0,4],1);Object.assign(cat,{x:3,z:0});for(let i=0;i<60*8;i++)d.update(1/60,cat);assert.equal(d.thieves.length,0,'not before it has been hit');
        d.parts[0].hp=2;d.raidClock=0;for(let i=0;i<60*8&&!d.thieves.some(f=>f.state==='out');i++)d.update(1/60,cat);const f=d.thieves[0],b=d.barrels[0];assert.equal(b.by,f);assert.equal(d.keg(cat),null,'a keg on somebody\'s back is no place to stand');
        Object.assign(cat,{x:f.x+.8,z:f.z});assert.equal(d.hint(cat).id,'thief');assert.ok(d.swipe(cat));assert.equal(f.state,'ko');assert.equal(b.by,null);assert.equal(d.barrels.length,1);
        d.raidClock=0;Object.assign(cat,{x:-3,z:-4});for(let i=0;i<60*12&&d.barrels.includes(b);i++){d.safe=9;d.nextBarrel=99;d.update(1/60,cat);}assert.ok(!d.barrels.includes(b),'whoever does not look after it loses it');
    });
    it('pretends once with its last screw, and only the real step can be dodged',()=>{
        const {cat,d,foe}=start(0);Object.assign(foe,{x:0,z:-3,state:'stalk'});d.parts[0].hp=1;d.raidClock=99;d.barrels=[];d.place([.8,1],1);Object.assign(cat,{x:0,z:1});d.turn=0;d.begin(foe);
        for(let i=0;i<200&&!foe.bluff;i++)d.update(1/60,cat);assert.ok(foe.bluff);assert.equal(d.hint(cat).id,'bluff');assert.equal(d.impact(foe,cat),Infinity);for(let i=0;i<200&&foe.bluff;i++)d.update(1/60,cat);assert.equal(foe.state,'shake');assert.ok(d.impact(foe,cat)>.5);
    });
    it('leaves the hall to the cat once its leg is gone, and a hit on the core always counts',()=>{
        for(const part of [1,2]){const {cat,d,foe}=start(part);foe.z=3;Object.assign(cat,{x:0,z:9});for(let i=0;i<60*20;i++){d.safe=9;cat.x=0;cat.z=9;d.update(1/60,cat);if(i>60*6)assert.ok(foe.z<=FRONT[part]+(i>60*14?.06:.81),'part '+part+' at '+foe.z);}}
        const {cat,d,foe}=start(2);for(const left of [2,1,0]){foe.state='open';foe.t=5;d.act=null;Object.assign(cat,{x:foe.x,z:foe.z+3});assert.ok(d.pounce(cat));for(let i=0;i<40&&!d.check;i++)d.update(1/60,cat);assert.equal(d.check.rounds,1);d.check.bar.qteMarker=d.check.bar.qteZoneStart+.05;assert.equal(d.press(),'hit');for(let i=0;i<40;i++)d.update(1/60,cat);assert.equal(d.parts[2].hp,left);}
        assert.equal(d.phase,'cleared');
    });
    it('leaves a way out of everything: sweeps end short of its back, and one can walk out of the stream',()=>{
        for(const s of Object.values(SWEEPS))assert.ok(s.half<Math.PI*.6);
        const {cat,d,foe}=start(0);Object.assign(foe,{x:0,z:-3,yaw:0,move:'vacuum',state:'strike',t:2.7});Object.assign(cat,{x:0,z:1.4});for(let i=0;i<170;i++){if(foe.state==='strike'&&d.drawn(foe,cat))cat.x+=2/60;d.update(1/60,cat);if(foe.state!=='strike')break;}assert.equal(d.hearts,5);
        const idle=start(0);Object.assign(idle.foe,{x:0,z:-3,yaw:0,move:'vacuum',state:'strike',t:2.7});Object.assign(idle.cat,{x:0,z:1.4});for(let i=0;i<170&&idle.foe.state==='strike';i++)idle.d.update(1/60,idle.cat);assert.equal(idle.d.hearts,4);
    });
    it('keeps what is broken for the next try, and never lets the King fall',()=>{
        const {d}=start(1);assert.deepEqual(d.parts.map(p=>p.hp),[0,3,3]);assert.equal(d.barrels.length,0);
        const c=new Check({rounds:3,gentle:true},dice(4));for(let i=0;i<60*30;i++)c.update(1/60);assert.ok(c.misses>2);assert.equal(c.result,null);
        for(let n=0;n<3;n++){for(let i=0;i<40;i++)c.update(1/60);c.bar.qteMarker=c.bar.qteZoneStart+.05;c.pause=0;assert.equal(c.press(),'hit');}assert.equal(c.result,'hit');
        let saved='king';const store={getItem:()=>saved,setItem:(_,v)=>{saved=v;}},r=palaceRecord(store);assert.equal(r.king,true);assert.equal(r.knight,false);r.beat('knight');r.beat('king');assert.equal(palaceRecord(store).knight,true);
    });
});

import { gateProgress, repel } from '../src/game/kingdomRules.js';

describe('Chapter IV and the seventh burrow',()=>{
    function journal(){
        let saved;
        return {getItem:()=>saved,setItem:(_,v)=>{saved=v;}};
    }
    it('requires the sixth seal before midnight and ignores the clock at noon',()=>{
        const story=gateProgress(journal());
        story.start(23.99);
        assert.equal(story.tick(.01,5,true),false);
        assert.equal(story.tick(.02,6,true),false);
        assert.equal(story.tick(12,6,true),false);
        story.tick(23.97,6,true);
        assert.equal(story.tick(.04,6,true),true);
    });
    it('queues a busy midnight, resumes after a restart and remembers both reveals',()=>{
        const save=journal(), story=gateProgress(save);
        story.start(23.8);
        assert.equal(story.tick(.2,6,false),false);
        assert.equal(story.state,'pending');
        const next=gateProgress(save);next.start(6);
        assert.ok(next.tick(7,6,true));
        next.open();
        const gate=gateProgress(save);
        assert.equal(gate.state,'open');assert.ok(gate.opened);
        gate.start(23);assert.equal(gate.tick(0,6,true),false);
        gate.visit();
        assert.equal(gateProgress(save).state,'visited');
    });
    it('keeps the developer preview isolated from real progress',()=>{
        const save=journal(),preview=gateProgress(save,true);
        assert.ok(preview.tick(12,0,true));preview.open();preview.visit();
        assert.equal(preview.state,'visited');
        assert.equal(gateProgress(save).state,'waiting');
    });
    it('pushes the cat out of the nearest wall without blocking a parallel street',()=>{
        const p={x:1.9,z:1}, wall={x:0,z:0,w:4,d:6};
        repel(p,wall,.25);assert.equal(p.x,2.25);
        p.z=-1;repel(p,wall,.25);assert.deepEqual(p,{x:2.25,z:-1});
    });
});

import { createCrownWatch, fineOf, guardCount, PATROL_SECONDS, POSTERS, POSTER_MARKS, rank, SWEEP_MARKS } from '../src/game/crownRules.js';
import { createSeals, chapterOf, gossip, sealPage, SEAL_ROOMS, wonBefore } from '../src/game/royalSeals.js';
import { filmBar, moveBars } from '../src/core/filmBars.js';
import { graphicsPlan } from '../src/core/graphics.js';
import { readTouchLayout } from '../src/core/touchLayout.js';
import { advanceZenRecovery, huntEndsOnCatchCount, portalOpens, portalSpot, zenMarkForKind } from '../src/game/zenRules.js';

describe('bush cover', () => {
    it('is full cover at the bush center and none past the fade', () => {
        const bushes = [{ x: 0, z: 0, coverRadius: 1 }];
        const inside = new THREE.Vector3(0, 0, 0);
        const outside = new THREE.Vector3(3, 0, 0);
        assert.equal(computeBushBlend(inside, bushes), 1);
        assert.equal(computeBushBlend(outside, bushes), 0);
    });

    it('keeps the previous cover flag between the enter and exit thresholds', () => {
        assert.equal(isInBushCover(0.2, true), true);
        assert.equal(isInBushCover(0.2, false), false);
        assert.equal(isInBushCover(0.5, false), true);
        assert.equal(isInBushCover(0.05, true), false);
    });
});

describe('arena and overlap', () => {
    it('pulls a point outside the play disk back onto the limit', () => {
        setTerrainSampler(null);
        const position = new THREE.Vector3(PLAY_RADIUS, 0, 0);
        clampPositionToArena(position);
        assert.ok(Math.hypot(position.x, position.z) <= PLAY_RADIUS - 0.55 + 1e-6);
    });

    it('pushes overlapping spheres apart on XZ', () => {
        const a = new THREE.Vector3(0, 1, 0);
        const b = new THREE.Vector3(0.2, 4, 0);
        const outA = a.clone();
        const outB = b.clone();
        const moved = resolveSphereOverlapXZ(a, 0.5, b, 0.5, outA, outB);
        assert.equal(moved, true);
        assert.ok(Math.hypot(outB.x - outA.x, outB.z - outA.z) >= 0.99);
        assert.equal(outA.y, 1);
        assert.equal(outB.y, 4);
    });
});

describe('hearing', () => {
    it('treats a sprint as loud and a perch as quiet', () => {
        const running = computeCatSourceDecibels({ isMoving: true, isRunning: true }, 0);
        const perched = computeCatSourceDecibels({ isTreePerched: true }, 0);
        assert.ok(running > 80);
        assert.ok(perched < 10);
    });

    it('drops loudness with distance and stops hearing past the range', () => {
        const near = computePerceivedDecibels(80, 1);
        const far = computePerceivedDecibels(80, 40);
        assert.ok(near > far);
        const range = hearingRangeFromSourceDb(80);
        assert.equal(canRatHearCat(near, 1, 80), true);
        assert.equal(canRatHearCat(far, range + 5, 80), false);
    });
});

describe('vision', () => {
    it('widens the cone when the cat is close', () => {
        assert.ok(effectiveVisionHalfAngle(1, 40) >= 108);
        assert.equal(effectiveVisionHalfAngle(10, 40), 40);
    });

    it('sees a point straight ahead and misses one behind', () => {
        const rat = new THREE.Vector3(0, 0, 0);
        const ahead = new THREE.Vector3(0, 0, 2);
        const behind = new THREE.Vector3(0, 0, -2);
        assert.equal(isPointInVisionConeFromYaw(rat, 0, ahead, 6, 50), true);
        assert.equal(isPointInVisionConeFromYaw(rat, 0, behind, 6, 50), false);
    });
});

describe('skill check', () => {
    it('lights the input only during playable hits, including late rounds', () => {
        let lit;
        const overlay = { classList: { toggle(name, value) {
            assert.equal(name, 'in-zone');
            lit = value;
        } } };
        const state = { qteZoneStart: 0.62, qteRoundZoneWidth: 0.14 };
        for (const marker of [0.85, 0.76, 0.7, 0.62, 0.35]) {
            state.qteMarker = marker;
            applySkillQteVisuals(state, { overlay });
            assert.equal(lit, isSkillQteMarkerInZone(state));
            applySkillQteVisuals(state, { overlay, enabled: false });
            assert.equal(lit, false);
        }
    });
    it('accepts a marker inside the zone and times out after it passes', () => {
        const state = { qteMarker: 0.5, qteZoneStart: 0.4, qteRoundZoneWidth: 0.2, qteDirection: 1 };
        assert.equal(isSkillQteMarkerInZone(state), true);
        stepSkillQteMarker(state, { speed: 1 }, 0.3);
        assert.equal(skillQteTimedOut(state), true);
    });

    it('centers the first check and uses the configured hit length', () => {
        const state = {};
        initSkillQteRound(state, { zoneWidth: 0.16 }, { centerZone: true });
        assert.equal(state.qteMarker, 0);
        assert.equal(state.qteDirection, 1);
        assert.equal(state.qteRoundZoneWidth, 0.16);
        assert.ok(Math.abs(state.qteZoneStart + state.qteRoundZoneWidth / 2 - 0.5) < 1e-6);
    });
});

describe('adaptive skill-check difficulty', () => {
    function storage(initial = {}) {
        return {
            data: initial,
            getItem: key => initial[key] ?? null,
            setItem: (key, value) => { initial[key] = value; }
        };
    }
    function play(skill, results) {
        const changes = [];
        for (const hit of results) {
            const out = recordQteResult(skill, hit);
            skill = out.skill;
            changes.push(out.change);
        }
        return { skill, changes };
    }

    it('starts new players on Gentle', () => {
        assert.equal(QTE_DEFAULT_LEVEL, 0);
        assert.equal(initialQteSkill().level, QTE_DEFAULT_LEVEL);
        assert.equal(QTE_LEVELS[QTE_DEFAULT_LEVEL].name, 'Gentle');
        const eased = scaleQteConfig({ speed: 0.9, zoneWidth: 0.15, rounds: 3 }, QTE_DEFAULT_LEVEL);
        assert.ok(eased.speed < 0.9 && eased.zoneWidth > 0.15);
        const top = QTE_LEVELS[QTE_TOP_LEVEL];
        assert.equal(top.speedMul, 1);
        assert.equal(top.zoneMul, 1);
        const cfg = { speed: 0.9, zoneWidth: 0.15, rounds: 3 };
        assert.deepEqual(scaleQteConfig(cfg, QTE_TOP_LEVEL), cfg);
    });

    it('gets strictly easier at every lower level', () => {
        for (let i = 1; i < QTE_LEVELS.length; i++) {
            assert.ok(QTE_LEVELS[i - 1].speedMul < QTE_LEVELS[i].speedMul);
            assert.ok(QTE_LEVELS[i - 1].zoneMul > QTE_LEVELS[i].zoneMul);
        }
        const eased = scaleQteConfig({ speed: 1, zoneWidth: 0.2, rounds: 2 }, 0);
        assert.ok(eased.speed < 1 && eased.zoneWidth > 0.2);
        assert.equal(eased.rounds, 2);
    });

    it('steps down one level after three misses in the last five checks', () => {
        const { skill, changes } = play({ level: QTE_TOP_LEVEL, recent: [] }, [false, true, false, true, false]);
        assert.deepEqual(changes, [0, 0, 0, 0, -1]);
        assert.equal(skill.level, QTE_TOP_LEVEL - 1);
        assert.deepEqual(skill.recent, []);
    });

    it('does not ease for scattered misses', () => {
        const { skill } = play({ level: QTE_TOP_LEVEL, recent: [] }, [false, true, true, false, true, true, false, true, true, true]);
        assert.equal(skill.level, QTE_TOP_LEVEL);
    });

    it('needs a fresh run of misses for each further step and stops at the easiest level', () => {
        let skill = { level: QTE_TOP_LEVEL, recent: [] };
        const levels = [];
        for (let i = 0; i < 15; i++) {
            skill = recordQteResult(skill, false).skill;
            levels.push(skill.level);
        }
        assert.deepEqual(levels.slice(0, 9), [3, 3, 2, 2, 2, 1, 1, 1, 0]);
        assert.equal(skill.level, 0);
        skill = initialQteSkill();
        for (let i = 0; i < 5; i++) skill = recordQteResult(skill, false).skill;
        assert.equal(skill.level, QTE_DEFAULT_LEVEL);
    });

    it('steps back up after four successful checks in a row, never above the top', () => {
        let { skill, changes } = play({ level: 1, recent: [] }, [true, true, true, false, true, true, true, true]);
        assert.deepEqual(changes, [0, 0, 0, 0, 0, 0, 0, 1]);
        assert.equal(skill.level, 2);
        ({ skill } = play(initialQteSkill(), Array(12).fill(true)));
        assert.equal(skill.level, QTE_TOP_LEVEL);
        ({ skill } = play({ level: QTE_TOP_LEVEL, recent: [] }, Array(12).fill(true)));
        assert.equal(skill.level, QTE_TOP_LEVEL);
    });

    it('saves the level and recent results in browser storage across reloads', () => {
        const db = storage();
        let tracker = createQteSkill(db);
        assert.equal(tracker.level, QTE_DEFAULT_LEVEL);
        assert.equal(tracker.record(true), 0);
        assert.equal(tracker.record(true), 0);
        assert.equal(tracker.record(true), 0);
        tracker = createQteSkill(db);
        assert.equal(tracker.record(true), 1);
        assert.equal(createQteSkill(db).level, QTE_DEFAULT_LEVEL + 1);
        assert.equal(JSON.parse(db.data[QTE_SKILL_KEY]).level, QTE_DEFAULT_LEVEL + 1);
        assert.ok(QTE_SKILL_KEY.startsWith('catrat-'));
        tracker.reset();
        assert.equal(createQteSkill(db).level, QTE_DEFAULT_LEVEL);
    });

    it('reports a player-facing skill rank for the achievements screen', () => {
        const top = qteRankInfo(QTE_TOP_LEVEL);
        assert.deepEqual([top.name, top.rank, top.total, top.top], ['Sharp', 4, 4, true]);
        const low = qteRankInfo(0);
        assert.deepEqual([low.name, low.rank, low.top], ['Gentle', 1, false]);
        assert.match(low.hint, /4 in a row/);
        assert.equal(qteRankInfo(undefined).rank, 1);
        assert.equal(qteRankInfo(undefined).name, 'Gentle');
    });

    it('draws the skill rank with one lit pip per rank', async () => {
        const { skillRankHtml } = await import('../src/systems/achievements.js');
        const count = (html) => html.match(/ach-skill-pip is-on/g)?.length ?? 0;
        assert.equal(count(skillRankHtml(0)), 1);
        assert.equal(count(skillRankHtml(QTE_TOP_LEVEL)), 4);
        assert.match(skillRankHtml(QTE_TOP_LEVEL), /Sharp/);
        assert.match(skillRankHtml(1), /Relaxed/);
    });

    it('falls back to Gentle on missing, malformed or blocked storage', () => {
        const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
        for (const db of [undefined, blocked, storage({ [QTE_SKILL_KEY]: '{' }), storage({ [QTE_SKILL_KEY]: '{"level":"x","recent":"x"}' })]) {
            assert.deepEqual(loadQteSkill(db), initialQteSkill());
            const tracker = createQteSkill(db);
            assert.equal(tracker.level, QTE_DEFAULT_LEVEL);
            tracker.record(true);
        }
        assert.equal(loadQteSkill(storage({ [QTE_SKILL_KEY]: '{"level":-4}' })).level, 0);
        assert.equal(loadQteSkill(storage({ [QTE_SKILL_KEY]: '{"level":99,"recent":[]}' })).level, QTE_TOP_LEVEL);
    });
});

describe('rat home and pouncers', () => {
    it('pulls a far point onto the home-disk radius', () => {
        const point = new THREE.Vector3(YARD_CENTER_X + 40, 0, YARD_CENTER_Z);
        pullInsideHome(point);
        const dist = Math.hypot(point.x - YARD_CENTER_X, point.z - YARD_CENTER_Z);
        assert.ok(Math.abs(dist - RAT_HOME_RADIUS) < 1e-6);
    });

    it('lets every nearby pouncer attack and keeps distant guards on duty', () => {
        const cat = new THREE.Vector3();
        const rats = [1, 2, 3, 4, 5, 18].map((x) => ({
            kind: 'pouncer', kindConfig: RAT_KIND.pouncer, threatMeter: 1,
            ratContainer: { position: new THREE.Vector3(x, 0, 0) },
            getAllRats: () => rats
        }));
        assignPouncerDuties(rats, cat);
        assert.deepEqual(rats.map((r) => beginPouncerEngage(r, cat)), [true, true, true, true, true, false]);
    });

    it('sidesteps after a missed leap without a stationary catch window', () => {
        const rat = {
            kindConfig: RAT_KIND.pouncer, threatMeter: 1, isEngaging: true,
            ratContainer: { position: new THREE.Vector3(2, 0, 0) },
            fleeBaseDir: new THREE.Vector3(), currentEscapeDir: new THREE.Vector3(),
            pouncerCircleSign: 1, pouncerCatchWindow: 0
        };
        finishPouncerEngage(rat, new THREE.Vector3());
        assert.equal(rat.isEngaging, false);
        assert.equal(rat.isEscaping, true);
        assert.equal(rat.escapeDelay, 0);
        assert.equal(rat.pouncerCatchWindow, 0);
        assert.ok(rat.escapeDuration > 0.78 && rat.escapeDuration < 1.5);
        assert.ok(rat.fleeBaseDir.z > 0.8);
    });

    it('steers outward escapes back into the yard without turning straight at the cat', () => {
        for (const side of [-1, 1]) {
            const dir = steerEscape(new THREE.Vector3(36, 0, 0), new THREE.Vector3(1, 0, 0), side);
            assert.ok(dir.x < 0 && dir.z * side > 0.7);
            assert.ok(Math.abs(dir.length() - 1) < 1e-6);
        }
    });

    for (const kind of ['dumb', 'scout', 'pouncer']) {
        it(kind + ' bolts immediately and gets three seconds of protection after a miss', () => {
            const rat = {
                kind, worldTime: 17, headingYaw: 0, isPinned: true, pouncerCatchWindow: 1,
                ratContainer: { position: new THREE.Vector3() },
                fleeBaseDir: new THREE.Vector3(), currentEscapeDir: new THREE.Vector3(),
                markAlerted() {}, showChatBubble() {}
            };
            releaseAfterMiss(rat, new THREE.Vector3());
            assert.equal(rat.isPinned, false);
            assert.equal(rat.unpounceableUntil, 20);
            assert.equal(rat.escapeDelay, 0);
            assert.equal(rat.pouncerCatchWindow, 0);
            assert.equal(rat.state, 'ESCAPING');
            assert.equal(rat.fleeBaseDir.length(), 1);
            assert.ok(breakawaySpeed(0.5) > 4.85);
        });
    }
});

describe('rat roster', () => {
    it('fills the hunt with a mix of every type', () => {
        const roster = rollRatRoster();
        assert.equal(roster.length, RAT_TOTAL);
        assert.ok(roster.includes('dumb'));
        assert.ok(roster.includes('scout'));
        assert.ok(roster.includes('pouncer'));
        assert.ok(roster.every((kind) => kind === 'dumb' || kind === 'scout' || kind === 'pouncer'));
    });

    it('changes the counts from hunt to hunt', () => {
        const scoutCounts = Array.from({ length: 8 }, () => (
            rollRatRoster().filter((kind) => kind === 'scout').length
        ));
        assert.ok(new Set(scoutCounts).size > 1);
    });
});

describe('rat flee', () => {
    it('holds a straight escape unless the juke roll hits', () => {
        const straight = jukedFleeDir(0, 1, 1.2, false);
        assert.equal(straight.x, 0);
        assert.equal(straight.z, 1);

        const cut = jukedFleeDir(0, 1, Math.PI / 2 / 6.4, true);
        const back = jukedFleeDir(0, 1, (3 * Math.PI) / 2 / 6.4, true);
        assert.ok(cut.z > 0.4 && cut.x < -0.4);
        assert.ok(back.z > 0.4 && back.x > 0.4);
    });

    it('gives every rat a juke sometimes, and only dumb rats a lightning sprint', () => {
        assert.deepEqual(rollFleeStyle('dumb', () => 0), { juke: true, bolt: true });
        assert.deepEqual(rollFleeStyle('scout', () => 0), { juke: true, bolt: false });
        assert.deepEqual(rollFleeStyle('dumb', () => 0.99), { juke: false, bolt: false });
        assert.ok(DUMB_BOLT_CHANCE < 0.15);
    });
});

describe('dumb rat tricks', () => {
    it('starts rare and climbs with each catch', () => {
        const fresh = dumbTrickChance(0, 25);
        const midway = dumbTrickChance(12, 25);
        const full = dumbTrickChance(25, 25);
        assert.ok(fresh < 0.04);
        assert.ok(midway > fresh);
        assert.ok(full > midway);
        assert.ok(full < 0.3);
        assert.equal(dumbTrickChance(40, 25), full);
    });

    it('only rolls a trick when the chance check hits', () => {
        const rolls = [0.99];
        assert.equal(rollDumbTrick(25, () => rolls.shift(), 25), null);
        const hit = [0, 0.1];
        assert.equal(rollDumbTrick(0, () => hit.shift(), 25), 'pine');
        const flash = [0, 0.8];
        assert.equal(rollDumbTrick(0, () => flash.shift(), 25), 'flash');
    });
});

describe('films, graphics and touch layout', () => {
    it('leaves a cinema picture between the top and bottom bar on every screen', () => {
        for (const [w, h] of [[1920, 1080], [1920, 940], [844, 390], [1024, 768], [2560, 1080]]) {
            const bar = filmBar(w, h);
            assert.ok(bar >= h * 0.14 - 1e-6 && bar < h * 0.2);
            assert.ok(w / (h - 2 * bar) >= 16 / 9 - 1e-6);
        }
    });

    it('closes and opens the bars completely', () => {
        let k = 0;
        for (let i = 0; i < 40; i++) k = moveBars(k, true, 1 / 60);
        assert.equal(k, 1);
        for (let i = 0; i < 80; i++) k = moveBars(k, false, 1 / 60);
        assert.equal(k, 0);
    });

    it('renders a sharp picture on phones and leaves a chosen level alone', () => {
        const phone = { touch: true, dpr: 3 }, auto = graphicsPlan('auto', phone);
        assert.equal(auto.ratio, 2);
        assert.ok(auto.floor > 1 && auto.floor < auto.ratio);
        const plans = ['low', 'medium', 'high', 'best'].map(level => graphicsPlan(level, phone));
        assert.deepEqual(plans.map(p => p.ratio), [1, 1.5, 2, 3]);
        assert.ok(plans.every(p => p.floor === p.ratio));
        assert.equal(graphicsPlan('high', { dpr: 1 }).ratio, 1);
    });

    it('repairs a broken touch layout', () => {
        assert.deepEqual(readTouchLayout(null), { edge: 25, opacity: 80 });
        assert.deepEqual(readTouchLayout({ edge: 11, opacity: 5 }), { edge: 10, opacity: 30 });
        assert.deepEqual(readTouchLayout({ edge: 900, opacity: 'x' }), { edge: 25, opacity: 80 });
    });
});

describe('royal seals', () => {
    const shelf = () => { const box = {}; return { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; } }; };

    it('pays every room once, in any order, and remembers it', () => {
        const storage = shelf(), book = createBestiary(storage), seals = createSeals(book);
        assert.equal(seals.award('race'), 1); assert.equal(seals.award('race'), 0); assert.equal(seals.award('kitchen'), 0);
        assert.equal(book.met('crest'), false);
        assert.equal(seals.award('casino'), 2);
        assert.ok(book.met('crest') && !book.met('portrait'));
        for (const room of ['heist', 'lab', 'fight', 'ratshot']) seals.award(room);
        assert.ok(book.met('portrait') && book.met('below'));
        const again = createSeals(createBestiary(storage));
        assert.equal(again.count, 6); assert.equal(again.chapter, 4); assert.equal(again.award('heist'), 0);
        assert.ok(SEAL_ROOMS.every(room => again.has(room) && PAGES.includes(sealPage(room))));
        assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(chapterOf), [1, 1, 2, 2, 3, 3, 4]);
    });

    it('credits older saves for what they have already won', () => {
        assert.deepEqual(wonBefore(), []);
        assert.deepEqual(wonBefore({ awards: ['getaway', 'pawl-out'], fight: 2, chips: 1000 }), ['heist', 'fight', 'lab']);
        assert.deepEqual(wonBefore({ chips: 1001, race: true, souvenirs: ['ratshot', 'boot'] }), ['casino', 'ratshot', 'race']);
    });

    it('only gossips about what the cat has done, in lines that exist', async () => {
        const { default: text } = await import('../src/i18n/dialog-en.js');
        for (const rooms of [[], ['lab'], ['lab', 'race'], [...SEAL_ROOMS]]) for (let i = 0; i < 400; i++) {
            const line = gossip({ count: rooms.length, rooms }); if (!line) continue;
            const topic = line[0].slice(10);
            assert.ok(topic === 'kitten' ? !rooms.length : topic === 'any' ? rooms.length > 1 : topic === 'wanted' ? rooms.length > 3 : rooms.includes(topic), topic);
            for (let n = 0; n < line[1]; n++) assert.ok(text[line[0] + '.' + n]);
            assert.equal(text[line[0] + '.' + line[1]], undefined);
        }
    });
});

describe('public enemy no. 1', () => {
    const run = (watch, seconds, state = {}) => { const seen = []; for (let t = 0; t < seconds; t += 0.1) { const e = watch.update(0.1, state); if (e) seen.push(e); } return seen; };

    it('sends patrols that come and go, but never leaves in a chase or barges into something else', () => {
        const watch = createCrownWatch(() => 0.5);
        assert.deepEqual(run(watch, 200, { calm: false }), []);
        assert.deepEqual(run(watch, 60), ['march']);
        assert.deepEqual(run(watch, PATROL_SECONDS * 2, { hunting: true }), []);
        assert.deepEqual(run(watch, PATROL_SECONDS), ['leave']);
        assert.ok(watch.wait > 60);
    });

    it('stays away once all posters are down, until sunrise', () => {
        const watch = createCrownWatch(() => 0.5), marks = [];
        for (let i = 0; i < POSTERS + 1; i++) marks.push(watch.tear());
        assert.deepEqual(marks, [POSTER_MARKS, POSTER_MARKS, POSTER_MARKS, POSTER_MARKS + SWEEP_MARKS, 0]);
        assert.ok(watch.swept);
        assert.deepEqual(run(watch, 600, { night: 0.2 }), []);
        assert.deepEqual(run(watch, 300, { night: 1 }), []);
        assert.deepEqual(run(watch, 1, { night: 0.1 }), ['posters']);
        assert.equal(watch.torn, 0);
        assert.deepEqual(run(watch, 200, { night: 0.1 }).slice(0, 1), ['march']);
    });

    it('takes a tenth of the loose marks and never more than there is', () => {
        assert.deepEqual([0, 30, 200, 3000, 90000].map(fineOf), [0, 30, 50, 300, 500]);
        assert.deepEqual([4, 5, 6].map(guardCount), [3, 3, 4]);
    });

    it('marches two and two behind the banner', () => {
        for (const yaw of [0, 1, 2.5, -2]) {
            const at = { x: 3, z: 4 }, all = [0, 1, 2, 3].map(i => rank(at, yaw, i));
            assert.deepEqual(all[0], at);
            for (const p of all.slice(1)) assert.ok((p.x - at.x) * Math.sin(yaw) + (p.z - at.z) * Math.cos(yaw) < -1);
            for (let i = 0; i < 4; i++) for (let k = 0; k < i; k++) assert.ok(Math.hypot(all[i].x - all[k].x, all[i].z - all[k].z) > 0.9);
        }
    });
});

describe('zen portal', () => {
    it('is open in every hunt until Zen is unlocked', () => {
        assert.equal(portalOpens('hunt'), true);
        assert.equal(portalOpens('hunt', true), false);
        assert.equal(portalOpens('zen'), false);
    });

    it('opens in front of the cat, facing it, and never on something', () => {
        const center = { x: 3, z: -2 };
        for (let i = 0; i < 40; i++) {
            const yaw = i * 0.6, isClear = p => Math.sin(p.x * 1.7) + Math.cos(p.z * 1.3) < 1.2;
            const spot = portalSpot({ yaw, center, limit: 40, isClear, height: () => 0 });
            const dx = spot.x - center.x, dz = spot.z - center.z, far = Math.hypot(dx, dz);
            assert.ok(isClear(spot) && far > 6 && far < 12);
            assert.ok((dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / far > 0.9);
            assert.ok((-dx * Math.sin(spot.yaw) - dz * Math.cos(spot.yaw)) / far > 0.99);
        }
        assert.ok(portalSpot({ yaw: 0, center, limit: 40, isClear: () => false, height: () => 0 }));
    });

    it('restores one missing heart on the tenth and twentieth successful Zen catches', () => {
        let state = { progress: 0, lives: 6 };
        for (let i = 1; i <= 20; i++) {
            state = advanceZenRecovery(state.progress, state.lives, 9);
            assert.deepEqual(state, { progress: i % 10, lives: 6 + Math.floor(i / 10) });
        }
    });

    it('resets at ten without banking a heart at full health', () => {
        assert.deepEqual(advanceZenRecovery(9, 9, 9), { progress: 0, lives: 9 });
    });

    it('scores dumb, scout, and pouncer catches as marks', () => {
        assert.equal(zenMarkForKind('dumb'), 100);
        assert.equal(zenMarkForKind('scout'), 200);
        assert.equal(zenMarkForKind('pouncer'), 300);
    });

    it('keeps Zen going no matter how many rats are caught', () => {
        assert.equal(huntEndsOnCatchCount({ mode: 'zen', caught: 80, goal: 25 }), false);
        assert.equal(huntEndsOnCatchCount({ mode: 'hunt', caught: 25, goal: 25 }), true);
        assert.equal(huntEndsOnCatchCount({ mode: 'hunt', caught: 24, goal: 25 }), false);
    });
});

describe('leaderboard rules', () => {
    it('rejects times and lives outside the hunt', () => {
        assert.equal('error' in validateScoreBody({ timeSeconds: 1, livesLeft: 3, catLabel: 'Orange' }), true);
        assert.equal('error' in validateScoreBody({ timeSeconds: 40, livesLeft: 1.5, catLabel: 'Orange' }), true);
        const ok = validateScoreBody({ timeSeconds: 42.5, livesLeft: 4, catLabel: '  Blue  ' });
        assert.deepEqual(ok, { timeSeconds: 42.5, livesLeft: 4, catLabel: 'Blue' });
    });

    it('ranks a faster clear above a slower one with more lives', () => {
        const fast = { timeSeconds: 30, livesLeft: 1 };
        const slow = { timeSeconds: 40, livesLeft: 9 };
        assert.ok(compareScores(fast, slow) < 0);
        const top = [
            { id: 1, timeSeconds: 30, livesLeft: 1 },
            { id: 2, timeSeconds: 40, livesLeft: 9 }
        ];
        assert.equal(rankInTopList(top, 2), 2);
        assert.equal(rankInTopList(top, 9), null);
    });

    it('ranks a higher Zen mark first', () => {
        const low = validateZenScoreBody({ marks: 100, timeSeconds: 12, catLabel: 'Orange' });
        assert.equal(low.marks, 100);
        assert.equal('error' in validateZenScoreBody({ marks: 0, timeSeconds: 12, catLabel: 'Orange' }), true);
        assert.ok(compareZenScores({ marks: 600, timeSeconds: 40 }, { marks: 300, timeSeconds: 10 }) < 0);
    });
});

describe('score saving', () => {
    it('allows long Zen hunts and rejects impossible marks', () => {
        const run = { marks: 12000, timeSeconds: 7200, catLabel: 'Blue' };
        assert.deepEqual(validateZenScoreBody(run), run);
        assert.ok('error' in validateZenScoreBody({ ...run, marks: 123 }));
        assert.ok('error' in validateZenScoreBody({ ...run, timeSeconds: 1 }));
    });

    it('retains a valid retry ID in both modes', () => {
        const runId = 'ab'.repeat(16);
        const run = { runId, timeSeconds: 90, livesLeft: 3, marks: 1200 };
        assert.equal(validateScoreBody(run).runId, runId);
        assert.equal(validateZenScoreBody(run).runId, runId);
        assert.equal(validateScoreBody({ ...run, runId: 'invalid' }).runId, undefined);
    });

    it('keeps failed scores, then retries each with the same ID', async (t) => {
        const { saveRun, retryPendingScores } = await import('../src/systems/highScores.js');
        const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
        const local = Object.create({
            getItem(key) { return this[key]; },
            setItem(key, value) { this[key] = value; },
            removeItem(key) { delete this[key]; }
        });
        Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true });
        t.after(() => {
            if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
            else delete globalThis.localStorage;
        });
        const requests = [];
        let online = false;
        t.mock.method(globalThis, 'fetch', async (_, options) => {
            requests.push(JSON.parse(options.body));
            if (!online) throw new Error('offline');
            return Response.json({ rank: 1, zen: [], scores: [] });
        });
        assert.equal((await saveRun({ timeSeconds: 50, livesLeft: 2 })).ok, false);
        assert.equal((await saveRun({ timeSeconds: 75, marks: 300 })).ok, false);
        assert.equal(Object.keys(local).length, 2);
        online = true;
        assert.equal(await retryPendingScores(), 2);
        assert.deepEqual(requests.slice(0, 2), requests.slice(2));
        assert.equal(await retryPendingScores(), 0);
        assert.equal(Object.keys(local).length, 0);
    });

    it('queues offline scores without posting and keeps pending entries separate from rankings', async t => {
        const { saveRun, retryPendingScores, renderHighScoresHtml } = await import('../src/systems/highScores.js');
        const local = Object.create({
            getItem(key) { return this[key]; },
            setItem(key, value) { this[key] = value; },
            removeItem(key) { delete this[key]; }
        });
        const network = {onLine:false};
        for (const [key,value] of [['localStorage',local],['navigator',network]]) {
            const original = Object.getOwnPropertyDescriptor(globalThis,key);
            Object.defineProperty(globalThis,key,{value,configurable:true});
            t.after(() => {
                if (original) Object.defineProperty(globalThis,key,original);
                else delete globalThis[key];
            });
        }
        const posts = [];
        t.mock.method(globalThis,'fetch',async (_,options) => {
            posts.push(JSON.parse(options.body));
            if (posts.length === 1) return Response.json({}, {status:503});
            return Response.json({clears:[],zen:[]});
        });
        await saveRun({timeSeconds:85,livesLeft:4});
        await saveRun({timeSeconds:50,marks:500});
        assert.equal(await retryPendingScores(),0);
        assert.equal(posts.length,0);
        assert.match(renderHighScoresHtml('hunt'),/1:25.0 · 4 lives/);
        assert.doesNotMatch(renderHighScoresHtml('hunt'),/500 marks/);
        assert.match(renderHighScoresHtml('zen'),/500 marks/);
        network.onLine = true;
        assert.equal(await retryPendingScores(),0);
        assert.equal(Object.keys(local).length,2);
        assert.equal(await retryPendingScores(),2);
        assert.deepEqual(posts[0],posts[1]);
        assert.doesNotMatch(renderHighScoresHtml('zen'),/pending-scores/);
    });

    it('formats tenths consistently at minute boundaries', async () => {
        const { formatHuntTime } = await import('../src/systems/highScores.js');
        assert.equal(formatHuntTime(60.1), '1:00.1');
        assert.equal(formatHuntTime(1.2), '1.2s');
    });
});

describe('rat abilities', () => {
    const cat = new THREE.Vector3();
    const sight = { canSee: true, distance: 2.8 };
    function makeRat(kind, z = 2.8) {
        return {
            kind, kindConfig: RAT_KIND[kind], worldTime: 10, escapeSide: 1,
            state: 'IDLE', ratContainer: { position: new THREE.Vector3(0, 0, z) },
            currentEscapeDir: new THREE.Vector3(), fleeBaseDir: new THREE.Vector3(),
            showChatBubble() {}, hideChat() {}, rotateTowards() {}, markAlerted() {}
        };
    }

    it('waits for a visible approach, rolls once and dodges a charging cat', () => {
        const rat = makeRat('dumb');
        const player = { isDeployed: true, container: { position: cat } };
        const noRoll = () => assert.fail('unexpected roll');
        assert.equal(tryFakeStupidity(rat, { ...sight, bushHidden: true }, player, noRoll), false);
        assert.ok(tryFakeStupidity(rat, sight, player, () => 0.11));
        assert.equal(rat.state, 'PLAYING_DUMB');
        player.pounceAimRat = rat;
        player.pounceAimCharge = 0.45;
        assert.ok(tryFakeStupidity(rat, sight, player, noRoll));
        assert.equal(rat.state, 'ESCAPING');
        assert.ok(Math.abs(rat.fleeBaseDir.x) > 0.8);
        assert.ok(rat.fakeDashUntil > rat.worldTime);
    });

    it('does not reroll a failed trick every frame', () => {
        const rat = makeRat('dumb');
        const player = { isDeployed: true };
        assert.equal(tryFakeStupidity(rat, sight, player, () => 0.12), false);
        assert.equal(tryFakeStupidity(rat, sight, player, () => 0), false);
    });

    it('whistles once after 1.5 seconds, reports the latest position and respects cooldown', () => {
        const scout = makeRat('scout');
        const reports = [];
        const dog = { receiveCatReport: (pos) => reports.push(pos) };
        scout.beginFlee = () => { scout.isEscaping = true; };
        assert.equal(startWhistle(scout, 0, dog), false);
        scout.hasWhistle = true;
        assert.ok(startWhistle(scout, 0, dog));
        for (let i = 0; i < 89; i++) updateWhistle(scout, 1 / 60, sight, cat, dog);
        assert.equal(reports.length, 0);
        assert.ok(updateWhistle(scout, 1 / 60, sight, { x: 1, z: 2 }, dog));
        assert.equal(updateWhistle(scout, 0.05, sight, cat, dog), false);
        assert.deepEqual(reports, [{ x: 1, z: 2 }]);
        assert.ok(scout.isEscaping);
        scout.isEscaping = false;
        assert.equal(startWhistle(scout, 34.99, dog), false);
        assert.ok(startWhistle(scout, 35, dog));
    });

    it('does not let a scout whistle for a dog that has not landed', () => {
        const scout = makeRat('scout');
        scout.hasWhistle = true;
        const waiting = { deployed: false, dropping: false, receiveCatReport() {} };
        assert.equal(startWhistle(scout, 0, waiting), false);
        const falling = { deployed: false, dropping: true, receiveCatReport() {} };
        assert.equal(startWhistle(scout, 0, falling), false);
    });

    it('cancels the warning on concealment, lost sight, pin or abduction', () => {
        const dog = { receiveCatReport: () => assert.fail('interrupted whistle') };
        for (const reason of ['bushHidden', 'lostSight', 'isPinned', 'isAbducted']) {
            const scout = makeRat('scout');
            scout.hasWhistle = true;
            startWhistle(scout, 0, dog);
            updateWhistle(scout, 1.49, sight, cat, dog);
            const senses = { ...sight };
            if (reason === 'bushHidden') senses.bushHidden = true;
            else if (reason === 'lostSight') senses.canSee = false;
            else scout[reason] = true;
            assert.equal(updateWhistle(scout, 0.02, senses, cat, dog), false);
            assert.equal(scout.isWarning, false);
        }
    });

    it('splits the wings, staggers attacks and promotes a new lead', () => {
        const pack = [2.6, 2.7, 2.8].map((z) => makeRat('pouncer', z));
        assignPouncerDuties(pack, cat);
        for (const rat of pack) beginPouncerEngage(rat, cat);
        assignPouncerDuties(pack, cat, 0.05, () => 0.39);
        const [lead, left, right] = pack;
        const plan = lead.flankPlan;
        assert.ok(plan.enabled);
        for (const r of pack) updatePouncerEngage(r, 0.05, cat, {}, sight);
        assert.ok(left.ratContainer.position.x * right.ratContainer.position.x < 0);
        for (const r of pack) {
            r.flankTime = r.bandHoldTimer = r.circleStalkTimer = 2;
            updatePouncerEngage(r, 0.05, cat, {}, sight);
        }
        assert.equal(lead.pouncerJumpPhase, 'windup');
        assert.equal(left.pouncerJumpPhase, 'circle');
        assert.equal(right.pouncerJumpPhase, 'circle');
        lead.isPinned = true;
        assignPouncerDuties(pack, cat, 0.05, () => assert.fail('rerolled group'));
        assert.deepEqual([left.flankSlot, right.flankSlot].sort(), [0, 1]);
        assert.equal(plan.strikeDelay, 0.45);
    });

    it('breaks every attack phase on cover and searches only the last sighting', () => {
        for (const [phase, cover] of [['circle', 'isTreeClimbing'], ['windup', 'isTreePerched'],
            ['leap', 'bushCoverActive'], ['feint', 'invisible']]) {
            const rat = makeRat('pouncer');
            const target = cat.clone();
            assignPouncerDuties([rat], target);
            beginPouncerEngage(rat, target);
            rat.pouncerJumpPhase = phase;
            rat.rallyPoint = rat.flankPlan = {};
            target.x = 8;
            assignPouncerDuties([rat], null);
            updatePouncerEngage(rat, 0.05, target, { [cover]: true }, sight);
            assert.equal(rat.state, 'SEARCHING');
            assert.equal(rat.isEngaging, false);
            assert.equal(rat.pouncerHunter, false);
            assert.equal(rat.flankPlan, null);
            assert.equal(rat.rallyPoint, null);
            assert.deepEqual(rat.lastSeenCat, { x: 0, z: 0 });
            const hidden = { ...sight, bushHidden: true };
            updatePouncerSearch(rat, 0.05, target, hidden);
            assert.equal(rat.ratContainer.position.x, 0);
            assert.ok(rat.ratContainer.position.z < 2.8);
            updatePouncerSearch(rat, 3.6, target, hidden);
            assert.equal(rat.state, 'IDLE');
            assert.equal(rat.lastSeenCat, null);
        }
    });

    it('requires fresh sight to resume a search attack', () => {
        const rat = makeRat('pouncer');
        assignPouncerDuties([rat], cat);
        beginPouncerEngage(rat, cat);
        updatePouncerEngage(rat, 0.05, cat, {}, { bushHidden: true });
        assignPouncerDuties([rat], cat);
        updatePouncerSearch(rat, 0.1, cat, { proximity: true, distance: 2 });
        assert.equal(rat.state, 'SEARCHING');
        updatePouncerSearch(rat, 0.1, cat, sight);
        assert.equal(rat.state, 'ENGAGING');
        assert.equal(rat.pouncerJumpPhase, 'circle');
    });

    it('an immune cat keeps its shield and cannot be stunned or confused by a leap', () => {
        const rat = makeRat('pouncer', 0.1);
        rat.pouncerHunter = true;
        beginPouncerEngage(rat, cat);
        rat.pouncerJumpPhase = 'leap';
        rat.collisionSphere = new THREE.Sphere(rat.ratContainer.position, 0.35);
        const fail = () => assert.fail('hit through immunity');
        const player = {
            collisionSphere: new THREE.Sphere(cat, 0.5),
            stunImmunityLeft: 0.1, stun: fail, confuse: fail, consumeShield: fail
        };
        updatePouncerEngage(rat, 0.05, cat, player, sight);
        assert.equal(rat.hasStunnedCat, false);
    });
});

describe('dog arrival', () => {
    it('waits until three rats are caught', () => {
        assert.equal(DOG_ARRIVAL_CATCHES, 3);
    });

    it('lands farther from the cat and stays inside the play disk', () => {
        const catX = YARD_CENTER_X;
        const catZ = YARD_CENTER_Z;
        let n = 0;
        const rng = () => {
            n += 1;
            return ((n * 17) % 100) / 100;
        };
        for (let i = 0; i < 24; i++) {
            const spawn = farPatrolStart(catX, catZ, rng);
            const dist = Math.hypot(spawn.x - catX, spawn.z - catZ);
            assert.ok(dist >= DOG_ARRIVAL_RANGE_MIN - 1e-6, `spawned only ${dist} from the cat`);
            assert.ok(Math.hypot(spawn.x, spawn.z) <= 40 - 3.2 + 1e-6);
        }
    });

    it('treats a hidden or dropping dog as absent', () => {
        assert.equal(dogIsPresent(null), false);
        assert.equal(dogIsPresent({ deployed: false, container: { visible: false } }), false);
        assert.equal(dogIsPresent({ deployed: true, dropping: true, container: { visible: true } }), false);
        assert.equal(dogIsPresent({ deployed: true, dropping: false, container: { visible: true } }), true);
        assert.equal(dogIsPresent({ receiveCatReport() {} }), true);
        assert.equal(dogHasArrived({ deployed: true, dropping: false, container: { visible: false } }), true);
        assert.equal(dogIsPresent({ deployed: true, dropping: false, container: { visible: false } }), false);
    });
});

describe('UFO dog scare', () => {
    function scaredDog(x = 4, z = 2) {
        const container = new THREE.Group();
        container.position.set(x, 0, z);
        const model = new THREE.Group();
        container.add(model);
        return {
            container,
            model,
            footY: 0.1,
            headingYaw: 0,
            state: 'hunt',
            refuge: null,
            idleLeft: 0,
            cues: [],
            stopBark() {},
            clearHunt() {},
            feedback: { hide() {} },
            speech: { hide() {} },
            resetPose() {
                this.model.rotation.x = 0;
                this.model.rotation.z = 0;
                this.model.position.y = this.footY;
            },
            cue(name) { this.cues.push(name); },
            moveToward(tx, tz, speed, dt) {
                const dx = tx - this.container.position.x;
                const dz = tz - this.container.position.z;
                const len = Math.hypot(dx, dz);
                if (len < 0.08) return len;
                const step = Math.min(len, speed * dt);
                this.container.position.x += (dx / len) * step;
                this.container.position.z += (dz / len) * step;
                return len;
            },
            pickWander() { this.wandered = true; }
        };
    }

    it('keeps dogs visible while they run away and shake', () => {
        const dog = scaredDog();
        const start = dog.container.position.clone();
        fleeUfo(dog, { x: 0, z: 0 }, 4.2, 0.2);
        assert.equal(dog.container.visible, true);
        assert.equal(dog.container.scale.x, 1);
        assert.equal(dog.state, 'sheltering');
        assert.ok(dog.container.position.distanceTo(start) > 0.2);
        assert.notEqual(dog.model.rotation.z, 0);
        fleeUfo(dog, { x: 0, z: 0 }, 8, 0.2);
        assert.equal(dog.container.visible, true);
    });

    it('lets a scared dog keep moving from the same spot after the UFO leaves', () => {
        const dog = scaredDog(6, -3);
        fleeUfo(dog, { x: 0, z: 0 }, 5, 0.25);
        const fled = dog.container.position.clone();
        resumeFromShelter(dog);
        assert.equal(dog.state, 'wander');
        assert.equal(dog.container.visible, true);
        assert.equal(dog.container.position.x, fled.x);
        assert.equal(dog.container.position.z, fled.z);
        assert.equal(dog.model.rotation.z, 0);
        assert.equal(dog.wandered, true);
    });
});

describe('Zen cat night light', () => {
    it('dims the cat glow while the cat is in a bush', () => {
        const open = catNightLightIntensity(1, 0);
        const hidden = catNightLightIntensity(1, 1);
        assert.equal(open, 1.25);
        assert.ok(hidden < open);
        assert.ok(hidden > open * 0.5);
        assert.equal(catNightLightIntensity(0, 1), 0);
        assert.ok(catNightLightIntensity(1, 0.5) < open);
        assert.ok(catNightLightIntensity(1, 0.5) > hidden);
    });
});

describe('Shiba pursuit', () => {
    function setup(z = 4) {
        const cat = { isDeployed: true, container: { position: new THREE.Vector3(0, 0, z) } };
        const dog = {
            container: { position: new THREE.Vector3() }, worldTime: 0, headingYaw: 0,
            state: 'wander', huntPoint: new THREE.Vector3(), speech: { hide() {} },
            cues: [], cue(name) { this.cues.push(name); }, face() {}, stopBark() {},
            loseTrail() { this.state = 'wander'; },
            beginHunt() { this.state = 'hunt'; },
            moveToward(x, z, speed) { this.target = { x, z, speed }; return 2; }
        };
        resetPursuit(dog);
        const tick = (count = 1) => {
            for (let i = 0; i < count; i++) {
                dog.worldTime += 0.05;
                pursue(dog, cat, [], 0.05);
            }
        };
        return { dog, cat, tick };
    }

    it('scales normal hunts, Zen and repeated escapes with a capped finale', () => {
        assert.deepEqual([0, 5, 10, 15, 20].map(n => aggression('hunt', n, 0, 0)), [0, 1, 2, 3, 4]);
        assert.equal(aggression('hunt', 0, 0, 2), 1);
        assert.equal(aggression('zen', 25, 2500, 0), 2);
        assert.equal(aggression('zen', 99, 50000, 2), 4);
    });

    it('warns for 0.55s and travels 5.2 units on a fixed heading before sliding', () => {
        const { dog, cat, tick } = setup();
        tick();
        assert.equal(dog.state, 'windup');
        cat.container.position.x = 5;
        tick(10);
        assert.equal(dog.state, 'windup');
        assert.equal(dog.container.position.z, 0);
        tick();
        assert.equal(dog.state, 'dash');
        tick(16);
        assert.equal(dog.state, 'slide');
        assert.ok(Math.abs(dog.container.position.z - 5.2) < 1e-6);
        assert.equal(dog.container.position.x, 0);
        assert.equal(canGrab(dog, cat), false);
        tick(18);
        assert.equal(dog.state, 'search');
        assert.ok(Math.abs(dog.searchUntil - dog.worldTime - 6) < 1e-8);
    });

    it('uses a two-second inspection on witnessed cover and cannot see movement inside it', () => {
        const { dog, cat, tick } = setup(2);
        tick();
        cat.bushCoverActive = true;
        tick();
        assert.equal(dog.state, 'inspect');
        cat.container.position.x = 3;
        tick(39);
        assert.equal(canGrab(dog, cat), false);
        tick();
        assert.equal(dog.state, 'dash');
        assert.equal(dog.dashX, 0);
        assert.equal(canGrab(dog, cat), true); // contact distance is checked separately
        cat.isTreePerched = true;
        assert.equal(canGrab(dog, cat), false);
        cat.invisible = true;
        tick();
        assert.equal(dog.state, 'wander');
    });

    it('ignores unwitnessed, quiet cover and protects a recovering cat', () => {
        const { dog, cat, tick } = setup(1);
        cat.bushCoverActive = true;
        tick(50);
        assert.equal(dog.state, 'wander');
        assert.equal(canGrab(dog, cat), false);
        cat.bushCoverActive = false;
        tick();
        assert.equal(canGrab(dog, cat), true);
        cat.stunImmunityLeft = 0.01;
        assert.equal(canGrab(dog, cat), false);
        cat.stunImmunityLeft = 0;
        dog.catchImmunity = 2;
        assert.equal(canGrab(dog, cat), false);
    });

    it('investigates sound snapshots without following a silent cat outside hearing range', () => {
        const { dog, cat, tick } = setup(-13);
        hear(dog, cat, 'sprint');
        assert.equal(dog.noise, null);
        hear(dog, cat, 'miss');
        cat.container.position.z = -20;
        tick();
        assert.equal(dog.state, 'suspicious');
        assert.equal(dog.huntPoint.z, -13);
        assert.equal(dog.seeingCat, false);
    });

    it('only detects fresh nearby scent and loses it in water and trees', () => {
        const { cat } = setup(3);
        const trail = new ScentTrail();
        const origin = new THREE.Vector3();
        cat.isMoving = true;
        trail.record(cat, 0);
        assert.equal(trail.find(origin), null);
        cat.isRunning = true;
        trail.record(cat, 1);
        assert.equal(trail.find(origin).z, 3);
        trail.record(cat, 2);
        cat.isMoving = false;
        trail.record(cat, 8);
        assert.equal(trail.find(origin), null);
        cat.isMoving = true;
        for (const key of ['isDrinking', 'isTreeClimbing', 'invisible']) {
            trail.record(cat, 10);
            assert.equal(trail.points.length, 1);
            cat[key] = true;
            trail.record(cat, 11);
            assert.equal(trail.points.length, 0);
            cat[key] = false;
        }
    });

    it('leads moving targets late in the hunt and stops predicting when sight is lost', () => {
        const { dog, cat, tick } = setup(10);
        dog.tier = 3;
        tick();
        cat.container.position.x = 0.2;
        tick();
        assert.ok(dog.target.x > 0.2);
        assert.equal(dog.target.speed, 4.4);
        cat.container.position.x = 9;
        tick();
        assert.equal(dog.target.x, 0.2);
        assert.equal(dog.cues.filter(c => c === 'alarm').length, 1);
    });

    it('scatters dumb rats, alerts scouts and rallies pouncers without moving pinned rats', () => {
        const rats = ['dumb', 'scout', 'pouncer', 'dumb'].map(kind => ({
            kind, ratContainer: { position: new THREE.Vector3() }, worldTime: 3,
            markAlerted() { this.alerted = true; }, showChatBubble() {}, beginFlee() { this.fled = true; }
        }));
        rats[3].isPinned = true;
        territorialBark(new THREE.Vector3(), new THREE.Vector3(1, 0, 3), rats);
        assert.ok(rats[0].fled);
        assert.equal(rats[0].informedByScout, rats[1]);
        assert.deepEqual(rats[2].rallyPoint, { x: 1, z: 3, until: 7 });
        assert.equal(rats[3].alerted, undefined);
    });
});

describe('The Harvester', () => {
    function setup() {
        const cat = { x: 0, z: 0 };
        const player = { container: { position: cat }, stamina: 100 };
        const boss = new Harvester(cat, [{x:7,z:0},{x:0,z:7},{x:-7,z:0}]);
        const step = (seconds, rats = [], collect = () => {}) => {
            for (let i = 0; i < Math.round(seconds * 20); i++) {
                const result = boss.tick(0.05, player, rats, collect);
                if (result) return result;
            }
        };
        return { cat, player, boss, step };
    }

    it('checks for rare visits only after the idle gap and never guarantees a night visit', () => {
        const hunt = visitSchedule(() => 0);
        assert.equal(hunt(119,'hunt',0),undefined);
        assert.equal(hunt(1,'hunt',0),'fly');
        const zen = visitSchedule(() => 0);
        assert.equal(zen(120,'zen',1,null,false,true),undefined);
        assert.equal(zen(120,'zen',1),'collect');
        const quiet = visitSchedule(() => 0.6);
        for (let i=0;i<8;i++) {
            quiet(1,'zen',0);
            assert.equal(quiet(180,'zen',1),undefined);
        }
    });

    it('never brings the Harvester two nights in a row, not even for a ritual', () => {
        const visit = visitSchedule(() => 0);
        for (const expected of ['boss', undefined, 'boss']) {
            visit(200,'zen',0,null,false,true);
            assert.equal(visit(1,'zen',1),expected);
        }
        assert.equal(visit(20,'zen',0,{ id:1, count:11 }),undefined);
        assert.equal(visit.progress,0);
        const remaining = visit.cooldown;
        visit(200,'zen',0,null,true);
        assert.equal(visit.cooldown,remaining);

        const ritual = visitSchedule(() => 0.6);
        ritual(1,'zen',1); ritual(1,'zen',0);
        assert.equal(ritual(20,'zen',0,{id:2,count:11}),'boss');
        ritual(200,'zen',0,null,false,true);
        // The same roll, but it was here a moment ago.
        assert.equal(ritual(20,'zen',0,{id:3,count:11}),'misfire');
        const after = visitSchedule(() => 0.4,() => false), story = visitSchedule(() => 0.4,() => true);
        after(1,'zen',0); story(1,'zen',0);
        assert.equal(after(1,'zen',1),undefined);assert.equal(story(1,'zen',1),'boss');
        // Once the story is told nothing comes by itself, by day or by night. A ritual still works.
        const told = visitSchedule(() => 0,() => false);
        for (let i=0;i<12;i++) { assert.equal(told(200,'zen',0),undefined); assert.equal(told(200,'zen',1),undefined); }
        assert.equal(told(20,'zen',1,{id:9,count:11,outcome:'boss'}),'boss'); assert.equal(visitSchedule(() => 0,() => false)(200,'hunt',0),'fly');
    });

    it('rolls once at twenty seconds with a 40% boss chance', () => {
        for (const [roll, outcome] of [[0,'dog'],[0.19999,'dog'],[0.2,'misfire'],[0.29999,'misfire'],
            [0.3,'boss'],[0.69999,'boss'],[0.7,'cat'],[0.99,'cat']]) {
            const visit = visitSchedule(() => roll);
            const group = { id:7, count:11 };
            assert.equal(visit(19.95,'zen',0,group),undefined);
            assert.equal(visit(0.05,'zen',0,group),outcome);
            assert.equal(visit.cooldown,outcome === 'boss' ? 180 : 0);
            assert.equal(visit(20,'zen',0,group),undefined);
            assert.equal(visit.progress,0);
        }
    });

    it('holds a completed ritual while a QTE owns the camera and resolves once on release', () => {
        const visit = visitSchedule(() => 0.8);
        const group = {id:4, count:11};
        assert.equal(visit(20,'zen',0,group,false,true,false),undefined);
        assert.equal(visit(1,'zen',0,group,false,true,false),undefined);
        assert.equal(visit.progress,1);
        assert.equal(visit(0.05,'zen',0,group,false,true,true),'cat');
        assert.equal(visit(20,'zen',0,group),undefined);
    });

    it('charges only a single council and drains at double speed below eleven', () => {
        const visit = visitSchedule(() => 0.495);
        visit(10,'zen',0,{id:7,count:11});
        assert.equal(visit.progress,0.5);
        visit(2,'zen',0,{id:7,count:10});
        assert.equal(visit.progress,0.3);
        visit(1,'zen',0,{id:9,count:11});
        assert.equal(visit.progress,0.05);
        assert.equal(visit(19,'zen',0,{id:9,count:11}),'boss');
        assert.equal(visit.progress,0);
    });

    it('ignores councils and night transitions in Hunt', () => {
        const visit = visitSchedule(() => 0);
        for (let i = 0; i < 12; i++) {
            assert.equal(visit(5, 'hunt', i % 2, true, false), undefined);
        }
    });

    it('scatters mostly rocks with varied heights and keeps paths between props', () => {
        const world = { trees: [{x:8,z:0,trunkRadius:1}], bushes: [{x:0,z:8,coverRadius:2}],
            puddles: [{x:0,z:0,radius:4}] };
        let seed = 72;
        const props = scatterProps(world, () => (seed = seed * 16807 % 2147483647) / 2147483647);
        const rocks = props.filter(p => p.kind === 0);
        assert.ok(rocks.length > props.length * 0.7);
        assert.ok(rocks.some(p => p.sink > 0.12) && rocks.some(p => p.sink < 0.05));
        assert.ok(rocks.some(p => p.size > 1.15) && rocks.some(p => p.size < 0.8));
        assert.ok(props.some(p => p.kind === 1) && props.some(p => p.kind === 2));
        for (const p of props) {
            assert.ok(clearGardenSpot(p,world,0.8));
            assert.ok(props.every(q => q === p || distance(p,q) >= 3.6));
        }
        for (const sign of [-1,1]) assert.ok(props.some(p => p.x*sign > 30));
    });

    it('plays a distinct last hit and one ground impact per drop', () => {
        const { boss, step } = setup();
        const cues = [];
        boss.cue = name => cues.push(name);
        for (const prop of boss.props) {
            boss.prop = prop;
            boss.enter('lift');
            step(1.3);
            assert.equal(cues.at(-1),boss.cores ? 'obstacleHit' : 'finalHit');
            step(0.5);
            assert.equal(cues.at(-1),'groundHit');
        }
        assert.equal(cues.filter(c => c === 'groundHit').length,3);
    });

    it('progresses through three committed shots and consumes each prop once', () => {
        const { boss, cat, step } = setup();
        for (let i = 0; i < 3; i++) {
            const p = boss.props[i];
            cat.x = p.x; cat.z = p.z;
            for (let j = 0; j < 240 && boss.state !== 'beam'; j++) step(0.05);
            assert.equal(boss.state, 'beam');
            assert.equal(boss.attack, ['beam', 'predict', 'triple'][i]);
            assert.equal(boss.rings.length, i === 2 ? 4 : 1);
            step(0.1);
            cat.x += 4;
            step(2);
            assert.equal(boss.cores, 2 - i);
            assert.equal(boss.state, 'overload');
            assert.ok(p.used);
        }
        assert.equal(step(4), 'victory');
    });

    it('pulls, grants three seconds after escape and leaves missed props usable', () => {
        const { boss, cat, player, step } = setup();
        boss.pos = { x: 1, z: 0 };
        boss.attack = 'triple';
        boss.enter('beam');
        step(0.4);
        assert.ok(player.tractorX > 0);
        cat.z = 3;
        step(0.05);
        assert.equal(boss.grace, 3);
        cat.z = 0;
        step(2.5);
        assert.equal(boss.exposure, 0);
        assert.ok(boss.props.every(p => !p.used));
    });

    it('captures after continuous exposure and freezes the predictive aim', () => {
        const { boss, cat, step } = setup();
        boss.cores = 2;
        boss.target(cat, [], { x: 4, z: 0 });
        assert.equal(boss.goal.x, 2.8);
        cat.x = 2.8;
        step(1.25);
        assert.equal(boss.pos.x, 2.8);
        assert.equal(step(3), 'taken');
    });

    it('scans motion and treetops but misses still or sheltered cats', () => {
        for (const [flags, seen] of [[{},false],[{isMoving:true},true],[{isMoving:true,bushCoverActive:true},false],[{isTreePerched:true},true]]) {
            const { boss, player, step } = setup();
            Object.assign(player, flags);
            boss.enter('scan');
            step(2);
            assert.equal(boss.reveal > 0, seen);
        }
    });

    it('lets a jumping cat clear an EMP and hits a grounded cat only once', () => {
        for (const jumpHeight of [0,0.65]) {
            const { boss, player, step } = setup();
            player.jumpHeight = jumpHeight;
            boss.enter('emp');
            step(3);
            assert.equal(player.stamina, jumpHeight ? 100 : 75);
            assert.equal(player.empLeft || 0, jumpHeight ? 0 : 2.5);
        }
    });

    it('releases rescued rats and only powers up after a completed collection', () => {
        for (const rescue of ['cat','guard','none']) {
            const { boss, cat, step } = setup();
            const rat = { ratModel: {}, ratContainer: { position: { ...boss.pos } } };
            boss.index = 2;
            boss.target(cat, [rat], { x: 0, z: 0 });
            assert.equal(rat.isAbducted, true);
            if (rescue === 'cat') Object.assign(cat, boss.pos);
            if (rescue === 'guard') boss.rescued = true;
            const taken = [];
            step(3.7, [rat], victim => taken.push(victim));
            assert.equal(taken.length, rescue === 'none' ? 1 : 0);
            assert.equal(boss.boost > 0, rescue === 'none');
            if (rescue !== 'none') assert.equal(rat.isAbducted, false);
        }
    });

    it('gives up and leaves if the cat stays hidden for twenty seconds', () => {
        const { player, step } = setup();
        player.bushCoverActive = true;
        player.isMoving = false;
        assert.equal(SEARCH_GIVE_UP, 20);
        assert.equal(step(SEARCH_GIVE_UP - 1), undefined);
        assert.equal(step(2), 'giveup');
    });

    it('keeps hunting while the cat is still in the open', () => {
        const { step } = setup();
        assert.equal(step(8), undefined);
    });
});

describe('Garden contact', () => {
    const pot = { kind: 1, x: 0, z: 0, radius: 0.3, height: 0.5 };

    it('scales the stone footprint and lets jumps clear the exposed part', () => {
        const rock = { kind: 0, x: 0, z: 0, size: 2, stretch: 0.5, sink: 0.75 };
        setPropBounds(rock, { radius: 0.2, height: 1 });
        assert.equal(rock.height, 0.25);
        assert.ok(rock.radius > 0 && rock.radius < 0.4);
        const pos = { x: 0, z: 0 };
        assert.equal(resolveGardenContact(pos, 0.2, [rock], 0.25), false);
        assert.equal(resolveGardenContact(pos, 0.2, [rock]), true);
        assert.equal(pos.x, rock.radius + 0.2);
    });

    it('stops a fast step on the entry side and frees space during UFO lifts', () => {
        const pos = { x: -0.1, z: 0 };
        assert.ok(resolveGardenContact(pos, 0.2, [pot], 0, 0.6, 0));
        assert.equal(pos.x, 0.5);
        pos.x = 0;
        for (const p of [{ ...pot, used: true }, { ...pot, lifting: true }, { kind: 2, x: 0, z: 0 }]) {
            assert.equal(resolveGardenContact(pos, 0.2, [p]), false);
        }
    });

    it('rolls once per visit, even on a miss, and spaces out remarks', () => {
        let rolls = 0;
        const remarks = createGardenRemarks(() => ++rolls === 1 ? 0.5 : 0);
        const visit = (x, dt = 1) => remarks.approach({ x, z: 0 }, [pot], dt);
        assert.equal(visit(1), undefined);
        assert.equal(visit(1, 40), undefined);
        assert.equal(rolls, 1);
        visit(3);
        const first = visit(1);
        assert.match(first, /flowerpot/);
        visit(3);
        assert.equal(visit(1), undefined);
        visit(3, 30);
        const second = visit(1);
        assert.ok(second && second !== first);
    });
});

describe('Rat social behaviour', () => {
    function roster() {
        return Array.from({ length: 24 }, (_, i) => ({
            kind: i < 3 ? 'scout' : i < 6 ? 'pouncer' : 'dumb',
            state: 'IDLE', worldTime: 0, ratModel: {}, ratContainer: new THREE.Group(),
            kindConfig: { turnSpeed: 1 }, collisionSphere: new THREE.Sphere(),
            targetDestination: new THREE.Vector3(), headingYaw: 0,
            rotateTowards() {}, hideChat() {}, showChatBubble() {},
            beginFlee() { this.isEscaping = true; }
        }));
    }

    it('caps chats at four and a quarter of the population, then sends members apart', () => {
        const rats = roster();
        try {
            for (let i = 0; i < 5; i++) updateRatConversations(rats,0.05);
            const members = rats.filter(r => r.conversationId);
            assert.equal(members.length,6);
            assert.equal(members.filter(r => r.conversationId === members[0].conversationId).length,4);
            updateRatConversations(rats,5);
            assert.ok(members.every(r => !r.conversationId && r.nextChatAt >= 15 && r.nextChatAt <= 25));
            assert.ok(members[0].targetDestination.distanceTo(members[1].targetDestination) > 1);
        } finally { resetConversations(); }
    });

    it('unlocks faster invitations, two guards, then shorter waits and secluded sites', () => {
        assert.ok(ritualTactics(10).invite < ritualTactics(9).invite);
        assert.equal(ritualTactics(19).guards,0);
        assert.equal(ritualTactics(20).guards,2);
        assert.equal(ritualTactics(30).secluded,true);
        assert.ok(ritualTactics(30).interval < ritualTactics(29).interval);
    });

    function scenario() {
        const ritual = createRatRitual(() => 0.25);
        const context = { rats:roster(), catches:20, visible:false, cat:new THREE.Vector3(-25,0,0),
            world:{trees:[],bushes:[],puddles:[]}, props:[], whistle() {}, progress:0 };
        return { ritual, context };
    }

    it('requires actual arrivals and scatters the group when the leader is pinned', () => {
        const { ritual, context } = scenario();
        for (let i=0;i<1800;i++) ritual.update(0.05,context);
        assert.equal(ritual.current,null);
        let council;
        for (let i=0;i<1000 && !council;i++) council = ritual.update(0.05,context);
        assert.ok(council.count >= 11);
        const { members, leader } = ritual.current;
        assert.equal(leader.kind,'scout');
        assert.ok(members.length <= 14);
        assert.equal(members.filter(r => r.ritualRole === 'guard').length,2);
        assert.ok(members.every(r => r.ratContainer.position.x > 1));
        leader.isPinned = true;
        context.progress = 0.5;
        assert.equal(ritual.update(0.05,context),null);
        assert.ok(members.every(r => !r.ritualRole && (r === leader || r.isEscaping)));
        assert.equal(ritual.current,null);
    });

    it('warns once on an exposed approach and drains when the circle loses members', () => {
        const { ritual, context } = scenario();
        const visit = visitSchedule();
        ritual.reset(0);
        let alerts = 0;
        context.whistle = () => alerts++;
        function step() {
            const council = ritual.update(0.05,context);
            visit(0.05,'zen',0,council);
            context.progress = visit.progress;
        }
        for (let i=0;i<700 && context.progress < 0.4;i++) step();
        assert.ok(context.progress >= 0.4);
        const { center, members, leader } = ritual.current;
        context.cat.copy(center);
        step();
        assert.equal(alerts,0);
        context.visible = true;
        step();
        step();
        assert.equal(alerts,1);
        const before = context.progress;
        for (const r of members) if (r !== leader && r.kind !== 'pouncer') r.isPinned = true;
        step();
        assert.ok(context.progress > 0 && context.progress < before);
        for (let i=0;i<100;i++) step();
        assert.equal(ritual.current,null);
        assert.equal(context.progress,0);
    });

    it('scatters after a misfire, promises a retry and respects the retry delay', () => {
        const { ritual, context } = scenario();
        ritual.reset(0);
        for (let i=0;i<700;i++) if (ritual.update(0.05,context)) break;
        const { leader, members } = ritual.current;
        let line;
        leader.showChatBubble = s => { line = s; };
        ritual.misfire(context.catches);
        assert.match(line,/try again/i);
        assert.ok(members.every(r => !r.ritualRole && r.isEscaping));
        for (const rat of members) rat.isEscaping = false;
        ritual.update(59,context);
        assert.equal(ritual.current,null);
        ritual.update(9,context);
        assert.ok(ritual.current);
    });

    it('abandons a gathering after 35 seconds if too few rats can arrive', () => {
        const { ritual, context } = scenario();
        ritual.reset(0);
        ritual.update(0.05,context);
        assert.ok(ritual.current);
        for (const r of context.rats) if (!r.ritualRole) r.isPinned = true;
        for (let i=0;i<710;i++) ritual.update(0.05,context);
        assert.equal(ritual.current,null);
        assert.ok(context.rats.every(r => !r.ritualRole));
    });
});

describe('Controller input', () => {
    const device = index => ({id:'USB gamepad',index,buttons:Array(16).fill(0),axes:[0,0,0,0]});

    it('reads standard buttons, paired digital axes and all four generic hat directions', () => {
        const pad = device(0);
        pad.buttons[13] = {pressed:true};
        assert.deepEqual(readDpad(pad), [0,1]);
        pad.buttons[13] = 0;
        pad.axes.push(0,0,-1,0);
        assert.deepEqual(readDpad(pad), [-1,0]);
        pad.axes.push(0,0);
        for (const [hat,x,y] of [[0,0,0],[3.28,0,0],[-1,0,-1],[-3/7,1,0],[1/7,0,1],[5/7,-1,0]]) {
            pad.axes[9] = hat;
            assert.deepEqual(readDpad(pad), [x,y]);
        }
        pad.mapping='standard';
        assert.deepEqual(readDpad(pad), [0,0]);
    });

    it('keeps the active controller on release and falls back on unplug', () => {
        const pick = createPadSelector();
        const a = device(0), b = device(1);
        assert.equal(pick([a,b]),a);
        b.buttons[0]=1;
        assert.equal(pick([a,b]),b);
        b.buttons[0]=0;
        assert.equal(pick([a,b]),b);
        a.axes[1]=1;
        assert.equal(pick([a,b]),a);
        assert.equal(pick([null,b]),b);
        assert.equal(pick([]),null);
    });

    it('recognizes a full press after a lighter analog calibration', () => {
        const pad = device(0);
        const binding = {axis:1,value:-.65,rest:0};
        pad.axes[1]=-1;
        assert.equal(matchesControl(pad,binding),true);
        pad.axes[1]=1;
        assert.equal(matchesControl(pad,binding),false);
    });
});

describe('Menu highlights', () => {
    it('tracks new unlocks across reloads and acknowledges each section independently', () => {
        const db = new Map();
        const storage = { getItem: key => db.get(key) ?? null, setItem: (key, value) => db.set(key, value) };
        const previous = ['hunt', 'award:first-bite'];
        const current = [...previous, 'zen', 'award:dog-can-wait', 'coat:orange', 'hat:fisher'];
        let menu = createMenuHighlights(previous, storage);
        assert.deepEqual(menu.pending(previous), []);
        menu = createMenuHighlights(current, storage);
        assert.deepEqual(menu.pending(current), current.slice(2));
        menu.acknowledge(['coat:orange', 'hat:fisher']);
        menu = createMenuHighlights(current, storage);
        assert.deepEqual(menu.pending(current), ['zen', 'award:dog-can-wait']);
        assert.deepEqual(menu.pending(['coat:orange', 'coat:white']), ['coat:white']);
    });

    it('remembers Hunt was played even when storage is blocked for this session', () => {
        const menu = createMenuHighlights([], { getItem() { throw Error('private'); } });
        assert.deepEqual(menu.pending(['hunt']), ['hunt']);
        menu.acknowledge(['hunt']);
        assert.deepEqual(menu.pending(['hunt']), []);
    });
});

describe('Hunter’s Handbook', () => {
    function storage(initial = {}) {
        return {
            getItem: key => initial[key] ?? null,
            setItem: (key, value) => { initial[key] = value; }
        };
    }

    it('lets veterans skip and resume after reloading without granting chapters', () => {
        const db = storage();
        const book = trainingProgress(db);
        book.pass(0);
        book.skip();
        const resumed = trainingProgress(db);
        assert.equal(resumed.unlocked, true);
        assert.equal(resumed.done, 1);
        assert.equal(resumed.pass(7), false);
        assert.equal(resumed.pass(1), true);
        assert.equal(trainingProgress(db).unlocked, true);
    });

    it('requires all eight chapters in order and preserves progress on replay and reload', () => {
        const db = storage();
        let book = trainingProgress(db);
        assert.equal(chapters.length, 8);
        assert.equal(book.pass(4), false);
        for (let i = 0; i < chapters.length; i++) {
            assert.equal(book.unlocked, false);
            assert.equal(book.pass(i), true);
            assert.equal(book.pass(i), false);
            book = trainingProgress(db);
            assert.equal(book.done, i + 1);
        }
        assert.equal(book.unlocked, true);
        assert.equal(book.pass(0), false);
        assert.equal(book.pass(8), false);
        assert.equal(trainingProgress(db).done, 8);
    });

    it('keeps access for returning hunters without marking tutorials complete', () => {
        for (const initial of [
            {'catrat-achievements': '{"catches":1}'},
            {'catrat-zen-unlocked': '1'}
        ]) {
            const db = storage(initial);
            assert.equal(trainingProgress(db).done, 0);
            assert.equal(trainingProgress(db).unlocked, true);
        }
    });

    it('handles unavailable or malformed browser storage', () => {
        for (const db of [undefined, storage({'catrat-training-v1': '{'})]) {
            const book = trainingProgress(db);
            assert.equal(book.unlocked, false);
            assert.equal(book.pass(0), true);
            assert.equal(book.done, 1);
        }
    });
});

describe('Puddle waves', () => {
    it('accumulates slow steps, ignores standing still and reuses four slots', () => {
        const slots = Array.from({length:4},()=>new Vector4(0,0,-10,0));
        const water = {ripples:{value:slots}};
        const puddle = {x:0,z:0,radius:2,mesh:{material:{userData:{water}}}};
        const waves = new PuddleWaveSystem(null,[puddle],null,[]);
        const cat = {};
        for(let frame=0;frame<=90;frame++){
            waves.time=frame/60;
            waves.trackEntity(cat,{x:frame*.01,z:0},true,1);
        }
        assert.equal(slots.length,4);
        assert.ok(slots.every(s=>s.z>0));
        const times = slots.map(s=>s.z);
        waves.time=3;
        waves.trackEntity(cat,{x:.9,z:0},false,1);
        assert.deepEqual(slots.map(s=>s.z),times);
        waves.trackEntity(cat,{x:3,z:0},true,1);
        assert.equal(waves.tracked.has(cat),false);
    });
});

describe('Backyard events', () => {
    it('reserves a free dumb rat for gold without interrupting encounters', () => {
        const rat = { kind:'dumb', ratModel:{} };
        assert.ok(canTurnGold(rat));
        for (const field of ['isPinned','isConsumed','isAbducted','ritualRole','wizardHold','isBeingEscorted']) {
            assert.equal(canTurnGold({...rat,[field]:true}),false);
        }
        assert.equal(canTurnGold({...rat,kind:'scout'}),false);
    });
    it('allows quiet steps near the sleeping dog but wakes it on contact or loud movement', () => {
        assert.equal(wakesDog(24,2),false);
        assert.equal(wakesDog(8,1),true);
        assert.equal(wakesDog(48,4),true);
        assert.equal(wakesDog(48,6),false);
        assert.equal(wakesDog(96,11),true);
        assert.equal(wakesDog(96,13),false);
    });
    it('aligns guard detection with beam heading, aperture and range', () => {
        assert.ok(inBeam(0,4,0));
        assert.ok(inBeam(4,0,Math.PI/2));
        assert.ok(!inBeam(0,-4,0));
        assert.ok(!inBeam(2,3,0));
        assert.ok(!inBeam(0,5,0));
    });
});

describe('Cave music and language', () => {
    it('picks one of the two cave tracks from a random roll', async () => {
        const { pickCaveTrack } = await import('../src/systems/caveTrack.js');
        assert.equal(pickCaveTrack(() => 0.1), 0);
        assert.equal(pickCaveTrack(() => 0.9), 1);
    });
    it('translates the main menu into English, Myanmar, and Japanese', async () => {
        const { setLanguage, t } = await import('../src/i18n/index.js');
        await setLanguage('en');
        assert.equal(t('menu.hunt'), 'Hunt');
        await setLanguage('my');
        assert.equal(t('menu.hunt'), 'အမဲလိုက်');
        await setLanguage('ja');
        assert.equal(t('menu.hunt'), 'ハント');
        await setLanguage('en');
    });
    it('keeps English, Myanmar, and Japanese dictionaries in sync', async () => {
        const en = { ...(await import('../src/i18n/en.js')).default, ...(await import('../src/i18n/dialog-en.js')).default };
        const my = { ...(await import('../src/i18n/my.js')).default, ...(await import('../src/i18n/dialog-my.js')).default };
        const ja = { ...(await import('../src/i18n/ja.js')).default, ...(await import('../src/i18n/dialog-ja.js')).default };
        assert.deepEqual(Object.keys(my).sort(), Object.keys(en).sort());
        assert.deepEqual(Object.keys(ja).sort(), Object.keys(en).sort());
    });
    it('translates spoken dialogs into Myanmar and Japanese', async () => {
        const { setLanguage, t } = await import('../src/i18n/index.js');
        await setLanguage('en');
        assert.equal(t('dlg.cat.dogComing'), 'The dog is out! Who let the dog out?!');
        assert.equal(t('dlg.zen.0'), 'You found the portal. It was hard to miss.');
        await setLanguage('my');
        assert.equal(t('dlg.cat.dogComing'), 'ခွေး ထွက်လာပြီ! ခွေးကို ဘယ်သူ လွှတ်လိုက်တာလဲ!');
        assert.equal(t('dlg.zen.0'), 'ပေါ်တယ်ကို မင်း တွေ့ပြီ။ မမြင်မိဖို့ ခက်တာကိုး။');
        await setLanguage('ja');
        assert.equal(t('dlg.cat.dogComing'), '犬が出てきた！誰が犬を出したんだ！？');
        assert.equal(t('dlg.zen.0'), 'ポータルを見つけたね。まあ、目立つからね。');
        await setLanguage('en');
    });
    it('translates tutorial lessons into Myanmar and Japanese', async () => {
        const { setLanguage, t } = await import('../src/i18n/index.js');
        await setLanguage('en');
        assert.equal(t('train.complete'), 'Chapter complete!');
        assert.equal(t('train.task.0.0'), 'Turn the camera');
        await setLanguage('my');
        assert.equal(t('train.complete'), 'အခန်း ပြီးမြောက်ပြီ။');
        assert.equal(t('train.task.0.0'), 'ကင်မရာ လှည့်ပါ');
        assert.equal(t('train.guide.dumb.0'), 'အပြစ်မဲ့ဟန်ဆောင်နေသော ကြွက်ကို မြင်လား။ ငါ တစ်ခါ လိမ်ခံခဲ့ရတယ်။');
        await setLanguage('ja');
        assert.equal(t('train.complete'), '章クリア！');
        assert.equal(t('train.task.0.0'), 'カメラを回す');
        assert.equal(t('train.guide.timing.2'), '外すとネズミは逃げる。三秒は捕まえられない。');
        await setLanguage('en');
    });
});

import { Heist, guardKind } from '../src/game/heist.js';
import { heistProgress, heistClockText, tiers, heistMarks, clear, entry, obstacle, pushOut, vault, dist } from '../src/game/heistRules.js';

describe('Cheese Heist',()=>{
    function start(){
        const game=new Heist();
        game.reset();
        return game;
    }
    it('uses all three guard models and matches the whistling scouts on every tier',()=>{
        const game=new Heist();
        for(let level=0;level<tiers.length;level++){
            game.reset(level);
            const kinds=game.guards.map((g,i)=>guardKind(i,level));
            assert.deepEqual(new Set(kinds),new Set(['dumb','scout','pouncer']));
            game.guards.forEach((guard,i)=>assert.equal(guard.scout,kinds[i]==='scout'));
        }
    });
    function deliver(game){
        for(const wheel of game.cheeses){
            game.update(.01,{...wheel});
            assert.equal(game.carry,wheel);
            game.update(.01,{...entry});
        }
    }
    it('uses solid cover for movement and sight including rotated crates',()=>{
        for(const yaw of [0,Math.PI/6,Math.PI/2]){
            const crate=obstacle(0,0,1,1,yaw);
            const p={x:0,z:.1};
            pushOut(p,[crate]);
            assert.ok(Math.hypot(p.x,p.z)>=.819);
            assert.equal(clear({x:-2,z:0},{x:2,z:0},[crate]),false);
            assert.equal(clear({x:-2,z:2},{x:2,z:2},[crate]),true);
        }
    });
    it('keeps the gold locked until three separate deliveries and permits a safe escape',()=>{
        const g=start();
        assert.equal(clear({x:0,z:-3},vault,g.boxes),false);
        deliver(g);
        assert.equal(g.bank,3);
        assert.equal(clear({x:0,z:-3},vault,g.boxes),true);
        g.use({...entry});
        assert.equal(g.update(.01,{...entry}),'won');
    });
    it('closes the shortcut during lockdown and resets for a fresh attempt',()=>{
        const g=start();
        deliver(g);
        // Isolate the timed shutter from randomized patrols during the wait.
        g.guards=[];
        g.update(.01,{...vault});
        assert.ok(g.lockdown && g.time<=24);
        for(let i=0;i<54;i++)g.update(.05,{...vault});
        assert.equal(g.boxes.find(b=>b.type==='shutter').open,false);
        assert.equal(g.update(.01,{...entry}),'won');
        assert.equal(g.bank,4);
        g.reset(0);
        assert.equal(g.bank,0);
        assert.equal(g.guards.length,3);
        assert.equal(g.lockdown,false);
        g.time=.01;
        assert.equal(g.update(.03,{...entry}),'lost');
    });
    it('lets a guard investigate a bottle and the cat use the paired vents',()=>{
        const g=start();
        const p={...g.bottles[0]};
        Object.assign(g.guards[0],{x:-5,z:5});
        g.update(.01,p);g.use(p);
        assert.ok(g.guards.some(guard=>guard.search>0));
        Object.assign(p,g.vents[0]);g.update(.01,p);
        const trip=g.use(p);
        assert.equal(trip.from,g.vents[0]);
        assert.equal(trip.to,g.vents[1]);
        assert.ok(dist(p,g.vents[0])<.01);
        g.finishVent(p,trip.to);
        assert.ok(dist(p,g.vents[1])<.01);
    });
});

it('allows a continuous route around crates and through the vault after lockdown',()=>{
    const g=new Heist();
    g.reset(1,()=>.99);
    g.guards=[];
    const p={...entry};
    function walk(x,z){
        for(let i=0;i<300 && dist(p,{x,z})>.06;i++){
            const length=dist(p,{x,z});
            p.x+=(x-p.x)*.06/length;
            p.z+=(z-p.z)*.06/length;
            g.update(.03,p,false,false,true);
        }
        assert.ok(dist(p,{x,z})<.07);
    }
    // Pick up the near wheel before walking past its bay to the rear.
    for(const wheel of [...g.cheeses].sort((a,b)=>b.z-a.z)){
        const side=Math.sign(wheel.x);
        const path=[[7.5,6.55],[7.5,4.1]];
        if(wheel.z<0)path.push([5.8,4.1],[5.8,-5.4],[7.75,-5.4]);
        for(const [x,z] of path)walk(side*x,z);
        walk(wheel.x,wheel.z);
        for(const [x,z] of path.reverse())walk(side*x,z);
        walk(0,6.55);
    }
    assert.equal(g.bank,3);
    walk(0,-6.4);
    assert.ok(g.lockdown);
    walk(0,0);
    walk(3.3,0);
    walk(3.3,3.45);
    walk(0,3.45);
    walk(0,6.55);
    assert.equal(g.bank,4);
});

it('awards Zen marks only for successful escapes and records deliveries independently of lockdown',()=>{
    assert.equal(tiers.length,2);
    assert.equal(heistMarks('lost',3),0);
    assert.equal(heistMarks('won',3),500);
    assert.equal(heistMarks('won',4),1000);
    const g=new Heist();g.reset();g.guards=[];
    for(const c of [...g.cheeses,g.gold]){
        g.update(1,{...c});g.update(1,{...entry});
    }
    assert.deepEqual(g.deliveryTimes,[2,4,6,8]);
});

it('keeps loot, vents and the lockdown route reachable across shuffled warehouses',()=>{
    let seed=279;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    const maps=new Set(),vents=new Set(),cheeses=new Set();
    for(let n=0;n<40;n++){
        const g=new Heist();g.reset(n%2,random);
        maps.add(JSON.stringify(g.boxes));vents.add(JSON.stringify(g.vents));cheeses.add(JSON.stringify(g.cheeses));
        for(const locked of [false,true]){
            g.changeDoor('gate',locked);g.changeDoor('shutter',!locked);
            const seen=new Set(),queue=[{x:0,z:6.5}];
            for(const p of queue){
                for(const [dx,dz] of [[.25,0],[-.25,0],[0,.25],[0,-.25]]){
                    const q={x:p.x+dx,z:p.z+dz};
                    const key=q.x*1000+q.z;
                    if(seen.has(key))continue;
                    seen.add(key);
                    if(clear(p,q,g.boxes,.32))queue.push(q);
                }
            }
            for(const point of [...g.vents,...g.cheeses,...(locked?[vault]:[])]){
                assert.ok(queue.some(p=>dist(p,point)<.25));
            }
        }
    }
    for(const variants of [maps,vents,cheeses])assert.ok(variants.size>3);
});

it('tracks three consecutive unspotted heists across both difficulties',()=>{
    const clean={level:0,bank:3,alarm:0};
    const first=heistProgress(0,'won',clean);
    assert.deepEqual(first.awards,['cheese-runner','getaway']);
    const second=heistProgress(first.streak,'won',{...clean,level:1});
    assert.equal(second.streak,2);
    assert.ok(second.awards.includes('silent-paws'));
    const third=heistProgress(second.streak,'won',{...clean,bank:4});
    assert.equal(third.streak,3);
    assert.ok(third.awards.includes('vault-ghost'));
    assert.ok(third.awards.includes('gold-thief'));
    assert.equal(heistProgress(2,'lost',clean).streak,0);
    assert.equal(heistProgress(2,'won',{...clean,alarm:1}).streak,0);
    assert.equal(heistProgress(2,'lost',{...clean,bank:3}).awards.includes('gold-thief'),false);
});

it('a confirmed sighting drops the carried wheel at the detection point for recovery',()=>{
    const game=new Heist();game.reset();
    const p={...game.cheeses[0]};
    game.update(.01,p);
    assert.equal(game.carry,game.cheeses[0]);
    Object.assign(p,{x:0,z:3});
    Object.assign(game.guards[0],{x:p.x,z:p.z,suspicion:1});
    game.update(.01,p);
    assert.equal(game.alarm,1);
    assert.equal(game.carry,null);
    assert.deepEqual(game.cheeses[0],{x:p.x,z:p.z,taken:false});
    game.update(.01,{...entry});
    assert.equal(game.alarm,1);
    game.update(.01,p);
    assert.equal(game.carry,game.cheeses[0]);
    game.update(.01,{...entry});
    assert.equal(game.bank,1);
});

it('ticks once per displayed second from ten down to zero and resets on replay',()=>{
    const game=new Heist();
    game.reset();
    game.time=11.1;
    const ticks=[];
    for(let frame=0;frame<700;frame++){
        game.update(1/60,{...entry});
        if(game.tick!==null)ticks.push(game.tick);
    }
    assert.deepEqual(ticks,[10,9,8,7,6,5,4,3,2,1,0]);
    game.reset();
    assert.equal(game.tick,null);
    assert.equal(game.guards.length,4);
    assert.equal(game.strikes,4);
    assert.equal(game.time,150);
    game.reset(0);
    assert.equal(game.time,180);
    assert.deepEqual([180,150,59.5,10,0].map(heistClockText),['3:00','2:30','1:00','0:10','0:00']);
});

it('creaks on noisy boards, never on dirt, while stationary or while sneaking',()=>{
    const game=new Heist();game.reset();game.guards=[];
    const plank={x:0,z:3};
    game.update(.01,plank,true,false,true);
    assert.equal(game.creak,false);
    game.update(.01,plank,false,false,false);
    assert.equal(game.creak,false);
    game.update(.01,plank,false,false,true);
    assert.equal(game.creak,true);
    game.update(.01,plank,false,false,true);
    assert.equal(game.creak,false);
    game.update(1,{x:3,z:3},false,true,true);
    assert.equal(game.creak,false);
});

function chattingGuards(){
    const game=new Heist();
    game.reset(1);
    game.boxes=[];
    game.guards.forEach((g,i)=>Object.assign(g,{x:i-1,z:3}));
    game.guards[1].x=8;
    game.guards[3].search=2;
    game.guards[3].last={x:2,z:3};
    game.nextChat=0;
    game.update(.01,{...entry});
    assert.deepEqual(new Set(game.chat.pair),new Set([game.guards[0],game.guards[2]]));
    return game;
}

it('two idle guards stop scanning for the exchange and resume after the reply',()=>{
    const game=chattingGuards();
    const pair=game.chat.pair;
    for(let i=0;i<23;i++)game.update(.1,{x:0,z:3});
    assert.equal(game.alarm,0);
    assert.ok(pair.every(g=>g.suspicion===0 && g.z===3));
    game.update(.11,{x:0,z:3});
    assert.equal(game.chat,null);
    assert.ok(pair.some(g=>g.suspicion>0));
});

it('noise interrupts chatting guards and lockdown prevents new chats',()=>{
    const game=chattingGuards();
    game.alert({x:-1,z:3},1,2);
    game.update(.01,{...entry});
    assert.equal(game.chat,null);
    game.lockdown=true;
    game.nextChat=0;
    for(const g of game.guards)g.search=0;
    game.update(.01,{...entry});
    assert.equal(game.chat,null);
});

it('guards alternate lines and exhaust the conversation pool before repeating',()=>{
    const game=chattingGuards();
    const exchanges=new Set();
    for(let i=0;i<12;i++){
        assert.equal(game.chatTurn,0);
        exchanges.add(game.chat.exchange);
        game.elapsed+=1.3;
        assert.equal(game.chatTurn,1);
        game.elapsed+=1.2;
        game.updateChat();
        game.elapsed+=10;
        game.updateChat();
    }
    assert.equal(exchanges.size,12);
});

it('dropped gold stays recoverable through shutter closure without restarting lockdown',()=>{
    const game=new Heist();game.reset();
    for(const wheel of game.cheeses){
        game.update(.01,{...wheel});
        game.update(.01,{...entry});
    }
    game.update(.01,{...vault});
    const spot={x:0,z:1.45};
    Object.assign(game.guards[0],{...spot,suspicion:1});
    assert.equal(game.update(.01,spot),null);
    assert.equal(game.carry,null);
    assert.deepEqual(game.gold,{...spot,gold:true,taken:false});
    game.guards=[];
    game.update(3,{...entry});
    assert.equal(game.action,null);
    assert.notEqual(game.gold.z,spot.z);
    const remaining=game.time;
    game.update(.01,{...game.gold});
    assert.equal(game.carry,game.gold);
    assert.ok(game.closeIn<=0 && game.time<remaining);
    assert.equal(game.update(.01,{...entry}),'won');
    assert.equal(game.bank,4);
});

it('burrows get a check every two outdoor minutes, even after a delayed spawn',()=>{
    const tick=burrowSchedule(()=>0);
    let openings=0;
    const spawn=()=>++openings;
    tick(119,true,spawn);
    assert.equal(openings,0);
    tick(1,false,spawn);
    assert.equal(openings,0);
    tick(10,true,spawn);
    assert.equal(openings,1);
    tick(109,true,spawn);
    assert.equal(openings,1);
    tick(1,true,spawn);
    assert.equal(openings,2);
});

it('burrow odds start even, climb after each miss and reset after an opening',()=>{
    assert.deepEqual([0,1,2,3,9].map(n=>Math.round(burrowChance(n)*100)),[50,70,90,100,100]);
    const rolls=[.6,.75,.95,.99,.55];
    const tick=burrowSchedule(()=>rolls.shift());
    let openings=0;
    const counts=[];
    for(let i=0;i<5;i++){tick(120,true,()=>++openings);counts.push(openings);}
    assert.deepEqual(counts,[0,0,0,1,1]);
});

it('burrows are random, but never the same one twice in a row',()=>{
    const orders=new Set();
    for(let run=0;run<40;run++){
        let last=-1;const seen=[];
        for(let i=0;i<8;i++){const next=pickBurrow(last);assert.ok([0,1,2,3,4].includes(next)&&next!==last);seen.push(last=next);}
        orders.add(seen.join(''));
    }
    assert.ok(orders.size>20);
});

it('a blocked burrow location retries after three seconds without rolling again',()=>{
    let rolls=0,attempts=0;
    const tick=burrowSchedule(()=>{rolls++;return 0;});
    const spawn=()=>++attempts>1;
    tick(120,true,spawn);
    tick(2,true,spawn);
    assert.equal(attempts,1);
    tick(1,true,spawn);
    tick(5,true,spawn);
    assert.equal(attempts,2);
    assert.equal(rolls,1);
});

describe('Rat Fight Club',()=>{
    const seeded=()=>{let s=7;return ()=>(s=(s*16807)%2147483647)/2147483647;};
    function bout(round){
        const fight=new Fight(seeded()),cat={x:0,z:2.4};
        fight.startRound(round);
        fight.hazard=null;
        for(let i=0;i<200;i++)fight.update(1/60,cat);
        return {fight,cat};
    }
    function until(fight,cat,test,seconds=20){
        for(let i=0;i<seconds*60;i++){
            if(test())return true;
            fight.update(1/60,cat);
        }
        return false;
    }

    it('never counts survived time or landed hits as progress',()=>{
        const {fight,cat}=bout(0);
        for(let i=0;i<120*60;i++){fight.hearts=MAX_HEARTS;fight.update(1/60,cat);}
        assert.ok(fight.hits>10);
        assert.equal(fight.kos,0);
        assert.equal(fight.phase,'fight');
    });
    it('ends the run when the hearts are gone',()=>{
        const {fight,cat}=bout(0);
        assert.ok(until(fight,cat,()=>fight.phase==='lost',90));
        assert.equal(fight.hits,MAX_HEARTS);
        assert.equal(fight.kos,0);
    });
    it('a last-moment dodge slows time and opens the opponent for a stronger pounce',()=>{
        const {fight,cat}=bout(0),[foe]=fight.foes;
        assert.ok(until(fight,cat,()=>fight.impact(foe,cat)<.12));
        assert.ok(fight.dodge(cat));
        assert.equal(fight.perfects,1);
        assert.ok(fight.scale(1/60)<1/60);
        // Pressed too early, the pounce waits for the opening and then interrupts the dodge.
        assert.equal(fight.pounce(cat),false);
        assert.ok(until(fight,cat,()=>fight.act?.type==='pounce',2));
        assert.equal(fight.hits,0);
        until(fight,cat,()=>!fight.act,1);
        assert.equal(foe.hp,foe.def.hp-8);
    });
    it('an early dodge is not perfect',()=>{
        const {fight,cat}=bout(0),[foe]=fight.foes;
        assert.ok(until(fight,cat,()=>foe.state==='windup'));
        fight.dodge(cat,1,0);
        assert.equal(fight.perfects,0);
        assert.equal(fight.slow,0);
    });
    it('armor stops swipes until the Tank hits the wall',()=>{
        const {fight,cat}=bout(3),[foe]=fight.foes;
        cat.x=foe.x;cat.z=foe.z+.8;
        fight.swipe(cat);
        assert.equal(foe.hp,foe.def.hp);
        assert.equal(fight.pounce(cat),false);
        Object.assign(foe,{state:'strike',move:'charge',yaw:0,x:0,z:0,reach:12,travel:12});
        cat.x=4;cat.z=0;
        assert.ok(until(fight,cat,()=>foe.state==='open',3));
        assert.ok(fight.drain().some(event=>event.type==='crash'));
    });
    it('runs out of breath after three early dodges and recovers',()=>{
        const {fight,cat}=bout(0);
        fight.foes[0].wait=99;
        const spam=()=>{fight.dodge(cat,1,0);until(fight,cat,()=>!fight.cool,1);};
        for(let i=0;i<3;i++)spam();
        fight.drain();
        assert.equal(fight.dodge(cat,1,0),false);
        assert.ok(fight.drain().some(event=>event.type==='tired'));
        assert.ok(until(fight,cat,()=>fight.dodge(cat,1,0),3));
    });
    it('follows a cat that dodges the moment the warning turns red',()=>{
        let hits=0;
        for(let seed=1;seed<=30;seed++){
            let s=seed*7919;
            const fight=new Fight(()=>(s=(s*16807)%2147483647)/2147483647),cat={x:0,z:2.4};
            fight.startRound(0);
            const [foe]=fight.foes;
            fight.pick=()=>'lunge';
            until(fight,cat,()=>foe.state==='shake');
            fight.dodge(cat,1,0);
            until(fight,cat,()=>foe.state==='open',3);
            hits+=fight.hits;
        }
        assert.ok(hits>=20,`${hits} of 30 early dodges were punished`);
    });
    it('aim assist steps a swipe into range and bends a step toward the opponent',()=>{
        const {fight,cat}=bout(0),[foe]=fight.foes;
        Object.assign(cat,{x:0,z:0});
        Object.assign(foe,{x:0,z:1.6,state:'open',t:9,height:0,pushX:0,pushZ:0});
        fight.act=null;fight.swipeCool=0;
        const hp=foe.hp;
        fight.assist=0;fight.swipe(cat);
        assert.equal(foe.hp,hp);
        fight.swipeCool=0;fight.assist=1;fight.swipe(cat);
        assert.ok(foe.hp<hp);
        for(let i=0;i<10;i++)fight.update(1/60,cat);
        assert.ok(cat.z>.05);
        Object.assign(foe,{x:0,z:3,state:'stalk'});
        const walk=(assist,dx,dz)=>{const p={x:dx,z:dz};fight.assist=assist;fight.steer(p,{x:0,z:0});return Math.atan2(p.x,p.z);};
        assert.equal(walk(0,.05,.1),Math.atan2(.05,.1));
        assert.ok(Math.abs(walk(1,.05,.1))<.2);
        assert.equal(walk(1,.05,-.1),Math.atan2(.05,-.1));
        foe.state='shake';
        assert.equal(walk(1,.05,.1),Math.atan2(.05,.1));
    });
    it('sprinting drains stamina until the cat needs a second wind',()=>{
        const {fight,cat}=bout(0);
        fight.foes[0].wait=99;
        for(let i=0;i<6*60;i++)fight.sprint(1/60);
        assert.equal(fight.stamina,0);
        assert.ok(fight.winded);
        assert.equal(fight.dodge(cat),false);
        assert.ok(until(fight,cat,()=>!fight.winded,3));
        assert.ok(fight.stamina>=1);
    });
    it('charges no stamina for a perfect dodge',()=>{
        const {fight,cat}=bout(0),[foe]=fight.foes;
        assert.ok(until(fight,cat,()=>fight.impact(foe,cat)<.12));
        const before=fight.stamina;
        assert.ok(fight.dodge(cat));
        assert.equal(fight.stamina,before);
    });
    it('mixes moves without using one three times running',()=>{
        const {fight}=bout(5),[foe]=fight.foes,seen=new Set();
        let last=[];
        for(const health of [1,.5,.2]){
            foe.hp=foe.def.hp*health;
            for(let i=0;i<120;i++){
                const move=fight.pick(foe);
                assert.ok(!(last[0]===move&&last[1]===move));
                last=[move,last[0]];seen.add(move);
            }
        }
        assert.equal(seen.size,9);
    });
    it('a bluff cannot be dodged perfectly and a real strike follows',()=>{
        const {fight,cat}=bout(1),[foe]=fight.foes;
        fight.pick=()=>'feint';
        assert.ok(until(fight,cat,()=>foe.state==='shake'));
        assert.equal(fight.impact(foe,cat),Infinity);
        assert.ok(until(fight,cat,()=>foe.state==='strike',2));
        assert.ok(until(fight,cat,()=>fight.hits===1,2));
    });
    it('a slam reaches the whole ring but passes a dodging cat',()=>{
        for(const dodge of [false,true]){
            const {fight,cat}=bout(5),[foe]=fight.foes;
            fight.pick=()=>'slam';
            assert.ok(until(fight,cat,()=>foe.state==='strike'));
            if(dodge){
                until(fight,cat,()=>fight.impact(foe,cat)<.1,2);
                fight.dodge(cat);
            }
            until(fight,cat,()=>foe.state!=='strike',2);
            assert.equal(fight.hits,dodge?0:1);
        }
    });
    it('falling timber crushes a rat and one spectator reacts',()=>{
        const {fight,cat}=bout(3),[foe]=fight.foes,said=[];
        const chatter=fightChatter((who,key)=>said.push([who,key]),seeded());
        cat.x=-3;foe.x=3;foe.z=0;
        fight.blast(3,0,1,cat);
        for(const event of fight.drain())chatter.event(event,fight);
        assert.equal(foe.hp,foe.def.hp-3);
        assert.deepEqual(said.filter(([who])=>who==='crowd'),[['crowd','fight.caesar']]);
    });
    it('has text for every taunt and entrance',async()=>{
        const {default:text}=await import('../src/i18n/en.js');
        for(let i=0;i<FILM_SETS;i++)for(let j=0;j<3;j++)assert.ok(text[`fight.film.${i}.${j}`]);
        for(let i=0;i<DUEL_SETS;i++)for(let j=0;j<3;j++)assert.ok(text[`fight.duel.${i}.${j}`]);
        for(const [who,count] of Object.entries(TAUNTS))for(let i=0;i<count;i++)
            for(const part of who==='twins'?['.a','.b']:[''])assert.ok(text[`fight.taunt.${who}.${i}${part}`],who+i);
        for(let i=0;i<HURT_TAUNTS;i++)assert.ok(text['fight.hurtTaunt.'+i]);
        const next=shuffled(FILM_SETS,seeded()),drawn=Array.from({length:FILM_SETS},next);
        assert.equal(new Set(drawn).size,FILM_SETS);
        assert.notEqual(next(),drawn.at(-1));
    });
    it('shows every arena event once before repeating',()=>{
        const fight=new Fight(seeded()),seen=new Set();
        fight.startRound(0);
        assert.equal(fight.hazard,null);
        for(let i=0;i<HAZARDS.length;i++){fight.startRound(1);seen.add(fight.hazard.type);}
        assert.equal(seen.size,HAZARDS.length);
    });
    it('grants each achievement for the right moment',()=>{
        const won=(round,more)=>fightFeats({type:'cleared'},{round,hits:0,skipped:false,beatChampion:round===5,...more});
        assert.deepEqual(won(0),['opening-bell']);
        assert.deepEqual(won(1),[]);
        assert.deepEqual(won(4),['not-a-scratch']);
        assert.deepEqual(won(4,{hits:1}),[]);
        assert.deepEqual(won(5),['fries-included','twelve-times']);
        assert.deepEqual(won(5,{hits:1}),['fries-included']);
        assert.deepEqual(won(5,{skipped:true}),['fries-included']);
        assert.deepEqual(fightFeats({type:'hit',strong:true,counter:false},{}),[]);
        assert.deepEqual(fightFeats({type:'hit',strong:true,counter:true},{}),['counter-offer']);
    });
    it('never mentions Zen marks inside the arena',async()=>{
        for(const lang of ['en','ja','my']){
            const text=(await import(`../src/i18n/${lang}.js`)).default;
            for(const [key,value] of Object.entries(text))if(key.startsWith('fight.'))assert.doesNotMatch(value,/zen|marks|禅|マーク|ဇင်/i,lang+' '+key);
        }
    });
    it('pays for wins only and ignores Champion hits for the scarred coat',()=>{
        assert.deepEqual(PURSE,{won:1000,champion:2000,lost:0});
        assert.deepEqual(fightAwards({kos:4,tournamentHits:0,beatChampion:false}),{headband:false,scarred:false,belt:false});
        assert.deepEqual(fightAwards({kos:5,tournamentHits:1,beatChampion:false}),{headband:true,scarred:false,belt:false});
        assert.deepEqual(fightAwards({kos:6,tournamentHits:0,beatChampion:true}),{headband:true,scarred:true,belt:true});
    });
});

describe('adaptive resolution',()=>{
    const run=(screen,seconds,time)=>{for(let t=0;t<seconds;){const dt=time(screen.ratio);screen.frame(dt);t+=dt;}};
    it('stays sharp on a fast device',()=>{
        const screen=adaptiveResolution(2,()=>{});
        run(screen,60,()=>1/60);
        assert.equal(screen.ratio,2);
    });
    it('lowers the resolution until a slow device keeps up, then holds steady',()=>{
        let changes=0;
        const screen=adaptiveResolution(2,()=>changes++);
        const load=ratio=>Math.max(1/60,.0125*ratio*ratio);
        run(screen,40,load);
        assert.ok(screen.ratio<1.5 && screen.ratio>=.8);
        const settled=changes;
        run(screen,20,load);
        assert.ok(changes-settled<=1);
    });
    it('returns to full sharpness when a drop does not help',()=>{
        const screen=adaptiveResolution(1.5,()=>{});
        run(screen,60,()=>1/30);
        assert.equal(screen.ratio,1.5);
    });
    it('ignores loading hitches',()=>{
        const screen=adaptiveResolution(2,()=>{});
        for(let i=0;i<300;i++)screen.frame(.4);
        assert.equal(screen.ratio,2);
    });
});

describe('shared drawing',()=>{
    it('hides and restores one copy of an instanced plant',()=>{
        const plant=new THREE.Group(),leaf=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
        leaf.position.y=.5;plant.add(leaf);
        const places=[1,2,3].map(x=>new THREE.Matrix4().makeTranslation(x,0,0));
        const copies=instanceModel(plant,places),mesh=copies.children[0],at=new THREE.Matrix4();
        copies.setCopyVisible(1,false);
        mesh.getMatrixAt(1,at);assert.equal(at.elements[0],0);
        mesh.getMatrixAt(2,at);assert.equal(at.elements[12],3);
        copies.setCopyVisible(1,true);
        mesh.getMatrixAt(1,at);
        assert.deepEqual([at.elements[0],at.elements[12],at.elements[13]],[1,2,.5]);
    });
    it('draws only the copies in view, and brings back the ones that moved or were hidden',()=>{
        const plant=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
        const places=[[0,0,-5],[0,0,-30],[0,0,30],[80,0,-5]].map(p=>new THREE.Matrix4().makeTranslation(...p));
        const copies=instanceModel(plant,places,{far:plant.clone(),near:12}),[near,distant,shade]=copies.children;
        const view=new THREE.PerspectiveCamera(50,1,.1,200);view.updateMatrixWorld();
        copies.look(view);
        assert.deepEqual([near.count,distant.count,shade.count],[1,1,0]);
        shade.onBeforeShadow();assert.equal(shade.count,2);shade.onAfterShadow();assert.equal(shade.count,0);
        copies.setCopyVisible(0,false);copies.look(view);assert.equal(near.count,0);
        copies.setCopyVisible(0,true);copies.setCopyPlace(2,new THREE.Matrix4().makeTranslation(1,0,-6));copies.look(view);assert.equal(near.count,2);
        view.rotation.y=Math.PI;view.updateMatrixWorld();copies.look(view);assert.equal(near.count+distant.count,0);
    });
    it('keeps the number of lights in the yard the same whatever is lit',()=>{
        const scene=new THREE.Scene(),yard=createYardLamps(scene,2),count=()=>scene.children.filter(o=>o.isPointLight&&o.visible).length;
        const lamps=[1,2,3].map(x=>{const l=yard.add(0xffffff,5,2,x);l.position.set(x,0,0);return l;});
        yard.update(new THREE.Vector3());
        assert.equal(count(),2);assert.ok(yard.lights.every(l=>l.intensity>0));
        for(const l of lamps)l.intensity=0;
        yard.update(new THREE.Vector3());
        assert.equal(count(),2);assert.ok(yard.lights.every(l=>l.intensity===0));
    });
    it('merges parts by material without moving them',()=>{
        const parent=new THREE.Group(),chain=new THREE.Group(),gold=new THREE.MeshBasicMaterial(),red=new THREE.MeshBasicMaterial();
        parent.position.x=9;parent.add(chain);
        for(let i=0;i<4;i++){const link=new THREE.Mesh(new THREE.BoxGeometry(),i<3?gold:red);link.position.x=i;chain.add(link);}
        const before=new THREE.Box3().setFromObject(parent);
        mergeParts(chain);
        assert.equal(chain.children.length,2);
        const after=new THREE.Box3().setFromObject(parent);
        assert.deepEqual([after.min.x,after.max.x],[before.min.x,before.max.x]);
    });
});

it('reports only actual catches and elapsed time in Hunt results in every language',async()=>{
    for(const lang of ['en','ja','my']){
        const labels=(await import('../src/i18n/'+lang+'.js')).default;
        assert.deepEqual(labels['end.huntDetail'].match(/\{\w+\}/g).sort(),['{caught}','{time}']);
        assert.equal(labels['hunt.points'],undefined);
    }
});

describe('farm frights', () => {
    const run = (haunt, seconds, options) => {
        const events = [];
        for (let t = 0; t < seconds; t += 0.05) {
            const event = haunt.update(0.05, { calm: true, seen: false, dark: 1, gap: 5, ...options });
            if (event) events.push(event);
        }
        return events;
    };

    it('creeps closer only while nobody looks, then jumps out once', () => {
        const haunt = createHaunt(() => 0.2);
        haunt.reset('zen');
        assert.deepEqual(run(haunt, 60, { seen: true }), [], 'never leaves the post in plain view');
        assert.deepEqual(run(haunt, 0.1), ['step']);
        assert.deepEqual(run(haunt, 30, { seen: true }), [], 'frozen while watched');
        for (let i = 1; i < HAUNT_STEPS.length; i++) {
            while (haunt.distance !== HAUNT_STEPS[i]) run(haunt, 0.05);
        }
        assert.deepEqual(run(haunt, 5, { seen: true }), ['scare', 'home']);
        assert.deepEqual(run(haunt, 300), [], 'one fright a night');
        run(haunt, 1, { dark: 0 });
        assert.equal(run(haunt, 60)[0], 'step', 'the next night starts over');
    });

    it('stays put in daylight Zen, on a lucky Hunt and while the cat is busy', () => {
        const zen = createHaunt(() => 0);
        zen.reset('zen');
        assert.deepEqual(run(zen, 200, { dark: 0 }), []);
        const lucky = createHaunt(() => 0.9);
        lucky.reset('hunt');
        assert.deepEqual(run(lucky, 400, { dark: 0 }), []);
        const busy = createHaunt(() => 0);
        busy.reset('hunt');
        assert.deepEqual(run(busy, 200, { calm: false }), []);
        run(busy, 61);
        assert.equal(busy.state, 'stalk');
        assert.deepEqual(run(busy, 9, { calm: false }), ['home']);
    });

    it('hands the sky from the sun to a moon low enough to see', () => {
        assert.ok(sunHeight(0.18, 0.06) > 5);
        assert.ok(sunHeight(0.22, 1) < -3, 'the sun is down at night');
        for (let t = 0.5; t <= 0.88; t += 0.02) {
            const { height } = moonPath(t);
            assert.ok(height > 4 && height < 12, `moon at ${height} degrees`);
        }
        assert.ok(moonPath(0.4).height < 0 && moonPath(1).height < 0);
    });

    it('opens with the right question and never repeats a line twice in a row', () => {
        let last = entranceLine();
        assert.equal(last, 'Who let the dog out?');
        for (let i = 0; i < 40; i++) {
            const line = entranceLine();
            assert.notEqual(line, last);
            last = line;
        }
        assert.equal(DOG_ENTRANCE.length, 12);
    });
});

describe('naps and statues', () => {
    const makeDog = () => ({
        state: 'wander', tier: 0, model: {}, catchImmunity: 0, homebound: false, naps: 0,
        get napping() { return this.state === 'sleep'; },
        goHome() { this.homebound = true; this.naps++; },
        leaveNap() { this.state = 'wander'; this.homebound = false; }
    });

    it('lets several dogs take turns and never two at once', () => {
        const dogs = [makeDog(), makeDog(), makeDog()], naps = createDogNaps({}, () => 0.5), order = [];
        for (let t = 0; t < 900; t++) {
            const event = naps.update(1, { dogs });
            const away = dogs.filter((dog) => dog.homebound);
            assert.ok(away.length <= 1);
            if (event === 'leaves') { order.push(dogs.indexOf(away[0])); away[0].state = 'sleep'; away[0].left = 60; }
            for (const dog of dogs) if (dog.state === 'sleep' && --dog.left <= 0) dog.leaveNap();
        }
        assert.ok(order.length >= 9);
        order.forEach((dog, i) => assert.equal(dog, order[i % 3]));
        assert.equal(new Set(order.slice(0, 3)).size, 3);
    });

    it('does not send a chasing or furious dog to bed', () => {
        const dog = makeDog(), naps = createDogNaps({}, () => 0);
        dog.state = 'hunt';
        for (let t = 0; t < 200; t++) assert.equal(naps.update(1, { dogs: [dog] }), null);
        dog.state = 'wander'; dog.tier = 4;
        assert.equal(naps.update(1, { dogs: [dog] }), null);
        dog.tier = 0;
        assert.equal(naps.update(1, { dogs: [dog] }), 'leaves');
    });

    it('drops the scarecrow next to a cat statue for the rest of the night', () => {
        const haunt = createHaunt(() => 0.2), night = { calm: true, seen: false, dark: 1, gap: 9 };
        haunt.reset('zen');
        for (let t = 0; t < 40; t++) haunt.update(1, { ...night, statue: 2 });
        assert.equal(haunt.state, 'post', 'a statue is safe ground from the start');
        haunt.reset('zen');
        while (haunt.state === 'post') haunt.update(1, night);
        assert.equal(haunt.update(0.1, { ...night, statue: 6 }), null);
        assert.equal(haunt.update(0.1, { ...night, statue: 3 }), 'banish');
        assert.equal(haunt.update(2, night), 'home');
        for (let t = 0; t < 300; t++) assert.equal(haunt.update(1, night), null);
    });
});

import {createBestiary,CHAPTERS,PAGES,fighterPage,soldierPage,regularPage} from '../src/game/bestiary.js';
import en from '../src/i18n/en.js';
import ja from '../src/i18n/ja.js';
import my from '../src/i18n/my.js';

describe('what an escape with Pawl changes', () => {
    it('delays the next ritual, even late in a run', () => {
        const wait = delay => {
            const ritual = createRatRitual(() => 0.25), rats = [];
            ritual.reset(50);
            if (delay) ritual.postpone(delay);
            // With no free rats, the first attempt to gather ends the wait and retries every 4 seconds.
            let asked = 0;
            const probe = new Proxy(rats, { get(target, key) { if (key === 'filter') asked++; return Reflect.get(target, key); } });
            for (let t = 1; t < 400; t++) {
                ritual.update(1, { rats: probe, catches: 40, cat: { x: 0, z: 0 }, visible: false, world: {}, props: [] });
                if (asked) return t;
            }
        };
        assert.ok(wait(0) <= 50);
        assert.equal(wait(120), 170);
    });

    it('starts a damaged Harvester at its easiest phase and beats it in two hits', () => {
        const boss = new Harvester({ x: 0, z: 0 }, [{ x: 7, z: 0 }], () => {}, { damaged: true });
        assert.equal(boss.cores, 2);
        assert.equal(boss.phase, 0);
        boss.cores--;
        assert.equal(boss.phase, 1);
    });

    it('weakens the tractor beam without switching it off', () => {
        const capture = weakBeam => {
            const cat = { x: 1.2, z: 0 };
            const boss = new Harvester(cat, [{ x: 7, z: 0 }], () => {}, { weakBeam });
            return boss.cfg.capture;
        };
        assert.equal(capture(true), capture(false) * 1.5);
    });

    it('has every line in English, Japanese and Burmese', () => {
        const keys = Object.keys(en).filter(key => /^(xeno\.|ach\.pawl-|mini\.lab)/.test(key));
        assert.ok(keys.length > 70);
        for (const key of keys) for (const texts of [ja, my]) {
            assert.ok(texts[key], key);
            assert.equal(texts[key].includes('{n}'), en[key].includes('{n}'), key);
        }
    });
});

describe('Project Pawl', () => {
    const seeded = seed => () => { seed = seed+0x6D2B79F5|0; let n = Math.imul(seed^seed>>>15,1|seed); n = n+Math.imul(n^n>>>7,61|n)^n; return ((n^n>>>14)>>>0)/4294967296; };
    const hunt = (level = 0,seed = 1) => { const game = new Hunt(); game.reset(level,seeded(seed)); return {game,cat:{x:game.start.x,z:game.start.z}}; };
    const run = (game,cat,seconds,how = {}) => { let result = null; const seen = []; for (let left=seconds;left>0 && !result;left-=.05) { result = game.update(.05,cat,how); seen.push(...game.events); } return {result,seen}; };
    /** Puts the Xenorat in a room, a set distance from the cat. */
    const release = (game,x,z,state = 'prowl') => Object.assign(game.xeno,{x,z,state,path:[],goal:null,replan:0,time:99});

    it('builds a different maze every run, with everything reachable and no dead ends', () => {
        const maps = new Set();
        for (let seed=1;seed<=40;seed++) {
            const {game} = hunt(0,seed), steps = game.field(game.start);
            maps.add([...game.maze.open].join(''));
            assert.equal(game.consoles.length,3);
            for (const spot of [game.exit,...game.vents.map(o => o.front),...game.hides.map(o => o.front)]) assert.ok(game.walkFrom(steps,spot) < 99,'seed '+seed);
            for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) if (game.maze.at(c,r))
                assert.ok([[1,0],[-1,0],[0,1],[0,-1]].filter(([x,z]) => game.maze.at(c+x,r+z)).length > 1,`dead end at ${c},${r} in seed ${seed}`);
        }
        assert.ok(maps.size > 35);
    });
    /** The cat hides while the Xenorat is right behind it and watching. */
    const cornered = (level,kind = 'box',seed = 2) => {
        const {game,cat} = hunt(level,seed), spot = game.hides.find(h => h.kind === kind);
        Object.assign(cat,spot.front); game.grace = 0;
        release(game,spot.front.x,spot.front.z,'chase'); game.sinceSeen = .1; game.xeno.last = {...spot.front};
        game.use(cat);
        assert.ok(game.hidden.watched);
        return {game,cat,spot};
    };
    it('sniffs for a while before it opens a hiding place, even when it saw the cat climb in', () => {
        for (const level of [0,1,2]) {
            const {game,cat} = cornered(level), {chances} = game;
            let warned = 0;
            for (let i=0;i<400 && game.chances === chances;i++) { game.update(.02,cat); if (game.sniffing) warned += .02; }
            assert.ok(Math.abs(warned-huntTiers[level].sniff) < .1,`${warned} seconds of warning on level ${level}`);
        }
    });
    it('always leaves a cat alone that holds its breath through the sniffing', () => {
        for (const kind of ['box','locker']) for (let seed=1;seed<=12;seed++) {
            const {game,cat,spot} = cornered(seed%3,kind,seed), {chances} = game;
            game.breath = .7;
            let left = false;
            for (let i=0;i<500 && !left;i++) { game.update(.02,cat); if (game.sniffing && !game.cloaked && !left) game.cloak(); left = game.events.includes('closeCall'); }
            assert.ok(left && game.chances === chances,`${kind} in seed ${seed}`);
            assert.equal(game.xeno.state,'prowl');
            assert.ok(spot.safe > game.elapsed+20);
        }
    });
    it('does not open hiding places at random on Normal until the same kind was used three times', () => {
        const {game} = hunt(0,2);
        game.random = () => .001;
        const box = game.hides.find(h => h.kind === 'box');
        Object.assign(game.xeno,box.front);
        game.uses.box = 2; game.planChecks();
        assert.equal(game.xeno.plan.length,0);
        game.uses.box = 3; game.planChecks();
        assert.equal(game.xeno.plan[0].kind,'box');
        box.safe = 99; game.planChecks();
        assert.ok(!game.xeno.plan.includes(box));
    });
    it('goes to a thrown can at first, and later to whoever keeps throwing', () => {
        const {game,cat} = hunt(0,5), can = {x:cat.x+TILE,z:cat.z};
        release(game,cat.x,cat.z+TILE);
        game.random = () => .5;
        game.throws = 1; game.sound(can,19,'can',cat);
        assert.deepEqual([game.xeno.last.x,game.xeno.last.z],[can.x,can.z]);
        game.throws = 9; game.sound(can,19,'can',cat);
        assert.deepEqual([game.xeno.last.x,game.xeno.last.z],[cat.x,cat.z]);
    });
    it('walks around furniture instead of through it, and still gets everywhere', () => {
        for (let seed=1;seed<=12;seed++) {
            const {game} = hunt(seed%3,seed), x = game.xeno;
            release(game,game.exit.x,game.exit.z);
            for (const goal of [...game.hides.map(h => h.front),...game.vents.map(v => v.front),...game.maze.rooms]) {
                let there = false;
                x.path = []; x.replan = 0;
                for (let i=0;i<900 && !there;i++) { there = game.go(1/30,goal,3); assert.ok(!game.blocked(x,.36),'inside furniture in seed '+seed); }
                assert.ok(there,`stuck in seed ${seed}`);
            }
        }
    });
    it('lunges at a can, comes fast for running paws and ignores sneaking', () => {
        const {game,cat} = hunt(0,5), x = game.xeno, can = {x:game.exit.x,z:game.exit.z};
        cat.x = 99; game.pushOut = Hunt.prototype.pushOut;
        release(game,game.consoles[0].room.x,game.consoles[0].room.z);
        game.walkFrom = () => TILE*3; game.sound(can,19,'can',game.start);
        assert.equal(x.state,'lunge');
        delete game.walkFrom;
        let fastest = 0, slam = false;
        for (let i=0;i<300 && !slam;i++) { game.events = []; const from = {x:x.x,z:x.z}; game.pounceAt(1/30); fastest = Math.max(fastest,Math.hypot(x.x-from.x,x.z-from.z)*30); slam = game.events.includes('slam'); }
        assert.ok(slam && x.state === 'search' && Math.hypot(x.x-can.x,x.z-can.z) < 1);
        assert.ok(fastest > huntTiers[2].chase);
        const heard = how => { const h = hunt(0,5); h.game.grace = 99; release(h.game,h.game.exit.x,h.game.exit.z); h.game.xeno.yaw = 0; h.game.sees = () => false; h.game.walkFrom = () => TILE*5; run(h.game,h.cat,.3,{moving:true,...how}); return h.game.xeno; };
        assert.ok(heard({running:true}).rush);
        assert.equal(heard({}).state,'prowl');
        assert.equal(heard({sneaking:true}).state,'prowl');
    });
    it('throws cans out of a hiding place without leaving it', () => {
        for (const kind of ['locker','box']) {
            const {game,cat} = hunt(0,2), spot = game.hides.find(h => h.kind === kind), {cans} = game;
            Object.assign(cat,spot.front); game.update(.01,cat); game.use(cat);
            game.toss(cat,Math.atan2(spot.front.x-spot.x,spot.front.z-spot.z));
            assert.ok(game.hidden && game.flying && game.cans === cans-1);
            const {seen} = run(game,cat,1.2);
            assert.ok(seen.includes('clatter') && game.hidden);
        }
    });
    it('learns a favourite kind of hiding place', () => {
        const {game,cat} = hunt(0,2), box = game.hides.find(h => h.kind === 'locker');
        for (let i=0;i<3;i++) {
            Object.assign(cat,box.front); game.update(.01,cat); game.use(cat);
            assert.ok(game.hidden); game.use(cat);
        }
        assert.equal(game.uses.locker,3);
        assert.equal(game.notice,'learnHide');
    });
    it('gives Pawl a few seconds of invisibility, then makes him rest', () => {
        const {game,cat} = hunt();
        game.xeno.time = 99;
        game.cloak();
        assert.ok(game.cloaked);
        const {seen} = run(game,cat,BREATH_SECONDS+.3);
        assert.ok(seen.includes('gasp'));
        assert.ok(!game.cloaked && game.winded);
        game.cloak();
        assert.ok(!game.cloaked);
    });
    it('takes a life when it catches the cat, and ends the run on the last one', () => {
        const {game,cat} = hunt(2), {chances} = game;
        assert.equal(chances,1);
        release(game,cat.x+.3,cat.z,'chase'); game.grab(cat);
        assert.equal(run(game,cat,4).result,'lost');
        const easy = hunt(0);
        release(easy.game,easy.cat.x+.3,easy.cat.z,'chase'); easy.game.grab(easy.cat);
        assert.equal(run(easy.game,easy.cat,3).result,null);
        assert.equal(easy.game.chances,huntTiers[0].chances-1);
    });
    /** Starts work on the first console and runs until a skill check is ready to be answered. */
    const checking = seed => {
        const {game,cat} = hunt(0,seed), o = game.consoles[0];
        Object.assign(cat,{x:o.x+Math.sin(o.face)*.9,z:o.z+Math.cos(o.face)*.9});
        game.xeno.time = 99; game.update(.01,cat); game.use(cat);
        for (let i=0;i<400 && !(game.skill && game.skill.warn <= 0);i++) game.update(.02,cat);
        assert.ok(game.skill);
        return {game,cat,o};
    };
    it('rewards a good skill check and punishes a missed one with noise', () => {
        const good = checking(4);
        while (!isSkillQteMarkerInZone(good.game.skill)) good.game.update(.02,good.cat);
        const before = good.o.time;
        good.game.strike();
        assert.ok(good.o.time > before && !good.game.skill && good.game.skills === 1);
        const bad = checking(4), kept = bad.o.time;
        release(bad.game,bad.cat.x+TILE*3,bad.cat.z); bad.game.sees = () => false; bad.game.walkFrom = () => TILE*5;
        bad.game.judge(false);
        assert.ok(bad.o.time < kept);
        assert.equal(bad.game.xeno.state,'lunge');
        const left = checking(4), was = left.o.time;
        left.game.use(left.cat);
        assert.ok(left.o.time < was,'walking away in the middle counts as a miss');
    });
    it('beats the heart harder the closer the Xenorat gets, and stays calm while it is in the vents', () => {
        const {game} = hunt(), feel = near => { Object.assign(game.xeno,{state:'prowl',near,gap:near}); return game.fear; };
        assert.equal(game.fear,0);
        assert.equal(feel(HEARTBEAT_RANGE+1),0);
        assert.ok(feel(3) > feel(8) && feel(8) > 0);
    });
    it('needs all three consoles before the lift comes, and makes the cat wait for it', () => {
        const {game,cat} = hunt(), rest = () => { game.xeno.state = 'vent'; game.xeno.time = 99; };
        Object.assign(cat,{x:game.exit.x,z:game.exit.z});
        rest(); game.update(.01,cat); game.use(cat);
        assert.equal(game.lift,null);
        for (const o of game.consoles) {
            Object.assign(cat,{x:o.x+Math.sin(o.face)*.9,z:o.z+Math.cos(o.face)*.9});
            rest(); game.update(.01,cat); game.use(cat);
            assert.equal(game.work,o);
            for (let i=0;i<400 && !o.on;i++) { rest(); game.update(.05,cat); if (game.skill && isSkillQteMarkerInZone(game.skill)) game.strike(); }
            assert.ok(o.on);
        }
        Object.assign(cat,{x:game.exit.x,z:game.exit.z});
        rest(); game.update(.01,cat); game.use(cat);
        assert.ok(game.lift && !game.lift.open);
        let result = null, waited = 0;
        while (!result && waited < 60) { rest(); result = game.update(.05,cat); waited += .05; }
        assert.equal(result,'won');
        assert.ok(waited > LIFT_SECONDS-.2);
    });
    it('hands out trophies for escapes only, by difficulty and for a clean run', () => {
        assert.deepEqual(huntFeats('lost',{level:2,caughtTimes:0}),[]);
        assert.deepEqual(huntFeats('won',{level:0,caughtTimes:1}),['pawl-out']);
        assert.deepEqual(huntFeats('won',{level:0,caughtTimes:0}),['pawl-out','pawl-ghost']);
        assert.deepEqual(huntFeats('won',{level:2,caughtTimes:0}),['pawl-out','pawl-hard','pawl-nightmare','pawl-ghost']);
    });
    it('has a line for every prize an escape can bring in Zen', () => {
        for (const prize of [...PAWL_PRIZES,'lost']) for (const texts of [en,ja,my]) assert.ok(texts['xeno.exit.'+prize],prize);
    });
});

import {Blackjack,Poker,pokerRank,shufflePlan,shellLevels,total,deck} from '../src/game/casinoRules.js';
import {GOODS,LIMITS,Snap,SNAP_PAYS,openPurse,advise,plotCheat,readTell,slotReturn,slotWin,spinSlot,Visit} from '../src/game/casinoRules.js';
import {DON_GAMES,DonBlackjack,DonHoldem,DonMatch,IndianPoker,pickDon} from '../src/game/donRules.js';
import {DOOR,pushOut as clearOf,route,spots} from '../src/game/casinoLayout.js';
import {HATS,SPECIAL_COATS} from '../src/game/wardrobe.js';
describe('Lucky Whisker',()=>{
    it('tracks the same cheese through every physical swap',()=>{
        for(const [level,info] of shellLevels.entries()){
            for(let n=0;n<50;n++){
                const plan=shufflePlan(level);
                const order=Array.from({length:info.cups},(_,i)=>i);
                for(const [a,b] of plan.moves){
                    const i=order.indexOf(a),j=order.indexOf(b);
                    assert.notEqual(i,j);
                    [order[i],order[j]]=[b,a];
                }
                assert.deepEqual(order,plan.slots);
                assert.ok(order.includes(plan.cheese));
            }
        }
    });
    it('pays naturals, resolves pushes and counts soft aces',()=>{
        assert.equal(total(['A♠','A♥','9♦']),21);
        assert.equal(new Blackjack(1000,50,['9♥','9♠','A♦','T♥']).balance,1075);
        assert.equal(new Blackjack(1000,50,['A♥','K♠','A♦','T♥']).balance,1000);
        const game=new Blackjack(1000,50,['A♥','6♠','8♦','3♥','Q♦']);
        game.play('Double');
        assert.equal(game.balance,1100);
        game.play('Hit');
        assert.equal(game.balance,1100);
    });
    it('settles both split hands and never doubles beyond the available balance',()=>{
        const g=new Blackjack(100,50,['9♠','9♥','8♠','8♥','5♣','K♣','Q♥']);
        g.play('Split');
        assert.deepEqual(g.actions,['Hit','Stand']);
        g.play('Stand');g.play('Hit');
        assert.ok(g.done);
        assert.equal(g.balance,50);
    });
    it('evaluates the best five cards with kickers and low aces',()=>{
        const hand=s=>pokerRank(s.split(' '));
        assert.equal(hand('T♠ J♠ Q♠ K♠ A♠ 3♥ 4♦').name,'Straight flush');
        assert.equal(hand('K♥ K♠ K♦ 2♣ 2♥ 2♠ A♣').name,'Full house');
        assert.ok(hand('A♠ 2♦ 3♠ 4♣ 5♥').score<hand('2♠ 3♦ 4♠ 5♣ 6♥').score);
        assert.ok(hand('8♠ 8♣ A♥ K♠ Q♣').score>hand('8♠ 8♣ A♥ K♠ J♣').score);
    });
    it('caps raises, resolves all-ins and deals without duplicate cards',()=>{
        assert.equal(new Set(deck()).size,52);
        for(let i=0;i<80;i++){
            const balance=100+i*19;
            const game=new Poker(balance,100);
            for(let j=0;j<16 && !game.done;j++)game.play(game.actions[j%2 && game.raise?1:0]);
            assert.ok(game.done);
            assert.ok(game.seats.every(s=>s.paid<=balance));
            assert.ok(game.balance>=0 && game.balance<=balance*4);
            const all=[...game.board,...game.seats.flatMap(s=>s.cards),...game.cards];
            assert.equal(new Set(all).size,52);
        }
    });
    it('folding forfeits only committed chips',()=>{
        const game=new Poker(1000,100);
        game.play('Fold');
        assert.equal(game.balance,900);
        assert.ok(game.done);
    });
});

describe('An evening at the Lucky Whisker',()=>{
    it('keeps a small house edge on the slots, and a warm machine pays for a tip',()=>{
        assert.ok(slotReturn()>.9 && slotReturn()<1,String(slotReturn()));
        assert.ok(slotReturn(true)>1.05 && slotReturn(true)<1.3,String(slotReturn(true)));
        assert.equal(slotWin([0,0,0]),500);
        assert.equal(slotWin([3,0,3]),4);
        assert.equal(slotWin([0,1,5]),0);
        for(let i=0;i<200;i++)assert.ok(spinSlot().every(s=>s>=0 && s<8));
        assert.deepEqual(spinSlot(false,()=>.999999),[7,7,7]);
    });
    it('moves a cheated cheese to another cup, in the middle of the shuffle',()=>{
        for(let level=0;level<4;level++)for(let i=0;i<100;i++){
            const plan=shufflePlan(level),cheat=plotCheat(plan,level,1);
            assert.notEqual(cheat.to,plan.cheese);
            assert.ok(cheat.to>=0 && cheat.to<shellLevels[level].cups);
            assert.ok(cheat.at>=2 && cheat.at<plan.moves.length);
        }
        assert.equal(plotCheat(shufflePlan(0),0,0),null);
    });
    it('lets the rats leak what they hold, the rookie most of all',()=>{
        const right=[0,0,0,0];
        for(let i=1;i<4;i++)for(let n=0;n<4000;n++){
            if(readTell(i,true)==='proud')right[i]++;
        }
        assert.ok(right[1]>right[2] && right[2]>right[3] && right[3]>2200);
        let checked=0;
        for(let n=0;n<40;n++){
            const game=new Poker(2000,100);
            const i=[1,2,3].find(k=>!game.seats[k].folded);
            if(!i || game.done)continue;
            assert.equal(game.stare(i),game.seats[i].strong?'proud':'nervous');
            assert.equal(game.stare(i),'');
            checked++;
        }
        assert.ok(checked>20);
    });
    it('only scares rats with weak hands, once per hand, and pays when all of them run',()=>{
        for(let n=0;n<150;n++){
            const game=new Poker(1000,100);
            if(game.done)continue;
            const scared=game.hiss();
            assert.ok(scared.every(i=>game.seats[i].folded && !game.seats[i].strong));
            assert.deepEqual(game.hiss(),[]);
            if(game.seats.slice(1).every(s=>s.folded))assert.ok(game.done && game.balance>1000);
            for(let j=0;j<16 && !game.done;j++)game.play(game.actions[0]);
            assert.ok(game.done);
            assert.ok(game.log.every(e=>e.i>=0 && e.paid<=1000));
        }
    });
    it('counts dares once, forgives honest players and halves one insured loss',()=>{
        const visit=new Visit();
        assert.equal(new Set(visit.dares.map(d=>d.id)).size,3);
        for(const d of visit.dares){
            for(let i=1;i<d.need;i++)assert.equal(visit.note(d.id).length,0);
            assert.equal(visit.note(d.id).length,1);
            assert.equal(visit.note(d.id).length,0);
        }
        assert.ok(visit.swept);
        assert.equal(visit.suspicion(),false);
        visit.behaved();visit.behaved();visit.behaved();
        assert.equal(visit.heat,0);
        visit.suspicion();visit.suspicion();
        assert.equal(visit.suspicion(),true);
        assert.equal(visit.fine(90),90);
        assert.equal(visit.heat,0);
        visit.insured=true;
        assert.equal(visit.refund(-20),0);
        assert.equal(visit.refund(101),50);
        assert.equal(visit.refund(100),0);
        visit.debt=400;
        assert.equal(visit.owed(250),250);
    });
    it('takes a raise of any size and keeps rats from betting the cat broke',()=>{
        for(let n=0;n<200;n++){
            const g=new Poker(1000,7);
            while(!g.done){assert.ok(g.price<=350);g.play(g.actions[0]);}
            assert.equal(g.balance,1000-g.seats[0].paid+g.winnings);
        }
        const g=new Poker(1000,10,()=>.5);
        const price=g.price;
        g.play('Raise',137);
        assert.equal(g.log.find(e=>e.i===0).paid,price+137);
        const all=new Poker(1000,10,()=>.5);
        all.play('AllIn');
        assert.equal(all.log.find(e=>e.i===0).paid,1000);
        assert.ok(all.done && all.log.find(e=>e.i===0).all);
        const fold=new Poker(1000,10,()=>.5), left=fold.balance;
        fold.play('Fold');fold.runOut();
        assert.equal(fold.board.length,5);
        assert.equal(fold.balance,left);
        assert.ok(fold.seats.every(s=>s.rank.name));
    });
    it('plays the traps fairly and leaves the house a small edge',()=>{
        for(const spins of [false,true]){
            let won=0;
            for(let n=0;n<20000;n++){
                const g=new Snap();let mine=true,pulls=0;
                if(spins){assert.equal(g.spin(),true);assert.equal(g.spin(),false);}
                while(!g.pull()){mine=!mine;assert.ok(++pulls<6);}
                if(!mine)won++;
            }
            assert.ok(Math.abs(won/20000-.5)<.02);
        }
        assert.ok(SNAP_PAYS<2);
        assert.ok(LIMITS.ante<=LIMITS.poker);
        const g=new Snap(()=>.5);
        g.pull();g.spin();
        assert.equal(g.left,6);
    });
    it('keeps the Don’s books straight in all three games',()=>{
        for(const Game of [DonBlackjack,IndianPoker,DonHoldem]){
            let wins=0;
            const nights=Game===DonHoldem?40:200;
            for(let n=0;n<nights;n++){
                const match=new DonMatch(1000+n*7),game=new Game(match);
                const books=()=>{assert.equal(match.mine+match.his+match.pot,match.stake*2);assert.ok(match.mine>=0 && match.his>=0 && match.pot>=0);};
                while(!match.over){
                    match.begin();assert.ok(match.hand<80);
                    assert.ok(match.minimum>=1 && match.minimum<=Math.min(match.mine,match.his));
                    game.deal(match.minimum);books();
                    for(let k=0;!game.done;k++){
                        assert.ok(k<40);
                        const tricks=['peek','sleeve','mirror','swap','stare','rig'].filter(q=>game[q]);
                        if(Math.random()<.2)game[tricks[Math.floor(Math.random()*tricks.length)]]();
                        books();
                        const a=game.actions;
                        if(a.length)game.play(a[Math.floor(Math.random()*a.length)],1+Math.floor(Math.random()*match.stake));
                        books();
                    }
                    assert.equal(match.pot,0);
                }
                if(match.won)wins++;
            }
            assert.ok(wins>0 && wins<nights,'one side always wins');
        }
    });
    it('raises prices, watches paws and never plays the same game twice in a row',()=>{
        for(const last of DON_GAMES)for(let i=0;i<20;i++)assert.notEqual(pickDon(last),last);
        const match=new DonMatch(1000,()=>0),first=match.minimum;
        assert.equal(match.begin(),false);
        assert.equal(match.cheat('peek').caught,true);
        assert.equal(match.cheat('peek'),null);
        match.cheat('b');
        const third=match.cheat('c');
        assert.ok(third.searched);assert.equal(third.fee,250);assert.equal(match.heat,0);
        assert.equal(match.mine+match.his,2000);
        for(let i=0;i<3;i++)match.begin();
        assert.equal(match.phase,1);assert.equal(match.used.size,0);
        assert.ok(match.minimum>first);
        const indian=new IndianPoker(new DonMatch(1000,()=>.99));
        indian.match.begin();indian.deal();indian.yours='K♠';indian.his='2♥';
        const before=indian.match.mine;indian.play('Fold');
        assert.equal(indian.fee,indian.ante);assert.equal(indian.match.mine,before-indian.ante);
    });
    it('keeps chips for the next visit and never opens with an empty purse',()=>{
        assert.deepEqual(openPurse(null),{chips:1000,safe:0,gift:1000});
        assert.deepEqual(openPurse({chips:12345,safe:7}),{chips:12345,safe:7,gift:0});
        assert.deepEqual(openPurse({chips:0,safe:400}),{chips:600,safe:400,gift:600});
        assert.deepEqual(openPurse({chips:0,safe:5000}),{chips:0,safe:5000,gift:0});
        assert.deepEqual(openPurse({chips:'x',safe:-4}),{chips:1000,safe:0,gift:1000});
        for(const g of GOODS)assert.ok((g.kind==='hat'?HATS:SPECIAL_COATS).some(x=>x.id===g.id));
    });
    it('gives sound blackjack advice',()=>{
        const hint=(...cards)=>advise(new Blackjack(1000,50,cards));
        assert.equal(hint('6♥','9♠','8♦','8♥','2♣'),'Split');
        assert.equal(hint('6♥','9♠','5♦','6♥','2♣'),'Double');
        assert.equal(hint('T♥','9♠','T♦','6♥','2♣'),'Hit');
        assert.equal(hint('6♥','9♠','T♦','3♥','2♣'),'Stand');
    });
    it('can be walked from the door to every spot',()=>{
        for(const s of spots){
            const path=route(DOOR,clearOf({x:s.x,z:s.z}));
            assert.ok(path.length>1,s.id+' is cut off');
            const from=clearOf({x:s.x,z:s.z});
            assert.ok(spots.some(o=>o.id===s.id && Math.hypot(o.x-from.x,o.z-from.z)<o.range),s.id+' is out of reach');
        }
    });
});

import {createBand, createSetlist, bandLevel} from '../src/systems/casinoBand.js';
import {STAGE as bandStage} from '../src/game/casinoLayout.js';

describe('Lucky Whisker band',()=>{
    it('plays all four songs once per set and never repeats across sets',()=>{
        const songs=['call','gravity','hound','whiskers'];
        for(const random of [()=>0,()=>.9999,Math.random]){
            const next=createSetlist(songs,random);
            let last;
            for(let n=0;n<32;n++){
                const set=Array.from({length:4},next);
                assert.notEqual(set[0],last);
                assert.deepEqual(new Set(set),new Set(songs));
                last=set[3];
            }
        }
        assert.notEqual(createSetlist(songs,()=>0)(),createSetlist(songs,()=>.99)());
    });
    it('is strongest at the stage and falls off smoothly in every direction',()=>{
        const {x,z}=bandStage;
        assert.equal(bandLevel({x,z}),1);
        const front=bandLevel({x,z:z+1.35});
        const middle=bandLevel({x,z:z+6});
        const door=bandLevel({x,z:z+12});
        assert.ok(front>middle && middle>door && door>0);
        assert.equal(middle,bandLevel({x:x+6,z}));
        assert.equal(middle,bandLevel({x:x-6,z}));
    });
});

describe('Lucky Whisker requests',()=>{
    it('finishes the current track, honours one paid request and resumes the set',()=>{
        const band=createBand(['a','b','c','d'],()=>0);
        assert.equal(band.next(),'a');
        assert.equal(band.request('a'),false);
        assert.equal(band.request('unknown'),false);
        assert.equal(band.request('d'),true);
        assert.equal(band.request('c'),false);
        assert.equal(band.current,'a');
        assert.equal(band.queued,'d');
        assert.equal(band.next(),'d');
        assert.equal(band.queued,null);
        assert.equal(band.next(),'b');
        assert.equal(band.next(),'c');
    });
    it('allows repeated edits to one pending song and rejects stale edits after playback starts',()=>{
        const band=createBand(['a','b','c','d'],()=>0);
        assert.equal(band.next(),'a');
        assert.ok(band.request('b'));
        assert.ok(band.request('c','b'));
        assert.equal(band.request('a','c'),false);
        assert.equal(band.request('c','c'),false);
        assert.equal(band.request('unknown','c'),false);
        assert.equal(band.request('d','b'),false);
        assert.equal(band.queued,'c');
        assert.ok(band.request('d','c'));
        assert.equal(band.current,'a');
        assert.equal(band.next(),'d');
        assert.equal(band.request('b','d'),false);
        assert.equal(band.queued,null);
        assert.equal(band.next(),'b');
        assert.equal(band.next(),'c');
    });
    it('allows an encore without dropping an unplayed track and clears requests on exit',()=>{
        const band=createBand(['a','b','c','d'],()=>0);
        band.next();band.next();
        assert.ok(band.request('a'));
        assert.equal(band.next(),'a');
        assert.equal(band.next(),'c');
        assert.ok(band.request('b'));
        band.clear();
        assert.equal(band.current,null);
        assert.equal(band.queued,null);
        assert.equal(band.next(),'d');
    });
});

describe('Ratshot',()=>{
    const roll=(seed=7)=>()=>(seed=seed*16807%2147483647)/2147483647;
    const run=(game,cat,seconds,fire=false,step=1/60)=>{for(let t=0;t<seconds;t+=step)game.update(step,cat,fire);};
    /** An empty room with one rat straight ahead of the cat. */
    const duel=(kind='recruit',distance=4)=>{
        const game=new Ratshot(roll()),cat={x:0,z:5};
        game.boxes=[];game.rats=[];game.waves=[];game.yaw=Math.PI;
        const rat=game.addRat(kind,{x:0,z:5-distance});
        Object.assign(rat,{state:'move',wait:99,rest:99,goal:{x:0,z:5-distance-3},yaw:0});
        return {game,cat,rat};
    };

    it('shots make a rat dizzy, and a pounce shakes out ammo',()=>{
        const {game,cat,rat}=duel('recruit',3);
        game.guns=[{id:'pistol',mag:8,load:Infinity}];game.choose('shotgun');game.phase='fight';game.hand=0;
        run(game,cat,1.6,true);
        assert.equal(rat.state,'dizzy');
        assert.equal(game.pounceTarget(cat),rat);
        assert.ok(game.pounce(cat));run(game,cat,.4);
        assert.equal(rat.state,'flag');
        assert.equal(game.shaken,1);
        assert.ok(game.drops.some(d=>d.kind==='ammo'));
    });

    it('a dizzy rat that nobody pounces wakes up with half the fight, and the room waits for the pounce',()=>{
        const {game,cat,rat}=duel('officer',3);game.safe=99;
        game.damage(rat,99);run(game,cat,DIZZY-.2);
        assert.equal(rat.state,'dizzy');assert.equal(game.phase,'fight');
        run(game,cat,.4);
        assert.equal(rat.hp,Math.ceil(rat.def.hp/2));assert.equal(rat.state,'move');
        assert.ok(game.drain().some(e=>e.type==='wake'));
        game.damage(rat,99);assert.equal(game.downed,1);
        run(game,cat,DIZZY+.2);assert.equal(rat.hp,Math.ceil(rat.def.hp/4));
        run(game,cat,4);assert.ok(game.drain().some(e=>e.type==='ratFire'));
        game.damage(rat,99);Object.assign(cat,{x:rat.x,z:rat.z+2});assert.ok(game.pounce(cat));run(game,cat,.5);
        assert.equal(game.phase,'clear');assert.equal(game.downed,1);
    });

    it('a lid stops corks from the front, not from behind, and water turns it',()=>{
        const {game,rat}=duel('shield');
        const shot={dx:0,dz:-1,kind:'pistol',damage:1,push:0};
        assert.equal(game.strike(rat,shot),false);
        assert.equal(rat.hp,rat.def.hp);
        assert.equal(game.strike(rat,{...shot,dz:1}),true);
        for(let i=0;i<8;i++)game.strike(rat,{...shot,kind:'water',damage:.3});
        assert.ok(rat.turned>0);
        assert.equal(game.strike(rat,shot),true);
    });

    it('a raised lid sends a shot back at the cat, one at a time, and never while it is open',()=>{
        const {game,cat,rat}=duel('shield');
        const shot={x:0,z:2,dx:0,dz:-1,kind:'shotgun',damage:1,push:0};
        for(let i=0;i<6;i++)game.strike(rat,shot);
        const back=game.shots.filter(s=>s.reflected);
        assert.equal(back.length,1);
        assert.equal(back[0].mine,false);assert.ok(back[0].dz>.9);assert.equal(rat.hp,rat.def.hp);
        game.safe=0;const hearts=game.hearts;run(game,cat,1.2);
        assert.equal(game.hearts,hearts-1);
        for(const kind of ['water','ufo','yarn']){rat.mirror=0;game.shots=[];game.strike(rat,{...shot,kind,damage:.01});assert.ok(!game.shots.some(s=>s.reflected),kind);}
        for(const change of [{state:'aimOpen'},{state:'stunned'},{state:'move',turned:1}]){
            Object.assign(rat,{mirror:0,turned:0},change);game.shots=[];
            assert.equal(game.strike(rat,{...shot,damage:.01}),true);assert.equal(game.shots.length,0);
        }
    });

    it('cover stops shots both ways',()=>{
        const {game,cat,rat}=duel();
        game.boxes=[{i:0,kind:'crate',x:0,z:3,hx:.5,hz:.5,c:1,s:0}];
        run(game,cat,2,true);
        assert.equal(rat.hp,rat.def.hp);
        assert.equal(sees(cat,rat,game.boxes),false);
    });

    it('the first weapon is drawn at random and reloads for ever, and an empty second one hands over to it',()=>{
        const {game,cat}=duel(),seen=new Set();
        for(let i=0;i<60;i++){const last=game.starter;game.reset();assert.notEqual(game.starter,last);seen.add(game.gun.id);}
        assert.deepEqual([...seen].sort(),[...STARTERS].sort());
        game.boxes=[];game.rats=[];game.waves=[['recruit']];game.next=1e9;game.guns=[{id:'pistol',mag:8,load:Infinity}];
        run(game,cat,30,true);
        assert.equal(game.gun.load,Infinity);
        game.choose('launcher');game.phase='fight';
        run(game,cat,30,true);
        assert.equal(game.gun.id,'pistol');
    });

    it('at most two rats take aim at once, and never more than eight are in the room',()=>{
        for(let seed=1;seed<9;seed++){
            const game=new Ratshot(roll(seed)),cat={...game.start};
            game.enter(3);
            for(let i=0;i<60*25;i++){
                game.hearts=5;game.update(1/60,cat);
                if(i%240===0)for(const r of game.standing.slice(1))game.shake(r,cat);
                assert.ok(game.standing.filter(r=>['aim','aimOpen','burst','leap'].includes(r.state)).length<=2);
                assert.ok(game.rats.length<=8);
            }
        }
    });

    it('a dodge just before the hit is perfect, and the reflex returns the shot',()=>{
        const {game,cat,rat}=duel();
        game.upgrades.add('reflex');game.safe=0;
        game.shots.push({x:0,z:4.2,dx:0,dz:1,speed:5,mine:false,kind:'pea',damage:1,push:0,left:9,bounce:0,r:.09});
        assert.ok(game.dodge(cat,1,0));
        assert.equal(game.perfects,1);
        assert.ok(game.slow>0);
        run(game,{x:3,z:5},1);
        assert.ok(rat.hp<rat.def.hp);
        assert.equal(game.hearts,5);
    });

    it('dodges run out like in the Fight Club, and only a perfect one is free',()=>{
        const {game,cat}=duel('recruit',9);
        for(let i=0;i<STAMINA;i++){assert.ok(game.dodge(cat,i%2?1:-1,0));run(game,cat,.65);}
        assert.equal(game.dodge(cat,1,0),false);
        assert.ok(game.drain().some(e=>e.type==='tired'));
        game.shots.push({x:cat.x,z:cat.z-.7,dx:0,dz:1,speed:5,mine:false,kind:'pea',damage:1,push:0,left:9,bounce:0,r:.09});
        assert.ok(game.dodge(cat,1,0));assert.equal(game.perfects,1);
        game.shots=[];run(game,cat,5);assert.equal(game.stamina,STAMINA);
    });

    it('every later room has its own hazard, and hazards hit cats and rats alike',()=>{
        for(let seed=1;seed<40;seed++){
            const game=new Ratshot(roll(seed));assert.equal(game.hazard,null);const seen=[];
            for(let stage=1;stage<4;stage++){game.enter(stage);seen.push(game.hazard.type);}
            assert.equal(new Set(seen).size,3);game.enter(4);assert.equal(game.hazard,null);
        }
        const {game,cat,rat}=duel('recruit',3);
        const set=(type,item)=>{game.phase='fight';game.safe=0;game.hearts=5;rat.hp=rat.def.hp;rat.state='move';rat.x=0;rat.z=2;Object.assign(cat,{x:0,z:5});game.hazard={type,t:0,next:99,items:[item]};if(type==='boulder')rat.hp=30;};
        set('traps',{x:0,z:5,r:.42,t:0,state:'set'});run(game,cat,.6);assert.equal(game.hearts,4);
        set('traps',{x:0,z:2,r:.42,t:0,state:'set'});run(game,cat,.6);assert.equal(rat.hp,rat.def.hp);
        game.trip(game.hazard.items[0]);run(game,cat,.5);assert.ok(rat.hp<rat.def.hp);
        set('crates',{x:0,z:5,t:1.2,yaw:0});run(game,cat,.2);assert.equal(game.hearts,4);
        set('boulder',{across:false,dir:1,x:0,z:0,t:9,y:0,gone:0,rolling:true});run(game,cat,1.5);assert.equal(game.hearts,4);assert.ok(rat.hp<30);
        assert.equal(game.hazard.items.length,0);
    });

    it('five hits lose the run, with a pause between them',()=>{
        const {game,cat}=duel();
        game.safe=0;
        assert.ok(game.hurt(cat));assert.equal(game.hurt(cat),false);
        for(let i=0;i<4;i++){game.safe=0;game.hurt(cat);}
        assert.equal(game.phase,'lost');
        assert.deepEqual(shotFeats('lost',game),[]);
    });

    it('the first card is a second weapon, later ones never repeat what the cat has',()=>{
        const game=new Ratshot(roll());game.guns=[{id:'pistol',mag:8,load:Infinity}];
        for(const id of game.offers())assert.ok(WEAPONS[id]&&id!=='pistol');
        game.stage=2;game.choose('water');
        for(let i=0;i<40;i++){
            const cards=game.offers();
            assert.equal(new Set(cards).size,3);
            assert.ok(!cards.includes('explosive')&&!cards.includes('water')&&!cards.includes('pistol'));
        }
        for(const id of UPGRADES)if(id!=='explosive')game.choose(id);
        assert.equal(new Set(game.offers()).size,3);assert.ok(game.offers().includes('feast'));
        assert.equal(game.top,7);
    });

    it('perks: static jumps on, a ball of yarn tangles, a spare life works once',()=>{
        const {game,cat,rat}=duel(),other=game.addRat('recruit',{x:1.5,z:1});other.state='move';
        game.upgrades.add('static');game.damage(rat,9);
        assert.ok(other.hp<other.def.hp&&other.hp>0);
        game.tangle({x:1.5,z:1.2});assert.equal(other.state,'stunned');
        game.upgrades.add('spare');game.hearts=1;game.safe=0;
        game.hurt(cat);assert.equal(game.hearts,2);assert.equal(game.phase,'fight');
        game.hearts=1;game.safe=0;game.hurt(cat);assert.equal(game.phase,'lost');
    });

    it('perks: a piercing shot meets every rat once',()=>{
        const {game,cat,rat}=duel('recruit',3),behind=game.addRat('recruit',{x:0,z:.6});
        Object.assign(behind,{state:'move',wait:99,rest:99,goal:{x:0,z:-2}});
        game.guns=[{id:'pistol',mag:1,load:0}];game.upgrades.add('pierce');game.fire(cat);run(game,cat,.5);
        assert.equal(rat.hp,rat.def.hp-1);assert.equal(behind.hp,behind.def.hp-1);
    });

    function buildShot(...ids){
        const ctx=duel(),{game}=ctx;
        game.guns=[{id:'pistol',mag:8,load:Infinity}];
        for(const id of ids)game.choose(id);
        game.phase='fight';game.safe=0;
        return ctx;
    }

    it('awards discovery milestones retroactively and keeps run feats separate',async()=>{
        const {synergyProgress,synergyFeats,ALL_EVOLUTIONS,LEGENDARY_EVOLUTIONS}=await import('../src/game/ratshotEvolutions.js');
        const progress=n=>synergyProgress(new Set(),new Set(ALL_EVOLUTIONS.slice(0,n)));
        assert.deepEqual(synergyFeats(progress(0)),[]);
        assert.deepEqual(synergyFeats(progress(1)),['evo-first']);
        assert.equal(synergyFeats(progress(4)).includes('evo-five'),false);
        assert.ok(synergyFeats(progress(5)).includes('evo-five'));
        assert.ok(synergyFeats(progress(10)).includes('evo-ten'));
        assert.equal(progress(12).complete,false);
        const complete=progress(13);
        assert.deepEqual(synergyFeats(complete),['evo-first','evo-five','evo-ten','evo-legend','evo-theory','evo-all']);
        assert.deepEqual(synergyFeats(synergyProgress(new Set(LEGENDARY_EVOLUTIONS),new Set())),['evo-first','evo-legend','evo-theory']);
        assert.equal(synergyFeats(complete,4).includes('evo-stack'),false);
        assert.ok(synergyFeats(complete,5).includes('evo-stack'));
        assert.equal(synergyFeats(complete,6,true).includes('evo-tank'),false);
        assert.equal(synergyFeats(complete,7,false).includes('evo-tank'),false);
        assert.equal(synergyFeats(complete,7,true).length,8);
        for(const lang of ['en','ja','my']){
            const text=(await import('../src/i18n/'+lang+'.js')).default;
            for(const feat of synergyFeats(complete,7,true)){
                assert.ok(text['ach.'+feat+'.name']&&text['ach.'+feat+'.detail']);
            }
            assert.ok(text['hat.alchemist']&&text['hat.alchemist.how']);
        }
    });

    it('evolves all 13 recipes in either order, remembers discoveries and resets run power',async()=>{
        const {RECIPES,completes,discoveries}=await import('../src/game/ratshotEvolutions.js');
        const old=globalThis.localStorage;
        const store=new Map();
        globalThis.localStorage={getItem:key=>store.get(key),setItem:(k,v)=>store.set(k,v)};
        try{
            assert.equal(Object.keys(RECIPES).length,13);
            for(const [id,parts] of Object.entries(RECIPES)){
                for(const order of [parts,[...parts].reverse()]){
                    const {game}=buildShot(...order.slice(0,-1));
                    assert.ok(!game.evolved(id));
                    assert.ok(completes(game.upgrades,order.at(-1)).includes(id));
                    game.choose(order.at(-1));
                    assert.ok(game.evolved(id)&&parts.every(p=>game.has(p)));
                    game.deeper();assert.ok(game.evolved(id));
                    game.reset();assert.equal(game.evolutions.size,0);
                }
                for(const lang of ['en','ja','my']){
                    const labels=(await import('../src/i18n/'+lang+'.js')).default;
                    assert.ok(labels['evo.'+id]&&labels['evo.'+id+'.info']);
                }
            }
            assert.equal(discoveries().size,13);
            // A synergy that no longer exists is dropped from an older save.
            store.set('catrat-ratshot-evolutions-v1',JSON.stringify(['rebellion','hell']));
            assert.deepEqual([...discoveries()],['hell']);
            assert.deepEqual(completes(new Set(['ricochet','homing','lucky','lastRound']),'double'),['hell','blossom','executioner']);
        }finally{if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;}
    });

    it('splits each ricochet once and only counts trigger pulls toward petals and vortices',()=>{
        const {game,cat,rat}=buildShot('double','ricochet','homing','magnet','static');
        game.yaw=0;game.fire(cat);game.fly(.3,.3,cat);
        assert.equal(game.shots.length,4);assert.ok(game.shots.every(s=>s.fragment&&!s.bounce));
        game.yaw=Math.PI;
        for(let n=2;n<=12;n++){
            game.gun.mag=8;game.cool=0;game.shots=[];game.fire(cat);
            assert.equal(game.shots.length,n===8?10:2);
        }
        assert.equal(game.wells.length,1);
        game.shots=[];rat.x=2;
        game.update(.1,cat);assert.ok(rat.x<2);
        run(game,cat,1.2);assert.equal(game.wells.length,0);assert.equal(rat.hp,0);
    });

    it('freezes hostile fire, empowers three pulls and only slows the tank',()=>{
        const {game,cat}=buildShot('reflex','counter','zoomies','panic');
        game.shots=[4,1].map(z=>({x:0,z,dx:0,dz:1,speed:6,mine:false,r:.09,left:18,kind:'pea'}));
        const enemyShot=game.shots[1];
        game.dodge(cat,1,0);assert.equal(game.freeze,2);
        game.update(.35,cat);assert.equal(enemyShot.z,1);
        for(const n of [2,2,2,1]){game.cool=0;game.fire(cat);assert.equal(game.shots.at(-1).damage,n);}
        game.enter(4);game.freeze=2;
        const before=game.tank.t;game.update(.1,cat);
        assert.ok(game.tank.t<before&&game.tank.t>before-.1);
    });

    it('revives once at full strength, with regeneration and extra firepower',()=>{
        const {game,cat}=buildShot('fur','spare','breakfast');
        game.hearts=1;game.hurt(cat);assert.equal(game.hearts,7);assert.equal(game.safe,3);
        assert.equal(game.pace,1.25);game.fire(cat);assert.equal(game.shots[0].damage,1.6);
        game.hearts=3;game.shots=[];run(game,cat,1.6);assert.equal(game.hearts,4);
        game.safe=0;game.hearts=1;game.hurt(cat);assert.equal(game.phase,'lost');
    });

    it('chains a pounce and hides the cat',()=>{
        const {game,cat,rat}=buildShot('static','slam','gust','breather');
        const next=game.addRat('officer',{x:3,z:1});
        next.state='aim';game.shake(rat,cat);
        assert.equal(next.hp,next.full-2);assert.equal(game.ghost,2);
        assert.equal(game.hurt(cat),false);
    });

    it('launches rats on a dodge trail and grants temporary free secondary shots',()=>{
        const {game,cat,rat}=buildShot('zoomies','cannonball','magnet','scraps');
        rat.x=1;rat.z=5;rat.hp=8;game.dodge(cat,1,0);game.update(.18,cat);
        assert.ok(rat.height>0&&rat.hp<6);
        game.choose('shotgun');game.phase='fight';game.act=null;game.random=()=>0;game.hearts=3;
        game.drops=[{kind:'ammo',...cat}];game.collect(cat,.1);assert.equal(game.hearts,4);
        game.fire(cat);assert.equal(game.gun.mag,4);assert.equal(game.freeAmmo,4);
    });

    it('empty reloads prime one piercing round and critical hits respect tank armor',()=>{
        const {game,cat,rat}=buildShot('opener','lastRound','lucky','double');
        game.gun.mag=0;game.refill();game.update(1.1,cat);game.fire(cat);
        assert.equal(game.shots[0].damage,3.2);assert.equal(game.shots[0].pass,8);
        game.cool=0;game.count=4;game.fire(cat);const shot=game.shots.at(-1);
        assert.ok(shot.execute);rat.full=20;rat.hp=8;game.strike(rat,shot);assert.equal(rat.hp,0);
        game.enter(4);game.hitTank(shot);assert.deepEqual(game.tank.wheels,[6,6,6,6]);
        game.tank.state='crash';game.hitTank(shot);assert.ok(game.tank.wheels.some(n=>n>0&&n<3));
    });

    it('weights Ratshot perk tiers and labels each one in every language',async()=>{
        assert.equal(new Set(UPGRADES).size,26);
        const game=new Ratshot(roll());
        game.choose('ufo');
        const counts={common:0,rare:0,epic:0,legendary:0};
        for(let i=0;i<5000;i++)counts[PERK_RARITY[game.offers()[0]]]++;
        for(const [tier,weight] of Object.entries({common:.5,rare:.3,epic:.15,legendary:.05})){
            assert.ok(Math.abs(counts[tier]/5000-weight)<.025);
            for(const lang of ['en','ja','my'])assert.ok((await import('../src/i18n/'+lang+'.js')).default['ratshot.rarity.'+tier]);
        }
    });

    it('keeps the elite perk available across picks and rerolls until claimed',()=>{
        const high=id=>['epic','legendary'].includes(PERK_RARITY[id]);
        for(let seed=1;seed<=100;seed++){
            const game=new Ratshot(roll(seed));game.choose('ufo');game.enter(2,true);
            game.rats=[];game.waves=[];run(game,{...game.start},.1);
            const first=game.offers(),fresh=game.reroll(first);
            assert.ok(first.some(high)&&fresh.some(high));
            assert.equal(new Set([...first,...fresh]).size,6);
            const lower=fresh.find(id=>!high(id));
            if(lower){
                game.choose(lower);
                assert.ok(game.elitePerkDue);
                assert.ok(game.offers().some(high));
            }
            const reward=game.offers().find(high);
            assert.ok(reward);
            game.choose(reward);
            assert.equal(game.elitePerkDue,false);
            assert.ok(!game.offers().includes(reward));
            game.deeper();
            assert.equal(game.elitePerkDue,false);
        }
    });

    it('protects the last eligible elite perk and handles a fully collected run',()=>{
        for(const remaining of [0,1]){
            const game=new Ratshot(roll());game.choose('ufo');game.enter(2,true);
            game.upgrades=new Set(UPGRADES);
            if(remaining)game.upgrades.delete('double');
            game.rats=[];game.waves=[];run(game,{...game.start},.1);
            const cards=game.offers(),fresh=game.reroll(cards);
            assert.equal(game.elitePerkDue,!!remaining);
            assert.equal(cards.includes('double'),!!remaining);
            assert.equal(fresh.includes('double'),!!remaining);
            assert.equal(new Set([...cards,...fresh]).size,6-remaining);
            assert.ok(fresh.every(id=>id&&!game.has(id)));
        }
    });

    it('raises Epic and Legendary odds through floor five and caps them there',()=>{
        for(const floor of [2,3,4,5,12]){
            const game=new Ratshot(roll());game.choose('ufo');game.floor=floor;
            const counts={common:0,rare:0,epic:0,legendary:0};
            for(let i=0;i<5000;i++)counts[PERK_RARITY[game.offers()[0]]]++;
            const d=Math.min(floor-1,4);
            for(const [tier,weight] of Object.entries({common:50-5*d,rare:30,epic:15+3*d,legendary:5+2*d})){
                assert.ok(Math.abs(counts[tier]/5000-weight/100)<.025,tier+' floor '+floor);
            }
        }
    });

    it('gives one fresh Ratshot reroll per room, shared across picks and reset on descent',()=>{
        const game=new Ratshot(roll());
        const clear=()=>{game.rats=[];game.waves=[];run(game,{...game.start},.1);};
        clear();
        const guns=game.offers();
        assert.equal(game.reroll(guns),null);
        game.choose(guns[0]);
        const cards=game.offers(),fresh=game.reroll(cards);
        assert.equal(new Set([...cards,...fresh]).size,6);
        assert.equal(game.due,1);
        assert.equal(game.reroll(fresh),null);
        game.choose(fresh[0]);
        game.enter(2,true);clear();
        const elite=game.reroll(game.offers());
        assert.equal(game.due,3);
        game.choose(elite[0]);
        assert.equal(game.reroll(game.offers()),null);
        game.deeper();
        assert.ok(game.canReroll);
        game.upgrades=new Set(UPGRADES);
        const exhausted=game.offers(),last=game.reroll(exhausted);
        assert.equal(new Set([...exhausted,...last]).size,6);
        assert.ok(last.every(id=>WEAPONS[id]&&!game.guns.some(g=>g.id===id)));
    });

    it('Ratshot cards have names and instructions in every language',async()=>{
        for(const lang of ['en','ja','my']){
            const labels=(await import('../src/i18n/'+lang+'.js')).default;
            for(const id of UPGRADES)for(const key of ['up','upHow'])assert.ok(labels['ratshot.'+key+'.'+id],lang+' '+id);
        }
    });

    it('perfect dodge boosts only the next shot and stacks with magazine perks',()=>{
        const {game,cat}=duel();
        game.guns=[{id:'pistol',mag:5,load:Infinity}];
        game.upgrades=new Set(['opener','lastRound','longshot','counter']);
        game.shots=[{x:0,z:4,dx:0,dz:1,speed:6,mine:false,r:.09}];
        game.dodge(cat,1,0);
        assert.ok(game.counterReady);
        game.act=null;
        for(const [mag,damage] of [[8,3.2],[7,1],[1,2]]){
            game.gun.mag=mag;game.cool=0;assert.ok(game.fire(cat));
            const shot=game.shots.at(-1);
            assert.equal(shot.damage,damage);assert.equal(shot.speed,18);assert.equal(shot.left,18*1.4);
        }
    });

    it('Ratshot survival perks recover stamina, clear nearby fire and stretch ammo',()=>{
        const {game,cat,rat}=duel();
        game.choose('shotgun');game.phase='fight';game.safe=0;game.stamina=0;
        game.upgrades=new Set(['gust','breather','panic','scraps']);
        game.hurt(cat);assert.equal(game.stamina,game.breath);assert.ok(game.rush>0);
        game.stamina=0;game.shots=[{...cat},{...cat,mine:true},{x:0,z:-7}];
        game.shake(rat,cat);assert.equal(game.shots.length,2);assert.equal(game.stamina,game.breath);
        game.gun.load=0;game.drops=[{...cat,kind:'ammo'}];game.collect(cat,.01);
        assert.equal(game.gun.load,12);
    });

    it('tank counters each crash once, flanks the can and guards the last half of driver health',()=>{
        const game=new Ratshot(roll()),cat={x:0,z:6};
        game.enter(4);const t=game.tank;
        Object.assign(t,{state:'charge',z:7.99,yaw:0});
        game.drive(.05,cat);assert.equal(t.state,'crash');assert.ok(t.t<3);
        game.drive(.5,cat);assert.equal(game.shots.length,0);
        game.drive(.5,cat);game.drive(.5,cat);assert.equal(game.shots.length,3);
        game.shots=[];Object.assign(t,{part:1,state:'load',t:.01});
        game.drive(.02,cat);assert.deepEqual(game.shots.map(s=>s.kind),['can','pea','pea']);
        Object.assign(t,{part:2,state:'open',hatch:1});
        game.hitTank({damage:100});game.hitTank({damage:100});
        assert.equal(t.driver,t.full[2]/2);assert.equal(game.exposed,false);
        game.drive(1.2,cat);game.drive(.2,cat);assert.ok(game.exposed);
        game.hitTank({damage:100});assert.equal(t.state,'dizzy');
    });

    it('meets three specialists on the first floor, then medics',()=>{
        for (const floor of [1,2,3,7]) {
            const game=new Ratshot(roll());game.floor=floor;
            const kinds=new Set();
            for(const stage of [1,2,3]){
                game.enter(stage);
                for(const id of [...game.waves.flat(),...game.rats.map(r=>r.kind)])kinds.add(id);
            }
            for(const kind of ['berserker','boxer','scout'])assert.ok(kinds.has(kind),kind);
            assert.equal(kinds.has('medic'),floor>=3);
        }
    });

    it('locks a fork dash before launch and stuns the attacker against cover',()=>{
        const {game,cat,rat}=duel('berserker');
        rat.wait=0;game.update(.01,cat);
        assert.equal(rat.state,'windup');const lock=rat.lock;
        cat.x=3;game.boxes=[{x:0,z:6,hx:1,hz:.5,c:1,s:0}];
        run(game,cat,.82);assert.equal(rat.lock,lock);
        run(game,cat,.5);assert.equal(rat.state,'stunned');
        assert.ok(rat.t>.65&&rat.t<=1);assert.equal(game.hits,0);
    });

    it('staggers melee attacks and limits the number committed at once',()=>{
        const {game,cat,rat}=duel('boxer');rat.wait=0;
        for(const x of [-2,2])Object.assign(game.addRat('berserker',{x,z:1}),{state:'move',wait:0});
        const attacks=()=>game.rats.filter(r=>['windup','dash','punch'].includes(r.state));
        game.update(.01,cat);assert.equal(attacks().length,1);
        for(let i=0;i<240;i++){game.update(1/60,cat);assert.ok(attacks().length<=2);}
    });

    it('interrupts support calls and lets a medic revive a particular rat only once',()=>{
        const {game,cat,rat}=duel('scout');rat.wait=0;
        game.update(.01,cat);assert.equal(rat.state,'signal');
        game.damage(rat,1);assert.equal(rat.state,'move');
        rat.wait=0;run(game,cat,1.65);assert.equal(game.rats.length,2);assert.ok(rat.called);
        const medic=game.addRat('medic',{x:1,z:1});
        Object.assign(medic,{state:'move',wait:0});game.damage(rat,10);
        run(game,cat,1.6);assert.ok(rat.revived&&rat.hp>0);
        game.damage(rat,10);medic.wait=0;run(game,cat,1.6);assert.equal(rat.hp,0);
    });

    it('requires a pounce to claim the belt and protects tank-only rewards',()=>{
        const game=new Ratshot(roll());game.floor=2;game.enter(4);
        const boss=game.champion,cat={x:0,z:-2};
        assert.equal(game.room,'ring');assert.equal(game.hazard,null);
        game.strike(boss,{dx:0,dz:-1,damage:10,execute:true,push:1});
        assert.equal(boss.hp,boss.full-1);
        game.damage(boss,999);assert.equal(boss.round,1);
        boss.state='move';boss.wait=0;game.update(.01,cat);assert.equal(boss.state,'slam');
        run(game,cat,1.1);assert.ok(game.shock);
        game.shock=null;boss.state='move';boss.wait=0;
        const count=game.boxes.length;game.update(.01,cat);assert.ok(game.toss);
        run(game,cat,1.2);assert.equal(game.boxes.length,count-1);
        game.damage(boss,999);assert.equal(boss.round,2);
        boss.state='move';boss.wait=0;game.update(.01,cat);
        assert.equal(boss.chain,3);boss.t=.02;
        assert.ok(game.dodge(cat,1,0));assert.equal(game.perfects,1);assert.equal(boss.state,'recover');
        game.tangle(boss);assert.notEqual(boss.state,'stunned');
        game.damage(boss,999);run(game,cat,5);assert.equal(boss.state,'dizzy');
        assert.equal(game.phase,'fight');assert.ok(game.pounce(cat));run(game,cat,.5);
        assert.equal(game.phase,'won');assert.ok(!shotFeats('won',game).includes('ratshot-tank'));
    });

    it('introduces both pairs on schedule and limits elites to two active rats',()=>{
        for(let floor=1;floor<=6;floor++){
            const game=new Ratshot(roll(floor)), kinds=new Set();
            game.floor=floor;
            for(const stage of [1,2,3]){
                game.enter(stage);
                assert.ok(game.rats.filter(r=>r.mod).length<=(floor<3?0:2));
                for(const k of [...game.rats.map(r=>r.kind),...game.waves.flat()]) kinds.add(k);
            }
            for(const k of ['berserker','boxer','scout']) assert.ok(kinds.has(k),floor+' '+k);
            assert.equal(kinds.has('ninja'),floor>=2);
            assert.equal(kinds.has('grenadier'),floor>=3);
            for(const k of ['engineer','juggernaut']) assert.equal(kinds.has(k),floor>=4);
        }
    });

    it('a Ninja vanishes out of targeting and commits to the original cat position',()=>{
        const {game,cat,rat}=duel('ninja');
        rat.wait=0;run(game,cat,.1);
        assert.equal(rat.state,'vanish');assert.ok(rat.z>cat.z);
        assert.equal(game.standing.length,0);game.damage(rat,10);assert.equal(rat.hp,rat.full);
        cat.x=2;run(game,cat,1.8);
        assert.equal(game.hits,0);assert.equal(rat.state,'recover');
    });

    it('a Juggernaut breaks a crate and is vulnerable after a perfect dodge',()=>{
        const {game,cat,rat}=duel('juggernaut',6);
        game.boxes=[{x:0,z:2,hx:.55,hz:.55,c:1,s:0}];
        rat.wait=0;run(game,cat,1.6);
        assert.equal(game.boxes.length,0);
        assert.equal(game.threat(cat),rat);
        game.dodge(cat,1,0);assert.equal(rat.state,'recover');
    });

    it('grenades arc over cover, freeze in time stops and allow a perfect dodge',()=>{
        const {game,cat,rat}=duel('grenadier');
        game.boxes=[{x:0,z:3,hx:.55,hz:.55,c:1,s:0}];
        rat.wait=0;run(game,cat,1);
        const b=game.bombs[0],before=b.t;
        game.freeze=.6;run(game,cat,.25);
        assert.equal(b.t,before);game.freeze=0;
        run(game,cat,b.t-.1);
        assert.equal(game.threat(cat),b);
        game.dodge(cat,1,0);run(game,cat,.4);
        assert.equal(game.hits,0);assert.equal(game.bombs.length,0);
    });

    it('engineers can be interrupted and build destructible sentries',()=>{
        const {game,cat,rat}=duel('engineer');
        rat.wait=0;run(game,cat,.2);assert.equal(rat.state,'build');
        game.damage(rat,1);assert.equal(rat.state,'move');
        rat.wait=0;run(game,cat,3.1);
        assert.equal(game.turrets.length,1);
        assert.ok(game.shots.some(s=>s.owner===rat));
        game.guns=[{id:'pistol',mag:8,load:Infinity}];game.hand=0;
        run(game,cat,1.4,true);
        assert.equal(game.turrets.length,0);
    });

    it('elite armor breaks, and only successful Vampiric hits heal',()=>{
        const {game,rat,cat}=duel('juggernaut');
        game.damage(rat,10);assert.equal(rat.armor,0);assert.equal(rat.hp,rat.full-4);
        rat.mod='vampiric';game.hurt(cat,{owner:rat});assert.equal(rat.hp,rat.full-4);
        game.safe=0;game.hurt(cat,{owner:rat});assert.equal(rat.hp,rat.full-2);
    });

    it('Enraged and Commander boost cooldowns without shortening attack warnings',()=>{
        const {game,rat,cat}=duel();
        rat.mod='enraged';rat.hp=.4*rat.full;
        const lead=game.addRat('boxer',{x:1,z:1});lead.state='move';lead.mod='commander';
        game.think(rat,.1,cat);assert.ok(Math.abs(rat.wait-98.75)<.001);
        rat.state='aim';rat.t=.7;game.think(rat,.1,cat);assert.equal(rat.t,.6);
    });

    it('Electric has a cooldown and Volatile pays and detonates once across revives',()=>{
        const {game,rat,cat}=duel('boxer',1);
        rat.mod='electric';game.damage(rat,1);game.damage(rat,1);
        assert.equal(game.bombs.length,1);
        rat.mod='volatile';game.damage(rat,100);game.wake(rat);game.damage(rat,100);
        assert.equal(game.bombs.length,2);assert.equal(game.drops.length,1);
        run(game,cat,1.6);assert.equal(game.hits,1);
        game.enter(1);assert.equal(game.bombs.length,0);
    });

    it('a captured Duplicating elite keeps the room open for two small non-elite rats',()=>{
        const {game,rat,cat}=duel();
        rat.mod='duplicating';rat.state='stunned';game.shake(rat,cat);
        run(game,cat,1.3);assert.equal(game.phase,'fight');
        assert.equal(game.left.length,2);assert.ok(game.left.every(r=>r.mini&&!r.mod&&r.full===2));
        for(const r of game.left) game.shake(r,cat);
        run(game,cat,.2);assert.equal(game.phase,'clear');
    });

    it('going deeper keeps weapons and perks and brings tougher rats',()=>{
        const game=new Ratshot(roll());game.choose('ufo');game.choose('slam');game.enter(4);const {full}=game.tank;
        game.phase='won';game.deeper();
        assert.equal(game.phase,'clear');game.choose('magnet');game.choose('quick');assert.equal(game.phase,'open');
        game.enter(1);
        assert.equal(game.floor,2);assert.ok(game.has('slam')&&game.guns[1].id==='ufo');
        assert.ok(game.rats.every(r=>r.hp>r.def.hp));
        game.enter(4);assert.equal(game.champion.kind,'champion');assert.equal(game.tank,null);
        game.deeper();game.enter(4);assert.equal(game.boss.kind,'summoner');
        game.floor=5;game.plan=['tank','champion','summoner','alien','tank'];game.enter(4);
        assert.ok(game.tank.full[1]>full[1]&&game.tank.full[1]<full[1]*2);
    });

    // --- bosses -----------------------------------------------------------------
    /** A boss room with nothing in the way. Everything it does is stepped by hand. */
    function boss(kind,floor=0,seed=1){
        const game=new Ratshot(roll(seed));game.choose('ufo');game.choose('quick');
        game.floor=floor||{tank:1,champion:2,summoner:3,alien:4}[kind];
        if(floor)game.plan=[...Array(floor-1).fill('tank'),kind];
        game.enter(4);
        return {game,cat:{...game.start},rat:game.boss};
    }
    const until=(game,cat,done,limit=20)=>{for(let t=0;t<limit*60&&!done();t++){game.safe=1;game.update(1/60,cat);}assert.ok(done(),'never happened');};
    /** Skip to the round after the one a boss is in. */
    const bruise=(game,rat)=>{rat.state='recover';rat.t=1;game.damage(rat,999);};

    it('twelve floors show all four bosses in every set, and never one twice in a row',()=>{
        for(let seed=1;seed<=60;seed++){
            const game=new Ratshot(roll(seed)),met=[];
            for(let floor=1;floor<=12;floor++){
                game.enter(4);met.push(game.encounter);
                assert.equal(game.room,ENCOUNTERS[game.encounter].room);assert.equal(game.bossRoom,game.room);
                assert.equal(game.encounter==='tank',!!game.tank);assert.equal(game.boss?.kind??'tank',game.encounter);
                // Asking again, from another room too, never rolls again.
                game.enter(3);assert.equal(game.encounter,met.at(-1));
                game.phase='won';game.deeper();
            }
            assert.deepEqual(met.slice(0,4),['tank','champion','summoner','alien']);
            for(let i=0;i<12;i+=4)assert.equal(new Set(met.slice(i,i+4)).size,4);
            met.forEach((id,i)=>assert.notEqual(id,met[i-1]));
        }
    });

    it('a later floor makes a boss smarter, not three times as tough',()=>{
        for(const kind of ['champion','summoner','alien']){
            const early=boss(kind).rat.full,late=boss(kind,12).rat.full;
            assert.ok(late>early&&late<early*2.1,kind+' '+early+' '+late);
        }
    });

    it('records each boss and the deepest floor once, and survives a broken save',()=>{
        const old=globalThis.localStorage,store=new Map();
        globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
        try{
            assert.deepEqual(bossRecord(),{beaten:[],floor:0});
            assert.equal(recordBoss('summoner',3).first,true);
            const again=recordBoss('summoner',2);assert.equal(again.first,false);assert.equal(again.best,false);
            assert.deepEqual(bossRecord(),{beaten:['summoner'],floor:3});
            for(const bad of ['{','null','{"beaten":"x","floor":"9"}','[1]']){store.set('catrat-ratshot-bosses-v1',bad);assert.deepEqual(bossRecord(),{beaten:[],floor:0});}
        }finally{if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;}
    });

    it('every boss pays its own prize and has its words in all three languages',async()=>{
        for(const lang of ['en','ja','my']){
            const text=(await import('../src/i18n/'+lang+'.js')).default;
            for(const {hat,room} of Object.values(ENCOUNTERS))for(const key of ['hat.'+hat,'hat.'+hat+'.how','film.'+hat,'ratshot.room.'+room,'ratshot.line.'+room])assert.ok(text[key],lang+' '+key);
            for(const who of ['hex','visitor'])for(const key of ['taunt','answer','protest','retort','round0','round1','round2','open','finish','win','winText'])assert.ok(text[who+'.'+key],lang+' '+who+'.'+key);
        }
        const feats=kind=>{const {game}=boss(kind);game.elite=true;return shotFeats('won',game);};
        assert.deepEqual(feats('tank'),['ratshot-tank','ratshot-elite']);assert.deepEqual(feats('champion'),[]);
        assert.deepEqual(feats('summoner'),['ratshot-summoner']);assert.deepEqual(feats('alien'),['ratshot-alien']);
    });

    it('every starting weapon can break the first summoning, and that exposes the Summoner',()=>{
        for(const id of STARTERS){
            const {game,cat,rat}=boss('summoner');
            game.guns=[{id,mag:WEAPONS[id].mag,load:Infinity}];game.hand=0;game.boxes=[];
            until(game,cat,()=>game.nodes.some(n=>n.live));
            const pad=game.nodes[0];assert.ok(pad.live&&!game.nodes[1].live);
            Object.assign(cat,{x:pad.x-2.5,z:pad.z+3});
            for(let t=0;t<175&&pad.live;t++){game.safe=1;game.yaw=Math.atan2(pad.x-cat.x,pad.z-cat.z);game.update(1/60,cat,true);}
            assert.equal(pad.live,false,id);assert.equal(game.rats.length,1,id);game.update(1/60,cat);
            assert.equal(rat.state,'recover');assert.ok(rat.broken);
        }
    });

    it('the first pad is in plain sight from the door',()=>{
        for(let seed=1;seed<40;seed++){
            const {game,cat}=boss('summoner',3,seed);
            assert.ok(sees(cat,{x:4.9,z:-3.6},game.boxes,.1),'seed '+seed);
            for(const n of game.nodes)assert.ok(game.free(n,.45));
        }
    });

    it('ignoring every summoning never fills the room, and the helpers are worth nothing',()=>{
        const {game,cat,rat}=boss('summoner');
        for(let round=0;round<3;round++){
            for(let t=0;t<60*60;t++){game.safe=1;game.update(1/60,cat);assert.ok(game.rats.length<=4);}
            assert.equal(game.rats.filter(r=>r.extra).length,3);
            assert.ok(game.rats.every(r=>!r.mod&&r.kind!=='medic'));
            if(round<2)bruise(game,rat);
        }
        const helper=game.rats.find(r=>r.extra),{shaken,downed}=game;game.drops=[];game.hearts=1;
        game.damage(helper,99);game.shake(helper,cat);
        assert.deepEqual([game.shaken,game.downed,game.drops.length],[shaken,downed,0]);
        bruise(game,rat);
        assert.equal(rat.state,'dizzy');assert.ok(game.nodes.every(n=>!n.live));
        for(let t=0;t<90;t++)game.update(1/60,cat);
        assert.equal(game.rats.length,1);assert.equal(game.phase,'fight');
        game.shake(rat,cat);assert.equal(game.phase,'won');
    });

    it('the last part lights a second sigil while the first still burns',()=>{
        const {game,cat,rat}=boss('summoner');bruise(game,rat);bruise(game,rat);assert.equal(rat.round,2);
        until(game,cat,()=>game.nodes.filter(n=>n.live).length===2);
        const [a,b]=game.nodes.filter(n=>n.live);hitNode(game,a,99);
        assert.ok(!a.live&&b.live);until(game,cat,()=>rat.state==='recover');assert.ok(rat.broken);
    });

    it('the beam hits only its own lane, and a cat that walks out is safe',()=>{
        for(let seed=1;seed<=24;seed++)for(const leave of [false,true]){
            const {game,cat,rat}=boss('alien',4,seed);game.boxes=game.boxes.filter(b=>b.kind==='emitter');
            Object.assign(cat,{x:(seed%5-2)*1.5,z:3+seed%3});
            for(let t=0;t<900&&!game.beam;t++){game.safe=1;game.update(1/60,cat);}
            const b=game.beam;assert.equal(b.phase,'preview');game.safe=0;const hits=game.hits;
            // Out through the edge where the beam starts, at walking pace.
            const a=b.from-b.dir*.25,d=Math.hypot(cat.x-b.x,cat.z-b.z),goal={x:Math.max(-6.6,Math.min(6.6,b.x+Math.sin(a)*Math.min(d,5))),z:Math.max(-8.6,Math.min(8.6,b.z+Math.cos(a)*Math.min(d,5)))};
            for(let t=0;t<400&&game.beam;t++){
                if(leave){const l=Math.hypot(goal.x-cat.x,goal.z-cat.z),step=Math.min(l,3.7/60);if(l>.01){cat.x+=(goal.x-cat.x)/l*step;cat.z+=(goal.z-cat.z)/l*step;}}
                game.shots=[];game.update(1/60,cat);
            }
            assert.equal(game.hits-hits,leave?0:1,'seed '+seed);assert.equal(rat.state,'recover');
        }
    });

    it('furniture stops the beam, and a dodge through it is a perfect one',()=>{
        const {game,cat,rat}=boss('alien');Object.assign(cat,{x:0,z:4});game.boxes=[{i:9,kind:'crate',x:0,z:2.6,hx:.7,hz:.5,c:1,s:0}];
        rat.pattern=0;until(game,cat,()=>game.beam);game.safe=0;
        for(let t=0;t<400&&game.beam;t++)game.update(1/60,cat);assert.equal(game.hits,0);
        game.boxes=[];rat.pattern=0;until(game,cat,()=>game.beam?.phase==='sweep');game.safe=0;
        for(let t=0;t<120&&!game.threat(cat);t++)game.update(1/60,cat);
        assert.equal(game.threat(cat),game.beam);game.dodge(cat,1,0);assert.equal(game.perfects,1);
        for(let t=0;t<60;t++)game.update(1/60,cat);assert.equal(game.hits,0);
    });

    it('the well bends shots from both sides, waits during a time stop and swallows what comes close',()=>{
        const {game,cat}=boss('alien');game.boxes=[];game.rats=[game.boss];Object.assign(game.boss,{x:0,z:-8});
        const shot=mine=>({x:-3,z:1.5,dx:1,dz:0,speed:6,mine,kind:mine?'ufo':'hex',damage:1,push:0,left:20,bounce:0,pass:9,r:.06});
        for(const mine of [true,false]){
            game.field={x:0,z:0,r:3.3,warm:1,t:2};game.shots=[shot(mine)];const [s]=game.shots;
            game.fly(.1,mine?.1:0,cat);if(!mine){assert.equal(s.x,-3);game.fly(.1,.1,cat);}
            for(let t=0;t<20&&!s.dead;t++)game.fly(1/60,1/60,cat);
            assert.ok(s.dz<0&&Math.abs(Math.hypot(s.dx,s.dz)-1)<1e-6);
            Object.assign(s,{x:.1,z:0,dead:false});game.shots=[s];game.fly(1/60,1/60,cat);assert.equal(game.shots.length,0);
        }
        game.choose('homing');game.phase='fight';game.field.t=2;game.shots=[shot(true)];
        for(let t=0;t<200;t++)game.fly(1/60,1/60,cat);assert.ok(game.shots.every(s=>Number.isFinite(s.x+s.z)));
    });

    it('only broken batteries drop the shield, and a retry clears the laboratory',()=>{
        const {game,cat,rat}=boss('alien');bruise(game,rat);bruise(game,rat);
        assert.ok(rat.shield&&game.nodes.every(n=>n.live));
        const {hp}=rat;game.damage(rat,50);assert.equal(rat.hp,hp);
        hitNode(game,game.nodes[0],99);game.damage(rat,50);assert.equal(rat.hp,hp);
        hitNode(game,game.nodes[1],99);assert.equal(rat.shield,false);assert.equal(rat.state,'recover');
        game.damage(rat,5);assert.equal(rat.hp,hp-5);
        until(game,cat,()=>game.beam);game.reset();
        assert.ok(!game.beam&&!game.field&&!game.boss&&!game.nodes.length&&game.floor===1);
    });

    it('a captured rat makes room for the next elite, a dizzy one does not',()=>{
        const {game}=duel();game.floor=6;game.random=()=>0;game.rats=[];
        const [a,b,c]=[0,1,2].map(x=>game.addRat('recruit',{x,z:0}));promote(game,a);promote(game,b);
        a.hp=0;a.state='dizzy';promote(game,c);assert.ok(!c.mod);
        a.state='flag';promote(game,c);assert.ok(c.mod);
    });

    it('only the third room has a second door, and the lounge pays three cards',()=>{
        const game=new Ratshot(roll());
        for(const [stage,doors] of [[0,1],[1,1],[2,2],[3,1],[4,0]]){game.enter(stage);assert.equal(game.doors.length,doors);}
        game.enter(2);game.through(game.doors[1]);
        assert.equal(game.room,'lounge');
        game.waves=[];game.rats=[];run(game,{x:0,z:5},.1);
        assert.equal(game.due,3);assert.equal(game.elite,true);
        game.choose('quick');game.choose('fur');assert.equal(game.phase,'clear');
        game.choose('double');assert.equal(game.phase,'open');
    });

    it('rooms are furnished without blocking the entrance, the doors or a rat',()=>{
        for(let seed=1;seed<60;seed++)for(let stage=0;stage<4;stage++){
            const game=new Ratshot(roll(seed));game.enter(stage);
            assert.ok(game.free(game.start,.4),game.room+' entrance');
            for(const d of game.doors)assert.ok(game.free({x:d.x,z:-HZ+.8},.4),game.room+' door');
            for(const r of game.rats)assert.ok(game.free(r,.3),game.room+' rat');
        }
    });

    it('the Sardine Tank only takes damage when it is open, and a returned can hurts it',()=>{
        const game=new Ratshot(roll()),cat={x:0,z:6};
        game.enter(4);
        const {tank}=game,shot={x:0,z:0,dx:0,dz:-1,kind:'pistol',damage:3};
        game.hitTank(shot);assert.deepEqual(tank.wheels,[6,6,6,6]);
        tank.state='crash';for(let i=0;i<8;i++)game.hitTank(shot);
        assert.equal(tank.part,1);
        game.rats=[];game.boxes=[];game.shots=[{x:0,z:3,dx:0,dz:1,speed:4,mine:false,kind:'can',damage:7,push:0,left:20,bounce:0,r:.26},{x:0,z:4,dx:0,dz:-1,speed:15,mine:true,kind:'pistol',damage:1,push:0,left:9,bounce:0,r:.06}];
        tank.t=9;for(let i=0;i<80;i++){game.safe=1;game.update(1/60,cat);}
        assert.equal(game.returned,1);
        assert.equal(tank.cannon,13);
        tank.state='load';tank.cannon=1;game.hitTank(shot);
        assert.equal(tank.part,2);
        tank.hatch=1;tank.driver=1;game.hitTank(shot);
        cat.x=tank.x;cat.z=tank.z+2.5;
        assert.equal(game.pounceTarget(cat),tank);
        assert.ok(game.pounce(cat));run(game,cat,.5);
        assert.equal(game.phase,'won');
        assert.equal(shotMarks('won',false),1000);assert.equal(shotMarks('won',true),2000);assert.equal(shotMarks('lost',true),0);
    });
});

describe('Wardrobe',()=>{
    it('every coat and hat has a film, a photo and a line in all three languages',async()=>{
        const {COSTUME_FILMS}=await import('../src/game/wardrobeFilms.js');
        const {COAT_MILESTONES,HATS,SPECIAL_COATS}=await import('../src/game/wardrobe.js');
        const {existsSync}=await import('node:fs');
        const ids=['original',...COAT_MILESTONES,...SPECIAL_COATS,...HATS].map(item=>item.id??item);
        assert.deepEqual(Object.keys(COSTUME_FILMS).sort(),[...ids,'none'].sort());
        assert.equal(new Set(Object.values(COSTUME_FILMS).map(film=>film.title)).size,ids.length+1);
        for(const lang of ['en','ja','my']){
            const text=(await import(`../src/i18n/${lang}.js`)).default;
            for(const id of [...ids,'none'])assert.ok(text['film.'+id],lang+' '+id);
        }
        for(const id of ids)assert.ok(existsSync(new URL(`../public/wardrobe/${id}.webp`,import.meta.url)),id+' photo');
    });
});

import {createZenProfile, napThief, visitorFor, PROFILE_KEY, SOUVENIRS, STYLES, UPGRADES as HOME_UPGRADES} from '../src/game/zenProfile.js';

describe('Zen profile', () => {
    function fixture(){
        const data=new Map();
        const load=()=>createZenProfile({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
        return {data,load,w:load()};
    }
    it('protects deposits, charges upgrades once and settles only the remaining pocket',()=>{
        const {w,load}=fixture();
        w.rename('  Mochi ');
        w.earn(100);
        w.begin();
        w.earn(700,true);
        assert.equal(w.buy('cushion'),false);
        assert.equal(w.deposit(),700);
        assert.equal(w.deposit(),0);
        assert.equal(w.buy('cushion'),true);
        assert.equal(w.buy('cushion'),false);
        assert.equal(w.score,700);
        w.earn(101);
        assert.deepEqual(w.finish(true),{amount:50,forfeited:51});
        assert.equal(w.finish(),null);
        assert.deepEqual(load().profile,{market:readMarket(),name:'Mochi',bank:250,lifetime:801,best:801,rats:1,runs:1,owned:['cushion'],
            souvenirs:[],styles:['barn'],style:'barn',instincts:{scrolls:[],worn:[]},saga:{chapter:0,wins:0,last:null,reunited:false,wait:0},news:[],last:{lost:true,room:null}});
    });
    it('banks all on exit and retains the best across runs',()=>{
        const {w}=fixture();
        for(const points of [100000,100]){
            w.begin();
            assert.equal(w.score,0);
            w.earn(points);
            assert.equal(w.finish().amount,points);
        }
        assert.equal(w.buy('missing'),false);
        assert.equal(w.buy('mansion'),false);
        for(const u of HOME_UPGRADES)assert.equal(w.buy(u.id),true);
        assert.equal(w.profile.bank,29600);
        assert.equal(w.profile.best,100000);
        assert.equal(w.profile.runs,2);
    });
    it('gives back what the cabinet cost, once',()=>{
        const {data,load}=fixture();
        data.set(PROFILE_KEY,'{"bank":100,"owned":["post","cabinet"]}');
        const w=load();
        assert.equal(w.profile.bank,15100);assert.deepEqual(w.profile.owned,['post']);
        assert.equal(w.takeRefund(),15000);assert.equal(w.takeRefund(),0);
        const again=load();
        assert.equal(again.profile.bank,15100);assert.equal(again.takeRefund(),0);
    });
    it('keeps the bank out of casino stakes and counts only profit as new earnings',()=>{
        const {w}=fixture();
        w.begin();w.earn(1500);w.deposit();
        assert.equal(w.exchange(-1000),1500);
        w.earn(2000);
        assert.equal(w.exchange(-1000),2500);
        assert.equal(w.exchange(-1000),2500);
        w.exchange(1250);w.exchange(1250);
        assert.equal(w.profile.lifetime,3750);
        assert.equal(w.pocket,2250);
        w.exchange(-1000);w.exchange(0);
        w.finish();
        assert.equal(w.profile.bank,2750);
    });
    it('handles corrupt data and unavailable storage',()=>{
        const {data,load}=fixture();
        data.set(PROFILE_KEY,'{"bank":-1,"owned":["post","post","unknown"]}');
        assert.deepEqual(load().profile.owned,['post']);
        assert.equal(load().profile.bank,0);
        data.set(PROFILE_KEY,'{');
        assert.equal(load().failed,true);
        const w=createZenProfile(null);
        w.begin();w.earn(500);w.finish();
        assert.equal(w.failed,true);
        assert.equal(w.profile.bank,500);
    });
});

import {existsSync} from 'node:fs';
import {CHAINS,JOBS,ROOMS,RANKS,REWARDS,job,rankOf} from '../src/game/zenGuild.js';

describe('Zen reputation and contracts',()=>{
    function start(rep=0,offers=['catch','scout','tree']){
        const data=new Map([[PROFILE_KEY,JSON.stringify({guild:{rep,offers}})]]);
        const reload=()=>createZenProfile({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
        const w=reload();
        w.begin();
        const g=w.guild;
        return {w,g,reload,value:id=>g.state.active.find(a=>a.id===id)?.n};
    }
    it('keeps all 25 notices reachable and gates tiers and slots by permanent rank',()=>{
        assert.equal(new Set(JOBS.filter(j=>!j.chain).map(j=>j.id)).size,25);
        assert.equal(new Set(JOBS.map(j=>j.id)).size,JOBS.length);
        RANKS.forEach((rep,i)=>{
            assert.equal(rankOf(rep),i+1);
            if(rep)assert.equal(rankOf(rep-1),i);
        });
        const {g}=start(249);
        assert.equal(g.accept('ufo'),false);
        assert.ok(g.accept('catch'));
        assert.equal(g.accept('tree'),false);
        g.event('catch',{kind:'dumb'});
        assert.equal(g.rank(),2);
        assert.equal(g.slots(),2);
        assert.ok(g.accept('tree'));
        assert.equal(start(3000).g.slots(),3);
    });
    it('keeps active notices through rotation, rerolls, death and reload',()=>{
        const {w,g,reload}=start();
        g.accept('catch');g.event('catch',{kind:'scout'});
        assert.ok(g.reroll());assert.equal(g.reroll(),false);
        g.tick(45.2,false,0);w.finish(true);
        const next=reload();next.begin();
        assert.equal(next.guild.state.remaining,854.8);
        assert.equal(next.guild.state.rep,2);
        assert.equal(next.guild.reroll(),false);
        next.guild.tick(855,false,0);
        assert.ok(next.guild.reroll());
        assert.equal(new Set(next.guild.state.offers).size,3);
        assert.equal(next.guild.state.offers.includes('catch'),false);
        assert.equal(next.guild.state.active[0].n,1);
    });
    it('deposits one reward, excludes practice events and never boosts the leaderboard',()=>{
        const {w,g,reload}=start();
        g.accept('scout');
        assert.equal(g.resolve('scout',true),false);
        for(let i=0;i<3;i++)g.event('catch',{kind:'scout'});
        assert.ok(g.resolve('scout',true));
        assert.equal(g.resolve('scout',true),false);
        assert.equal(w.score,0);assert.equal(w.pocket,0);
        w.finish(true);g.event('ufo');g.event('win',{room:'lab'});
        assert.equal(g.state.rep,66);
        const next=reload();
        assert.equal(next.profile.bank,400);
        assert.equal(next.profile.lifetime,400);
        assert.equal(next.guild.state.claimed,1);
        assert.equal(next.guild.state.active.length,0);
    });
    it('retains finished streaks but resets incomplete ones on a miss or damage',()=>{
        const {g,value}=start(8000,['safe','untouched','perfect']);
        for(const id of [...g.state.offers])g.accept(id);
        for(let i=0;i<15;i++)g.event('catch',{kind:'pouncer'});
        g.event('damage');assert.equal(value('safe'),15);assert.equal(value('untouched'),0);
        g.event('qte',{success:true,perfect:true});
        g.event('qte',{success:true,perfect:false});assert.equal(value('perfect'),0);
        g.event('qte',{success:true,perfect:true});g.event('qte',{success:false});
        assert.equal(value('perfect'),0);
        assert.equal(g.state.rep,8049);
    });
    it('requires distinct rooms and a profitable casino trip, and handles gold stealth escapes',()=>{
        const {g,value}=start(8000,['rooms','wheel','ghost']);
        for(const id of [...g.state.offers])g.accept(id);
        g.event('win',{room:'casino',profit:0});assert.equal(value('rooms'),0);
        g.event('win',{room:'heist',alarm:1,bank:4});assert.equal(value('ghost'),0);
        for(const room of ROOMS)g.event('win',{room,profit:5,alarm:0,bank:3});
        assert.equal(value('rooms'),5);assert.equal(value('ghost'),1);assert.equal(value('wheel'),1);
    });
    it('counts a whole undamaged night, unique trees and fractional sprint distance',()=>{
        const {g,value,w,reload}=start(3000,['dawn','tree','run']);
        for(const id of [...g.state.offers])g.accept(id);
        g.tick(1,true,2.5);g.tick(1,false,3.25);assert.equal(value('dawn'),0);
        g.tick(1,true,0);g.event('damage');g.tick(1,false,0);assert.equal(value('dawn'),0);
        g.tick(1,true,0);g.tick(1,false,0);assert.equal(value('dawn'),1);
        for(const key of ['one','one','two'])g.event('tree',{key});
        assert.equal(value('tree'),2);
        w.finish();assert.equal(reload().guild.state.active.find(a=>a.id==='run').n,5.75);
    });
    it('awards exact event amounts and allows penalty-free abandonment',()=>{
        const {g}=start(8000,['gold','ufo','ritual']);
        assert.ok(g.accept('gold'));assert.ok(g.resolve('gold',false));
        g.event('catch',{kind:'dumb',golden:true});
        g.event('ritual');g.event('ufo');g.event('win',{room:'lab'});
        assert.equal(g.state.rep,8170);assert.equal(g.state.claimed,0);
    });
});

import {zenHomeSpot,BOARD_X,BOARD_Z} from '../src/game/zenHomePlacement.js';
import {SPOTS as farmSpots} from '../src/world/farmPlan.js';

describe('Zen home placement',()=>{
    const yard={trees:[],bushes:[],puddles:[]};
    const den=farmSpots.doghouse;
    it('faces into the yard directly across from the doghouse',()=>{
        const {x,z,yaw}=zenHomeSpot(yard,[]);
        const radius=Math.hypot(x,z);
        assert.ok(Math.abs(radius-(PLAY_RADIUS-3))<1e-6);
        assert.ok(x*den.x+z*den.z<0 && Math.abs(x*den.z-z*den.x)<1e-6);
        assert.ok(Math.abs(Math.sin(yaw)*x+Math.cos(yaw)*z+radius)<1e-6);
    });
    it('lands the cat in the clear just outside the entrance, even when the first landing is obstructed',()=>{
        const first=zenHomeSpot(yard,[]);
        const obstacle={...first.spawn,radius:.6};
        const next=zenHomeSpot(yard,[obstacle]);
        for(const {x,z,yaw,spawn} of [first,next]){
            assert.ok(Math.abs(spawn.x-x-2.35*Math.sin(yaw))<1e-6);
            assert.ok(Math.abs(spawn.z-z-2.35*Math.cos(yaw))<1e-6);
            assert.ok(clearGardenSpot(spawn,yard,1));
        }
        assert.ok(distance(next.spawn,obstacle)>1+obstacle.radius);
    });
    it('moves along the edge when the house or noticeboard would be blocked',()=>{
        const p=zenHomeSpot(yard,[]);
        const rock={x:p.x+BOARD_X*Math.cos(p.yaw)+BOARD_Z*Math.sin(p.yaw),
            z:p.z-BOARD_X*Math.sin(p.yaw)+BOARD_Z*Math.cos(p.yaw),radius:1};
        const world={...yard,puddles:[{...p,radius:5}]};
        for(const w of [yard,world]){
            const q=zenHomeSpot(w,[rock]);
            assert.ok(Math.hypot(q.x,q.z)>=PLAY_RADIUS-8.001);
            assert.ok(q.x*den.x+q.z*den.z<0);
            assert.ok(clearGardenSpot(q,w,2.3));
            const board={x:q.x+BOARD_X*Math.cos(q.yaw)+BOARD_Z*Math.sin(q.yaw),
                z:q.z-BOARD_X*Math.sin(q.yaw)+BOARD_Z*Math.cos(q.yaw)};
            assert.ok(distance(board,rock)>2.4);
            assert.ok(clearGardenSpot(board,w,1.4));
        }
    });
});

import {wakeMotion,WAKE_SECONDS} from '../src/game/zenWake.js';

describe('Zen wake-up cinematic',()=>{
    it('lifts the head, stretches, walks, then settles behind the cat',()=>{
        assert.equal(wakeMotion(0).sleep,1);
        const stretch=wakeMotion(1.85);
        assert.equal(stretch.sleep,0);
        assert.equal(stretch.bow,1);
        assert.equal(stretch.walk,0);
        const steps=wakeMotion(3);
        assert.equal(steps.bow,0);
        assert.equal(steps.stride,1);
        assert.equal(steps.turn,0);
        let prev=wakeMotion(0);
        for(let i=1;i<=180;i++){
            const m=wakeMotion(i*WAKE_SECONDS/180);
            assert.ok(m.walk>=prev.walk&&m.turn>=prev.turn);
            prev=m;
        }
        assert.deepEqual(wakeMotion(WAKE_SECONDS),{sleep:0,bow:0,walk:1,stride:0,turn:1});
    });
    it('allows space to walk past the roof and avoids blocked paths',()=>{
        const empty={trees:[],bushes:[],puddles:[]};
        const mansion=['cottage','mansion'];
        const {spawn}=zenHomeSpot(empty,[],mansion);
        const rock={...spawn,radius:.6};
        const home=zenHomeSpot(empty,[rock],mansion);
        assert.ok(distance(home,home.spawn)>4);
        for(let d=1;d<=4.4;d+=.1){
            const x=home.x+Math.sin(home.yaw)*d,z=home.z+Math.cos(home.yaw)*d;
            assert.ok(distance({x,z},rock)>1);
        }
    });
});

describe('Casa Gato',()=>{
    function house(saved={}){
        const data=new Map([[PROFILE_KEY,JSON.stringify(saved)]]);
        const load=()=>createZenProfile({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
        return {load,w:load()};
    }
    it('keeps the pockets of a run that was cut off, once',()=>{
        const {w,load}=house();
        w.begin();w.earn(1500);w.deposit();w.earn(700);
        const next=load();
        assert.equal(next.profile.bank,2200);assert.equal(next.profile.best,2200);assert.equal(next.profile.runs,1);
        assert.equal(next.takeRecovered(),700);assert.equal(next.takeRecovered(),0);
        assert.equal(load().profile.bank,2200);
        next.begin();next.earn(1200);next.exchange(-1000);
        assert.equal(load().takeRecovered(),1200);
        w.finish();
        assert.equal(load().takeRecovered(),0);
    });
    it('builds the name and the yard outside Zen, but never moves a contract there',()=>{
        const {w,load}=house({guild:{offers:['catch','burrow','run'],rep:800}});
        w.begin();w.guild.accept('catch');w.finish();
        w.guild.outside('catch',{kind:'scout'});w.guild.outside('clear');
        w.guild.outside('win',{room:'casino',profit:0});w.guild.outside('win',{room:'heist'});w.guild.outside('win',{room:'heist'});
        assert.equal(w.guild.state.rep,800+2+20+60);assert.equal(w.guild.state.active[0].n,0);
        const next=load();
        assert.deepEqual(next.profile.souvenirs,['heist']);
        assert.deepEqual(next.takeNews(),['heist']);assert.deepEqual(load().takeNews(),[]);
        w.begin();w.guild.outside('clear');assert.equal(w.guild.state.rep,882);
        assert.ok(ROOMS.every(id=>SOUVENIRS.includes(id)));assert.ok(Object.keys(CHAINS).every(id=>SOUVENIRS.includes(id)));
    });
    it('sends the three letters of a chain in order and pays the souvenir with the last',()=>{
        const {w,load}=house({guild:{offers:['boot1','boot2','catch']}});
        w.begin();
        const g=w.guild;
        assert.equal(g.state.offers.includes('boot2'),false);
        assert.ok(g.accept('boot1'));
        for(let i=0;i<15;i++)g.event('catch',{kind:'dumb'});
        w.finish();
        // Claiming works at home, between runs.
        assert.ok(g.resolve('boot1',true));assert.equal(g.state.offers[0],'boot2');
        w.begin();assert.ok(g.accept('boot2'));g.tick(1,false,400);assert.ok(g.resolve('boot2',true));
        assert.ok(g.accept('boot3'));
        for(let i=0;i<2;i++)g.event('catch',{kind:'pouncer'});
        assert.deepEqual(w.profile.souvenirs,[]);assert.ok(g.resolve('boot3',true));
        assert.deepEqual(load().profile.souvenirs,['boot']);
        for(let i=0;i<40;i++){g.state.rerolled=false;g.reroll();assert.ok(g.state.offers.every(id=>!id.startsWith('boot')));}
    });
    it('sells each look once and keeps the score when a rat steals',()=>{
        const {w,load}=house({bank:9000});
        assert.equal(w.paint('space'),false);assert.ok(w.paint('western'));assert.ok(w.paint('barn'));assert.ok(w.paint('western'));
        assert.equal(w.profile.bank,1000);assert.equal(load().profile.style,'western');
        assert.equal(STYLES[0].price,0);
        w.begin();w.earn(1000);
        assert.equal(w.steal(2000),0);assert.equal(w.steal(100),100);
        assert.equal(w.score,1000);assert.equal(w.pocket,900);
        w.giveBack(100);assert.equal(w.pocket,1000);
        w.steal(100);assert.equal(w.finish().amount,900);
        assert.equal(napThief(199,()=>0),0);assert.equal(napThief(5000,()=>.9),0);
        assert.equal(napThief(1000,()=>0),100);assert.equal(napThief(90000,()=>0),500);
    });
    it('sends a visitor who knows how the last run went',()=>{
        const last=(room,lost=false)=>({runs:2,last:{room,lost}});
        assert.equal(visitorFor({runs:0,last:{lost:true,room:null}},10),null);
        assert.equal(visitorFor(last('casino',true),1),'slick');
        assert.equal(visitorFor(last(null,true),1),'farmer');
        assert.equal(visitorFor(last(null),9),null);
        assert.equal(visitorFor({...last(null),runs:3},9),'rat');
        assert.equal(visitorFor({...last(null),runs:3},1),'farmer');
    });
});

import {dogEscapeSpot} from '../src/game/dogEscape.js';

describe('Dog QTE escape',()=>{
    const world={trees:[{x:0,z:19,trunkRadius:1}],puddles:[{x:-19,z:0,radius:4}],bushes:[{x:0,z:-19,coverRadius:2}]};
    it('finds clear ground outside the reach of both dogs and pouncers, including near the fence',()=>{
        for(const origin of [{x:0,z:0},{x:39,z:0},{x:-23,z:-31}]){
            const dogs=[origin,{x:origin.x-18,z:origin.z}];
            const hazards={dogs,pouncers:[{x:13,z:13}],props:[{x:19,z:0,radius:1}],home:{x:-28,z:13},burrow:{x:18,z:-4},ritual:{x:-8,z:14}};
            for(let i=0;i<32;i++){
                const p=dogEscapeSpot(origin,world,hazards,()=>i/32);
                assert.ok(p&&clearGardenSpot(p,world,1.15));
                assert.ok(Math.hypot(p.x,p.z)<=PLAY_RADIUS-3);
                assert.ok(dogs.every(d=>distance(p,d)>=17));
                assert.ok(distance(p,hazards.pouncers[0])>=6);
                assert.ok(distance(p,hazards.props[0])>=2.15);
                assert.ok(distance(p,hazards.home)>=6&&distance(p,hazards.burrow)>=3&&distance(p,hazards.ritual)>=7);
            }
        }
    });
    it('never materializes inside an obstacle if no landing is available',()=>{
        const blocked={...world,puddles:[{x:0,z:0,radius:100}]};
        assert.equal(dogEscapeSpot({x:0,z:0},blocked,{dogs:[],pouncers:[],props:[]}),null);
    });
});

it('Hunt personal best celebrates first clears and only rewards faster finishes', async () => {
    const { huntRecord } = await import('../src/game/huntRecord.js');
    assert.deepEqual(huntRecord(94.5, null), { best: 94.5, first: true, improved: false, gain: null });
    assert.deepEqual(huntRecord(80.2, 94.5), { best: 80.2, first: false, improved: true, gain: '14.3s' });
    for (const time of [80.2, 100, 0, NaN]) {
        assert.deepEqual(huntRecord(time, 80.2), { best: 80.2, first: false, improved: false, gain: null });
    }
    assert.equal(huntRecord(59.9, 120).gain, '1:00.1');
    assert.equal(huntRecord(42.01, 42.05).gain, '<0.1s');
});

it('Every reputation rank has a reward to peek at', () => {
    assert.equal(REWARDS.length, RANKS.length);
    REWARDS.forEach(({ kind, id, show }, i) => {
        // A peek never shows a notice that the rank does not bring.
        if (kind === 'letters') assert.deepEqual(show.map((n) => job(n).tier), Array(3).fill({ 0: 0, 2: 1, 4: 2, 6: 3 }[i]));
        else if (id) assert.ok(existsSync(new URL(`../public/wardrobe/${id}.webp`, import.meta.url)), id);
        else assert.ok(['slot', 'plate', 'lights'].includes(kind));
    });
    assert.ok(existsSync(new URL('../public/casa/lights.webp', import.meta.url)));
});

describe('The reward tin', () => {
    it('knocks once for every step up in rarity and keeps the best card for last', async () => {
        const { revealPlan } = await import('../src/ui/revealPlan.js');
        const plan = revealPlan([3, 0, 2]);
        assert.equal(plan.knocks.length, 4);
        assert.deepEqual(plan.locks.map((l) => l.i), [1, 2, 0]);
        assert.ok(plan.locks[0].at > plan.burst);
        // Even three legendary cards never keep the player from the next room for long.
        for (const tiers of [[0, 0, 0], [3, 3, 3], [1, 2, 3]]) assert.ok(revealPlan(tiers).end < 3.6);
        assert.ok(revealPlan([0, 0, 0]).end < 1.6);
        // A reroll skips the tin and goes straight to the reels.
        const again = revealPlan([0, 1, 0], false);
        assert.equal(again.burst, 0);
        assert.deepEqual(again.knocks, []);
    });
});

describe('The cat’s journal',()=>{
    const shelf=()=>{const box={};return {box,getItem:k=>box[k]??null,setItem:(k,v)=>{box[k]=v;}};};
    it('keeps everybody it has met and what has been read',()=>{
        const storage=shelf(),book=createBestiary(storage),news=[];
        book.onChange(id=>news.push(id));
        assert.equal(book.see('dumb'),true);assert.equal(book.see('dumb'),false);assert.equal(book.see('nobody'),false);
        assert.ok(book.met('dumb')&&book.fresh('dumb'));
        book.read('dumb');book.read('scout');
        assert.deepEqual(news,['dumb',null]);
        const again=createBestiary(storage);
        assert.ok(again.met('dumb'));assert.equal(again.fresh('dumb'),false);assert.equal(again.count,1);
        assert.deepEqual(again.tally(CHAPTERS[0]),{n:1,all:10});
    });
    it('survives a damaged or a blocked save',()=>{
        assert.equal(createBestiary({getItem:()=>'{"seen":5,"read":["x"]}',setItem(){}}).count,0);
        const book=createBestiary({getItem(){throw new Error();},setItem(){throw new Error();}});
        assert.equal(book.see('don'),true);assert.ok(book.met('don'));
    });
    it('has a page, a portrait and every text for every enemy',async()=>{
        const {existsSync}=await import('node:fs'),{SOLDIERS}=await import('../src/game/ratshotRules.js'),{MODIFIERS}=await import('../src/game/ratshotElites.js');
        const {BOSSES}=await import('../src/game/ratshotBosses.js'),{FOES}=await import('../src/game/fightRules.js'),{guests}=await import('../src/game/casinoLayout.js');
        assert.equal(new Set(PAGES).size,PAGES.length);
        for(const id of [...Object.keys(SOLDIERS).map(soldierPage),...MODIFIERS,...BOSSES.filter(id=>id!=='tank'),...Object.keys(FOES).map(fighterPage),...guests.map(g=>regularPage(g.id))])assert.ok(PAGES.includes(id),id);
        for(const lang of ['en','ja','my']){
            const text=(await import(`../src/i18n/notes-${lang}.js`)).default;
            for(const c of CHAPTERS){assert.ok(text['notes.'+c.id]&&text['notes.'+c.id+'.note']);for(const p of c.parts)if(p.id)assert.ok(text['notes.'+p.id]);}
            for(const id of PAGES){
                for(const part of ['name','real','habit0','why','quote'])assert.ok(text[`notes.${id}.${part}`],lang+' '+id+' '+part);
                for(const n of [0,1]){const habit=text[`notes.${id}.habit${n}`];if(habit)assert.match(habit,/^[^:：]+[:：]\s*\S/,lang+' '+id);}
            }
        }
        for(const id of PAGES)assert.ok(existsSync(new URL(`../public/journal/${id}.webp`,import.meta.url)),id);
    });
});

describe('The Underground Grand Prix',()=>{
    const track=buildTrack(SEWER);
    /** Drives until the flag. `driver` gets the race and answers with the input. */
    function drive(driver,race=new Racer(track),seconds=240){
        const events=[];
        for(let i=0;i<seconds*60&&race.phase!=='done';i++){race.update(1/60,driver(race));events.push(...race.drain());}
        return {race,events,count:type=>events.filter(e=>e.type===type).length};
    }
    const until=(race,done)=>{for(let i=0;i<60*200&&!done(race);i++)race.update(1/60,autopilot(race));assert.ok(done(race));};
    it('has six closed circuits without folds, crossings or a gate over the gap',()=>{
        assert.equal(CIRCUIT_IDS.length,6);
        for(const id of CIRCUIT_IDS){
            const road=buildTrack(CIRCUITS[id]),{samples,count,step,ramp,length,fork}=road;
            for(let i=0;i<count;i++){
                const a=samples[i],b=samples[(i+1)%count];
                assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-step)<.05);
                assert.ok(1/Math.abs(a.bend)>a.width/2,id+' bend at '+i);
                for(let j=i+24;j<count;j++)if(count-j+i>24)assert.ok(Math.hypot(a.x-samples[j].x,a.z-samples[j].z)>(a.width+samples[j].width)/2+1,id+' '+i+' '+j);
            }
            for(let g=0;g<GATES;g++){const s=g*length/GATES;assert.ok(s<ramp.lip-1||s>ramp.far+1,id);}
            // Everybody starts on the same straight, and the second road begins and ends on the first.
            assert.ok(Math.hypot(road.point(0).x,road.point(0).z-30)<.2,id);
            for(const [d,s] of [[0,fork.a],[fork.length,fork.b]]){const p=fork.point(d),q=road.point(s);assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.5,id);assert.ok(Math.abs(fork.toS(d)-s)<1e-6);}
            assert.ok(ramp.far<fork.a||ramp.from>fork.b,id);
            // Both edges of the gap are road.
            for(const s of [ramp.lip,ramp.far])assert.ok(Number.isFinite(road.ground(s)),id);
        }
    });
    it('lets a careful driver finish three laps without a fall, and drifting and boosting beat that',()=>{
        const slow=drive(r=>autopilot(r,false)),fast=drive(r=>autopilot(r));
        for(const {race,count} of [slow,fast]){
            assert.equal(race.phase,'done');assert.equal(race.laps.length,LAPS);assert.equal(race.falls,0);assert.equal(count('lap'),LAPS);
            assert.ok(Math.abs(race.laps.reduce((a,b)=>a+b)-race.time)<1e-6);
        }
        assert.ok(fast.race.time<slow.race.time-6);
        // Gold asks for more than careful driving and stays within reach on every circuit.
        for(const id of CIRCUIT_IDS){const road=buildTrack(CIRCUITS[id]),{gold}=CIRCUITS[id];for(const skill of [false,true]){const {race}=drive(r=>autopilot(r,skill),new Racer(road));assert.equal(race.falls,0);assert.ok(skill?race.time<gold-3:race.time>gold,id+' '+race.time);}}
    });
    it('gives the same time for the same driving at every frame rate',()=>{
        const at=fps=>{const race=new Racer(track);for(let i=0;i<fps*20;i++)race.update(1/fps,{throttle:1});return race.total;};
        assert.ok(Math.abs(at(30)-at(120))<.2);
    });
    it('never awards a lap for going back and forth over the line',()=>{
        const race=new Racer(track);
        for(let turn=0;turn<6;turn++)for(const throttle of [1,-1])for(let i=0;i<150;i++)race.update(1/60,{throttle});
        assert.equal(race.laps.length,0);
        until(race,r=>r.laps.length===1);
        const {next,total}=race;
        for(let i=0;i<60*6;i++)race.update(1/60,{throttle:-1});
        assert.ok(race.kart.speed<0);
        while(race.total<total)race.update(1/60,autopilot(race,false));
        assert.equal(race.laps.length,1);assert.equal(race.next,next);
    });
    it('fills one can on blue sparks and two on gold, and none after a crash',()=>{
        for(const [charge,cans] of [[.3,0],[DRIFT_TIERS[0]+.05,1],[DRIFT_TIERS[1]+.05,2]]){
            const race=new Racer(track);until(race,r=>r.phase==='race'&&r.kart.speed>8);
            race.cans=0;race.drift=1;race.charge=charge;race.update(1/120,{throttle:1});assert.equal(race.cans,cans);
            race.cans=0;race.drift=1;race.charge=charge;race.release(false);assert.equal(race.cans,0);
        }
        const full=new Racer(track);full.cans=MAX_CANS;full.charge=2;full.release(true);assert.equal(full.cans,MAX_CANS);
    });
    it('spends a can only when there is one and only while racing',()=>{
        const race=new Racer(track);
        assert.equal(race.useCan(),false);
        until(race,r=>r.phase==='race');race.cans=1;race.boost=0;
        assert.equal(race.useCan(),true);assert.equal(race.cans,0);race.boost=0;assert.equal(race.useCan(),false);
    });
    it('fishes a slow jumper out on the far side and goes on',()=>{
        const race=new Racer(track);until(race,r=>r.phase==='race');
        race.put(track.ramp.lip-.4,0);race.next=Math.floor(race.total/(track.length/GATES))+1;race.kart.speed=4;
        const {events}=drive(()=>({throttle:0}),race,4);
        assert.ok(events.some(e=>e.type==='splash'));assert.equal(race.falls,1);assert.ok(race.s>track.ramp.far);assert.equal(race.kart.air,false);
        assert.equal(drive(r=>autopilot(r),race).race.phase,'done');
    });
    it('puts a stuck kart back on the road without a step forward',()=>{
        const race=new Racer(track);until(race,r=>r.total>60);
        const before=race.total;race.side=2;
        assert.equal(race.recover(),true);assert.equal(race.total,before);assert.equal(race.side,0);assert.equal(race.kart.speed,0);assert.equal(race.recover(),false);
        // On the ramp there is no run-up left, so it starts further back.
        race.held=0;race.put(track.ramp.lip-.2,0);race.recover();assert.ok(race.s<track.ramp.from);
    });
    it('survives a driver who only holds the pedal down, or steers one way for ever',()=>{
        for(const input of [{throttle:1},{throttle:1,steer:1},{throttle:1,steer:-1,drift:true},{throttle:-1,steer:.4}]){
            const {race}=drive(()=>input,undefined,40);
            for(const v of [race.kart.x,race.kart.y,race.kart.z,race.kart.speed,race.total])assert.ok(Number.isFinite(v));
            assert.ok(Math.abs(race.side)<=track.point(race.s).width/2);
        }
    });
    it('notices the wrong way and a kart that cannot move',()=>{
        const race=new Racer(track);until(race,r=>r.total>20);
        race.kart.yaw=race.kart.way=wrapAngle(race.kart.yaw+Math.PI);
        for(let i=0;i<90;i++)race.update(1/60,{throttle:1});
        assert.ok(race.isWrong);
    });
    it('keeps the best lap and race, and survives a damaged or blocked save',()=>{
        const box={},storage={getItem:k=>box[k]??null,setItem:(k,v)=>{box[k]=v;}};
        assert.equal(raceTrophy(storage),0);
        const first=recordRace('sewer',[30,29,31],storage);assert.ok(first.first&&first.news.lap&&first.news.race);assert.equal(raceTrophy(storage),1);
        const worse=recordRace('sewer',[28,35,35],storage);assert.deepEqual(worse.news,{lap:true,race:false});assert.deepEqual(raceRecord('sewer',storage),{lap:28,race:90});
        recordRace('sewer',[26,26,26],storage);assert.equal(raceTrophy(storage),1);noteCup(1,storage);assert.equal(raceTrophy(storage),2);assert.equal(raceRecord('sewer',storage).race,78);
        assert.deepEqual(raceRecord('sewer',{getItem:()=>'{"sewer":{"lap":"x","race":-4}}'}),{lap:null,race:null});
        assert.ok(recordRace('sewer',[30,30,30],{getItem(){throw new Error();},setItem(){throw new Error();}}).first);
    });
    it('writes times with hundredths',()=>{
        assert.equal(raceClock(0),'0:00.00');assert.equal(raceClock(65.439),'1:05.43');assert.equal(raceClock(119.999),'1:59.99');
    });
    it('drives every vehicle round, and none of them is best at everything',()=>{
        for(const id of Object.keys(VEHICLES))assert.equal(drive(r=>autopilot(r),new Racer(track,{vehicle:id})).race.phase,'done',id);
        for(const [id,v] of Object.entries(VEHICLES))if(!['sardine','cheese'].includes(id)){const all=['top','accel','turn','slide','charge','weight'].map(k=>v[k]);assert.ok(Math.max(...all)>1&&Math.min(...all)<1,id);}
        assert.equal(new Racer(track,{vehicle:'nothing'}).vehicle,'sardine');
    });
    const dicey=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
    function grandPrix(road,options={},skill=true){
        const race=new GrandPrix(road,{random:dicey(options.seed??7),...options}),events=[];
        for(let i=0;i<60*240&&race.phase!=='done';i++){race.update(1/60,autopilot(race.me,skill));if(race.me.item&&i%90===0)race.useItem();options.watch?.(race);events.push(...race.drain());}
        return {race,events,result:race.finishAll()};
    }
    it('brings all six to the flag on every circuit, with the dog, with the UFO and without',()=>{
        for(const id of CIRCUIT_IDS){
            const road=buildTrack(CIRCUITS[id]);
            for(const event of [null,'dog','ufo']){
                const {race,events,result}=grandPrix(road,{event,level:1,seed:id.length+3});
                assert.deepEqual(result.map(r=>r.place),[1,2,3,4,5,6]);assert.equal(new Set(result.map(r=>r.id)).size,6);
                for(let i=0;i<6;i++)assert.ok(result[i].time&&(!i||result[i].time>=result[i-1].time),id+' '+event);
                for(const r of race.racers)assert.equal(r.laps.length,LAPS);
                if(event==='dog')assert.ok(events.findIndex(e=>e.type==='dog')>=0);
                if(event==='ufo'){assert.ok(events.some(e=>e.type==='ufo'));assert.equal(race.course.fork,'branch');assert.ok(race.saucer.taken);}
            }
        }
    });
    it('opens the detour before the road goes, and never lifts it from under a kart',()=>{
        let opened=0,closed=0;
        grandPrix(track,{event:'ufo',watch(race){
            if(race.saucer&&race.course.fork==='both')opened++;
            if(race.course.fork==='branch')closed++;
            if(race.saucer?.taken)assert.ok(!race.racers.some(r=>r.path===track&&track.inFork(r.s)&&r.s>track.fork.a+4&&r.s<track.fork.b-4));
        }});
        assert.ok(opened>60*3&&closed>0);
    });
    it('counts a lap the same way on the shortcut, and lets the player choose it by steering',()=>{
        const short=new Racer(track,{course:{fork:'both'}});short.route=true;
        const {race}=drive(r=>autopilot(r),short);assert.equal(race.laps.length,LAPS);assert.ok(race.laps.every(v=>v>18));
        const free=new Racer(track,{course:{fork:'both'}}),{fork}=track;free.phase='race';free.put(fork.a+9,0);
        // Pushed sideways off the old road where the new one lies beside it.
        const p=fork.point(9.5);Object.assign(free.kart,{x:p.x,z:p.z,yaw:p.yaw,way:p.yaw,speed:5});for(let i=0;i<20;i++)free.update(1/60,{throttle:1});
        assert.equal(free.path,fork);
        const shut=new Racer(track);shut.phase='race';shut.put(fork.a+9,0);Object.assign(shut.kart,{x:p.x,z:p.z,yaw:p.yaw,way:p.yaw,speed:5});for(let i=0;i<20;i++)shut.update(1/60,{throttle:1});
        assert.equal(shut.path,track);
    });
    const started=(options={})=>{const race=new GrandPrix(track,{event:null,random:dicey(5),...options});while(race.phase!=='race')race.update(1/60,{});race.drain();return race;};
    it('protects with a bubble once, and after a hit for a while',()=>{
        const race=started(),{me}=race,other=race.racers[1];
        me.shield=5;assert.equal(race.strike(me,'banana',other),false);assert.equal(me.shield,0);assert.equal(me.spin,0);
        me.safe=0;assert.equal(race.strike(me,'banana',other),true);assert.ok(me.spin>0);
        // Nothing else gets through until the kart has had time to drive off again.
        for(const kind of ['yarn','ufo','rats','dog','banana'])assert.equal(race.strike(me,kind,other),false);
        assert.ok(me.safe>me.spin+2);
        while(me.safe>0)race.update(1/60,{throttle:1});
        assert.ok(me.kart.speed>5);assert.equal(race.strike(me,'ufo',other),true);
    });
    it('lets every item do its work',()=>{
        for(const item of ITEMS){
            const race=started(),{me}=race;for(let i=0;i<60;i++)race.update(1/60,autopilot(me,false));race.rank();race.drain();
            for(const r of race.racers){r.safe=0;r.shield=0;}
            me.item=item;const boost=me.boost;assert.equal(race.useItem(),true);assert.equal(me.item,null);assert.equal(race.useItem(),false);
            const hit=race.racers.filter(r=>r!==me&&r.safe>0);
            if(item==='fish')assert.ok(me.boost>boost);if(item==='soap')assert.ok(me.shield>0);if(item==='banana')assert.equal(race.traps.length,1);
            if(item==='whistle')assert.equal(race.blockers.length,3);if(item==='ufo'){assert.equal(hit.length,1);assert.ok(hit[0].lifted>0);}if(item==='yarn')assert.ok(hit.every(r=>r.slow>0));
        }
        assert.equal(started().useItem(),false);
    });
    it('gives the leader small things and the last kart strong ones',()=>{
        const tally=place=>{const random=dicey(11),n={};for(let i=0;i<4000;i++){const id=pickItem(place,random);n[id]=(n[id]??0)+1;}return n;};
        const first=tally(1),last=tally(6);
        assert.ok(!first.ufo&&!first.whistle&&first.banana>1000);assert.ok(last.fish>1000&&last.ufo>700&&!last.banana);
    });
    it('sends the dog in after half the race, tells it before the first bite and gives everybody a rest',()=>{
        for(const seed of [3,8,21]){
            const {events}=grandPrix(track,{event:'dog',level:1,seed,watch(race){if(!race.dog)assert.ok(race.leader.total<track.length*LAPS/2+1);}},false);
            const call=events.findIndex(e=>e.type==='dog'),bite=events.findIndex(e=>e.type==='hit'&&e.kind==='dog');
            assert.ok(call>=0&&(bite<0||bite>call));
        }
    });
    it('never sends the dog and the UFO to the same race',()=>{
        const random=dicey(3),n={};for(let i=0;i<3000;i++){const id=pickEvent(random)??'none';n[id]=(n[id]??0)+1;}
        assert.ok(n.ufo>200&&n.ufo<400&&n.dog>800&&n.dog<1200&&n.none>1300);
    });
    it('keeps a time trial free of rivals, items and surprises',()=>{
        const race=new GrandPrix(track,{trial:true,event:'ufo'});
        assert.equal(race.racers.length,1);assert.equal(race.event,null);assert.equal(race.course.fork,'main');assert.equal(race.boxes.length+race.crates.length+race.slicks.length,0);
        const alone=drive(r=>autopilot(r)).race.time;for(let i=0;i<60*200&&race.phase!=='done';i++)race.update(1/60,autopilot(race.me));
        assert.ok(Math.abs(race.me.time-alone)<1e-6);
    });
    it('leaves a careful driver a chance on Easy and asks for more on Normal',()=>{
        const mean=(level,skill)=>{let sum=0;for(const seed of [2,5,9,14])sum+=grandPrix(track,{level,event:null,seed},skill).race.me.place;return sum/4;};
        assert.ok(mean(0,false)<=2.5);assert.ok(mean(1,false)>=3);assert.ok(mean(1,true)<=2.5);
    });
    it('plays a cup over four different circuits and settles a tie',()=>{
        const cup=new Cup(dicey(4));assert.equal(new Set(cup.circuits).size,CUP_RACES);
        const order=ids=>ids.map((id,i)=>({id,place:i+1}));
        cup.note(order(['cat','pip','vex','bruno','miso','gouda']));cup.note(order(['pip','cat','vex','bruno','miso','gouda']));
        assert.equal(cup.over,false);assert.equal(cup.standings[0].points,CUP_POINTS[0]+CUP_POINTS[1]);assert.equal(cup.standings[0].id,'pip');
        cup.note(order(['vex','cat','pip','bruno','miso','gouda']));cup.note(order(['vex','cat','pip','bruno','miso','gouda']));
        assert.equal(cup.over,true);
        // Vex has as many points as nobody else, the cat more than Pip.
        assert.deepEqual(cup.standings.slice(0,3).map(r=>r.id),['cat','vex','pip']);assert.equal(cup.standings[0].points,31);assert.equal(cup.standings[1].points,30);
    });
    it('pays once a race and unlocks each prize for what was asked',()=>{
        assert.deepEqual([1,2,3,4,5,6].map(raceMarks),[1500,750,750,0,0,0]);
        assert.deepEqual(raceFeats({place:1,event:'dog',falls:0}),['race-first','race-dog','race-dry']);assert.deepEqual(raceFeats({place:2,event:'ufo',falls:0}),[]);assert.deepEqual(raceFeats({place:1,trial:true}),[]);assert.deepEqual(raceFeats({cup:true}),['race-cup']);
        const box={},storage={getItem:k=>box[k]??null,setItem:(k,v)=>{box[k]=v;}};
        for(const id of CIRCUIT_IDS){noteRaceWin(id,0,storage);noteRaceWin(id,0,storage);}
        assert.equal(hasGolden(raceCareer(storage)),false);assert.equal(raceCareer(storage).wins[0].length,6);
        for(const id of CIRCUIT_IDS){assert.equal(hasGolden(raceCareer(storage)),false);noteRaceWin(id,1,storage);}
        assert.equal(hasGolden(raceCareer(storage)),true);
        pickRace({vehicle:'roomba',level:1},storage);recordRace('rail',[20,20,20],storage);
        assert.deepEqual([raceCareer(storage).vehicle,raceCareer(storage).level,raceCareer(storage).wins[1].length],['roomba',1,6]);
        for(const bad of ['{','null','[1]','{"career":5}','{"career":{"wins":"x","cups":[-1,"2"],"vehicle":"tank","level":9}}'])assert.deepEqual(raceCareer({getItem:()=>bad}),{wins:[[],[]],cups:[0,0],vehicle:'sardine',level:0});
    });
    it('puts the cup in the yard only for a whole cup',()=>{
        const shelf={};const wallet=createZenProfile({getItem:k=>shelf[k]??null,setItem:(k,v)=>{shelf[k]=v;}});
        wallet.guild.outside('win',{room:'race'});assert.ok(!wallet.profile.souvenirs.includes('race'));
        wallet.guild.outside('win',{room:'race',cup:true});assert.ok(wallet.profile.souvenirs.includes('race'));
    });
    it('has a name and a line for everything in every language',async()=>{
        for(const lang of ['en','ja','my']){
            const text=(await import('../src/i18n/'+lang+'.js')).default,need=[...['random',...CIRCUIT_IDS].flatMap(id=>['race.c.'+id,'race.cd.'+id]),...Object.keys(VEHICLES).flatMap(id=>['race.v.'+id,'race.vd.'+id]),...['cat',...RIVAL_IDS].map(id=>'race.n.'+id),...ITEMS.map(id=>'race.i.'+id),
                ...['banana','yarn','rats','ufo','dog'].map(id=>'race.hit.'+id),...[1,2,3,4,5,6].map(n=>'race.place'+n),...['first','dry','dog','ufo','cup'].flatMap(id=>['ach.race-'+id+'.name','ach.race-'+id+'.detail'])];
            for(const key of need)assert.ok(text[key],lang+' '+key);
        }
    });
});

describe('Zen nights',()=>{
    const REP={1:0,2:250,3:750,5:3000,6:5000,7:8000};
    function profile(rank,extra={}){
        const data=new Map([[PROFILE_KEY,JSON.stringify({guild:{rep:REP[rank]},...extra})]]);
        const load=()=>createZenProfile({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
        return {w:load(),load};
    }
    it('teaches instincts by rank, wears one, and two from rank six',()=>{
        assert.equal(profile(1).w.instincts.toggle('eyes'),false);
        const {w,load}=profile(3);
        assert.equal(w.instincts.idle,true);
        assert.ok(w.instincts.toggle('eyes'));assert.equal(w.instincts.idle,false);
        assert.ok(w.instincts.toggle('paws'));
        assert.deepEqual(w.instincts.worn(),['paws']);assert.equal(w.instincts.wears('eyes'),false);
        assert.deepEqual(load().instincts.worn(),['paws']);
        w.instincts.toggle('paws');assert.deepEqual(w.instincts.worn(),[]);
        const six=profile(6).w.instincts;
        for(const id of ['eyes','paws','whisper'])six.toggle(id);
        assert.deepEqual(six.worn(),['paws','whisper']);assert.equal(six.toggle('ninth'),false);
    });
    it('learns the rare ones from scrolls only, once each, and survives a damaged save',()=>{
        const {w,load}=profile(7),rare=INSTINCTS.filter(i=>!i.rank).map(i=>i.id);
        assert.deepEqual(w.instincts.unread(),rare);assert.equal(w.instincts.known(rare[0]),false);assert.equal(w.instincts.learn('eyes'),false);
        for(const id of rare){assert.ok(w.instincts.learn(id));assert.equal(w.instincts.learn(id),false);}
        assert.deepEqual(load().instincts.unread(),[]);assert.ok(load().instincts.known(rare[1]));
        for(const instincts of [5,'x',{scrolls:'moon',worn:9},{scrolls:['eyes','what'],worn:['what','moon']}]){const {w:odd}=profile(1,{instincts});assert.deepEqual(odd.instincts.worn(),[]);assert.deepEqual(odd.profile.instincts.scrolls,[]);}
    });
    it('sells three different things and a scroll only while there is one to read',()=>{
        let rare=0;
        for(let i=0;i<600;i++){
            const stock=pickStock(Math.random,{scrolls:1});
            assert.equal(new Set(stock).size,3);assert.ok(stock.every(id=>TRADE_GOODS[id]));rare+=stock.includes('scroll');
            assert.ok(!pickStock(Math.random,{scrolls:0}).includes('scroll'));
        }
        assert.ok(rare>40&&rare<160);
        const kinds=new Set(Array.from({length:200},()=>openTin().kind));assert.deepEqual([...kinds].sort(),['angry','buff','marks']);
    });
    it('comes once a night, waits for a quiet moment and packs up after a sale',()=>{
        const visits=createNightVisits(()=>0),run=(seconds,options)=>{const seen=[];for(let i=0;i<seconds*10;i++){const e=visits.update(.1,{night:1,ready:true,spawn:()=>true,...options});if(e)seen.push(e);}return seen;};
        assert.deepEqual(run(60,{night:0}),[]);
        assert.deepEqual(run(30,{ready:false}),[]);assert.deepEqual(run(10,{spawn:()=>false}),[]);
        assert.deepEqual(run(20),['arrive']);assert.ok(visits.here);
        assert.deepEqual(run(STAY_SECONDS),['leave']);
        assert.deepEqual(run(300),[]);
        run(5,{night:0});assert.deepEqual(run(15),['arrive']);
        visits.sold();assert.deepEqual(run(8),['leave']);
    });
    it('sells the spell against dogs only while more than one is about',()=>{
        const share=dogs=>Array.from({length:400},()=>pickStock(Math.random,{dogs}).includes('repel')).filter(Boolean).length/400;
        assert.equal(share(0),0);assert.equal(share(1),0);assert.ok(share(2)>.55&&share(2)<.85);
        for(let i=0;i<200;i++)assert.equal(new Set(pickStock(Math.random,{dogs:3,scrolls:1})).size,3);
    });
    it('keeps a rank picked by hand and goes on adapting from where it was',()=>{
        const box={},storage={getItem:k=>box[k]??null,setItem:(k,v)=>{box[k]=v;},removeItem:k=>{delete box[k];}},skill=createQteSkill(storage);
        for(let i=0;i<4;i++)skill.record(true);
        assert.equal(skill.level,1);assert.equal(skill.fixed,null);
        skill.fix(3);assert.equal(skill.level,3);assert.equal(createQteSkill(storage).fixed,3);
        for(let i=0;i<9;i++)assert.equal(skill.record(false),0);
        assert.equal(skill.level,3);assert.deepEqual(skill.scale({speed:1,zoneWidth:1}),{speed:1,zoneWidth:1});
        skill.fix(null);assert.equal(skill.level,1);assert.equal(createQteSkill(storage).level,1);
        box['catrat-qte-fixed']='nine';assert.equal(createQteSkill(storage).fixed,null);
    });
    it('haunts one Zen night in three, also after three o’clock',()=>{
        let bad=0;const nights=900;
        for(let i=0;i<nights;i++){
            const haunt=createHaunt();haunt.reset('zen');haunt.hurry();
            for(let s=0;s<80&&haunt.state==='post';s++)haunt.update(1,{calm:true,seen:false,dark:1,gap:9});
            bad+=haunt.state!=='post';
        }
        assert.ok(Math.abs(bad/nights-NIGHT_CHANCE)<.07,String(bad/nights));
    });
    it('has the dog up most of the time, and out at once when somebody whistles',()=>{
        const patrol=createPatrol(()=>.5),dog={state:'sleep',tier:0,get napping(){return this.state==='sleep';},leaveNap(){this.state='wander';}},events=[];
        const run=(seconds,options={})=>{let up=0;for(let i=0;i<seconds;i++){const e=patrol.update(1,dog,{goToBed(){dog.state='sleep';},...options});if(e)events.push(e);up+=dog.state!=='sleep';}return up/seconds;};
        assert.equal(run(40),0);
        const share=run(1200);assert.ok(share>.6&&share<.8,String(share));
        assert.deepEqual(new Set(events),new Set(['up','asleep']));
        patrol.reset();dog.state='sleep';run(5);dog.state='hunt';run(200);assert.equal(dog.state,'hunt','a chase is never cut short');
        dog.state='wander';run(1);assert.equal(dog.state,'sleep');
        // Furious dogs do not lie down any more.
        dog.tier=4;dog.state='wander';run(600);assert.equal(dog.state,'wander');
    });
    it('gives stamina back slowly on the walk, faster at rest and at once at home',()=>{
        const after=options=>recoverStamina(50,100,1,options)-50;
        assert.equal(after({moving:true,running:true}),0);assert.ok(after({moving:true})>0&&after({moving:true})<after({}));assert.ok(after({})<5);
        assert.equal(after({moving:true,running:true,fast:38}),38);assert.equal(recoverStamina(99,100,1,{fast:38}),100);
        // No stutter: out of breath stays out of breath until there is enough for a real sprint.
        assert.equal(isWinded(7,false),true);assert.equal(isWinded(12,true),true);assert.equal(isWinded(12,false),false);assert.equal(isWinded(FRESH,true),false);
    });
    it('takes loose marks only and doubles a bet for five rats before dawn',()=>{
        const {w}=profile(1);assert.equal(w.spend(100),0);
        w.begin();w.earn(1000);w.deposit();assert.equal(w.spend(100),0);
        w.earn(800);assert.equal(w.spend(900),0);assert.equal(w.spend(500),500);assert.equal(w.pocket,300);assert.equal(w.score,1800);
        const bet=createStake();bet.place(500);
        for(let i=1;i<STAKE_CATCHES;i++)assert.equal(bet.caught(),0);
        assert.equal(bet.dawn(1),0);const won=bet.caught();assert.equal(won,500);
        w.giveBack(won);w.earn(won);assert.equal(w.pocket,1300);
        bet.place(200);assert.equal(bet.dawn(.2),200);assert.equal(bet.now,null);assert.equal(bet.caught(),0);
    });
    it('lets rats smell the cheese within its range, and soft paws fool a dog',()=>{
        setRatLure({x:0,z:0,range:10});assert.ok(ratLure({x:6,z:6}));assert.equal(ratLure({x:9,z:9}),null);setRatLure(null);assert.equal(ratLure({x:0,z:0}),null);
        const at=x=>({container:{position:{x,z:0}},isDeployed:true}),dog={container:{position:{x:0,z:0}},worldTime:0,noise:null};
        hear(dog,at(4),'walk');assert.ok(dog.noise);
        dog.noise=null;hear(dog,{...at(4),quietPaws:SOFT_PAWS},'walk');assert.equal(dog.noise,null);
    });
    it('brings a foretold ritual forward',()=>{
        const ritual=createRatRitual(()=>.5);assert.ok(ritual.wait>=90);ritual.foretell(25);assert.equal(ritual.wait,25);
    });
    it('names every good and every instinct in every language',async()=>{
        for(const lang of ['en','ja','my']){
            const text=(await import('../src/i18n/'+lang+'.js')).default;
            for(const id of Object.keys(TRADE_GOODS)){assert.ok(text['trader.'+id]&&text['trader.how.'+id],lang+id);if(TRADE_GOODS[id].carry&&!['milk','tin'].includes(id))assert.ok(text['trader.use.'+id],lang+id);}
            for(const {id} of INSTINCTS)assert.ok(text['instinct.'+id]&&text['instinct.'+id+'.how'],lang+id);
        }
    });
});

describe('The story of the Harvester', () => {
    const dt = 1/30, player = (x = 0,z = 0) => ({container:{position:{x,z}},stamina:100});
    /** A cat that runs a while and then has to walk, like the real one. */
    function runner(cat) {
        let breath = 100, tired = false;
        return goal => {
            tired = breath <= 8 || tired && breath < 20;
            const speed = tired ? 2 : 4.85, d = Math.hypot(goal.x-cat.x,goal.z-cat.z);
            breath = Math.min(100,Math.max(0,breath+(tired ? 18 : -13)*dt));
            if (d < .05) return;
            const step = Math.min(d,speed*dt); cat.x += (goal.x-cat.x)*step/d; cat.z += (goal.z-cat.z)*step/d;
        };
    }
    const nearest = (list,cat) => list.reduce((a,b) => !a || distance(b,cat) < distance(a,cat) ? b : a,null);
    const herd = count => Array.from({length:count},(_,i) => ({ratModel:{},ratContainer:{position:{x:Math.cos(i*2.4)*(6+i),z:Math.sin(i*2.4)*(6+i)}}}));

    it('tells four chapters in order, repeats a lost one and then only brings the last fight, with twists', () => {
        const saga = readSaga();
        assert.deepEqual(readSaga({chapter:99,wins:-2,last:'what',reunited:1}),{chapter:4,wins:0,last:null,reunited:false,wait:0});
        for (let i=0;i<STORY_END;i++) {
            const visit = nextVisit(saga);
            assert.deepEqual(visit,nextVisit(saga)); assert.equal(visit.kind,MISSIONS[i]); assert.equal(visit.twist,null);
            assert.deepEqual(noteVisitWon(saga,visit,true),{chapter:true,finale:i === 3});
        }
        const twists = [];
        for (let i=0;i<4;i++) {
            const visit = nextVisit(saga);
            assert.equal(visit.kind,'showdown'); assert.equal(visit.chapter,null); twists.push(visit.twist);
            assert.ok(visitMarks(visit) > visitMarks({kind:visit.kind}));
            assert.deepEqual(noteVisitWon(saga,visit),{chapter:false,finale:false});
        }
        assert.deepEqual([...twists].sort(),[...TWISTS].sort());
    });

    it('leaves the story open without Pawl, and brings the reunion once he is out of the laboratory', () => {
        const saga = readSaga({chapter:3}), last = nextVisit(saga);
        assert.equal(last.kind,'showdown'); assert.deepEqual(noteVisitWon(saga,last,false),{chapter:true,finale:false,open:true}); assert.equal(saga.reunited,false);
        assert.equal(nextVisit(saga).kind,'showdown'); assert.equal(reunionDue(saga,false),false); assert.equal(reunionDue(saga,true),true);
        const visit = nextVisit(saga,true); assert.equal(visit.kind,'reunion'); assert.ok(visitMarks(visit) > 0);
        assert.deepEqual(noteVisitWon(saga,visit,true),{chapter:true,finale:true}); assert.equal(reunionDue(saga,true),false);
        assert.equal(nextVisit(saga,true).kind,'showdown'); assert.deepEqual(readSaga(JSON.parse(JSON.stringify(saga))),saga);
        // He may be free long before the story gets there.
        assert.equal(nextVisit(readSaga(),true).kind,'rescue');
        const sure = visitSchedule(() => .99,() => 'sure'); sure(1,'zen',0); assert.equal(sure(1,'zen',1),'boss');
    });

    it('has a word about the full game for every minigame of Zen, in every language', () => {
        for (const id of ['heist','fight','lab','ratshot','race','casino','where']) for (const texts of [en,ja,my]) assert.ok(texts['zen.more.'+id],id);
    });

    it('offers three presents that the cat can use', () => {
        for (let i=0;i<20;i++) {
            const roll = () => i/20;
            assert.ok(pickRewards({},roll)[1].item);
            const list = pickRewards({full:true,healthy:true},roll);
            assert.equal(list.length,3); assert.ok(!list.some(r => r.item || r.id === 'heart'));
        }
    });

    it('can rescue most rats, and loses them all by standing around', () => {
        for (const twist of [null,...TWISTS]) {
            const cat = player(), rats = herd(12), visit = new Rescue(cat.container.position,rats,{twist}), run = runner(cat.container.position), taken = [];
            assert.equal(rats.filter(r => r.isAbducted).length,6);
            let result; for (let i=0;i<4000 && !result;i++) { const next = nearest(visit.held,cat.container.position); if (next) run(next); result = visit.tick(dt,cat,rats,r => taken.push(r)); }
            assert.equal(result,'victory',String(twist)); assert.equal(taken.length+visit.freed,6);
        }
        const cat = player(60,60), rats = herd(12), visit = new Rescue(cat.container.position,rats), taken = [];
        let result; for (let i=0;i<4000 && !result;i++) result = visit.tick(dt,cat,rats,r => taken.push(r));
        assert.equal(result,'failed'); assert.ok(taken.length > 0); assert.ok(rats.filter(r => r.isAbducted).every(r => taken.includes(r)));
        assert.equal(new Rescue({x:0,z:0},[]).tick(dt,player(),[],() => {}),'failed');
    });

    it('lets a careful cat break the beacons and shakes one that stays in the light', () => {
        const spots = [{x:12,z:0},{x:-6,z:10},{x:-6,z:-10}];
        for (const twist of [null,...TWISTS]) {
            const cat = player(), at = cat.container.position, visit = new Sabotage(at,spots,{twist}), run = runner(at);
            let result; for (let i=0;i<4000 && !result;i++) {
                const light = visit.lights.find(l => distance(l,at) < 3.6);
                if (light && !visit.grace) run({x:at.x+(at.x-light.x)*3,z:at.z+(at.z-light.z)*3}); else run(visit.beacons.filter(b => !b.broken).reduce((a,b) => !a || distance(b,at)-distance(b,visit.pos) < distance(a,at)-distance(a,visit.pos) ? b : a,null));
                result = visit.tick(dt,cat,[],() => {});
            }
            assert.equal(result,'victory',String(twist)); assert.equal(visit.broken,3); assert.ok(visit.left > 15,twist+' '+visit.left);
        }
        const cat = player(), visit = new Sabotage(cat.container.position,spots); visit.pos = {x:0,z:0}; visit.shine(); visit.beacons.forEach(b => { b.x = b.z = 0; });
        const left = visit.left; for (let i=0;i<60;i++) visit.tick(dt,cat,[],() => {});
        assert.ok(visit.events.includes('zap')); assert.ok(visit.left < left-6);
        const hidden = new Sabotage({x:0,z:0},spots), bush = {...player(),bushCoverActive:true}; hidden.pos = {x:0,z:0}; hidden.shine(); hidden.burn(9,bush,{x:0,z:0});
        assert.equal(hidden.events.length,0);
    });

    it('takes a cat aboard that walks into the light and leaves without one that does not', () => {
        const visit = new Invitation({x:0,z:0},{x:5,z:0}), cat = player(5,0);
        let result; for (let i=0;i<90 && !result;i++) result = visit.tick(dt,cat,[],() => {});
        assert.equal(result,'board');
        const alone = new Invitation({x:0,z:0},{x:5,z:0}); result = undefined;
        for (let i=0;i<2000 && !result;i++) result = alone.tick(dt,player(),[],() => {});
        assert.equal(result,'failed');
    });

    describe('the deck', () => {
        const seeded = seed => () => { seed = seed+0x6D2B79F5|0; let n = Math.imul(seed^seed>>>15,1|seed); n = n+Math.imul(n^n>>>7,61|n)^n; return ((n^n>>>14)>>>0)/4294967296; };
        /** Goes round the outer ring and jumps whatever comes. */
        function play(twist,seed) {
            const run = new DeckRun({twist,random:seeded(seed)}), cat = {...DECK.start}, seen = new Set(); let result;
            for (let i=0;i<5000 && !result;i++) {
                const open = run.fuses.filter(f => !f.out), goal = run.core ? DECK.hatch : open.length ? nearest(open,cat) : DECK.core;
                const a = Math.atan2(cat.x,cat.z), b = Math.atan2(goal.x,goal.z), turn = Math.atan2(Math.sin(b-a),Math.cos(b-a)), next = Math.abs(turn) < .25 ? goal : spot(a+Math.sign(turn)*.3,6.6);
                const c = run.cleaner, close = distance(c,cat), fast = run.core || c.state === 'chase' && close < 3, d = distance(next,cat) || 1, step = Math.min(d,(fast ? 4.6 : 2.9)*dt);
                if (distance(goal,cat) > .4) { cat.x += (next.x-cat.x)/d*step; cat.z += (next.z-cat.z)/d*step; }
                const hole = panelAt(cat);
                if (run.gap(cat) < .8 || c.state !== 'stunned' && close < 1.05 || hole >= 0 && run.panels[hole].state === 'open') run.hop();
                result = run.tick(dt,cat,fast); for (const e of run.events.splice(0)) seen.add(e);
                assert.ok(Math.hypot(cat.x,cat.z) <= DECK.radius);
            }
            return {result,seen,run};
        }
        it('can be robbed by a cat that jumps in time, with every twist, but not without a scratch', () => {
            for (const twist of [null,...TWISTS]) {
                const games = Array.from({length:40},(_,i) => play(twist,i)), won = games.filter(g => g.result === 'jumped');
                assert.ok(won.length >= 34,twist+' '+won.length);
                assert.ok(games.some(g => g.run.hits > 0)); assert.ok(won.every(g => g.run.left > 40));
                for (const event of ['fuse','unlocked','core','squeak','bonk','panel','hatch']) assert.ok(games.some(g => g.seen.has(event)),event);
            }
        });
        it('throws out a cat that stands still and never opens the floor under the hatch or the box', () => {
            const run = new DeckRun({random:seeded(3)}), cat = {...DECK.start}; let result; for (let i=0;i<5000 && !result;i++) result = run.tick(dt,cat);
            assert.equal(result,'thrown');
            const late = new DeckRun({random:seeded(4)}); late.core = true; for (let i=0;i<2000;i++) { late.drop(dt,{x:Math.sin(i/90)*7,z:Math.cos(i/90)*7}); assert.equal(late.panels[0].state,'shut'); assert.equal(late.panels[6].state,'shut'); }
            assert.equal(panelAt(DECK.hatch),0); assert.equal(panelAt({x:0,z:3}),-1);
        });
        it('keeps the box locked until three fuses from both sides are out', () => {
            for (let i=0;i<30;i++) {
                const run = new DeckRun({random:seeded(i)}); assert.equal(new Set(run.fuses.map(f => f.angle)).size,3); assert.ok(run.fuses.some(f => f.x > 0) && run.fuses.some(f => f.x < 0));
                run.time = 0; run.tick(.01,{...DECK.core}); assert.ok(run.events.includes('locked')); assert.equal(run.core,false);
                run.fuses.forEach(f => { f.out = true; }); run.tick(.01,{...DECK.core}); assert.equal(run.core,true); assert.notEqual(run.tick(.01,{...DECK.hatch}),'jumped');
            }
        });
        it('lets the glass stop a beam and hide the cat from the cleaner', () => {
            const tube = TUBES[0], angle = Math.atan2(tube.x,tube.z), behind = spot(angle,6.8), run = new DeckRun({random:seeded(1)});
            assert.ok(beamReach(angle) < 4.1); assert.ok(beamReach(angle+.4) > 8.5); assert.ok(covered(spot(angle,3),behind)); assert.ok(!covered(behind,spot(angle+.2,6.8)));
            run.angle = angle; assert.ok(run.gap(behind) > 1); run.angle = angle+.4; assert.ok(run.gap(spot(angle+.4,6.8)) < .01);
            Object.assign(run.cleaner,{...spot(angle,3),yaw:angle}); run.sweep(dt,behind,true); assert.equal(run.cleaner.state,'patrol');
            const open = spot(angle+.5,5); Object.assign(run.cleaner,{...spot(angle+.5,3),yaw:angle+.5}); run.sweep(dt,open,false); assert.equal(run.cleaner.state,'chase');
        });
    });

    describe('the fight', () => {
        const arena = (options) => { const cat = player(), boss = new Harvester(cat.container.position,[{x:30,z:30}],() => {},options); boss.pos = {x:2,z:0}; return {cat,boss,go:(seconds,world) => { for (let i=0;i<seconds/.05;i++) { const r = boss.tick(.05,cat,[],() => {},world); if (r) return r; } }}; };
        it('falls when a pulse is jumped at the last moment and loses a core to a strike on time', () => {
            const {cat,boss,go} = arena();
            Object.assign(cat,{jumpHeight:.7,jumpLeft:.5,hopDuration:.64}); boss.enter('emp'); go(1.5);
            assert.equal(boss.state,'stunned'); assert.equal(boss.mount({x:20,z:0}),false); go(.5); assert.equal(boss.mount({x:0,z:0}),true);
            boss.elapsed = RIDE; assert.equal(boss.strike(),true); assert.equal(boss.cores,2); assert.ok(boss.perfect);
            boss.enter('stunned'); boss.elapsed = 1; boss.mount({x:0,z:0}); boss.elapsed = .3; assert.equal(boss.strike(),false); assert.equal(boss.cores,2);
            boss.enter('stunned'); go(STUN_SECONDS+.1); assert.equal(boss.state,'search');
            const early = arena(); Object.assign(early.cat,{jumpHeight:.7,jumpLeft:.1,hopDuration:.64}); early.boss.enter('emp'); early.go(1.5);
            assert.equal(early.boss.state,'emp'); assert.equal(early.cat.empLeft,undefined);
        });
        it('mistakes the scarecrow for the cat, but only once', () => {
            const {cat,boss,go} = arena(), crow = {x:1,z:1}; cat.isMoving = true;
            boss.enter('scan'); go(1.6,{decoys:[crow]}); assert.equal(boss.state,'fooled'); go(3,{decoys:[crow]});
            assert.equal(boss.cores,2); boss.enter('scan'); go(1.6,{decoys:[crow]}); assert.notEqual(boss.state,'fooled'); assert.ok(boss.reveal > 0);
        });
        it('goes for the cheese and cannot carry a dog', () => {
            const {boss,go} = arena(), bait = {x:-6,z:6}, dog = {container:{position:bait}};
            boss.rest(.5); go(3,{bait}); assert.ok(['warning','beam'].includes(boss.state)); assert.deepEqual([boss.goal.x,boss.goal.z],[-6,6]);
            go(4,{bait,dogs:[dog]}); assert.equal(boss.cores,2); assert.equal(boss.dog,dog);
        });
        it('has a second light or a quicker step when the visit has a twist', () => {
            const {boss} = arena({twist:'double'}); boss.attack = 'beam'; boss.enter('beam'); boss.circles(); assert.equal(boss.rings.length,2);
            assert.ok(arena({twist:'swift'}).boss.cfg.speed > boss.cfg.speed);
        });
    });

    it('has every line in English, Japanese and Burmese', () => {
        const keys = Object.keys(en).filter(key => key.startsWith('ufo.'));
        assert.ok(keys.length > 95);
        for (const key of keys) for (const texts of [ja,my]) {
            assert.ok(texts[key],key);
            assert.deepEqual([...new Set(texts[key].match(/\{\w+\}/g))].sort(),[...new Set(en[key].match(/\{\w+\}/g))].sort(),key);
        }
    });
});

describe('What the rats call', () => {
    const seeded = seed => () => { seed = seed+0x6D2B79F5|0; let n = Math.imul(seed^seed>>>15,1|seed); n = n+Math.imul(n^n>>>7,61|n)^n; return ((n^n>>>14)>>>0)/4294967296; };
    const dt = 1/30, calls = (state,n = 4000) => { const roll = seeded(5), seen = {}; for (let i=0;i<n;i++) { const id = planCall(state,roll); seen[id] = (seen[id] ?? 0)+1; } return seen; };

    it('gets bolder with every chapter and never offers a feast, a day scarecrow or an absent ship', () => {
        const first = calls({chapter:0,shipDue:true,rested:true,night:true}), last = calls({chapter:4,shipDue:true,rested:true,night:true});
        assert.deepEqual(Object.keys(first).sort(),['boss','cat','dog','golden','misfire']); assert.ok(first.boss > 1300);
        for (const id of SUMMONS) assert.ok(last[id] > 100,id); assert.ok(last.boss < 700); assert.equal(last.feast,undefined);
        const day = calls({chapter:4,shipDue:false,rested:true}); assert.equal(day.boss,undefined); assert.equal(day.scarecrow,undefined);
        assert.deepEqual(Object.keys(calls({chapter:4,shipDue:true,rested:false,night:true})).sort(),['cat','dog','misfire']);
        assert.equal(new Set(Object.values(CALLS).map(c => c.color)).size,Object.keys(CALLS).length);
    });
    it('allows one big thing a night', () => {
        const pace = createPace(); pace.spend('dog'); assert.ok(pace.rested); pace.spend('tank'); assert.ok(!pace.rested);
        pace.update(.1); assert.ok(!pace.rested); pace.update(1); pace.update(.1); assert.ok(pace.rested);
    });
    it('offers the new leader three different big ones, whatever happened before', () => {
        for (let i=0;i<30;i++) { const list = seatChoices({chapter:2,night:true,rested:false},seeded(i)); assert.equal(new Set(list).size,3); assert.ok(list.every(id => CALLS[id].big && (CALLS[id].from ?? 0) <= 2)); }
        assert.ok(seatChoices({chapter:0}).length >= 1);
    });
    it('takes the outcome from the circle and keeps the nights between two ships from run to run', () => {
        const waits = [], visit = visitSchedule(() => 0,() => true,{wait:2,onWait:n => waits.push(n)});
        assert.equal(visit.due,false); assert.equal(visit(20,'zen',0,{id:1,count:11,outcome:'tank'}),'tank'); assert.equal(visit(20,'zen',0,{id:2,count:11,outcome:'boss'}),'misfire');
        visit(1,'zen',1,null,false,true); visit(1,'zen',0); assert.equal(visit(1,'zen',1),'boss'); assert.deepEqual(waits,[1,0,2]);
    });
    it('stops for a dog, forgets everything for cheese and waits for a new leader', () => {
        const rat = (kind,i) => ({kind,ratModel:{},worldTime:0,state:'IDLE',kindConfig:{turnSpeed:9},ratContainer:{position:new THREE.Vector3(Math.sin(i)*3,0,20+Math.cos(i)*3),quaternion:new THREE.Quaternion()},collisionSphere:{center:new THREE.Vector3()},rotateTowards(){},showChatBubble(){},hideChat(){},beginFlee(){this.isEscaping = true;}});
        const start = (extra = {}) => { const rats = Array.from({length:16},(_,i) => rat(i < 3 ? 'scout' : 'dumb',i)), ritual = createRatRitual(seeded(2),() => 'tank'); ritual.reset(0); const context = {rats,catches:0,cat:new THREE.Vector3(0,0,-20),visible:false,world:{trees:[],bushes:[],puddles:[]},props:[],whistle(){},progress:.5,...extra}; let circle; for (let i=0;i<1500;i++) { circle = ritual.update(.05,context); if (circle) break; } return {rats,ritual,context,circle}; };
        const plain = start(); assert.equal(plain.circle?.outcome,'tank');
        const {ritual,context} = plain, center = ritual.current.center;
        assert.equal(ritual.update(.05,{...context,cheese:{x:center.x+1,z:center.z}}).outcome,'feast');
        ritual.current.leader.isConsumed = true; assert.equal(ritual.update(.05,context).vacant,true); assert.ok(ritual.seat);
        for (let i=0;i<200;i++) ritual.update(.05,context); assert.equal(ritual.current,null); assert.ok(!ritual.seat);
        const barked = start(); barked.ritual.update(.05,{...barked.context,dogs:[{x:barked.ritual.current.center.x+2,z:barked.ritual.current.center.z}]}); assert.equal(barked.ritual.current,null);
    });
    it('puts dancing rats in two rings that never bump and keeps them on the beat', () => {
        for (const time of [0,3.3,12]) { const at = Array.from({length:18},(_,i) => feastPlace({x:5,z:5},i,18,time)); for (const [i,a] of at.entries()) for (const b of at.slice(i+1)) assert.ok(distance(a,b) > .7,String(distance(a,b))); assert.ok(at.every(a => distance(a,{x:5,z:5}) > 1.5)); }
        const moves = [0,1,2,3].map(i => JSON.stringify(danceStep(i,.37,true))); assert.equal(new Set(moves).size,4); assert.ok(Math.abs(danceStep(0,1,true).hop) < 1e-9 && danceStep(0,.25,true).hop > .2);
    });
    it('plays a fair hand against a Don who lies one time in four', () => {
        const roll = seeded(9); let honest = 0; for (let i=0;i<4000;i++) { const h = dealFaces(roll); assert.ok(h.his >= 2 && h.his <= 14); if (h.worried === h.mine >= 9) honest++; }
        assert.ok(Math.abs(honest/4000-.75) < .03);
        assert.equal(settleFaces({his:5,mine:9},100,'call'),100); assert.equal(settleFaces({his:9,mine:5},100,'raise'),-200); assert.equal(settleFaces({his:9,mine:9},100,'raise'),0); assert.equal(settleFaces({his:2,mine:14},100,'fold'),-25);
    });
    it('sends a Xenorat that bites a careless cat, loses a hidden one and prefers cheese', () => {
        const run = (cat,more = {}) => { const x = new XenoGuest({x:0,z:0},seeded(3)), seen = []; let result; for (let i=0;i<4000 && !result;i++) { result = x.tick(dt,{cat:typeof cat === 'function' ? cat(x) : cat,...more}); seen.push(...x.events.splice(0).map(e => e.type)); } return {x,seen,result}; };
        const open = run({x:4,z:0}); assert.equal(open.result,'leave'); const bites = open.seen.filter(e => e === 'bite').length; assert.ok(bites >= 2 && bites <= XENO.seconds/7+1,String(bites));
        assert.ok(!run({x:4,z:0,hidden:true}).seen.includes('bite'));
        const rats = [{x:6,z:0},{x:-6,z:3}]; assert.ok(run({x:40,z:40,hidden:true},{rats}).seen.includes('gulp'));
        const x = new XenoGuest({x:0,z:0},seeded(3)); for (let i=0;i<200;i++) x.tick(dt,{cat:{x:3,z:0},bait:{x:-5,z:0}}); assert.equal(x.state,'eat');
    });
    it('sends a tank that can be dodged and beaten in three jumps', () => {
        const tank = new TankGuest({x:0,z:0},seeded(1)), cat = {x:0,z:8,height:0}; let result, rams = 0;
        for (let i=0;i<4000 && !result;i++) {
            if (tank.state === 'charge') { cat.x += Math.cos(tank.yaw)*4*dt; cat.z -= Math.sin(tank.yaw)*4*dt; }
            if (tank.state === 'hot') { const d = distance(tank,cat) || 1; cat.x += (tank.x-cat.x)/d*4.6*dt; cat.z += (tank.z-cat.z)/d*4.6*dt; }
            tank.strike(cat); result = tank.tick(dt,{cat}); rams += tank.events.splice(0).filter(e => e.type === 'ram').length;
        }
        assert.equal(result,'won'); assert.equal(tank.hp,0); assert.ok(rams <= 1);
        const still = new TankGuest({x:0,z:0},seeded(1)); let hit = 0; for (let i=0;i<300;i++) { still.tick(dt,{cat:{x:0,z:8,height:0}}); hit += still.events.splice(0).filter(e => e.type === 'ram').length; } assert.ok(hit); assert.equal(still.strike({x:99,z:0}),false); assert.equal(TANK.hp,3);
    });
    it('sends a golden rat that a running cat can grab three times', () => {
        let won = 0; for (let seed=0;seed<20;seed++) {
            const rat = new GoldenGuest({x:0,z:0},seeded(seed)), cat = {x:0,z:6}; let result, breath = 100, tired = false;
            const hold = p => { const r = Math.hypot(p.x,p.z); if (r > 34) { p.x *= 34/r; p.z *= 34/r; } };
            for (let i=0;i<4000 && !result;i++) { tired = breath <= 8 || tired && breath < 20; const d = distance(rat,cat) || 1, speed = tired ? 2 : 4.85; breath = Math.min(100,breath+(tired ? 18 : -13)*dt); cat.x += (rat.x-cat.x)/d*Math.min(d,speed*dt); cat.z += (rat.z-cat.z)/d*Math.min(d,speed*dt); rat.strike(cat); result = rat.tick(dt,{cat,hold}); }
            if (result === 'won') won++;
        }
        assert.ok(won >= 15,String(won)); assert.equal(GOLDEN.grabs,3);
    });
    it('sends a race that drops loot and bumps whoever stands on the road', () => {
        const race = new DerbyGuest({x:0,z:0},seeded(4)), cat = {x:0,z:0,height:0}; let result, coins = 0;
        for (let i=0;i<4000 && !result;i++) { const c = race.coins[0]; if (c) { const d = distance(c,cat) || 1; cat.x += (c.x-cat.x)/d*Math.min(d,4*dt); cat.z += (c.z-cat.z)/d*Math.min(d,4*dt); } result = race.tick(dt,{cat}); coins += race.events.splice(0).filter(e => e.type === 'coin').length; }
        assert.equal(result,'won'); assert.ok(coins >= 12,String(coins)); assert.equal(race.karts.length,DERBY.karts);
        const road = new DerbyGuest({x:0,z:0},seeded(4)), spot = road.path(1); let bumps = 0; for (let i=0;i<900;i++) { road.tick(dt,{cat:{...spot,height:0}}); bumps += road.events.splice(0).filter(e => e.type === 'bump').length; } assert.ok(bumps > 1);
    });
    it('has every line in English, Japanese and Burmese', () => {
        const keys = Object.keys(en).filter(key => key.startsWith('ritual.')); assert.ok(keys.length > 80); assert.ok(!keys.some(key => key.startsWith('ritual.hint')));
        for (const key of keys) for (const texts of [ja,my]) { assert.equal(typeof texts[key],'string',key); assert.deepEqual([...new Set(texts[key].match(/\{\w+\}/g))].sort(),[...new Set(en[key].match(/\{\w+\}/g))].sort(),key); }
        for (const texts of [dialogEn,dialogJa,dialogMy]) { for (let i=0;i<7;i++) assert.ok(texts['dlg.ritual.chant.'+i]); for (let i=0;i<10;i++) assert.ok(texts['dlg.feast.'+i]); for (let i=0;i<4;i++) assert.ok(texts['dlg.feast.cat.'+i]); }
        for (const id of Object.keys(CALLS)) { if (CALLS[id].big) assert.ok(en['ritual.name.'+id] && en['ritual.what.'+id],id); }
    });
});
