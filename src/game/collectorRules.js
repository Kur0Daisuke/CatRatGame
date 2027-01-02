// The Collector without a scene. First the cat climbs onto the cannons and shoots three harvesting modules out of its belly.
// Then the ship comes down itself, the yard loses its weight, and the cat throws the yard back at it. Both answer to the same
// questions as the Colossus: what reaches the cat and when, what stands open, and what there is to do. Hearts, stamina, the
// closing ring and the counter are those of every other fight (defenseRules.js).

const {sin,cos,max,min,abs,hypot,PI,atan2} = Math;
const gap = (a,b) => hypot(a.x-b.x,a.z-b.z),yawTo = (a,b) => atan2(b.x-a.x,b.z-a.z),bend = (a,b) => atan2(sin(b-a),cos(b-a)),clamp = (n,lo,hi) => min(hi,max(lo,n));
const ahead = (p,yaw,d) => ({x:p.x+sin(yaw)*d,z:p.z+cos(yaw)*d}),point = p => ({x:p.x,z:p.z});

/** How high the middle of a module hangs, and how large it is. */
export const HANG = 13.5,BODY = 2.3;
/** `every` seconds a shot, `heat` of each, `cool` a second, `jam` seconds once it is too hot. A press fires for `burst` seconds. */
export const GUN = {every:.13,heat:.05,cool:.5,jam:1.6,burst:.55,down:10,near:2.7};
export const NODE = {hp:20,r:.95},HEART = {hp:40,r:1.35},ROCKET = {speed:7.6,hit:.75,reach:3.2,r:.95,back:20},RAY = {r:2.3,speed:3.5,hold:.95,hp:12},PULSE = {speed:13,far:42,dark:6.5};
/** What each module does, in this order. The first time around shows one thing after the other. */
const ACTS = [['seek','strike','seek','adds'],['ray','seek','strike','adds'],['seek','pulse','strike','ray','seek']];

/** Where the modules hang: far enough from every cannon to look up at, and apart from each other. */
export function hangers(guns) {
    const mid = {x:guns.reduce((n,g) => n+g.x,0)/guns.length,z:guns.reduce((n,g) => n+g.z,0)/guns.length},taken = [];
    for (let n = 0;n < 3;n++) { let best = null,score = -Infinity; for (let r = 0;r <= 18;r += 3) for (let i = 0;i < 16;i++) { const q = ahead(mid,i*PI/8,r),near = guns.map(g => gap(g,q)),s = -3*max(0,11-min(...near))-1.2*max(0,max(...near)-24)-2*taken.reduce((v,t) => v+max(0,11-gap(t,q)),0)-max(0,hypot(q.x,q.z)-34)*.5-r*.03; if (s > score) { score = s; best = q; } } taken.push(best); }
    return taken;
}

/** Three parts of the machine that empties the garden. They can only be reached with the cannons. */
export class Harvest {
    constructor(game,part,old = null) {
        const {guns} = game.layout; this.hang = game.layout.modules ??= hangers(guns);
        Object.assign(this,{kind:'harvest',id:'harvest',game,part,...point(this.hang[part]),y:HANG,seat:-1,guns:guns.map((_,i) => ({down:old?.guns?.[i]?.down ?? 0})),state:'come',t:2.2,turn:0,spin:0,
            nodes:[0,1,2].map(() => NODE.hp),heart:HEART.hp,lit:0,heat:0,jam:0,trig:0,wait:0,charge:0,eye:{x:0,y:1.7,z:0},yaw:0,up:.6,sight:'',shells:[],ray:null,pulse:null,dark:0,adds:0,volley:0,hits:0,
            lock:null,core:null,check:null,wave:null,beam:null,low:0});
        this.face = yawTo(this,game.cat);
    }
    get hp() { return this.nodes.filter(n => n > 0).length+(this.heart > 0 ? 1 : 0); }
    get most() { return 4; }
    get share() { return (this.nodes.reduce((a,b) => a+b,0)+this.heart)/(3*NODE.hp+HEART.hp); }
    get busy() { return ['come','fallen'].includes(this.state); }
    get open() { return this.lit > 2; }
    /** Where a node sits. The module turns, but the lit one never hides behind it. */
    node(i) { const a = this.face+i*PI*2/3; return {...ahead(this,a,BODY+.25),y:this.y-.25}; }
    get mark() { return this.open ? {x:this.x,z:this.z,y:this.y-2.35,r:HEART.r} : {...this.node(this.lit),r:NODE.r}; }
    works(i) { return this.guns[i].down <= 0 && this.dark <= 0; }
    /** The closest cannon that can be used now, or the one that is ready first. */
    get nearest() { const {guns} = this.game.layout,{cat} = this.game; return guns.map((g,i) => i).sort((a,b) => this.guns[a].down*20+gap(guns[a],cat)-this.guns[b].down*20-gap(guns[b],cat))[0]; }
    get goal() { return this.seat >= 0 ? this.mark : this.game.layout.guns[this.nearest]; }
    /** The cannon within reach, or -1. */
    get reach() { return this.seat < 0 && !this.busy ? this.game.layout.guns.findIndex((g,i) => this.works(i) && gap(g,this.game.cat) < GUN.near) : -1; }
    get hint() {
        const {game,seat} = this; if (this.state === 'come') return 'come'; if (this.state === 'fallen') return 'down';
        if (seat >= 0) { if (game.strikes.some(s => s.gun === seat)) return 'off'; if (this.ray && gap(this.ray,game.cat) < 7) return 'rayoff'; if (this.jam > 0) return 'jam'; return this.shells.some(s => !s.back) ? 'rocket' : this.ray ? 'cut' : this.open ? 'heart' : 'node'; }
        if (this.ray && gap(this.ray,game.cat) < RAY.r+1) return 'light'; if (this.shells.some(s => !s.back && gap(s,game.cat) < 6)) return 'shell'; return this.dark > 0 ? 'dark' : this.reach >= 0 ? 'mount' : 'gun';
    }

    // --- the cat on the cannon ---
    mount(n = this.reach) { if (n < 0) return false; this.seat = n; this.heat = this.jam = this.trig = 0; this.wait = .25; this.game.push = this.game.blow = null; this.game.chain = 0; this.up = .55; this.yaw = yawTo(this.game.layout.guns[n],this); this.game.emit('mount',{n}); return true; }
    leave() { if (this.seat < 0) return false; const n = this.seat; this.seat = -1; this.trig = 0; this.firing = false; this.game.emit('unmount',{n}); return true; }
    /** A press fires a burst, holding it down fires on. */
    pull() { if (this.seat < 0) return false; if (this.jam > 0) this.game.emit('click',{n:this.seat}); this.trig = max(this.trig,GUN.burst); return true; }
    /** Whoever looks along the barrels: an eye at a real height, a direction and how far up. */
    look(eye,yaw,up) { this.eye = eye; this.yaw = yaw; this.up = up; }
    /** The first thing in the way of the next shot. A steady hand gets a little help (`game.ease`). */
    get aimed() {
        const {eye,yaw,up,game} = this,d = {x:sin(yaw)*cos(up),y:sin(up),z:cos(yaw)*cos(up)},ease = 1+.45*(game.ease ?? 0); let best = {kind:'',t:60};
        const test = (kind,p,r,extra) => { const x = p.x-eye.x,y = p.y-eye.y,z = p.z-eye.z,t = x*d.x+y*d.y+z*d.z; if (t < 1 || t > best.t+(kind === 'body' ? 0 : 1.2)) return; if (hypot(x-d.x*t,y-d.y*t,z-d.z*t) < r) best = {kind,t,...extra}; };
        test('body',this,BODY); this.nodes.forEach((n,i) => { if (n > 0) test(i === this.lit ? 'node' : 'armour',this.node(i),NODE.r*(i === this.lit ? ease : .8),{i}); }); test(this.open ? 'heart' : 'armour',{x:this.x,z:this.z,y:this.y-2.35},this.open ? HEART.r*ease : .9);
        for (const e of game.enemies) if (e.state !== 'drop') test('foe',{x:e.x,z:e.z,y:eye.y-1.3+(e.kind === 'drone' && e.state !== 'open' ? 1.4 : .45)},.75*ease,{e}); for (const s of this.shells) if (!s.back) test('rocket',s,ROCKET.r*ease,{s});
        return {...best,x:eye.x+d.x*best.t,y:eye.y+d.y*best.t,z:eye.z+d.z*best.t};
    }
    get power() { return (this.charge > 0 || this.game.recon > 0 ? 2 : 1); }
    shoot() {
        const a = this.aimed,{game,power} = this; this.heat += GUN.heat; this.volley++; const good = ['node','heart','rocket','foe'].includes(a.kind); game.emit('shot',{n:this.seat,x:a.x,y:a.y,z:a.z,hit:a.kind,power});
        if (a.kind === 'rocket') { this.shells = this.shells.filter(s => s !== a.s); game.gain(3); game.emit('rocket',{x:a.s.x,y:a.s.y,z:a.s.z}); } else if (a.kind === 'foe') game.hit(a.e,power,{from:game.layout.guns[this.seat]}); else if (good) this.wound(power);
        if (this.ray && good && a.kind !== 'foe' && (this.ray.hp -= power) <= 0) { game.emit('cut',{...point(this.ray)}); this.ray = null; game.gain(6); this.t = max(this.t,2.4); }
        if (this.heat >= 1) { this.heat = 1; this.jam = GUN.jam; this.trig = 0; game.emit('jam',{n:this.seat}); }
    }
    /** Damage to whatever is lit. */
    wound(n) {
        const {game} = this; if (this.busy) return; const at = this.mark; this.hits++; if (this.hits%8 === 0) game.gain(1);
        if (!this.open) { if ((this.nodes[this.lit] -= n) > 0) return; this.nodes[this.lit] = 0; this.lit++; game.gain(8); game.emit('node',{...at,n:this.lit}); if (this.open) game.emit('bare',{x:this.x,y:this.y,z:this.z}); return; }
        if ((this.heart -= n) > 0) return; this.heart = 0; this.state = 'fallen'; this.t = this.span = 3.1; this.shells = []; this.ray = this.pulse = null; this.dark = 0; game.strikes = game.strikes.filter(s => s.ours); game.emit('module',{x:this.x,y:this.y,z:this.z,n:this.part+1});
    }

    // --- what it does ---
    act(id) {
        const {game,part} = this,{cat} = game;
        if (id === 'seek') { const n = 2+(part > 0 ? 1 : 0); for (let i = 0;i < n;i++) this.shells.push({x:this.x,z:this.z,y:this.y-2.4,t:-.5*i-.01,side:(i%2 ? 1 : -1)*(.6+.5*i),back:false,g:0}); game.emit('seek',{x:this.x,y:this.y,z:this.z}); this.t = 4.4; }
        else if (id === 'strike') {
            const {guns} = game.layout; if (this.seat >= 0) game.strikes.push({...point(guns[this.seat]),left:2.5,span:2.5,r:3,gun:this.seat}); else for (let i = 0;i < 2+part;i++) game.strikes.push({...(i ? ahead(cat,game.face+(i-1.5)*1.1,2.6) : point(cat)),left:1.5+i*.35,span:1.5+i*.35,r:2.1}); game.emit('whistle'); this.t = 4;
        } else if (id === 'ray') { this.ray = {...point(this),left:9,t:0,hp:RAY.hp+part*4}; game.emit('light',point(this)); this.t = 7.5; }
        else if (id === 'pulse') { this.pulse = {...point(this),r:.5,met:false}; game.emit('pulse',point(this)); this.t = 8.2; }
        else { if (game.enemies.length < 3) for (const [kind,k] of [[['crawler',2]],[['drone',2],['crawler',1]],[['sentinel',1],['crawler',2]]][part]) for (let i = 0;i < k;i++) game.spawn(kind,cat,this.turn*1.7+i*2.1,5.5); this.t = 5; }
    }
    /** The shell of the sky has come down on a cannon. A shield holds that as well. */
    struck(n) { const {game} = this; if (game.shield > 0 || game.decree > 0) { game.emit('ward'); return; } this.guns[n].down = GUN.down; if (this.seat === n) this.leave(); game.emit('wreck',{n,...point(game.layout.guns[n])}); }
    /** A paw sends a rocket back as well. */
    parry() {
        const {game} = this,s = this.seat < 0 && this.shells.filter(s => !s.back && s.t > .6 && gap(s,game.cat) < ROCKET.reach && s.y < 5).sort((a,b) => gap(a,game.cat)-gap(b,game.cat))[0]; if (!s) return null;
        s.back = true; s.power = game.counter > 0 ? 2 : 1; if (game.counter > 0) game.counter = 0; game.gain(4); game.emit('returned',{x:s.x,z:s.z,y:.7,power:s.power}); return s;
    }
    impact(p) { let best = Infinity; for (const s of this.shells) if (!s.back && s.t > .6) { const d = hypot(s.x-p.x,s.z-p.z,(s.y-.6)); if (d < 7) best = min(best,max(0,d-ROCKET.hit)/ROCKET.speed); } return best; }
    assist() { if (this.busy) return false; for (let i = 0;i < 3;i++) { this.wound(5); if (this.busy) break; } this.ray = null; this.shells = []; this.game.emit('barrage',{x:this.x,y:this.y,z:this.z}); return true; }
    broke() {}
    solid() {}
    /** The light pulls whoever stands in it to its middle. */
    drag(p,dt) { const {ray} = this; if (!ray || this.seat >= 0) return; const d = gap(ray,p); if (d < RAY.r && d > .2) { const a = yawTo(p,ray); p.x += sin(a)*1.5*dt; p.z += cos(a)*1.5*dt; } }
    get rise() { return this.ray?.held > 0 && this.seat < 0 ? 1.5*min(1,this.ray.held/RAY.hold) : 0; }

    update(dt) {
        const {game} = this,{cat} = game; this.t -= dt; this.charge = max(0,this.charge-dt); if (this.seat < 0) this.jam = 0; this.jam = max(0,this.jam-dt); this.heat = max(0,this.heat-GUN.cool*dt*(this.trig > 0 ? .35 : 1)*(this.jam > 0 ? 1.3 : 1)); for (const g of this.guns) if (g.down > 0 && (g.down -= dt) <= 0) game.emit('mended',{n:this.guns.indexOf(g)});
        if (this.dark > 0 && (this.dark -= dt) <= 0) game.emit('power');
        // It turns the lit side away, and the cat has to follow.
        this.spin += dt; const want = yawTo(this,cat)-this.lit*PI*2/3+sin(this.spin*(.55+.12*this.part))*(.5+.18*this.part); this.face += clamp(bend(this.face,want),-1.3*dt,1.3*dt);
        if (this.state === 'come') { if (this.t <= 0) { this.state = 'hang'; this.t = 1.2; } return; } if (this.state === 'fallen') { game.safe = max(game.safe,.3); if (!this.down && this.t < this.span*.34) { this.down = true; game.emit('crashed',point(this)); } if (this.t <= 0) { this.leave(); game.finish(); } return; }
        if (this.seat >= 0) { const a = this.aimed; this.sight = a.kind; if (game.auto && ['node','heart','rocket','foe'].includes(a.kind) && !this.jam) this.trig = max(this.trig,.14); if (this.firing) this.trig = max(this.trig,.05); this.wait = this.trig > 0 ? this.wait-dt : max(0,this.wait-dt); if (this.trig > 0 && !this.jam) { this.trig -= dt; while (this.wait <= 0 && !this.jam && this.state === 'hang') { this.wait += GUN.every; this.shoot(); } if (this.state !== 'hang') return; } }
        this.fly(dt); if (game.status !== 'play' || this.state !== 'hang') return; this.light(dt); if (game.status !== 'play') return;
        const {pulse} = this; if (pulse) { pulse.r += PULSE.speed*dt; if (!pulse.met && pulse.r > gap(pulse,cat)) { pulse.met = true; this.dark = PULSE.dark; if (this.seat >= 0) this.leave(); game.emit('dark'); for (let i = 0;i < 3;i++) game.spawn('crawler',cat,i*2.1+this.spin,5); } if (pulse.r > PULSE.far) this.pulse = null; }
        if (this.t <= 0) { const list = ACTS[this.part]; this.act(list[this.turn++%list.length]); }
    }
    /** Rockets leave to the side, and then they have made up their mind. */
    fly(dt) {
        const {game} = this,{cat} = game; for (const s of [...this.shells]) {
            s.t += dt; if (s.t < 0) continue; const drop = () => { this.shells = this.shells.filter(o => o !== s); },to = s.back ? this.mark : {x:cat.x,z:cat.z,y:this.seat >= 0 ? this.eye.y-.5 : this.eye.ground ?? .6};
            if (!s.back && s.t < .7) { const a = yawTo(this,cat)+PI/2; s.x += sin(a)*s.side*6*dt; s.z += cos(a)*s.side*6*dt; s.y -= 1.4*dt; continue; }
            const x = to.x-s.x,y = to.y-s.y,z = to.z-s.z,d = hypot(x,y,z) || 1,v = (s.back ? ROCKET.back : ROCKET.speed*(1+.1*this.part))*dt; s.x += x/d*min(d,v); s.y += y/d*min(d,v); s.z += z/d*min(d,v); s.yaw = atan2(x,z); s.up = atan2(y,hypot(x,z));
            if (s.back) { if (d < .9) { drop(); this.wound(4*s.power); game.emit('rocket',{x:s.x,y:s.y,z:s.z,big:true}); if (this.state !== 'hang') return; } continue; }
            if (d < ROCKET.hit) { if (game.safe > 0 && this.seat < 0) { if (s.t > 9) drop(); else s.slip = true; continue; } drop(); game.emit('burst',{x:s.x,z:s.z}); game.hurt(this.seat >= 0 ? null : s); if (game.status !== 'play') return; } else if (s.slip || s.t > 11) { drop(); game.emit('burst',{x:s.x,z:s.z}); }
        }
    }
    light(dt) {
        const {ray,game} = this,{cat} = game; if (!ray) return; ray.t += dt; ray.left -= dt; if (ray.left <= 0) { this.ray = null; return; } const a = yawTo(ray,cat),d = gap(ray,cat),held = ray.held ?? 0; if (ray.t > .9 && held < .2) { const v = min(d,(RAY.speed+.3*this.part)*dt); ray.x += sin(a)*v; ray.z += cos(a)*v; }
        // Nobody is taken at once. First the paws leave the ground.
        if (d < RAY.r && game.safe <= 0) { if (!held) game.emit('lifted'); ray.held = held+dt; if (ray.held >= RAY.hold) { ray.held = 0; ray.t = 0; if (this.seat >= 0) this.leave(); game.hurt(ray); } } else ray.held = max(0,held-dt*2.5);
    }
}

/** How high the two machines float, and how long one stands open. */
export const STEADY = 4.7,OPEN = 5,GRAB = 2.3,WELL = {r:5.6,tell:3,burst:2.1},FLIP = {tell:1.4,up:3.4,high:2.7};
const ORDER = [['hurl','well'],['flip','hurl','well']],KINDS = 7;

/** Two machines hold the yard up in the air. What they have lifted can be thrown at them. */
export class Gravity {
    constructor(game,part,old = null) {
        const {arena} = game.layout,a = yawTo(arena,game.layout.gate)+PI/2; this.spots = [-1,1].map(s => ahead(arena,a,s*4.6));
        Object.assign(this,{kind:'gravity',id:'gravity',game,part,...point(this.spots[part]),y:STEADY,hp:6+2*part,most:6+2*part,state:'idle',t:old ? 2 : 3,span:3,turn:0,well:null,held:null,eager:0,flash:0,adds:12,serial:0,shells:[],lock:null,core:null,check:null,wave:null,beam:null,low:0,seat:-1});
        this.items = old?.items ?? []; this.serial = this.items.length; while (this.items.length < 9) this.float(ahead(arena,this.items.length*2.4,3.2+this.items.length*.55));
    }
    get share() { return this.hp/this.most; }
    get busy() { return ['fallen','open'].includes(this.state); }
    get open() { return this.state === 'open'; }
    get goal() { return this.open && !this.held ? this.near(99) ?? this : this; }
    get hint() { if (this.state === 'fallen') return 'down'; if (this.state === 'flip' || this.state === 'tremble') return 'flip'; if (this.well) return 'well'; if (this.open) return this.held ? 'throw' : 'grab'; return this.held ? 'keep' : 'grab'; }
    float(p,extra = {}) { const o = {id:this.serial,kind:this.serial++%KINDS,...point(p),state:'float',t:0,...extra}; this.items.push(o); return o; }
    /** The closest thing that floats within `r`. */
    near(r = GRAB) { const {cat} = this.game; let best = null,d = r; for (const o of this.items) if (o.state === 'float' && gap(o,cat) < d) { d = gap(o,cat); best = o; } return best; }
    grab() { if (this.held || this.state === 'fallen') return false; const o = this.near(); if (!o) return false; o.state = 'held'; this.held = o; this.game.emit('grab',{...point(o)}); return true; }
    /** Flies to the machine, or to somebody who is in the way while the machine is shut. Nobody wastes a stone on a shield: whoever is a little early throws as soon as it opens. */
    hurl() {
        const o = this.held,{game} = this; if (!o) return false; const foe = !this.open && game.enemies.filter(e => e.state !== 'drop' && gap(e,game.cat) < 7).sort((a,b) => gap(a,game.cat)-gap(b,game.cat))[0],to = foe || this; if (!foe && !this.open) { this.eager = .8; this.flash = .35; game.cool = .25; game.emit('shut0'); return true; } this.held = null;
        Object.assign(o,{state:'thrown',foe:foe || null,from:{...point(game.cat),y:1.5},t:0,span:max(.28,hypot(gap(game.cat,to),foe ? 0 : this.y)/17),power:game.counter > 0 ? 2 : 1}); if (game.counter > 0) game.counter = 0; game.face = yawTo(game.cat,to); game.cool = .32; game.emit('hurl',{...point(game.cat),yaw:game.face,power:o.power}); return true;
    }
    get rise() { if (this.state !== 'flip') return 0; const gone = this.span-this.t,down = this.t; return FLIP.high*min(1,gone/.7)*(2-min(1,gone/.7))*min(1,down/.28); }
    hit(o) {
        const {game} = this; this.items = this.items.filter(i => i !== o); if (o.foe) { game.emit('smash',{...point(o.foe),y:.6,good:true}); for (const e of [...game.enemies]) if (gap(e,o.foe) < 1.8) game.hit(e,5*o.power,{from:game.cat,heavy:true}); return; }
        game.emit('smash',{x:this.x,z:this.z,y:this.y,good:true});
        this.hp = max(0,this.hp-o.power); this.flash = .3; game.gain(6); game.emit('stagger',{x:this.x,z:this.z,y:this.y,left:this.hp}); if (this.hp) return; this.state = 'fallen'; this.t = this.span = 2.8; this.well = null; game.strikes = []; game.emit('unsteady',{x:this.x,z:this.z,y:this.y,n:this.part+1});
    }
    start(state,t) { this.state = state; this.t = this.span = t; }
    next() { const list = ORDER[this.part],id = list[this.turn++%list.length]; if (id === 'well') { this.well = {...point(this.game.cat),r:WELL.r}; this.start('well',WELL.tell); this.game.emit('well',point(this.well)); } else if (id === 'flip') { this.start('tremble',FLIP.tell); this.game.emit('tremble'); } else { this.left = 3+this.part; this.start('hurl',.5); this.game.emit('scoop',{x:this.x,z:this.z,y:this.y}); } }
    stone(p,left,r = 1.7) { this.game.strikes.push({...point(p),left,span:left,r,rock:true,kind:this.serial%3}); }
    /** A stone has come down. It stays, and soon it floats like everything else. */
    landed(s) { if (this.items.length < 11 && this.state !== 'fallen') this.float(s,{kind:s.kind,fresh:1}); }
    parry() { return null; }
    broke() {}
    solid() {}
    impact(p) { return this.well && gap(this.well,p) < WELL.burst ? max(0,this.t) : Infinity; }
    /** Everything else that falls from up there. */
    get down() { return this.state === 'fallen' && this.t < this.span*.4; }
    drag(p,dt) { const {well,game} = this; if (!well || game.safe > 0) return; const d = gap(well,p); if (d < well.r && d > .15) { const a = yawTo(p,well),v = min(d/dt,2.1+1.7*(1-d/well.r)); p.x += sin(a)*v*dt; p.z += cos(a)*v*dt; } }
    assist() { if (this.busy) return false; this.well = null; this.game.strikes = this.game.strikes.filter(s => !s.rock); this.bare(); return true; }
    bare() { this.start('open',OPEN); this.game.emit('opened0',{x:this.x,z:this.z,y:this.y}); if (this.eager > 0) { this.eager = 0; this.hurl(); } }

    update(dt) {
        const {game} = this,{cat} = game,{arena} = game.layout,was = this.down; this.t -= dt; if (this.down && !was) game.emit('crashed',point(this)); if (this.state === 'fallen') game.safe = max(game.safe,.3); this.flash = max(0,this.flash-dt); this.eager = max(0,this.eager-dt);
        for (const o of [...this.items]) { o.t += dt; if (o.state === 'held') Object.assign(o,point(cat)); else if (o.state === 'thrown') { if (o.t >= o.span) { this.hit(o); if (this.state === 'fallen') return; } } else { if (o.fresh) o.fresh = max(0,o.fresh-dt); if (this.well) { const d = gap(o,this.well); if (d < this.well.r && d > .6) { const a = yawTo(o,this.well)+.9; o.x += sin(a)*2.4*dt; o.z += cos(a)*2.4*dt; } } else { o.x += sin(o.id*2.4+o.t*.35)*.22*dt; o.z += cos(o.id*1.7+o.t*.3)*.22*dt; } } }
        // There is always something to throw.
        if (this.state !== 'fallen' && this.items.length < 6) { const a = this.serial*2.4; this.float(ahead(arena,a,3+this.serial%4),{fresh:1}); }
        if (this.part < 2 && (this.adds -= dt) <= 0) { this.adds = 15; if (game.enemies.length < 2 && !this.open) for (let i = 0;i < 2;i++) game.spawn(this.part ? 'drone' : 'crawler',cat,this.turn*2+i*2.6,5.5); }
        if (this.state === 'hurl' && this.t <= 0 && this.left > 0) { this.left--; this.stone(cat,1.35); game.emit('whistle0',point(cat)); this.t = this.left ? .6 : 1.5; return; }
        if (this.t > 0) return;
        switch (this.state) {
            case 'idle':this.next(); break; case 'open':game.emit('closed0'); this.start('idle',1.3); break; case 'hurl':this.bare(); break;
            case 'well': { const {well} = this; this.well = null; game.emit('collapse',point(well)); if (gap(well,cat) < WELL.burst) game.hurt(well); if (game.status !== 'play') return; for (const o of this.items) if (o.state === 'float' && gap(o,well) < 1.4) { const a = o.id*2.4; Object.assign(o,ahead(well,a,2.4)); } this.bare(); break; }
            // Everything that went up comes down, and the circles show where.
            case 'tremble':this.start('flip',FLIP.up); for (let i = 0;i < 6;i++) this.stone(i ? ahead(cat,i*1.257+this.turn,2.1+i%2*1.5) : cat,FLIP.up,1.55); game.emit('flip'); break;
            case 'flip':game.emit('heavy'); this.bare(); break; case 'fallen':this.held = null; for (const o of this.items) if (o.state !== 'float') o.state = 'float'; game.finish(); return;
        }
    }
}
