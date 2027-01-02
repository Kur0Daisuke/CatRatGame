// The Archive without a scene: the mind of the Collector, a sphere with one eye in the middle of a round hall. Three rings of
// armour lie around it, and each falls to something it does itself. The eye shoots its own relays, its arms get stuck in the
// floor, and when it turns the hall over, the bolts come within reach. In between it shows the cat what it remembers.

const {sin,cos,max,min,hypot,PI,atan2} = Math;
const gap = (a,b) => hypot(a.x-b.x,a.z-b.z),yawTo = (a,b) => atan2(b.x-a.x,b.z-a.z),clamp = (n,lo,hi) => min(hi,max(lo,n)),ahead = (p,yaw,d) => ({x:p.x+sin(yaw)*d,z:p.z+cos(yaw)*d}),point = p => ({x:p.x,z:p.z});
const beside = (p,a,b) => { const x = b.x-a.x,z = b.z-a.z,u = clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z || 1),0,1); return hypot(p.x-a.x-x*u,p.z-a.z-z*u); };
/** The hall: a well in the middle, and the edge of the floor. */
export const WELL = 2.5,EDGE = 8.3,ARM = {r:1.8,tell:1.35,stuck:4.2,hp:9},EYE = {aim:1.5,lock:.55,wide:.72,rest:.9},CAGE = {r:3,span:3.6,hp:5,bite:.8},TURN = {tell:2.7,safe:1.55,span:1.5,open:6,hp:11};
/** Whom it remembers, and how they come: a leap into a circle, a lane, a wide slam, two lanes that cross, and a lane that hides. */
export const MEMORIES = [{id:'pouncer',tell:1.15,r:1.5},{id:'dog',tell:1.05,wide:.95,long:13},{id:'champion',tell:1.6,r:3.1},{id:'king',tell:1.25,wide:.7,long:12,cross:true},{id:'xenorat',tell:1.3,wide:.8,long:12,shy:true}];
const ACTS = [['eye','memory','eye','arm','eye','adds','memory'],['arm','arm','memory','arm','cage','arm','eye','adds'],['turn','memory','eye','turn','cage','arm','memory']];

export class Archive {
    constructor(game,part,old = null) {
        Object.assign(this,{kind:'archive',id:'archive',game,part,x:0,z:0,state:'wake',t:part ? 1.8 : 2.4,span:2.4,turn:0,yaw:0,hp:3,most:3,flips:old?.flips ?? 0,seen:old?.seen ?? 0,eye:null,cage:null,ghost:null,safe:null,hurt:0,worn:0,slipped:false,
            relays:[0,1,2].map(i => ({...ahead({x:0,z:0},i*PI*2/3+PI/3,7),n:i,out:part > 0})),shells:[],seat:-1,check:null});
    }
    get weak() { return this.game.enemies.find(e => e.boss); }
    get share() { const b = this.weak; return clamp((this.hp-(b ? 1-b.hp/b.most : 0))/this.most,0,1); }
    get busy() { return true; }
    get open() { return !!this.weak; }
    /** How high the cat floats while the hall turns over. */
    get rise() { return this.state === 'turning' ? 2.6*sin(PI*clamp(1-this.t/this.span,0,1)) : 0; }
    get goal() { return this.weak ?? (this.part === 0 ? this.relay : this); }
    /** The relay that the cat should stand in front of. */
    get relay() { return this.relays.filter(r => !r.out).sort((a,b) => gap(a,this.game.cat)-gap(b,this.game.cat))[0] ?? this; }
    /** The relay that the eye would hit if it fired now. */
    get lined() { const {eye} = this; if (!eye) return null; const end = ahead(this,yawTo(this,eye),EDGE+1); return this.relays.find(r => !r.out && beside(r,this,end) < .85) ?? null; }
    get hint() {
        if (this.state === 'wake') return 'wake'; if (this.state === 'fallen') return 'ring'; if (this.cage) return 'cage'; if (this.safe) return 'turn'; if (this.ghost) return 'ghost';
        if (this.weak) return this.part === 1 ? 'arm' : 'bolt'; if (this.eye) return this.part || this.eye.fired ? 'eye' : this.lined ? 'lined' : 'relay'; return ['bait','slam','reverse'][this.part];
    }
    impact(p) {
        let best = Infinity; const {eye,ghost,cage} = this; if (eye && !eye.fired) { const end = ahead(this,yawTo(this,eye),EDGE+1); if (beside(p,this,end) < EYE.wide) best = min(best,max(0,eye.t)); }
        if (ghost && ghost.t > 0 && this.caught(ghost,p)) best = min(best,ghost.t); if (cage && cage.t < .9) best = min(best,cage.t); if (this.state === 'tilt' && gap(p,this.safe) > TURN.safe && this.t < 1.2) best = min(best,this.t); return best;
    }
    caught(g,p) { return g.lanes ? g.lanes.some(([a,b]) => beside(p,a,b) < g.wide) : gap(p,g) < g.r; }
    parry() { return null; }
    assist() { return false; }
    /** Nobody falls off the floor or into the well, and a cage is a cage. */
    solid(p) {
        const r = hypot(p.x,p.z) || .01; if (r > EDGE) { p.x *= EDGE/r; p.z *= EDGE/r; } if (r < WELL+.35) { const k = (WELL+.35)/r; p.x *= k; p.z *= k; }
        if (this.part < 2) for (const q of this.relays) { const d = gap(q,p); if (d < .8 && d > .001) { const a = yawTo(q,p); p.x = q.x+sin(a)*.8; p.z = q.z+cos(a)*.8; } }
        if (this.cage) { const d = gap(this.cage,p),lim = max(.1,this.cage.r-.35); if (d > lim) { p.x = this.cage.x+(p.x-this.cage.x)*lim/d; p.z = this.cage.z+(p.z-this.cage.z)*lim/d; } }
    }
    /** A blow against the bars. Answers false if there is no cage. */
    claw() {
        const {cage,game} = this; if (!cage) return false; cage.hp--; cage.hit = .2; game.emit('bar',{...point(game.cat),left:cage.hp}); if (cage.hp > 0) return true;
        this.cage = null; game.counter = 3; game.gain(6); this.t = .7; game.emit('freed0',point(cage)); return true;
    }
    /** A place on the floor, as close to `p` as there is one. */
    floor(p) { const r = hypot(p.x,p.z) || .01,k = clamp(r,WELL+.8,EDGE-.6)/r; return {x:p.x*k,z:p.z*k}; }

    // --- what it does ---
    begin(id) {
        const {game,part} = this,{cat} = game;
        if (id === 'eye') { this.eye = {...point(cat),t:EYE.aim+EYE.lock-.12*part,fired:false,locked:false}; game.emit('gaze'); this.t = EYE.aim+EYE.lock+EYE.rest+.4; }
        else if (id === 'arm') { const n = part === 1 && this.hp < 3 ? 2 : 1; for (let i = 0;i < n;i++) { const left = ARM.tell+i*.45; game.strikes.push({...(i ? this.floor(ahead(cat,game.face+1.6,2.6)) : point(cat)),left,span:left,r:ARM.r,arm:true,main:i === 0}); } game.emit('reach'); this.t = ARM.tell+(part === 1 ? 1 : 1.3); }
        else if (id === 'cage') { this.cage = {...point(cat),r:CAGE.r,t:CAGE.span,hp:CAGE.hp,hit:0}; game.emit('cage',point(cat)); this.t = CAGE.span+1; }
        else if (id === 'turn') { this.safe = ahead(this,yawTo(this,cat)+(this.flips%2 ? -1 : 1)*1.15,5.6); this.state = 'tilt'; this.t = this.span = TURN.tell; game.emit('tilting',this.safe); }
        else if (id === 'adds') { for (let i = game.enemies.filter(e => !e.boss).length;i < 2;i++) game.spawn('drone',this.floor(ahead(cat,i*2.4+this.turn,4))); this.t = 3.4; }
        else this.remember();
    }
    remember() {
        const {game} = this,{cat} = game,m = MEMORIES[this.seen++%MEMORIES.length],a = yawTo(this,cat)+PI/2*(this.seen%2 ? 1 : -1),g = {...m,...point(cat),t:m.tell,span:m.tell,after:.55,yaw:a};
        if (m.long) { const lane = b => [ahead(cat,b+PI,m.long/2),ahead(cat,b,m.long/2)]; g.lanes = m.cross ? [lane(a+.8),lane(a-.8)] : [lane(a)]; g.from = g.lanes[0][0]; } else { g.from = this.floor(ahead(cat,a,4.6)); g.yaw = yawTo(g.from,cat); }
        this.ghost = g; game.emit('memory',{who:m.id}); this.t = m.tell+1.5;
    }
    weaken(kind,at,hp,t) { const {game} = this; game.enemies.push({kind,boss:true,...at,id:++game.serial,hp:this.worn || hp,most:hp,state:'open',t,yaw:0,hurt:0,cover:0,chips:0,cool:9}); this.t = t+.4; game.emit('exposed0',{kind,...at}); }
    /** An arm has come down. In the second part it does not get out again at once. */
    landed(s) { this.game.emit('slam0',{...point(s)}); if (this.part === 1 && s.main && this.state === 'hang' && !this.weak) this.weaken('tendril',point(s),ARM.hp,ARM.stuck); }
    /** An arm torn off, or a bolt torn out. */
    broke(e) { this.worn = 0; this.crack(point(e),e.kind); }
    crack(at,what) {
        const {game} = this; this.hp--; this.hurt = .5; game.gain(10); game.emit('crack',{...at,what,left:this.hp}); this.t = clamp(this.t,1.2,1.6);
        if (this.hp > 0) return; this.state = 'fallen'; this.t = this.span = 3.2; this.eye = this.cage = this.ghost = this.safe = null; game.strikes = []; game.enemies = []; game.emit('ringdown',{n:this.part+1});
    }

    update(dt) {
        const {game} = this,{cat} = game; this.hurt = max(0,this.hurt-dt); this.t -= dt; const turn = yawTo(this,this.eye && this.eye.t < EYE.lock ? this.eye : cat)-this.yaw; this.yaw += clamp(atan2(sin(turn),cos(turn)),-2.6*dt,2.6*dt);
        for (const e of game.enemies) if (!e.boss && e.kind !== 'drone') Object.assign(e,this.floor(e));
        if (this.state === 'wake') { if (this.t <= 0) { this.state = 'hang'; this.t = .5; } return; }
        if (this.state === 'fallen') { game.safe = max(game.safe,.3); if (this.t <= 0) game.finish(); return; }
        const {weak} = this; if (weak && (weak.t -= dt) <= 0) { this.worn = weak.hp; game.enemies = game.enemies.filter(o => o !== weak); game.emit('shut1',{kind:weak.kind}); this.t = .6; }
        if (!this.gaze(dt) || !this.recall(dt)) return;
        if (this.state === 'tilt') {
            if (this.t > 0) return; const miss = gap(cat,this.safe) > TURN.safe; this.state = 'turning'; this.t = this.span = TURN.span; this.flips++; if (miss) game.hurt(null); else game.safe = max(game.safe,TURN.span); game.emit('over',{safe:!miss}); return;
        }
        if (this.state === 'turning') { if (this.t > 0) return; const at = ahead(this,yawTo(this,this.safe)+.75,3.6); this.safe = null; this.state = 'hang'; game.emit('landed0'); this.weaken('bolt',at,TURN.hp,TURN.open); return; }
        if (this.t > 0 || this.cage || this.ghost || this.eye) return; const list = ACTS[this.part],id = list[this.turn++%list.length]; this.begin(id === 'turn' && this.weak ? 'eye' : id);
    }
    /** The eye follows the cat, then it has made up its mind. */
    gaze(dt) {
        const {eye,game} = this; if (!eye) return true; eye.t -= dt; if (eye.t > EYE.lock) { const k = 1-Math.exp(-5.5*dt); eye.x += (game.cat.x-eye.x)*k; eye.z += (game.cat.z-eye.z)*k; } else if (!eye.locked) { eye.locked = true; game.emit('locked0'); }
        if (!eye.fired && eye.t <= 0) { const end = ahead(this,yawTo(this,eye),EDGE+1),r = this.lined; eye.fired = true; eye.end = end; game.emit('burn',{end}); if (beside(game.cat,this,end) < EYE.wide) game.hurt(this); if (game.status !== 'play') return false; if (r && !this.part) { r.out = true; this.crack(point(r),'relay'); if (this.state === 'fallen') return false; } }
        if (eye.t <= -EYE.rest*.6) this.eye = null; return true;
    }
    recall(dt) {
        const {ghost,cage,game} = this;
        if (ghost) { ghost.t -= dt; if (!ghost.done && ghost.t <= 0) { ghost.done = true; game.emit('struck0',{who:ghost.id,...point(ghost)}); if (this.caught(ghost,game.cat)) game.hurt(ghost); if (game.status !== 'play') return false; if (this.slipped) game.emit('shatter',{...point(ghost)}); } if (ghost.t <= -ghost.after) this.ghost = null; } else this.slipped = false;
        if (cage) { cage.t -= dt; cage.hit = max(0,cage.hit-dt); cage.r = CAGE.bite+(CAGE.r-CAGE.bite)*clamp(cage.t/CAGE.span,0,1); if (cage.t <= 0) { this.cage = null; game.emit('snap',point(cage)); game.hurt(null); if (game.status !== 'play') return false; } }
        return true;
    }
}
