export const HX = 7, HZ = 9;
/** A dodge this close to the hit counts as perfect (seconds). */
export const PERFECT = .2;
export const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

/** First thing a shot meets within `length`: distance and the side it was hit from. Null when the way is free. */
export function cast(p,dx,dz,length,boxes,r = 0) {
    let best = null;
    const meet = (t,nx,nz,box) => { if (t < length && (!best || t < best.t)) best = {t:Math.max(0,t),nx,nz,box}; };
    if (dx) meet(((dx > 0 ? HX : -HX)-Math.sign(dx)*r-p.x)/dx,-Math.sign(dx),0,null);
    if (dz) meet(((dz > 0 ? HZ : -HZ)-Math.sign(dz)*r-p.z)/dz,0,-Math.sign(dz),null);
    for (const b of boxes) {
        const x = p.x-b.x, z = p.z-b.z, hx = b.hx+r, hz = b.hz+r, ix = dx || 1e-9, iz = dz || 1e-9;
        const x0 = (-Math.sign(ix)*hx-x)/ix, x1 = (Math.sign(ix)*hx-x)/ix, z0 = (-Math.sign(iz)*hz-z)/iz, z1 = (Math.sign(iz)*hz-z)/iz;
        const near = Math.max(x0,z0), far = Math.min(x1,z1);
        if (near > far || far < 0) continue;
        if (x0 > z0) meet(near,-Math.sign(ix),0,b); else meet(near,0,-Math.sign(iz),b);
    }
    return best;
}
export const sees = (a,b,boxes,r = .06) => { const d = gap(a,b); return d < .01 || !cast(a,(b.x-a.x)/d,(b.z-a.z)/d,d,boxes,r); };
