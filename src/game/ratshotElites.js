import {gap,sees,PERFECT} from './ratshotGeometry.js';

export const MODIFIERS=['enraged','armored','volatile','vampiric','electric','commander','duplicating'];

export function promote(g,r) {
    const odds=Math.min(.35,.15+(g.floor-3)*.05)+(g.inElite?.2:0);
    if(g.floor<3 || g.rats.filter(o=>o.mod && o.state!=='flag' && !o.gone).length>=2 || g.random()>=odds) return;
    r.mod=MODIFIERS[Math.floor(g.random()*MODIFIERS.length)];
    if(r.mod==='armored') r.armor=(r.armor||0)+4;
}

export function cooldown(g,r,dt) {
    if(r.state!=='move') return;
    if(r.mod==='enraged' && r.hp<r.full/2) r.wait-=dt;
    if(g.rats.some(o=>o!==r && o.mod==='commander' && o.hp>0 && o.state!=='enter' && o.state!=='vanish' && gap(r,o)<4)) r.wait-=dt*.5;
}

export function siphon(g,owner) {
    if(owner?.mod==='vampiric' && owner.hp>0 && owner.hp<owner.full) {
        owner.hp=Math.min(owner.full,owner.hp+2);
        g.emit('aid',owner,{to:{x:owner.x,z:owner.z}});
    }
}

function hazard(g,owner,type,p,radius,total) {
    g.bombs.push({owner,type,x:p.x,z:p.z,radius,total,t:total,from:{x:owner.x,z:owner.z}});
}

export function absorb(g,r,n) {
    if(r.mod==='electric' && !(r.spark>0)) {
        r.spark=2.5;g.emit('staticFlash',r);
        hazard(g,r,'electric',r,1.65,.8);
    }
    if(!r.armor) return n;
    const blocked=Math.min(r.armor,n*.65);
    r.armor-=blocked;
    if(!r.armor) g.emit('armor',r);
    return n-blocked;
}

export function defeat(g,r) {
    if(!r.mod || r.paid) return;
    r.paid=true;
    g.drops.push({x:r.x,z:r.z,kind:g.hearts<g.top?'heart':'ammo'});
    if(r.mod==='volatile') hazard(g,r,'volatile',r,2.2,1.45);
}

// Split on capture so a medic cannot multiply a single elite indefinitely.
export function split(g,r) {
    if(r.mod!=='duplicating' || r.split) return;
    r.split=true;
    for(const side of [-1,1]) g.hatch.push({x:r.x+.48*side,z:r.z});
}

export function imminent(g,p) {
    return g.bombs.find(b=>b.t<=PERFECT && gap(b,p)<b.radius);
}

export function gadgets(g,dt,cat) {
    while(g.hatch.length && g.rats.length<8) {
        const child=g.addRat('recruit',g.hatch.shift());
        child.full=child.hp=2;child.mini=child.extra=true;g.keep(child);
    }
    for(const b of g.bombs) {
        if((b.t-=dt)>0) continue;
        if(gap(b,cat)<b.radius) g.hurt(cat,b.owner);
        if(b.type==='electric') g.emit('discharge',b,{radius:b.radius});
        else g.emit('blast',b,{radius:b.radius});
    }
    g.bombs=g.bombs.filter(b=>b.t>0);
    g.turrets=g.turrets.filter(t=>t.hp>0 && t.owner.hp>0);
    for(const t of g.turrets) {
        if((t.t-=dt)>0) continue;
        if(t.lock) {
            g.shoot(t,t.lock,0,{owner:t.owner});
            t.lock=null;t.t=1.85;
        } else if(!g.ghost && sees(t,cat,g.boxes)) {
            t.lock={x:cat.x,z:cat.z};t.t=.75;g.emit('click',t);
            t.yaw=Math.atan2(cat.x-t.x,cat.z-t.z);
        }
    }
}

export function deploy(g,r,cat) {
    const build=r.kind==='engineer';
    if(r.state==='move') {
        if(build && (g.turrets.length>=2 || g.turrets.some(t=>t.owner===r))) return false;
        if(!build && (g.bombs.some(b=>b.type==='grenade') || g.rats.some(o=>o.state==='lob'))) return false;
        const p=build?{x:r.x+Math.sin(r.yaw)*.9,z:r.z+Math.cos(r.yaw)*.9}:{x:cat.x,z:cat.z};
        if(build && (!g.free(p)||gap(p,cat)<2||g.turrets.some(t=>gap(t,p)<1))) return false;
        r.site=p;r.state=build?'build':'lob';r.t=r.def.aim;
        g.emit('alert',r,{rat:r});
    } else if(r.t<=0) {
        if(build) {
            if(g.turrets.length<2 && !g.turrets.some(t=>gap(t,r.site)<1)) {
                g.turrets.push({...r.site,hp:3,owner:r,kind:'turret',t:.7,yaw:r.yaw});
                g.emit('drop',r.site);
            }
        } else hazard(g,r,'grenade',r.site,2.05,1.55);
        g.relax(r);r.wait=build?4:3.5;
    }
    return true;
}

export function vanish(g,r,cat) {
    for(const angle of [0,1,-1,2,-2,Math.PI]) {
        const p={x:cat.x-2*Math.sin(g.yaw+angle),z:cat.z-2*Math.cos(g.yaw+angle)};
        if(!g.free(p)||!sees(p,cat,g.boxes,.32)||g.rats.some(o=>o!==r&&gap(o,p)<.8)) continue;
        g.emit('smoke',r);
        for(const u of [.33,.67]) g.emit('mist',{x:r.x+(p.x-r.x)*u,z:r.z+(p.z-r.z)*u});
        Object.assign(r,p,{state:'vanish',t:1,goal:null,pushX:0,pushZ:0,ambush:{x:cat.x,z:cat.z}});
        g.meleeDelay=1.35;g.emit('vanish',r);
        return true;
    }
    return false;
}
