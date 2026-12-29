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
export const CAPTAIN = {hp:104,speed:2.1,size:.5,idle:[.7,1.25],moves:['combo','lunge','charge'],jabs:[0,1],windup:.62,shake:.4,pace:8.4,open:1.75,
    fury:true,touch:.72,room:.85,near:2.5,radial:{spin:{reach:2.15,pace:7},slam:{reach:4.2,pace:5.4}}};
/** He learns nothing new when he is hurt. He only stops holding back. */
export const STAGES = [
    {moves:['combo','lunge','charge'],jabs:[0,1]},
    {moves:['combo','charge','spin','feint','lunge'],jabs:[1,2]},
    {moves:['combo','feint','slam','spin','charge','lunge'],jabs:[1,3]}
];
const WIDE = .55;
/** While they fight, grates stand between the columns. Nobody hides in the aisles or behind the throne. */
export const GRATES = {x:5.1,back:-9.15,front:10.4};
/** A short one on each side, from the fire bowl to the wall. */
const POCKETS = [-1,1].map(s => ({x:s*4.85,z:-10.5,w:5,d:5.1}));
export class RoyalDuel extends Fight {
    /** `cat` is the position of the cat. It is moved by every dodge and every blow. */
    constructor(cat,random = Math.random) {
        super(random); this.cat = cat; this.stage = 0; this.phase = 'enter'; this.round = 0;
        const foe = this.captain = this.addFoe('captain',Math.PI,0,CAPTAIN);
        // He has been standing there all the time.
        Object.assign(foe,{x:0,z:-4.4,yaw:0,t:.7,wait:1});
    }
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
        const foe = this.captain; if (foe.move !== 'charge' || !['shake','strike'].includes(foe.state)) return false;
        return this.wallAhead(foe).d <= (foe.state === 'strike' ? foe.travel : foe.reach)+.05;
    }
    movesFor() { return STAGES[this.stage].moves; }
    begin(foe) {
        foe.def = {...CAPTAIN,jabs:STAGES[this.stage].jabs};
        super.begin(foe);
    }
    /** Between two stages he shakes off what he was hit with and answers with his spear. */
    strike(foe,damage,from) {
        super.strike(foe,damage,from);
        const stage = Math.min(STAGES.length-1,Math.floor((1-foe.hp/CAPTAIN.hp)*STAGES.length+1e-9));
        if (foe.hp <= 0 || stage <= this.stage) return;
        this.stage = stage; foe.state = 'stalk'; foe.wait = 1.5; foe.guard = 1.5; foe.combo = 0; foe.bluff = false; foe.pushX *= 1.6; foe.pushZ *= 1.6;
        this.counter = 0; this.emit('stage',foe,{n:stage});
    }
    clearRound(pos) { this.phase = 'cleared'; this.phaseTime = 0; this.slow = 1.1; this.emit('cleared',pos); }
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
/** Whether the guard has ever been beaten. The King remembers it. */
export function palaceRecord(storage) {
    let won = false;
    try { won = storage?.getItem(palaceKey) === 'won'; } catch { /* Private browsing. */ }
    return {get won() { return won; },win() { won = true; try { storage?.setItem(palaceKey,'won'); } catch { /* Keep session progress. */ } }};
}
