/** Rules for Project Pawl: a dark maze, one Xenorat that learns, and a cat with an alien on its back. */
import {initSkillQteRound,isSkillQteMarkerInZone,skillQteTimedOut,stepSkillQteMarker} from '../systems/skillQteRound.js';

export const TILE = 1.9, COLS = 17, ROWS = 13;
export const huntTiers = [
// chances, chase speed, prowl speed, seconds to spot, sight range, base odds of checking a hiding spot, odds added per repeat,
// seconds of sniffing before it opens one, seconds in the vents after a long stalk, seconds to restart a console, checkpoints,
// skill check marker speed and zone width
    {chances:3,chase:3.7,prowl:1.6,spot:.8,sight:8.5,check:0,learn:.12,sniff:3,breather:18,hack:6.5,checkpoints:true,marker:.74,zone:.19},
    {chances:2,chase:4.05,prowl:1.8,spot:.55,sight:9.5,check:.08,learn:.18,sniff:2.4,breather:13,hack:7.5,checkpoints:true,marker:.92,zone:.155},
    {chances:1,chase:4.1,prowl:1.9,spot:.45,sight:10.5,check:.1,learn:.2,sniff:2.2,breather:12,hack:7.5,checkpoints:false,marker:1,zone:.14}
];
const LUNGE_WINDUP = .45, LUNGE_SPEED = 6;
export const BREATH_SECONDS = 4.5, SPRINT_SECONDS = 5, LIFT_SECONDS = 18, HEARTBEAT_RANGE = 15, SAFE_SECONDS = 25, MAX_CANS = 4;
/** What an escape breaks for the rest of a Zen run, in turn. */
export const PAWL_PRIZES = ['ritual','beam','core'];
const CAT_R = .34, BEAST_R = .4, HEAD = .68, USE_RANGE = 1.25, STEPS = [[1,0],[-1,0],[0,1],[0,-1]];

export const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
/** Direction out of a piece of furniture and the distance to its side, negative inside. */
function away(p,s) {
    const dx = p.x-s.x, dz = p.z-s.z;
    if (s.r) { const d = Math.hypot(dx,dz) || .01; return [dx/d,dz/d,d-s.r]; }
    const ox = Math.abs(dx)-s.hx, oz = Math.abs(dz)-s.hz, sx = Math.sign(dx) || 1, sz = Math.sign(dz) || 1;
    if (ox <= 0 || oz <= 0) return ox > oz ? [sx,0,ox] : [0,sz,oz];
    const d = Math.hypot(ox,oz) || .01;
    return [sx*ox/d,sz*oz/d,d];
}
const turnTo = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
const clamp = (x,low,high) => Math.max(low,Math.min(high,x));
export const center = (c,r) => ({x:(c-(COLS-1)/2)*TILE,z:(r-(ROWS-1)/2)*TILE});
const colOf = x => Math.round(x/TILE+(COLS-1)/2), rowOf = z => Math.round(z/TILE+(ROWS-1)/2);
const id = (c,r) => r*COLS+c;

/** Maze with rooms and no dead ends, so there is always a second way out. */
export function buildMaze(random = Math.random) {
    const open = new Uint8Array(COLS*ROWS), rooms = [];
    const pick = list => list[Math.floor(random()*list.length)];
    const at = (c,r) => c > 0 && r > 0 && c < COLS-1 && r < ROWS-1 && open[id(c,r)] === 1;
    // Corridors run along the odd tiles.
    const stack = [[1,1]];
    open[id(1,1)] = 1;
    while (stack.length) {
        const [c,r] = stack.at(-1);
        const next = STEPS.map(([x,z]) => [c+x*2,r+z*2,c+x,r+z]).filter(([a,b]) => a > 0 && b > 0 && a < COLS-1 && b < ROWS-1 && !open[id(a,b)]);
        if (!next.length) { stack.pop(); continue; }
        const [a,b,mc,mr] = pick(next);
        open[id(a,b)] = open[id(mc,mr)] = 1;
        stack.push([a,b]);
    }
    // One room per corner region and one in the middle. Which corner holds what changes every run.
    const anchors = [[3,3],[13,3],[3,9],[13,9],[8,6]].map(([c,r]) => [clamp(c+pick([-1,0,1]),2,COLS-3),clamp(r+pick([-1,0,1]),2,ROWS-3)]);
    for (const [c,r] of anchors) {
        for (let a=c-1;a<=c+1;a++) for (let b=r-1;b<=r+1;b++) open[id(a,b)] = 1;
        rooms.push({c,r,...center(c,r)});
    }
    const exits = (c,r) => STEPS.filter(([x,z]) => at(c+x,r+z));
    const inRoom = (c,r) => rooms.some(o => Math.abs(o.c-c) < 2 && Math.abs(o.r-r) < 2);
    // Braid: open every dead end into the next corridor, then add a few extra loops.
    for (let pass=0;pass<3;pass++) for (let c=1;c<COLS-1;c++) for (let r=1;r<ROWS-1;r++) {
        if (!at(c,r) || inRoom(c,r) || exits(c,r).length !== 1) continue;
        const ways = STEPS.filter(([x,z]) => !at(c+x,r+z) && at(c+x*2,r+z*2));
        if (ways.length) { const [x,z] = pick(ways); open[id(c+x,r+z)] = 1; }
    }
    for (let i=0;i<5;i++) {
        const c = 1+Math.floor(random()*(COLS-2)), r = 1+Math.floor(random()*(ROWS-2));
        if (!at(c,r) && (at(c-1,r) && at(c+1,r) || at(c,r-1) && at(c,r+1))) open[id(c,r)] = 1;
    }
    return {open,rooms,at,inRoom,exits};
}

/** Achievements earned by one run. */
export function huntFeats(result,game) {
    if (result !== 'won') return [];
    return ['pawl-out',...(game.level > 0 ? ['pawl-hard'] : []),...(game.level > 1 ? ['pawl-nightmare'] : []),...(game.caughtTimes ? [] : ['pawl-ghost'])];
}

export class Hunt {
    reset(level = 0,random = Math.random) {
        const tier = huntTiers[level], maze = buildMaze(random);
        Object.assign(this,{level,random,tier,maze,elapsed:0,chances:tier.chances,caughtTimes:0,events:[],notice:'',noticeTime:0,
            breath:1,cloaked:false,winded:false,stamina:1,tired:false,cans:2,noise:null,flying:null,
            hidden:null,work:null,done:0,lift:null,held:0,grace:3,action:null,uses:{locker:0,box:0},throws:0,sinceSeen:99,cloaks:0,skill:null,skills:0,skillGap:0});
        const {rooms} = maze, corners = rooms.slice(0,4), middle = rooms[4];
        const startRoom = Math.floor(random()*4), exitRoom = 3-startRoom;
        this.start = corners[startRoom];
        this.exit = corners[exitRoom];
        this.consoles = [middle,...corners.filter((_,i) => i !== startRoom && i !== exitRoom)].map(room => {
            // With its back against a solid piece of wall, so it never stands in a doorway.
            const first = random() < .5 ? -1 : 1, slots = [0,-1,1].flatMap(dx => [first,-first].map(side => ({dx,side})));
            const wall = slots.find(({dx,side}) => !maze.at(room.c+dx,room.r+side*2)), {dx,side} = wall ?? slots[0];
            // A room with no such wall gets it free standing, with space to walk around.
            return {x:room.x+(wall ? dx*.8 : first*.55)*TILE,z:room.z+side*(wall ? TILE*1.5-.34 : TILE*.55),face:side < 0 ? 0 : Math.PI,room,on:false,time:0};
        });
        this.checkpoint = {x:this.start.x,z:this.start.z};
        this.place();
        this.xeno = {x:0,z:0,yaw:0,state:'vent',time:15,path:[],goal:null,suspicion:0,menace:0,search:0,last:null,replan:0,speed:0,near:99,gap:99,checking:null};
    }

    /** Lockers stand flush in corridor walls, boxes in room corners, grates wherever there is wall left over. */
    place() {
        const {random,maze} = this, walls = [];
        for (let r=1;r<ROWS-1;r++) for (let c=1;c<COLS-1;c++) {
            if (!maze.at(c,r)) continue;
            for (const [x,z] of STEPS) if (!maze.at(c+x,r+z)) {
                const p = center(c,r);
                walls.push({c,r,x:p.x+x*TILE*.5,z:p.z+z*TILE*.5,face:Math.atan2(-x,-z),front:{x:p.x+x*.2,z:p.z+z*.2},room:maze.inRoom(c,r)});
            }
        }
        for (let i=walls.length-1;i>0;i--) { const j = Math.floor(random()*(i+1)); [walls[i],walls[j]] = [walls[j],walls[i]]; }
        const taken = [];
        const take = (count,gap,fits) => {
            const got = [];
            for (const w of walls) {
                if (got.length === count) break;
                if (taken.includes(w) || !fits(w) || got.some(o => dist(o,w) < gap) || this.consoles.some(o => dist(o,w) < 1.6)) continue;
                got.push(w); taken.push(w);
            }
            return got;
        };
        /** The corners of a room, those between two solid walls first. */
        const nooks = (room,inset) => {
            const list = [[-1,-1],[1,-1],[-1,1],[1,1]].map(([sx,sz]) => ({sx,sz,x:room.x+sx*(TILE*1.5-inset),z:room.z+sz*(TILE*1.5-inset),roll:random(),
                gaps:+maze.at(room.c+sx*2,room.r+sz)+maze.at(room.c+sx,room.r+sz*2)}));
            return list.filter(p => !this.consoles.some(o => dist(o,p) < 1.6)).sort((a,b) => a.gaps-b.gaps || a.roll-b.roll);
        };
        const boxes = maze.rooms.filter(() => random() < .85).map(room => {
            const {sx,sz,x,z} = nooks(room,.5)[0];
            return {x,z,kind:'box',face:random()*6,front:{x:x-sx*.68,z:z-sz*.68}};
        });
        // The broken tube Pawl was kept in.
        this.pod = nooks(this.start,.62).find(p => !boxes.some(b => dist(b,p) < 1.5));
        const lockers = take(9,4.2,w => ![...boxes,this.pod].some(o => dist(o,w) < 1.45)).map(w => ({...w,kind:'locker'}));
        this.hides = [...lockers,...boxes];
        this.vents = take(6,6,w => dist(w,this.start) > 6 && !boxes.some(b => dist(b,w) < 1.45)).map(w => ({x:w.x,z:w.z,face:w.face,front:w.front}));
        this.loot = maze.rooms.flatMap(room => [0,1].map(() => ({x:room.x+(random()-.5)*TILE*1.7,z:room.z+(random()-.5)*TILE*.8,taken:false})));
        // Furniture nobody walks through, neither the cat nor the Xenorat. Round things have a radius, square ones half a width and half a depth.
        this.solids = [
            ...this.consoles.map(o => ({x:o.x,z:o.z,hx:.43,hz:.28})),
            ...boxes.map(o => ({x:o.x,z:o.z,r:.42})),
            ...lockers.map(o => { const along = Math.abs(Math.cos(o.face)) > .5; return {x:o.x+Math.sin(o.face)*.205,z:o.z+Math.cos(o.face)*.205,hx:along ? .435 : .205,hz:along ? .205 : .435}; }),
            {x:this.pod.x,z:this.pod.z,r:.5},
            ...[[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,z]) => ({x:this.exit.x+x*.72,z:this.exit.z+z*.72,r:.07}))
        ];
        // Where the Xenorat puts its feet on each tile, with room for its shoulders.
        this.stands = Array.from({length:COLS*ROWS},(_,i) => {
            const p = center(i%COLS,Math.floor(i/COLS));
            if (maze.at(i%COLS,Math.floor(i/COLS))) this.pushOut(p,BEAST_R+.04);
            return p;
        });
    }

    message(key,seconds = 2.8) { this.notice = key; this.noticeTime = seconds; }
    emit(name) { this.events.push(name); }

    // --- geometry -----------------------------------------------------------
    solidAt(x,z) { return !this.maze.at(colOf(x),rowOf(z)); }

    /** Keep a round body out of the walls. */
    pushOut(p,r = CAT_R,solids = this.solids) {
        for (let pass=0;pass<2;pass++) {
            const c = colOf(p.x), k = rowOf(p.z);
            for (let a=c-1;a<=c+1;a++) for (let b=k-1;b<=k+1;b++) {
                if (this.maze.at(a,b)) continue;
                const w = center(a,b), dx = p.x-clamp(p.x,w.x-TILE/2,w.x+TILE/2), dz = p.z-clamp(p.z,w.z-TILE/2,w.z+TILE/2), d = Math.hypot(dx,dz);
                if (d >= r) continue;
                if (d > 1e-6) { p.x += dx/d*(r-d); p.z += dz/d*(r-d); }
                else {
                    // Inside the block: leave by the nearest open side.
                    const side = STEPS.filter(([x,z]) => this.maze.at(a+x,b+z)).map(([x,z]) => ({x:w.x+x*(TILE/2+r),z:w.z+z*(TILE/2+r),sx:x}));
                    const best = side.sort((m,n) => dist(m,p)-dist(n,p))[0];
                    if (best) { if (best.sx) p.x = best.x; else p.z = best.z; }
                }
            }
            for (const s of solids) {
                const [dx,dz,d] = away(p,s), gap = r-d;
                if (gap > 0) { p.x += dx*gap; p.z += dz*gap; }
            }
        }
    }
    blocked(p,r) { return this.solids.some(s => away(p,s)[2] < r); }
    /** How far one can see from a toward b before a wall, up to the distance between them. */
    reach(a,b) {
        const d = dist(a,b), n = Math.ceil(d/.16);
        for (let i=1;i<n;i++) if (this.solidAt(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n)) return d*(i-1)/n;
        return d;
    }
    sees(a,b) { return this.reach(a,b) >= dist(a,b)-1e-6; }

    /** Walking distance in tiles from p to every tile. */
    field(p) {
        const steps = new Int16Array(COLS*ROWS).fill(-1), queue = [[colOf(p.x),rowOf(p.z)]];
        if (!this.maze.at(...queue[0])) return steps;
        steps[id(...queue[0])] = 0;
        for (let i=0;i<queue.length;i++) {
            const [c,r] = queue[i];
            for (const [x,z] of STEPS) if (this.maze.at(c+x,r+z) && steps[id(c+x,r+z)] < 0) {
                steps[id(c+x,r+z)] = steps[id(c,r)]+1; queue.push([c+x,r+z]);
            }
        }
        return steps;
    }
    walkFrom(field,p) { const n = field[id(colOf(p.x),rowOf(p.z))]; return n === undefined || n < 0 ? 99 : n*TILE; }
    route(from,to) {
        const field = this.field(to), path = [];
        let c = colOf(from.x), r = rowOf(from.z), left = field[id(c,r)];
        while (left > 0) {
            const [x,z] = STEPS.find(([x,z]) => this.maze.at(c+x,r+z) && field[id(c+x,r+z)] === left-1);
            c += x; r += z; left--;
            path.push(this.stands[id(c,r)]);
        }
        if (path.length) path[path.length-1] = {x:to.x,z:to.z};
        else path.push({x:to.x,z:to.z});
        return path;
    }

    // --- the cat ------------------------------------------------------------
    get finished() { return this.done === this.consoles.length; }
    nearest(list,p,range = USE_RANGE) { return list.filter(o => dist(o.front ?? o,p) < range).sort((a,b) => dist(a.front ?? a,p)-dist(b.front ?? b,p))[0]; }

    use(p) {
        if (this.held) return;
        if (this.hidden) { this.leaveHide(p); return; }
        if (this.work) { this.quit(); return; }
        const spot = this.nearest(this.consoles.filter(o => !o.on),p,1.5);
        if (spot) { this.work = spot; this.skillGap = 1.1+this.random()*.7; this.emit('hack'); this.message('hacking',2); return; }
        if (this.finished && !this.lift && dist(p,this.exit) < 1.6) {
            this.lift = {left:LIFT_SECONDS,open:false};
            this.emit('lift'); this.message('lift',4);
            return;
        }
        const hide = this.nearest(this.hides,p);
        if (hide) {
            const x = this.xeno;
            // Seen climbing in, it comes to look. It still sniffs first, and a held breath still works.
            this.hidden = {spot:hide,watched:x.state === 'chase' && this.sinceSeen < .5,time:0};
            this.breath = Math.max(.7,this.breath); this.winded = false;
            this.uses[hide.kind]++;
            this.emit('hide');
            this.message(this.uses[hide.kind] === 3 ? 'learnHide' : 'hidden');
            return;
        }
    }
    leaveHide(p) {
        const {spot} = this.hidden;
        this.hidden = null;
        p.x = spot.front.x; p.z = spot.front.z;
        this.pushOut(p);
        this.emit('unhide');
    }
    cloak() {
        if (this.held) return;
        if (this.cloaked) { this.cloaked = false; this.emit('exhale'); return; }
        if (this.winded || this.breath < .25) { this.message('winded',1.6); this.emit('empty'); return; }
        this.cloaked = true; this.cloaks++; this.emit('cloak');
    }
    toss(p,yaw) {
        if (this.held || this.flying) return;
        // From inside a locker or box it flies out through the front.
        if (this.hidden) p = this.hidden.spot.front;
        if (!this.cans) { this.message('noCans',1.6); this.emit('empty'); return; }
        const sx = Math.sin(yaw), sz = Math.cos(yaw), clear = this.reach(p,{x:p.x+sx*11,z:p.z+sz*11})-.35;
        // Furniture stops it too.
        let range = .6;
        while (range < clear && !this.blocked({x:p.x+sx*(range+.2),z:p.z+sz*(range+.2)},.1)) range += .1;
        this.cans--; this.throws++;
        this.flying = {from:{x:p.x,z:p.z},to:{x:p.x+sx*range,z:p.z+sz*range},time:0,length:.35+range*.05};
        this.emit('toss');
        if (this.throws === 3) this.message('learnCan');
    }

    /** Sound travels along corridors, not through walls. `origin` is where a thrown can came from. */
    sound(p,range,kind,origin = null) {
        const x = this.xeno;
        this.noise = {x:p.x,z:p.z,range,life:.8,kind};
        const loud = kind === 'can' || kind === 'spark';
        if (x.state === 'vent' || x.state === 'chase' || this.held || !loud && ['open','lunge'].includes(x.state)) return;
        const d = Math.min(this.walkFrom(this.field(p),x),dist(p,x)*2);
        if (d > range) return;
        // After a few cans it goes for whoever threw them.
        const fooled = !origin || this.random() > Math.min(.6,(this.throws-3)*this.tier.learn);
        if (loud) this.lunge(fooled ? p : origin);
        else this.investigate(p,7,kind === 'run');
        if (fooled) return;
        // It smells where the can came from, so it sniffs at that door first.
        if (this.hidden) x.plan = [this.hidden.spot];
        this.emit('notFooled');
    }
    /** `rush` is for running paws: it does not see the cat yet, but it comes fast. */
    investigate(p,seconds,rush = false) {
        const x = this.xeno;
        if (!(x.state === 'search' && !x.arrived && x.hissed > this.elapsed-3)) { this.emit(rush ? 'heard' : 'hiss'); x.hissed = this.elapsed; }
        Object.assign(x,{state:'search',last:{x:p.x,z:p.z},search:seconds,path:[],replan:0,goal:null,arrived:false,checking:null,rush,plan:[]});
    }
    /** A crash somewhere: it crouches for a moment, then throws itself at the spot. */
    lunge(p) {
        Object.assign(this.xeno,{state:'lunge',last:{x:p.x,z:p.z},windup:LUNGE_WINDUP,leap:0,path:[],replan:0,goal:null,checking:null,atDoor:false,plan:[]});
        this.emit('lunge');
    }
    pounceAt(dt) {
        const x = this.xeno;
        if ((x.windup -= dt) > 0) { x.yaw += clamp(turnTo(Math.atan2(x.last.x-x.x,x.last.z-x.z)-x.yaw),-dt*9,dt*9); return; }
        const d = dist(x,x.last);
        // The last stretch is one long jump, if nothing is in the way.
        if (!x.leap && d < 2.6 && d > .9 && this.sees(x,x.last) && this.roomy(x,x.last)) x.span = d;
        if (x.span) x.leap = clamp(1-d/x.span,.01,1);
        x.flown = (x.flown ?? 0)+dt;
        if (!this.go(dt,x.last,x.span ? LUNGE_SPEED*1.2 : LUNGE_SPEED) && x.flown < 7) return;
        Object.assign(x,{state:'search',search:5,arrived:true,goal:null,path:[],leap:0,span:0,flown:0,pause:.6,turn:1});
        this.emit('slam');
        if (!x.plan?.length) this.planChecks();
    }

    update(dt,p,{sneaking = false,running = false,moving = false} = {}) {
        this.events = [];
        this.elapsed += dt; this.noticeTime -= dt; this.grace -= dt; this.sinceSeen += dt;
        if (this.noise && (this.noise.life -= dt) <= 0) this.noise = null;
        if (this.held > 0) {
            if ((this.held -= dt) > 0) return null;
            if (this.chances <= 0) return 'lost';
            this.respawn(p);
            return null;
        }
        if (this.hidden) {
            this.hidden.time += dt;
            Object.assign(p,{x:this.hidden.spot.x,z:this.hidden.spot.z});
            moving = running = false;
        } else this.pushOut(p);

        // Breath and legs
        if (this.cloaked) {
            if ((this.breath -= dt/BREATH_SECONDS) <= 0) { this.breath = 0; this.cloaked = false; this.winded = true; this.emit('gasp'); this.message('gasp'); this.sound(p,7,'gasp'); }
        } else if ((this.breath = Math.min(1,this.breath+dt/(this.hidden ? 5 : 14))) > .5) this.winded = false;
        if (running && moving) { if ((this.stamina -= dt/SPRINT_SECONDS) <= 0) { this.stamina = 0; this.tired = true; } }
        else if ((this.stamina = Math.min(1,this.stamina+dt/(moving ? 9 : 6))) > .35) this.tired = false;

        // Noise the cat makes
        this.step = (this.step ?? 0)-dt;
        if (moving && !sneaking && this.step <= 0) {
            this.step = running ? .45 : .9;
            this.sound(p,running ? 14 : 4,running ? 'run' : 'step');
        }
        if (this.flying && (this.flying.time += dt) >= this.flying.length) {
            const {to,from} = this.flying;
            this.flying = null;
            this.emit('clatter'); this.sound(to,19,'can',from);
        }
        for (const can of this.loot) if (!can.taken && this.cans < MAX_CANS && !this.hidden && dist(can,p) < .7) {
            can.taken = true; this.cans++; this.emit('can');
        }
        this.console(dt,p,moving);
        if (this.lift && !this.lift.open) {
            this.lift.ping = (this.lift.ping ?? 0)-dt;
            if (this.lift.ping <= 0) { this.lift.ping = 3; this.emit('klaxon'); this.sound(this.exit,40,'lift'); }
            if ((this.lift.left -= dt) <= 0) { this.lift.open = true; this.emit('liftOpen'); this.message('liftOpen',4); }
        }
        this.hunt(dt,p,{sneaking,running,moving});
        if (this.held) return null;
        if (this.lift?.open && !this.hidden && dist(p,this.exit) < .95) return 'won';
        this.action = this.context(p);
        return null;
    }
    context(p) {
        if (this.hidden) return 'leave';
        if (this.work) return 'stop';
        if (this.nearest(this.consoles.filter(o => !o.on),p,1.5)) return 'console';
        if (this.finished && !this.lift && dist(p,this.exit) < 1.6) return 'lift';
        return this.nearest(this.hides,p)?.kind ?? null;
    }

    /** Pawl restarts a console with his mind. It is slow and loud, but progress is kept. */
    console(dt,p,moving) {
        const spot = this.work;
        if (!spot) return;
        if (moving || this.cloaked || dist(p,spot) > 1.9) { this.quit(); return; }
        this.check(dt);
        const before = Math.floor(spot.time/1.5);
        spot.time += dt;
        if (Math.floor(spot.time/1.5) > before) { this.emit('hum'); this.sound(spot,10,'console'); }
        if (spot.time < this.tier.hack) return;
        spot.on = true; this.work = this.skill = null; this.done++;
        this.checkpoint = {x:spot.room.x,z:spot.room.z};
        this.emit('console');
        this.message(this.finished ? 'allOn' : 'consoleOn',4);
        this.sound(spot,40,'console');
    }

    /** Walking away in the middle of a check counts as a miss. */
    quit() {
        if (this.skill) this.judge(false);
        this.work = null; this.emit('hackStop');
    }
    /** Every few seconds a marker sweeps past a zone, the same check as catching a rat. */
    check(dt) {
        if (!this.skill) {
            if ((this.skillGap -= dt) > 0 || this.work.time > this.tier.hack-1.2) return;
            this.skill = {warn:.45,cfg:{speed:this.tier.marker,zoneWidth:this.tier.zone}};
            initSkillQteRound(this.skill,this.skill.cfg);
            this.emit('skillWarn');
            return;
        }
        // A short chime first, so nobody is caught looking the other way.
        if (this.skill.warn > 0) { this.skill.warn -= dt; return; }
        stepSkillQteMarker(this.skill,this.skill.cfg,dt);
        if (skillQteTimedOut(this.skill)) this.judge(false);
    }
    /** The player pressed the button. */
    strike() { if (this.skill && this.skill.warn <= 0) this.judge(isSkillQteMarkerInZone(this.skill)); }
    judge(hit) {
        const spot = this.work;
        this.skill = null; this.skillGap = 1.5+this.random()*1.6;
        if (hit) { this.skills++; spot.time += .7; this.emit('skillHit'); return; }
        spot.time = Math.max(0,spot.time-1.4);
        this.emit('skillMiss'); this.message('skillMiss',1.8);
        this.sound(spot,26,'spark');
    }
    /** How hard the heart beats, 0 to 1. Walls do not help, distance does. */
    get fear() { return this.xeno.state === 'vent' ? 0 : clamp(1-Math.min(this.xeno.near,this.xeno.gap*1.5)/HEARTBEAT_RANGE,0,1); }

    /** 1 when it starts to sniff at the cat's hiding place, 0 when the door flies open. */
    get sniffing() {
        const x = this.xeno;
        return this.hidden && !this.held && x.state === 'open' && x.checking === this.hidden.spot && x.atDoor ? clamp(x.opening/this.tier.sniff,0,1) : 0;
    }

    // --- the Xenorat ----------------------------------------------------------
    /** Can it see the cat right now? */
    spots(p,{sneaking,moving}) {
        const x = this.xeno, d = dist(x,p);
        if (this.hidden || this.grace > 0) return false;
        if (this.cloaked) return d < .85;
        if (d < 1.15) return true;
        const facing = Math.cos(turnTo(Math.atan2(p.x-x.x,p.z-x.z)-x.yaw));
        const range = this.tier.sight*(sneaking ? .62 : moving ? 1 : .75);
        return d < range && facing > (x.state === 'chase' ? -.1 : .5) && this.sees(x,p);
    }

    hunt(dt,p,cat) {
        const x = this.xeno, field = this.field(p);
        x.near = x.state === 'vent' ? 99 : this.walkFrom(field,x); x.gap = dist(x,p);
        x.time -= dt;
        const from = {x:x.x,z:x.z};
        if (x.state === 'vent') {
            if (x.time <= 0) this.emerge(p,field);
            x.moving = false;
            return;
        }
        const seen = this.spots(p,cat);
        // Staying close for long fills the menace gauge. Then it backs off into the vents, so the player can breathe.
        x.menace = clamp(x.menace+dt*(x.near < 9 ? 1/26 : -1/40),0,1);
        if (seen) {
            const d = dist(x,p);
            x.suspicion += dt/this.tier.spot*(d < 3 ? 1.8 : d < 6 ? 1.1 : .75);
            x.last = {x:p.x,z:p.z};
            if (x.suspicion >= 1 || x.state === 'chase') {
                if (x.state !== 'chase') { this.emit('scream'); this.message('seen',1.6); }
                Object.assign(x,{state:'chase',checking:null,leap:0,span:0});
                x.suspicion = 1; this.sinceSeen = 0;
            } else x.pause = .15;
        } else x.suspicion = Math.max(0,x.suspicion-dt*.45);
        // A cat that hides in plain sight gets pulled out.
        if (this.hidden?.watched && x.state === 'chase') { this.hidden.watched = false; Object.assign(x,{state:'open',checking:this.hidden.spot,path:[],replan:0,atDoor:false}); }

        x.pause = (x.pause ?? 0)-dt;
        if (x.state === 'chase') this.chase(dt,p);
        else if (x.state === 'lunge') this.pounceAt(dt);
        else if (x.state === 'open') this.openSpot(dt,p);
        else if (x.state === 'search') this.searchAround(dt,p);
        else if (x.state === 'retreat') this.retreat(dt);
        else this.prowl(dt,p,field);
        x.speed = dist(x,from)/dt; x.moving = x.speed > .3;
        if (!this.hidden && !this.held && this.grace <= 0 && dist(x,p) < (this.cloaked ? .6 : .95)) this.grab(p);
    }
    go(dt,goal,speed) {
        const x = this.xeno;
        if (x.replan <= 0 || !x.path.length) { x.path = this.route(x,goal); x.replan = .4; }
        x.replan -= dt;
        // Cut corners when the next tile but one is in plain view.
        while (x.path.length > 1 && (dist(x,x.path[0]) < .25 || this.sees(x,x.path[1]) && this.roomy(x,x.path[1]))) x.path.shift();
        const next = x.path[0], d = dist(x,next);
        if (d < .12) { if (x.path.length > 1) x.path.shift(); return dist(x,goal) < .4; }
        const angle = Math.atan2(next.x-x.x,next.z-x.z), turn = turnTo(angle-x.yaw);
        x.yaw += clamp(turn,-dt*7,dt*7);
        const from = {x:x.x,z:x.z}, step = Math.min(d,speed*dt*(Math.abs(turn) > 1.2 ? .35 : 1));
        x.x += (next.x-x.x)/d*step; x.z += (next.z-x.z)/d*step;
        this.squeeze(x);
        // Rubbing against furniture: close enough counts, and it looks for the next step.
        x.rub = dist(x,from) < step*.3 ? (x.rub ?? 0)+dt : 0;
        if (x.rub > .25) { x.rub = 0; if (x.path.length > 1 && d < .9) x.path.shift(); else if (x.path.length === 1 && d < .7) return true; }
        return dist(x,goal) < .4;
    }
    /** Keep the shoulders out of walls and furniture, and the long skull out of the furniture too. */
    squeeze(x) {
        this.pushOut(x,BEAST_R);
        const fx = Math.sin(x.yaw), fz = Math.cos(x.yaw), head = {x:x.x+fx*HEAD,z:x.z+fz*HEAD};
        for (const s of this.solids) {
            const [dx,dz,d] = away(head,s), gap = .24-d;
            if (gap <= 0) continue;
            // Mostly it turns its head aside, a little it steps back.
            const side = fz*dx-fx*dz;
            x.yaw += Math.sign(side || 1)*Math.min(gap,.12)*.9;
            x.x += dx*gap*.35; x.z += dz*gap*.35;
        }
        this.pushOut(x,BEAST_R);
    }
    /** Wide enough to walk straight, not only to look. */
    roomy(a,b) {
        const d = dist(a,b) || 1, nx = -(b.z-a.z)/d*.42, nz = (b.x-a.x)/d*.42;
        for (let at=0;at<=d;at+=.2) { const p = {x:a.x+(b.x-a.x)*at/d,z:a.z+(b.z-a.z)*at/d}; if (this.blocked(p,BEAST_R)) return false; }
        return this.sees({x:a.x+nx,z:a.z+nz},{x:b.x+nx,z:b.z+nz}) && this.sees({x:a.x-nx,z:a.z-nz},{x:b.x-nx,z:b.z-nz});
    }

    chase(dt,p) {
        const x = this.xeno;
        // For a moment after losing sight it still knows where the cat went.
        if (this.sinceSeen < .9 && !this.hidden && !this.cloaked) x.last = {x:p.x,z:p.z};
        const speed = this.tier.chase*(1+.03*this.done);
        const there = this.go(dt,x.last,speed);
        if (there && this.sinceSeen > .4) { this.investigate(x.last,9+2*this.level); this.emit('lost'); }
    }
    searchAround(dt,p) {
        const x = this.xeno;
        if (!x.arrived) {
            if (this.go(dt,x.last,this.tier.prowl*(x.rush ? 2.1 : 1.5))) { x.arrived = true; x.goal = null; if (!x.plan?.length) this.planChecks(); }
            return;
        }
        if ((x.search -= dt) <= 0) { x.state = 'prowl'; x.goal = null; return; }
        if (x.plan?.length) { Object.assign(x,{state:'open',checking:x.plan.shift(),path:[],replan:0,atDoor:false}); return; }
        if (x.pause > 0) { x.yaw += dt*2.2*(x.turn ?? 1); return; }
        if (!x.goal || this.go(dt,x.goal,this.tier.prowl*1.15)) {
            const near = this.tilesAround(x.last,5);
            x.goal = near[Math.floor(this.random()*near.length)];
            x.path = []; x.replan = 0; x.pause = .5+this.random()*.7; x.turn = this.random() < .5 ? -1 : 1;
        }
    }
    /** The more often a kind of hiding spot was used, the likelier it gets opened. */
    planChecks() {
        const {check,learn} = this.tier;
        this.xeno.plan = this.hides.filter(h => !(h.safe > this.elapsed) && dist(h,this.xeno) < 5.5 && this.random() < check+learn*Math.max(0,this.uses[h.kind]-2))
            .sort((a,b) => dist(a,this.xeno)-dist(b,this.xeno)).slice(0,1);
    }
    openSpot(dt,p) {
        const x = this.xeno, spot = x.checking;
        if (!spot) { x.state = 'search'; return; }
        if (!x.atDoor) {
            if (this.go(dt,spot.front,this.tier.prowl*1.4)) { x.atDoor = true; x.opening = this.tier.sniff; this.emit('sniff'); if (this.hidden?.spot === spot) this.message('sniff',2.4); }
            return;
        }
        x.yaw += clamp(turnTo(Math.atan2(spot.x-x.x,spot.z-x.z)-x.yaw),-dt*8,dt*8);
        const before = x.opening;
        x.opening -= dt;
        if (before > .7 && x.opening <= .7) this.emit('rattle');
        if (x.opening > 0) return;
        spot.opened = this.elapsed;
        this.emit('open');
        if (this.hidden?.spot === spot) {
            // Holding their breath at the right moment is what gets them past an open door.
            if (!this.cloaked) { this.grab(p); return; }
            // Fooled, it leaves this place alone and goes to look somewhere else.
            spot.safe = this.elapsed+SAFE_SECONDS;
            Object.assign(x,{state:'prowl',checking:null,plan:[],goal:this.farFrom(p),path:[],replan:0,pause:.9,suspicion:0,atDoor:false});
            this.emit('closeCall'); this.message('closeCall');
            return;
        }
        x.checking = null; x.state = 'search'; x.arrived = true;
    }
    /** Wander with a purpose: its patrol leans toward the part of the lab the cat is in. */
    prowl(dt,p,field) {
        const x = this.xeno;
        if (x.menace >= 1) {
            const vent = [...this.vents].sort((a,b) => dist(a,x)-dist(b,x))[0];
            Object.assign(x,{state:'retreat',goal:vent.front,path:[],replan:0,vent});
            return;
        }
        if (x.pause > 0) return;
        if (x.goal && !this.go(dt,x.goal,this.tier.prowl*(1+.06*this.done))) return;
        const want = 6-this.level+Math.floor(this.random()*7), tiles = [];
        for (let i=0;i<field.length;i++) if (field[i] >= 0 && Math.abs(field[i]-want) < 2) tiles.push(center(i%COLS,Math.floor(i/COLS)));
        x.goal = tiles[Math.floor(this.random()*tiles.length)] ?? p;
        x.path = []; x.replan = 0; x.pause = .4+this.random()*1.2;
    }
    retreat(dt) {
        const x = this.xeno;
        if (!this.go(dt,x.goal,this.tier.prowl*1.4)) return;
        Object.assign(x,{state:'vent',time:this.tier.breather*(.8+this.random()*.5)-2*this.done,menace:0,suspicion:0});
        this.emit('ventIn');
    }
    emerge(p,field) {
        const x = this.xeno;
        const ways = this.vents.map(v => ({v,n:this.walkFrom(field,v.front)})).filter(({v,n}) => n > 9 && !this.sees(v.front,p)).sort((a,b) => a.n-b.n);
        const {v} = ways[Math.floor(this.random()*Math.min(3,ways.length))] ?? {v:[...this.vents].sort((a,b) => dist(b,p)-dist(a,p))[0]};
        Object.assign(x,{x:v.front.x,z:v.front.z,yaw:v.face,state:'prowl',goal:null,path:[],replan:0,menace:0,suspicion:0,pause:1.2,vent:v,checking:null});
        v.used = this.elapsed;
        this.emit('ventOut');
    }
    /** A tile well away from p, for when it gives up. */
    farFrom(p) {
        const field = this.field(p), tiles = [];
        field.forEach((n,i) => { if (n >= 9) tiles.push(center(i%COLS,Math.floor(i/COLS))); });
        return tiles[Math.floor(this.random()*tiles.length)] ?? this.exit;
    }
    tilesAround(p,range) {
        const field = this.field(p), out = [];
        field.forEach((n,i) => { if (n >= 0 && n <= range) out.push(center(i%COLS,Math.floor(i/COLS))); });
        return out.length ? out : [p];
    }

    grab(p) {
        this.chances--; this.caughtTimes++;
        this.held = 2.4; this.work = this.skill = null; this.cloaked = false; this.flying = null;
        this.xeno.yaw = Math.atan2(p.x-this.xeno.x,p.z-this.xeno.z);
        this.emit('caught');
        this.message(this.chances > 0 ? 'caught' : 'over',3);
    }
    /** Pawl drags the cat back to the last console. The Xenorat keeps what it has learned. */
    respawn(p) {
        const spot = this.tier.checkpoints ? this.checkpoint : this.start;
        this.held = 0; this.hidden = null; this.breath = 1; this.winded = false; this.stamina = 1; this.tired = false;
        this.cans = Math.max(1,this.cans); this.grace = 3;
        p.x = spot.x; p.z = spot.z;
        this.pushOut(p);
        Object.assign(this.xeno,{state:'vent',leap:0,span:0,time:7,menace:0,suspicion:0,path:[],checking:null,atDoor:false,moving:false});
        this.emit('respawn');
        this.message('respawn',3);
    }

}
