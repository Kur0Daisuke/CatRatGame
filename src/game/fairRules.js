import {initSkillQteRound} from '../systems/skillQteRound.js';

// The three games in the streets of the kingdom without a scene: letters that have to be delivered in time, the drill of the
// Royal Guard and bottle caps for the cup in the fountain. Each gives one to three stars, and stars are paid in Royal Tokens.

const far = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
/** What all of them share: a moment to get ready, events for the scene, and an end with stars. */
class Round {
    constructor(random) { this.random = random; this.phase = 'ready'; this.time = 0; this.wait = 2.2; this.events = []; this.stars = 0; }
    tell(type,data = {}) { this.events.push({type,...data}); }
    take() { return this.events.splice(0); }
    get over() { return this.phase === 'done'; }
    end(stars) { this.phase = 'done'; this.stars = stars; this.tell('end',{stars}); }
    /** True once the round has begun. */
    begun(dt) { if (this.phase !== 'ready') return true; if ((this.wait -= dt) <= 0) { this.phase = 'play'; this.tell('go'); } return false; }
}

// --- the evening post ---------------------------------------------------------------------------------------------------
export const POST_OFFICE = {x:3.55,z:11.9};
/** Letter boxes on both sides of the boulevard and in the back lanes. None of them stands in a doorway. */
export const BOXES = [{x:5.3,z:-4.15},{x:-5.3,z:4.3},{x:15.2,z:10.6},{x:-15.2,z:-6.2},{x:12.3,z:1},{x:-12.3,z:16.6},{x:3.35,z:-16.1},{x:-12.3,z:-15}];
export const LETTERS = 6, ARRIVE = 1.15;
const LANES = [-13.4,-3,3,13.4], CROSSINGS = [13.6,5.25,-3.25,-12.5];
const lane = p => LANES.reduce((a,b) => Math.abs(p.x-b) < Math.abs(p.x-a) ? b : a);
/** The shortest way through the streets, in metres. */
export function streetWay(a,b) {
    const from = lane(a), to = lane(b);
    if (from === to || Math.abs(from) === 3 && Math.abs(to) === 3) return far(a,b);
    return Math.min(...CROSSINGS.map(z => Math.abs(a.z-z)+Math.abs(b.z-z)))+Math.abs(a.x-b.x);
}
export function postRoute(random = Math.random) {
    const route = []; let here = POST_OFFICE;
    while (route.length < LETTERS) {
        const pool = BOXES.filter(b => !route.includes(b) && far(b,here) > 6), next = pool[Math.floor(random()*pool.length)];
        if (!next) return postRoute(random);
        route.push(next); here = next;
    }
    return route;
}
export class PostGame extends Round {
    constructor(cat,random = Math.random) {
        super(random); this.id = 'post'; this.cat = cat; this.route = postRoute(random); this.index = 0;
        let way = 0, here = POST_OFFICE; for (const b of this.route) { way += streetWay(here,b); here = b; }
        /** A good run without a detour. */
        this.par = way/4.3+LETTERS*.55; this.limit = this.par*2;
    }
    get target() { return this.phase === 'done' ? null : this.route[this.index] ?? null; }
    get left() { return Math.max(0,this.limit-this.time); }
    /** The stars the cat would get if it arrived now. */
    get pace() { return this.time <= this.par*1.05 ? 3 : this.time <= this.par*1.4 ? 2 : 1; }
    update(dt) {
        if (this.over || dt <= 0 || !this.begun(dt)) return;
        this.time += dt;
        if (far(this.cat,this.target) < ARRIVE) { this.index++; this.tell('letter',{n:this.index}); if (this.index >= LETTERS) { this.end(this.pace); return; } }
        if (this.time >= this.limit) this.end(0);
    }
}

// --- the drill --------------------------------------------------------------------------------------------------------------
export const STEPS = ['up','left','right','down'], DRILLS = [3,4,5,6,7];
export class DrillGame extends Round {
    constructor(random = Math.random) { super(random); this.id = 'drill'; this.round = 0; this.hearts = 2; this.index = 0; this.lit = null; this.stepped = null; this.t = 0; }
    get pace() { return Math.max(.4,.72-this.round*.07); }
    begin() {
        const steps = []; while (steps.length < DRILLS[this.round]) { const s = STEPS[Math.floor(this.random()*4)]; if (steps.at(-1) === s && steps.at(-2) === s) continue; steps.push(s); }
        this.steps = steps; this.show();
    }
    show() { this.phase = 'show'; this.t = -.55; this.index = 0; this.lit = null; this.tell('watch'); }
    update(dt) {
        if (this.over || dt <= 0) return;
        if (this.phase === 'ready') { if ((this.wait -= dt) <= 0) { this.tell('go'); this.begin(); } return; }
        this.time += dt; this.t += dt; if (this.stepped && (this.stepped.left -= dt) <= 0) this.stepped = null;
        if (this.phase === 'show') {
            const at = Math.floor(this.t/this.pace), on = this.t >= 0 && this.t%this.pace < this.pace*.72 ? this.steps[at] ?? null : null;
            if (on && (this.lit !== on || this.shown !== at)) { this.shown = at; this.tell('lit',{step:on}); }
            this.lit = on; if (this.t >= this.steps.length*this.pace+.1) { this.phase = 'repeat'; this.t = 0; this.lit = null; this.shown = -1; this.tell('repeat'); }
        } else if (this.phase === 'repeat') { if (this.t > 4) this.miss(); }
        else if (this.phase === 'pause' && this.t > 1.15) { if (this.next === 'begin') this.begin(); else this.show(); }
    }
    /** One step of the cat. */
    press(step) {
        if (this.phase !== 'repeat' || !STEPS.includes(step)) return false;
        this.stepped = {step,left:.28,good:step === this.steps[this.index]}; this.t = 0;
        if (!this.stepped.good) { this.miss(); return true; }
        this.tell('step',{step}); if (++this.index < this.steps.length) return true;
        this.round++; this.tell('cleared',{n:this.round});
        if (this.round >= DRILLS.length) this.end(3); else this.pause('begin');
        return true;
    }
    pause(next) { this.phase = 'pause'; this.t = 0; this.next = next; }
    miss() { this.hearts--; this.tell('miss'); if (this.hearts <= 0) this.end(drillStars(this.round)); else this.pause('show'); }
}
export const drillStars = cleared => cleared >= DRILLS.length ? 3 : cleared >= 4 ? 2 : cleared >= 2 ? 1 : 0;

// --- caps for the fountain ----------------------------------------------------------------------------------------------------
export const CAPS = 8, FLIGHT = .7;
export const tossStars = points => points >= 13 ? 3 : points >= 9 ? 2 : points >= 5 ? 1 : 0;
export class TossGame extends Round {
    constructor(ease = cfg => cfg,random = Math.random) {
        super(random); this.id = 'toss'; this.points = 0; this.thrown = 0; this.flight = null; this.results = []; this.drift = random()*6;
        this.cfg = ease({speed:.72,zoneWidth:.19}); this.bar = {}; initSkillQteRound(this.bar,this.cfg,{centerZone:true}); this.settle();
    }
    /** Where the cup floats, from 0 at the near rim to 1 at the far one. */
    get cup() { return .5+.33*Math.sin(this.drift); }
    settle() { this.bar.qteZoneStart = this.cup-this.bar.qteRoundZoneWidth/2; }
    update(dt) {
        if (this.over || dt <= 0 || !this.begun(dt)) return;
        this.time += dt;
        if (this.flight) {
            // The cup holds still until the cap has come down, so that what the eye saw is what counts.
            if ((this.flight.left -= dt) > 0) return;
            const {points} = this.flight; this.flight = null; this.points += points; this.results.push(points); this.tell('splash',{points});
            if (this.thrown >= CAPS) this.end(tossStars(this.points)); return;
        }
        const {bar} = this, speed = this.cfg.speed*(1+this.thrown*.045); this.drift += dt*(.55+this.thrown*.07);
        bar.qteMarker += bar.qteDirection*speed*dt; if (bar.qteMarker >= 1) { bar.qteMarker = 1; bar.qteDirection = -1; } else if (bar.qteMarker <= 0) { bar.qteMarker = 0; bar.qteDirection = 1; }
        this.settle();
    }
    throw() {
        if (this.phase !== 'play' || this.flight) return false;
        const off = Math.abs(this.bar.qteMarker-this.cup), w = this.bar.qteRoundZoneWidth;
        this.thrown++; this.flight = {left:FLIGHT,at:this.bar.qteMarker,points:off <= w/6 ? 2 : off <= w/2+.012 ? 1 : 0}; this.tell('throw');
        return true;
    }
}
