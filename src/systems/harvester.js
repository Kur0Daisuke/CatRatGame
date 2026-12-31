import { PLAY_RADIUS, YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { inGateClearing } from '../world/farmPlan.js';

// The fight runs entirely on simulation time. Circles here drive both hits and rendering.
export const PHASES = [
    { speed: 4, warning: 1.5, capture: 3, cooldown: 2.6, radius: 2.2, recovery: 3.6 },
    { speed: 5, warning: 1.2, capture: 2.5, cooldown: 2.2, radius: 2.5, recovery: 3.2 },
    { speed: 5.8, warning: 0.9, capture: 2, cooldown: 1.8, radius: 2.8, recovery: 3 }
];

// The rats lost their tractor beam research. Captures take half as long again.
const WEAK_PHASES = PHASES.map(p => ({ ...p, capture: p.capture * 1.5 }));
const WEAK_PULL = 0.6;
/** Knocked out of the sky, it lies low for this long and waits for a pounce. */
export const STUN_SECONDS = 5.5;
export const POUNCE_REACH = 3.4;
/** The ring around the core closes after RIDE seconds. That is the moment to strike. */
export const RIDE = 1.15;
const RIDE_SLACK = 0.17;
/** Seconds after the start of a jump in which it still counts as the last moment. */
const PARRY_SECONDS = 0.4;
/** How near a statue or the scarecrow has to be to take the blame for the cat. */
export const DECOY_REACH = 2.4;

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const point = p => ({ x: p.x, z: p.z });
const patterns = [
    ['beam', 'scan', 'collect', 'beam', 'emp'],
    ['predict', 'emp', 'beam', 'collect', 'scan'],
    ['triple', 'predict', 'emp', 'beam', 'scan', 'collect']
];

export const RITUAL_SECONDS = 20;
export const CRASH_SECONDS = 1 / 3;
/** Leave if the cat stays unfound for this long. */
export const SEARCH_GIVE_UP = 20;
/** Nights between two visits, and the chance at dusk when one is due. After the story it never comes by itself. */
export const VISIT_NIGHTS = 2;
const DUSK_CHANCE = { story: 0.55, sure: 1 };

// Ritual outcomes: 20% dark Shiba, 10% smoke, 40% boss, 30% cat summon.
export function ritualOutcome(roll) {
    if (roll < 0.2) return 'dog';
    if (roll < 0.3) return 'misfire';
    if (roll < 0.7) return 'boss';
    return 'cat';
}

// A single clock for ordinary visits in both modes. Never queue a sighting
// behind a fight or interrupt a council that is still gathering. `story` tells whether chapters are left, or 'sure' if the ship must not be late.
// `wait` is the number of nights left from an earlier run, and `onWait` hears whenever it changes.
export function visitSchedule(random = Math.random, story = () => true, { wait = 0, onWait } = {}) {
    const gap = () => 120 + random()*60;
    let nextVisit = gap(), nights = 0, dark = false, ritual = 0, cooldown = 0;
    let councilId, resolvedId, dueNight = wait;

    function summon() {
        ritual = schedule.progress = 0;
        cooldown = 180;
        dueNight = nights + VISIT_NIGHTS;
        onWait?.(VISIT_NIGHTS);
        return 'boss';
    }

    function schedule(dt, mode, night, council, busy, gathering = false, canResolve = true) {
        schedule.progress = 0;
        const zen = mode === 'zen';
        if (!busy) cooldown = Math.max(0, cooldown - dt);
        if (night < 0.45) dark = false;
        const dusk = zen && !dark && night >= 0.85;
        if (dusk) { dark = true; nights++; onWait?.(Math.max(0, dueNight - nights)); }

        if (!zen || busy || cooldown || !council || council.id === resolvedId) {
            ritual = 0;
        } else {
            if (council.id !== councilId) ritual = 0;
            councilId = council.id;
            if (council.count >= 11) ritual += dt;
            else ritual = Math.max(0, ritual - 2*dt);
            // Hold the outcome while a grab or pounce owns the camera.
            ritual = Math.min(ritual, RITUAL_SECONDS);
            if (canResolve && ritual >= RITUAL_SECONDS - 1e-9) {
                resolvedId = council.id;
                ritual = 0;
                nextVisit = gap();
                const outcome = council.outcome ?? ritualOutcome(random());
                // It was here a moment ago. The rats only get smoke.
                return outcome !== 'boss' ? outcome : nights >= dueNight ? summon() : 'misfire';
            }
            schedule.progress = ritual / RITUAL_SECONDS;
        }

        if (busy || cooldown || gathering || council) return;
        // The story is over: no visits, no fly-bys, nobody is collected. Only a ritual still brings the ship.
        const tale = !zen || story();
        if (!tale) return;
        if (dusk && nights >= dueNight && random() < DUSK_CHANCE[tale === 'sure' ? 'sure' : 'story']) {
            nextVisit = gap();
            return summon();
        }
        nextVisit -= dt;
        if (nextVisit > 0) return;
        nextVisit = gap();
        if (random() < 0.1) return zen && night >= 0.85 && random() < 0.5 ? 'collect' : 'fly';
    }
    Object.defineProperty(schedule, 'cooldown', { get: () => cooldown });
    /** The cat hid until it was gone. It may come back tomorrow. */
    schedule.sentAway = () => { dueNight = nights + 1; onWait?.(1); };
    Object.defineProperty(schedule, 'due', { get: () => nights >= dueNight && !cooldown });
    /** Called on purpose. */
    schedule.invite = summon;
    schedule.progress = 0;
    return schedule;
}

// Generate once per garden. The boss uses the same objects the player has seen
// all run, including those on the opposite side of the yard.
export function clearGardenSpot(p, { trees, bushes, puddles }, margin) {
    return Math.hypot(p.x,p.z) < PLAY_RADIUS - 1.6 &&
        Math.hypot(p.x - YARD_CENTER_X, p.z - YARD_CENTER_Z) > 2.5 &&
        !inGateClearing(p.x, p.z, margin * .5) &&
        trees.every(t => distance(p,t) > t.trunkRadius + margin) &&
        bushes.every(b => distance(p,b) > b.coverRadius + margin) &&
        puddles.every(w => distance(p,w) > w.radius + margin);
}

export function scatterProps(world, random = Math.random) {
    const props = [];
    for (let i = 0; i < 64; i++) {
        let best, spacing = 0;
        for (let j = 0; j < 100; j++) {
            const a = random()*Math.PI*2, r = Math.sqrt(random()) * (PLAY_RADIUS - 1.6);
            const p = { x: Math.cos(a)*r, z: Math.sin(a)*r };
            if (!clearGardenSpot(p, world, 0.8)) continue;
            let gap = 8;
            for (const other of props) gap = Math.min(gap, distance(p,other));
            if (gap > spacing) { best = p; spacing = gap; }
            if (gap >= 6.4) break;
        }
        if (!best || spacing < 3.6) continue;
        const kind = i % 13 === 9 ? 2 : i % 6 === 2 ? 1 : 0;
        const size = kind ? 0.88 + random()*0.16 : 0.64 + random()*0.65;
        props.push({ ...best, kind, size, yaw: random()*Math.PI*2,
            sink: kind ? 0.012 : size*(0.015 + random()*0.17),
            stretch: kind ? 1 : 0.78 + random()*0.36 });
    }
    return props;
}

export function closestProp(props, target) {
    let nearest, best = Infinity;
    for (const p of props) {
        if (p.used) continue;
        const d = distance(p,target);
        if (d < best) { nearest = p; best = d; }
    }
    return nearest;
}

function move(p, goal, step) {
    const t = Math.min(1, step / (distance(p, goal) || 1));
    p.x += (goal.x - p.x) * t;
    p.z += (goal.z - p.z) * t;
}

export class Harvester {
    /** `damaged` starts with one core already dead. `weakBeam` pulls less and takes longer to capture. */
    constructor(cat, props, cue = () => {}, { damaged = false, weakBeam = false, twist = null } = {}) {
        this.kind = 'showdown';
        this.twist = twist;
        this.fooledBy = new Set();
        this.props = props;
        this.cue = cue;
        this.pos = point(closestProp(props,cat));
        this.last = point(cat);
        this.origin = point(cat);
        this.cores = this.startCores = damaged ? 2 : 3;
        this.weakBeam = weakBeam;
        this.index = this.time = this.grace = this.boost = this.reveal = 0;
        this.lostCat = 0;
        this.enter('arrival');
    }

    get phase() { return Math.min(2, this.startCores - this.cores); }
    get cfg() {
        const cfg = (this.weakBeam ? WEAK_PHASES : PHASES)[this.phase];
        return this.twist === 'swift' ? { ...cfg, speed: cfg.speed * 1.25, warning: cfg.warning * 0.85 } : cfg;
    }

    /** One core less. */
    damage(perfect = false) {
        this.perfect = perfect;
        this.recovery = this.cfg.recovery;
        this.cores--;
        this.index = 0;
        this.enter('overload');
    }

    stun() {
        this.releaseRat();
        this.enter('stunned');
    }

    /** The cat jumps onto the fallen saucer. False if it is out of reach. */
    mount(cat) {
        if (this.state !== 'stunned' || this.elapsed < 0.35 || distance(cat, this.pos) > POUNCE_REACH) return false;
        this.enter('ride');
        return true;
    }

    /** One swipe at the core. True when it breaks. */
    strike() {
        if (this.state !== 'ride') return false;
        if (Math.abs(this.elapsed - RIDE) <= RIDE_SLACK) { this.damage(true); return true; }
        this.rest(1.2);
        return false;
    }

    enter(state) {
        this.state = state;
        this.elapsed = this.exposure = 0;
        this.rings = [];
        this.wave = 0;
        this.crossed = false;
        this.cue(state === 'overload' ? (this.cores ? 'obstacleHit' : 'finalHit') : state);
    }

    releaseRat() {
        if (this.rat) this.rat.isAbducted = false;
        this.rat = null;
    }

    rest(seconds = this.cfg.cooldown) {
        this.releaseRat();
        this.delay = seconds;
        this.enter('search');
    }

    /** `lure` is where it aims: the cat, or something that smells better. */
    target(cat, rats, velocity, collectOnly = false, lure = cat) {
        const cycle = patterns[this.phase];
        this.attack = collectOnly ? 'collect' : cycle[this.index++ % cycle.length];
        if (this.attack === 'collect') {
            const rat = rats.filter(r => !r.isAbducted && !r.isConsumed && !r.isPinned && r.ratModel &&
                distance(this.pos, r.ratContainer.position) < 17)
                .sort((a,b) => distance(this.pos, a.ratContainer.position) - distance(this.pos, b.ratContainer.position))[0];
            if (rat) {
                this.rescued = false;
                this.rat = rat;
                rat.isAbducted = true;
                this.enter('collect');
                return;
            }
            if (collectOnly) { this.rest(); return; }
            this.attack = 'beam';
        }
        if (this.attack === 'emp' || this.attack === 'scan') {
            // Back off during the one-second charge instead of teleporting.
            this.pulseGoal = distance(cat, this.pos) < 3
                ? closestProp(this.props.filter(p => distance(p, cat) > 4),cat) : null;
            this.enter(this.attack);
            return;
        }
        this.goal = point(lure);
        if (this.attack === 'predict' && lure === cat) {
            const lead = Math.min(0.7, 3 / (Math.hypot(velocity.x, velocity.z) || 1));
            this.goal.x += velocity.x * lead;
            this.goal.z += velocity.z * lead;
        }
        this.enter('warning');
        this.circles();
    }

    circles() {
        const center = this.state === 'warning' ? this.goal : this.pos;
        this.rings = [{ ...center, radius: this.cfg.radius }];
        if (this.twist === 'double' && this.attack !== 'triple') {
            const a = this.time * 0.5;
            this.rings.push({ x: center.x + 4.6 * Math.cos(a), z: center.z + 4.6 * Math.sin(a), radius: 1.6 });
        }
        if (this.attack !== 'triple') return;
        for (let i = 0; i < 3; i++) {
            const a = this.time * 0.68 + i * Math.PI * 2 / 3;
            this.rings.push({ x: center.x + 5.4 * Math.cos(a), z: center.z + 5.4 * Math.sin(a), radius: 1.25 });
        }
    }

    /** `world`: a cheese or bacon as `bait`, the `dogs` about, and `decoys` that could be a cat. */
    tick(dt, player, rats, collect, { bait = null, dogs = [], decoys = [] } = {}) {
        const cat = player.container.position;
        const velocity = { x: (cat.x - this.last.x) / dt, z: (cat.z - this.last.z) / dt };
        this.last = point(cat);
        this.time += dt;
        this.elapsed += dt;
        this.grace = Math.max(0, this.grace - dt);
        this.boost = Math.max(0, this.boost - dt);
        this.reveal = Math.max(0, this.reveal - dt);
        player.tractorX = player.tractorZ = 0;
        const perched = player.isTreePerched || player.isTreeClimbing;
        const hidden = player.invisible || (player.bushCoverActive && !perched && !this.reveal);
        if (hidden) this.lostCat += dt;
        else this.lostCat = 0;
        if (this.lostCat >= SEARCH_GIVE_UP) return 'giveup';
        const t = this.elapsed, cfg = this.cfg;
        switch (this.state) {
        case 'arrival':
            if (t >= 2.5 && t - dt < 2.5) this.cue('boom');
            if (t >= 3) this.rest(1.2);
            break;
        case 'search': {
            const goal = bait ?? (hidden ? closestProp(this.props, this.pos) ?? this.pos : cat);
            move(this.pos, goal, cfg.speed * dt);
            if (t >= this.delay && !this.grace) {
                if (bait && distance(this.pos, bait) <= 3.5) {
                    this.attack = 'beam';
                    this.goal = point(bait);
                    this.enter('warning');
                    this.circles();
                } else if (hidden && !player.invisible && this.sweptCover) {
                    this.target(cat, rats, velocity, true);
                    this.sweptCover = false;
                } else if (hidden) {
                    this.sweptCover = true;
                    this.pulseGoal = null;
                    this.attack = 'scan';
                    this.enter('scan');
                } else if (!bait && (distance(this.pos, cat) <= 3.5 || t > this.delay + 3)) {
                    this.target(cat, rats, velocity);
                }
            }
            break;
        }
        case 'scan':
        case 'emp': {
            const scan = this.state === 'scan';
            if (t < 1 && this.pulseGoal) move(this.pos, this.pulseGoal, dt * 5);
            this.wave = Math.max(0, t - 1) * (scan ? 9 : 7);
            if (!this.crossed && t >= 1 && this.wave >= distance(cat, this.pos)) {
                this.crossed = true;
                // Two of a kind, and one of them does not run away. It takes the wrong one.
                const twin = scan && !player.invisible && !player.bushCoverActive && decoys.find(d => !d.used && !this.fooledBy.has(d) && distance(d, cat) <= DECOY_REACH);
                if (twin) {
                    this.fooledBy.add(twin);
                    this.decoy = twin;
                    this.goal = point(twin);
                    this.enter('fooled');
                    break;
                }
                // A jump at the last moment sends the pulse back up.
                if (!scan && player.jumpHeight > 0.22 && player.hopDuration - player.jumpLeft <= PARRY_SECONDS) {
                    this.cue('rescue');
                    this.stun();
                    break;
                }
                if (!player.invisible && scan && (perched || (!player.bushCoverActive &&
                    (player.isMoving || player.jumpHeight > 0 || Math.hypot(velocity.x, velocity.z) > 0.3)))) {
                    this.reveal = 10;
                    this.cue('detected');
                }
                if (!player.invisible && !scan && !perched && !(player.jumpHeight > 0.22)) {
                    player.empLeft = 2.5;
                    player.stamina = Math.max(0, player.stamina - 25);
                    this.cue('shock');
                }
            }
            if (this.wave >= 22) {
                if (scan && this.reveal && !player.invisible) {
                    this.attack = this.phase ? 'predict' : 'beam';
                    this.goal = point(cat);
                    this.enter('warning');
                    this.circles();
                } else this.rest(cfg.cooldown);
            }
            break;
        }
        case 'collect': {
            const p = this.rat.ratContainer.position;
            move(this.pos, p, dt * 9);
            if (t < 2.4 && (distance(cat, p) < 1.65 || this.rescued)) {
                const torn = !this.rescued;
                this.rescued = false;
                this.cue('rescue');
                // The cat tears the rat out of the beam, and the ship along with it.
                if (torn) this.stun();
                else this.rest(2);
            } else if (t >= 3.6) {
                const victim = this.rat;
                this.rat = null;
                collect(victim);
                this.boost = 16;
                this.rest(2);
            }
            break;
        }
        case 'warning':
            move(this.pos, this.goal, dt * Math.max(cfg.speed, distance(this.pos, this.goal) / Math.max(dt, cfg.warning - t)));
            if (t >= cfg.warning) {
                this.pos = point(this.goal);
                this.enter('beam');
            }
            this.circles();
            break;
        case 'beam': {
            // Brief tracking, then commit. Never steer a predictive shot after its warning.
            if (this.attack === 'beam' && t < 0.7 && !hidden && !bait) move(this.pos, cat, dt * 1.15);
            this.circles();
            const hit = this.rings.find(r => distance(cat, r) <= r.radius);
            if (hit && !this.grace && !player.invisible) {
                this.exposure += dt;
                const force = (0.65 + 0.93 * this.exposure / cfg.capture) * (this.boost ? 1.2 : 1) * (this.weakBeam ? WEAK_PULL : 1);
                const scale = force / Math.max(0.5, distance(cat, hit));
                player.tractorX = (hit.x - cat.x) * scale;
                player.tractorZ = (hit.z - cat.z) * scale;
                if (this.exposure >= cfg.capture) return 'taken';
            } else {
                if (this.exposure) this.grace = 3;
                this.exposure = 0;
                const prop = closestProp(this.props, this.pos);
                // Much too heavy.
                const dog = t >= 0.7 && dogs.find(d => distance(d.container.position, this.pos) <= cfg.radius);
                if (dog) {
                    this.prop = null;
                    this.dog = dog;
                    this.enter('lift');
                    break;
                }
                if (prop && distance(prop, this.pos) <= cfg.radius && t >= 0.7) {
                    this.prop = prop;
                    this.dog = null;
                    this.enter('lift');
                } else if (t >= cfg.capture + 0.6 || (this.grace && this.attack !== 'triple' && t >= 0.7)) {
                    this.rest();
                }
            }
            break;
        }
        case 'lift':
            if (t >= 1.2) {
                if (this.prop) this.prop.used = true;
                this.damage();
            }
            break;
        case 'fooled':
            move(this.pos, this.goal, dt * 9);
            if (t >= 1.3 && distance(this.pos, this.goal) < 0.1) {
                this.prop = this.props.includes(this.decoy) ? this.decoy : null;
                this.dog = null;
                this.enter('lift');
            }
            break;
        case 'stunned':
            if (t >= STUN_SECONDS) this.rest(1);
            break;
        case 'ride':
            if (t >= RIDE + 0.35) this.rest(1.2);
            break;
        case 'overload':
            if (t >= CRASH_SECONDS && t - dt < CRASH_SECONDS) this.cue('groundHit');
            if (t >= this.recovery) {
                if (!this.cores) return 'victory';
                this.rest(1.5);
            }
            break;
        }
    }
}
