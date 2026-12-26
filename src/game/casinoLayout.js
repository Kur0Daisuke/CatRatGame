// Where everything stands in the Lucky Whisker. Plain numbers, so the tests can walk through it.
export const ROOM = {x:8.4,z:7.4,height:4.3};
export const TOP = .62;
export const CAT_SIZE = .3;

/** The cat always sits at the south side, the dealer at the north side. */
export const tables = [
    {id:'cups',x:-3.5,z:2.1,rx:1.5,rz:1},
    {id:'blackjack',x:3.4,z:2.1,rx:1.5,rz:1},
    {id:'poker',x:0,z:-1.9,rx:1.6,rz:1.05},
    {id:'snap',x:-4.45,z:-5.6,rx:.92,rz:.8}
];
export const SLOTS = [.4,1.75,3.1,4.45].map(z => ({id:'slot',x:7.75,z}));
export const STAGE = {x:0,z:-6.5,w:6.2,d:1.8,h:.32};
export const BAR = {x:-6.5,z:-3.1,w:.62,d:4.4,h:.86};
export const CAGE = {x:-5.4,z:6.75,w:2.5,d:1.1};
export const DOOR = {x:0,z:7.25};
/** The red door to the Don's own room. */
export const GATE = {x:5.8,z:-7.4};

/** Rats who are here for a chat. `yaw` is where they look. */
export const guests = [
    {id:'squint',cast:'rogue',x:-1.2,z:3.95,yaw:.6},
    {id:'vinnie',cast:'tank',x:-6.95,z:.75,yaw:1.5},
    {id:'dolly',cast:'twinB',x:6.35,z:-1.5,yaw:-1.9},
    {id:'moe',cast:'ninja',x:1.6,z:-4.65,yaw:.3},
    {id:'slick',cast:'rogue',x:7.15,z:6.45,yaw:2.4+Math.PI/2},
    {id:'bouncer',cast:'boxer',x:1.45,z:6.45,yaw:Math.PI-.5},
    {id:'guard',cast:'tank',x:7,z:-6.3,yaw:.45}
];
/** Stools around a table, as angles from the north seat. */
export const seats = {cups:[-1.25,1.25],blackjack:[-1.2,1.2],poker:[-1.12,1.12],snap:[]};
export const seatAt = (table,angle,out = .42) => ({x:table.x+Math.sin(angle)*(table.rx+out),z:table.z-Math.cos(angle)*(table.rz+out)});
export const chairOf = table => ({x:table.x,z:table.z+table.rz+.5});

/** Things nobody walks through: ovals with rx and rz, boxes with hx and hz. */
export const solids = [
    ...tables.map(({x,z,rx,rz}) => ({x,z,rx:rx+.12,rz:rz+.12})),
    ...tables.flatMap(t => [seatAt(t,0),chairOf(t),...seats[t.id].map(a => seatAt(t,a))].map(p => ({...p,rx:.3,rz:.3}))),
    ...SLOTS.map(({x,z}) => ({x,z,hx:.42,hz:.55})),
    {x:STAGE.x,z:STAGE.z,hx:STAGE.w/2,hz:STAGE.d/2},
    {x:BAR.x,z:BAR.z,hx:BAR.w/2,hz:BAR.d/2},{x:-7.7,z:BAR.z,hx:.7,hz:BAR.d/2},
    {x:CAGE.x,z:CAGE.z,hx:CAGE.w/2,hz:CAGE.d/2},
    ...guests.map(({x,z}) => ({x,z,rx:.3,rz:.3})),
    {x:7.75,z:5.55,hx:.4,hz:.3},
    {x:-1.45,z:6.45,rx:.3,rz:.3},
    {x:4.55,z:-6.1,hx:.06,hz:.75}
];

/** Keeps a round body out of the furniture and inside the walls. */
export function pushOut(p, r = CAT_SIZE, list = solids) {
    for (let pass=0;pass<3;pass++) {
        for (const s of list) {
            const dx = p.x-s.x, dz = p.z-s.z;
            if (s.rx) {
                const a = s.rx+r, b = s.rz+r, k = Math.hypot(dx/a,dz/b);
                if (k < 1) { const q = k > .001 ? 1/k : 0; p.x = q ? s.x+dx*q : s.x+a; p.z = q ? s.z+dz*q : s.z; }
            } else {
                const ox = s.hx+r-Math.abs(dx), oz = s.hz+r-Math.abs(dz);
                if (ox > 0 && oz > 0) { if (ox < oz) p.x += (Math.sign(dx) || 1)*ox; else p.z += (Math.sign(dz) || 1)*oz; }
            }
        }
        p.x = Math.max(r-ROOM.x,Math.min(ROOM.x-r,p.x));
        p.z = Math.max(r-ROOM.z,Math.min(ROOM.z-r,p.z));
    }
    return p;
}
const blocked = (p,r) => { const q = pushOut({...p},r); return Math.hypot(q.x-p.x,q.z-p.z) > .02; };

const CELL = .3, W = Math.round(ROOM.x*2/CELL), H = Math.round(ROOM.z*2/CELL);
let open = null;
const point = i => ({x:(i%W+.5)*CELL-ROOM.x,z:(Math.floor(i/W)+.5)*CELL-ROOM.z});
/** Way through the room for rats in a hurry. Empty when there is none. */
export function route(from, to, r = .2) {
    open ??= Array.from({length:W*H},(_,i) => !blocked(point(i),r));
    const cell = p => {
        let best = -1, d = 9;
        for (let i=0;i<open.length;i++) { if (!open[i]) continue; const q = point(i), k = Math.hypot(q.x-p.x,q.z-p.z); if (k < d) { d = k; best = i; } }
        return best;
    };
    const start = cell(from), goal = cell(to), back = new Map([[goal,-1]]), queue = [goal];
    for (let k=0;k<queue.length && !back.has(start);k++) {
        const i = queue[k], c = i%W;
        for (const j of [c > 0 ? i-1 : -1,c < W-1 ? i+1 : -1,i-W,i+W]) if (j >= 0 && j < open.length && open[j] && !back.has(j)) { back.set(j,i); queue.push(j); }
    }
    const path = [];
    if (!back.has(start)) return path;
    for (let i=start;i !== -1;i=back.get(i)) path.push(point(i));
    // Skip corners that can be cut.
    const clear = (a,b) => { const n = Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.15); for (let i=1;i<n;i++) if (blocked({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},r)) return false; return true; };
    const short = [path[0]];
    for (let i=0;i<path.length-1;) { let j = path.length-1; while (j > i+1 && !clear(path[i],path[j])) j--; short.push(path[j]); i = j; }
    return [...short,{x:to.x,z:to.z}];
}

/** What the cat can use from where it stands. */
export const spots = [
    ...tables.map((t,i) => ({kind:'table',id:t.id,index:i,x:t.x,z:t.z+t.rz+.55,range:1.15})),
    ...SLOTS.map((s,i) => ({kind:'slot',id:'slot',index:i,x:s.x-.85,z:s.z,range:.72})),
    {kind:'bar',id:'bar',x:BAR.x+.75,z:-3.9,range:1.1},
    {kind:'cashier',id:'cashier',x:CAGE.x,z:CAGE.z-1,range:1.15},
    {kind:'band',id:'band',x:-.4,z:STAGE.z+1.35,range:.95},
    ...guests.map((g,i) => ({kind:'guest',id:g.id,index:i,x:g.x,z:g.z,range:1.05}))
];
export function nearestSpot(p) {
    let best = null, d = 9;
    for (const s of spots) { const k = Math.hypot(s.x-p.x,s.z-p.z)/s.range; if (k < 1 && k < d) { best = s; d = k; } }
    return best;
}
