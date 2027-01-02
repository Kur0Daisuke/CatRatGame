import {Check} from './knightRules.js';

// The Colossus without a scene. Nobody can scratch it from below, so the cat uses what it does: a foot that has stamped into the
// lawn is stuck for a moment, a shell can be struck back into the cannon it came from, and an overheated core can be climbed.
// Hearts, stamina, the closing ring and the counter are those of every other fight (defenseRules.js).

const {sin,cos,max,min,abs,hypot} = Math;
const gap = (a,b) => hypot(a.x-b.x,a.z-b.z),yawTo = (a,b) => Math.atan2(b.x-a.x,b.z-a.z),bend = (a,b) => Math.atan2(sin(b-a),cos(b-a)),clamp = (n,lo,hi) => min(hi,max(lo,n));
const ahead = (p,yaw,d) => ({x:p.x+sin(yaw)*d,z:p.z+cos(yaw)*d}),point = p => ({x:p.x,z:p.z});
/** What has to break, in this order, and what it does until then. The first move always shows the trick. */
export const PARTS = [{id:'legs',hp:3},{id:'guns',hp:5},{id:'core',hp:4}];
export const ORDERS = {legs:['stomp','stomp','beam'],guns:['volley','stomp','volley','beam'],core:['stomp','beam','heat']};
/** Where the feet stand, seen from the middle: left and right in front, left and right behind. */
export const HOME = [[-4.1,4],[4.1,4],[-4.1,-4],[4.1,-4]];
export const STAMP = {r:2.1,tell:1.35,stuck:4.4,lock:12},WAVE = {speed:7.5,far:9.5},BEAM = {tell:1.5,again:1.05,lock:.34,burn:.4,r:1.05},SHELL = {speed:6,back:17,hit:.65,reach:3,every:1.5};
const FOOT = 1.2,ROAM = 3.5,DO = {stomp:'stomp',volley:'volley',beam:'beamStart',heat:'heatUp'};

export class Colossus {
    /** `old` is the one from the step before: it stays where it is, and what is broken stays broken. */
    constructor(game,part,old = null) {
        const {arena} = game.layout; Object.assign(this,{kind:'colossus',seat:-1,game,part,id:PARTS[part].id,hp:PARTS[part].hp,most:PARTS[part].hp,x:old?.x ?? arena.x,z:old?.z ?? arena.z,yaw:old?.yaw ?? yawTo(arena,game.cat),
            broken:old?.broken ?? [part > 0,part > 0,part > 0,false],guns:part > 1 ? [0,0] : [3,2],health:[0,0,0,0].map(() => STAMP.lock),state:'idle',t:old ? 1.4 : 2.4,span:1,turn:0,rays:0,low:0,heat:0,feet:old?.feet ?? null,
            wave:null,beam:null,shells:[],shots:0,lock:null,core:null,check:null,adds:9,slipped:false,held:false,seen:0});
        this.feet ??= HOME.map((_,i) => ({...this.stand(i),y:0,t:0,from:null,to:null}));
    }
    /** Where foot `i` belongs right now. */
    stand(i) { const [x,z] = HOME[i],s = sin(this.yaw),c = cos(this.yaw); return {x:this.x+x*c+z*s,z:this.z-x*s+z*c}; }
    get head() { return ahead(this,this.yaw,3.8); }
    muzzle(g) { const s = g ? 1 : -1,p = ahead(this,this.yaw,3.2); return {x:p.x+cos(this.yaw)*1.75*s,z:p.z-sin(this.yaw)*1.75*s,y:7.4}; }
    get share() { return this.hp/this.most; }
    /** Nobody can open it right now, because it is open already or still falling. */
    get busy() { return ['reel','fallen','stuck','climb','heat','open'].includes(this.state); }
    /** What the arrow points at: something that is open, or the machine itself. */
    get goal() { return this.lock ?? this.core ?? this; }
    /** One short sentence for the board. */
    get hint() {
        if (this.check) return 'climb'; if (this.core) return 'leap'; if (this.lock) return 'tear'; if (this.state === 'heat') return 'hot'; if (this.beam) return 'ray'; if (this.wave || this.state === 'stomp') return this.wave ? 'wave' : 'foot';
        if (this.shells.some(s => !s.back)) return this.id === 'guns' ? 'return' : 'shell'; return {legs:'lure',guns:'guns',core:'warm'}[this.id];
    }

    // --- what it does ---
    start(state,t) { if (state !== 'aim' && state !== 'beam') this.beam = null; this.state = state; this.t = this.span = t; }
    next() {
        const list = ORDERS[this.id],move = list[this.turn++%list.length],{game} = this;
        if (move === 'beam' && (abs(bend(this.yaw,yawTo(this.head,game.cat))) > 1.35 || gap(this.head,game.cat) < 2.5)) { this.stomp(); return; }
        this[DO[move]]();
    }
    /** It lifts the foot that is closest to the cat, and as long as there is a lock left it uses one of those. */
    stomp() {
        const {game} = this,all = [0,1,2,3],whole = this.id === 'legs' ? all.filter(i => !this.broken[i]) : all; this.leg = whole.sort((a,b) => gap(this.stand(a),game.cat)-gap(this.stand(b),game.cat))[0]; this.slipped = false; this.held = false; const p = this.reach(game.cat);
        this.mark = {...p,left:STAMP.tell,span:STAMP.tell,r:STAMP.r,foot:true}; game.strikes.push(this.mark); this.start('stomp',STAMP.tell); this.lift = point(this.feet[this.leg]); game.emit('raise',{...point(this.lift)});
    }
    /** A leg is only so long. */
    reach(p) { const [x,z] = HOME[this.leg],s = sin(this.yaw),c = cos(this.yaw),hip = {x:this.x+x*.5*c+z*.5*s,z:this.z-x*.5*s+z*.5*c},d = gap(hip,p),k = min(1,4.6/(d || 1)); return {x:hip.x+(p.x-hip.x)*k,z:hip.z+(p.z-hip.z)*k}; }
    /** The foot is down. Whoever stands there is flat, and the lawn ripples. */
    land(s) {
        const {game} = this,f = this.feet[this.leg]; Object.assign(f,point(s),{y:0}); game.emit('stamp',{...point(s),r:s.r}); if (gap(s,game.cat) < s.r) game.hurt(s); for (const e of [...game.enemies]) if (!e.boss && gap(e,s) < s.r) game.hit(e,9,{from:s,heavy:true}); if (game.status !== 'play') return;
        if (this.id !== 'legs' || this.hp < this.most) this.wave = {...point(s),r:.6,met:false};
        if (this.id === 'legs' && !this.broken[this.leg]) { this.start('stuck',STAMP.stuck+(this.slipped ? 1.2 : 0)); this.lock = this.open('lock',s,this.health[this.leg],STAMP.lock); } else this.rest(1.1);
    }
    /** Something of it can be reached. The cat treats it like anybody else who is open. */
    open(kind,p,hp,most) { const e = {kind,boss:true,...point(p),id:++this.game.serial,hp,most,state:'open',t:this.t,yaw:this.yaw,hurt:0,cover:0,chips:0,cool:9}; this.game.enemies.push(e); this.game.emit('exposed',{kind,...point(p)}); return e; }
    shut() { for (const e of [this.lock,this.core]) if (e) this.game.enemies = this.game.enemies.filter(o => o !== e); if (this.lock) this.health[this.leg] = max(1,this.lock.hp); this.lock = this.core = null; }
    /** The lock is off. */
    broke(e) { if (e !== this.lock) return; this.lock = null; this.broken[this.leg] = true; this.game.emit('lock',{...point(e),n:this.most-this.hp+1}); this.wound(1); }
    wound(n) { this.hp = max(0,this.hp-n); this.shut(); if (this.hp) this.start('reel',1.5); else { this.wave = this.beam = null; this.shells = []; this.game.strikes = []; this.start('fallen',this.part === 2 ? 1.6 : 2.4); this.game.emit('part',{id:this.id,...point(this)}); } }
    rest(t = 1) { this.start('idle',t*(.85+this.game.random()*.4)); }
    /** A thin red line follows the cat, locks on, and the laser goes exactly there. Once something is broken it fires twice. */
    beamStart() { this.rays = this.hp < this.most ? 2 : 1; this.sight(BEAM.tell); }
    sight(t) { this.beam = {...point(this.game.cat),locked:false}; this.start('aim',t); this.game.emit('charge0',{...this.head}); }
    /** Nothing moves the aim any more. Whoever is still there in this very moment is hit, friend or foe. */
    beaming() {
        const {game,beam} = this; this.start('beam',BEAM.burn); game.emit('ray',point(beam)); if (gap(beam,game.cat) < BEAM.r) game.hurt(beam);
        for (const e of [...game.enemies]) if (!e.boss && gap(e,beam) < BEAM.r) game.hit(e,9,{from:beam,heavy:true});
    }
    volley() { this.shots = this.hp <= 3 ? 3 : 2; this.start('volley',.95); this.game.emit('load',{...this.muzzle(0)}); }
    shoot() {
        const g = this.guns[0] > 0 && (this.guns[1] <= 0 || this.shots%2) ? 0 : 1,m = this.muzzle(g),{game} = this; this.shells.push({...m,g,y0:m.y,far:max(2,gap(m,game.cat)),yaw:yawTo(m,game.cat),back:false,locked:false,gone:0}); this.shots--; game.emit('shell',{...m});
    }
    /** The engines have run too hot: it goes down on its knees, and the tank does the rest. */
    heatUp() { this.start('heat',1.5); this.game.emit('kneel',point(this)); }
    climb() { const n = this.most-this.hp,{game} = this; this.shut(); this.check = new Check({rounds:2,speed:.78+.05*n,width:.21+.06*(game.ease ?? 0),time:4.5},game.random); this.start('climb',99); game.emit('climb',point(this)); }
    /** Any key while the cat hangs on the core. */
    press() {
        const {check,game} = this; if (!check) return false; const a = check.press(); if (!a) return false; if (a === 'miss') { game.emit('slip',point(this)); return true; }
        this.hp--; game.gain(8); game.emit('grip',{...point(this),left:this.hp}); return true;
    }
    thrown() { const {game} = this; this.check = null; game.safe = max(game.safe,1.1); game.push = {yaw:this.yaw+(game.random()-.5),speed:11,left:.45}; game.emit('thrown',point(this)); if (this.hp <= 0) { this.hp = 1; this.wound(1); } else this.start('reel',1.4); }

    // --- the answers of the cat ---
    /** A shell close by goes back to where it came from. */
    parry() {
        const {game} = this,s = this.shells.filter(s => !s.back && gap(s,game.cat) < SHELL.reach).sort((a,b) => gap(a,game.cat)-gap(b,game.cat))[0]; if (!s) return null;
        s.back = true; s.power = game.counter > 0 ? 2 : 1; s.from = {...point(s),y:s.y}; s.gone = 0; if (game.counter > 0) game.counter = 0; game.gain(4); game.emit('returned',{x:s.x,z:s.z,y:s.y,power:s.power}); return s;
    }
    /** Seconds until something of it reaches `p`. The stamping foot is an ordinary circle and counted there. */
    impact(p) {
        let best = Infinity; if (this.check) return best; const {wave,beam} = this;
        if (wave && !wave.met && gap(wave,p) > wave.r && gap(wave,p) < WAVE.far) best = min(best,(gap(wave,p)-wave.r)/WAVE.speed);
        if (beam && this.state === 'aim' && gap(beam,p) < BEAM.r) best = min(best,max(0,this.t));
        for (const s of this.shells) if (!s.back && abs(bend(s.yaw,yawTo(s,p))) < .5) best = min(best,max(0,gap(s,p)-SHELL.hit)/SHELL.speed); return best;
    }
    /** Help from outside: a round from the tank, or everybody at once. */
    assist() {
        if (this.check || ['fallen','reel','stuck','climb'].includes(this.state)) return false; const {game} = this; game.strikes = game.strikes.filter(s => s !== this.mark);
        if (this.id === 'legs') { this.beam = null; this.leg = this.broken.map((b,i) => i).filter(i => !this.broken[i]).sort((a,b) => gap(this.stand(a),game.cat)-gap(this.stand(b),game.cat))[0]; this.feet[this.leg].y = 0; this.start('stuck',3.6); this.lock = this.open('lock',this.feet[this.leg],this.health[this.leg],STAMP.lock); }
        else if (this.id === 'guns') { this.damage(this.guns[0] > 0 ? 0 : 1,1); } else if (this.state !== 'heat') { this.beam = null; this.heatUp(); } return true;
    }
    damage(g,n) { if (this.guns[g] <= 0 || this.id !== 'guns') return; n = min(n,this.guns[g]); this.guns[g] -= n; this.game.emit('gunhit',{...this.muzzle(g),g,left:this.guns[g]}); if (this.hp-n > 0) this.hp -= n; else { this.hp = n; this.wound(n); } }
    /** Its feet are as solid as trees. */
    solid(p) { for (const f of this.feet) { const d = gap(f,p); if (f.y < .6 && d < FOOT) { const a = d > .01 ? yawTo(f,p) : this.yaw; p.x = f.x+sin(a)*FOOT; p.z = f.z+cos(a)*FOOT; } } }

    // --- time ---
    update(dt) {
        const {game} = this,{cat} = game; this.t -= dt; const kneel = ['heat','climb'].includes(this.state) || this.core ? 1 : this.state === 'fallen' ? .55 : this.state === 'reel' ? .25 : 0; this.low += (kneel-this.low)*(1-Math.exp(-dt*3.2));
        if (this.check) { game.safe = max(game.safe,.3); this.check.update(dt); if (this.check.result === 'miss' && this.seen !== this.check) { this.seen = this.check; this.wait = .5; } if (this.check.result === 'hit' && this.seen !== this.check) { this.seen = this.check; this.wait = .55; } if (this.check.result && (this.wait -= dt) <= 0) this.thrown(); return; }
        if (['idle','volley','aim'].includes(this.state)) { this.yaw += clamp(bend(this.yaw,yawTo(this,cat)),-.5*dt,.5*dt); const {arena} = game.layout,far = gap(this,cat); if (this.state === 'idle' && far > 6.5) { const p = ahead(this,yawTo(this,cat),.9*dt); if (gap(p,arena) < ROAM) Object.assign(this,p); } }
        this.walk(dt); this.ripple(dt); this.fly(dt); if (game.status !== 'play') return;
        if (this.state === 'stomp') {
            const f = this.feet[this.leg],u = clamp(1-this.t/this.span,0,1),m = this.mark; if (m.left > .55) Object.assign(m,this.reach(cat)); const k = min(1,u*1.7); f.x = this.lift.x+(m.x-this.lift.x)*k; f.z = this.lift.z+(m.z-this.lift.z)*k; f.y = 3.4*min(1,u*2.4)*(m.left < .16 ? max(0,m.left/.16) : 1); if (this.t < -.2) { f.y = 0; this.rest(); } return;
        }
        if (this.state === 'aim' && !this.beam.locked) { Object.assign(this.beam,point(cat)); if (this.t <= BEAM.lock) { this.beam.locked = true; game.emit('locked',point(cat)); } }
        if (this.state === 'beam') {
            if (this.t <= 0) { this.beam = null; if (--this.rays > 0) this.sight(BEAM.again); else this.rest(); } return;
        }
        if (this.state === 'volley' && this.t <= 0) { if (this.shots > 0) { this.shoot(); this.t = this.shots ? SHELL.every : 2.2; } else this.rest(.8); return; }
        for (const e of [this.lock,this.core]) if (e) e.t = this.t;
        if (this.t <= 0) switch (this.state) {
            case 'idle':this.next(); break; case 'aim':this.beaming(); break; case 'heat':this.start('open',5.2); this.core = this.open('core',this,99,99); break;
            case 'stuck':case 'open':this.shut(); game.emit('shut',point(this)); this.rest(.9); break; case 'reel':this.rest(.7); break; case 'fallen':game.finish(); return;
        }
        if (game.boss !== this) return;
        // A few of the small ones, so that nobody can stand still. Never while the cannons talk.
        if (this.id !== 'guns' && (this.adds -= dt) <= 0) { this.adds = 15; if (game.enemies.filter(e => !e.boss).length < 2) for (let i = 0;i < 2;i++) game.spawn('crawler',cat,yawTo(this,cat)+(i ? .7 : -.7),5.5); }
    }
    /** One foot at a time follows the body. */
    walk(dt) {
        const busy = this.feet.findIndex(f => f.to); if (busy >= 0) { const f = this.feet[busy]; f.t += dt/.55; const u = min(1,f.t); f.x = f.from.x+(f.to.x-f.from.x)*u; f.z = f.from.z+(f.to.z-f.from.z)*u; f.y = 1.1*sin(u*Math.PI); if (u >= 1) { f.to = null; f.y = 0; this.game.emit('tread',point(f)); } return; }
        if (!['idle','volley','aim'].includes(this.state)) return; let far = 1.15,which = -1; this.feet.forEach((f,i) => { const d = gap(f,this.stand(i)); if (d > far) { far = d; which = i; } }); if (which >= 0) Object.assign(this.feet[which],{t:0,from:point(this.feet[which]),to:this.stand(which)});
    }
    ripple(dt) { const {wave,game} = this; if (!wave) return; wave.r += WAVE.speed*dt; const d = gap(wave,game.cat); if (!wave.met && abs(d-wave.r) < .35) { if (game.safe <= 0) { wave.met = true; game.hurt(wave); } else wave.slip = true; } if (wave.slip && wave.r > d+.35) wave.met = true; if (wave.r > WAVE.far) this.wave = null; }
    fly(dt) {
        const {game} = this,{cat} = game; for (const s of [...this.shells]) {
            const drop = () => { this.shells = this.shells.filter(o => o !== s); };
            if (s.back) { const m = this.muzzle(s.g),all = max(1,gap(s.from,m)); s.gone += SHELL.back*dt; const u = min(1,s.gone/all); s.x = s.from.x+(m.x-s.from.x)*u; s.z = s.from.z+(m.z-s.from.z)*u; s.y = s.from.y+(m.y-s.from.y)*u; if (u >= 1) { drop(); this.damage(s.g,s.power); if (this.state === 'fallen') return; } continue; }
            const d = gap(s,cat); if (!s.locked) { s.yaw = yawTo(s,cat); if (d < 3) s.locked = true; } else s.gone += SHELL.speed*dt; Object.assign(s,ahead(s,s.yaw,SHELL.speed*dt)); s.y = .55+(s.y0-.55)*(s.locked ? 0 : clamp((d-3)/s.far,0,1));
            if (gap(s,cat) < SHELL.hit && game.safe <= 0) { drop(); game.emit('burst',{...point(s)}); game.hurt(s); if (game.status !== 'play') return; } else if (s.gone > 6) { drop(); game.emit('burst',{...point(s)}); }
        }
    }
}
