import * as T from 'three';
import {applyTerrainPose,sampleTerrainHeight} from '../core/collision.js';
import {bindLabel,getBind} from '../core/keybinds.js';
import {PAD_BINDS,usingGamepad} from '../core/gamepad.js';
import {clearGardenSpot,distance} from '../systems/harvester.js';
import {gameSfx} from '../systems/gameSfx.js';
import {yardLamps} from '../world/yardLamps.js';
import {t} from '../i18n/index.js';
import {interruptRatConversation} from './ratConversation.js';
import {setRatLure} from './ratLure.js';
import {createRatGlow} from './ratGlow.js';
import {traderStall,yardBacon,yardCheese} from './traderStall.js';
import {EYES_RANGE,HOUND_RANGE,LUCKY_CHANCE,SOFT_PAWS} from './instincts.js';
import {STAR_BONUS} from './ufoStory.js';
import {BACON_RANGE,BACON_SECONDS,CHEESE_RANGE,CHEESE_SECONDS,EAT_SECONDS,GOODS,SMOKE_SECONDS,createNightVisits,createStake,openTin,pickStock} from './nightTrader.js';

const TAU=Math.PI*2,TRADE_RANGE=2.4,num=n=>n.toLocaleString();
/** The wheel is laid down with its cut side toward the cat. */
const CHEESE_SIZE=.62,CHEESE_CUT=Math.PI-.96;

/**
 * Everything new that a Zen run brings after dark: the trader and his goods, the one thing in the cat's paws, and what
 * the worn instincts do in the yard. `tools` are the systems of the session it works with.
 */
export function createZenNight({scene,renderer,camera,player,look,getRats,getDogs,world,props,home,huntSession,pounce,powerups,ritual,burrow,packs,say,trade,chooseBurrow}){
    const {wallet}=huntSession,{instincts}=wallet,cat=player.container.position,visits=createNightVisits(),stake=createStake();
    const drain=player.runStaminaDrain;
    /** Presents of the Harvester that last until the sun is up. */
    const gifts=new Set();let wasDark=false;
    let held=null,stock=[],bought=false,cheese=null,bacon=null,foretold=false,saved=false,dark=0,time=0,smile=0;

    // --- the item in the paws -------------------------------------------------------------------
    const tile=document.createElement('div');
    tile.className='race-item zen-item';tile.hidden=true;tile.innerHTML='<i></i><span></span>';
    const key=()=>usingGamepad()?PAD_BINDS.item:document.body.classList.contains('touch-ui')?'':bindLabel(getBind('item'));
    function paintTile(){
        tile.hidden=!held;
        if(!held)return;
        const text=(key()+'  '+t('trader.'+held)).trim();
        if(tile.firstChild.textContent!==GOODS[held].art)tile.firstChild.textContent=GOODS[held].art;
        if(tile.lastChild.textContent!==text)tile.lastChild.textContent=text;
        tile.classList.add('is-full');
    }

    // --- the trader and his stall ---------------------------------------------------------------
    const {stall,lamp:hook,load,update:tend}=traderStall(),lamp=yardLamps(scene).add(0xffb765,7,1.5,0);
    let facing=0;
    stall.visible=false;scene.add(stall);
    function spawn(){
        for(let i=0;i<60;i++){
            const a=look.yaw+Math.PI+(Math.random()-.5)*Math.min(TAU,1.4+i*.12),r=7+Math.random()*6,p={x:cat.x+Math.sin(a)*r,z:cat.z+Math.cos(a)*r};
            if(!clearGardenSpot(p,world(),1.5)||props().some(q=>!q.used&&distance(p,q)<2)||home()&&distance(p,home())<6)continue;
            stall.position.set(p.x,0,p.z);facing=Math.atan2(cat.x-p.x,cat.z-p.z);applyTerrainPose(stall,facing);stall.visible=true;
            stall.updateMatrixWorld(true);lamp.position.copy(stall.localToWorld(hook.clone()));player.catVfx.spawnYardSmoke(stall.position);
            stock=pickStock(Math.random,{scrolls:instincts.unread().length,dogs:packs.count()});bought=false;
            return true;
        }
        return false;
    }
    function pack(){if(!stall.visible)return;player.catVfx.spawnYardSmoke(stall.position);stall.visible=false;lamp.intensity=0;}
    const near=()=>stall.visible&&!bought&&distance(cat,stall.position)<TRADE_RANGE;
    /** Opens the stall when the cat stands in front of it. */
    function use(){
        if(!near())return false;
        gameSfx.playRatSqueak();
        trade({stock,pocket:wallet.pocket,full:!!held,buy});
        return true;
    }
    /** Pays from the loose marks only. The bank is out of his reach. One thing a night. */
    function buy(id,amount=GOODS[id].price){
        if(bought||GOODS[id].carry&&held||!wallet.spend(amount))return false;
        bought=true;smile=2;visits.sold();gameSfx.tutorialSound('success');
        if(GOODS[id].carry){held=id;say(t('trader.got',{item:t('trader.'+id)}),4);}
        else if(id==='stake'){stake.place(amount);say(t('trader.bet'),4);}
        else{const [learned]=instincts.unread();instincts.learn(learned);say(t('trader.learned',{name:t('instinct.'+learned)}),5);}
        paintTile();
        return true;
    }

    // --- using what was bought --------------------------------------------------------------------
    /** The place in front of the paws. */
    function ahead(d=.9){const p={x:cat.x+Math.sin(player.headingYaw)*d,z:cat.z+Math.cos(player.headingYaw)*d};p.y=sampleTerrainHeight(p.x,p.z);return p;}
    function drop(mesh,seconds,turn=0){const p=ahead();mesh.position.set(p.x,p.y,p.z);applyTerrainPose(mesh,player.headingYaw+turn);scene.add(mesh);return {mesh,x:p.x,z:p.z,left:seconds,full:seconds};}
    const EFFECTS={
        milk(){if(!huntSession.heal(2)){say(t('trader.fullHearts'),3);return false;}gameSfx.heartChime();return true;},
        smoke(){player.catVfx.spawnYardSmoke(cat,true);powerups.vanish(SMOKE_SECONDS);gameSfx.playTeleport();return true;},
        cheese(){
            clearCheese();cheese=drop(yardCheese(CHEESE_SIZE),CHEESE_SECONDS,CHEESE_CUT);cheese.heard=false;
            setRatLure({x:cheese.x,z:cheese.z,range:CHEESE_RANGE});
            // Whoever smells it gets up, even in the middle of the night.
            for(const r of getRats()){
                if(!r.ratModel||r.isConsumed||r.isPinned||r.golden||r.ritualRole||r.isEscaping||r.isEngaging||distance(r.ratContainer.position,cheese)>CHEESE_RANGE)continue;
                interruptRatConversation(r);if(r.isSleeping||r.sleepBush)r.wakeFromSleep();
                if(['IDLE','WALKING','TURNING','LISTENING'].includes(r.state)){r.state='IDLE';r.idleTimer=r.idleDuration=.2+Math.random();}
            }
            gameSfx.playLand();return true;
        },
        bacon(){clearBacon();bacon=drop(yardBacon(),BACON_SECONDS);gameSfx.playLand();return true;},
        map(){chooseBurrow(name=>{if(!name)return;if(burrow.summon(name)){held=null;paintTile();}else say(t('trader.noRoom'),3);},burrow.names);return false;},
        repel(){
            const gone=packs.banish();
            if(!gone){say(t('trader.noPack'),3);return false;}
            gameSfx.playTeleport();gameSfx.fightBell(2);return true;
        },
        tip(){foretold=true;ritual.foretell(25);return true;},
        tin(){
            const found=openTin();player.catVfx.spawnYardSmoke(ahead());
            if(found.kind==='marks'){pounce.score=huntSession.addHeistMarks(found.n);pounce.syncScoreLabel();gameSfx.tutorialSound('success');say(t('trader.tinMarks',{n:num(found.n)}),4);}
            else if(found.kind==='buff'){powerups.goldenCatch();say(t('trader.tinBuff'),4);}
            else{
                const angry=getRats().filter(r=>r.kind==='pouncer'&&!r.isConsumed&&!r.isAbducted&&!r.ritualRole).sort((a,b)=>distance(a.ratContainer.position,cat)-distance(b.ratContainer.position,cat))[0];
                if(angry)angry.rallyPoint={x:cat.x,z:cat.z,until:angry.worldTime+9};
                gameSfx.playLaugh();say(t('trader.tinAngry'),4);
            }
            return true;
        }
    };
    /** The item key. True when something was used. */
    function item(){
        if(!held||!EFFECTS[held]())return false;
        if(held!=='milk'&&held!=='tin')say(t('trader.use.'+held),4);
        held=null;paintTile();
        return true;
    }
    function clearCheese(){cheese?.mesh.removeFromParent();cheese=null;setRatLure(null);}
    function clearBacon(){bacon?.mesh.removeFromParent();bacon=null;for(const d of getDogs())d.bait=null;}

    // --- Night Eyes ----------------------------------------------------------------------------------
    const glow=createRatGlow();
    /** Rats nearby get a glowing outline after dark, wherever they hide, and dogs get one of their own. */
    function drawEyes(){
        const list=[];
        if(dark>.3&&instincts.wears('eyes'))for(const r of getRats()){
            if(!r.ratModel||r.isConsumed||r.isAbducted)continue;
            const d=distance(r.ratContainer.position,cat);
            if(d<EYES_RANGE)list.push([r,Math.min(1,(EYES_RANGE-d)/4)*T.MathUtils.smoothstep(dark,.3,.7)*(.86+.14*Math.sin(time*2.6))]);
        }
        // Dogs at any hour: violet while they mind their own business, red once they are after the cat.
        if(instincts.wears('hound'))for(const d of getDogs()){
            if(!d.model)continue;
            const far=distance(d.container.position,cat);
            if(far<HOUND_RANGE)list.push([d,Math.min(1,(HOUND_RANGE-far)/8)*(d.chasing?.8+.2*Math.sin(time*9):.92),d.chasing?0xff2f55:0xb982ff]);
        }
        glow.update(list,renderer);
    }

    // --- every frame -----------------------------------------------------------------------------------
    /** `calm`: nothing else is going on. */
    function update(dt,{night,calm}){
        time+=dt;dark=night;
        // Long before he comes, so that nothing has to be built when he does.
        load(ready=>renderer.compileAsync(ready,camera,scene).catch(()=>{}));
        player.quietPaws=instincts.wears('paws')?SOFT_PAWS:1;
        player.runStaminaDrain=gifts.has('wind')?0:dark>.5&&instincts.wears('moon')?drain*.5:drain;
        if(dark>.5)wasDark=true;else if(wasDark&&dark<.35){wasDark=false;gifts.clear();}
        const event=visits.update(dt,{night,ready:calm,spawn});
        if(event==='arrive'){gameSfx.fightBell();say(t('trader.hello'+Math.floor(Math.random()*3)),4.5);}
        else if(event==='leave')pack();
        if(stall.visible){
            smile=Math.max(0,smile-dt);
            const turn=Math.atan2(cat.x-stall.position.x,cat.z-stall.position.z)-facing;
            tend(time,dt,turn,smile>0||near());lamp.intensity=3.4+.2*Math.sin(time*9)+.08*Math.sin(time*23);
        }
        const lost=stake.dawn(night);
        if(lost){gameSfx.tutorialSound('fail');say(t('trader.betLost',{n:num(lost)}),4);}
        if(cheese){
            cheese.left-=dt;cheese.mesh.scale.setScalar(CHEESE_SIZE*(.5+.5*Math.max(0,cheese.left/cheese.full)));
            // A dog that is up has a nose too. It only takes a little longer.
            if(!cheese.heard&&cheese.left<cheese.full-12){cheese.heard=true;for(const d of getDogs())d.noise={x:cheese.x,z:cheese.z,expires:d.worldTime+1};}
            if(cheese.left<=0){player.catVfx.spawnYardSmoke(cheese.mesh.position);clearCheese();}
        }
        if(bacon){
            bacon.left-=dt;
            if(!bacon.eater){
                bacon.eater=getDogs().find(d=>d.canSnack&&distance(d.container.position,bacon)<BACON_RANGE)??null;
                if(bacon.eater)bacon.eater.bait={x:bacon.x,z:bacon.z,left:EAT_SECONDS};
            }else if(!bacon.eater.bait)bacon.left=0;
            else if(bacon.eater.bait.eating)bacon.mesh.scale.setScalar(Math.max(.2,bacon.eater.bait.left/EAT_SECONDS));
            if(bacon.left<=0&&!bacon.eater?.bait)clearBacon();
        }
        if(foretold&&ritual.current?.started)foretold=false;
        drawEyes();paintTile();
    }
    /** Lines for the board at the top of the yard: a label and, if there is one, the place it points to. */
    function notes(){
        const list=[],circle=ritual.current;
        if(stall.visible&&!bought)list.push({icon:'trader',label:t('trader.sign',{s:Math.ceil(visits.left)}),at:stall.position,prompt:near()?t('trader.open'):''});
        if(circle&&(foretold||instincts.wears('whisper')))list.push({icon:'ritual',label:t('trader.ritual'),at:circle.center});
        else if(foretold)list.push({label:t('trader.ritualSoon',{s:Math.ceil(Math.max(0,ritual.wait))})});
        if(stake.now)list.push({label:t('trader.stakeLine',{n:stake.now.left,amount:num(stake.now.amount*2)})});
        if(cheese)list.push({icon:'cheese',label:t('trader.cheese')+'  '+Math.ceil(cheese.left)+' s',at:cheese});
        return list;
    }
    return {
        tile,update,notes,use,item,
        get near(){return near();},get held(){return held;},
        /** For the Vite server: brings the trader at once, or puts one of his goods in the paws. */
        hurry(id){if(GOODS[id]?.carry)held=id;else visits.hurry();},
        caught(){
            const won=stake.caught();
            if(won){wallet.giveBack(won);pounce.score=huntSession.addHeistMarks(won);pounce.syncScoreLabel();gameSfx.tutorialSound('success');say(t('trader.betWon',{n:num(won*2)}),4);}
        },
        /** A lucky catch pays twice. */
        starBonus(marks){return gifts.has('star')?Math.round(marks*STAR_BONUS):0;},
        give(id){held=id;paintTile();},bless(id){gifts.add(id);},
        /** What the cat can still use with the Harvester overhead. */
        fights(){return ['milk','bacon','smoke','cheese'].includes(held);},
        /** Something on the ground that a ship would like too. */
        get bait(){return cheese??(bacon?.eater?bacon:null);},
        /** Anything at all that is lying in the grass, and the end of it. */
        get snack(){return cheese??bacon;},get cheese(){return cheese;},
        eaten(){if(cheese)clearCheese();else clearBacon();},
        bonus(marks){return instincts.wears('lucky')&&Math.random()<LUCKY_CHANCE?marks:0;},
        /** Ninth Life: the last bite does not count, once a run. */
        spare(){if(saved||!instincts.wears('ninth')||huntSession.getLives()!==1)return false;saved=true;gameSfx.heartChime();say(t('instinct.ninth.used'),4);return true;},
        reset(){
            visits.reset();stake.clear();held=null;stock=[];bought=foretold=saved=wasDark=false;gifts.clear();dark=0;clearCheese();clearBacon();
            stall.visible=false;glow.clear();lamp.intensity=0;player.quietPaws=1;player.runStaminaDrain=drain;paintTile();
        }
    };
}
