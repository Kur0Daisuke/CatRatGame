// Combat rules for the Rat Fight Club. Kept free of rendering so the tests can play whole bouts.
export const ARENA = 5.5;
export const MAX_HEARTS = 5;
/** A dodge this close to the hit counts as perfect (seconds). */
export const PERFECT_WINDOW = .13;
/** An ordinary dodge protects only this long, so an early one is simply followed. */
const DODGE_SAFE = .17;
/** Stamina is counted in dodges. A perfect dodge costs nothing. */
export const STAMINA = 3;
const REGEN = .8, REGEN_DELAY = .75;
/** Dodges' worth of stamina burned per second of sprinting, and how much must return after running dry. */
const SPRINT = .6, SECOND_WIND = 1;
/** Damage to an opponent caught under falling timber. */
const CRUSH = 3;
export const HAZARDS = ['crates','puddles','cheese','blackout','barricade','rogue'];

const SWIPE_COUNTER = 4, POUNCE_COUNTER = 8;
/** Swipe this soon after a perfect dodge and the cat dashes back in, through armor and guard (seconds, damage, metres). */
export const RIPOSTE = {window:1.1, damage:6, range:4.5, stun:1.4};
const TOUCH = .58;
const SWIPE_RANGE = 1.3;
const POUNCE_RANGE = 4.4;
// Extra reach at full aim assist, and how far off line a step may be to get bent, in radians.
const ASSIST_SWIPE = .45, ASSIST_POUNCE = .6, ASSIST_CONE = .75;

/**
 * One entry per round. The Champion is the optional sixth bout.
 * windup: steady "!"; shake: committed heading, about to strike; open: vulnerable recovery.
 */
export const FOES = {
    rookie: {hp:18, speed:1.35, size:.27, idle:[.9,1.6], moves:['lunge','combo','spin'], jabs:[1,1], windup:.68, shake:.4, pace:7, open:1.7},
    boxer: {hp:42, speed:2, size:.29, idle:[.7,1.3], moves:['combo','combo','feint','lunge'], jabs:[1,3], windup:.48, shake:.35, pace:7.8, open:1.9},
    ninja: {hp:40, speed:2.2, size:.27, idle:[.6,1.2], moves:['smoke','throw','leaps','feint'], jabs:[1,2], windup:.42, shake:.36, pace:8.5, open:1.6},
    tank: {hp:46, speed:1.15, size:.38, idle:[.8,1.4], moves:['charge','charge','slam','spin'], jabs:[0,0], windup:.8, shake:.42, pace:8.8, open:2.8, armored:true},
    twin: {hp:26, speed:1.8, size:.26, idle:[.9,1.5], moves:['lunge','spin','combo','feint'], jabs:[1,1], windup:.56, shake:.38, pace:7.8, open:1.5},
    champion: {hp:110, speed:2, size:.36, idle:[.6,1.1], moves:['lunge','combo','feint','spin'], jabs:[1,3], windup:.5, shake:.34, pace:9, open:1.7},
    rogue: {hp:4, speed:1.5, size:.23, idle:[1.4,2.4], moves:['lunge'], jabs:[0,0], windup:.8, shake:.45, pace:6.5, open:1.6}
};
/** The Champion borrows more tricks as he loses health. */
const CHAMPION_MOVES = [['smoke','leaps','throw','slam','combo'],['charge','leaps','smoke','slam','feint','combo']];
/** Attacks that spread outward from a planted rat: a tail sweep and a ground slam. */
export const RADIAL = {spin:{reach:1.6,pace:6.5}, slam:{reach:4.4,pace:5}};
export const ROUNDS = [['rookie'],['boxer'],['ninja'],['tank'],['twin','twin'],['champion']];
export const TITLES = ['rookie','boxer','ninja','tank','twins','champion'];
export const REQUIRED_ROUNDS = ROUNDS.length - 1;
export const PURSE = {won:1000, champion:2000, lost:0};

/** Rewards depend only on knockouts and hits, never on how long the cat lasted. */
export function fightAwards({kos, tournamentHits, beatChampion, skipped = false}) {
    const won = kos >= REQUIRED_ROUNDS;
    return {
        headband: won,
        scarred: won && tournamentHits === 0 && !skipped,
        belt: won && beatChampion
    };
}

/** Achievements earned by one combat event. Bouts skipped with the dev shortcut cannot count as unhurt. */
export function fightFeats(event, game) {
    if (event.type === 'hit') return event.counter ? ['counter-offer'] : [];
    if (event.type !== 'cleared') return [];
    const unhurt = !game.hits && !game.skipped, feats = [];
    if (game.round === 0) feats.push('opening-bell');
    if (game.round === REQUIRED_ROUNDS-1 && unhurt) feats.push('not-a-scratch');
    if (game.beatChampion) feats.push('fries-included');
    if (game.beatChampion && unhurt) feats.push('twelve-times');
    return feats;
}

const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const toward = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
function contain(p, limit) {
    const r = Math.hypot(p.x,p.z);
    if (r <= limit) return false;
    p.x *= limit/r; p.z *= limit/r;
    return true;
}

export class Fight {
    constructor(random = Math.random) {
        this.random = random;
        this.reset();
    }

    reset() {
        Object.assign(this,{
            hearts:MAX_HEARTS, hits:0, tournamentHits:0, perfects:0, kos:0, elapsed:0,
            beatChampion:false, skipped:false, earned:[], round:-1, phase:'idle', phaseTime:0,
            foes:[], hazard:null, bag:[], events:[], slow:0, freeze:0, yaw:0, stamina:STAMINA, rest:0, winded:false, assist:0
        });
        this.steady();
    }

    /** Clear short-lived cat state between rounds. */
    steady() {
        this.act = null;
        this.queued = this.cool = this.swipeCool = this.safe = this.counter = this.riposte = this.catSlow = this.slideX = this.slideZ = 0;
        this.step = this.mark = null;
    }

    emit(type, at, extra) { this.events.push({type, x:at?.x ?? 0, z:at?.z ?? 0, ...extra}); }
    drain() { return this.events.splice(0); }
    range([low,high]) { return low + (high-low)*this.random(); }

    addFoe(kind, angle, twin = 0) {
        const def = FOES[kind];
        const foe = {kind, def, twin, hp:def.hp, x:Math.sin(angle)*(ARENA-1.1), z:Math.cos(angle)*(ARENA-1.1),
            yaw:angle+Math.PI, state:'enter', t:0, wait:this.range(def.idle), side:this.random()<.5?-1:1,
            recent:[], bluff:false, flat:0, boast:0, span:1, combo:0, guard:0, height:0, hidden:false, slipped:false, travel:0, pushX:0, pushZ:0};
        this.foes.push(foe);
        return foe;
    }

    startRound(index) {
        this.round = index;
        this.phase = 'enter';
        this.phaseTime = 0;
        this.slow = this.freeze = 0;
        this.steady();
        this.stamina = STAMINA; this.rest = 0; this.winded = false;
        this.foes = [];
        ROUNDS[index].forEach((kind,i) => this.addFoe(kind, Math.PI + (ROUNDS[index].length>1 ? (i?.7:-.7) : 0), i));
        this.hazard = null;
        if (index > 0) {
            // Shuffle bag: every event turns up once before any repeats.
            if (!this.bag.length) this.bag = [...HAZARDS];
            const [type] = this.bag.splice(Math.floor(this.random()*this.bag.length),1);
            this.hazard = {type, t:0, next:2.4, items:[], snacks:0};
            if (type === 'puddles') {
                const turn = this.random()*Math.PI*2;
                for (let i=0;i<4;i++) {
                    const a = turn+i*Math.PI/2, r = 1.7+this.random()*1.9;
                    this.hazard.items.push({x:Math.sin(a)*r, z:Math.cos(a)*r, r:.75+this.random()*.35});
                }
            }
        }
    }

    get rivals() { return this.foes.filter(f => f.kind !== 'rogue'); }
    /** 0 lit, 1 fully dark. */
    get darkness() {
        if (this.hazard?.type !== 'blackout' || this.phase !== 'fight') return 0;
        const u = this.hazard.t % 8;
        return Math.max(0,Math.min(1,(u-3.4)*5,(6.2-u)*3));
    }
    get canPounce() { return !!this.pounceTarget(this.last ?? {x:0,z:0}); }

    /**
     * Aim assist for walking: bend a step that already heads for an opponent onto the exact line.
     * Moving away, or while an attack is on its way, stays in the player's hands.
     */
    steer(pos, old) {
        const dx = pos.x-old.x, dz = pos.z-old.z, length = Math.hypot(dx,dz);
        if (!this.assist || length < 1e-5) return 0;
        const foe = this.nearest(old,4.5,f => f.state !== 'shake' && f.state !== 'strike');
        if (!foe || gap(old,foe) < .6) return 0;
        const off = toward(old,foe)-Math.atan2(dx,dz), turn = Math.atan2(Math.sin(off),Math.cos(off));
        if (Math.abs(turn) > ASSIST_CONE) return 0;
        const bend = turn*.75*this.assist, a = Math.atan2(dx,dz)+bend;
        pos.x = old.x+Math.sin(a)*length; pos.z = old.z+Math.cos(a)*length;
        return bend;
    }

    /** Convert a real frame into simulated time: hit-stop freezes, perfect dodges stretch. */
    scale(dt) {
        if (this.freeze > 0) { this.freeze -= dt; return 0; }
        if (this.slow > 0) { this.slow -= dt; return dt*.3; }
        return dt;
    }

    inPuddle(p) {
        return this.hazard?.type === 'puddles' && this.hazard.items.some(q => gap(p,q) < q.r);
    }

    // --- cat -----------------------------------------------------------

    /** Seconds until this foe's committed attack reaches the cat, or Infinity. */
    impact(foe, pos) {
        if (foe.state !== 'shake' && foe.state !== 'strike') return Infinity;
        // A bluff never lands, so it cannot be dodged perfectly either.
        if (foe.bluff) return Infinity;
        const wait = foe.state === 'shake' ? foe.t : 0, gone = foe.state === 'strike' ? foe.reach-foe.travel : 0;
        const radial = RADIAL[foe.move];
        if (radial) {
            const d = gap(foe,pos);
            return d > foe.reach+.2 || gone > d+.25 ? Infinity : wait+Math.max(0,d-gone-.25)/radial.pace;
        }
        const dx = pos.x-foe.x, dz = pos.z-foe.z;
        // A thrown star leaves its owner behind.
        const ahead = dx*Math.sin(foe.yaw)+dz*Math.cos(foe.yaw)-(foe.move === 'throw' ? gone : 0);
        const aside = Math.abs(dx*Math.cos(foe.yaw)-dz*Math.sin(foe.yaw));
        const left = foe.state === 'strike' ? foe.travel : foe.reach;
        if (ahead < -.25 || aside > TOUCH+.22 || ahead > left+TOUCH) return Infinity;
        return wait+Math.max(0,ahead-TOUCH)/foe.def.pace;
    }

    /** Seconds until the soonest blow, for the closing ring. A bluff counts down too, then stops short. */
    warning(pos) {
        return Math.min(...this.foes.map(foe => foe.bluff && foe.state === 'shake' ? foe.t+.3 : this.impact(foe,pos)));
    }

    sprint(dt) {
        if (this.phase !== 'fight') return;
        this.stamina = Math.max(0,this.stamina-SPRINT*dt);
        this.rest = Math.max(this.rest,.4);
        if (!this.stamina && !this.winded) { this.winded = true; this.emit('tired'); }
    }

    dodge(pos, dx = 0, dz = 0) {
        if (this.phase !== 'fight' || this.act || this.cool > 0) return false;
        if (this.stamina < 1) { this.emit('tired',pos); return false; }
        let threat = null, soonest = PERFECT_WINDOW;
        for (const foe of this.foes) {
            const time = this.impact(foe,pos);
            if (time <= soonest) { soonest = time; threat = foe; }
        }
        const length = Math.hypot(dx,dz);
        if (length > .05) { dx /= length; dz /= length; }
        else if (threat) { dx = Math.cos(threat.yaw); dz = -Math.sin(threat.yaw); }
        else { dx = -Math.sin(this.yaw); dz = -Math.cos(this.yaw); }
        this.act = {type:'dodge', t:0, len:.3, dist:2, dx, dz};
        this.cool = .62;
        this.safe = Math.max(this.safe,DODGE_SAFE);
        this.rest = REGEN_DELAY;
        if (!threat) this.stamina--;
        this.emit('dodge',pos);
        if (threat) {
            threat.slipped = true;
            threat.combo = 0;
            this.perfects++;
            this.safe = Math.max(this.safe,.75);
            this.counter = 3;
            this.riposte = RIPOSTE.window;
            this.mark = threat;
            this.slow = 1;
            this.emit('perfect',pos);
        }
        return true;
    }

    nearest(pos, range, test = () => true) {
        let best = null;
        for (const foe of this.foes) {
            if (foe.hp <= 0 || foe.hidden || foe.state === 'enter' || !test(foe)) continue;
            const d = gap(pos,foe);
            if (d < range) { range = d; best = foe; }
        }
        return best;
    }
    pounceTarget(pos) { return this.nearest(pos,POUNCE_RANGE+ASSIST_POUNCE*this.assist,f => f.state === 'open'); }

    /** Who a counterattack would hit: the rat that just missed, or the closest one. */
    counterTarget(pos) {
        if (this.riposte <= 0) return null;
        const foe = this.mark;
        return foe && foe.hp > 0 && !foe.hidden && gap(pos,foe) < RIPOSTE.range ? foe : this.nearest(pos,RIPOSTE.range);
    }

    /** Dash back at an attacker whose blow just missed. It drops whatever it was doing. */
    counterattack(pos, foe) {
        this.riposte = this.queued = 0;
        this.slow = Math.min(this.slow,.06);
        this.yaw = toward(pos,foe);
        this.act = {type:'pounce', low:true, t:0, len:.2, foe, from:{x:pos.x,z:pos.z}, power:RIPOSTE.damage};
        this.safe = Math.max(this.safe,.6);
        foe.combo = 0; foe.bluff = foe.slipped = false;
        foe.state = 'stagger'; foe.t = .6; foe.height = 0;
        this.emit('swipe',pos,{yaw:this.yaw});
    }

    swipe(pos) {
        const target = this.phase === 'fight' && (!this.act || this.act.type === 'dodge') && this.counterTarget(pos);
        if (target) { this.counterattack(pos,target); return true; }
        if (this.phase !== 'fight' || this.act || this.swipeCool > 0) return false;
        this.swipeCool = .36;
        const reach = SWIPE_RANGE+ASSIST_SWIPE*this.assist;
        // Aim assist picks the opponent worth hitting and steps the cat into range.
        const foe = (this.assist > 0 && this.nearest(pos,reach,f => f.state === 'open' || f.state === 'stagger')) || this.nearest(pos,reach);
        if (foe) {
            this.yaw = toward(pos,foe);
            const short = gap(pos,foe)-SWIPE_RANGE;
            if (short > 0) this.step = {t:.12, x:Math.sin(this.yaw)*short/.12, z:Math.cos(this.yaw)*short/.12};
        }
        this.emit('swipe',pos,{yaw:this.yaw});
        if (!foe) return true;
        const soft = foe.state === 'open' || foe.state === 'stagger';
        if (!soft && foe.def.armored) this.emit('clang',foe);
        else if (!soft && foe.guard > 0) this.emit('block',foe);
        else if (soft) this.strike(foe, this.counter > 0 ? SWIPE_COUNTER : 2, pos);
        else {
            // A jab at a ready opponent only chips. It covers up instead of being juggled.
            foe.guard = 1.15;
            this.strike(foe,1,pos);
        }
        return true;
    }

    pounce(pos) {
        // A pounce may cut a dodge short, so the counterattack answers at once.
        if (this.phase !== 'fight' || (this.act && this.act.type !== 'dodge')) return false;
        const foe = this.pounceTarget(pos);
        if (!foe) {
            // After a perfect dodge, hold an early press until the opponent stumbles.
            if (this.counter > 0) this.queued = .6;
            else this.emit('closed',pos);
            return false;
        }
        this.queued = 0;
        this.yaw = toward(pos,foe);
        this.act = {type:'pounce', t:0, len:.32, foe, from:{x:pos.x,z:pos.z}, power:this.counter > 0 ? POUNCE_COUNTER : 5};
        this.safe = Math.max(this.safe,.6);
        // Hold the opening until the cat lands.
        foe.t = Math.max(foe.t,.5);
        this.emit('leap',pos);
        return true;
    }

    strike(foe, damage, from) {
        const strong = damage >= 4;
        if (strong) this.counter = this.riposte = 0;
        foe.hp = Math.max(0,foe.hp-damage);
        const a = toward(from,foe), push = strong ? 6 : 2.6;
        foe.pushX = Math.sin(a)*push; foe.pushZ = Math.cos(a)*push;
        this.freeze = strong ? .11 : .045;
        this.emit('hit',foe,{damage,strong,foe,counter:[SWIPE_COUNTER,POUNCE_COUNTER,RIPOSTE.damage].includes(damage)});
        if (foe.hp > 0) return;
        foe.state = 'ko'; foe.t = 0; foe.hidden = false; foe.height = 0;
        this.emit('ko',foe,{kind:foe.kind});
        // Losing a twin makes the other one quicker.
        for (const other of this.foes) if (foe.kind === 'twin' && other.kind === 'twin') other.angry = true;
    }

    hurt(pos, from) {
        if (this.safe > 0 || this.phase !== 'fight') return false;
        this.hearts--; this.hits++;
        const a = gap(pos,from) > .01 ? toward(from,pos) : this.yaw+Math.PI;
        this.act = {type:'knock', t:0, len:.32, dist:1.25, dx:Math.sin(a), dz:Math.cos(a)};
        this.safe = 1.35;
        this.counter = this.riposte = 0;
        this.freeze = .1;
        this.queued = 0;
        this.emit('hurt',pos);
        if (this.hearts <= 0) { this.phase = 'lost'; this.phaseTime = 0; this.emit('lost',pos); }
        return true;
    }

    moveCat(dt, pos) {
        const act = this.act;
        if (!act) return;
        const before = act.t/act.len;
        act.t += dt;
        const u = Math.min(1,act.t/act.len);
        if (act.type === 'pounce') {
            const {foe,from} = act, a = toward(from,foe), d = Math.max(0,gap(from,foe)-.5)*u;
            pos.x = from.x+Math.sin(a)*d; pos.z = from.z+Math.cos(a)*d;
            if (u === 1) {
                this.act = null;
                if (foe.hp > 0) {
                    if (act.low) this.recover(foe,RIPOSTE.stun);
                    else { foe.state = 'stagger'; foe.t = .55; }
                    this.strike(foe,act.power,pos);
                }
            }
            return;
        }
        const ease = v => 1-(1-v)*(1-v);
        const step = act.dist*(ease(u)-ease(before));
        pos.x += act.dx*step; pos.z += act.dz*step;
        if (u === 1) this.act = null;
    }

    /** Apply puddle drift to ordinary movement. `old` is the position before input. */
    glide(dt, pos, old) {
        if (dt <= 0) return;
        const vx = (pos.x-old.x)/dt, vz = (pos.z-old.z)/dt;
        const keep = this.inPuddle(old) ? Math.exp(-1.5*dt) : 0;
        const drag = this.catSlow > 0 ? .5 : 1;
        this.slideX = this.slideX*keep+vx*drag*(1-keep);
        this.slideZ = this.slideZ*keep+vz*drag*(1-keep);
        pos.x = old.x+this.slideX*dt; pos.z = old.z+this.slideZ*dt;
    }

    // --- opponents -----------------------------------------------------

    movesFor(foe) {
        const health = foe.hp/foe.def.hp;
        if (foe.kind !== 'champion' || health > .67) return foe.def.moves;
        return CHAMPION_MOVES[health > .34 ? 0 : 1];
    }

    /** Any move from the set, but never the same one three times running. */
    pick(foe) {
        const [a,b] = foe.recent;
        const moves = this.movesFor(foe).filter((move,_,all) => all.length === 1 || !(a === b && move === a));
        const move = moves[Math.floor(this.random()*moves.length)];
        foe.recent = [move,a];
        return move;
    }

    /** Showing off takes a moment, and leaves the talker standing still. */
    showOff(foe) {
        foe.boast = 1.9;
        foe.wait = Math.max(foe.wait,2);
    }

    begin(foe) {
        foe.move = this.pick(foe);
        foe.slipped = false;
        foe.bluff = false;
        const [low,high] = foe.def.jabs;
        foe.combo = ['combo','leaps','throw'].includes(foe.move) ? low+Math.floor(this.random()*(high-low+1)) : 0;
        if (foe.move === 'smoke') {
            foe.state = 'vanish'; foe.t = .7+this.random()*.7;
            foe.hidden = true;
            this.emit('smoke',foe);
        } else {
            // An uneven rhythm keeps the cat watching instead of counting.
            const hurry = foe.kind === 'champion' && foe.hp < foe.def.hp*.34 ? .8 : 1;
            foe.state = 'windup'; foe.t = foe.def.windup*hurry*this.range([.85,1.35]);
            foe.bluff = foe.move === 'feint';
            this.emit('alert',foe,{foe});
        }
    }

    /** Get set to strike. The pause varies, so the red ! alone never gives the timing away. */
    aim(foe, pos, pause = [1,2.1]) {
        foe.state = 'shake'; foe.t = foe.span = foe.def.shake*this.range(pause);
        this.track(foe,pos);
    }

    /** Keep facing the cat. The heading is only fixed once the strike starts. */
    track(foe, pos) {
        foe.yaw = toward(foe,pos);
        const d = gap(foe,pos);
        const [extra,limit] = {combo:[.55,2.8], charge:[3.2,12], leaps:[1.2,6], throw:[9,9]}[foe.move] ?? [1.1,6];
        foe.reach = RADIAL[foe.move]?.reach ?? Math.min(limit,d+extra);
    }

    recover(foe, time, wall = false) {
        foe.height = 0;
        if (foe.slipped) time = Math.max(time,2.3);
        foe.slipped = false;
        if (time > 0 && this.inPuddle(foe)) { time *= 1.4; this.emit('slip',foe); }
        foe.state = time > 0 ? 'open' : 'stalk';
        foe.t = time;
        foe.wait = this.range(foe.def.idle)*(foe.angry ? .6 : 1);
        if (time > 0) this.emit('open',foe,{wall});
    }

    stalk(foe, dt, pos) {
        foe.wait -= dt;
        const d = gap(foe,pos), near = foe.def.armored ? 3 : 2.1;
        let a = toward(foe,pos), want = near;
        const partner = foe.kind === 'twin' && this.foes.find(f => f !== foe && f.kind === 'twin' && f.hp > 0);
        let vx, vz;
        if (partner && foe.twin) {
            // The second twin keeps to the far side of the cat.
            const b = toward(partner,pos);
            const goal = {x:pos.x+Math.sin(b)*near, z:pos.z+Math.cos(b)*near};
            contain(goal,ARENA-.5);
            const g = gap(foe,goal);
            const s = Math.min(1,g)*1.35;
            vx = Math.sin(toward(foe,goal))*s; vz = Math.cos(toward(foe,goal))*s;
        } else {
            const pull = Math.max(-1,Math.min(1,(d-want)*1.4));
            vx = Math.sin(a)*pull+Math.cos(a)*foe.side*.62;
            vz = Math.cos(a)*pull-Math.sin(a)*foe.side*.62;
        }
        const speed = foe.boast > 0 ? 0 : foe.def.speed;
        foe.x += vx*speed*dt; foe.z += vz*speed*dt;
        foe.yaw = a;
        if (Math.hypot(foe.x,foe.z) > ARENA-.5) foe.side *= -1;
        if (foe.wait > 0 || d > 4.6) return;
        // Leave a gap between attackers unless they are a pair working together.
        const busy = this.foes.some(f => f !== foe && f.hp > 0 && f !== partner && ['windup','shake','strike'].includes(f.state));
        if (busy) { foe.wait = .5; return; }
        if (partner && foe.twin) { foe.wait = .3; return; }
        this.begin(foe);
        if (partner && partner.state === 'stalk') {
            this.begin(partner);
            partner.t += .38;
        }
    }

    updateFoe(foe, dt, pos) {
        foe.guard = Math.max(0,foe.guard-dt);
        foe.flat = Math.max(0,foe.flat-dt);
        foe.boast = Math.max(0,foe.boast-dt);
        foe.x += foe.pushX*dt; foe.z += foe.pushZ*dt;
        const fade = Math.exp(-9*dt);
        foe.pushX *= fade; foe.pushZ *= fade;
        if (foe.state === 'ko') { foe.t += dt; contain(foe,ARENA-.35); return; }
        if (foe.state === 'enter') {
            foe.t += dt;
            foe.height = Math.max(0,1.6*(1-(foe.t/.7)**2));
            if (foe.t > .7 && this.phase === 'fight') foe.state = 'stalk';
            return;
        }
        if (foe.state === 'stalk') this.stalk(foe,dt,pos);
        else {
            foe.t -= dt;
            if (foe.state === 'windup') {
                foe.yaw = toward(foe,pos);
                // Close in before a tail sweep.
                if (foe.move === 'spin' && gap(foe,pos) > 1.1) { foe.x += Math.sin(foe.yaw)*2.8*dt; foe.z += Math.cos(foe.yaw)*2.8*dt; }
            }
            if (foe.state === 'shake') {
                this.track(foe,pos);
                if (foe.move === 'slam') foe.height = .95*Math.sin(Math.PI*(1-Math.max(0,foe.t)/foe.span));
            }
            if (foe.state === 'strike') this.lunge(foe,dt,pos);
            else if (foe.t <= 0) {
                if (foe.state === 'vanish') {
                    const behind = {x:pos.x-Math.sin(this.yaw)*1.7, z:pos.z-Math.cos(this.yaw)*1.7};
                    contain(behind,ARENA-.5);
                    // Pinned against the barricade there is no room behind. Use the open side.
                    if (gap(behind,pos) < 1) { behind.x = pos.x*.55; behind.z = pos.z*.55; }
                    foe.x = behind.x; foe.z = behind.z;
                    foe.hidden = false;
                    foe.state = 'windup'; foe.t = .4;
                    this.emit('smoke',foe); this.emit('alert',foe,{foe});
                } else if (foe.state === 'windup') { this.aim(foe,pos); this.emit(foe.bluff ? 'bluff' : 'shake',foe); }
                else if (foe.state === 'shake' && foe.bluff) {
                    // The real strike follows right behind the fake one.
                    foe.bluff = false;
                    this.aim(foe,pos,[.8,1.5]);
                    this.emit('shake',foe);
                } else if (foe.state === 'shake') {
                    foe.state = 'strike'; foe.travel = foe.reach; foe.landed = false; foe.height = 0;
                    this.emit('lunge',foe,{move:foe.move});
                } else { foe.state = 'stalk'; foe.guard = foe.def.armored ? 0 : .5; }
            }
        }
        if (contain(foe,ARENA-.45) && foe.state === 'strike') {
            if (foe.move === 'charge') {
                foe.combo = 0;
                this.emit('crash',foe);
                this.recover(foe,3,true);
            } else foe.travel = 0;
        }
    }

    /** Sweeps, slams and thrown stars. The rat stays put while the attack travels. */
    spread(foe, dt, pos) {
        const radial = RADIAL[foe.move];
        foe.travel -= Math.min(foe.travel,(radial?.pace ?? foe.def.pace)*dt);
        const gone = foe.reach-foe.travel;
        const touching = radial ? Math.abs(gap(foe,pos)-gone) < .3
            : gap({x:foe.x+Math.sin(foe.yaw)*gone,z:foe.z+Math.cos(foe.yaw)*gone},pos) < .45;
        if (touching && !foe.landed && !foe.slipped && this.hurt(pos,foe)) { foe.landed = true; foe.combo = 0; }
    }

    lunge(foe, dt, pos) {
        if (RADIAL[foe.move] || foe.move === 'throw') this.spread(foe,dt,pos);
        else this.rush(foe,dt,pos);
        if (foe.travel > .001) return;
        if (foe.combo > 0) {
            foe.combo--;
            foe.height = 0;
            this.aim(foe,pos,[.7,1.7]);
            this.emit('shake',foe);
        } else if (foe.def.armored || foe.move === 'charge') this.recover(foe,0);
        else this.recover(foe,foe.landed ? foe.def.open*.6 : foe.def.open);
    }

    rush(foe, dt, pos) {
        const step = Math.min(foe.travel,foe.def.pace*(foe.move === 'charge' ? 1.05 : 1)*dt);
        foe.x += Math.sin(foe.yaw)*step; foe.z += Math.cos(foe.yaw)*step;
        foe.travel -= step;
        const hop = {combo:.08, charge:0, leaps:.95}[foe.move] ?? .5;
        foe.height = hop*Math.sin(Math.PI*(1-foe.travel/foe.reach));
        if (!foe.landed && !foe.slipped && gap(foe,pos) < TOUCH && this.hurt(pos,foe)) {
            foe.landed = true;
            foe.combo = 0;
            foe.travel = Math.min(foe.travel,.3);
        }
    }

    // --- arena events ----------------------------------------------------

    blast(x, z, radius, pos) {
        const at = {x,z};
        if (gap(at,pos) < radius) this.hurt(pos,at);
        for (const foe of this.foes) {
            if (foe.hp <= 0 || foe.hidden || gap(at,foe) >= radius || foe.state === 'enter') continue;
            foe.combo = 0; foe.bluff = false;
            if (foe.state !== 'open') this.recover(foe,1.7);
            foe.flat = 1.1;
            this.emit('crushed',foe,{kind:foe.kind});
            this.strike(foe,CRUSH,at);
        }
    }

    updateHazard(dt, pos) {
        const hazard = this.hazard;
        if (!hazard) return;
        hazard.t += dt;
        const {type,items} = hazard;
        if (type === 'rogue') {
            if (hazard.t > 3 && !hazard.done) {
                hazard.done = true;
                this.addFoe('rogue',toward({x:0,z:0},pos)+Math.PI*.6);
                this.emit('rogue',pos);
            }
            return;
        }
        if (['crates','cheese','barricade'].includes(type) && hazard.t >= hazard.next) {
            hazard.next = hazard.t+(type === 'barricade' ? 4.4 : 3.1);
            const a = this.random()*Math.PI*2, r = this.random()*1.5;
            const item = {t:0, x:pos.x+Math.sin(a)*r, z:pos.z+Math.cos(a)*r, landed:false};
            if (type === 'barricade') {
                item.angle = toward({x:0,z:0},pos)+(this.random()-.5)*.5;
                item.x = Math.sin(item.angle)*(ARENA-1.05); item.z = Math.cos(item.angle)*(ARENA-1.05);
                item.fall = 1.5;
                this.emit('creak',item);
            } else {
                contain(item,ARENA-.7);
                item.fall = type === 'crates' ? 1.25 : 1.05;
                item.from = this.random()*Math.PI*2;
            }
            items.push(item);
        }
        for (const item of items) {
            if (type === 'puddles') continue;
            item.t += dt;
            if (!item.landed && item.t >= item.fall) {
                item.landed = true;
                this.emit(type,item);
                if (type === 'cheese') {
                    if (gap(item,pos) < .5 && this.safe <= 0) { this.catSlow = 1.4; this.emit('splat',pos); }
                } else this.blast(item.x,item.z,type === 'crates' ? .85 : 1.15,pos);
            }
            if (type === 'cheese' && item.landed && !item.eaten && item.t > item.fall+.45 && gap(item,pos) < .6
                && this.hearts < MAX_HEARTS && hazard.snacks < 2) {
                item.eaten = true;
                hazard.snacks++; this.hearts++;
                this.emit('snack',pos);
            }
        }
        const life = {crates:2.2, cheese:9, barricade:3}[type];
        if (life) hazard.items = items.filter(item => !item.eaten && item.t < item.fall+life);
    }

    // --- frame ------------------------------------------------------------

    update(dt, pos) {
        this.last = pos;
        this.phaseTime += dt;
        if (this.phase === 'fight') this.elapsed += dt;
        for (const key of ['queued','cool','swipeCool','safe','counter','riposte','catSlow']) this[key] = Math.max(0,this[key]-dt);
        if ((this.rest -= dt) <= 0) this.stamina = Math.min(STAMINA,this.stamina+REGEN*dt);
        if (this.stamina >= SECOND_WIND) this.winded = false;
        if (this.phase === 'enter' && this.phaseTime >= 2.6) { this.phase = 'fight'; this.phaseTime = 0; this.emit('bell',pos); }
        if (this.step) {
            const t = Math.min(dt,this.step.t);
            pos.x += this.step.x*t; pos.z += this.step.z*t;
            if ((this.step.t -= dt) <= 0 || this.act) this.step = null;
        }
        this.moveCat(dt,pos);
        for (const foe of [...this.foes]) {
            // Opponents stand down once the bout is decided.
            if ((this.phase === 'lost' || this.phase === 'cleared') && foe.state !== 'ko') { foe.height *= Math.exp(-8*dt); continue; }
            this.updateFoe(foe,dt,pos);
        }
        if (this.phase === 'fight') {
            this.updateHazard(dt,pos);
            this.separate(pos);
            if (this.queued > 0 && this.pounceTarget(pos)) this.pounce(pos);
        }
        contain(pos,ARENA-.35);
        if (this.phase === 'fight' && this.rivals.every(f => f.hp <= 0)) this.clearRound(pos);
    }

    separate(pos) {
        for (const foe of this.foes) {
            if (foe.hp <= 0 || foe.hidden || foe.state === 'strike' || this.act) continue;
            const d = gap(foe,pos), room = .5;
            if (d >= room) continue;
            const a = d > .001 ? toward(foe,pos) : 0;
            pos.x += Math.sin(a)*(room-d)*.5; pos.z += Math.cos(a)*(room-d)*.5;
            foe.x -= Math.sin(a)*(room-d)*.5; foe.z -= Math.cos(a)*(room-d)*.5;
        }
    }

    clearRound(pos) {
        this.kos++;
        this.phase = 'cleared';
        this.phaseTime = 0;
        this.slow = .7;
        if (this.round === REQUIRED_ROUNDS) this.beatChampion = true;
        else {
            this.tournamentHits = this.hits;
            this.hearts = Math.min(MAX_HEARTS,this.hearts+1);
        }
        this.emit('cleared',pos);
    }
}
