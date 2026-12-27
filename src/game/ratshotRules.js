/** Rules for Ratshot: a cat with whatever was lying around against an underground rat army. No scene in here, so all of it can be tested. */
import {promote,cooldown,absorb,defeat,split,gadgets,imminent,siphon} from './ratshotElites.js';
export {warning as shotWarning} from './ratshotArenaRules.js';
import {SPECIALISTS,squad,specialist,committed,guarded,meleeThreat,counterMelee,bossHit} from './ratshotArenaRules.js';
import {completes,remember,resetEffects,tickEffects,fragments,chain} from './ratshotEvolutions.js';
import {ENCOUNTERS,encounterOn,bossHealth,tankHealth,furnishBoss,hitNode,bossThreat,pull} from './ratshotBosses.js';
import {pushOut} from './heistRules.js';

import {HX,HZ,PERFECT,cast,gap,sees} from './ratshotGeometry.js';
export {HX,HZ,PERFECT,cast,gap,sees};
export const HEARTS = 5, CAT_R = .3, RAT_R = .34, TANK_R = 1.15;
/** Seconds a beaten rat stays dizzy before it wakes up, and how far away the cat can still pounce it. */
export const DIZZY = 4, POUNCE_RANGE = 4.4;
/** Stamina is counted in dodges, as in the Fight Club. A perfect dodge costs nothing, and an ordinary one protects only briefly. */
export const STAMINA = 3;
const REGEN = .8, REGEN_DELAY = .75, DODGE_SAFE = .2;
const DODGE = {len:.32,dist:2.2,cool:.62}, SAFE = 1.3, MAX_RATS = 8;

/** load: shots in reserve at first and at most, for a second weapon. The first weapon never runs out. `reach` limits how far a shot flies. */
export const WEAPONS = {
    pistol:{damage:1,cool:.27,mag:8,reload:1,speed:15,spread:.012,pellets:1,reach:18,load:[40,80]},
    shotgun:{damage:1,cool:.72,mag:4,reload:1.3,speed:14,spread:.2,pellets:6,reach:5.6,load:[12,20]},
    launcher:{damage:4,cool:.8,mag:3,reload:1.5,speed:11,spread:.01,pellets:1,reach:18,load:[9,15],push:3},
    water:{damage:.3,cool:.07,mag:45,reload:1.3,speed:11,spread:.05,pellets:1,reach:6.6,load:[90,180],push:1.3},
    peas:{damage:.55,cool:.085,mag:26,reload:1.1,speed:17,spread:.05,pellets:1,reach:12,load:[78,156],push:.3},
    yarn:{damage:1,cool:.85,mag:2,reload:1.3,speed:8.5,spread:.01,pellets:1,reach:6.5,load:[8,14],push:1},
    ufo:{damage:1.6,cool:.34,mag:10,reload:1.4,speed:19,spread:.004,pellets:1,reach:18,load:[20,40],push:.8,pass:9}
};
/** Weapons that can be lying beside the crack in the wall when a run begins. */
export const STARTERS = ['pistol','shotgun','launcher','water','peas'];
// Roll a tier first so adding a new card doesn't change that tier's odds.
const PERK_TIERS = [
    {id:'common',weight:50,step:-5,cards:['ricochet','pierce','pockets','magnet','opener','longshot','breather','scraps','slam']},
    {id:'rare',weight:30,step:0,cards:['quick','breakfast','explosive','cannonball','lastRound','gust','counter','panic']},
    {id:'epic',weight:15,step:3,cards:['homing','lucky','static','zoomies','fur','streak']},
    {id:'legendary',weight:5,step:2,cards:['double','reflex','spare']}
];
const highTier = tier => tier === 'epic' || tier === 'legendary';
export const UPGRADES = PERK_TIERS.flatMap(tier => tier.cards);
export const PERK_RARITY = Object.fromEntries(PERK_TIERS.flatMap(tier => tier.cards.map(id => [id,tier.id])));
/** What a card changes: the shots, the paws or the luck of the cat. */
export const UPGRADE_KIND = {ricochet:'shot',double:'shot',explosive:'shot',quick:'shot',pierce:'shot',homing:'shot',lucky:'shot',pockets:'shot',streak:'paws',static:'shot',slam:'paws',cannonball:'paws',zoomies:'paws',reflex:'paws',magnet:'luck',fur:'luck',spare:'luck',breakfast:'luck',
    opener:'shot',lastRound:'shot',longshot:'shot',counter:'paws',gust:'paws',breather:'paws',scraps:'luck',panic:'luck'};
/** How long a hot streak lasts, how far a yarn ball tangles, and how often a lucky shot comes. */
/** Seconds before the same lid can send back another shot. */
const MIRROR = .5;
const STREAK = 2.6, TANGLE = 2.1, LUCKY = 5;

/** wait: seconds between attacks; aim: seconds of warning; near and far: the distance a rat likes to keep. */
export const SOLDIERS = {
    ...SPECIALISTS,
    recruit:{hp:3,speed:1.7,wait:[1.1,2.1],aim:.6,near:3.4,far:7},
    shield:{hp:4,speed:1.25,wait:[1.7,2.6],aim:.85,near:2.2,far:4.5},
    pouncer:{hp:3,speed:2.3,wait:[1.2,2.1],aim:.75,near:2.2,far:5},
    sniper:{hp:2,speed:1.5,wait:[1.2,2],aim:1.5,near:7,far:14},
    officer:{hp:9,speed:1.6,wait:[1.2,1.9],aim:.7,near:3.6,far:7}
};

// Furniture per room: kind, x, z, width, depth. Every room may be mirrored, and a few pieces are left out at random.
export const LAYOUTS = {
    range:[['crate',-3.4,2.6,1,1],['sacks',3.3,2.4,1,1],['tin',-1.1,.4,.9,.9],['spool',4.6,-1.2,1,1],['crate',-5.2,-1.4,1,1]],
    mess:[['table',-3.2,1.6,2.4,1],['table',2.8,2.4,2.4,1],['table',-1.4,-2.2,2.4,1],['table',4,-2.4,2.4,1],['tin',.4,4.1,.9,.9],['tin',-5.4,-4.4,.9,.9]],
    corks:[['corks',-2.4,3.1,1.3,1.3],['corks',3.4,3.4,1.3,1.3],['corks',.3,.2,1.3,1.3],['barrel',-4.6,-1.1,.95,.95],['barrel',4.4,-1.6,.95,.95],['corks',-1.6,-4.2,1.3,1.3],['barrel',2.4,-4.8,.95,.95]],
    laundry:[['soap',-3.6,2.8,1.8,1],['soap',2.6,1.4,1.8,1],['spool',.1,4,1,1],['spool',-.8,-1.4,1,1],['sacks',5,-1.4,1,1],['soap',-4.2,-4,1.8,1],['spool',3,-4.6,1,1]],
    maps:[['books',0,.6,2.6,1.3],['books',-4.4,3,1.5,1],['books',4.4,3,1.5,1],['crate',-4,-2.8,1,1],['crate',4,-2.8,1,1],['tin',0,-5,.9,.9]],
    bunks:[['matchbox',-3.8,3.4,1.1,2],['matchbox',3.8,3.4,1.1,2],['matchbox',-3.8,-1.8,1.1,2],['matchbox',3.8,-1.8,1.1,2],['matchbox',0,.9,1.1,2],['sacks',0,-4.6,1,1]],
    pantry:[['tin',-2.2,3.8,.9,.9],['tin',2.4,3.6,.9,.9],['tin',-4.6,1,.9,.9],['tin',4.8,.4,.9,.9],['tin',0,.2,.9,.9],['sacks',-2.4,-3,1,1],['crate',2.6,-3.2,1,1]],
    lounge:[['books',-3.4,3,1.5,1],['books',3.4,3,1.5,1],['table',0,.4,2.4,1],['barrel',-4.8,-1.6,.95,.95],['barrel',4.8,-1.6,.95,.95],['matchbox',-2,-4,1.1,2],['matchbox',2,-4,1.1,2]],
    ring:[['crate',-4,3,1,1],['crate',4,3,1,1],['crate',-4,-3,1,1],['crate',4,-3,1,1],['crate',5.5,0,1,1],['crate',-5.5,0,1,1]],
    chamber:[['books',-1.3,1,1.5,1],['books',1.3,1,1.5,1],['spool',-2.6,-2.2,1,1],['spool',2.6,-2.2,1,1],['barrel',-3.1,4.7,.95,.95],['barrel',3.1,4.7,.95,.95]],
    lab:[['emitter',0,-1,1.1,1.1],['tin',-3.1,2.8,.9,.9],['tin',3.1,2.8,.9,.9],['crate',-3.3,-5.4,1,1],['crate',3.3,-5.4,1,1]],
    garage:[['tin',-4.4,3.6,.9,.9],['tin',4.4,3.6,.9,.9],['spool',-4.4,-3.4,1,1],['spool',4.4,-3.4,1,1]]
};
export const RANDOM_ROOMS = ['mess','corks','laundry','maps','bunks','pantry'];
export const STAGES = 5, BOSS = 4;
/** One per room after the first, never the same twice on a floor. They do not care who they hit. */
export const HAZARDS = ['crates','puddles','traps','blackout','boulder'];
/** Rooms where only one of them makes sense. */
const FITTING = {laundry:'puddles',maps:'boulder'};
export const BOULDER_R = .8, TRAP_R = .42;
const CRATE = {fall:1.25,r:.85,every:3.4}, BOULDER = {warn:1.5,speed:6.2,every:6.5}, FUSE = .32;
const SQUADS = [
    [['recruit','recruit','recruit','recruit'],['recruit','recruit','recruit','recruit']],
    [['recruit','recruit','shield'],['recruit','pouncer','recruit'],['shield','recruit','pouncer','recruit']],
    [['shield','recruit','sniper'],['pouncer','pouncer','recruit'],['recruit','shield','sniper','recruit'],['pouncer','recruit','recruit']],
    [['sniper','shield','recruit','recruit'],['pouncer','pouncer','shield'],['recruit','recruit','officer'],['recruit','sniper','pouncer','shield','recruit']]
];
const ELITE = [['officer','shield','shield'],['sniper','sniper','pouncer','pouncer'],['officer','officer','recruit','recruit','recruit']];

const toward = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));
const clamp = (x,low,high) => Math.max(low,Math.min(high,x));

/** Achievements earned by a finished run. */
export function shotFeats(result,game) {
    return [...(game.shaken >= 15 ? ['ratshot-shake'] : []),...(game.returned ? ['ratshot-return'] : []),
        ...(result === 'won' ? [...({tank:['ratshot-tank'],summoner:['ratshot-summoner'],alien:['ratshot-alien']}[game.encounter] ?? []),...(game.elite && game.encounter === 'tank' ? ['ratshot-elite'] : [])] : [])];
}
export const shotMarks = (result,elite) => result === 'won' ? (elite ? 2000 : 1000) : 0;

export class Ratshot {
    constructor(random = Math.random) { this.random = random; this.reset(); }
    reset() {
        // Never the same weapon twice in a row.
        const first = this.shuffle(STARTERS.filter(id => id !== this.starter))[0];
        this.paid = 0;
        Object.assign(this,{starter:first,floor:1,plan:Object.keys(ENCOUNTERS),sinking:false,evolutions:new Set(),top:HEARTS,count:0,rush:0,spared:false,used:[],stage:0,room:'range',elite:false,inElite:false,hearts:HEARTS,hits:0,downed:0,shaken:0,perfects:0,returned:0,streak:0,elapsed:0,upgrades:new Set(),
            guns:[{id:first,mag:WEAPONS[first].mag,load:Infinity}],hand:0,events:[],yaw:Math.PI,assist:0,
            route:this.shuffle(RANDOM_ROOMS).slice(0,3)});
        this.enter(0);
    }
    shuffle(list) { const a = [...list]; for (let i=a.length-1;i>0;i--) { const j = Math.floor(this.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }
    range([low,high]) { return low+(high-low)*this.random(); }
    emit(type,at,extra) { this.events.push({type,x:at?.x ?? 0,z:at?.z ?? 0,...extra}); }
    drain() { return this.events.splice(0); }

    // --- rooms --------------------------------------------------------------
    /** The boss of this floor. Drawn once and kept, so nothing can roll it again. */
    get encounter() { return encounterOn(this,this.floor); }
    get bossRoom() { return ENCOUNTERS[this.encounter].room; }
    /** From the fifth floor down every boss knows one more trick. */
    get twist() { return this.floor > Object.keys(ENCOUNTERS).length; }
    get champion() { return this.boss?.kind === 'champion' ? this.boss : null; }
    enter(stage,elite = false) {
        this.boss=this.shock=this.toss=this.beam=this.field=null;this.nodes=[];this.meleeDelay=0;this.last=null;
        resetEffects(this);
        this.stage = stage; this.inElite = elite; this.elitePerkDue = false; this.rerollUsed = false;
        this.room = stage === BOSS ? this.bossRoom : elite ? 'lounge' : stage ? this.route[stage-1] : 'range';
        const flip = this.random() < .5 ? -1 : 1, spare = LAYOUTS[this.room].length > 6 ? Math.floor(this.random()*LAYOUTS[this.room].length) : -1;
        this.boxes = LAYOUTS[this.room].map(([kind,x,z,w,d],i) => {
            const loose = ['garage','chamber','lab'].includes(this.room) ? 0 : .35;
            return {i,kind,x:x*flip+(this.random()-.5)*loose,z:z+(this.random()-.5)*loose,hx:w/2,hz:d/2,c:1,s:0};
        }).filter(b => b.i !== spare);
        this.bombs=[];this.turrets=[];this.hatch=[];
        this.rats = []; this.shots = []; this.drops = []; this.tank = null;
        Object.assign(this,{phase:'fight',phaseTime:0,counterReady:false,cool:0,reload:0,safe:1,act:null,dodgeCool:0,stamina:this.breath,rest:0,winded:0,prior:null,slide:{x:0,z:0},slow:0,due:0,next:.6});
        this.start = {x:0,z:HZ-2.4};
        this.waves = stage === BOSS ? [] : (elite ? ELITE : SQUADS[stage]).map(wave => wave.map(kind => kind === 'recruit' && stage > 1 && !elite && this.random() < .3+.2*(this.floor-1) ? ['pouncer','shield','sniper'][Math.floor(this.random()*3)] : kind));
        if (stage !== BOSS) this.waves.forEach((wave,i)=>squad(this,wave,i));
        if (stage===BOSS && this.encounter!=='tank') {
            const boss=this.boss=this.addRat(this.encounter,{x:0,z:-4},true);
            const hp=bossHealth(this.encounter,this.floor);
            Object.assign(boss,{hp,full:hp,round:0,pattern:0,calls:0,state:'move',wait:1.25});
            furnishBoss(this);
        } else if (stage === BOSS) {
            const tough = tankHealth(this.floor), full = [6*tough,20*tough,16*tough];
            this.tank = {x:0,z:-HZ+1.6,yaw:0,turret:0,part:0,full,wheels:Array(4).fill(full[0]),cannon:full[1],driver:full[2],state:'arrive',t:1.5,charges:0,burst:0,hatch:0,glow:0,travel:0};
        }
        else this.muster(true);
        this.prepare(stage);
    }
    /** Choose what else goes wrong in this room. */
    prepare(stage) {
        this.hazard = null;
        if (!stage || stage === BOSS && (this.floor < 2 || this.encounter !== 'tank')) return;
        if (stage === 1) this.used = [];
        const open = HAZARDS.filter(id => !this.used.includes(id) && !(stage === BOSS && id === 'traps')), later = this.route.slice(stage).map(id => FITTING[id]), pick = open.filter(id => !later.includes(id));
        const type = FITTING[this.room] ?? this.shuffle(pick.length ? pick : open)[0]; this.used.push(type);
        this.hazard = {type,t:0,next:type === 'boulder' ? 3 : 2.4,items:[]};
        const count = {puddles:5,traps:6}[type] ?? 0;
        for (let i=0;i<count;i++) for (let k=0;k<50;k++) {
            const p = {x:(this.random()-.5)*2*(HX-1.2),z:-HZ+2+this.random()*(HZ*2-5.6),r:type === 'puddles' ? .85+this.random()*.45 : TRAP_R,t:0,state:'set',yaw:this.random()*6};
            if (!this.free(p,type === 'puddles' ? .7 : .5) || this.hazard.items.some(o => gap(o,p) < 2)) continue;
            this.hazard.items.push(p); break;
        }
    }
    /** 0 lit, 1 fully dark. */
    get darkness() {
        if (this.hazard?.type !== 'blackout' || this.phase !== 'fight') return 0;
        const u = this.hazard.t%8;
        return clamp(Math.min((u-3.2)*5,(6.4-u)*3),0,1);
    }
    inPuddle(p) { return this.hazard?.type === 'puddles' && this.hazard.items.some(q => gap(p,q) < q.r); }
    /** Something heavy lands or rolls over everyone at p. */
    crush(p,radius,cat,n) {
        const met = p.met ??= new Set();
        for (const o of this.standing) if (!met.has(o) && gap(o,p) < radius+.2 && o.state !== 'enter' && o.height < .8) { met.add(o); this.damage(o,n,(o.x-p.x)*3,(o.z-p.z)*3); }
        if (gap(cat,p) < radius && this.act?.type !== 'pounce') this.hurt(cat,p);
    }
    /** Set off a mousetrap. It bites after a blink, whoever is standing in it. */
    trip(trap) { if (trap.state !== 'set') return; trap.state = 'click'; trap.t = FUSE; this.emit('click',trap); }
    endanger(dt,cat) {
        const h = this.hazard; if (!h || this.phase !== 'fight') return;
        h.t += dt;
        if (h.type === 'crates') {
            if (h.t >= h.next) {
                h.next = h.t+CRATE.every/(1+.2*(this.floor-1)); const a = this.random()*Math.PI*2, d = this.random()*1.4;
                h.items.push({x:clamp(cat.x+Math.sin(a)*d,-HX+.7,HX-.7),z:clamp(cat.z+Math.cos(a)*d,-HZ+.7,HZ-.7),t:0,yaw:a}); this.emit('creak',cat);
            }
            for (const o of h.items) { o.t += dt; if (o.t >= CRATE.fall && !o.landed) { o.landed = true; this.emit('crate',o); this.crush(o,CRATE.r,cat,3); } }
            h.items = h.items.filter(o => !o.landed);
        } else if (h.type === 'puddles') {
            for (const o of this.standing) { o.dry = (o.dry ?? 0)-dt; if (o.moving && o.dry <= 0 && this.inPuddle(o)) { o.dry = 6; if (this.random() < .6) { Object.assign(o,{state:'stunned',t:1.3,goal:null}); this.emit('slip',o); } } }
        } else if (h.type === 'traps') {
            for (const o of h.items) {
                if (o.state === 'set') {
                    // The rats know where they put them. A shove makes them forget.
                    if (gap(o,cat) < TRAP_R && !this.act || this.standing.some(q => gap(q,o) < TRAP_R && q.height < .2 && Math.hypot(q.pushX,q.pushZ) > .35)) this.trip(o);
                } else if (o.state === 'click' && (o.t -= dt) <= 0) { o.state = 'shut'; this.emit('snap',o); this.crush(o,.55,cat,3); }
            }
        } else if (h.type === 'boulder') {
            if (h.t >= h.next && !h.items.length) {
                h.next = h.t+BOULDER.every; const across = this.random() < .4, dir = this.random() < .5 ? 1 : -1, edge = BOULDER_R+.05;
                h.items.push({across,dir,x:across ? -dir*(HX-edge) : clamp(cat.x,-HX+edge,HX-edge),z:across ? clamp(cat.z,-HZ+edge,HZ-edge) : -dir*(HZ-edge),t:0,y:0,gone:0,rolling:false}); this.emit('rumble',cat);
            }
            for (const o of h.items) {
                if ((o.t += dt) < BOULDER.warn) continue;
                if (!o.rolling) { o.rolling = true; this.emit('roll',o); }
                const step = BOULDER.speed*dt; if (o.across) o.x += o.dir*step; else o.z += o.dir*step; o.gone += step;
                // It bounces over furniture, and whoever crouches behind some is safe.
                const over = this.boxes.some(b => Math.abs(b.x-o.x) < b.hx+.45 && Math.abs(b.z-o.z) < b.hz+.45); o.y += clamp((over ? 1 : 0)-o.y,-3.2*dt,6*dt);
                if (o.y < .55) this.crush(o,BOULDER_R+.12,cat,6);
                if (Math.abs(o.across ? o.x : o.z) > (o.across ? HX : HZ)-BOULDER_R && o.gone > 2) { o.done = true; this.emit('smash',o); }
            }
            h.items = h.items.filter(o => !o.done);
        }
    }
    /** Doors at the far wall. After the third room there are two. */
    get doors() { return this.stage === BOSS ? [] : this.stage === 2 ? [{x:-3,elite:false},{x:3,elite:true}] : [{x:0,elite:false}]; }
    door(p) { return this.phase === 'open' ? this.doors.find(d => Math.abs(p.x-d.x) < .8 && p.z < -HZ+.95) ?? null : null; }
    through(door) { this.enter(this.stage+1,door.elite); this.emit('room'); }

    /** Descend with the cat’s equipment. `encounter` says who waits at the bottom. */
    deeper() {
        resetEffects(this);
        this.boss=this.shock=this.toss=this.beam=this.field=null; this.nodes=[];
        this.floor++; this.elitePerkDue = false; this.rerollUsed = false; this.sinking = true; this.route = this.shuffle(RANDOM_ROOMS).slice(0,3); this.elite = false; this.inElite = false;
        this.hearts = Math.min(this.top,this.hearts+2); this.tank = null; this.rats = []; this.shots = []; this.drops = [];
        Object.assign(this,{phase:'clear',phaseTime:0,due:2,hazard:null});
    }
    /** Extra shooters and hit points per floor. */
    get shooters() { return Math.min(4,1+this.floor); }

    free(p,r = .5) { return Math.abs(p.x) < HX-r && Math.abs(p.z) < HZ-r && !this.boxes.some(b => Math.abs(p.x-b.x) < b.hx+r && Math.abs(p.z-b.z) < b.hz+r); }
    muster(first = false) {
        const wave = this.waves.shift(), cat = this.last ?? this.start;
        for (const [i,kind] of wave.entries()) {
            let spot = null;
            // The first squad stands in line at the shooting range.
            if (this.stage === 0 && first) spot = {x:-3+i*2,z:-3.6};
            for (let k=0;k<60 && (!spot || !this.free(spot));k++) spot = {x:(this.random()-.5)*2*(HX-1),z:-HZ+1+this.random()*(kind === 'sniper' ? 3 : 8)};
            for (let k=0;k<40 && (!this.free(spot) || gap(spot,first ? this.start : cat) < 4.2 || this.rats.some(r => gap(r,spot) < 1));k++) spot = {x:(this.random()-.5)*2*(HX-1),z:(this.random()-.5)*2*(HZ-1)};
            promote(this,this.addRat(kind,spot,first));
        }
        if (!first) this.emit('wave');
    }
    addRat(kind,spot,first = false) {
        const def = SOLDIERS[kind], full = Math.ceil(def.hp*(1+.22*(this.floor-1))), rat = {kind,def,full,hp:full,x:spot.x,z:spot.z,yaw:first && this.stage === 0 ? Math.PI : 0,state:'enter',t:first ? 1.1 : .6,wait:this.range(def.wait),goal:null,stuck:0,
            pushX:0,pushZ:0,turned:0,mirror:0,height:0,side:this.random() < .5 ? -1 : 1,flash:0,moving:false};
        if(kind==='juggernaut') rat.armor=6;
        this.rats.push(rat);
        if (!first) this.emit('drop',rat);
        return rat;
    }
    get standing() { return this.rats.filter(r => r.hp > 0 && r.state!=='vanish'); }
    /** Everyone the cat has not pounced yet, dizzy or not. */
    get left() { return this.rats.filter(r => r.state !== 'flag' && !r.gone); }

    evolved(id) { return this.evolutions.has(id); }
    has(id) { return this.upgrades.has(id); }
    /** Cards on offer after a room. The first card of a run is always a second weapon. */
    get canReroll() {
        return this.phase === 'clear' && this.due > 0 && !!this.guns[1] && !this.rerollUsed;
    }
    reroll(current) {
        if (!this.canReroll) return null;
        this.rerollUsed = true;
        return this.offers(current);
    }
    offers(excluded = []) {
        const held = this.guns.map(g => g.id);
        const others = this.shuffle(Object.keys(WEAPONS).filter(id => !held.includes(id) && !excluded.includes(id)));
        if (!this.guns[1]) return others.slice(0,3);
        // Shift five percentage points out of Common per floor, capped at floor five.
        const depth = Math.min(this.floor-1,4);
        const tiers = PERK_TIERS.map(({id,weight,step,cards}) => ({
            high:highTier(id), weight:weight+depth*step,
            cards:cards.filter(card => !this.has(card) && !excluded.includes(card) && (card !== 'explosive' || held.includes('launcher')))
        }));
        const list = [];
        // Reserve the first draw so a bonus weapon can never replace the guarantee.
        // Only keep a rejected card if there are no fresh high-tier choices left.
        if (this.elitePerkDue && !tiers.some(tier => tier.high && tier.cards.length)) {
            const keep = excluded.filter(id => highTier(PERK_RARITY[id]) && !this.has(id));
            if (keep.length) list.push(keep[Math.floor(this.random()*keep.length)]);
        }
        while (list.length < 3) {
            const guaranteed = this.elitePerkDue && !list.length;
            const pool = tiers.filter(tier => tier.cards.length && (!guaranteed || tier.high));
            if (!pool.length) break;
            let roll = this.random()*pool.reduce((sum,tier) => sum+tier.weight,0);
            const {cards} = pool.find(tier => (roll -= tier.weight) < 0);
            list.push(cards.splice(Math.floor(this.random()*cards.length),1)[0]);
        }
        if (list.length === 3 && this.random() < .25) list[2] = others.pop();
        // Late floors can exhaust every perk. Keep all three options distinct.
        if (list.length < 3 && !excluded.includes('feast')) list.push('feast');
        while (list.length < 3) list.push(others.pop());
        return this.elitePerkDue ? this.shuffle(list) : list;
    }
    choose(id) {
        if (highTier(PERK_RARITY[id])) this.elitePerkDue = false;
        if (id === 'feast') this.hearts = this.top;
        else if (WEAPONS[id]) {
            this.guns[1] = {id,mag:0,load:WEAPONS[id].load[0]}; this.guns[1].mag = this.magOf(this.guns[1]); this.hand = 1; this.reload = 0;
            if (!this.guns.some(g => g.id === 'launcher')) this.upgrades.delete('explosive');
        } else {
            const unlocked = completes(this.upgrades,id);
            for (const key of unlocked) this.evolutions.add(key);
            remember(unlocked);
            this.upgrades.add(id);
            if (id === 'fur') { this.top += 2; this.hearts += 2; }
            if (id === 'pockets') for (const g of this.guns) g.mag = this.magOf(g);
        }
        if (--this.due <= 0) { this.phase = 'open'; this.phaseTime = 0; this.emit('open'); }
    }

    // --- the cat --------------------------------------------------------------
    get gun() { return this.guns[this.hand]; }
    get weapon() { return WEAPONS[this.gun.id]; }
    magOf(gun) { return Math.ceil(WEAPONS[gun.id].mag*(this.has('pockets') ? 1.5 : 1)); }
    get mag() { return this.magOf(this.gun); }
    get reloadTime() { return this.weapon.reload*(this.has('quick') ? .5 : 1)*(this.rush > 0 ? .5 : 1); }
    /** How much faster than usual the cat runs. */
    get pace() { return (this.has('zoomies') ? 1.2 : 1)*(this.rush > 0 ? 1.12 : 1)*(this.royal > 0 ? 1.25 : 1); }
    swap() {
        if (this.guns.length < 2) return false;
        this.hand = 1-this.hand; this.reload = 0; this.cool = Math.max(this.cool,.18); this.emit('swap');
        if (!this.gun.mag) this.refill();
        return true;
    }
    refill() {
        const {gun} = this;
        if (this.reload || gun.mag >= this.mag) return;
        if (!gun.load) { if (!gun.mag && this.hand) { this.emit('empty'); this.swap(); } return; }
        this.reload = this.reloadTime; this.emit('reload');
    }
    /** Closest rat, or the tank, near the line of fire. */
    target(p,yaw,cone) {
        let best = null, score = cone;
        for (const o of [...this.standing.filter(r => r.state !== 'enter'),...this.turrets,...this.nodes.filter(n => n.live),...(this.tank && this.tank.part < 3 ? [this.tank] : [])]) {
            const d = gap(p,o), off = Math.abs(wrap(toward(p,o)-yaw)), wide = off-Math.atan2(o === this.tank ? .7 : .2,d);
            if (wide < score && d < this.weapon.reach && sees(p,o,this.boxes)) { score = wide; best = o; }
        }
        return best;
    }
    fire(p) {
        const {gun,weapon} = this;
        if (this.cool > 0 || this.reload > 0 || this.act) return false;
        if (!gun.mag) { this.refill(); return false; }
        let damage = weapon.damage*(this.royal > 0 ? 1.6 : 1);
        const deadeye = !!gun.deadeye;
        if (deadeye) { damage *= 2; gun.deadeye = false; }
        if (this.has('opener') && gun.mag === this.mag) damage *= 1.6;
        if (this.has('lastRound') && gun.mag === 1) damage *= 2;
        if (this.counterReady) { damage *= 2; this.counterReady = --this.charged > 0; }
        const longshot = this.has('longshot');
        if (!this.hand || !this.freeAmmo) gun.mag--;
        this.cool = weapon.cool*(this.rush > 0 ? .6 : 1);
        const lucky = this.has('lucky') && ++this.count%LUCKY === 0;
        const help = this.target(p,this.yaw,.02+.14*this.assist);
        const yaw = this.yaw+(help ? wrap(toward(p,help)-this.yaw)*(.35+.6*this.assist) : 0), twin = this.has('double');
        for (let i=0;i<weapon.pellets*(twin ? 2 : 1);i++) {
            const a = yaw+(this.random()-.5)*2*weapon.spread+(twin ? (i%2 ? .045 : -.045) : 0);
            this.shots.push({x:p.x+Math.sin(a)*.3,z:p.z+Math.cos(a)*.3,dx:Math.sin(a),dz:Math.cos(a),speed:weapon.speed*(longshot ? 1.2 : 1)*(weapon.pellets > 1 ? .85+.3*this.random() : 1),mine:true,kind:gun.id,damage:damage*(lucky ? 3 : 1),push:weapon.push ?? .5,lucky,deadeye,execute:lucky && this.evolved('executioner'),pass:(deadeye ? 8 : weapon.pass ?? 0)+(this.has('pierce') ? 1 : 0),
                left:weapon.reach*(longshot ? 1.4 : 1),bounce:this.has('ricochet') ? 1 : 0,r:{launcher:.14,yarn:.16,ufo:.13}[gun.id] ?? .06});
        }
        if (this.evolved('blossom') && ++this.blossomCount%8 === 0) {
            fragments(this,p,yaw,Math.PI/4,8,1.15);
            this.emit('petals',p);
        }
        if (this.evolved('horizon') && ++this.horizonCount%12 === 0) {
            const dx=Math.sin(yaw), dz=Math.cos(yaw);
            const reach=Math.min(5,help ? gap(p,help) : 5,cast(p,dx,dz,5,this.boxes,.15)?.t ?? 5);
            this.wells.push({x:p.x+dx*reach,z:p.z+dz*reach,life:1.15});
        }
        this.emit('fire',p,{gun:gun.id,lucky});
        if (!gun.mag) this.refill();
        return true;
    }
    dodge(p,dx,dz) {
        if (this.act || this.dodgeCool > 0 || !['fight','open','clear'].includes(this.phase)) return false;
        const threat = this.threat(p), n = Math.hypot(dx,dz), calm = this.phase !== 'fight';
        if (!threat && !calm && this.stamina < 1) { if (this.winded <= 0) { this.winded = .5; this.emit('tired',p); } return false; }
        if (n > .05) { dx /= n; dz /= n; } else { dx = -Math.sin(this.yaw); dz = -Math.cos(this.yaw); }
        this.act = {type:'dodge',t:0,...DODGE,dx,dz,met:new Set()}; this.dodgeCool = DODGE.cool; this.safe = Math.max(this.safe,threat ? .75 : DODGE_SAFE); this.rest = REGEN_DELAY;
        if (this.evolved('rolling') && !calm) {
            this.act.trail = {x:p.x,z:p.z,dx,dz,length:0,life:1.25,hit:new Set()};
            this.trails.push(this.act.trail);
        }
        if (!threat && !calm) this.stamina--;
        this.emit('dodge',p);
        if (threat) {
            counterMelee(this,threat);
            this.perfects++; this.reload = 0;
            if (this.has('counter')) {
                this.counterReady = true;
                this.charged = this.evolved('assassin') ? 3 : 1;
            }
            this.freeze = this.evolved('stop') ? 2 : this.evolved('assassin') ? .65 : 0;
            const take = Math.min(this.mag-this.gun.mag,this.gun.load);
            if (!this.gun.mag && take && this.evolved('deadeye')) this.gun.deadeye = true;
            this.gun.mag += take; this.gun.load -= take;
            if (this.has('reflex')) {
                this.slow = 1.6;
                if (threat.dx !== undefined) Object.assign(threat,{dx:-threat.dx,dz:-threat.dz,mine:true,damage:3,left:18,speed:12,push:2,bounce:0});
            }
            this.emit('perfect',p);
        }
        return true;
    }
    /** Dodges the cat can hold. */
    get breath() { return STAMINA+(this.has('zoomies') ? 1 : 0); }
    /** What would hit the cat within a blink. */
    threat(p) {
        const incoming=imminent(this,p)||meleeThreat(this,p)||bossThreat(this,p);
        if (incoming) return incoming;
        for (const s of this.shots) {
            if (s.mine) continue;
            const x = p.x-s.x, z = p.z-s.z, ahead = x*s.dx+z*s.dz;
            if (ahead > -.1 && ahead < s.speed*PERFECT+CAT_R && Math.abs(x*s.dz-z*s.dx) < CAT_R+s.r+.15) return s;
        }
        const leaper = this.rats.find(r => r.state === 'leap' && r.t < PERFECT+.05 && gap(r.goal,p) < .8);
        if (leaper) return leaper;
        for (const o of this.hazard?.items ?? []) {
            if (this.hazard.type === 'boulder' && o.rolling && o.y < .55 && gap(o,p) < BOULDER_R+CAT_R+BOULDER.speed*PERFECT && (o.across ? (p.x-o.x)*o.dir : (p.z-o.z)*o.dir) > 0 && Math.abs(o.across ? p.z-o.z : p.x-o.x) < 1) return o;
            if (this.hazard.type === 'crates' && CRATE.fall-o.t < PERFECT && gap(o,p) < CRATE.r) return o;
            if (o.state === 'click' && o.t < PERFECT && gap(o,p) < .55) return o;
        }
        const t = this.tank;
        return t?.state === 'charge' && gap(t,p) < TANK_R+CAT_R+10*PERFECT ? t : null;
    }
    pounceTarget(p) {
        const t = this.tank;
        if (t?.part === 2 && t.driver <= 0) return gap(p,t) < POUNCE_RANGE+1 ? t : null;
        let best = null, near = POUNCE_RANGE;
        for (const r of this.rats) {
            const d = gap(p,r);
            if (['dizzy','stunned'].includes(r.state) && d < near && sees(p,r,this.boxes)) { best = r; near = d; }
        }
        return best;
    }
    pounce(p) {
        const prey = this.pounceTarget(p);
        if (!prey || (this.act && this.act.type !== 'dodge')) return false;
        this.act = {type:'pounce',t:0,len:.34,from:{x:p.x,z:p.z},prey}; this.safe = Math.max(this.safe,.7);
        this.emit('leap',p);
        return true;
    }
    hurt(p,from) {
        if (this.safe > 0 || !['fight'].includes(this.phase)) return false;
        siphon(this,from?.owner??from);
        this.hearts--; this.hits++; this.safe = SAFE; this.streak = 0;
        this.emit('hurt',p,{from});
        if (this.has('panic') && this.hearts > 0) {
            this.stamina = this.breath;
            this.rush = STREAK;
            this.emit('rush',p);
        }
        if (this.hearts <= 0 && this.has('spare') && !this.spared) {
            this.spared = true;
            this.hearts = this.evolved('nine') ? this.top : 2;
            this.safe = this.evolved('nine') ? 3 : 2.6;
            if (this.evolved('king')) { this.royal = 9; this.regen = 1.5; }
            this.emit('spare',p);
            for (const r of this.standing) if (gap(r,p) < 4) this.damage(r,3,(r.x-p.x)*2,(r.z-p.z)*2);
        }
        if (this.hearts <= 0) { this.phase = 'lost'; this.phaseTime = 0; this.act = null; this.emit('lost',p); }
        return true;
    }
    /** Keep the cat out of walls, furniture and the tank. */
    settle(p) {
        pushOut(p,this.boxes,CAT_R);
        for (const n of this.nodes) if (n.kind === 'relay' && n.hp > 0 && this.act?.type !== 'pounce') { const d = gap(p,n) || .01; if (d < .72) { p.x = n.x+(p.x-n.x)/d*.72; p.z = n.z+(p.z-n.z)/d*.72; } }
        const t = this.tank;
        if (t && t.part < 3 && this.act?.type !== 'pounce') { const d = gap(p,t) || .01; if (d < TANK_R+CAT_R) { p.x = t.x+(p.x-t.x)/d*(TANK_R+CAT_R); p.z = t.z+(p.z-t.z)/d*(TANK_R+CAT_R); } }
        p.x = clamp(p.x,-HX+CAT_R,HX-CAT_R); p.z = clamp(p.z,-HZ+CAT_R,HZ-CAT_R);
    }

    // --- rats -------------------------------------------------------------------
    /** Damage from a shot travelling along dx, dz. A lid in the way eats it. */
    strike(rat,shot) {
        if (guarded(rat) && -(Math.sin(rat.yaw)*shot.dx+Math.cos(rat.yaw)*shot.dz)>.55) {
            this.emit('clang',shot);
            if (rat===this.boss) this.damage(rat,shot.damage*.1);
            return false;
        }
        if (rat.kind === 'shield' && rat.turned <= 0 && !['aimOpen','stunned'].includes(rat.state)) {
            const facing = -(Math.sin(rat.yaw)*shot.dx+Math.cos(rat.yaw)*shot.dz);
            if (facing > .45 && shot.kind !== 'ufo') {
                if (shot.kind === 'water') { rat.soak = (rat.soak ?? 0)+1; rat.pushX += shot.dx*.5; rat.pushZ += shot.dz*.5; if (rat.soak > 7) { rat.soak = 0; rat.turned = 1.9; rat.yaw += Math.PI*.8*rat.side; this.emit('spun',rat); } }
                else if (shot.kind === 'yarn' || rat.mirror > 0) this.emit('clang',shot);
                else this.reflect(rat,shot);
                return false;
            }
        }
        const execute = rat!==this.boss && shot.execute && rat.hp-shot.damage < rat.full*.3;
        this.damage(rat,execute ? rat.hp : shot.damage*(shot.execute && rat===this.boss ? 1.35 : 1),shot.dx*shot.push,shot.dz*shot.push);
        if (shot.electric) chain(this,rat,1,1.2);
        return true;
    }
    /** A raised lid sends a shot back where it came from. One at a time, so a spread or a stream does not turn into a wall. */
    reflect(rat,shot) {
        rat.mirror = MIRROR;
        const a = Math.atan2(-shot.dx,-shot.dz)+(this.random()-.5)*.12, dx = Math.sin(a), dz = Math.cos(a);
        const back = {owner:rat,x:(shot.x ?? rat.x)+dx*.1,z:(shot.z ?? rat.z)+dz*.1,dx,dz,speed:7,mine:false,kind:shot.kind,damage:1,push:0,left:20,bounce:0,r:.09,reflected:true};
        this.shots.push(back);
        this.emit('reflect',back,{rat});
    }
    damage(rat,n,px = 0,pz = 0) {
        if (rat.hp <= 0 || rat.state==='vanish') return;
        if (rat===this.boss) { bossHit(this,rat,n);return; }
        n=absorb(this,rat,n);
        if (['signal','treat','build','lob'].includes(rat.state)) this.relax(rat);
        rat.hp -= n; rat.flash = .12; rat.pushX += px; rat.pushZ += pz;
        this.emit('hit',rat,{rat});
        if (rat.hp > 0) return;
        rat.hp = 0; rat.state = 'dizzy'; rat.t = DIZZY; rat.height = 0; const first = !rat.naps && !rat.extra; if (first) this.downed++;
        defeat(this,rat);
        this.emit('down',rat,{rat});
        if (first && this.has('breakfast') && ++this.streak%5 === 0) this.heal(rat);
        if (this.has('streak')) { if (this.rush <= 0) this.emit('rush',rat); this.rush = STREAK; }
        if (this.has('static')) {
            const next = this.standing.filter(r => r.state !== 'enter' && gap(r,rat) < 3.6).sort((a,b) => gap(a,rat)-gap(b,rat))[0];
            if (next) { this.emit('zap',rat,{to:{x:next.x,z:next.z}}); this.damage(next,1.5); }
        }
    }
    /** A ball of yarn comes undone and everyone near it sits down for a moment. */
    tangle(p) {
        this.emit('tangle',p,{radius:TANGLE});
        for (const r of this.standing) if (gap(r,p) < TANGLE && r.state !== 'enter') { this.damage(r,WEAPONS.yarn.damage); if (r!==this.boss && r.hp > 0) Object.assign(r,{state:'stunned',t:2.4,height:0,goal:null,lock:null}); }
        if (this.tank && this.exposed && gap(this.tank,p) < TANGLE+TANK_R) this.hitTank({...p,kind:'yarn',damage:4});
    }
    /** What happens where a shot of the cat's ends. */
    burst(s) {
        if (s.kind === 'yarn') this.tangle(s);
        else if (s.kind === 'launcher' && this.has('explosive')) this.blast(s,1.6,3,true);
        else this.emit('spark',s,{kind:s.kind});
    }
    heal(at) { if (this.hearts < this.top) { this.hearts++; this.emit('heart',at); } }
    blast(p,radius,n,mine) {
        this.emit('blast',p,{radius});
        if (!mine) return;
        for (const r of this.standing) if (gap(r,p) < radius) this.damage(r,n,(r.x-p.x)*2,(r.z-p.z)*2);
        for (const o of this.nodes) if (gap(o,p) < radius) hitNode(this,o,n);
    }
    shoot(rat,cat,error,extra = {}) {
        const a = toward(rat,cat)+(this.random()-.5)*2*error+(extra.fan ?? 0);
        this.shots.push({owner:rat,x:rat.x+Math.sin(a)*.35,z:rat.z+Math.cos(a)*.35,dx:Math.sin(a),dz:Math.cos(a),speed:5.6+.35*this.stage+.6*(this.floor-1),mine:false,kind:'pea',damage:1,push:0,left:20,bounce:0,r:.09,...extra});
        this.emit('ratFire',rat,{rat});
    }
    seekGoal(rat,cat) {
        let best = null, score = Infinity;
        for (let i=0;i<14;i++) {
            const p = {x:rat.x+(this.random()-.5)*7,z:rat.z+(this.random()-.5)*7}, d = gap(p,cat);
            if (!this.free(p,.45) || !sees(rat,p,this.boxes,.38)) continue;
            const off = d < rat.def.near ? rat.def.near-d : d > rat.def.far ? d-rat.def.far : 0;
            const s = off+this.random()*1.5+(sees(p,cat,this.boxes) ? 0 : .8)+(this.rats.some(r => r !== rat && r.hp > 0 && gap(r.goal ?? r,p) < 1.2) ? 2 : 0);
            if (s < score) { score = s; best = p; }
        }
        rat.goal = best; rat.stuck = 0;
    }
    think(rat,dt,cat) {
        cooldown(this,rat,dt);
        if(rat.spark>0) rat.spark-=dt;
        const {def} = rat; rat.t -= dt; rat.flash -= dt; rat.mirror -= dt; rat.moving = false;
        rat.x += rat.pushX*dt*2; rat.z += rat.pushZ*dt*2; const drag = Math.exp(-6*dt); rat.pushX *= drag; rat.pushZ *= drag;
        if (rat.lift > 0) {
            rat.lift = Math.max(0,rat.lift-dt);
            rat.height = rat.hp > 0 ? .75*Math.sin(rat.lift*Math.PI*2) : 0;
        }
        if (rat.turned > 0) { rat.turned -= dt; this.keep(rat); return; }
        const turn = rate => { const off = wrap(toward(rat,cat)-rat.yaw); rat.yaw += clamp(off,-rate*dt,rate*dt); };
        const {state} = rat;
        if (state === 'enter') { if (rat.t <= 0) { rat.state = 'move'; rat.t = 0; } }
        else if (state === 'dizzy') { if (rat.t <= 0) { this.wake(rat); } }
        else if (state === 'flag') { if (rat.t <= 0) { rat.gone = true; this.emit('smoke',rat); } }
        else if (state === 'stunned') { if (rat.t <= 0) { rat.state = 'move'; rat.wait = this.range(def.wait); } }
        else if (SPECIALISTS[rat.kind]) {
            rat.swing=Math.max(0,(rat.swing||0)-dt);
            specialist(this,rat,dt,cat);
        }
        else if (state === 'move') {
            rat.wait -= dt; turn(rat.kind === 'shield' ? 1.7 : 6);
            if (!rat.goal) this.seekGoal(rat,cat);
            if (rat.goal) {
                const d = gap(rat,rat.goal), step = def.speed*dt;
                if (d < .15 || (rat.stuck += dt) > 3) { rat.goal = null; rat.rest = .3+this.random()*.7; }
                else if ((rat.rest = (rat.rest ?? 0)-dt) <= 0) { rat.x += (rat.goal.x-rat.x)/d*step; rat.z += (rat.goal.z-rat.z)/d*step; rat.moving = true; }
            }
            const busy = this.standing.filter(r => ['aim','aimOpen','burst','leap'].includes(r.state)).length;
            if (!this.ghost && (rat.kind!=='pouncer' || (this.meleeDelay<=0 && this.rats.filter(committed).length<2)) && rat.wait <= 0 && busy < this.shooters && gap(rat,cat) < (rat.kind === 'pouncer' ? 6 : 16) && (rat.kind === 'pouncer' || sees(rat,cat,this.boxes))) {
                if (rat.kind==='pouncer') this.meleeDelay=.85;
                rat.state = rat.kind === 'shield' ? 'aimOpen' : 'aim'; rat.t = def.aim; rat.goal = null; rat.lock = null; rat.shots = rat.kind === 'officer' ? 2 : 1;
                this.emit('alert',rat,{rat});
            }
        } else if (state === 'aim' || state === 'aimOpen') {
            if (rat.kind === 'sniper') {
                // Cover breaks the beam until it turns solid. From then on only stepping aside helps.
                if (!rat.lock) { turn(5); if (!sees(rat,cat,this.boxes)) { rat.state = 'move'; rat.wait = .8; } else if (rat.t <= .38) { rat.lock = toward(rat,cat); rat.yaw = rat.lock; this.emit('lock',rat); } }
                else if (rat.t <= 0) { this.shoot(rat,{x:rat.x+Math.sin(rat.lock),z:rat.z+Math.cos(rat.lock)},0,{speed:22,kind:'nail'}); this.relax(rat); }
            } else if (rat.kind === 'pouncer') {
                turn(6);
                if (rat.t <= 0) { const d = gap(rat,cat), k = Math.min(1,5.5/Math.max(d,.1)); rat.from = {x:rat.x,z:rat.z}; rat.goal = {x:clamp(rat.x+(cat.x-rat.x)*k,-HX+.4,HX-.4),z:clamp(rat.z+(cat.z-rat.z)*k,-HZ+.4,HZ-.4)}; rat.state = 'leap'; rat.t = rat.air = .62; this.emit('ratLeap',rat); }
            } else {
                turn(rat.kind === 'shield' ? 1.7 : 6);
                if (rat.t <= 0) {
                    if (rat.kind === 'officer') for (const fan of [-.2,0,.2]) this.shoot(rat,cat,.02,{fan});
                    else this.shoot(rat,cat,rat.kind === 'shield' ? .08 : .13);
                    if (--rat.shots > 0) rat.t = .35; else this.relax(rat);
                }
            }
        } else if (state === 'leap') {
            const u = clamp(1-rat.t/rat.air,0,1);
            rat.x = rat.from.x+(rat.goal.x-rat.from.x)*u; rat.z = rat.from.z+(rat.goal.z-rat.from.z)*u; rat.height = 1.5*4*u*(1-u);
            if (rat.t <= 0) {
                rat.height = 0; rat.goal = null; this.emit('land',rat);
                if (gap(rat,cat) < .75 && this.hurt(cat,rat)) this.relax(rat);
                else { rat.state = 'stunned'; rat.t = 1.7; }
            }
        }
        if (rat.state !== 'leap' && rat.state!=='vanish') this.keep(rat);
    }
    /** Nobody pounced it, so it shakes its head and picks up the gun again, with half as much fight in it every time. */
    wake(rat) {
        rat.naps = (rat.naps ?? 0)+1; rat.hp = Math.max(1,Math.ceil(rat.full/2**rat.naps));
        Object.assign(rat,{state:'move',t:0,wait:.4+this.random()*.6,goal:null,lock:null,turned:0}); this.emit('wake',rat,{rat});
    }
    relax(rat) { rat.state = 'move'; rat.wait = this.range(rat.def.wait)*Math.max(.55,.86**(this.floor-1)); rat.lock = null; }
    keep(rat) {
        pushOut(rat,this.boxes,RAT_R);
        for (const o of this.rats) if (o !== rat && o.state!=='vanish' && o.state !== 'leap') { const d = gap(o,rat); if (d < .62 && d > .001) { const k = (.62-d)/2/d; rat.x += (rat.x-o.x)*k; rat.z += (rat.z-o.z)*k; } }
        rat.x = clamp(rat.x,-HX+RAT_R,HX-RAT_R); rat.z = clamp(rat.z,-HZ+RAT_R,HZ-RAT_R);
    }

    // --- the Sardine Tank ----------------------------------------------------------
    /** part 0: wheels, 1: cannon, 2: driver, 3: beaten. */
    get exposed() { const t = this.tank; return !!t && (t.part === 0 ? t.state === 'crash' : t.part === 1 ? t.state === 'load' : t.part === 2 && t.hatch > .5); }
    hitTank(shot) {
        const t = this.tank;
        if (!(this.exposed || shot.kind === 'can' && t.part === 1) || (t.part === 2 && t.driver <= 0)) { this.emit('clang',shot); return; }
        const n = shot.kind === 'can' ? 7 : shot.damage*(shot.execute ? 1.35 : 1);
        this.emit('tankHit',shot);
        if (t.part === 0) {
            const wheels = this.wheels().filter(w => t.wheels[w.i] > 0).sort((a,b) => gap(a,shot)-gap(b,shot));
            const w = wheels[0]; t.wheels[w.i] -= n;
            if (t.wheels[w.i] <= 0) { t.wheels[w.i] = 0; this.emit('wheel',w,{i:w.i}); }
            if (t.wheels.every(hp => hp <= 0)) this.nextPart(1);
        } else if (t.part === 1) { if ((t.cannon -= n) <= 0) { t.cannon = 0; this.nextPart(2); } }
        else if (t.driver > t.full[2]/2 && t.driver-n <= t.full[2]/2) {
            // Duck under cover once, even against a point-blank double shotgun.
            t.driver = t.full[2]/2;
            t.state = 'wait'; t.t = 1.15; t.hatch = 0;
            this.fan(this.last ?? this.start,[-.6,-.3,.3,.6]);
        } else if ((t.driver -= n) <= 0) { t.driver = 0; t.hatch = 1; t.state = 'dizzy'; this.shots = this.shots.filter(s => s.mine); this.emit('driver',t); }
    }
    wheels() { const t = this.tank, s = Math.sin(t.yaw), c = Math.cos(t.yaw); return [[-1,1],[1,1],[-1,-1],[1,-1]].map(([a,b],i) => ({i,x:t.x+c*a*.72+s*b*.62,z:t.z-s*a*.72+c*b*.62})); }
    nextPart(part) {
        const t = this.tank; t.part = part; t.state = 'wait'; t.t = 1.8; t.glow = 0;
        this.emit('part',t,{part});
        this.drops.push({kind:'ammo',x:clamp(t.x+2,-HX+1,HX-1),z:clamp(t.z+2,-HZ+1,HZ-1)},{kind:'heart',x:clamp(t.x-2,-HX+1,HX-1),z:clamp(t.z+2,-HZ+1,HZ-1)});
        for (const x of [-5,5]) this.addRat(x < 0 ? 'recruit' : part === 1 ? 'pouncer' : 'sniper',{x,z:-7.6});
    }
    fan(cat,angles) {
        for (const fan of angles) this.shoot(this.tank,cat,0,{fan});
    }
    drive(dt,cat) {
        const t = this.tank; t.t -= dt;
        const off = wrap(toward(t,cat)-t.yaw);
        if (t.state === 'arrive') { t.z = Math.min(-4.4,t.z+2*dt); t.travel += 2*dt; if (t.t <= 0) { t.state = 'wait'; t.t = .5; } return; }
        if (t.part === 0) {
            if (t.state === 'wait') { t.yaw += clamp(off,-2.2*dt,2.2*dt); if (t.t <= 0 && Math.abs(off) < .12) { t.state = 'rev'; t.t = .85; this.emit('rev',t); } }
            else if (t.state === 'rev') { t.yaw += clamp(off,-1.1*dt,1.1*dt); if (t.t <= 0) { t.state = 'charge'; t.travel = 0; } }
            else if (t.state === 'charge') {
                const dx = Math.sin(t.yaw), dz = Math.cos(t.yaw), step = Math.min(4+t.travel*2,10)*dt, wall = cast(t,dx,dz,step+.01,this.boxes,TANK_R*.85);
                const go = wall ? wall.t : step; t.x += dx*go; t.z += dz*go; t.travel += step;
                if (gap(t,cat) < TANK_R+CAT_R+.12) this.hurt(cat,t);
                if (wall) { t.state = 'crash'; t.t = 2.45; t.charges++; t.volley = .85; this.emit('crash',t); }
            } else if (t.state === 'crash') {
                // One delayed counterattack per collision. Leave a gap on alternate crashes.
                if (t.volley > 0 && (t.volley -= dt) <= 0) {
                    this.fan(cat,t.charges%2 ? [-.42,0,.42] : [-.55,-.19,.19,.55]);
                }
                if (t.t <= 0) { t.state = 'back'; t.t = .65; }
            }
            else if (t.state === 'back') { const p = {x:t.x-Math.sin(t.yaw)*1.6*dt,z:t.z-Math.cos(t.yaw)*1.6*dt}; if (!cast(t,-Math.sin(t.yaw),-Math.cos(t.yaw),.1,this.boxes,TANK_R*.85)) { t.x = p.x; t.z = p.z; } if (t.t <= 0) { t.state = 'wait'; t.t = .4; } }
            t.turret = t.yaw;
        } else if (t.part === 1) {
            const aim = wrap(toward(t,cat)-t.turret); t.turret += clamp(aim,-1.6*dt,1.6*dt);
            if (t.state === 'wait') { if (t.t <= 0) { t.state = 'load'; t.t = 1.35; this.emit('load',t); } }
            else if (t.state === 'load') {
                t.glow = 1-t.t/1.35;
                if (t.t <= 0) { t.state = 'wait'; t.t = .95; t.glow = 0; const s = Math.sin(t.turret), c = Math.cos(t.turret); this.shots.push({x:t.x+s*1.6,z:t.z+c*1.6,dx:s,dz:c,speed:5.8,mine:false,kind:'can',damage:7,push:0,left:20,bounce:0,r:.26}); this.fan(cat,[-.38,.38]); this.emit('cannon',t); }
            }
        } else if (t.part === 2 && t.driver > 0) {
            const aim = wrap(toward(t,cat)-t.turret); t.turret += clamp(aim,-2*dt,2*dt);
            if (t.state === 'wait') { t.hatch = Math.max(0,t.hatch-dt*4); if (t.t <= 0) { t.state = 'open'; t.t = 2.25; t.volley = .55; this.emit('hatch',t); } }
            else {
                t.hatch = Math.min(1,t.hatch+dt*4);
                if ((t.volley -= dt) <= 0) {
                    t.volley = t.driver <= t.full[2]/2 ? .51 : .72;
                    this.fan(cat,t.burst++%2 ? [-.6,-.36,-.12,.12,.36,.6] : [-.48,-.24,0,.24,.48]);
                }
                if (t.t <= 0) { t.state = 'wait'; t.t = 1.15; }
            }
        }
    }

    // --- time ------------------------------------------------------------------------
    fly(dt,slowDt,cat) {
        const initial = this.shots.length;
        for (let i=0;i<initial;i++) {
            const s = this.shots[i];
            if (!s || (!s.mine && !slowDt)) continue;
            if (s.mine && this.has('homing') && s.kind !== 'can') {
                // Laser pointer: a shot leans toward the closest rat ahead of it.
                let best = null, near = .75; const yaw = Math.atan2(s.dx,s.dz);
                for (const o of [...this.standing,...this.nodes.filter(n => n.live)]) { const d = gap(s,o), off = Math.abs(wrap(toward(s,o)-yaw)); if (o.state !== 'enter' && !s.met?.includes(o) && d < 6 && off < near) { near = off; best = o; } }
                if (best) { const a = yaw+clamp(wrap(toward(s,best)-yaw),-5*dt,5*dt); s.dx = Math.sin(a); s.dz = Math.cos(a); }
            }
            pull(this,s,s.mine ? dt : slowDt); if (s.dead) continue;
            const step = s.speed*(s.mine ? dt : slowDt);
            let move = Math.min(step,s.left), wall = cast(s,s.dx,s.dz,move,this.boxes,Math.min(s.r,.1));
            if (wall) move = wall.t;
            // The closest body along this step.
            const meet = (o,r) => { const x = o.x-s.x, z = o.z-s.z, ahead = clamp(x*s.dx+z*s.dz,0,move); return Math.hypot(x-s.dx*ahead,z-s.dz*ahead) < r+s.r ? ahead : Infinity; };
            let hit = null, at = Infinity;
            const test = (o,r,what) => { const a = meet(o,r); if (a < at) { at = a; hit = [what,o]; } };
            if (s.mine) {
                for (const n of this.nodes) if (n.live) test(n,.45,'node');
                for (const t of this.turrets) if(t.hp>0 && t.owner.hp>0) test(t,.35,'turret');
                for (const r of this.rats) if (r.hp > 0 && r.state!=='vanish' && r.state !== 'enter' && r.height < 1 && !s.met?.includes(r)) test(r,r===this.boss?(r.kind==='champion'?.65:.5):RAT_R,'rat');
                if (this.tank && this.tank.part < 3) test(this.tank,TANK_R*.9,'tank');
                if (s.kind !== 'can') for (const c of this.shots) if (c.kind === 'can' && !c.mine && !c.dead) test(c,.2,'can');
            } else if (this.safe <= 0 && this.phase === 'fight') test(cat,CAT_R,'cat');
            const go = hit ? at : move;
            if (s.mine && this.hazard?.type === 'traps') for (const o of this.hazard.items) if (o.state === 'set' && meet(o,.2) < go) this.trip(o);
            s.x += s.dx*go; s.z += s.dz*go; s.left -= go;
            if (hit) {
                const [what,o] = hit;
                s.dead = true;
                if (what === 'cat') { this.hurt(cat,s); if (s.kind === 'can') this.blast(s,1.2,0,false); }
                else if (what === 'can') { Object.assign(o,{mine:true,speed:11,left:20}); const t = this.tank, d = gap(o,t) || 1; o.dx = (t.x-o.x)/d; o.dz = (t.z-o.z)/d; this.returned++; this.emit('returned',o); }
                else if (what === 'node') { if (s.kind === 'yarn' || s.kind === 'launcher') this.burst(s); hitNode(this,o,s.kind === 'yarn' ? Math.max(1.5,s.damage) : s.damage); }
                else if (what === 'turret') {
                    o.hp-=s.damage;
                    this.emit(o.hp<=0?'impact':'spark',o,{kind:s.kind});
                    if(s.kind==='yarn'||s.kind==='launcher') this.burst(s);
                }
                else if (what === 'tank') { if (s.kind === 'yarn' && !s.deadeye) this.burst(s); else this.hitTank(s); if (s.kind === 'can') { this.blast(s,1.2,0,false); } }
                else {
                    const through = this.strike(o,s);
                    if (!s.deadeye && (s.kind === 'yarn' || s.kind === 'launcher' && this.has('explosive'))) this.burst(s);
                    else if (through && s.pass > 0) { s.pass--; s.dead = false; (s.met ??= []).push(o); }
                }
            } else if (wall) {
                if (s.bounce > 0) { s.bounce--; if (wall.nx) s.dx *= -1; else s.dz *= -1; s.x += wall.nx*.02; s.z += wall.nz*.02; s.left = Math.min(s.left,7); this.emit('bounce',s);
                    if (s.mine && !s.fragment && this.evolved('hell')) {
                        s.dead = true;
                        fragments(this,s,Math.atan2(s.dx,s.dz),.4,2,s.damage*.65);
                    } }
                else { s.dead = true; if (s.kind === 'can') { this.blast(s,1.2,0,false); if (!s.mine && gap(s,cat) < .95) this.hurt(cat,s); } else if (s.mine) this.burst(s); else this.emit('spark',s,{kind:s.kind}); }
            } else if (s.left <= 0) { s.dead = true; if (s.kind === 'yarn' || (s.deadeye && s.kind === 'launcher')) this.burst(s); }
        }
        this.shots = this.shots.filter(s => !s.dead);
    }
    collect(cat,dt) {
        if (this.has('magnet')) for (const d of this.drops) { const l = gap(d,cat); if (l < 6 && l > .1 && (d.kind === 'heart' ? this.hearts < this.top : this.guns[1])) { const step = Math.min(l,8*dt); d.x += (cat.x-d.x)/l*step; d.z += (cat.z-d.z)/l*step; } }
        for (const d of this.drops) if (gap(d,cat) < .75 && !d.taken) {
            if (d.kind === 'heart') { if (this.hearts >= this.top) continue; d.taken = true; this.heal(d); }
            else { const g = this.guns[1]; if (!g) { d.taken = true; continue; } const {load} = WEAPONS[g.id]; if (g.load >= load[1] && !this.evolved('treasure')) continue;
                if (this.evolved('treasure')) {
                    this.freeAmmo = 4;
                    if (this.random()<.3) this.heal(cat);
                }
                d.taken = true; g.load = Math.min(load[1],g.load+Math.ceil(load[0]*(this.has('scraps') ? 1 : .5))); this.emit('ammo',d); }
        }
        this.drops = this.drops.filter(d => !d.taken);
    }
    /** One step. `cat` is moved during dodges and pounces, otherwise the caller walks it. */
    update(dt,cat,trigger = false) {
        this.last = cat; this.phaseTime += dt;
        const w = this.freeze > 0 ? 0 : this.slow > 0 ? dt*.35 : dt;
        this.slow -= dt;
        if (['fight','clear','open'].includes(this.phase)) this.elapsed += dt;
        this.safe -= dt; this.dodgeCool -= dt; this.cool -= dt; this.rush -= dt; this.winded -= dt;
        if ((this.rest -= dt) <= 0) this.stamina = Math.min(this.breath,this.stamina+REGEN*(this.has('zoomies') ? 1.4 : 1)*dt);
        // Wet floor: the paws keep going where they were going.
        if (dt > 0 && this.prior && !this.act && Math.hypot(cat.x-this.prior.x,cat.z-this.prior.z) < 1) {
            const vx = (cat.x-this.prior.x)/dt, vz = (cat.z-this.prior.z)/dt, wet = this.phase === 'fight' && this.inPuddle(cat), k = wet ? 1-Math.exp(-1.7*dt) : 1;
            this.slide.x += (vx*(wet ? 1.35 : 1)-this.slide.x)*k; this.slide.z += (vz*(wet ? 1.35 : 1)-this.slide.z)*k;
            if (wet) { cat.x = this.prior.x+this.slide.x*dt; cat.z = this.prior.z+this.slide.z*dt; }
        }
        if (this.reload > 0 && (this.reload -= dt) <= 0) { this.reload = 0; const {gun} = this, take = Math.min(this.mag-gun.mag,gun.load); gun.deadeye = !gun.mag && this.evolved('deadeye'); gun.mag += take; gun.load -= take; this.emit('ready'); }
        const {act} = this;
        if (act) {
            const before = act.t/act.len; act.t += dt; const u = Math.min(1,act.t/act.len);
            if (act.type === 'dodge') {
                cat.x += act.dx*act.dist*(u-before); cat.z += act.dz*act.dist*(u-before);
                if (this.has('cannonball')) for (const r of this.standing) if (gap(r,cat) < .8 && !act.met.has(r) && r.state !== 'enter') { act.met.add(r); this.damage(r,2,act.dx*4,act.dz*4); this.emit('bump',r); }
            }
            else { const k = act.prey === this.tank ? 1 : .8; cat.x = act.from.x+(act.prey.x-act.from.x)*u*k; cat.z = act.from.z+(act.prey.z-act.from.z)*u*k; }
            if (u >= 1) { this.act = null; if (act.type === 'pounce') this.shake(act.prey,cat); }
        }
        this.settle(cat);
        if (act?.trail) act.trail.length = Math.min(act.dist,gap(cat,act.trail));
        if (['fight','clear','open'].includes(this.phase)) tickEffects(this,cat,dt);
        if (trigger && this.phase !== 'lost' && this.phase !== 'won') this.fire(cat);
        if (this.phase !== 'lost' && this.phase !== 'won') {
            if(w) gadgets(this,w,cat);
            this.meleeDelay-=w;
            const bossDt=Math.max(w,dt*.45);
            for (const rat of this.rats) {
                if (rat===this.boss) {
                    if (rat.hp>0) this.think(rat,bossDt,this.ghost?this.decoy:cat);
                } else if (w) this.think(rat,w,cat);
            }
            if (this.shock) {
                this.shock.radius+=bossDt*this.shock.speed;
                if (Math.abs(gap(this.shock,cat)-this.shock.radius)<.32) this.hurt(cat,this.shock);
                if (this.shock.radius>11) this.shock=null;
            }
        }
        // The tank resists time stops and aims at the last visible position.
        if (this.tank && this.phase === 'fight') this.drive(Math.max(w,dt*.45),this.ghost ? this.decoy : cat);
        this.endanger(w,cat);
        this.fly(dt,w,cat);
        this.prior = {x:cat.x,z:cat.z};
        this.rats = this.rats.filter(r => !r.gone);
        this.collect(cat,dt);
        if (this.phase === 'fight' && this.stage !== BOSS && !this.hatch.length && this.left.length <= (this.waves.length ? 1 : 0)) {
            if (this.waves.length) { if ((this.next -= dt) <= 0 && this.rats.length+this.waves[0].length <= MAX_RATS) { this.next = .6; this.muster(); } }
            else {
                this.trails = []; this.wells = [];
                // Remaining fuses can finish visually. hurt() ignores damage outside combat.
                this.turrets=[];
                this.phase = 'clear'; this.phaseTime = 0; this.due = this.inElite ? 3 : 2; if (this.inElite) {
                    this.elite = true;
                    this.elitePerkDue = UPGRADES.some(id => highTier(PERK_RARITY[id]) && !this.has(id));
                }
                this.shots = this.shots.filter(s => s.mine);
                this.drops.push({kind:'ammo',x:-1.2,z:-HZ+2.6},{kind:'heart',x:1.2,z:-HZ+2.6}); this.emit('cleared');
            }
        }
    }
    /** The cat lands on a dizzy rat and shakes its pockets out. */
    shake(prey,cat) {
        if (prey===this.boss && prey.hp<=0) {
            this.phase='won';this.phaseTime=0;this.shots=[];this.wells=[];this.trails=[];
            this.emit('won',prey);return;
        }
        if (prey === this.tank) { prey.part = 3; this.wells = []; this.trails = []; this.phase = 'won'; this.phaseTime = 0; this.shots = []; this.emit('won',prey); return; }
        if (!this.rats.includes(prey) || prey.gone) return;
        if (prey.hp > 0) { prey.hp = 0; const first = !prey.naps && !prey.extra; if (first) this.downed++; if (first && this.has('breakfast') && ++this.streak%5 === 0) this.heal(prey); }
        defeat(this,prey);split(this,prey);
        prey.state = 'flag'; prey.t = 1.1; if (!prey.extra) this.shaken++;
        if (this.evolved('phantom')) {
            this.ghost = 2; this.safe = Math.max(this.safe,2);
            this.decoy = {x:cat.x,z:cat.z};
            for (const rat of this.standing) if (['aim','aimOpen'].includes(rat.state)) this.relax(rat);
        }
        if (this.evolved('thunder')) chain(this,prey,4,2);
        if (this.has('breather')) this.stamina = this.breath;
        if (this.has('gust')) {
            this.shots = this.shots.filter(s => s.mine || gap(s,cat) > 4);
            this.emit('blast',cat,{radius:4});
        }
        this.emit('shake',prey,{rat:prey});
        if (this.has('slam')) { this.emit('blast',prey,{radius:2.2}); for (const r of this.standing) if (gap(r,prey) < 2.2) this.damage(r,2.5,(r.x-prey.x)*3,(r.z-prey.z)*3); }
        // Whoever was called in during the fight has empty pockets.
        if (prey.extra) return;
        const a = toward(cat,prey), put = (kind,off) => { const p = {kind,x:clamp(prey.x+Math.sin(a+off)*.8,-HX+.5,HX-.5),z:clamp(prey.z+Math.cos(a+off)*.8,-HZ+.5,HZ-.5)}; pushOut(p,this.boxes,.3); this.drops.push(p); };
        if (this.guns[1]) put('ammo',.6);
        if (this.hearts < this.top && (this.shaken%3 === 0 || this.hearts === 1)) put('heart',-.6);
    }
}
