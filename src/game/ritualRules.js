// What the rats call, and how whatever comes behaves. No scene in here.
import {STORY_END} from './ufoStory.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),turnTo=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
/**
 * Nobody can tell what is coming: every circle looks and sounds the same. `color` belongs to the guest and only shows once it
 * is here. `big` ones come once a night at most. `from` is the chapter of the Harvester story behind the cat: the rats get bolder, and without their remote control
 * they try everything.
 */
export const CALLS={
    boss:{color:0x56e09e,weight:40,big:true},
    cat:{color:0xb48cff,weight:20},
    dog:{color:0xffa04a,weight:14},
    misfire:{color:0xa3aaa4,weight:9},
    golden:{color:0xffd23a,weight:18,big:true,from:0},
    scarecrow:{color:0x9dbb3a,weight:10,big:true,from:1,night:true},
    champion:{color:0xff4fa0,weight:14,big:true,from:2},
    don:{color:0x6d5cff,weight:12,big:true,from:2},
    xenorat:{color:0xff2a1a,weight:14,big:true,from:3},
    tank:{color:0x6fc3ff,weight:14,big:true,from:STORY_END},
    race:{color:0xf6f3ff,weight:12,big:true,from:STORY_END},
    feast:{color:0xff9ad5,weight:0}
};
export const SUMMONS=Object.keys(CALLS).filter(id=>CALLS[id].from!==undefined);
export const isBig=id=>!!CALLS[id]?.big;
const open=(id,{chapter=0,night=false,shipDue=false,rested=true})=>{
    const c=CALLS[id];
    return c.weight>0&&(!c.big||rested)&&(c.from??0)<=chapter&&(!c.night||night)&&(id!=='boss'||shipDue);
};
/** Rolled when the rats begin to gather. After the story the ship is only one voice among many. */
export function planCall(state={},random=Math.random){
    const pool=Object.keys(CALLS).filter(id=>open(id,state)).map(id=>[id,id==='boss'&&state.chapter>=STORY_END?16:CALLS[id].weight]);
    let roll=random()*pool.reduce((n,[,w])=>n+w,0);
    for(const [id,w] of pool)if((roll-=w)<0)return id;
    return pool.at(-1)[0];
}
/** What the cat can choose from when it sits in the leader's place: three big ones. */
export function seatChoices(state={},random=Math.random){
    const pool=Object.keys(CALLS).filter(id=>isBig(id)&&open(id,{...state,rested:true})),picked=[];
    while(picked.length<3&&pool.length)picked.push(pool.splice(Math.floor(random()*pool.length),1)[0]);
    return picked;
}
/** One big thing a night. Dawn makes room for the next. */
export function createPace(){
    let used=false,dark=false;
    return {get rested(){return !used;},reset(){used=dark=false;},spend(id){if(isBig(id))used=true;},
        update(night){if(night>.75)dark=true;else if(dark&&night<.35){dark=used=false;}}};
}

// --- the Don: one card each, and yours is on your forehead ----------------------------------------------------------
export const DON_LEAST=100,DON_GIFT=300,FOLD_SHARE=.25;
/** He looks worried when the cat's card is good, three times out of four. The rest of the time he is a liar. */
export function dealFaces(random=Math.random){
    const card=()=>2+Math.floor(random()*13),his=card(),mine=card(),honest=random()<.75;
    return {his,mine,worried:(mine>=9)===honest};
}
/** What the cat gets back on top of its bet, or loses from it. */
export function settleFaces({his,mine},bet,move){
    if(move==='fold')return -Math.max(1,Math.floor(bet*FOLD_SHARE));
    if(mine===his)return 0;
    return (mine>his?1:-1)*bet*(move==='raise'?2:1);
}

// --- things that walk about -----------------------------------------------------------------------------------------
/** Turns and moves `p` toward `goal`, and lets `hold` keep it out of trees and stones. */
function steer(p,goal,speed,turn,dt,hold){
    const yaw=Math.atan2(goal.x-p.x,goal.z-p.z),off=turnTo(p.yaw,yaw);
    p.yaw+=Math.sign(off)*Math.min(Math.abs(off),turn*dt);
    const step=Math.min(gap(p,goal),speed*dt)*Math.max(.1,Math.cos(turnTo(p.yaw,yaw)));
    p.x+=Math.sin(p.yaw)*step;p.z+=Math.cos(p.yaw)*step;hold?.(p);p.speed=step/dt;
}
class Guest{
    constructor(spot,seconds,random){this.x=spot.x;this.z=spot.z;this.yaw=0;this.speed=0;this.left=seconds;this.random=random;this.time=this.wait=this.grace=0;this.events=[];this.state='';}
    enter(state,seconds=0){this.state=state;this.wait=seconds;}
    wander(r){const a=this.random()*Math.PI*2;return {x:this.x+Math.sin(a)*r,z:this.z+Math.cos(a)*r};}
    clock(dt){this.time+=dt;this.left-=dt;this.wait-=dt;this.grace=Math.max(0,this.grace-dt);}
}

export const XENO={seconds:60,sight:8,ears:12,smell:15,chase:4.25,hunt:4.9,roam:2.1,bite:.8,meal:5.5};
/** It eats rats and does not mind a cat. Cheese or bacon keeps it busy. */
export class XenoGuest extends Guest{
    constructor(spot,random=Math.random){super(spot,XENO.seconds,random);this.enter('roam');this.goal=this.wander(6);this.meals=0;this.memory=0;}
    get chasing(){return this.state==='chase';}
    tick(dt,{cat,rats=[],bait=null,hold}){
        this.clock(dt);
        if(this.left<=0)return 'leave';
        if(this.state==='pause'||this.state==='eat'){this.speed=0;if(this.wait<=0)this.enter('roam');return;}
        const d=gap(this,cat);
        if(bait&&gap(this,bait)<XENO.smell){
            this.enter('bait');steer(this,bait,XENO.chase,5,dt,hold);
            if(gap(this,bait)<.8){this.enter('eat',XENO.meal);this.events.push({type:'bait'});}
            return;
        }
        if(!cat.hidden&&!this.grace&&(d<XENO.sight||cat.running&&d<XENO.ears)){if(this.state!=='chase')this.events.push({type:'seen'});this.enter('chase');this.memory=2.2;this.goal={x:cat.x,z:cat.z};}
        else if(this.state==='chase'&&(this.memory-=dt)<=0||this.state==='bait')this.enter('roam');
        if(this.state==='chase'){
            steer(this,this.goal,XENO.chase,5.5,dt,hold);
            if(!cat.hidden&&!this.grace&&d<XENO.bite){this.grace=7;this.enter('pause',2.4);this.events.push({type:'bite'});}
            return;
        }
        const prey=rats.reduce((a,b)=>!a||gap(b,this)<gap(a,this)?b:a,null);
        if(prey&&gap(prey,this)<13){
            steer(this,prey,XENO.hunt,6,dt,hold);
            if(gap(prey,this)<.75){this.meals++;this.enter('pause',1.7);this.events.push({type:'gulp',prey});}
            return;
        }
        if(gap(this,this.goal)<.8||this.wait<=-5){this.goal=this.wander(8);this.wait=0;}
        steer(this,this.goal,XENO.roam,3,dt,hold);
    }
}

export const TANK={seconds:80,hp:3,aim:1.35,charge:2.3,hot:3.4,pace:7.2,reach:3,ram:1.45};
/** It takes aim, comes rolling and runs hot. That is when a cat can jump on it. */
export class TankGuest extends Guest{
    constructor(spot,random=Math.random){super(spot,TANK.seconds,random);this.hp=TANK.hp;this.enter('aim',2.2);}
    tick(dt,{cat,hold}){
        this.clock(dt);
        if(this.left<=0&&this.state!=='boom')return 'leave';
        if(this.state==='aim'){
            this.speed=0;const off=turnTo(this.yaw,Math.atan2(cat.x-this.x,cat.z-this.z));this.yaw+=Math.sign(off)*Math.min(Math.abs(off),dt*(this.wait>.35?3.4:0));
            if(this.wait<=0){this.enter('charge',TANK.charge);this.events.push({type:'charge'});}
        }else if(this.state==='charge'){
            const x=this.x,z=this.z,ahead={x:x+Math.sin(this.yaw)*9,z:z+Math.cos(this.yaw)*9};
            steer(this,ahead,TANK.pace,0,dt,hold);
            if(!this.grace&&gap(this,cat)<TANK.ram&&!(cat.height>.45)){this.grace=3;this.events.push({type:'ram'});}
            // Stopped by a tree, by the fence or by its own enthusiasm.
            if(this.wait<=0||Math.hypot(this.x-x,this.z-z)<TANK.pace*dt*.35){this.enter('hot',TANK.hot);this.events.push({type:'hot'});}
        }else if(this.wait<=0){
            if(this.state==='boom')return 'won';
            this.enter('aim',TANK.aim-.15*(TANK.hp-this.hp));
        }else this.speed=0;
    }
    can(cat){return this.state==='hot'&&gap(this,cat)<=TANK.reach;}
    strike(cat){
        if(!this.can(cat))return false;
        this.hp--;this.events.push({type:this.hp?'dent':'boom'});this.enter(this.hp?'shaken':'boom',this.hp?1.1:1.2);this.left=Math.max(this.left,12);
        return true;
    }
}

export const GOLDEN={seconds:55,grabs:3,reach:2.3,run:4.4,bolt:6.6,puff:1.9,far:9};
/** As big as a dog and very shy. It has to catch its breath now and then. */
export class GoldenGuest extends Guest{
    constructor(spot,random=Math.random){super(spot,GOLDEN.seconds,random);this.grabs=0;this.enter('run',3.6);this.drift=0;}
    tick(dt,{cat,dogs=[],hold}){
        this.clock(dt);
        if(this.state==='caught')return this.wait<=0?'won':undefined;
        if(this.left<=0)return 'leave';
        if(this.state==='puff'){this.speed=0;if(this.wait<=0)this.enter('run',3+this.random()*1.6);return;}
        const near=[cat,...dogs].reduce((a,b)=>gap(b,this)<gap(a,this)?b:a),d=gap(near,this),bolt=this.state==='bolt';
        if(!bolt&&d>GOLDEN.far){this.speed=0;return;}
        this.drift+=(this.random()-.5)*dt*6;this.drift*=1-dt*.6;
        const away=Math.atan2(this.x-near.x,this.z-near.z)+this.drift,x=this.x,z=this.z;
        steer(this,{x:x+Math.sin(away)*4,z:z+Math.cos(away)*4},bolt?GOLDEN.bolt:GOLDEN.run,9,dt,hold);
        // Slide along whatever is in the way.
        if(Math.hypot(this.x-x,this.z-z)<GOLDEN.run*dt*.3)this.drift+=(this.drift>=0?1:-1)*dt*9;
        if(this.wait<=0)this.enter(bolt?'run':'puff',bolt?3.4:GOLDEN.puff);
    }
    can(cat){return !['bolt','caught'].includes(this.state)&&gap(this,cat)<=GOLDEN.reach;}
    strike(cat){
        if(!this.can(cat))return false;
        this.grabs++;
        if(this.grabs>=GOLDEN.grabs){this.enter('caught',1.2);this.events.push({type:'caught'});}
        else{this.enter('bolt',1.5);this.events.push({type:'grab',left:GOLDEN.grabs-this.grabs});}
        return true;
    }
}

export const DERBY={seconds:38,karts:5,pace:6.4,drop:.75,reach:1.15,life:14,ring:11};
/** Five rivals take a short cut through the garden and lose half of their loot. */
export class DerbyGuest extends Guest{
    constructor(spot,random=Math.random){
        super(spot,DERBY.seconds,random);this.coins=[];this.taken=0;this.next=1;
        this.karts=Array.from({length:DERBY.karts},(_,i)=>({x:spot.x,z:spot.z,yaw:0,speed:0,at:-i*.21,lane:(i%3-1)*1.1,pace:1+(random()-.5)*.16}));
    }
    /** A bent eight-ish loop around the circle. */
    path(a,lane=0){const r=DERBY.ring+2.6*Math.sin(a*2)+1.4*Math.cos(a*3)+lane;return {x:this.x+Math.sin(a)*r,z:this.z+Math.cos(a)*r};}
    tick(dt,{cat,hold}){
        this.clock(dt);
        for(const k of this.karts){
            k.at+=dt*DERBY.pace*k.pace/DERBY.ring;const p=this.path(k.at,k.lane);hold?.(p);
            const x=k.x,z=k.z,f=Math.min(1,dt*7);k.x+=(p.x-k.x)*f;k.z+=(p.z-k.z)*f;
            const moved=Math.hypot(k.x-x,k.z-z);k.speed=moved/dt;if(moved>.004)k.yaw+=turnTo(k.yaw,Math.atan2(k.x-x,k.z-z))*Math.min(1,dt*9);
            if(!this.grace&&this.time>1.5&&gap(k,cat)<.95&&!(cat.height>.4)){this.grace=2.6;this.events.push({type:'bump'});}
        }
        if((this.next-=dt)<=0&&this.left>4){
            this.next=DERBY.drop;const k=this.karts[Math.floor(this.random()*this.karts.length)],side=(this.random()-.5)*2.4;
            this.coins.push({x:k.x+Math.cos(k.yaw)*side,z:k.z-Math.sin(k.yaw)*side,left:DERBY.life,rare:this.random()<.12});
        }
        for(const c of this.coins){c.left-=dt;if(gap(c,cat)<DERBY.reach&&c.left>0){c.left=0;c.taken=true;this.taken++;this.events.push({type:'coin',rare:c.rare});}}
        this.coins=this.coins.filter(c=>c.left>0);
        return this.left<=0?'won':undefined;
    }
}
export const GUESTS={xenorat:XenoGuest,tank:TankGuest,golden:GoldenGuest,race:DerbyGuest};
export const PRIZES={xenorat:1200,tank:2000,golden:1800,champion:1500,scarecrow:1000,grab:200,coin:75,rare:400,finale:10000};
export const FEAST_SECONDS=34,FEAST_BEAT=.5;
/** A place in one of two rings around the cheese. They walk in opposite directions. */
export function feastPlace(p,i,count,time){
    const inner=Math.min(7,Math.ceil(count*.42)),inside=i<inner,n=inside?inner:Math.max(1,count-inner),k=inside?i:i-inner;
    const a=k*Math.PI*2/n+time*(inside?.42:-.3),r=(inside?1.75:2.95)+.12*Math.sin(time*Math.PI/FEAST_BEAT/2);
    return {x:p.x+Math.sin(a)*r,z:p.z+Math.cos(a)*r};
}
/** Four ways to dance, all on the beat. */
export function danceStep(i,time,here){
    if(!here)return {hop:Math.abs(Math.sin(time*11))*.05,sway:.08*Math.sin(time*11),nod:0,turn:0};
    const beat=time*Math.PI/FEAST_BEAT,up=Math.abs(Math.sin(beat));
    switch(i%4){
        case 0:return {hop:up*.24,sway:0,nod:-.12*up,turn:0};
        case 1:return {hop:up*.06,sway:.34*Math.sin(beat),nod:0,turn:.35*Math.sin(beat)};
        case 2:return {hop:up*.12,sway:.1*Math.sin(beat*2),nod:0,turn:time*Math.PI*2/(FEAST_BEAT*4)};
        default:return {hop:.03*up,sway:0,nod:-.42*up,turn:0};
    }
}
