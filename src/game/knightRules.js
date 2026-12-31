import {MAX_HEARTS} from './fightRules.js';
import {RoyalDuel} from './throneRules.js';
import {isSkillQteMarkerInZone} from '../systems/skillQteRound.js';

// The Royal Mechanical Knight without a scene. Claws do nothing against it, so the cat uses its own weapons: it lures a foot onto
// a powder barrel, kicks the missiles back into the launcher, and climbs up to the core when the machine has overheated.
// Hearts, stamina and dodges are those of every other fight.

/** What has to break, in this order. */
export const PARTS = [{id:'leg',hp:3},{id:'arm',hp:3},{id:'core',hp:3}];
/** What it does while a part still works. The first move always shows the trick. 'heat' is the pause in which it can be climbed. */
export const ORDERS = {leg:['stomp','tail','stomp','vacuum'],arm:['volley','tail','volley','vacuum'],core:['laser','tail','heat','vacuum','laser','heat']};
const PLAN = {at:-5.4,stages:[{},{},{}],def:{hp:1,speed:1.25,size:1,idle:[.35,.7],moves:['stomp'],jabs:[0,0],windup:.5,shake:.5,pace:1,open:4.8,room:1.7,near:3.9,halo:2.1,armored:true}};
export const MISSILE = {hp:1,speed:0,size:.2,idle:[1,1],moves:['dash'],jabs:[0,0],windup:.4,shake:.64,pace:7.4,open:0,touch:.5,room:.1};
/** Behind this line the floor has fallen in. */
const EDGE = -6.1, PACES = {x:1.6,back:-5.4,front:4.6};
/** How far it comes into the hall, by part. Without a leg it goes back to the hole and stays there, and the floor belongs to the cat. */
export const FRONT = [4.6,-.6,-3.2];
/** Squires who carry the powder away: their pace on the way in and with a keg on the back, and where they leave. */
const THIEF = {run:3.1,haul:1.7,lift:.55,reach:1.65,pause:4.6}, DOOR = 10.1;
export const STOMP = {foot:1,reach:4.1,pace:5.2,range:5.4};
export const SWEEPS = {tail:{half:1.75,pace:3,reach:6.4,passes:1},laser:{half:1.05,pace:1.55,reach:16,passes:2}};
/** The stream of the vacuum cleaner: half its width, how far it reaches and how hard it pulls. */
export const STREAM = {wide:1.2,reach:9.5,pull:2.7,bite:2.2};
export const BAIT = 1.25, KICK = 1.5;
const BLAST = 1.5, ACTIVE = .2;
/** The first time a trick is needed the hall holds its breath: how slowly it goes on, and how long before the blow that begins. */
const LESSON = {pace:.05,dodge:.12,kick:KICK-.1};
export const SPOTS = [[-2.7,1.6],[2.8,3.4],[-2.6,5.6],[2.7,7.6],[2.8,-.4],[-2.8,8.6]];
const far = (a,b) => Math.hypot(a.x-b.x,a.z-b.z), toward = (a,b) => Math.atan2(b.x-a.x,b.z-a.z), clamp = (v,a,b) => Math.max(a,Math.min(b,v)), wrap = a => Math.atan2(Math.sin(a),Math.cos(a));

/** The bar that everybody knows from the yard. The marker runs to and fro, and a press inside the zone counts. */
export class Check {
    /** `gentle` never fails: a miss is only counted. */
    constructor({rounds = 1,speed = .8,width = .2,time = 5,gentle = false} = {},random = Math.random) {
        Object.assign(this,{rounds,speed,time,gentle,random,left:time,hits:0,misses:0,pause:0,result:null}); this.bar = {qteMarker:0,qteDirection:1,qteRoundZoneWidth:width,qteZoneStart:.5-width/2};
    }
    update(dt) {
        if (this.result) return; if (this.pause > 0) { this.pause -= dt; return; }
        const {bar} = this; bar.qteMarker += bar.qteDirection*this.speed*(1+.12*this.hits)*dt;
        if (bar.qteMarker >= 1) { bar.qteMarker = 1; bar.qteDirection = -1; } else if (bar.qteMarker <= 0) { bar.qteMarker = 0; bar.qteDirection = 1; }
        if ((this.left -= dt) <= 0) this.miss();
    }
    miss() { this.misses++; this.left = this.time; this.pause = .35; if (!this.gentle) this.result = 'miss'; }
    /** 'hit', 'miss', or null when the press does not count. */
    press() {
        if (this.result || this.pause > 0) return null; if (!isSkillQteMarkerInZone(this.bar)) { this.miss(); return 'miss'; }
        this.hits++; this.left = this.time; this.pause = .3; this.bar.qteZoneStart = .22+this.random()*(.6-this.bar.qteRoundZoneWidth);
        if (this.hits >= this.rounds) this.result = 'hit'; return 'hit';
    }
}

export class KnightDuel extends RoyalDuel {
    /** `part` is the first one that still works, for a cat that tries again. */
    constructor(cat,random = Math.random,part = 0,learnt = new Set()) {
        super(cat,random,'knight',PLAN); Object.assign(this,{part,stage:part,parts:PARTS.map((p,i) => ({...p,def:{hp:p.hp},hp:i < part ? 0 : p.hp})),barrels:[],nextBarrel:0,turn:0,kick:0,check:null,learnt,lesson:'',thieves:[],raidClock:1.6});
        Object.assign(this.main,{sweep:0,side:1,mark:null,gone:0,reach:1,travel:1}); if (!part) for (const i of [0,1,4]) this.place(SPOTS[i],1);
    }
    /** The three bars on the screen. */
    get rivals() { return this.parts; }
    get missiles() { return this.foes.filter(f => f.kind === 'missile'); }
    get aimAt() { return this.parts[this.part]?.id ?? 'core'; }
    /** Hurries a little as soon as something is broken off. */
    get hurry() { const p = this.parts[this.part]; return p ? 1+.1*(p.def.hp-p.hp) : 1; }
    contain(p) {
        const {x,z} = p;
        if (p.kind === 'knight') { p.x = clamp(x,-PACES.x,PACES.x); p.z = clamp(z,PACES.back,PACES.front); return p.x !== x || p.z !== z; }
        const moved = super.contain(p), deep = p.z; p.z = Math.max(EDGE,deep); return moved || deep < EDGE;
    }
    /** The cat looks at the machine. What can be pounced on is only the open core. */
    nearest(pos,range,test = () => true) { const {main} = this; return main.state !== 'enter' && far(pos,main) < range && test(main) ? main : null; }
    steer(pos,old) { return this.main.state === 'open' ? super.steer(pos,old) : 0; }
    radial() { return undefined; }
    get baited() { const {main} = this; return main.move === 'stomp' && !!main.mark && this.barrels.some(b => b.t > .5 && far(b,main.mark) < BAIT); }

    // --- what the cat is told ---
    /** The keg next to the cat, or the nearest one it could go to. */
    keg(pos,range = Infinity) { return this.barrels.filter(b => b.t > .5 && !b.by && far(b,pos) < range).sort((a,b) => far(a,pos)-far(b,pos))[0] ?? null; }
    /** How often it still strikes before it overheats. */
    get strikes() { const order = ORDERS.core, now = ['windup','shake','strike'].includes(this.main.state) ? 1 : 0; let n = 0; while (order[(this.turn+n)%order.length] !== 'heat') n++; return n+now; }
    /** What to do at this very moment: the `id` of a sentence, `cue` when a key has to be pressed right now, and `hot` when it is urgent. */
    hint(pos) {
        const foe = this.main, {move,state} = foe, busy = state === 'shake' || state === 'strike', late = this.impact(foe,pos);
        if (move === 'vacuum' && (state === 'windup' || state === 'strike') && this.drawn(foe,pos)) return {id:'vacuum',hot:true};
        if (busy && (move === 'tail' || move === 'laser') && late < 1.2) return {id:move,hot:true,cue:late < .2 ? 'dodge' : ''};
        if (this.aimAt === 'leg') {
            const near = this.keg(pos,BAIT-.1), loot = this.thieves.filter(f => f.state !== 'ko' && f.state !== 'home');
            if (state === 'shake' && foe.bluff && near) return {id:'bluff',hot:true};
            if (state === 'shake' && move === 'stomp' && this.baited) return late < .2 ? {id:'now',hot:true,cue:'dodge'} : {id:'still',hot:true};
            if (loot.some(f => far(f,pos) < THIEF.reach)) return {id:'thief',hot:true,cue:'kick'};
            return {id:loot.some(f => f.state === 'out') || loot.length && !near ? 'thief' : near ? 'wait' : 'go'};
        }
        if (this.aimAt === 'arm') {
            if (this.missiles.some(m => m.state === 'strike' && far(m,pos) < KICK+.15)) return {id:'kick',hot:true,cue:'kick'};
            return {id:this.missiles.length || move === 'volley' && state !== 'stalk' ? 'volley' : 'arm'};
        }
        if (state === 'open') return {id:'open',hot:true};
        return {id:'heat',n:this.strikes};
    }
    /** Until a trick has worked once, time nearly stops at the moment for it. */
    teach(pos) {
        const {main} = this; this.lesson = ''; if (this.phase !== 'fight' || this.act || this.check || this.safe > 0) return;
        if (!this.learnt.has('dodge') && this.baited && main.state === 'shake' && this.impact(main,pos) <= LESSON.dodge) { this.lesson = 'dodge'; this.stamina = Math.max(1,this.stamina); this.cool = 0; }
        else if (!this.learnt.has('kick') && this.missiles.some(m => m.state === 'strike' && far(m,pos) < LESSON.kick)) { this.lesson = 'kick'; this.swipeCool = 0; }
    }
    scale(dt) { return this.freeze <= 0 && this.lesson ? dt*LESSON.pace : super.scale(dt); }

    // --- what the cat does ---
    swipe(pos) {
        if (this.phase !== 'fight' || this.act || this.swipeCool > 0 || this.check) return false;
        this.swipeCool = .36; this.kick = ACTIVE; const shot = this.missiles.filter(m => m.state === 'strike' || m.state === 'shake').sort((a,b) => far(a,pos)-far(b,pos))[0], near = shot && far(shot,pos) < 3.5 ? shot : null;
        this.yaw = near ? toward(pos,near) : this.yaw; this.emit('swipe',pos,{yaw:this.yaw}); this.deflect(pos);
        const thief = this.thieves.filter(f => f.state !== 'ko' && far(f,pos) < THIEF.reach+.3*this.assist).sort((a,b) => far(a,pos)-far(b,pos))[0]; if (thief) { this.yaw = toward(pos,thief); this.fell(thief,pos); return true; }
        if (!near && far(pos,this.main) < 2.5) this.emit('clang',this.main);
        return true;
    }
    /** Whatever flies into the kick flies back to where it came from. */
    deflect(pos) {
        if (this.kick <= 0) return;
        for (const m of this.missiles) if ((m.state === 'strike' || m.state === 'shake') && far(m,pos) < (m.state === 'strike' ? KICK+.4*this.assist : 1)) { m.state = 'back'; m.t = 0; m.height = .35; this.safe = Math.max(this.safe,.3); this.freeze = .06; this.learnt.add('kick'); this.lesson = ''; this.emit('return',m); }
    }
    /** The pounce has reached the core. The bar decides about the rest. */
    strike(foe,damage,from) {
        if (foe !== this.main) return;
        const n = 3-this.parts[2].hp; foe.state = 'held'; this.counter = 0; this.check = new Check({speed:.8+.15*n,width:.2+.05*this.assist},this.random); this.emit('climb',from);
    }
    press() { const answer = this.check?.press() ?? null; if (answer) this.emit(answer === 'hit' ? 'grip' : 'slip',this.cat); return answer; }
    settle(pos) {
        const good = this.check.result === 'hit', foe = this.main, a = toward(foe,pos); this.check = null; this.safe = 1.5;
        // It shakes the cat off either way.
        this.act = {type:'knock',t:0,len:.45,dist:2.4,dx:Math.sin(a),dz:Math.cos(a)}; foe.state = 'stalk'; foe.wait = .9;
        if (good) this.damage('core',foe); else { this.turn = Math.max(0,this.turn-2); this.emit('hot',pos); }
    }
    damage(id,at) {
        const p = this.parts[this.part]; if (!p || p.id !== id || p.hp <= 0) return;
        p.hp--; this.freeze = .12; this.emit('part',at,{id,left:p.hp}); const foe = this.main; foe.mark = null;
        // Once bitten: the King sends for his squires.
        if (id === 'leg' && p.hp === p.def.hp-1) { this.raidClock = 1.6; this.emit('raid',foe); }
        if (p.hp) { foe.state = 'reel'; foe.t = 1.1; return; }
        this.part++; this.stage = Math.min(2,this.part); this.turn = 0; this.barrels = []; for (const f of this.thieves) this.emit('smoke',f); this.thieves = []; this.foes = [foe]; foe.state = 'reel'; foe.t = 2.4; this.slow = .9;
        if (this.part < 3) this.hearts = Math.min(MAX_HEARTS,this.hearts+1);
        this.emit('break',at,{id});
    }

    // --- barrels ---
    place([x,z],t = 0) { const b = {x,z,t}; this.barrels.push(b); return b; }
    stock(dt,pos) {
        for (const b of this.barrels) { b.t += dt; if (b.by) continue; const d = far(b,pos); if (b.t > .5 && d < .6 && !this.act) { const a = d > .01 ? toward(b,pos) : 0; pos.x = b.x+Math.sin(a)*.6; pos.z = b.z+Math.cos(a)*.6; } }
        if (this.part || this.barrels.length > 2 || (this.nextBarrel -= dt) > 0) return;
        const free = SPOTS.filter(([x,z]) => !this.barrels.some(b => b.x === x && b.z === z) && far({x,z},pos) > 1.6 && far({x,z},this.main) > 2.2); if (!free.length) return;
        this.nextBarrel = 2.2; this.emit('barrel',this.place(free[Math.floor(this.random()*free.length)]));
    }
    /** A squire goes down, and what he carried stands where he was. */
    fell(f,from) { const a = toward(from,f); Object.assign(f,{state:'ko',t:0,pushX:Math.sin(a)*4.5,pushZ:Math.cos(a)*4.5}); if (f.goal?.by === f) { f.goal.by = null; this.contain(f.goal); } f.goal = null; this.freeze = .05; this.emit('thief',f); }
    /** After the first hit they come through the doors, two at a time, and take the keg that is furthest from the cat. */
    raid(dt,pos) {
        if (this.part || this.parts[0].hp === this.parts[0].def.hp) return;
        if ((this.raidClock -= dt) <= 0 && this.thieves.length < 2) {
            const goal = this.barrels.filter(b => b.t > .5 && !b.by && !this.thieves.some(f => f.goal === b)).sort((a,b) => far(b,pos)-far(a,pos))[0];
            if (goal) { const slot = this.thieves.some(f => f.slot === 0) ? 1 : 0; this.thieves.push({slot,x:slot ? 1.3 : -1.3,z:DOOR,yaw:Math.PI,state:'in',t:0,goal,pushX:0,pushZ:0}); this.raidClock = THIEF.pause; this.emit('raider',this.thieves.at(-1)); }
        }
        const go = (f,to,v) => { const d = far(f,to); if (d > .01) { f.yaw = toward(f,to); const s = Math.min(d,v*dt); f.x += Math.sin(f.yaw)*s; f.z += Math.cos(f.yaw)*s; } return d; }, door = f => ({x:f.slot ? 1.3 : -1.3,z:DOOR});
        for (const f of this.thieves) {
            f.t += dt;
            if (f.state === 'ko') { f.x += f.pushX*dt; f.z += f.pushZ*dt; f.pushX *= Math.exp(-5*dt); f.pushZ *= Math.exp(-5*dt); continue; }
            if (f.goal && !this.barrels.includes(f.goal)) { f.goal = null; f.state = 'home'; }
            if (f.state === 'in') { if (go(f,f.goal,THIEF.run) < .5) { f.state = 'lift'; f.t = 0; } }
            else if (f.state === 'lift') { if (f.t > THIEF.lift) { f.state = 'out'; f.goal.by = f; } }
            else if (go(f,door(f),f.state === 'out' ? THIEF.haul : THIEF.run) < .1) { if (f.goal) { this.barrels = this.barrels.filter(b => b !== f.goal); this.nextBarrel = Math.max(this.nextBarrel,1.5); this.emit('stolen',f); } f.state = 'away'; }
            if (f.state === 'out') { f.goal.x = f.x; f.goal.z = f.z; }
        }
        this.thieves = this.thieves.filter(f => f.state !== 'away' && !(f.state === 'ko' && f.t > .9));
    }
    blast(b,pos) {
        for (const f of this.thieves) if (f.state !== 'ko' && far(f,b) < BLAST) this.fell(f,b); this.barrels = this.barrels.filter(o => o !== b); this.nextBarrel = 2.4; this.emit('boom',b,{big:true}); if (far(b,pos) < BLAST) this.hurt(pos,b);
    }

    // --- the machine ---
    updateFoe(foe,dt,pos) { if (foe.kind === 'missile') this.updateMissile(foe,dt,pos); else this.updateKnight(foe,dt,pos); }
    face(foe,pos,dt,rate) { const off = wrap(toward(foe,pos)-foe.yaw); foe.yaw += clamp(off,-rate*dt,rate*dt); return Math.abs(off); }
    /** `instead` takes the place of a move that would not reach the cat. */
    begin(foe,instead = '') {
        const order = ORDERS[this.aimAt], planned = order[this.turn++%order.length], move = instead || planned; Object.assign(foe,{move,slipped:false,landed:false,bluff:false,gone:0,mark:null});
        if (move === 'heat') { foe.state = 'open'; foe.t = foe.def.open; this.emit('heat',foe); return; }
        foe.state = 'windup'; foe.t = foe.span = {stomp:.45,tail:.5,volley:.5,vacuum:.6,laser:.65}[move]/this.hurry; this.emit('alert',foe,{foe,move});
    }
    finish(foe) { foe.state = 'stalk'; foe.wait = this.range(foe.def.idle)/this.hurry; foe.mark = null; }
    updateKnight(foe,dt,pos) {
        const {move} = foe;
        if (foe.state === 'enter') { if (this.phase === 'fight') { foe.state = 'stalk'; foe.wait = .5; } return; }
        if (foe.state === 'stalk') {
            const off = this.face(foe,pos,dt,1.7), d = far(foe,pos), slow = this.part ? .6 : 1; const front = FRONT[Math.min(2,this.part)]; foe.wait -= dt; foe.walk = 0;
            if (foe.z > front+.05) { foe.z = Math.max(front,foe.z-1.7*dt); foe.x *= Math.exp(-dt); foe.walk = .8; if (foe.z > front+.8) return; }
            else if (d > foe.def.near && (!this.part || foe.z < front-.05 || Math.cos(foe.yaw) < 0)) { foe.x += Math.sin(foe.yaw)*foe.def.speed*slow*dt; foe.z += Math.cos(foe.yaw)*foe.def.speed*slow*dt; foe.z = Math.min(foe.z,Math.max(front,PACES.back)); foe.walk = slow; this.contain(foe); }
            const order = ORDERS[this.aimAt], next = order[this.turn%order.length];
            // A foot does not reach across the hall. It comes closer first, and after a while it does something else.
            if (foe.wait <= 0 && off < .45) { if (d < {stomp:STOMP.range,tail:SWEEPS.tail.reach}[next] || !['stomp','tail'].includes(next)) this.begin(foe); else if (this.part === 2) this.begin(foe,'laser'); else if (foe.wait < -2.5) { this.turn = order.length-1; this.begin(foe); } }
            return;
        }
        if (foe.state === 'held') return;
        foe.t -= dt;
        if (foe.state === 'open') { if (foe.t <= 0) { this.finish(foe); this.emit('cool',foe); } return; }
        if (foe.state === 'reel') { if (foe.t <= 0) this.finish(foe); return; }
        if (foe.state === 'windup') {
            this.face(foe,pos,dt,1.5); if (foe.t > 0) return;
            if (move === 'volley') { foe.state = 'strike'; foe.t = 4.1; foe.shots = 0; foe.clock = 0; return; }
            if (move === 'vacuum') { foe.state = 'strike'; foe.t = 2.7; this.emit('vacuum',foe); return; }
            foe.state = 'shake'; foe.side = this.random() < .5 ? -1 : 1; foe.pass = 0; foe.sweep = -foe.side*(SWEEPS[move]?.half ?? 0); foe.t = foe.span = {stomp:1.05,tail:.5,laser:.6}[move]/this.hurry; if (move === 'stomp') { foe.bluff = this.parts[0].hp === 1; foe.raised = false; this.follow(foe,pos); } this.emit(foe.bluff ? 'bluff' : 'shake',foe,{move}); return;
        }
        if (foe.state === 'shake') {
            // The shadow of the foot stays with the cat until it is too late to change its mind.
            if (move === 'stomp' && (foe.bluff || foe.t > .34)) this.follow(foe,pos);
            if (foe.t > 0) return;
            // On its last screw it has learnt something: the first time the foot stops in the air.
            if (foe.bluff) { foe.bluff = false; foe.raised = true; foe.t = foe.span = this.range([.75,1.15]); this.emit('shake',foe,{move}); return; }
            foe.state = 'strike'; foe.gone = 0; if (move === 'stomp') this.stomp(foe,pos); else this.emit('lunge',foe,{move}); return;
        }
        if (move === 'stomp') this.wave(foe,dt,pos); else if (move === 'vacuum') this.inhale(foe,dt,pos); else if (move === 'volley') this.volley(foe,dt,pos); else this.sweep(foe,dt,pos);
    }
    follow(foe,pos) { const d = Math.min(far(foe,pos),STOMP.range), a = toward(foe,pos); foe.mark = {x:foe.x+Math.sin(a)*d,z:foe.z+Math.cos(a)*d}; }
    stomp(foe,pos) {
        const {mark} = foe, hit = this.barrels.find(b => b.t > .5 && far(b,mark) < BAIT); this.emit('stomp',mark,{hit:!!hit}); for (const f of this.thieves) if (f.state !== 'ko' && far(f,mark) < STOMP.foot) this.fell(f,foe);
        if (!foe.slipped && far(mark,pos) < STOMP.foot && this.hurt(pos,mark)) foe.landed = true;
        if (hit) { if (foe.slipped) this.learnt.add('dodge'); this.blast(hit,pos); this.damage('leg',hit); }
    }
    wave(foe,dt,pos) {
        foe.gone += STOMP.pace*dt; if (!foe.landed && !foe.slipped && foe.gone > STOMP.foot*.6 && Math.abs(far(foe.mark,pos)-foe.gone) < .26 && this.hurt(pos,foe.mark)) foe.landed = true;
        if (foe.gone >= STOMP.reach) this.finish(foe);
    }
    /** How far the cat is ahead of the sweep, as an angle. */
    ahead(foe,pos) { return wrap(toward(foe,pos)-foe.yaw-foe.sweep)*foe.side*(foe.pass%2 ? -1 : 1); }
    sweep(foe,dt,pos) {
        const s = SWEEPS[foe.move], way = foe.side*(foe.pass%2 ? -1 : 1), pace = s.pace*this.hurry*(1+.3*foe.pass), before = this.ahead(foe,pos), d = far(foe,pos); foe.sweep += way*pace*dt;
        if (!foe.landed && !foe.slipped && d < s.reach && before > -.06 && before-pace*dt < .1+.12/Math.max(1,d) && this.hurt(pos,foe)) foe.landed = true;
        if (Math.abs(foe.sweep) < s.half || Math.sign(foe.sweep) !== way) return;
        if (++foe.pass >= s.passes) { this.finish(foe); return; }
        foe.slipped = foe.landed = false; foe.state = 'shake'; foe.t = foe.span = .4; this.emit('shake',foe,{move:foe.move});
    }
    /** Is somebody standing in the stream? */
    drawn(foe,pos) { const dx = pos.x-foe.x, dz = pos.z-foe.z, s = Math.sin(foe.yaw), c = Math.cos(foe.yaw), ahead = dx*s+dz*c; return ahead > 0 && ahead < STREAM.reach && Math.abs(dx*c-dz*s) < STREAM.wide; }
    inhale(foe,dt,pos) {
        this.face(foe,pos,dt,.05); if (foe.t <= 0) { this.finish(foe); return; } if (!this.drawn(foe,pos)) return;
        const a = foe.yaw+Math.PI, pull = STREAM.pull*(.35+.65*Math.min(1,(2.7-foe.t)/1.3))*dt; pos.x += Math.sin(a)*pull; pos.z += Math.cos(a)*pull;
        if (far(foe,pos) < STREAM.bite && this.hurt(pos,foe)) { this.act.dist = 2.6; this.finish(foe); }
    }
    /** Three missiles, one after the other. */
    volley(foe,dt,pos) {
        this.face(foe,pos,dt,.8); foe.clock += dt;
        if (foe.shots < 3 && foe.clock > foe.shots*1.05/this.hurry) { this.launch(foe,pos,foe.shots++); }
        if (foe.shots >= 3 && !this.missiles.length) this.finish(foe);
    }
    launch(foe,pos,i) {
        const m = this.addFoe('missile',0,i,MISSILE), a = toward(pos,foe)+[-.55,.5,0][i], d = clamp(far(pos,foe)-.4,3,4.4), to = {x:pos.x+Math.sin(a)*d,z:pos.z+Math.cos(a)*d,def:MISSILE}; this.contain(to);
        const s = Math.sin(foe.yaw), c = Math.cos(foe.yaw), from = {x:foe.x-c*1.25+s*.7,z:foe.z+s*1.25+c*.7}; Object.assign(m,{x:from.x,z:from.z,from,to:{x:to.x,z:to.z},state:'spawn',t:0,move:'dash',yaw:toward(to,pos),height:2.4}); this.emit('launch',m);
    }
    updateMissile(m,dt,pos) {
        if (m.state === 'gone') { m.t += dt; return; }
        if (m.state === 'spawn') { m.t += dt/.6; const u = Math.min(1,m.t), e = u*u*(3-2*u); m.x = m.from.x+(m.to.x-m.from.x)*e; m.z = m.from.z+(m.to.z-m.from.z)*e; m.height = 2.4*(1-e)+.35*e+1.1*Math.sin(Math.PI*u); m.yaw = toward(m,pos); if (u >= 1) { m.height = .35; this.aim(m,pos,[.95,1.3]); this.emit('lock',m); } return; }
        if (m.state === 'back') {
            const {main} = this, s = Math.sin(main.yaw), c = Math.cos(main.yaw), arm = {x:main.x-c*1.25,z:main.z+s*1.25}, d = far(m,arm); m.yaw = toward(m,arm); const go = Math.min(d,14*dt); m.x += Math.sin(m.yaw)*go; m.z += Math.cos(m.yaw)*go; m.height += (2.3-m.height)*Math.min(1,go/Math.max(.1,d));
            if (d-go < .25) { m.state = 'gone'; m.t = 0; this.emit('boom',m,{high:true}); this.damage('arm',m); } return;
        }
        super.updateFoe(m,dt,pos); if (m.state === 'strike' || m.state === 'shake') m.height = .35;
    }
    recover(foe,time,wall) { if (foe.kind !== 'missile') { super.recover(foe,time,wall); return; } foe.state = 'gone'; foe.t = 0; this.emit('boom',foe); }
    impact(foe,pos) {
        if (foe.slipped || foe.bluff) return Infinity; if (foe.kind === 'missile') return super.impact(foe,pos);
        const {move,state} = foe, aim = state === 'shake', wait = aim ? foe.t : 0; if (!aim && state !== 'strike') return Infinity;
        if (move === 'stomp') { const d = far(foe.mark,pos); return aim && d < STOMP.foot ? wait : d > STOMP.reach || foe.gone > d+.26 || foe.landed ? Infinity : wait+Math.max(0,d-.26-foe.gone)/STOMP.pace; }
        const s = SWEEPS[move]; if (!s || far(foe,pos) > s.reach || foe.landed) return Infinity;
        const left = this.ahead(foe,pos); return left < -.06 ? Infinity : wait+Math.max(0,left-.1)/(s.pace*this.hurry*(1+.3*foe.pass));
    }
    update(dt,pos) {
        if (this.check) { this.phaseTime += dt; this.check.update(dt); if (this.check.result && (this.check.after = (this.check.after ?? 0)+dt) > .5) this.settle(pos); return; }
        this.kick = Math.max(0,this.kick-dt); this.deflect(pos); super.update(dt,pos); this.deflect(pos);
        this.foes = this.foes.filter(f => f.kind !== 'missile' || f.state !== 'gone' || f.t < .1); if (this.phase === 'fight') { this.stock(dt,pos); this.raid(dt,pos); } this.teach(pos);
    }
}
