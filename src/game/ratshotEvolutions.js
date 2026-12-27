/** Recipes are also the journal order. The three-card recipes are legendary. */
export const RECIPES = {
    hell:['double','ricochet'],
    thunder:['static','slam'],
    assassin:['reflex','counter'],
    blossom:['double','homing'],
    nine:['spare','fur'],
    deadeye:['opener','lastRound'],
    rolling:['cannonball','zoomies'],
    treasure:['magnet','scraps'],
    phantom:['gust','breather'],
    horizon:['homing','magnet','static'],
    executioner:['lucky','double','lastRound'],
    stop:['reflex','zoomies','panic'],
    king:['fur','spare','breakfast']
};

export function completes(perks,card) {
    if (perks.has(card)) return [];
    return Object.keys(RECIPES).filter(id => RECIPES[id].includes(card) &&
        RECIPES[id].every(part => part === card || perks.has(part)));
}

export const ALL_EVOLUTIONS = Object.keys(RECIPES);
export const LEGENDARY_EVOLUTIONS = ALL_EVOLUTIONS.filter(id => RECIPES[id].length === 3);

export function synergyProgress(active = new Set(), saved = discoveries()) {
    const found = new Set(ALL_EVOLUTIONS.filter(id => saved.has(id) || active.has(id)));
    const legendary = LEGENDARY_EVOLUTIONS.filter(id => found.has(id)).length;
    return {found, legendary, complete:found.size === ALL_EVOLUTIONS.length};
}

export function synergyFeats(progress, active = 0, won = false) {
    const {found,legendary,complete} = progress;
    return [
        [found.size >= 1,'evo-first'],[found.size >= 5,'evo-five'],[found.size >= 10,'evo-ten'],
        [legendary > 0,'evo-legend'],[active >= 5,'evo-stack'],[won && active >= 7,'evo-tank'],
        [legendary === LEGENDARY_EVOLUTIONS.length,'evo-theory'],[complete,'evo-all']
    ].filter(([earned]) => earned).map(([,id]) => id);
}

const key = 'catrat-ratshot-evolutions-v1';
export function discoveries() {
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        return new Set(Object.keys(RECIPES).filter(id => Array.isArray(saved) && saved.includes(id)));
    } catch { return new Set(); }
}

export function remember(ids) {
    if (!ids.length) return;
    const found = discoveries();
    for (const id of ids) found.add(id);
    try { localStorage.setItem(key,JSON.stringify([...found])); } catch { /* Private storage may be unavailable. */ }
}

// Fragments and petals are terminal projectiles. Neither can trigger a new volley.
export function fragments(game,p,yaw,spread,count,damage) {
    for (let i=0;i<count && game.shots.length<144;i++) {
        const a = yaw+(i-(count-1)/2)*spread;
        game.shots.push({x:p.x,z:p.z,dx:Math.sin(a),dz:Math.cos(a),speed:12,mine:true,
            kind:'peas',damage,push:.4,left:9,bounce:0,pass:0,r:.055,fragment:true});
    }
}

export function chain(game,source,hops,damage) {
    const seen = new Set([source]);
    let from = source;
    for (let i=0;i<hops;i++) {
        let best = null, range = 3.8;
        for (const rat of game.rats) {
            if (rat.hp<=0 || rat.state==='enter' || rat.state==='vanish' || seen.has(rat)) continue;
            const d = Math.hypot(from.x-rat.x,from.z-rat.z);
            if (d<range) { best=rat; range=d; }
        }
        if (!best) break;
        seen.add(best);
        game.emit('zap',from,{to:{x:best.x,z:best.z}});
        game.damage(best,damage);
        from=best;
    }
}

export function resetEffects(game) {
    Object.assign(game,{freeze:0,ghost:0,freeAmmo:0,royal:0,regen:0,charged:0,
        trails:[],wells:[],blossomCount:0,horizonCount:0});
}

export function tickEffects(game,cat,dt) {
    if (game.royal>0 && (game.regen-=dt)<=0) { game.heal(cat); game.regen=1.5; }
    for (const key of ['royal','freeAmmo','ghost','freeze']) game[key]=Math.max(0,game[key]-dt);
    for (const trail of game.trails) {
        trail.life-=dt;
        for (const rat of game.rats) {
            if (rat.hp<=0 || rat.state==='enter' || rat.state==='vanish' || trail.hit.has(rat)) continue;
            const x=rat.x-trail.x,z=rat.z-trail.z;
            const along=Math.max(0,Math.min(trail.length,x*trail.dx+z*trail.dz));
            if (Math.hypot(x-along*trail.dx,z-along*trail.dz)>.82) continue;
            trail.hit.add(rat);
            game.damage(rat,1.5);
            if (rat!==game.boss && rat.hp>0) Object.assign(rat,{state:'stunned',t:.5,lift:.5,goal:null,lock:null});
        }
    }
    if (game.trails.length) game.trails=game.trails.filter(t=>t.life>0);
    for (const well of game.wells) {
        well.life-=dt;
        for (const rat of game.rats) {
            if (rat===game.boss || rat.hp<=0 || rat.state==='enter' || rat.state==='vanish' || rat.state==='leap') continue;
            const x=well.x-rat.x,z=well.z-rat.z,d=Math.hypot(x,z);
            if (d>=4 || d<.05) continue;
            const k=Math.min(1,dt*5/d);
            rat.x+=x*k; rat.z+=z*k; game.keep(rat);
        }
        if (well.life<=0) game.blast(well,2.6,4,true);
    }
    if (game.wells.length) game.wells=game.wells.filter(w=>w.life>0);
}
