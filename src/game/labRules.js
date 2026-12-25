import {clear,dist,entry,navigation,obstacle,pushOut} from './heistRules.js';

export const MISSIONS = ['power','papers','meltdown'];
export const labTiers = [
// seconds, rats, rat speed, time to spot, strikes, cheese lures, repair delay, repair time, escape seconds
    [190,2,.95,1.5,4,4,28,5.5,32], [165,3,1.05,1.3,4,3,20,4.5,25]
];
export const WORK_SECONDS = 1.3;
export const GATE_SECONDS = 10;
export const HOLD_SECONDS = 2;
export const TRACTOR_RADIUS = 1.3;
export const ARM_LENGTH = 1.3;
export const CAMERA_RANGE = 4.8;
const EAT_SECONDS = 4.5, SMELL = 6.5, USE_RANGE = 1.4;
const TAU = Math.PI*2;
const clamp = (x,n) => Math.max(-n,Math.min(x,n));
const turnTo = angle => Math.atan2(Math.sin(angle),Math.cos(angle));

/** A different mission from the last one, whenever there is a choice. */
export function pickMission(last,random = Math.random) {
    const pool = MISSIONS.filter(id => id !== last);
    return pool[Math.floor(random()*pool.length)];
}

/** Distance from p to the segment a-b. */
export function segmentDistance(p,a,b) {
    const dx = b.x-a.x, dz = b.z-a.z, length = dx*dx+dz*dz;
    const u = length ? Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/length)) : 0;
    return Math.hypot(p.x-a.x-dx*u,p.z-a.z-dz*u);
}

/** Room plan. `m` mirrors it left to right, so the lab is not the same maze every visit. */
export function labLayout(m = 1) {
    const boxes = [];
    const add = (type,x,z,w,d,yaw = 0) => {
        const box = {...obstacle(x,z,w,d,yaw),type};
        boxes.push(box);
        return box;
    };
    for (const side of [-1,1]) {
        add('wall',side*9.18,0,.36,16.6);
        add('wall',0,side*8.18,18,.36);
        // The north wall has a laser doorway on each side and the reactor gate in the middle.
        add('panel',side*7.73,-3.2,2.55,.3);
        add('panel',side*2.75,-3.2,4,.3);
        add('panel',side*2.1,-5.68,.3,4.66);
        add('rack',side*5.6,-5.5,1.9,.7);
        add('crate',side*3.3,3.75,.95,.95);
        add('crate',side*7.4,-1.5,.95,.95);
        add('console',side*5.9,4.75,2.1,.75);
        // Two square slabs at an angle make the round landing pad.
        add('saucer',0,0,2.5,2.5,side > 0 ? 0 : Math.PI/4);
    }
    add('crate',m*4.25,3.75,.95,.95);
    add('gate',0,-3.2,1.5,.24);
    add('core',0,-6.9,1.6,1.1);
    add('turbine',m*6.6,1.1,.8,.8);
    add('machine',m*8.35,1.1,.9,.9);
    add('machine',-m*7.7,-7.1,.9,.9);
    add('switch',-m*8.55,3.3,.6,1);
    add('chamber',-m*7.8,.7,1.5,1.5);
    return boxes;
}

export class Lab {
    reset(level = 1,mission = 'power',random = Math.random) {
        const m = this.mirror = random() < .5 ? -1 : 1;
        const [time,count,speed,spot,strikes,lures,repairDelay,repairTime,escapeTime] = labTiers[level];
        this.boxes = labLayout(m);
        Object.assign(this,{level,mission,random,time,speed,spot,strikes,lures,repairDelay,repairTime,escapeTime,
            elapsed:0,alarm:0,grace:1.5,done:false,meltdown:false,gateLeft:0,noise:0,shock:0,notice:'',noticeTime:0,
            action:null,work:null,held:null,baits:[],events:[],sound:null,bank:0,carry:0,lured:0,zaps:0});
        this.route = navigation(this.boxes);
        this.chamber = {x:-m*7.8,z:.7,exit:{x:-m*6.35,z:.7}};
        this.plates = [{x:m*3.3,z:-7.1},{x:m*1.45,z:-4.1}].map(p => ({...p,down:false}));

        const station = (kind,x,z,extra) => ({kind,x,z,on:true,fix:0,repairAt:0,...extra});
        const spots = {rear:[-m*7.7,-7.1],core:[0,-6.9],turbine:[m*8.35,1.1]};
        this.stations = [];
        this.papers = [];
        if (mission === 'power') {
            this.stations = Object.values(spots).map(([x,z]) => station('generator',x,z));
            // The symbols are dealt out at random. The switch-off order is always first to last.
            const marks = [0,1,2];
            for (const s of this.stations) s.mark = marks.splice(Math.floor(random()*marks.length),1)[0];
            this.stations.sort((a,b) => a.mark-b.mark);
        } else if (mission === 'meltdown') {
            this.stations = [station('valve',...spots.rear),station('valve',...spots.turbine),station('reactor',...spots.core)];
        } else {
            const places = [[-m*6.6,-7.2],[m*7.7,-5],[m*7.9,2.75],[-m*8,-4.2]];
            places.splice(Math.floor(random()*places.length),1);
            places.splice(Math.floor(random()*places.length),1);
            this.papers = [[0,-5.75],...places].map(([x,z]) => ({x,z,home:{x,z},taken:false,safe:false}));
        }
        this.panel = station('switch',-m*8.55,3.3);

        const slow = level ? 1 : .8;
        // Two doorway barriers that blink, and one or two beams that slide along the floor.
        this.lasers = [
            ...[-1,1].map((side,i) => ({x:side*5.6,z:-3.2,half:.85,span:0,rate:0,phase:0,on:1.7,off:level ? 1.35 : 1.8,shift:i*1.5})),
            {x:m*5.1,z:2.45,half:1.55,span:1.9,rate:.85*slow,phase:random()*TAU},
            ...(level ? [{x:-m*4.4,z:-1.95,half:1.05,span:1.5,rate:.95,phase:random()*TAU}] : [])
        ].map(l => ({...l,live:true,a:{x:0,z:l.z},b:{x:0,z:l.z}}));
        this.arm = random()*TAU;
        this.cameras = [
            {x:0,z:-2.92,home:0,swing:1.05},
            {x:m*8.88,z:4.1,home:-m*Math.PI/2,swing:.8},
            ...(level ? [{x:-m*8.88,z:-4.5,home:m*Math.PI/2,swing:.75}] : [])
        ].map((c,i) => ({...c,yaw:c.home,phase:i*2.1,width:.4,range:CAMERA_RANGE,suspicion:0,locked:0}));
        this.tractor = {x:-m*3.4,z:1.8,index:0,hold:0,hunt:0,rest:2,
            path:[[-m*3.4,1.8],[-m*4.6,-.6],[0,-2.1],[m*4,-.4],[m*2.5,2.4],[-m*.4,3.2]]};
        const paths = [
            [[m*3.4,1.6],[m*4.9,-1.9],[m*1.2,-2.35],[-m*2.6,-1.4]],
            [[-m*5.6,-2],[-m*5.6,-4.4],[-m*7.6,-5.9],[-m*3.2,-6.3],[-m*5.6,-4.4]],
            [[-m*2.2,2.7],[-m*5,2.6],[-m*5.1,-1],[-m*2,-2.2],[m*2.2,2.7]]
        ];
        // The last rat is the mechanic. It patrols like the others until something breaks.
        this.rats = paths.slice(3-count).map((path,i,all) => ({x:path[1][0],z:path[1][1],path,index:1,yaw:i*2,
            mechanic:i === all.length-1,suspicion:0,search:0,pause:0,replan:0,eating:0,repairing:null,width:.51,
            range:i === all.length-1 ? 3.5 : 4.2}));
        this.slideLasers();
    }

    message(key) { this.notice = key; this.noticeTime = 2.4; }
    get powered() { return this.panel.on; }
    get gate() { return this.boxes.find(b => b.type === 'gate'); }
    /** The station the mission needs next, or null when it is time to leave. */
    get goal() {
        if (this.done || this.mission === 'papers') return null;
        return this.stations.find(s => s.on);
    }

    setGate(open) {
        if (this.gate.open === open) return;
        this.gate.open = open;
        this.route = navigation(this.boxes);
        for (const rat of this.rats) rat.replan = 0;
        this.events.push(open ? 'gate' : 'shut');
    }

    alert(p,radius,seconds) {
        this.sound = {x:p.x,z:p.z,radius:Math.min(radius,5),life:.72};
        for (const rat of this.rats) {
            if (dist(rat,p) > radius) continue;
            Object.assign(rat,{search:seconds,last:{x:p.x,z:p.z},replan:0,pause:0});
        }
    }

    /** Which station the cat could sabotage from here. */
    reachable(p) {
        const near = s => s.on && dist(s,p) < USE_RANGE;
        if (near(this.panel)) return this.panel;
        return this.stations.find(s => near(s) && (s.kind !== 'reactor' || this.stations.every(o => o === s || !o.on)));
    }

    use(p) {
        if (this.held) {
            if (this.held.wait > 0 || this.alarm >= this.strikes) return null;
            this.held.wait = .22;
            this.events.push('knock');
            if (--this.held.left <= 0) this.breakOut(p);
            return 'knock';
        }
        if (this.work) return null;
        const item = this.reachable(p);
        if (item) { this.work = {item,time:0,x:p.x,z:p.z}; return 'work'; }
        if (this.lures > 0 && !this.meltdown) {
            this.lures--;
            this.baits.push({x:p.x,z:p.z,eaten:0});
            this.events.push('cheese');
            this.message('lure');
            return 'cheese';
        }
        return null;
    }

    sabotage(item) {
        if (item.kind === 'generator' && item !== this.goal) {
            // Wrong order: everything that was off comes back on.
            for (const s of this.stations) { s.on = true; s.fix = 0; }
            this.events.push('wrong');
            this.message('wrong');
            this.alert(item,30,4);
            return;
        }
        item.on = false; item.fix = 0;
        item.repairAt = this.elapsed+this.repairDelay;
        this.events.push(item.kind === 'switch' ? 'dark' : 'sabotage');
        if (item.kind === 'reactor') {
            this.meltdown = this.done = true;
            this.time = Math.min(this.time,this.escapeTime);
            for (const rat of this.rats) Object.assign(rat,{suspicion:0,search:0,repairing:null,eating:0,replan:0,pause:0});
            this.baits = [];
            this.setGate(true);
            this.message('meltdown');
            this.events.push('meltdown');
        } else if (this.mission === 'power' && this.stations.every(s => !s.on)) {
            this.done = true;
            this.message('blackout');
            this.events.push('blackout');
        } else if (item.kind === 'switch') this.message('dark');
        else if (item.kind === 'valve' && this.goal?.kind === 'reactor') this.message('hot');
        else this.message('off');
    }

    catch(p) {
        this.alarm++;
        this.work = null; this.action = null;
        this.tractor.hold = this.tractor.hunt = 0;
        this.tractor.rest = 5;
        for (const rat of this.rats) { rat.suspicion = 0; rat.search = 0; rat.replan = 0; }
        for (const c of this.cameras) c.suspicion = c.locked = 0;
        for (const paper of this.papers) if (paper.taken && !paper.safe) Object.assign(paper,{...paper.home,taken:false});
        this.carry = 0;
        this.held = {left:3,wait:1.1,time:0,from:{x:p.x,z:p.z}};
        this.events.push('caught');
        this.message(this.alarm >= this.strikes ? 'caught' : 'held');
    }

    breakOut(p) {
        this.held = null;
        p.x = this.chamber.exit.x; p.z = this.chamber.exit.z;
        this.grace = 2.6;
        this.events.push('free');
        this.message('free');
    }

    slideLasers() {
        for (const l of this.lasers) {
            const x = l.x+l.span*Math.sin(this.elapsed*l.rate*(this.meltdown ? 1.6 : 1)+l.phase);
            l.a.x = x-l.half; l.b.x = x+l.half;
            const wasLive = l.live;
            l.live = this.powered && !(this.mission === 'power' && this.done) &&
                (!l.on || (this.elapsed+l.shift)%(l.on+l.off) < l.on);
            if (l.on && l.live !== wasLive) l.changed = this.elapsed;
        }
    }

    zap(p,from) {
        const length = dist(p,from) || 1;
        p.x += (p.x-from.x)/length*.55; p.z += (p.z-from.z)/length*.55;
        pushOut(p,this.boxes);
        this.shock = 1.4; this.zaps++;
        this.work = null;
        this.events.push('zap');
        this.message('zapped');
        this.alert(p,30,3.5);
    }

    /** Lasers and the turbine arms hurt the cat. The rats know when to duck. */
    hazards(p,before) {
        if (this.shock > 0 || this.grace > 0) return;
        for (const l of this.lasers) {
            if (!l.live || segmentDistance(p,l.a,l.b) > .24) continue;
            const x = Math.max(l.a.x,Math.min(l.b.x,p.x));
            // Throw the cat back to the side it came from.
            this.zap(p,{x,z:l.z+(before.z >= l.z ? -.01 : .01)});
            return;
        }
        if (this.mission === 'power' && this.done) return;
        const hub = this.boxes.find(b => b.type === 'turbine');
        const tip = s => ({x:hub.x+s*ARM_LENGTH*Math.sin(this.arm),z:hub.z+s*ARM_LENGTH*Math.cos(this.arm)});
        if (segmentDistance(p,tip(-1),tip(1)) < .24) this.zap(p,hub);
    }

    update(dt,p,sneak,run,moving) {
        this.events = [];
        this.elapsed += dt;
        const previous = Math.ceil(this.time);
        this.time = Math.max(0,this.time-dt);
        const seconds = Math.ceil(this.time);
        this.tick = seconds <= 10 && seconds < previous ? seconds : null;
        this.grace -= dt; this.noise -= dt; this.noticeTime -= dt; this.shock -= dt;
        this.arm = (this.arm+dt*(this.meltdown ? 2.6 : this.level ? 1.55 : 1.25)*(this.mission === 'power' && this.done ? 0 : 1))%TAU;
        if (this.sound && (this.sound.life -= dt) <= 0) this.sound = null;
        if (this.gateLeft > 0 && !this.meltdown) {
            this.gateLeft -= dt;
            // Never close the gate on the cat's tail.
            if (this.gateLeft <= 0) {
                if (Math.abs(p.x) < 1.1 && Math.abs(p.z+3.2) < .7) this.gateLeft = .2;
                else this.setGate(false);
            }
        }
        this.slideLasers();
        this.watch(dt,p,moving);
        for (const rat of this.rats) this.patrol(rat,dt,p,sneak);
        this.nibble(dt);

        if (this.held) {
            this.held.time += dt; this.held.wait -= dt;
            this.action = this.held.wait <= 0 && this.alarm < this.strikes ? 'break' : null;
            if (this.alarm >= this.strikes) return this.held.time > 1.8 ? 'lost' : null;
            return this.time <= 0 ? 'lost' : null;
        }
        const before = {x:p.x,z:p.z};
        pushOut(p,this.boxes);
        this.hazards(p,this.last ?? before);
        this.last = {x:p.x,z:p.z};
        this.step(dt,p,run && moving);
        const taken = this.pull(dt,p);
        const seen = this.rats.some(r => r.suspicion >= 1);
        if ((seen || taken) && this.grace <= 0) this.catch(p);
        else if (this.done && dist(p,entry) < 1.17) return 'won';
        return this.time <= 0 ? 'lost' : null;
    }

    /** Plates, papers, deliveries, sabotage in progress and running noise. */
    step(dt,p,running) {
        for (const plate of this.plates) {
            const down = dist(plate,p) < .62;
            if (down) {
                if (!plate.down) { this.events.push('plate'); if (!this.meltdown) this.message('gate'); }
                this.gateLeft = GATE_SECONDS;
                this.setGate(true);
            }
            plate.down = down;
        }
        for (const paper of this.papers) {
            if (paper.taken || dist(paper,p) > .8 || !clear(p,paper,this.boxes)) continue;
            paper.taken = true; this.carry++;
            this.events.push('paper');
            this.message('paper');
        }
        if (this.carry && dist(p,entry) < 1.17) {
            for (const paper of this.papers) if (paper.taken) paper.safe = true;
            this.bank += this.carry; this.carry = 0;
            this.events.push('bank');
            this.message('bank');
            if (this.bank === this.papers.length) this.done = true;
        }
        if (this.work) {
            const {item} = this.work;
            if (Math.hypot(p.x-this.work.x,p.z-this.work.z) > .25 || !item.on) this.work = null;
            else if ((this.work.time += dt) >= WORK_SECONDS) { this.work = null; this.sabotage(item); }
        }
        this.action = this.work ? null : this.reachable(p)?.kind ?? (this.lures > 0 && !this.meltdown ? 'cheese' : null);
        if (running && this.noise <= 0 && !this.meltdown && dist(p,entry) > 1.18) {
            this.alert(p,this.level ? 4.2 : 3.4,2);
            this.noise = .9;
        }
    }

    /** Cameras only notice movement. A full reading sends the tractor beam after the cat. */
    watch(dt,p,moving) {
        for (const c of this.cameras) {
            c.phase += dt*.62;
            const d = dist(p,c), angle = Math.atan2(p.x-c.x,p.z-c.z);
            const seen = this.powered && !this.held && this.grace <= 0 && moving && !(this.mission === 'power' && this.done) &&
                dist(p,entry) > 1.17 && d < c.range && Math.abs(turnTo(angle-c.yaw)) < c.width && clear(c,p,this.boxes);
            if (seen) {
                c.suspicion += dt/(this.level ? .8 : 1.1);
                if (c.suspicion >= 1) {
                    if (c.locked <= 0) { this.events.push('camera'); this.message('camera'); }
                    c.suspicion = 1; c.locked = 1.5;
                    this.tractor.hunt = this.level ? 5 : 4; this.tractor.rest = 0;
                }
            } else c.suspicion = Math.max(0,c.suspicion-dt*.7);
            c.locked -= dt;
            const target = c.suspicion > .15 ? angle : c.home+c.swing*Math.sin(c.phase);
            const swing = c.swing+.3;
            const wanted = c.home+clamp(turnTo(target-c.home),swing);
            c.yaw += clamp(turnTo(wanted-c.yaw),dt*1.5);
        }
    }

    /** Move the beam and drag the cat. Returns true once it has held on for too long. */
    pull(dt,p) {
        const t = this.tractor;
        t.fx = t.fz = 0;
        t.live = !(this.mission === 'power' && this.done);
        if (!t.live) { t.hold = 0; return false; }
        if (this.meltdown) t.hunt = 1;
        t.hunt -= dt; t.rest -= dt;
        if (t.rest > 0) { t.hold = 0; return false; }
        const inside = dist(p,t) < TRACTOR_RADIUS && dist(p,entry) > 1.17 && this.grace <= 0;
        const goal = inside ? this.chamber.exit : t.hunt > 0 ? p : {x:t.path[t.index][0],z:t.path[t.index][1]};
        const d = dist(goal,t), speed = inside ? .55 : t.hunt > 0 ? (this.meltdown ? 1.55 : 1.8) : .95;
        if (d < .15) { if (!inside && t.hunt <= 0) t.index = (t.index+1)%t.path.length; }
        else { t.x += (goal.x-t.x)/d*Math.min(d,speed*dt); t.z += (goal.z-t.z)/d*Math.min(d,speed*dt); }
        if (!inside) { t.hold = Math.max(0,t.hold-dt*1.5); return false; }
        if (!t.hold && this.elapsed > (t.told ?? 0)) { this.events.push('beam'); this.message('beam'); }
        t.told = this.elapsed+1.5;
        t.hold += dt;
        // Strong enough to stop a sneak, weak enough to walk out of early.
        const force = .85+.55*t.hold/HOLD_SECONDS, reach = Math.max(.35,dist(p,t));
        t.fx = (t.x-p.x)/reach*force; t.fz = (t.z-p.z)/reach*force;
        return t.hold >= HOLD_SECONDS;
    }

    nibble(dt) {
        for (const bait of this.baits) if (this.rats.some(r => r.bait === bait && r.eating > 0)) bait.eaten += dt;
        this.baits = this.baits.filter(b => b.eaten < EAT_SECONDS);
    }

    patrol(rat,dt,p,sneak) {
        if (this.meltdown) return this.flee(rat,dt);
        rat.search -= dt; rat.pause -= dt; rat.replan -= dt;
        // A rat shut in with the reactor lets itself out.
        if (!this.gate.open && Math.abs(rat.x) < 2 && rat.z < -3.3) { this.setGate(true); this.gateLeft = 3; }
        // Cheese beats science, unless the rat is already chasing.
        if (rat.bait && !this.baits.includes(rat.bait)) { rat.bait = null; rat.eating = 0; rat.replan = 0; }
        if (!rat.bait && rat.search <= 0) {
            rat.bait = this.baits.filter(b => dist(b,rat) < SMELL).sort((a,b) => dist(a,rat)-dist(b,rat))[0] ?? null;
            if (rat.bait) { rat.replan = 0; rat.pause = 0; if (!this.lured++) this.events.push('lured'); }
        }
        if (rat.search > 0) { rat.bait = null; rat.eating = 0; }
        let job = null;
        if (rat.mechanic && !this.done) {
            job = [this.panel,...this.stations].filter(s => !s.on && this.elapsed >= s.repairAt)
                .sort((a,b) => a.repairAt-b.repairAt)[0] ?? null;
            if (job !== rat.repairing) { rat.repairing = job; rat.replan = 0; rat.pause = 0; if (job) this.events.push('mechanic'); }
        } else rat.repairing = null;
        const chasing = rat.search > 0;
        const target = chasing ? rat.last : rat.bait ?? job ?? {x:rat.path[rat.index][0],z:rat.path[rat.index][1]};
        const reach = chasing ? .19 : rat.bait ? .42 : job ? 1.3 : .19;
        rat.working = false;
        // The mechanic carries a gate key, so a closed gate only slows it down.
        if (job && !chasing && !rat.bait && !this.gate.open && Math.abs(rat.x) < 1 && Math.abs(rat.z+3.2) < 1) {
            this.setGate(true); this.gateLeft = GATE_SECONDS*.6;
        }
        if (dist(rat,target) < reach && (!job || chasing || rat.bait || clear(rat,target,this.boxes.filter(b => b.type === 'panel' || b.type === 'gate')))) {
            if (chasing) rat.yaw += dt*2.3;
            else if (rat.bait) rat.eating += dt;
            else if (job) {
                rat.working = true;
                rat.yaw = Math.atan2(job.x-rat.x,job.z-rat.z);
                if ((job.fix += dt) >= this.repairTime) {
                    job.on = true; job.fix = 0;
                    this.events.push('repaired');
                    this.message(job.kind === 'switch' ? 'backOn' : 'repaired');
                }
            } else { rat.index = (rat.index+1)%rat.path.length; rat.pause = .7; rat.replan = 0; }
        } else if (rat.pause <= 0) this.walk(rat,dt,this.approach(rat,target,job && !chasing && !rat.bait),chasing ? (this.level ? 1.45 : 1.3) : 1);
        this.look(rat,dt,p,sneak);
    }

    /** Machines are solid, so aim for the floor in front of them. Behind a shut gate, walk to the gate. */
    approach(rat,target,job) {
        if (!job) return target;
        if (target.kind !== 'switch' && target.x === 0 && !this.gate.open) return {x:0,z:-2.6};
        const side = target.x === 0 ? {x:0,z:target.z+1.15} : {x:target.x-Math.sign(target.x)*.85,z:target.z+(target.z < -6 ? .85 : 0)};
        return side;
    }

    walk(rat,dt,target,pace) {
        if (rat.replan <= 0 || dist(rat,rat.step) < .1) { rat.step = this.route(rat,target); rat.replan = .45; }
        const angle = Math.atan2(rat.step.x-rat.x,rat.step.z-rat.z), turn = turnTo(angle-rat.yaw);
        rat.yaw += clamp(turn,dt*4.4);
        const step = Math.cos(turn) < .45 ? 0 : Math.min(dist(rat,rat.step),this.speed*dt*pace);
        rat.x += Math.sin(angle)*step; rat.z += Math.cos(angle)*step;
        pushOut(rat,this.boxes,.245);
    }

    look(rat,dt,p,sneak) {
        const d = dist(p,rat), facing = (p.x-rat.x)*Math.sin(rat.yaw)+(p.z-rat.z)*Math.cos(rat.yaw);
        // A rat with its mouth full, or its head inside a generator, only notices a cat right beside it.
        const range = rat.eating > 0 ? .7 : rat.working ? 1.1 : rat.range;
        const sees = !this.held && this.grace <= 0 && dist(p,entry) > 1.17 && d < range &&
            (d < .66 || facing > d*Math.cos(rat.width)) && clear(rat,p,this.boxes);
        if (!sees) { rat.suspicion = Math.max(0,rat.suspicion-dt*1.2); return; }
        rat.suspicion += dt*(sneak ? .57 : 1)*(d < 1.1 ? 1.65 : 1)*(this.mission === 'power' && this.done ? .6 : 1)/this.spot;
        if (rat.suspicion > .3) { rat.last = {x:p.x,z:p.z}; rat.search = 3; rat.replan = Math.min(.23,rat.replan); }
    }

    /** Nobody guards an overloading reactor. */
    flee(rat,dt) {
        const target = {x:rat.path[rat.index][0],z:rat.path[rat.index][1]};
        rat.replan -= dt; rat.working = false;
        if (dist(rat,target) < .3) { rat.index = (rat.index+1)%rat.path.length; rat.replan = 0; }
        else this.walk(rat,dt,target,2.3);
    }
}

/** What a successful visit does to the Zen run, and the achievements it earns. */
export function labProgress(done,result,{mission,alarm,level}) {
    const missions = result === 'won' && !done.includes(mission) ? [...done,mission] : done;
    const awards = [];
    if (result === 'won') {
        awards.push('lab-'+mission);
        if (level === 1 && !alarm) awards.push('lab-ghost');
    }
    if (MISSIONS.every(id => missions.includes(id))) awards.push('lab-all');
    return {missions,awards};
}
