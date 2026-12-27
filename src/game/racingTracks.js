// The circuits of the Underground Grand Prix and the geometry they are made of. No scene needed.

const STEP = .5;
export const clamp = (v,a,b) => Math.max(a,Math.min(b,v)), lerp = (a,b,u) => a+(b-a)*u;
export const wrapAngle = a => Math.atan2(Math.sin(a),Math.cos(a));

/**
 * Points are [x, z, height, width] and every circuit starts on the same straight, going north at x 0.
 * `ramp` starts at the spot of the road nearest to it. `fork` leaves the road near `a`, runs through `mid` and comes
 * back near `b`: a shortcut on some days, the way round a stolen road on others.
 */
export const CIRCUITS = {
    sewer:{gold:82,ramp:{x:9.6,z:-1},fork:{a:[32.6,-7],mid:[[31.2,1.5,.05,4],[25.6,5.4,.1,4],[20,1.2,.05,4]],b:[18.9,-7]},points:[
        [0,30,0,5.4],[0,18,0,5.4],[0,6,0,5.4],[0,-6,0,5.4],[0,-18,.1,5.4],[1,-30,.6,5.6],[7,-40.5,1.2,5.8],[18,-44.5,1.5,5.8],[28.5,-40,1.3,5.6],[33.5,-30,.9,5.4],
        [31.5,-19.5,.5,5.2],[32.5,-9,.2,5.2],[34,1,0,5.4],[31.8,10,0,5.6],[25.6,14.2,0,5.6],[19.3,9.6,0,5.5],[18.5,-3,0,5.2],[20.5,-13,.2,5.2],[18.6,-22.2,.4,5.4],[13.6,-26.2,.45,5.4],[9,-21.8,.4,5.4],
        [8.6,-13,.2,5.2],[9.5,-3,0,5],[10,8,0,5],[10,19,0,5.2],[13,29,0,5.4],[13.6,39,0,5.6],[7,45.6,0,5.6],[.7,39.8,0,5.6]]},
    rail:{gold:72,ramp:{x:57,z:-18},fork:{a:[57,1],mid:[[54.8,8.4,.05,4.4],[48,11.4,.15,4.4],[40,9.4,.25,4.4],[32,8.8,.3,4.4]],b:[22.4,14.6]},points:[
        [0,30,0,5.6],[0,18,0,5.6],[0,6,0,5.6],[0,-6,0,5.6],[0,-20,.2,5.6],[3,-32,.7,5.6],[12,-40,1.1,5.8],[24,-41,1.3,5.8],[34,-36,1,5.6],[44,-37,.6,5.6],[53,-34,.3,5.6],[57,-25,.1,5.6],
        [57,-13,0,5.6],[57,0,0,5.6],[56.6,11,0,5.6],[52.5,21,.2,5.6],[44,25,.4,5.6],[36,19.5,.4,5.4],[28,13.5,.3,5.4],[20,18,.2,5.4],[17.5,28.5,0,5.4],[14.5,39,0,5.6],[7,45,0,5.6],[.6,40,0,5.6]]},
    kitchen:{gold:87,ramp:{x:66.4,z:-9},fork:{a:[43,-18],mid:[[45.6,-25.5,.35,4],[54.5,-28.6,.45,4],[63.6,-25,.3,4]],b:[66.8,-17]},points:[
        [0,30,0,5.4],[0,18,0,5.4],[0,6,0,5.4],[0,-6,0,5.4],[0,-18,.2,5.4],[2,-29,.7,5.4],[10,-35.5,1,5.4],[19,-32,1,5.4],[22,-22,.8,5.2],[22,-10,.5,5.2],[25.5,0,.3,5.2],[34,3.6,.2,5.4],[41.5,-3,.1,5.2],
        [43,-14,.2,5.2],[43,-26,.5,5.2],[47.6,-36,.8,5.4],[57.5,-39,.8,5.6],[65.5,-32,.5,5.4],[67,-19,.2,5.2],[66.4,-7,0,5.2],[66,6,0,5.4],[61.5,16.5,0,5.4],[52,20.5,.2,5.4],[40,18,.4,5.2],[29,17,.3,5.2],[20.5,23,.1,5.2],[16,33,0,5.4],[9,42,0,5.4],[1.4,39.5,0,5.4]]},
    warehouse:{gold:82,ramp:{x:16.5,z:-42},fork:{a:[38,1],mid:[[46.5,4.2,.05,4.2],[50,14.6,.1,4.2],[46,25,.05,4.2]],b:[36.5,29.4]},points:[
        [0,30,0,6],[0,18,0,6],[0,6,0,6],[0,-6,0,6],[0,-19,0,6],[.6,-31,0,6],[6,-40,0,6],[17,-42.4,0,6],[29,-42.4,0,6],[40.5,-40.6,.2,6],[46.6,-31.5,.4,5.8],[42.5,-22.5,.5,5.6],[32,-19.5,.5,5.6],[21,-17.4,.4,5.6],[15,-9,.3,5.6],[20.5,-1,.2,5.6],
        [32,1,0,5.8],[45,1.2,0,5.8],[54.6,5.6,0,5.8],[57.8,15.4,0,5.8],[53.4,25.4,0,5.8],[42,29.2,0,5.8],[30,29.6,0,5.8],[19,32,0,5.8],[12.5,40.6,0,5.8],[5.6,45.4,0,5.8],[.5,39.8,0,5.8]]},
    lab:{gold:80,ramp:{x:72.7,z:-17},fork:{a:[72.2,-1],mid:[[69.8,6.4,.05,4.4],[62.6,8.6,.2,4.4],[52.4,4,.4,4.4],[43,1.4,.45,4.4]],b:[32.6,6.4]},points:[
        [0,30,0,5.4],[0,18,0,5.4],[0,6,0,5.4],[0,-6,0,5.4],[0,-18,.2,5.4],[1.5,-30,.6,5.4],[9,-38.5,1,5.6],[19,-37.6,1.2,5.6],[26,-29,1.2,5.4],[34.5,-22.6,1,5.4],[45,-24.6,.8,5.4],[53.4,-33,.6,5.4],[63.4,-37.6,.4,5.6],[71.4,-31,.2,5.4],
        [73,-19,0,5.4],[72.4,-7,0,5.4],[72,5,0,5.4],[66.6,16,.1,5.6],[55.4,18.4,.3,5.4],[46.4,10.6,.5,5.4],[37,5.4,.5,5.4],[28.4,10,.4,5.4],[24.6,20.8,.2,5.4],[18.4,30.6,0,5.4],[14,40,0,5.6],[7,45.6,0,5.6],[.7,39.8,0,5.6]]},
    yard:{gold:102,ramp:{x:73.6,z:-6},fork:{a:[48.8,-13],mid:[[51.6,-21,.4,4.2],[61,-24,.6,4.2],[70.6,-20.6,.35,4.2]],b:[74,-13]},points:[
        [0,30,0,5.8],[0,18,0,5.8],[0,6,0,5.8],[0,-6,.1,5.8],[-.4,-18,.4,5.8],[-1,-30,1,5.8],[4,-41,1.5,5.8],[14.6,-45.6,1.7,5.8],[26,-42,1.4,5.8],[31,-31,.9,5.6],[28,-20,.5,5.6],[21.6,-10.4,.7,5.6],[22.6,.4,1,5.6],[31.4,6.6,.9,5.6],[42,4,.5,5.6],
        [48,-6,.3,5.6],[49.2,-18,.5,5.6],[54,-29.4,1,5.8],[64.6,-33,1,5.8],[73,-25,.5,5.6],[74.2,-12,.1,5.6],[73.4,0,0,5.6],[73,12,0,5.6],[68,23,.3,5.8],[57,28,.8,5.8],[45,26,1,5.6],[34,28,.8,5.6],[24.6,35,.4,5.6],[15.4,44,.1,5.6],[6.8,47,0,5.8],[.6,40.6,0,5.8]]}
};
for (const [id,c] of Object.entries(CIRCUITS)) { c.id = id; Object.assign(c.ramp,{length:5,height:1.1,gap:3.4}); }
export const CIRCUIT_IDS = Object.keys(CIRCUITS), SEWER = CIRCUITS.sewer;

const spline = (a,b,c,d,u) => .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u);

/** Evenly spaced samples along a smooth line through `points`. An open line keeps its two ends. */
function road(points,closed,rounds) {
    const n = points.length, pick = i => closed ? points[(i+n)%n] : points[clamp(i,0,n-1)]; let fine = [];
    for (let i=0;i<(closed ? n : n-1);i++) for (let k=0;k<40;k++) fine.push([0,1,2,3].map(j => spline(pick(i-1)[j],pick(i)[j],pick(i+1)[j],pick(i+2)[j],k/40)));
    if (!closed) fine.push(points.at(-1));
    // Round off the tips of the bends, so the inner kerb never folds over itself.
    const m = fine.length;
    for (let r=0;r<rounds;r++) fine = fine.map((p,i) => !closed && (i < 8 || i > m-9) ? p : p.map((v,j) => (fine[(i+m-1)%m][j]+2*v+fine[(i+1)%m][j])/4));
    const at = [0], total = closed ? m : m-1;
    for (let i=1;i<=total;i++) { const a = fine[i-1], b = fine[i%m]; at.push(at[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1])); }
    const length = at.at(-1), parts = Math.round(length/STEP), step = length/parts, count = closed ? parts : parts+1, samples = [];
    for (let i=0,k=0;i<count;i++) {
        while (k < total-1 && at[k+1] < i*step) k++;
        const u = clamp((i*step-at[k])/(at[k+1]-at[k]),0,1), a = fine[k], b = fine[(k+1)%m];
        samples.push({x:lerp(a[0],b[0],u),z:lerp(a[1],b[1],u),y:lerp(a[2],b[2],u),width:lerp(a[3],b[3],u)});
    }
    const near = i => samples[closed ? (i+count)%count : clamp(i,0,count-1)];
    samples.forEach((p,i) => { const a = near(i-1), b = near(i+1), d = Math.hypot(b.x-a.x,b.z-a.z); p.tx = (b.x-a.x)/d; p.tz = (b.z-a.z)/d; p.yaw = Math.atan2(p.tx,p.tz); });
    // Positive bends go to the left, like every other turn in the game.
    samples.forEach((p,i) => { p.bend = wrapAngle(near(i+1).yaw-near(i-1).yaw)/(2*step); });
    return {samples,count,step,length,closed};
}
function between(a,b,u) {
    const yaw = a.yaw+wrapAngle(b.yaw-a.yaw)*u;
    return {x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),y:lerp(a.y,b.y,u),width:lerp(a.width,b.width,u),yaw,tx:Math.sin(yaw),tz:Math.cos(yaw),bend:lerp(a.bend,b.bend,u)};
}

/**
 * A closed track. Distances along it are called `s`. `fork` is a second road with its own distances `d`; `toS` turns them
 * into progress on the track, so everybody can be compared whichever way they went.
 */
export function buildTrack({id,points,ramp,gold,fork}) {
    const main = road(points,true,200), {samples,count,step,length} = main, mod = s => (s%length+length)%length;
    const nearest = (x,z) => { let best = 0; samples.forEach((p,i) => { const q = samples[best]; if (Math.hypot(p.x-x,p.z-z) < Math.hypot(q.x-x,q.z-z)) best = i; }); return best*step; };
    const from = nearest(ramp.x,ramp.z), lip = from+ramp.length, far = lip+ramp.gap;
    /** The middle of the track at any distance from the line. */
    function point(s) { const f = mod(s)/step, i = Math.floor(f)%count; return between(samples[i],samples[(i+1)%count],f-Math.floor(f)); }
    /** Height of the road. There is none over the gap behind the ramp. */
    function ground(s) {
        s = mod(s);
        // A hair of tolerance: the edges themselves are road, whatever rounding makes of them.
        if (s > lip+1e-6 && s < far-1e-6) return -Infinity;
        const y = point(s).y, u = (s-from)/ramp.length;
        return u > 0 && u <= 1 ? y+ramp.height*(.35*u+.65*u*u) : y;
    }
    const track = {...main,id,gold,point,ground,mod,toS:mod,ramp:{from,lip,far,height:ramp.height}};
    if (fork) {
        const a = nearest(...fork.a), b = nearest(...fork.b), raw = s => { const p = point(s); return [p.x,p.z,p.y,p.width]; };
        const branch = road([raw(a),raw(a+3),...fork.mid,raw(b-3),raw(b)],false,150), {samples:list,length:long,step:pace} = branch;
        const at = d => { if (d < 0) return point(a+d); if (d > long) return point(b+d-long); const f = d/pace, i = Math.min(list.length-2,Math.floor(f)); return between(list[i],list[i+1],f-i); };
        track.fork = {...branch,a,b,point:at,ground:d => at(d).y,mod:d => d,toS:d => mod(a+(b-a)*clamp(d/long,0,1)),fromS:s => (s-a)/(b-a)*long,branch:true};
        track.inFork = s => { s = mod(s); return s >= a && s <= b; };
    } else track.inFork = () => false;
    return track;
}

/** Where a place lies on a road: the distance along it and metres to the right of its middle. */
export function project(path,x,z,low = 0,high = path.count-1) {
    let best = low, near = Infinity;
    for (let i=low;i<=high;i++) { const p = path.samples[i], d = (x-p.x)**2+(z-p.z)**2; if (d < near) { near = d; best = i; } }
    const p = path.samples[best], d = best*path.step+clamp((x-p.x)*p.tx+(z-p.z)*p.tz,-path.step/2,path.step/2), q = path.point(d);
    return {d,side:(z-q.z)*q.tx-(x-q.x)*q.tz,width:q.width};
}
