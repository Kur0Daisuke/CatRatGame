import {HX,HZ,PERFECT,cast,gap,sees} from './ratshotGeometry.js';

/** Who can wait at the end of a floor, where, and what the first win over them is worth. The first four floors keep this order. */
export const ENCOUNTERS = {
    tank:{room:'garage',hat:'helmet'},
    champion:{room:'ring',hat:'gloves',health:[90,8]},
    summoner:{room:'chamber',hat:'hood',health:[58,6]},
    alien:{room:'lab',hat:'antenna',health:[60,6]}
};
export const BOSSES = Object.keys(ENCOUNTERS);
/** Beyond the first four floors every set of four holds each boss once, and no boss comes twice in a row. `plan` remembers what was drawn. */
export function encounterOn(game,floor) {
    const plan = game.plan;
    while (plan.length < floor) {
        const set = game.shuffle(BOSSES);
        if (set[0] === plan.at(-1)) set.push(set.shift());
        plan.push(...set);
    }
    return plan[floor-1];
}
/** Bosses gain patterns on the way down, and only a little health. */
export const bossHealth = (id,floor) => { const [base,step] = ENCOUNTERS[id].health; return base+step*Math.max(0,floor-1-BOSSES.indexOf(id)); };
export const tankHealth = floor => 1+.15*(floor-1);

const key = 'catrat-ratshot-bosses-v1';
/** Bosses beaten at least once and the deepest floor cleared, on this device. */
export function bossRecord() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Private storage may be unavailable. */ }
    return {beaten:BOSSES.filter(id => Array.isArray(saved?.beaten) && saved.beaten.includes(id)),floor:Number.isInteger(saved?.floor) && saved.floor > 0 ? saved.floor : 0};
}
export function recordBoss(id,floor) {
    const old = bossRecord(), first = !old.beaten.includes(id), best = floor > old.floor;
    const record = {beaten:first ? [...old.beaten,id] : old.beaten,floor:Math.max(floor,old.floor)};
    try { localStorage.setItem(key,JSON.stringify(record)); } catch { /* Private storage may be unavailable. */ }
    return {...record,first,best};
}

const wrap = a => Math.atan2(Math.sin(a),Math.cos(a)), yaw = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
export const vulnerable = (r,time) => Object.assign(r,{state:'recover',t:time,lock:null,combo:0,chain:0,goal:null});

// --- targets that are not rats ----------------------------------------------------------
export const EMITTER = {x:0,z:-1};
const PADS = [[4.9,-3.6],[-4.9,-3.6],[0,5.5]], RELAYS = [[-5.5,-1.8],[5.5,-1.8]];
const SEAL = 3, CAST = 3, RELAY = 10, HELPERS = 3;
export function furnishBoss(g) {
    g.nodes = g.encounter === 'summoner' ? PADS.map(([x,z],id) => ({id,kind:'sigil',x,z,hp:0,full:SEAL,t:0,live:false})) :
        g.encounter === 'alien' ? RELAYS.map(([x,z],id) => ({id,kind:'relay',x,z,home:z,hp:RELAY,full:RELAY,t:0,live:false})) : [];
}
/** Nothing the boss has started outlives a change of round or the end of the fight. */
export function calm(g) {
    g.shock = g.toss = g.beam = g.field = null;
    for (const n of g.nodes) if (n.kind === 'sigil') n.live = false;
}
export function dismiss(g) {
    calm(g); for (const n of g.nodes) n.live = false;
    g.shots = []; g.hatch = [];
    for (const r of g.rats) if (r !== g.boss && r.state !== 'flag') Object.assign(r,{state:'flag',t:.5,hp:0,height:0,goal:null,lock:null});
}
export function hitNode(g,n,damage) {
    if (!n.live) return;
    n.hp -= damage; n.flash = .12; g.emit('nodeHit',n);
    if (n.hp > 0) return;
    n.hp = 0; n.live = false; g.emit(n.kind === 'sigil' ? 'sealed' : 'relay',n);
    if (n.kind === 'sigil') g.boss.broken = true;
    else if (g.nodes.every(o => !o.live)) { g.boss.shield = false; g.beam = null; vulnerable(g.boss,2.6); g.emit('unshielded',g.boss); }
}
/** How much of a shot gets through while the boss is on guard. */
export function ward(r) {
    if (r.shield) return 0;
    return r.kind === 'champion' || r.state === 'recover' ? 1 : .5;
}
export function nextRound(g,r) {
    calm(g);
    if (r.kind === 'alien' && r.round === 2) { r.shield = true; for (const n of g.nodes) n.live = true; }
}

// --- the Summoner ----------------------------------------------------------------------
export const helpers = g => g.rats.filter(r => r.extra && r.state !== 'flag' && !r.gone).length;
const CALLED = [['recruit'],['boxer','pouncer'],['boxer','recruit','berserker']];
function wander(g,r,cat,dt) {
    if (!r.goal || gap(r,r.goal) < .2 || (r.rest = (r.rest ?? 0)-dt) <= 0) { g.seekGoal(r,cat); r.rest = 2; }
    if (!r.goal) return;
    const d = gap(r,r.goal), step = Math.min(d,r.def.speed*dt); if (d < .1) return;
    r.x += (r.goal.x-r.x)/d*step; r.z += (r.goal.z-r.z)/d*step; r.moving = true;
}
function light(g,r) {
    // Never the same pad twice in a row, and the first one is in plain sight.
    const free = g.nodes.filter(n => !n.live && n.id !== r.pad), n = r.pad === undefined ? g.nodes[0] : free[Math.floor(g.random()*free.length)];
    r.pad = n.id; Object.assign(n,{live:true,hp:SEAL,t:CAST}); g.emit('sigil',n);
}
function volley(g,r,cat) {
    if (r.t > 0) return;
    const wide = r.round ? [-.5,-.25,0,.25,.5] : [-.28,0,.28];
    for (const fan of wide) g.shoot(r,cat,0,{fan,speed:4.8,kind:'hex'});
    r.state = 'move'; r.wait = r.kind === 'alien' ? .7 : 1.1;
}
function summoner(g,r,dt,cat) {
    r.yaw = yaw(r,cat);
    if (r.state === 'recover') { if (r.t <= 0) { r.state = 'move'; r.wait = .8; } return; }
    if (r.state === 'aim') return volley(g,r,cat);
    if (r.state === 'cast') {
        if (r.second > 0 && (r.second -= dt) <= 0) light(g,r);
        for (const n of g.nodes) {
            if (!n.live || (n.t -= dt) > 0) continue;
            n.live = false;
            if (helpers(g) >= HELPERS || g.rats.length >= 8) continue;
            const pool = CALLED[r.round], rat = g.addRat(pool[r.calls++%pool.length],n); rat.extra = true; rat.t = 1; g.emit('summoned',n);
        }
        if (!g.nodes.some(n => n.live) && !(r.second > 0)) vulnerable(r,r.broken ? 2.5 : 1.4);
        return;
    }
    r.wait -= dt; wander(g,r,cat,dt);
    if (r.wait > 0 || g.ghost) return;
    if (r.pattern++%2 === 0 && helpers(g) < HELPERS && g.rats.length < 8) {
        Object.assign(r,{state:'cast',broken:false,second:r.round === 2 ? 1.1 : 0,goal:null}); light(g,r);
        if (g.twist) {
            // Further down he does not stay to be found.
            const n = g.nodes[r.pad], side = n.x ? {x:n.x*.55,z:n.z-1.6} : {x:1.7,z:n.z-1.2};
            if (g.free(side) && gap(side,cat) > 2) { g.emit('smoke',r); Object.assign(r,side); g.emit('smoke',r); }
        }
    } else { r.state = 'aim'; r.t = .8; g.emit('alert',r,{rat:r}); }
}

// --- the visitor in the laboratory --------------------------------------------------------
const BEAM = {preview:1.2,lock:.5,sweep:1.15,wide:.13}, FIELD = {r:3.3,warm:1,life:5.2};
const SPOTS = [[-3,1.2],[3,1.2],[-2.4,-4.4],[2.4,-4.4]];
/** The beam leaves through the glass of the emitter, so only furniture stops it. */
const lit = (g,p) => sees(EMITTER,p,g.boxes.filter(b => b.kind !== 'emitter'));
export const beamReach = (g,angle) => cast(EMITTER,Math.sin(angle),Math.cos(angle),24,g.boxes.filter(b => b.kind !== 'emitter'))?.t ?? 24;
function shine(g,cat,short) {
    const arc = short ? .95 : 1.25, dir = g.random() < .5 ? -1 : 1, mid = yaw(EMITTER,cat);
    g.beam = {...EMITTER,phase:'preview',t:short ? .85 : BEAM.preview,arc,dir,from:mid-dir*arc/2,angle:mid-dir*arc/2,speed:arc/BEAM.sweep};
    g.emit('beam',g.beam,{phase:'preview'});
}
function sweep(g,r,dt,cat) {
    const b = g.beam;
    if ((b.t -= dt) <= 0 && b.phase !== 'sweep') { b.phase = b.phase === 'preview' ? 'lock' : 'sweep'; b.t = BEAM[b.phase]; g.emit('beam',b,{phase:b.phase}); return; }
    if (b.phase !== 'sweep') return;
    const before = b.angle; b.angle += b.dir*b.speed*dt;
    const d = gap(b,cat), off = wrap(yaw(b,cat)-before)*b.dir, passed = wrap(b.angle-before)*b.dir, slack = Math.asin(Math.min(1,(BEAM.wide+.24)/Math.max(d,.4)));
    if (off > -slack && off < passed+slack && lit(g,cat)) g.hurt(cat,r);
    if (b.t <= 0) { g.beam = null; vulnerable(r,r.round === 2 ? 1.9 : 2.1); }
}
export function bossThreat(g,p) {
    const b = g.beam; if (!b || b.phase === 'preview') return null;
    const soon = b.phase === 'sweep' ? PERFECT : PERFECT-b.t; if (soon <= 0) return null;
    const off = wrap(yaw(b,p)-b.angle)*b.dir, slack = Math.asin(Math.min(1,.4/Math.max(gap(b,p),.4)));
    return off > -slack && off < b.speed*soon+slack && lit(g,p) ? b : null;
}
/** A loose shot near the field leans in, whoever fired it, and the middle swallows it. */
export function pull(g,s,dt) {
    const f = g.field; if (!f || f.t < FIELD.warm || s.kind === 'can') return;
    const x = f.x-s.x, z = f.z-s.z, d = Math.hypot(x,z);
    if (d >= FIELD.r) return;
    if (d < .34) { s.dead = true; g.emit('swallow',f); return; }
    const k = dt*(1.5+7*(1-d/FIELD.r)), dx = s.dx+x/d*k, dz = s.dz+z/d*k, n = Math.hypot(dx,dz) || 1;
    s.dx = dx/n; s.dz = dz/n;
}
function alien(g,r,dt,cat) {
    r.yaw = yaw(r,cat); r.age = (r.age ?? 0)+dt;
    // Further down the relays slide along their rails.
    if (g.twist) for (const n of g.nodes) if (n.live) n.z = n.home+1.5*Math.sin(r.age*.9+n.id*Math.PI);
    if (r.state === 'recover') { if (r.t <= 0) { r.state = 'move'; r.wait = .5; } return; }
    if (r.state === 'aim') return volley(g,r,cat);
    if (r.state === 'beam') return sweep(g,r,dt,cat);
    if (r.state === 'field') {
        const f = g.field; f.t += dt;
        if ((r.shot -= dt) <= 0) { r.shot = 1; for (const fan of [-.4,0,.4]) g.shoot(r,cat,0,{fan,speed:4.8,kind:'hex'}); }
        if (f.t >= FIELD.life) { g.field = null; vulnerable(r,2.1); }
        return;
    }
    r.wait -= dt; wander(g,r,cat,dt);
    if (r.wait > 0 || g.ghost) return;
    const turn = r.pattern++;
    if (r.round === 1 && turn%2 === 0) {
        const at = SPOTS.map(([x,z]) => ({x,z})).sort((a,b) => gap(a,cat)-gap(b,cat))[0];
        g.field = {...at,t:0,r:FIELD.r,warm:FIELD.warm}; r.state = 'field'; r.shot = 1.5; r.goal = null; g.emit('field',at);
    } else if (r.round === 0 && turn%2 === 1) { r.state = 'aim'; r.t = .8; g.emit('alert',r,{rat:r}); }
    else { r.state = 'beam'; r.goal = null; shine(g,cat,r.round === 2); }
}
export const ACTS = {summoner,alien};
