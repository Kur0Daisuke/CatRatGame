// The flight without a scene. Nana carries the cat from the lawn up to the hull of the Collector. The course is a long tube:
// `s` is how far she has come, and `x`/`y` where she flies in it. Three generators hold the shield at its end. Whoever misses
// one meets it again a little later. Hearts and the dodge are those of every other fight (defenseRules.js).

const {sin,cos,PI,max,min,hypot} = Math,clamp = (n,lo,hi) => min(hi,max(lo,n));
/** Metres to the shield, metres a second, and how far Nana may leave the middle. */
export const COURSE = 430,CRUISE = 11.5,RUSH = 18,TUBE = 3.7,SHIP = .75;
export const PULSE = {every:.2,range:46,wide:1.9,speed:95},BUBBLE = {span:2.2,rest:8};
/** A disc with a hole that turns around the middle of the tube. */
export const GATE = {hole:1.75,off:1.7};
const HP = {gen:6,missile:1,junk:3};

/** What waits on the way up. Things that fall come first, then the rings, then both at once. */
export function course(random = Math.random) {
    const list = [],add = (kind,s,o = {}) => list.push({kind,s,x:0,y:0,hp:HP[kind] ?? 0,id:list.length,met:false,gone:false,hurt:0,...o}),at = (a,r) => ({x:sin(a)*r,y:cos(a)*r});
    for (let i = 0;i < 9;i++) add('junk',52+i*13,{...at(i*2.4+random()*.8,i%3 ? 1.4+random()*1.8 : .5),r:.75+random()*.45,look:i%4});
    for (const [i,s] of [118,168,214,262,306,352].entries()) add('gate',s,{turn:random()*PI*2,spin:(i%2 ? -1 : 1)*(.35+.11*i)});
    for (const [i,s] of [145,236,334].entries()) add('gen',s,{...at(.7+i*2.2,2.3),n:i,r:.9});
    for (let i = 0;i < 9;i++) add('junk',188+i*25,{...at(1+i*2.1+random(),i%2 ? 2.4 : 1),r:.8+random()*.5,look:(i+1)%4});
    for (const s of [150,200,245,285,322,372]) add('missile',s,{...at(random()*PI*2,3),r:.4,on:false});
    return list.sort((a,b) => a.s-b.s);
}
/** Where the hole of a gate is at that moment. */
export const holeOf = (g,time) => ({x:sin(g.turn+g.spin*time)*GATE.off,y:cos(g.turn+g.spin*time)*GATE.off});

export class Ascent {
    constructor(game,part = 0) {
        Object.assign(this,{kind:'ascent',id:'ascent',game,part,s:0,x:0,y:0,z:0,vx:0,vy:0,steer:{x:0,y:0},boost:false,firing:false,wait:0,trig:0,bubble:0,rest:0,time:0,state:'fly',t:0,hits:0,bolts:[],gens:3,yaw:0,seat:-1,shells:[],check:null});
        this.list = course(game.random);
    }
    get speed() { return this.state === 'fly' ? this.boost && this.left > 0 ? RUSH : CRUISE : CRUISE*.5; }
    /** Metres to go. */
    get left() { return COURSE-this.s; }
    get share() { return clamp(this.s/COURSE,0,1); }
    get busy() { return true; }
    get goal() { return {x:this.x,z:0}; }
    get ahead() { return this.list.filter(o => !o.gone && o.s > this.s-1.5 && o.s < this.s+95); }
    get hint() {
        if (this.state === 'through') return 'through'; const near = (kind,d) => this.ahead.some(o => o.kind === kind && o.s-this.s < d && (kind !== 'missile' || o.on));
        return near('missile',22) ? 'missile' : near('gen',PULSE.range) ? 'gen' : near('gate',34) ? 'gate' : this.left <= 0 ? 'again' : 'fly';
    }
    emit(type,o = {}) { this.game.emit(type,o); }

    // --- what the player does ---
    attack() { this.trig = max(this.trig,.3); return true; }
    parry() { return null; }
    /** Nana's own shield, for two breaths. */
    ward() { if (this.rest > 0 || this.state !== 'fly') return false; this.bubble = BUBBLE.span; this.rest = BUBBLE.rest; this.emit('bubble'); return true; }
    /** What a pulse would hit: something close to the line ahead. A generator counts from further out and comes first. */
    get mark() {
        let best = null,score = Infinity; for (const o of this.ahead) {
            const d = o.s-this.s; if (o.kind === 'gate' || d < 1 || d > PULSE.range || o.kind === 'missile' && !o.on) continue;
            if (hypot(o.x-this.x,o.y-this.y) > PULSE.wide*(o.kind === 'gen' ? 1.7 : 1)+o.r*.4) continue; const s = d-(o.kind === 'gen' ? 30 : o.kind === 'missile' ? 15 : 0); if (s < score) { score = s; best = o; }
        }
        return best;
    }
    shoot() { const o = this.mark; this.bolts.push({x:this.x,y:this.y,s:this.s+1,o,t:0,len:o ? max(.04,(o.s-this.s)/PULSE.speed) : .45}); this.emit('pulse0',{hit:!!o}); }
    wound(o,n = 1) {
        if (o.gone) return; o.hp -= n; o.hurt = .15; this.emit('chip',{o}); if (o.hp > 0) return; o.gone = true; this.game.gain(4);
        if (o.kind === 'gen') { this.gens--; this.emit('gen',{o,left:this.gens}); } else this.emit('scrapped',{o});
    }
    /** Seconds until something is in the way, if Nana goes on like this. */
    impact() {
        let best = Infinity; if (this.state !== 'fly') return best;
        for (const o of this.ahead) {
            const t = (o.s-this.s-.6)/(this.speed+(o.kind === 'missile' ? 9 : 0)); if (t < 0 || t > 1.2 || o.met || o.kind === 'missile' && !o.on) continue;
            if (o.kind === 'gate') { const h = holeOf(o,this.time+t); if (hypot(h.x-this.x,h.y-this.y) > GATE.hole-SHIP*.45) best = min(best,t); } else if (hypot(o.x-this.x,o.y-this.y) < o.r+SHIP*.8) best = min(best,t);
        }
        return best;
    }
    assist() { return false; }
    broke() {}
    solid() {}
    bump(o) {
        const {game} = this; if (game.safe > 0 || game.guard > 0) { if (game.safe > 0) this.emit('slipby',{o}); return; }
        if (this.bubble > 0) { this.bubble = 0; game.guard = .6; this.emit('ward0',{o}); return; }
        this.hits++; this.emit('bump',{o}); game.hurt(null);
    }

    update(dt) {
        const {game} = this; this.time += dt; this.t += dt; for (const k of ['bubble','rest','trig','wait']) this[k] = max(0,this[k]-dt);
        // She answers quickly, and a roll throws her to the side.
        const roll = game.roll > .25 ? 2.1 : 1,k = 1-Math.exp(-7*dt); this.vx += (clamp(this.steer.x,-1,1)*7.4*roll-this.vx)*k; this.vy += (clamp(this.steer.y,-1,1)*6.6*roll-this.vy)*k; this.x += this.vx*dt; this.y += this.vy*dt;
        const r = hypot(this.x,this.y); if (r > TUBE) { this.x *= TUBE/r; this.y *= TUBE/r; } const was = this.s; this.s += this.speed*dt;
        if (this.state === 'through') { game.safe = max(game.safe,.3); if (this.t > 2.4) game.finish(); return; }
        if ((this.trig > 0 || this.firing || game.auto && this.mark) && !this.wait) { this.wait = PULSE.every; this.shoot(); }
        for (const b of [...this.bolts]) { b.t += dt; if (b.t < b.len) continue; this.bolts.splice(this.bolts.indexOf(b),1); if (b.o) this.wound(b.o,game.counter > 0 ? 2 : 1); }
        for (const o of [...this.list]) {
            if (o.gone) continue; o.hurt = max(0,o.hurt-dt); let before = o.s;
            if (o.kind === 'missile') { if (!o.on) { if (o.s-this.s > 42) continue; o.on = true; this.emit('launch',{o}); } o.s -= 9*dt; if (o.s-this.s > 6) { const v = 3.1*dt; o.x += clamp(this.x-o.x,-v,v); o.y += clamp(this.y-o.y,-v,v); } }
            if (o.s < this.s-3) { o.gone = true; if (o.kind === 'gen') this.later(o); continue; }
            if (o.met || before < was || o.s > this.s) continue; o.met = true;
            if (o.kind === 'gate') { const h = holeOf(o,this.time),d = hypot(h.x-this.x,h.y-this.y); if (d > GATE.hole-SHIP*.45) this.bump(o); else { game.gain(5); this.emit('ringed',{o,near:d < .7}); } }
            else if (hypot(o.x-this.x,o.y-this.y) < o.r+SHIP*.8) { this.bump(o); if (o.kind !== 'gen') o.gone = true; }
            if (game.status !== 'play') return;
        }
        if (this.left <= 0 && !this.gens) { this.state = 'through'; this.t = 0; game.safe = 3; this.bolts = []; this.emit('breach'); }
    }
    /** A generator that was missed comes round again, and something to dodge with it. */
    later(o) {
        const s = max(this.s+48,COURSE-30),id = this.list.length; this.list.push({...o,id,s,x:sin(this.time)*1.7,y:cos(this.time)*1.7,gone:false,met:false},{kind:'junk',id:id+1,s:s-16,x:this.x,y:this.y,r:.9,hp:HP.junk,look:1,met:false,gone:false,hurt:0}); this.emit('missed',{o});
    }
}
