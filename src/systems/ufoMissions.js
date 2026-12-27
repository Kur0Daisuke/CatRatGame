import {distance} from './harvester.js';

// Visits of the Harvester that are not a fight. They run on simulation time and know nothing of the scene.
// Like the fight they answer `tick` with a result, and hold `pos`, `time`, `elapsed` and `state`.
export const LIGHT_RADIUS=2.4,ZAP_SECONDS=1.5,ZAP_COST=6;
export const BUBBLES=6,BUBBLE_REACH=1.5,LIFT_SECONDS=3.4,RESCUE_SECONDS=75;
export const BEACONS=3,CHEW_SECONDS=3.2,CHEW_REACH=1.6,SABOTAGE_SECONDS=80;
export const INVITE_SECONDS=35;

const point=p=>({x:p.x,z:p.z});
function move(p,goal,step){const d=distance(p,goal);if(d<=step){p.x=goal.x;p.z=goal.z;return 0;}p.x+=(goal.x-p.x)*step/d;p.z+=(goal.z-p.z)*step/d;return d-step;}

/** What all of them share: a clock, and a light that shakes a cat who stays in it. It costs time and never the run. */
class Visit{
    constructor(kind,cat,seconds,{twist=null,cue=()=>{},at}={}){
        this.kind=kind;this.twist=twist;this.cue=cue;this.pos=point(at??{x:cat.x+7,z:cat.z-7});
        this.state='fly';this.time=this.elapsed=this.exposure=this.grace=0;this.left=seconds;this.events=[];this.lights=[];
        this.speed=twist==='swift'?1.3:1;this.shine();
    }
    /** The second light runs around the first one. */
    shine(){
        this.lights=[this.pos];
        if(this.twist==='double'){const a=this.time*.9;this.lights.push({x:this.pos.x+5.2*Math.cos(a),z:this.pos.z+5.2*Math.sin(a)});}
    }
    enter(state){this.state=state;this.elapsed=0;}
    /** True when the light has had the cat for too long. */
    burn(dt,player,cat){
        const hidden=player.invisible||player.bushCoverActive;
        this.grace=Math.max(0,this.grace-dt);
        this.lit=!hidden&&!this.grace&&this.lights.some(l=>distance(l,cat)<=LIGHT_RADIUS);
        this.exposure=this.lit?this.exposure+dt:Math.max(0,this.exposure-dt*2);
        if(this.exposure<ZAP_SECONDS)return false;
        this.exposure=0;this.grace=4;this.left-=ZAP_COST;this.cue('shock');this.events.push('zap');
        return true;
    }
    tick(dt,player,rats,collect){
        const cat=player.container.position;
        this.time+=dt;this.elapsed+=dt;this.left-=dt;
        const result=this.play(dt,player,cat,collect);
        this.shine();
        if(result)return result;
        this.burn(dt,player,cat);
        return this.left<=0?this.timeout():undefined;
    }
    timeout(){return 'failed';}
}

/** Rats float in bubbles and the ship collects them one by one. A touch of the paw frees a rat, also at the last moment. */
export class Rescue extends Visit{
    constructor(cat,rats,options){
        super('rescue',cat,RESCUE_SECONDS,options);
        const free=rats.filter(r=>r.ratModel&&!r.isConsumed&&!r.isPinned&&!r.isAbducted&&!r.golden&&!r.ritualRole)
            .map(rat=>({rat,d:distance(rat.ratContainer.position,cat)})).sort((a,b)=>Math.abs(a.d-10)-Math.abs(b.d-10));
        this.bubbles=free.slice(0,BUBBLES).map(({rat})=>{rat.isAbducted=true;return {rat,...point(rat.ratContainer.position),lift:0,state:'held'};});
        this.need=Math.ceil(this.bubbles.length*.6);this.freed=0;
        // It begins with the one that is furthest from the cat.
        this.goal=this.bubbles.reduce((a,b)=>!a||distance(b,cat)>distance(a,cat)?b:a,null);
    }
    get held(){return this.bubbles.filter(b=>b.state==='held');}
    release(){for(const b of this.held){b.rat.isAbducted=false;b.state='gone';}}
    play(dt,player,cat,collect){
        for(const b of this.held)if(distance(b,cat)<BUBBLE_REACH){
            b.state='free';b.rat.isAbducted=false;this.freed++;this.cue('rescue');this.events.push({type:'freed',rat:b.rat,at:point(b)});
        }
        if(this.goal?.state!=='held'){
            this.goal=this.held.reduce((a,b)=>!a||distance(b,this.pos)<distance(a,this.pos)?b:a,null);
            this.enter('fly');
        }
        if(!this.goal)return this.freed>=this.need&&this.freed?'victory':'failed';
        // It is polite and waits a moment before the first one.
        if(this.time<2.5)return;
        if(move(this.pos,this.goal,2.5*this.speed*dt)>.05)return;
        if(this.state!=='lift'){this.enter('lift');this.cue('lift');}
        this.goal.lift=Math.min(1,this.elapsed*this.speed/LIFT_SECONDS);
        if(this.goal.lift<1)return;
        this.goal.state='taken';collect(this.goal.rat);this.events.push('taken');
    }
    timeout(){this.release();return this.freed>=this.need?'victory':'failed';}
}

/** Three beacons of the rats steer the ship. A cat next to one chews through its cable while the light is elsewhere. */
export class Sabotage extends Visit{
    constructor(cat,spots,options){
        super('sabotage',cat,SABOTAGE_SECONDS,options);
        this.beacons=spots.slice(0,BEACONS).map(p=>({...point(p),chewed:0,broken:false}));this.round=0;this.chewing=null;
    }
    get broken(){return this.beacons.filter(b=>b.broken).length;}
    play(dt,player,cat){
        const near=this.beacons.find(b=>!b.broken&&distance(b,cat)<CHEW_REACH);
        this.chewing=near??null;
        if(near){
            near.chewed+=dt/CHEW_SECONDS;
            if(near.chewed>=1){near.broken=true;this.chewing=null;this.cue('groundHit');this.events.push({type:'broken',at:point(near),left:this.beacons.length-this.broken});}
        }
        if(this.broken===this.beacons.length)return 'victory';
        // Chewing is loud. After a second the ship comes to look.
        const alarm=near&&near.chewed>.35?near:null;
        // It also visits the broken ones, or it would sit on the last beacon until the time is up.
        const goal=alarm??this.beacons[this.round%this.beacons.length];
        if(move(this.pos,goal,(alarm?3.2:2.7)*this.speed*dt)<.1&&!alarm){
            if(this.state!=='look')this.enter('look');
            if(this.elapsed>1.6){this.round++;this.enter('fly');}
        }else if(this.state==='look')this.enter('fly');
    }
}

/** The ship hangs still with its door open. Whoever walks into the light is taken aboard. */
export class Invitation extends Visit{
    constructor(cat,spot,options){super('heist',cat,INVITE_SECONDS,{...options,at:spot});this.enter('invite');}
    burn(){return false;}
    /** There is only one door. */
    shine(){this.lights=[this.pos];}
    play(dt,player,cat){if(this.time>1&&distance(cat,this.pos)<1.1)return 'board';}
}
