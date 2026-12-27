// The Underground Grand Prix without a scene: the driving, the laps and the records. Tracks are in racingTracks.js, rivals and items in racingGrandPrix.js.
import {CIRCUIT_IDS,SEWER,buildTrack,clamp,lerp,project,wrapAngle} from './racingTracks.js';
export {CIRCUITS,CIRCUIT_IDS,SEWER,buildTrack,wrapAngle} from './racingTracks.js';

export const LAPS = 3, GATES = 8, COUNTDOWN = 3, MAX_CANS = 3, WATER = -1.05;
/** Driving. Speeds are metres per second, turns are radians per second. */
export const KART = {top:11,boost:15.5,reverse:3.6,accel:9.5,brake:19,coast:3.2,radius:.46,gravity:14};
/** Seconds of drifting for the first and the second can. */
export const DRIFT_TIERS = [.7,1.55];
export const BOOST_SECONDS = 1.25;
export const TICK = 1/120;
const SPLASH_SECONDS = 1.3, RECOVER_SECONDS = .8;

/** How each vehicle differs from the Sardine Express. `slide` turns a drift, `charge` fills cans and `weight` wins a shove. */
export const VEHICLES = {
    sardine:{top:1,accel:1,turn:1,slide:1,charge:1,weight:1},
    cart:{top:1.055,accel:.88,turn:.86,slide:.94,charge:1,weight:1.15},
    cruiser:{top:.98,accel:1.4,turn:1.04,slide:1,charge:1,weight:.75},
    skateboard:{top:.985,accel:1.05,turn:1,slide:1.12,charge:1.4,weight:.65},
    roomba:{top:1.005,accel:.92,turn:.96,slide:.95,charge:.95,weight:2.2},
    cheese:{top:1.03,accel:1.2,turn:1.05,slide:1.08,charge:1.2,weight:1.2}
};

/** One kart. Alone it is a time trial, six of them make a Grand Prix. `slot` is its place on the grid and `course` tells which roads are open. */
export class Racer {
    constructor(track = buildTrack(SEWER),{vehicle = 'sardine',slot = null,course = {fork:'main'}} = {}) { this.track = track; this.slot = slot; this.course = course; this.use(vehicle); this.reset(); }
    use(vehicle) { this.vehicle = VEHICLES[vehicle] ? vehicle : 'sardine'; this.stats = VEHICLES[this.vehicle]; }
    reset() {
        const {slot} = this, s = -3.2-(slot === null ? 0 : Math.floor(slot/2)*2.5+(slot%2)*1.1), side = slot === null ? 0 : slot%2 ? 1.25 : -1.25, p = this.track.point(s);
        // `safe` protects after a hit. `spin`, `slow`, `grease` and `lifted` run down by themselves.
        Object.assign(this,{pace:1,route:false,cruise:3,item:null,shield:0,safe:0,spin:0,slow:0,grease:0,lifted:0,draft:0,place:1});
        Object.assign(this,{phase:'grid',wait:COUNTDOWN,time:0,lapStart:0,laps:[],next:1,total:s,cans:1,boost:0,charge:0,drift:0,held:0,wrong:0,stuck:0,bump:0,events:[],rest:0,falls:0,hits:0});
        this.path = this.track; this.kart = {x:p.x-p.tz*side,z:p.z+p.tx*side,y:this.track.ground(s),vy:0,yaw:p.yaw,way:p.yaw,speed:0,air:false,steer:0};
        this.at = Math.round(this.track.mod(s)/this.track.step)%this.track.count; this.s = this.before = this.d = this.track.mod(s); this.side = side; this.road = p;
    }
    get lap() { return Math.min(LAPS,this.laps.length+1); }
    get lapTime() { return this.time-this.lapStart; }
    get tier() { return DRIFT_TIERS.filter(t => this.charge >= t).length; }
    get free() { return this.phase === 'race' && this.held <= 0 && this.lifted <= 0; }
    /** The road `ahead` metres further on, along the way this kart is going to take. */
    look(ahead) {
        const {track,path,d} = this, {fork} = track;
        if (path === track && fork && (this.course.fork === 'branch' || this.route && this.course.fork === 'both') && d <= fork.a && d+ahead > fork.a) return fork.point(d+ahead-fork.a);
        return path.point(d+ahead);
    }
    get isWrong() { return this.wrong > .7; }
    get isStuck() { return this.stuck > 2; }
    emit(type,data) { this.events.push({type,...data}); }
    drain() { return this.events.splice(0); }

    /** Opens one can of fish oil. */
    useCan() {
        if (!this.free || this.spin > 0 || !this.cans || this.boost > BOOST_SECONDS*.6) return false;
        this.cans--; this.boost = BOOST_SECONDS; this.emit('boost');
        return true;
    }
    /** Back to the middle of the road, for a moment's wait. Never a step forward. */
    recover() {
        if (this.phase !== 'race' || this.held > 0) return false;
        const {lip,far} = this.track.ramp;
        if (this.path === this.track && this.s > lip-1 && this.s < far) this.put(this.total-(this.s-lip)-9,RECOVER_SECONDS);
        else this.put(this.total,RECOVER_SECONDS,this.path,this.d); this.emit('recover');
        return true;
    }
    /** Sets the kart down in the middle of a road, standing still. */
    put(total,seconds,path = this.track,d = this.track.mod(total)) {
        const p = path.point(d);
        Object.assign(this.kart,{x:p.x,z:p.z,y:path.ground(d),vy:0,yaw:p.yaw,way:p.yaw,speed:0,air:false});
        this.total = total; this.path = path; this.d = d; this.s = this.before = path.toS(d); this.at = Math.round(d/path.step)%path.count; this.side = 0; this.road = p;
        this.held = seconds; this.boost = this.charge = this.drift = this.stuck = this.wrong = this.spin = this.lifted = this.slow = this.grease = 0;
    }
    /** `input`: throttle and steer from -1 to 1, steer to the right is positive, and drift while the button is held. */
    update(dt,input) {
        this.rest += Math.min(dt,.1);
        while (this.rest >= TICK) { this.rest -= TICK; this.tick(input); }
    }
    tick({throttle = 0,steer = 0,drift = false}) {
        const {kart} = this;
        if (this.phase === 'grid') {
            const before = Math.ceil(this.wait); this.wait -= TICK;
            if (this.wait <= 0) { this.phase = 'race'; this.emit('go'); }
            else if (Math.ceil(this.wait) < before || this.wait+TICK === COUNTDOWN) this.emit('count',{n:Math.ceil(this.wait)});
            return;
        }
        // After the flag the kart rolls out by itself.
        if (this.phase === 'done') { throttle = kart.speed > this.cruise ? 0 : .6; steer = clamp(-wrapAngle(this.look(4).yaw-kart.yaw)*2-this.side*.25,-1,1); drift = false; }
        else this.time += TICK;
        this.bump = Math.max(0,this.bump-TICK);
        for (const key of ['safe','shield','spin','slow','grease']) if (this[key] > 0) this[key] = Math.max(0,this[key]-TICK);
        if (this.held > 0) { this.held -= TICK; return; }
        if (this.lifted > 0) { this.lifted = Math.max(0,this.lifted-TICK); kart.speed *= .985; return; }
        if (this.spin > 0) { throttle = steer = 0; drift = false; }
        this.drive(clamp(throttle,-1,1),clamp(steer,-1,1),drift);
        const was = this.d, road = this.path; this.locate(); this.walls(); this.fly(road === this.path ? was : this.d);
        if (this.held > 0) return;
        this.watch(throttle);
        if (this.phase === 'race') this.gates();
    }
    drive(throttle,steer,drift) {
        const {kart,stats} = this, fast = Math.abs(kart.speed)/KART.top;
        kart.steer += (steer-kart.steer)*Math.min(1,TICK*14);
        if (this.drift && (!drift || kart.speed < 4.5)) this.release(!drift);
        if (!this.drift && drift && !kart.air && kart.speed > 5 && Math.abs(steer) > .25) { this.drift = Math.sign(steer); this.charge = 0; this.emit('drift'); }
        const into = kart.steer*this.drift;
        let turn = this.drift ? this.drift*(1.6+1.2*into)*stats.slide : kart.steer*stats.turn*lerp(2.7,1.75,Math.min(1,fast))*Math.min(1,Math.abs(kart.speed)/3)*Math.sign(kart.speed || 1);
        if (kart.air) turn *= .35;
        kart.yaw = wrapAngle(kart.yaw-turn*TICK);
        kart.way = wrapAngle(kart.way+wrapAngle(kart.yaw-kart.way)*(1-Math.exp(-(kart.air ? .6 : this.grease > 0 ? 1.3 : this.drift ? 4.4 : 11)*TICK)));
        if (this.drift && !kart.air) { const before = this.tier; this.charge += TICK*stats.charge*(.65+.45*Math.max(0,into)); if (this.tier > before) this.emit('spark',{tier:this.tier}); }
        this.boost = Math.max(0,this.boost-TICK);
        if (kart.air) return;
        // A hard turn without a drift costs speed.
        const top = stats.top*this.pace*(this.slow > 0 ? .5 : 1)*(this.boost ? KART.boost : KART.top*(this.drift ? .95 : 1-.2*Math.abs(kart.steer))*(1+.1*this.draft));
        if (this.spin > 0) kart.speed = Math.max(0,kart.speed-9*TICK);
        else if (this.boost && kart.speed < top) kart.speed = Math.min(top,kart.speed+26*TICK);
        else if (kart.speed > top) kart.speed = Math.max(top,kart.speed-(throttle < 0 ? KART.brake : 7)*TICK);
        else if (throttle > 0) kart.speed = Math.min(top,kart.speed+(kart.speed < 0 ? KART.brake : KART.accel*stats.accel*(1+.4*this.draft)*Math.max(.08,1.08-(kart.speed/top)**2))*throttle*TICK);
        else if (throttle < 0) kart.speed = Math.max(-KART.reverse,kart.speed+(kart.speed > 0 ? KART.brake : KART.accel*.6)*throttle*TICK);
        else kart.speed -= Math.sign(kart.speed)*Math.min(Math.abs(kart.speed),KART.coast*TICK);
    }
    release(clean) {
        const won = clean ? this.tier : 0;
        this.drift = 0; this.charge = 0;
        if (won) { this.cans = Math.min(MAX_CANS,this.cans+won); this.emit('can',{n:won}); }
    }
    /** Moves the kart and finds it on its road. Only nearby road counts, so another lane can never be mistaken for progress. */
    locate() {
        const {kart} = this;
        kart.x += Math.sin(kart.way)*kart.speed*TICK; kart.z += Math.cos(kart.way)*kart.speed*TICK;
        this.before = this.s; this.find(); this.turnOff();
    }
    find() {
        const {kart,track,path} = this, {samples,count,step,closed} = path;
        let best = this.at, near = Infinity;
        for (let k=-6;k<=6;k++) {
            const i = closed ? (this.at+k+count)%count : this.at+k;
            if (i < 0 || i >= count) continue;
            const p = samples[i], d = (kart.x-p.x)**2+(kart.z-p.z)**2; if (d < near) { near = d; best = i; }
        }
        const p = samples[best], reach = closed ? step/2 : step*2, d = path.mod(best*step+clamp((kart.x-p.x)*p.tx+(kart.z-p.z)*p.tz,-reach,reach)), s = path.toS(d);
        let moved = s-this.s; if (moved > track.length/2) moved -= track.length; else if (moved < -track.length/2) moved += track.length;
        this.at = best; this.d = d; this.s = s; this.total += moved;
        const q = path.point(d); this.side = (kart.z-q.z)*q.tx-(kart.x-q.x)*q.tz; this.road = q;
    }
    /** Onto the other road, or back. Both lie on each other where they part and meet. */
    change(path,d) { this.path = path; this.d = d; this.at = clamp(Math.round(d/path.step),0,path.count-1); this.find(); }
    turnOff() {
        const {track,path,d,course,before} = this, {fork} = track;
        if (!fork) return;
        if (path === fork) { if (d <= 0) this.change(track,fork.a+d); else if (d >= fork.length) this.change(track,fork.b+d-fork.length); return; }
        if (course.fork === 'main' || course.fork === 'both' && !this.route) return;
        if (d >= fork.a && d < fork.a+(before < fork.a ? 4 : 1.5)) this.change(fork,d-fork.a);
        else if (before > fork.b && d <= fork.b && d > fork.b-4) this.change(fork,fork.length-(fork.b-d));
    }
    /** Leaving one road where the other one lies beside it is no crash. */
    slipOver() {
        const {track,path,course,kart} = this, {fork} = track;
        if (!fork || !(course.fork === 'both' || path === fork && course.fork === 'main') || path === track && !track.inFork(this.s)) return false;
        const {step} = track, other = path === fork ? track : fork, found = other === fork ? project(fork,kart.x,kart.z) : project(track,kart.x,kart.z,Math.floor((fork.a-3)/step),Math.ceil((fork.b+3)/step));
        if (Math.abs(found.side) > found.width/2-KART.radius) return false;
        this.change(other,found.d);
        return true;
    }
    /** The kerbs. A graze slides along, a head-on crash stops the kart and spills the drift. */
    walls() {
        if (Math.abs(this.side) <= this.road.width/2-KART.radius || this.slipOver()) return;
        const {kart,road:q} = this, limit = q.width/2-KART.radius, out = Math.sign(this.side), nx = -q.tz*out, nz = q.tx*out;
        kart.x = q.x+nx*limit; kart.z = q.z+nz*limit; this.side = out*limit;
        const [vx,vz] = this.velocity, hit = vx*nx+vz*nz;
        if (hit <= 0) return;
        let along = vx*q.tx+vz*q.tz; const hard = hit > 2.6;
        along *= hard ? 1-.45*Math.min(1,hit/KART.top)/Math.max(1,this.stats.weight*.8) : 1-1.1*TICK;
        const push = hard ? hit*.3 : 0;
        this.velocity = [q.tx*along-nx*push,q.tz*along-nz*push];
        // Bring the nose round, so a beginner is not left pushing against the bricks.
        const aim = q.yaw+(Math.cos(kart.yaw-q.yaw) < -.6 ? Math.PI : 0);
        kart.yaw = wrapAngle(kart.yaw+wrapAngle(aim-kart.yaw)*(hard ? .35 : 3*TICK));
        if (hard) { if (this.drift) this.release(false); this.boost = 0; }
        if (!this.bump && hit > 1) { this.bump = .3; if (hard) this.hits++; this.emit(hard ? 'crash' : 'scrape',{force:Math.min(1,hit/8)}); }
    }
    get velocity() { const {way,speed} = this.kart; return [Math.sin(way)*speed,Math.cos(way)*speed]; }
    /** Keeps the gear: a kart in reverse stays in reverse. */
    set velocity([x,z]) { const {kart} = this, back = kart.speed < 0 ? -1 : 1; kart.speed = back*Math.hypot(x,z); if (Math.abs(kart.speed) > .01) kart.way = Math.atan2(back*x,back*z); }
    fly(was) {
        const {kart,track} = this, floor = this.path.ground(this.d);
        // Too low to reach the far side: the kart bounces off the edge.
        if (kart.air && floor > -Infinity && this.path.ground(was) === -Infinity && kart.y < floor-.35) {
            const {x,z,way,speed} = kart;
            kart.x = x-Math.sin(way)*speed*TICK*2; kart.z = z-Math.cos(way)*speed*TICK*2; kart.speed = -speed*.15; kart.way = way; this.locate();
        }
        const road = this.path.ground(this.d);
        kart.vy -= KART.gravity*TICK; const y = kart.y+kart.vy*TICK;
        if (y <= road || (!kart.air && road > -Infinity && y-road < .09)) {
            const landed = kart.air, drop = kart.vy;
            kart.vy = landed ? 0 : (road-kart.y)/TICK; kart.y = road; kart.air = false;
            if (landed && drop < -1.5) this.emit('land',{force:Math.min(1,-drop/8)});
        } else {
            if (!kart.air) { kart.air = true; if (road === -Infinity) this.emit('jump'); }
            kart.y = y;
        }
        if (kart.y < WATER) {
            const {far} = track.ramp; this.falls++; this.emit('splash',{x:kart.x,z:kart.z});
            // The rats fish the kart out on the far side, so nobody is ever trapped at the ramp.
            this.put(this.total+far-this.s+1.5,SPLASH_SECONDS); this.safe = SPLASH_SECONDS+1;
        }
    }
    watch(throttle) {
        const {kart,road} = this, forward = Math.cos(kart.yaw-road.yaw);
        this.wrong = forward < -.35 && kart.speed > 1 || forward > .35 && kart.speed < -1.5 && this.wrong > .4 ? this.wrong+TICK : Math.max(0,this.wrong-TICK*3);
        this.stuck = throttle && Math.abs(kart.speed) < .8 ? this.stuck+TICK : 0;
    }
    /** Eight gates a lap, in order. `total` shrinks while the kart goes backwards, so crossing the line again is worth nothing. */
    gates() {
        const size = this.track.length/GATES;
        while (this.phase === 'race' && this.total >= this.next*size) {
            const late = Math.min(TICK,(this.total-this.next*size)/Math.max(1,this.kart.speed)), now = this.time-late;
            if (this.next%GATES === 0) {
                this.laps.push(now-this.lapStart); this.lapStart = now;
                this.emit('lap',{n:this.laps.length,time:this.laps.at(-1)});
                if (this.laps.length === LAPS) { this.phase = 'done'; this.time = now; if (this.drift) this.release(false); this.emit('finish'); }
            } else this.emit('gate',{n:this.next%GATES});
            this.next++;
        }
    }
}

/**
 * The robot. Without `skill` it only steers and brakes, with it it drifts and spends its cans.
 * `corner` is how fast it dares to take a bend and `lane` how many metres it keeps to the right of the middle.
 */
export function autopilot(race,skill = true,{corner = 1,lane = 0,cans = skill} = {}) {
    const {kart,track} = race, ahead = race.look(3+Math.abs(kart.speed)*.32), room = Math.max(0,ahead.width/2-1), shift = clamp(lane,-room,room);
    const off = wrapAngle(Math.atan2(ahead.x-ahead.tz*shift-kart.x,ahead.z+ahead.tx*shift-kart.z)-kart.yaw), steer = clamp(-off*2.6,-1,1);
    let bend = 0; for (let d=1;d<9;d++) { const b = race.look(d).bend; if (Math.abs(b) > Math.abs(bend)) bend = b; }
    const jump = race.path === track ? track.mod(track.ramp.lip-race.s) : 99, limit = corner*(skill ? 12 : clamp(1.5/Math.max(.05,Math.abs(bend)),6.2,12));
    const throttle = jump < 14 || kart.speed < limit ? 1 : -.5;
    const drift = skill && (race.drift ? Math.abs(bend) > .055 && race.charge < 2 : Math.abs(bend) > .1 && steer*-bend > .02 && jump > 12);
    if (cans && Math.abs(bend) < .03 && kart.speed > 8 && !race.drift && !kart.air) race.useCan();
    return {throttle,steer,drift};
}

export function raceClock(seconds) {
    const cents = Math.floor(seconds*100+1e-6), pad = n => String(n).padStart(2,'0');
    return Math.floor(cents/6000)+':'+pad(Math.floor(cents/100)%60)+'.'+pad(cents%100);
}

// --- records ------------------------------------------------------------------
export const RECORD_KEY = 'catrat-racing';
const store = () => { try { return globalThis.localStorage; } catch { return null; } };
const good = n => Number.isFinite(n) && n > 0 ? n : null;
function read(storage) { try { return JSON.parse(storage?.getItem(RECORD_KEY)) ?? {}; } catch { return {}; } }
/** Best lap and best race on one track, or null for what has not been driven yet. */
export function raceRecord(id,storage = store()) { const saved = read(storage)?.[id]; return {lap:good(saved?.lap),race:good(saved?.race)}; }
/** Keeps what is faster than before and tells which records fell. */
export function recordRace(id,laps,storage = store()) {
    const old = raceRecord(id,storage), lap = Math.min(...laps), race = laps.reduce((a,b) => a+b,0);
    const news = {lap:!old.lap || lap < old.lap,race:!old.race || race < old.race};
    const best = {lap:news.lap ? lap : old.lap,race:news.race ? race : old.race};
    try { storage?.setItem(RECORD_KEY,JSON.stringify({...read(storage),[id]:best})); } catch { /* Private storage may be unavailable. */ }
    return {...best,news,first:!old.race};
}
const some = (list,all) => Array.isArray(list) ? all.filter(id => list.includes(id)) : [], times = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
/** What has been won so far, and what the player picked last. Level 0 is Easy and 1 is Normal. */
export function raceCareer(storage = store()) {
    const saved = read(storage)?.career ?? {};
    return {wins:[0,1].map(i => some(saved.wins?.[i],CIRCUIT_IDS)),cups:[0,1].map(i => times(saved.cups?.[i])),vehicle:VEHICLES[saved.vehicle] ? saved.vehicle : 'sardine',level:saved.level === 1 ? 1 : 0};
}
function keep(career,storage) { try { storage?.setItem(RECORD_KEY,JSON.stringify({...read(storage),career})); } catch { /* Private storage may be unavailable. */ } return career; }
export const pickRace = (choice,storage = store()) => keep({...raceCareer(storage),...choice},storage);
/** Any win counts for the helmet, but the golden vehicle asks for Normal on every circuit. */
export function noteRaceWin(circuit,level,storage = store()) { const c = raceCareer(storage); if (!c.wins[level].includes(circuit)) c.wins[level].push(circuit); return keep(c,storage); }
export function noteCup(level,storage = store()) { const c = raceCareer(storage); c.cups[level]++; return keep(c,storage); }
export const hasGolden = career => career.wins[1].length === CIRCUIT_IDS.length;
/** Trophy on the minigame shelf: 1 for a win or a finished time trial, 2 for a cup on Normal. */
export function raceTrophy(storage = store()) {
    const {wins,cups} = raceCareer(storage);
    return cups[1] ? 2 : cups[0] || wins.flat().length || CIRCUIT_IDS.some(id => raceRecord(id,storage).race) ? 1 : 0;
}
