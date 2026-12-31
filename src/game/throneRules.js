import {Fight} from './fightRules.js';
import {repel} from './kingdomRules.js';

// The throne room without a scene: the plan of the hall, what the King holds against the cat, and the fight with the Captain
// of his guard. The fight follows the rules of the Fight Club: hearts, stamina, late dodges and counters. The hall adds its own
// walls, and a charge that ends in one of them leaves the Captain open for longer than any other attack.

/** Inner size of the hall. The doors are at +z and the throne at -z. */
export const HALL = {x:7.7,front:12.6,back:-12.2};
export const THRONE = {x:0,z:-10.7,w:3.5,d:2.6};
export const COLUMNS = [-1,1].flatMap(s => [8.25,3.75,-.75,-5.25].map(z => ({x:s*5.1,z,w:1.1,d:1.1})));
/** Velvet ropes. The court stands behind them. */
const ROPES = [-1,1].map(s => ({x:s*5.1,z:-8.8,w:.24,d:6.2}));
const PLINTHS = [-1,1].flatMap(s => [10.5,6,1.5,-3].map(z => ({x:s*7.05,z,w:1.3,d:1.3})));
const BOWLS = [-1,1].map(s => ({x:s*3.05,z:-8.7,w:.7,d:.7}));
export const WALLS = [THRONE,...COLUMNS,...ROPES,...PLINTHS,...BOWLS];
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));

/** Two low steps lead up to the throne. */
export function palaceFloor(p) {
    return Math.abs(p.x) > 3.7 ? 0 : .16*clamp((-7.35-p.z)/.16,0,1)+.16*clamp((-7.85-p.z)/.16,0,1);
}
/** Pushes somebody out of the walls. `pad` is how wide they are. True if a wall was in the way. */
export function keepInHall(p,pad = .3) {
    const {x,z} = p, slim = pad-.3;
    for (const box of WALLS) repel(p,box,pad);
    p.x = clamp(p.x,-HALL.x+slim,HALL.x-slim); p.z = clamp(p.z,HALL.back+slim,HALL.front-slim);
    return Math.abs(p.x-x)+Math.abs(p.z-z) > 1e-6;
}
/** What somebody hits who runs straight ahead, and after how many metres. */
export function strikes(from,yaw) {
    const x = Math.sin(yaw), z = Math.cos(yaw), hit = (b,px,pz) => Math.abs(px-b.x) < b.w/2+.35 && Math.abs(pz-b.z) < b.d/2+.35;
    for (let d = 0; d < 40; d += .05) {
        const px = from.x+x*d, pz = from.z+z*d;
        if (hit(THRONE,px,pz)) return {what:'throne',d};
        if (COLUMNS.some(b => hit(b,px,pz))) return {what:'column',d};
        if (Math.abs(px) > HALL.x-.5 || pz > HALL.front-.4 || pz < HALL.back+.3 || [...ROPES,...BOWLS].some(b => hit(b,px,pz))) return {what:'wall',d};
    }
    return {what:'wall',d:40};
}

/** The Captain fights with a spear: longer thrusts, a wider sweep, and a charge right through the hall. */
export const CAPTAIN = {hp:88,speed:2.1,size:.5,idle:[.7,1.25],moves:['combo','lunge','charge'],jabs:[0,1],windup:.62,shake:.4,pace:8.4,open:1.75,
    fury:true,touch:.72,room:.85,near:2.5,radial:{spin:{reach:2.15,pace:7},slam:{reach:4.2,pace:5.4}}};
/** He holds back at first. From the second stage on he also calls his squires. */
export const STAGES = [
    {moves:['combo','lunge','charge'],jabs:[0,1]},
    {moves:['combo','charge','spin','feint','lunge','call'],jabs:[1,2],squires:3},
    {moves:['combo','feint','slam','spin','charge','lunge','call'],jabs:[1,3],squires:5}
];
/** Reginald is smaller, quicker and more patient. He fights with the blade out of his cane. */
export const KING = {hp:92,speed:2.7,size:.42,idle:[.45,.9],moves:['dash'],jabs:[2,2],windup:.44,shake:.34,pace:10.5,open:1.5,
    fury:true,touch:.62,room:.65,near:2.4,radial:{slam:{reach:4.6,pace:6}}};
/**
 * dash: a straight thrust through the hall. combo: three slashes with changing pauses. lure: he stumbles back and is not open at all.
 * crown: thrown out and back again. stance: whoever strikes first is struck. slam: a leap with the blade down.
 */
export const KING_STAGES = [
    {moves:['dash','combo','lure'],jabs:[2,2]},
    {moves:['dash','combo','crown','stance','lure','call'],jabs:[2,2],squires:4},
    {moves:['combo','slam','crown','stance','dash','lure','call'],jabs:[2,3],squires:6}
];
/** A small knight. He appears, takes aim, runs once and is gone. One kick is enough for him. */
export const SQUIRE = {hp:1,speed:0,size:.2,idle:[1,1],moves:['dash'],jabs:[0,0],windup:.4,shake:.5,pace:9.5,open:0,touch:.46,room:.35};
const FIGHTERS = {captain:{def:CAPTAIN,stages:STAGES,at:-4.4},king:{def:KING,stages:KING_STAGES,at:-5.4}};
/** Time between two squires that arrive, by stage. */
const BEAT = [[.95,1.2],[.85,1.15],[.66,1]], CROWN_PACE = 8.5, CROWN_TOUCH = .5;
const far = (a,b) => Math.hypot(a.x-b.x,a.z-b.z), toward = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
const WIDE = .55;
/** While they fight, grates stand between the columns. Nobody hides in the aisles or behind the throne. */
export const GRATES = {x:5.1,back:-9.15,front:10.4};
/** A short one on each side, from the fire bowl to the wall. */
const POCKETS = [-1,1].map(s => ({x:s*4.85,z:-10.5,w:5,d:5.1}));
export class RoyalDuel extends Fight {
    /** `cat` is the position of the cat. It is moved by every dodge and every blow. `who` is 'captain' or 'king', and the machine brings its own `plan`. */
    constructor(cat,random = Math.random,who = 'captain',plan = FIGHTERS[who]) {
        super(random); Object.assign(this,{cat,who,behind:null,narrow:false,stage:0,phase:'enter',round:0,queue:[],next:null,greed:0,called:0}); this.plan = plan;
        const foe = this.main = this.addFoe(who,Math.PI,0,this.plan.def);
        // He has been standing there all the time.
        Object.assign(foe,{x:0,z:this.plan.at,yaw:0,t:.7,wait:1});
    }
    /** The squires come and go. The fight is about the one who called them. */
    get rivals() { return [this.main]; }
    get squires() { return this.foes.filter(f => f.kind === 'squire'); }
    nearest(pos,range,test = () => true) { return super.nearest(pos,range,f => f.state !== 'spawn' && f.state !== 'gone' && test(f)); }
    contain(p) {
        const pad = p.def ? WIDE : .3, side = GRATES.x-.1-pad, {x,z} = p;
        for (const box of POCKETS) repel(p,box,pad);
        p.x = clamp(p.x,-side,side); p.z = clamp(p.z,GRATES.back+pad-.3,GRATES.front-pad+.3);
        return keepInHall(p,pad) || Math.abs(p.x-x)+Math.abs(p.z-z) > 1e-6;
    }
    atEdge(foe) { return this.contain({x:foe.x,z:foe.z,def:foe.def}); }
    emit(type,at,extra) {
        // Which wall it was makes a difference to the King.
        super.emit(type,at,type === 'crash' ? {...extra,what:this.wallAhead(at).what} : extra);
    }
    get over() { return this.phase === 'lost' || this.phase === 'cleared'; }
    /** What a straight run ends at: the throne, a column, or a grate. */
    wallAhead(foe) {
        const hit = strikes(foe,foe.yaw), side = Math.sin(foe.yaw), to = Math.abs(side) < 1e-6 ? Infinity : (Math.sign(side)*(GRATES.x-.1-WIDE)-foe.x)/side;
        // The two guards at the doors cross their spears.
        const ahead = Math.cos(foe.yaw), out = ahead > 1e-6 ? (GRATES.front-WIDE+.3-foe.z)/ahead : Infinity, near = Math.min(to,out);
        return near < hit.d ? {what:to < out ? 'grate' : 'doors',d:Math.max(0,near)} : hit;
    }
    /** True while his charge would end in something that does not give way. */
    get baited() {
        const foe = this.main; if (foe.move !== 'charge' || !['shake','strike'].includes(foe.state)) return false;
        return this.wallAhead(foe).d <= (foe.state === 'strike' ? foe.travel : foe.reach)+.05;
    }
    movesFor() { return this.plan.stages[this.stage].moves; }
    pick(foe) {
        if (this.next) { const move = this.next; this.next = null; return move; }
        const move = super.pick(foe), can = this.movesFor(foe);
        if (this.who !== 'king') return move;
        // He watches: a cat that strikes at everything meets the raised blade, one that keeps away meets the crown.
        if (this.greed >= 2 && can.includes('stance')) { this.greed = 0; return 'stance'; }
        return far(foe,this.cat) > 3.7 && ['combo','stance','lure'].includes(move) ? can.includes('crown') ? 'crown' : 'dash' : move;
    }
    begin(foe) {
        foe.def = {...this.plan.def,jabs:this.plan.stages[this.stage].jabs};
        const move = this.pick(foe); foe.slipped = foe.bluff = false; foe.combo = 0;
        if (move === 'call') this.call(foe);
        else if (move === 'lure' || move === 'stance') { Object.assign(foe,{move,state:move,t:move === 'lure' ? 1.05 : 1.6,guard:9}); this.emit(move,foe,{foe}); }
        else { this.next = move; super.begin(foe); }
    }
    /** Small knights, one after the other, from all sides. Whoever lets none of them touch the cat has the caller to himself for a moment. */
    call(foe) {
        const {squires} = this.plan.stages[this.stage], beat = BEAT[this.stage]; let at = .75; this.queue = [];
        for (let i = 0; i < squires; i++) { this.queue.push(at); at += this.range(beat); }
        Object.assign(foe,{move:'call',state:'call',t:at+.75,guard:at+.75}); this.called = this.hits; this.callTime = 0; this.emit('call',foe,{foe,n:squires});
    }
    /** `behind` is the side the camera looks from. Nobody should run out of a corner the player cannot see, and a `narrow` screen shows only what is ahead. */
    spawn(pos,i) {
        const front = this.narrow && this.behind !== null, start = front ? this.behind+Math.PI+(this.random()-.5)*.7 : this.random()*Math.PI*2; let best = null, room = 0;
        for (let k = 0; k < 9; k++) { const a = start+k*(front ? .15 : 2.4), p = {x:pos.x+Math.sin(a)*3.5,z:pos.z+Math.cos(a)*3.5,def:SQUIRE}; this.contain(p); const unseen = this.behind !== null && Math.cos(a-this.behind) > .55, d = far(p,pos)*(unseen ? .3 : 1); if (d > room+.25) { room = d; best = p; } if (d > 3.1) break; }
        const foe = this.addFoe('squire',0,i,SQUIRE); Object.assign(foe,{x:best.x,z:best.z,yaw:toward(best,pos),state:'spawn',t:.32,move:'dash',height:1}); this.emit('squire',foe);
    }
    /** Who strikes at a raised blade is answered at once. */
    riposte(foe,pos) { foe.move = 'dash'; foe.guard = 0; foe.slipped = false; foe.state = 'shake'; foe.t = foe.span = .24; this.track(foe,pos); this.greed = 0; this.emit('riposte',foe,{foe}); }
    swipe(pos) {
        const foe = this.main, before = this.events.length, done = super.swipe(pos);
        if (this.events.slice(before).some(e => e.type === 'block')) { this.greed++; if (foe.state === 'lure' || foe.state === 'stance') this.riposte(foe,pos); }
        return done;
    }
    updateFoe(foe,dt,pos) {
        if (foe.kind === 'squire') { this.updateSquire(foe,dt,pos); return; }
        if (foe.state === 'call') {
            this.callTime += dt; foe.yaw = toward(foe,pos);
            while (this.queue.length && this.queue[0] <= this.callTime) { this.queue.shift(); this.spawn(pos,this.squires.length); }
            if (foe.t-dt <= 0 && this.hits === this.called) { foe.guard = 0; this.recover(foe,foe.def.open+.35); this.emit('clean',foe); return; }
        } else if (foe.state === 'lure') {
            foe.yaw = toward(foe,pos); foe.x -= Math.sin(foe.yaw)*1.7*dt; foe.z -= Math.cos(foe.yaw)*1.7*dt;
            if (foe.t-dt <= 0) { foe.move = 'dash'; foe.guard = 0; this.aim(foe,pos,[.7,1.15]); this.emit('shake',foe); return; }
        } else if (foe.state === 'stance') { foe.yaw = toward(foe,pos); if (foe.t-dt <= 0) { foe.guard = 0; this.recover(foe,foe.def.open+.3); return; } }
        super.updateFoe(foe,dt,pos);
    }
    updateSquire(foe,dt,pos) {
        if (foe.state === 'gone' || foe.state === 'ko') { foe.t += dt; foe.height = 0; if (foe.state === 'ko') { foe.x += foe.pushX*dt; foe.z += foe.pushZ*dt; foe.pushX *= Math.exp(-5*dt); foe.pushZ *= Math.exp(-5*dt); this.contain(foe); } return; }
        if (foe.state !== 'spawn') { super.updateFoe(foe,dt,pos); return; }
        foe.t -= dt; foe.height = Math.max(0,foe.t/.32)**2; foe.yaw = toward(foe,pos);
        if (foe.t <= 0) { foe.height = 0; this.aim(foe,pos,[1.05,1.35]); }
    }
    recover(foe,time,wall) { if (foe.kind === 'squire') { foe.state = 'gone'; foe.t = 0; foe.height = 0; this.emit('smoke',foe); } else super.recover(foe,time,wall); }
    lunge(foe,dt,pos) { if (foe.move === 'crown') this.toss(foe,dt,pos); else super.lunge(foe,dt,pos); }
    /** Where the thrown crown is. */
    crownAt(foe) { const s = foe.gone <= foe.reach ? foe.gone : 2*foe.reach-foe.gone; return {x:foe.x+Math.sin(foe.yaw)*s,z:foe.z+Math.cos(foe.yaw)*s}; }
    toss(foe,dt,pos) {
        if (foe.travel === foe.reach) { foe.gone = 0; foe.back = false; }
        foe.gone += CROWN_PACE*dt; foe.travel = Math.max(.01,foe.reach-foe.gone*.5);
        // It counts once on the way out and once on the way back.
        if (!foe.back && foe.gone > foe.reach) { foe.back = true; foe.landed = foe.slipped = false; }
        if (!foe.landed && !foe.slipped && far(this.crownAt(foe),pos) < CROWN_TOUCH && this.hurt(pos,this.crownAt(foe))) foe.landed = true;
        if (foe.gone >= 2*foe.reach) this.recover(foe,foe.def.open);
    }
    impact(foe,pos) {
        if (foe.move !== 'crown' || foe.state !== 'shake' && foe.state !== 'strike') return super.impact(foe,pos);
        const dx = pos.x-foe.x, dz = pos.z-foe.z, ahead = dx*Math.sin(foe.yaw)+dz*Math.cos(foe.yaw), aside = Math.abs(dx*Math.cos(foe.yaw)-dz*Math.sin(foe.yaw));
        if (aside > CROWN_TOUCH+.2 || ahead < -.2 || ahead > foe.reach+CROWN_TOUCH) return Infinity;
        const gone = foe.state === 'strike' ? foe.gone ?? 0 : 0, out = ahead-CROWN_TOUCH, back = 2*foe.reach-ahead-CROWN_TOUCH;
        if (gone < ahead+CROWN_TOUCH && !(foe.slipped && !foe.back)) return (foe.state === 'shake' ? foe.t : 0)+Math.max(0,out-gone)/CROWN_PACE;
        return gone < back+2*CROWN_TOUCH && !(foe.slipped && foe.back) ? Math.max(0,back-gone)/CROWN_PACE : Infinity;
    }
    /** Between two stages he shakes off what he was hit with, and shows something new. */
    strike(foe,damage,from) {
        super.strike(foe,damage,from); if (foe.kind === 'squire') return;
        const {def,stages} = this.plan, stage = Math.min(stages.length-1,Math.floor((1-foe.hp/def.hp)*stages.length+1e-9));
        if (foe.hp <= 0 || stage <= this.stage) return;
        this.stage = stage; foe.state = 'stalk'; foe.wait = 1.5; foe.guard = 1.5; foe.combo = 0; foe.bluff = false; foe.pushX *= 1.6; foe.pushZ *= 1.6;
        this.next = 'call'; this.counter = 0; this.emit('stage',foe,{n:stage});
    }
    update(dt,pos) {
        super.update(dt,pos);
        // Whoever was pushed aside by the cat does not end up in a column.
        if (this.main.state !== 'strike') this.contain(this.main);
        if (this.foes.length > 1) this.foes = this.foes.filter(f => f.kind !== 'squire' || !(f.state === 'gone' && f.t > .3 || f.state === 'ko' && f.t > .9));
    }
    clearRound(pos) { this.foes = [this.main]; this.queue = []; this.phase = 'cleared'; this.phaseTime = 0; this.slow = 1.1; this.emit('cleared',pos); }
}

// --- the audience ---------------------------------------------------------------------------------------------------------
/**
 * What the King reads out, three lines at most, and how the cat answers the last one. Only things that were really saved get a number.
 */
export function charges({catches = 0,chips = 0,hat = null,cups = 0,raceWins = 0,jackpot = false,deeds = []} = {}) {
    const list = [catches > 0 ? {id:'catches',n:catches} : {id:'subjects'}], more = [], did = id => deeds.includes(id);
    if (did('fries-included')) more.push({id:'champion'});
    if (did('cheese-runner')) more.push({id:'heist'});
    if (jackpot) more.push({id:'jackpot'}); else if (chips > 1000) more.push({id:'chips',n:chips});
    if (cups > 0) more.push({id:'cup'}); else if (raceWins > 0) more.push({id:'race'});
    if (hat === 'helmet') more.push({id:'helmet'});
    // The best one comes last. Whoever has done nothing yet is accused of everything in general.
    list.push(...(more.length < 2 ? [{id:'supplies'},...(more.length ? more : [{id:'pride'}])] : more.slice(-2)));
    return {list,answer:{helmet:'gift',cup:'fair'}[list.at(-1).id] ?? 'rather'};
}

export const palaceKey = 'catrat-palace-v1';
/** How far the cat has come in this hall: nothing yet, the Captain, the King, or what the King had built. It is never forgotten. */
export function palaceRecord(storage) {
    // An older save only knew that the guard had been beaten.
    let best = 0; const names = ['','won','king','knight'];
    try { best = Math.max(0,names.indexOf(storage?.getItem(palaceKey) ?? '')); } catch { /* Private browsing. */ }
    const reach = n => { if (n <= best) return; best = n; try { storage?.setItem(palaceKey,names[n]); } catch { /* Keep session progress. */ } };
    return {get captain() { return best >= 1; },get king() { return best >= 2; },get knight() { return best >= 3; },beat(who) { reach({king:2,knight:3}[who] ?? 1); }};
}
