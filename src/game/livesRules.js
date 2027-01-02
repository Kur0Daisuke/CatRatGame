// Nine Lives without a scene. The Archive has half a minute left, and the cat has nine things to do. Each of them is something
// it has learned somewhere else in this game. A mistake costs seconds and not a heart, and the clock stands still while the
// picture cuts from one place to the next.
import {Check} from './knightRules.js';

const {max,min,sin,abs,hypot} = Math;
/** What the cat does, and how much of it is needed. */
export const LIVES = [{id:'run',need:2},{id:'sneak',need:1.9},{id:'dodge',need:2},{id:'counter',need:2},{id:'shoot',need:3},{id:'hack',need:4},{id:'boost',need:3},{id:'climb',need:9},{id:'pounce',need:1}];
/** Seconds: all of them, a present for every try that failed, the cut between two places, and the price of a mistake. */
export const CLOCK = 36,GRACE = 9,CUT = 1.15,COST = 2;
/** The seconds before the blow in which a press counts, and the light of the scanner. */
export const WINDOW = {dodge:.42,counter:.36,boost:.34},SCAN = {off:1.15,warn:.4,on:.95},LOCK = .25,ARROWS = ['up','right','down','left'];
const VERB = {dodge:'dodge',boost:'dodge',run:'move',sneak:'move',hack:'move',counter:'strike',shoot:'strike',climb:'strike',pounce:'strike'};

export class Lives {
    constructor(game,part = 0) {
        const full = CLOCK+GRACE*min(3,game.checkpoint.tries ?? 0);
        Object.assign(this,{kind:'lives',id:'lives',game,part,x:0,z:0,n:0,clock:full,full,mistakes:0,state:'cut',t:CUT,done:0,wait:0,time:0,move:{x:0,y:0},was:'',act:null,bar:null,hurt:0,yaw:0,seat:-1,shells:[],check:null}); this.enter();
    }
    get life() { return LIVES[this.n]; }
    get share() { return max(0,this.clock/this.full); }
    get busy() { return true; }
    get goal() { return this; }
    get hint() { return this.state === 'won' ? 'won' : this.life.id; }
    /** Which button belongs to this life. */
    get verb() { return VERB[this.life.id]; }
    enter() {
        const {game} = this,{id} = this.life; this.done = this.wait = 0; this.act = this.bar = null;
        if (['dodge','counter','boost'].includes(id)) this.act = {t:1.7,span:1.7,n:0,met:false,hop:0}; if (id === 'sneak') this.act = {phase:'off',t:SCAN.off}; if (id === 'shoot') this.act = {a:0};
        if (id === 'hack') this.act = {list:Array.from({length:4},() => ARROWS[Math.floor(game.random()*4)%4])}; if (id === 'pounce') this.bar = new Check({speed:.62,width:.2,time:60,gentle:true},game.random);
    }
    /** How far the sight is from the lock, from -1 to 1. */
    get sight() { return sin(this.act?.a ?? 0); }
    miss(why = '') { if (this.hurt > .5) return; this.mistakes++; this.clock -= COST; this.hurt = .9; this.game.emit('oops',{id:this.life.id,why}); }
    good(n = 1) { const whole = Math.floor(this.done+.001); this.done = min(this.life.need,this.done+n); if (n >= 1 || Math.floor(this.done+.001) > whole) this.game.emit('tick',{id:this.life.id,n:this.done}); if (this.done >= this.life.need-.001) this.next(); }
    next() { this.game.emit('life',{n:this.n+1,id:this.life.id}); if (this.n === LIVES.length-1) { this.state = 'won'; this.t = 1.2; this.game.emit('ninth',{flawless:!this.mistakes}); return; } this.state = 'done'; this.t = .55; }
    /** `strike`, `dodge` or a direction. Answers whether the press meant anything here. */
    press(what) {
        if (this.state !== 'play') return false; const {id} = this.life,{act} = this;
        if (ARROWS.includes(what)) { if (id !== 'hack') return false; if (act.list[this.done] === what) this.good(); else this.miss('wrong'); return true; }
        if (this.verb !== what) return false;
        if (act && 'met' in act) {
            if (act.met || this.wait > 0) return true; if (act.t <= WINDOW[id]) { act.met = true; act.hop = .55; this.game.emit('hop',{id}); this.good(); }
            else if (act.t < 1) { this.wait = .5; this.miss('early'); } return true;
        }
        if (id === 'shoot') { if (this.wait > 0) return true; this.wait = .28; const ok = abs(this.sight) < LOCK; this.game.emit('bang',{ok}); if (ok) this.good(); else this.miss('wide'); return true; }
        if (id === 'climb') { this.good(); return true; }
        const r = this.bar.press(); if (r === 'hit') this.good(); else if (r === 'miss') this.miss('zone'); return true;
    }
    /** The stick or the walking keys: y is down. Letting go and pressing again is a new press. */
    steer(x,y) { this.move = {x,y}; const d = hypot(x,y) < .55 ? '' : abs(x) > abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up'; if (d && d !== this.was) this.press(d); this.was = d; }
    attack() { return this.press('strike'); }
    parry() { return null; }
    impact() { const {act} = this; return this.state === 'play' && act && 'met' in act && !act.met ? max(0,act.t) : Infinity; }
    assist() { return false; }
    broke() {}
    solid() {}

    update(dt) {
        const {game,act} = this,{id} = this.life; this.time += dt; this.hurt = max(0,this.hurt-dt); this.wait = max(0,this.wait-dt); if (act?.hop) act.hop = max(0,act.hop-dt);
        if (this.state !== 'play') {
            if ((this.t -= dt) > 0) return; if (this.state === 'won') { game.finish(); return; }
            if (this.state === 'done') { this.n++; this.enter(); this.state = 'cut'; this.t = CUT; game.emit('scene0',{n:this.n}); return; } this.state = 'play'; game.emit('go',{id}); return;
        }
        if ((this.clock -= dt) <= 0) { this.clock = 0; game.checkpoint.tries = (game.checkpoint.tries ?? 0)+1; game.save(game.checkpoint); game.fail('purge'); return; }
        const going = hypot(this.move.x,this.move.y) > .3;
        if (id === 'run') { if (going) this.good(dt); }
        else if (id === 'sneak') {
            if ((act.t -= dt) <= 0) { act.phase = {off:'warn',warn:'on',on:'off'}[act.phase]; act.t = SCAN[act.phase]; act.seen = false; game.emit('scan0',{phase:act.phase}); }
            // Whoever stops a moment too late is not punished for it.
            if (going && act.phase !== 'on') this.good(dt); else if (going && act.t < SCAN.on-.16 && !act.seen) { act.seen = true; this.done = max(0,this.done-.35); this.miss('seen'); }
        } else if (id === 'shoot') act.a += dt*(2.1+.5*this.done);
        else if (id === 'pounce') this.bar.update(dt);
        else if (act && 'met' in act) { act.t -= dt; if (!act.met && act.t < -.06) { act.met = true; this.miss('late'); } if (act.t < -.5) { act.n++; act.met = false; act.t = act.span = id === 'boost' ? 1 : 1.25; } }
    }
}
