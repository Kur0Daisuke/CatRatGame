// The last evening before the fleet comes down, without a scene. The cat has broken four things in the kingdom, one in each of
// its raids, and it mends them before the battle. Every job helps later on the lawn. Coordinates are those of kingdomTown.js.

/** `at` is where somebody explains the job, `spots` are what has to be done, and `back` means the last way leads home again. */
export const JOBS = {
    /** The Cheese Heist emptied the vault: three families are waiting for supper. */
    bread:{at:{x:-5.15,z:1},spots:[{x:-12.45,z:9.4},{x:12.45,z:9.4},{x:-14.5,z:-12.4}]},
    /** The race track is the way out. Its arrows still send everybody in a circle. */
    signs:{at:{x:-4.95,z:-3.9},spots:[{x:-5.2,z:-2.1},{x:5.2,z:13.75},{x:12.25,z:-2.1},{x:-12.25,z:13.75}]},
    /** The cat sat on the tank, and its springs went everywhere. The cannons need them. */
    springs:{at:{x:-2.5,z:-9.75},spots:[{x:14.7,z:1.6},{x:-14.7,z:3.2},{x:12.5,z:-14.6}],back:true},
    /** The Fight Club has no confidence left. The sergeant wants to see somebody pass the drill. */
    drill:{at:{x:0,z:-6.4},spots:[]}
};
export const JOB_IDS = Object.keys(JOBS), NEAR = 1.35;
/** Where everybody sits down once the work is done. */
export const PLAZA = {x:-1.1,z:4.7};

const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z), bits = n => { let c = 0; for (;n;n >>= 1) c += n&1; return c; };
/** 0 not begun, 1 taken, 2 done. `got` has one bit for every spot. */
const blank = () => ({state:0,got:0});

export function createEvening(saved,changed = () => {}) {
    const jobs = Object.fromEntries(JOB_IDS.map(id => {
        const old = saved?.[id], all = (1<<JOBS[id].spots.length)-1, job = blank();
        if ([1,2].includes(old?.state)) { job.state = old.state; job.got = job.state === 2 ? all : Number.isInteger(old.got) ? old.got&all : 0; }
        return [id,job];
    }));
    let met = saved?.met === true, tries = 0;
    const done = id => jobs[id].state === 2, count = () => JOB_IDS.filter(done).length, full = id => jobs[id].got === (1<<JOBS[id].spots.length)-1;
    function close(id) { jobs[id].state = 2; changed(); return {id,kind:'done',left:JOB_IDS.length-count()}; }
    /** Everything the cat can walk to now. */
    function places() {
        if (count() === JOB_IDS.length) return met ? [] : [{id:'plaza',kind:'plaza',...PLAZA}];
        return JOB_IDS.flatMap(id => {
            const {at,spots,back} = JOBS[id], job = jobs[id]; if (job.state === 2) return [];
            // The sergeant's stones are a game of their own, and the fair starts it.
            if (!job.state || id === 'drill') return [{id,kind:id === 'drill' ? 'drill' : 'take',...at}];
            if (back && full(id)) return [{id,kind:'back',...at}];
            return spots.flatMap((p,i) => job.got&(1<<i) ? [] : [{id,kind:'spot',i,...p}]);
        });
    }
    return {
        done,count,places,
        get all() { return count() === JOB_IDS.length; },
        /** The gathering at the fountain has been seen. */
        get met() { return met; },
        has:(id,i) => !!(jobs[id].got&(1<<i)),
        taken:id => jobs[id].state > 0,
        /** How far a job is: [now, all]. */
        progress(id) { const {spots,back} = JOBS[id], extra = back ? 1 : 0; return spots.length ? [done(id) ? spots.length+extra : bits(jobs[id].got),spots.length+extra] : [done(id) ? 1 : 0,1]; },
        near:p => places().filter(q => q.kind !== 'drill').map(q => [gap(p,q),q]).filter(([d]) => d < NEAR).sort((a,b) => a[0]-b[0])[0]?.[1] ?? null,
        /** The cat does what there is to do here. Answers what has happened, or null. */
        use(p) {
            const here = this.near(p); if (!here || here.kind === 'plaza') return here;
            const {id,kind,i} = here, job = jobs[id];
            if (kind === 'take') { job.state = 1; changed(); return {id,kind}; }
            if (kind === 'back') return close(id);
            job.got |= 1<<i; if (full(id) && !JOBS[id].back) return {...close(id),i}; changed(); return {id,kind,i,n:bits(job.got)};
        },
        /** One round of the drill. Two sequences are enough to show that it can be learned, and so is not giving up three times. */
        drilled(rounds) { if (done('drill') || rounds < 2 && ++tries < 3) return null; return close('drill'); },
        meet() { if (count() < JOB_IDS.length || met) return false; met = true; changed(); return true; },
        /** What the battle gets out of it. */
        get help() { return Object.fromEntries(JOB_IDS.map(id => [id,done(id)])); },
        save:() => ({...Object.fromEntries(JOB_IDS.map(id => [id,{...jobs[id]}])),met})
    };
}
