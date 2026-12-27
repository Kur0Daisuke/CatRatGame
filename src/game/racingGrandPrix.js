// A whole race without a scene: six karts, what they throw at each other, the dog, the UFO and the cup.
import {KART,LAPS,Racer,TICK,autopilot} from './racingRules.js';
import {CIRCUIT_IDS,clamp,wrapAngle} from './racingTracks.js';

/** The five rivals. `corner` is courage in a bend, `slide` the habit of drifting, `risk` shortcuts and quick throws, `ram` a liking for doors. */
export const RIVALS = {
    pip:{vehicle:'cruiser',corner:.9,slide:.35,risk:.15,ram:0,lane:-.5,pace:.985},
    vex:{vehicle:'cart',corner:1.08,slide:.7,risk:.95,ram:.3,lane:.7,pace:1},
    bruno:{vehicle:'roomba',corner:.98,slide:.5,risk:.5,ram:1,lane:.2,pace:.99},
    miso:{vehicle:'skateboard',corner:1,slide:1,risk:.55,ram:0,lane:-.9,pace:1.005},
    gouda:{vehicle:'sardine',corner:.94,slide:.55,risk:.35,ram:.6,lane:1,pace:.99}
};
export const RIVAL_IDS = Object.keys(RIVALS);
/** Easy and Normal: how fast the rivals are, how often they slide and how long they sit on an item. */
export const LEVELS = [{pace:.885,slide:.45,wait:[4,9]},{pace:.955,slide:1,wait:[1.5,5]}];
export const ITEMS = ['banana','yarn','fish','soap','whistle','ufo'];
/** Chances by place, from the leader to the last. Whoever is behind gets the stronger things. */
const ODDS = [[4,1,1,4,0,0],[3,2,2,3,1,1],[2,3,3,2,2,2],[2,3,3,2,2,2],[1,2,4,1,3,3],[0,2,5,1,3,4]];
export const SOAP_SECONDS = 9, YARN_REACH = 7, SAFE_SECONDS = 2.6, BOX_SECONDS = 4;
const HURT = {banana:1.1,yarn:2,rats:.9,ufo:1.5,dog:1.2}, UFO_NOTICE = 3.5, DOG_REST = 3.2;
const flat = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

export function pickItem(place,random = Math.random) {
    const odds = ODDS[clamp(place-1,0,5)]; let roll = random()*odds.reduce((a,b) => a+b);
    return ITEMS[Math.max(0,odds.findIndex(n => (roll -= n) < 0))];
}
/** The dog comes to about one race in three and the UFO to one in ten, never both. */
export function pickEvent(random = Math.random) { const roll = random(); return roll < .1 ? 'ufo' : roll < .43 ? 'dog' : null; }

/** `trial` leaves one kart on a road that never changes, so its times can be compared. */
export class GrandPrix {
    constructor(track,{vehicle = 'sardine',level = 0,trial = false,event,random = Math.random} = {}) {
        this.track = track; this.level = level; this.trial = trial; this.random = random; this.course = {fork:'main'};
        this.me = new Racer(track,{vehicle,slot:trial ? null : 5,course:this.course}); this.me.id = 'cat';
        this.racers = [this.me]; this.wanted = event;
        if (!trial) RIVAL_IDS.forEach(id => { const r = new Racer(track,{vehicle:RIVALS[id].vehicle,course:this.course}); r.id = id; this.racers.push(r); });
        this.reset();
    }
    reset() {
        const {random,track,trial} = this;
        if (!trial) { const grid = this.racers.slice(1).sort(() => random()-.5); grid.forEach((r,i) => { r.slot = i; }); }
        for (const r of this.racers) { r.reset(); r.drain(); r.input = {}; r.think = 0; r.hold = 3; r.lane = RIVALS[r.id]?.lane ?? 0; r.plan = {}; r.behind = 0; r.done = 0; if (!trial) r.cruise = 7.5; }
        this.events = []; this.rest = 0; this.clock = 0; this.finished = []; this.traps = []; this.blockers = []; this.dog = null; this.saucer = null; this.leaderLap = 0;
        this.boxes = []; this.crates = []; this.slicks = [];
        this.event = trial ? null : this.wanted === undefined ? pickEvent(random) : this.wanted;
        // On most days somebody has left the shortcut open. The UFO needs it later, so it starts closed.
        this.course.fork = trial || this.event === 'ufo' ? 'main' : random() < .6 ? 'both' : 'main';
        if (!trial) this.furnish();
        this.rank();
    }
    get phase() { return this.me.phase; }
    emit(type,data) { this.events.push({type,who:this.me,...data}); }
    drain() { return this.events.splice(0); }

    // --- what lies on the road --------------------------------------------------------
    spot(path,d,side) { const p = path.point(d); return {path,d,side,x:p.x-p.tz*side,z:p.z+p.tx*side,y:path.ground(d)}; }
    /** Far enough from the line, the ramp and the ends of the fork. */
    clear(s) { const {track} = this, {from,far} = track.ramp, {fork} = track; return s > 16 && s < track.length-12 && (s < from-9 || s > far+9) && (!fork || Math.abs(s-fork.a) > 7 && Math.abs(s-fork.b) > 7); }
    furnish() {
        const {track} = this, {fork} = track;
        for (const share of [.13,.4,.66,.9]) { let s = share*track.length; while (!this.clear(s)) s += 1; for (const side of [-1.5,0,1.5]) this.boxes.push({...this.spot(track,s,side),wait:0}); }
        this.boxes.push({...this.spot(fork,fork.length*.62,0),wait:0});
        for (let i=0;i<7;i++) this.crates.push({}); for (let i=0;i<3;i++) this.slicks.push({}); this.shuffle(true);
        // The shortcut is narrow and never empty.
        this.crates.push({...this.spot(fork,fork.length*.4,.9),broken:0,on:fork},{...this.spot(fork,fork.length*.8,-.9),broken:0,on:fork});
    }
    /** New lap, new junk: broken crates come back somewhere else and the puddles move. */
    shuffle(all = false) {
        const {track,random} = this, free = s => this.clear(s) && this.boxes.every(b => Math.abs(b.d-s) > 5);
        const find = () => { let s = 0; for (let i=0;i<60 && !free(s);i++) s = random()*track.length; const w = track.point(s).width/2-1; return this.spot(track,s,(random()*2-1)*w); };
        for (const c of this.crates) if (all || c.broken && !c.on) Object.assign(c,find(),{broken:0});
        for (const c of this.crates) if (c.on) c.broken = 0;
        for (const p of this.slicks) Object.assign(p,find());
    }

    // --- the race -----------------------------------------------------------------------
    update(dt,input) { this.rest += Math.min(dt,.1); while (this.rest >= TICK) { this.rest -= TICK; this.tick(input); } }
    tick(input) {
        const {racers,me} = this;
        for (const r of racers) {
            if (r !== me && (r.think -= TICK) <= 0) { r.think = 1/30; r.input = this.drive(r); }
            const {phase} = r;
            r.tick(r === me ? input : r.input);
            if (phase === 'race' && r.phase === 'done') this.finished.push(r);
            for (const e of r.drain()) if (r === me || !['count','go','gate'].includes(e.type)) this.events.push({...e,who:r});
        }
        if (this.trial || racers[1].phase === 'grid') return;
        this.clock += TICK;
        this.shove(); this.pickUp(); this.follow(); this.rank(); this.runDog(); this.runSaucer();
        const lap = Math.floor(this.leader.total/this.track.length);
        if (lap > this.leaderLap) { this.leaderLap = lap; this.shuffle(); }
    }
    rank() {
        const out = r => this.finished.indexOf(r);
        this.order = [...this.racers].sort((a,b) => (out(a) < 0 ? 9 : out(a))-(out(b) < 0 ? 9 : out(b)) || b.total-a.total);
        this.order.forEach((r,i) => { r.place = i+1; });
        this.leader = this.order.find(r => r.phase !== 'done') ?? this.order[0];
    }
    /** Karts push each other apart. The heavier one hardly notices. */
    shove() {
        const {racers} = this, size = KART.radius*2+.06;
        for (let i=0;i<racers.length;i++) for (let j=i+1;j<racers.length;j++) {
            const a = racers[i], b = racers[j], x = b.kart.x-a.kart.x, z = b.kart.z-a.kart.z, gap = Math.hypot(x,z);
            if (gap >= size || gap < 1e-4 || Math.abs(a.kart.y-b.kart.y) > .7 || a.held > 0 || b.held > 0 || a.lifted > 0 || b.lifted > 0) continue;
            const nx = x/gap, nz = z/gap, share = b.stats.weight/(a.stats.weight+b.stats.weight), over = size-gap, va = a.velocity, vb = b.velocity;
            a.kart.x -= nx*over*share; a.kart.z -= nz*over*share; b.kart.x += nx*over*(1-share); b.kart.z += nz*over*(1-share);
            const hit = (va[0]-vb[0])*nx+(va[1]-vb[1])*nz;
            if (hit <= 0) continue;
            const push = hit*1.35;
            a.velocity = [va[0]-nx*push*share,va[1]-nz*push*share]; b.velocity = [vb[0]+nx*push*(1-share),vb[1]+nz*push*(1-share)];
            if (hit > 1.6 && !a.bump && !b.bump) { a.bump = b.bump = .35; this.emit('shove',{who:a,other:b,force:Math.min(1,hit/8)}); }
        }
    }
    /** In the wake of another kart the air is thinner. */
    follow() {
        for (const r of this.racers) {
            const {kart} = r, s = Math.sin(kart.way), c = Math.cos(kart.way);
            const near = r.free && kart.speed > 7 && this.racers.some(o => { if (o === r) return false; const x = o.kart.x-kart.x, z = o.kart.z-kart.z, ahead = x*s+z*c; return ahead > 1.4 && ahead < 8 && Math.abs(x*c-z*s) < .95; });
            r.behind = clamp(r.behind+(near ? TICK : -TICK*2),0,1.2); const draft = near && r.behind > .5 ? 1 : 0;
            if (draft && !r.draft) this.emit('draft',{who:r});
            r.draft = draft;
        }
    }
    pickUp() {
        for (const b of this.boxes) b.wait = Math.max(0,b.wait-TICK);
        for (const t of this.traps) t.age += TICK;
        for (const b of this.blockers) { b.left -= TICK; const p = this.spot(b.path,b.d,b.side+.8*Math.sin(b.left*3+b.phase)); b.x = p.x; b.z = p.z; }
        this.blockers = this.blockers.filter(b => b.left > 0);
        for (const r of this.racers) {
            if (!r.free || r.kart.y > r.path.ground(r.d)+.8) continue;
            const {kart} = r;
            for (const b of this.boxes) if (!b.wait && flat(b,kart) < .95) { b.wait = BOX_SECONDS; if (!r.item) { r.item = pickItem(r.place,this.random); r.hold = this.pause(); this.emit('box',{who:r,item:r.item}); } }
            for (const c of this.crates) if (!c.broken && flat(c,kart) < .85) { c.broken = 1; if (!r.shield) kart.speed *= r.stats.weight > 2 ? .85 : .62; this.emit('smash',{who:r,x:c.x,y:c.y,z:c.z}); }
            for (const p of this.slicks) if (flat(p,kart) < 1 && !r.grease) { r.grease = .9; this.emit('slick',{who:r}); }
            for (const t of this.traps) if (!t.gone && (t.by !== r || t.age > 1) && flat(t,kart) < .75) { t.gone = true; this.strike(r,'banana',t.by); }
            for (const b of this.blockers) if (flat(b,kart) < .85 && !b.met.includes(r)) { b.met.push(r); this.strike(r,'rats',b.by); }
        }
        this.traps = this.traps.filter(t => !t.gone);
    }
    /** One hit at a time: whoever has just been hit is left alone long enough to get going again. */
    strike(r,kind,by) {
        if (r.phase !== 'race' || r.safe > 0 || r.held > 0) return false;
        if (r.shield > 0) { r.shield = 0; r.safe = .8; this.emit('blocked',{who:r,kind}); return false; }
        const time = HURT[kind]; r.safe = time+SAFE_SECONDS; if (r.drift) r.release(false); r.boost = 0;
        if (kind === 'yarn') r.slow = time;
        else if (kind === 'rats') { r.slow = time; r.kart.speed *= .45; }
        else if (kind === 'ufo') { r.lifted = time; r.spin = 0; }
        else { r.spin = time; if (kind === 'dog') r.kart.speed *= .5; }
        this.emit('hit',{who:r,kind,by});
        return true;
    }

    // --- items --------------------------------------------------------------------------
    useItem(r = this.me) {
        if (!r.item || !r.free || r.spin > 0) return false;
        const kind = r.item, {kart} = r; r.item = null;
        this.emit('use',{who:r,item:kind});
        if (kind === 'fish') r.boost = 1.7;
        else if (kind === 'soap') r.shield = SOAP_SECONDS;
        else if (kind === 'banana') { this.traps.push({...this.spot(r.path,r.d-1.4,r.side),x:kart.x-Math.sin(kart.yaw)*1.4,z:kart.z-Math.cos(kart.yaw)*1.4,by:r,age:0}); if (this.traps.length > 9) this.traps.shift(); }
        else if (kind === 'yarn') { for (const o of this.racers) if (o !== r && flat(o.kart,kart) < YARN_REACH) this.strike(o,'yarn',r); }
        else if (kind === 'ufo') { const at = this.order.indexOf(r), target = this.order.slice(0,at).reverse().find(o => o.phase === 'race') ?? this.order[at+1]; if (target) this.strike(target,'ufo',r); }
        else {
            // Three rats run onto the road well ahead of the leader, or of the pursuer if the leader whistles.
            const target = this.leader !== r ? this.leader : this.order.find(o => o !== r && o.phase === 'race');
            if (target) {
                let d = target.d+17; const {path} = target, {from,far} = this.track.ramp;
                if (path === this.track && path.mod(d) > from-2 && path.mod(d) < far+7) d += far+8-path.mod(d);
                for (let i=0;i<3;i++) this.blockers.push({path,d:Math.min(d+i*1.1,path.branch ? path.length : Infinity),side:(i-1)*1.4,left:6.5,phase:i*2,by:r,met:[],x:0,z:0});
            }
        }
        return true;
    }
    pause() { const [a,b] = LEVELS[this.level].wait; return a+(b-a)*this.random(); }

    // --- rivals -------------------------------------------------------------------------
    drive(r) {
        if (r.phase !== 'race') return {};
        const habit = RIVALS[r.id], level = LEVELS[this.level], {me,track,random} = this, {fork} = track, {kart} = r;
        // Nobody runs away for good and nobody is lost: a few percent, no more.
        const gap = me.phase === 'race' ? me.total-r.total : 0;
        r.pace = level.pace*habit.pace*(1+clamp(gap/900,-.05,.045));
        const lap = Math.floor(r.total/track.length);
        if (r.plan.lap !== lap && r.path === track && r.s < fork.a) r.plan = {lap,route:random() < habit.risk,slide:random() < habit.slide*level.slide,wide:habit.lane+(random()-.5)*.8};
        r.route = !!r.plan.route;
        if (r.path === fork && this.course.fork === 'both') r.route = true;
        // Pass on the free side, dodge what lies on the road, or lean on the neighbour.
        const s = Math.sin(kart.way), c = Math.cos(kart.way); let lane = r.plan.wide ?? habit.lane;
        for (const o of [...this.racers,...this.traps,...this.blockers,...this.crates]) {
            if (o === r || o.broken) continue;
            const at = o.kart ?? o, x = at.x-kart.x, z = at.z-kart.z, ahead = x*s+z*c, right = z*s-x*c;
            if (o === me && habit.ram && ahead > -1 && ahead < 2.5 && Math.abs(right) < 2.4 && random() < habit.ram) { lane = r.side+Math.sign(right)*1.2; break; }
            if (ahead > .5 && ahead < (o.kart ? 4.5 : 8) && Math.abs(right) < 1.05 && (!o.kart || o.kart.speed < kart.speed+.4)) { lane = r.side+(right > 0 ? -1.7 : 1.7); if (Math.abs(lane) > r.road.width/2-.8) lane = r.side+(right > 0 ? 1.7 : -1.7); break; }
        }
        r.lane += clamp(lane-r.lane,-.16,.16);
        if (r.item && !r.spin && (r.hold -= 1/30) <= 0 && this.wise(r)) this.useItem(r);
        return autopilot(r,r.plan.slide,{corner:habit.corner,lane:r.lane,cans:random() < .06+.1*habit.risk});
    }
    /** Whether now is a good moment for what a rival holds. */
    wise(r) {
        const near = (low,high) => this.racers.some(o => { if (o === r) return false; const gap = o.total-r.total; return gap > low && gap < high; });
        if (r.hold < -9) return true;
        switch (r.item) {
            case 'banana': return near(-9,-1); case 'yarn': return near(-5,6); case 'fish': return Math.abs(r.look(6).bend) < .04;
            case 'soap': return near(-12,12); case 'ufo': case 'whistle': return r.place > 1; default: return true;
        }
    }

    // --- events -------------------------------------------------------------------------
    /** Halfway through the race the dog comes in behind the last kart, bites its way forward and starts again at the back. On the last lap it hardly stops any more. */
    runDog() {
        if (this.event !== 'dog') return;
        const {track,leader} = this, pack = this.racers.filter(r => r.phase === 'race'), last = pack.reduce((a,b) => !a || b.total < a.total ? b : a,null);
        if (!this.dog) { if (leader.total < track.length*LAPS/2) return; this.dog = {total:last.total-30,rest:0,speed:0,bites:0}; this.emit('dog'); }
        const {dog} = this;
        if (!last) { dog.speed = Math.max(0,dog.speed-9*TICK); dog.total += dog.speed*TICK; this.setDog(); return; }
        if (dog.rest > 0) dog.rest -= TICK;
        const sprint = leader.total > track.length*(LAPS-1), goal = dog.rest > 0 ? 0 : sprint ? 13.4 : 11.8;
        dog.speed += clamp(goal*(.55+.45*LEVELS[this.level].pace)-dog.speed,-30*TICK,14*TICK); dog.total += dog.speed*TICK;
        if (dog.total > leader.total+14) { dog.total = last.total-26; dog.rest = 0; this.emit('dogBack'); }
        this.setDog();
        for (const r of pack) if (Math.abs(r.total-dog.total) < 1.5 && flat(r.kart,dog) < 1.7 && !dog.rest) { const bitten = this.strike(r,'dog'); if (bitten || r.safe === .8) { dog.rest = sprint ? DOG_REST*.35 : DOG_REST; dog.bites++; } }
        dog.rest = Math.max(0,dog.rest);
    }
    /** The dog runs on the road that is open and over the gap as if it were not there. */
    setDog() {
        const {dog,track} = this, {fork,ramp} = track, s = track.mod(dog.total), path = this.course.fork === 'branch' && track.inFork(s) ? fork : track, d = path === fork ? fork.fromS(s) : s, p = path.point(d);
        const prey = this.racers.filter(r => r.phase === 'race' && r.total > dog.total).sort((a,b) => a.total-b.total)[0];
        dog.side = (dog.side ?? 0)+clamp((prey && prey.total-dog.total < 9 ? prey.side : 0)-(dog.side ?? 0),-2.4*TICK,2.4*TICK);
        const over = path === track && s > ramp.lip && s < ramp.far+3, u = (s-ramp.lip)/(ramp.far+3-ramp.lip), floor = track.ground(ramp.lip);
        Object.assign(dog,{s,x:p.x-p.tz*dog.side,z:p.z+p.tx*dog.side,y:over ? floor*(1-u)+track.ground(ramp.far+3)*u+2*u*(1-u) : path.ground(d),yaw:p.yaw,air:over});
    }
    /** Metres between a kart and the dog behind it, or null when it is no danger. */
    chased(r = this.me) { const {dog} = this; if (!dog || r.phase !== 'race') return null; const gap = r.total-dog.total; return gap > 0 && gap < 16 ? gap : null; }
    /**
     * The saucer opens the detour first. Then nobody new gets onto the old road, and once the last kart has left it, it
     * goes up into the air for the rest of the race.
     */
    runSaucer() {
        if (this.event !== 'ufo') return;
        const {track,course} = this;
        if (!this.saucer) { if (this.leader.total < track.length*.8) return; this.saucer = {time:0,lift:0,taken:false}; course.fork = 'both'; this.emit('ufo'); }
        const {saucer} = this; saucer.time += TICK;
        if (saucer.time > UFO_NOTICE && course.fork === 'both') course.fork = 'branch';
        if (course.fork !== 'branch') return;
        if (!saucer.taken && !this.racers.some(r => r.path === track && track.inFork(r.s))) { saucer.taken = true; this.emit('taken'); }
        if (saucer.taken) saucer.lift = Math.min(1,saucer.lift+TICK/3);
    }

    /** Lets everybody who is still out there reach the flag, so that the card has a time for each. */
    finishAll(limit = 150) {
        for (let i=0;i<limit/TICK && this.finished.length < this.racers.length;i++) this.tick({});
        // Somebody who never arrives is counted where he stands.
        this.rank(); this.events.length = 0;
        return this.order.map(r => ({id:r.id,place:r.place,time:r.phase === 'done' ? r.time : null,vehicle:r.vehicle}));
    }
}

// --- prizes and the cup -----------------------------------------------------------------
export const raceMarks = place => place === 1 ? 1500 : place <= 3 ? 750 : 0;
export const CUP_RACES = 4, CUP_POINTS = [10,7,5,3,2,1];
/** Four circuits in a new order every time. Equal points go to more wins, then to the better last race. */
export class Cup {
    constructor(random = Math.random) {
        const bag = [...CIRCUIT_IDS]; this.circuits = Array.from({length:CUP_RACES},() => bag.splice(Math.floor(random()*bag.length),1)[0]);
        this.index = 0; this.table = ['cat',...RIVAL_IDS].map(id => ({id,points:0,wins:0,last:9}));
    }
    get circuit() { return this.circuits[this.index]; }
    get over() { return this.index >= CUP_RACES; }
    /** Takes the result of finishAll and returns the standings. */
    note(result) {
        for (const {id,place} of result) { const row = this.table.find(x => x.id === id); row.gain = CUP_POINTS[place-1]; row.points += row.gain; row.last = place; if (place === 1) row.wins++; }
        this.index++;
        return this.standings;
    }
    get standings() { return [...this.table].sort((a,b) => b.points-a.points || b.wins-a.wins || a.last-b.last); }
}
/** Which achievements a result earns. */
export function raceFeats({place,trial,event,falls,cup}) {
    const feats = [];
    if (!trial && place === 1) { feats.push('race-first'); if (event === 'dog') feats.push('race-dog'); if (event === 'ufo') feats.push('race-ufo'); if (!falls) feats.push('race-dry'); }
    if (cup) feats.push('race-cup');
    return feats;
}
