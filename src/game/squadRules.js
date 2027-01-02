// How the King's squad fights. All of them are old opponents of the cat from the Rat Fight Club, and each has kept a style:
// the boxer slips under a leap, the ninja throws at whatever flies, the iron one catches the hammer of a Sentinel, and the
// champion picks the largest. No scene in here; `squadMoves.js` turns what they do into poses.

const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z),yawTo = (a,b) => Math.atan2(b.x-a.x,b.z-a.z),bend = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
const ahead = (p,yaw,d) => ({x:p.x+Math.sin(yaw)*d,z:p.z+Math.cos(yaw)*d}),point = p => ({x:p.x,z:p.z});
const walk = (a,b,step) => { const d = gap(a,b); if (d > .001) { const k = Math.min(1,step/d); a.x += (b.x-a.x)*k; a.z += (b.z-a.z)*k; } };

/** `likes` says whom they pick first, `mercy` how long after a knockout they leave the next one to the cat. */
export const FIGHTERS = {
    boxer:{speed:4.6,reach:1.25,rest:1.5,mercy:11,likes:{crawler:3,leech:2,sentinel:1}},
    ninja:{speed:5.4,reach:4.4,rest:1.35,mercy:13,likes:{drone:4,leech:3,crawler:1.5,sentinel:.5}},
    tank:{speed:3.4,reach:1.45,rest:2.1,mercy:12,likes:{sentinel:5,crawler:2,leech:1}},
    champion:{speed:4.2,reach:1.5,rest:1.9,mercy:8,likes:{sentinel:4,crawler:2.5,leech:1.5}},
    king:{speed:4.4,reach:1.6,rest:1.8,mercy:14,likes:{crawler:3,leech:3,sentinel:1}}
};
/** Who comes along in which part of the act. */
export const ROSTER = {evac:['boxer','ninja'],cells:['boxer','ninja','tank','king'],home:['boxer','ninja','tank','king','champion'],siege:['boxer','ninja','tank','king','champion'],harvest:['boxer','ninja','tank','king','champion'],gravity:['boxer','ninja','tank','king','champion']};
/** Everything that takes time: seconds, and when in it a blow lands with how much force. */
const ACTS = {
    combo:{t:.95,blows:[[.16,.6],[.38,.6],[.68,1.2]]},hook:{t:.8,blows:[[.42,2]]},swat:{t:.75,blows:[[.36,1.4]]},slash:{t:.7,blows:[[.24,1],[.5,1]]},star:{t:.5,blows:[[.24,.8]]},ram:{t:.62,blows:[[.4,1.8]]},pound:{t:1,blows:[[.6,3]]},
    weave:{t:.42},vanish:{t:.45},brace:{t:.75},hold:{t:1.1},hit:{t:.55},cheer:{t:1.5},duck:{t:.5}
};
export function recruit(kind,id,at) { return {kind,id,...point(at),yaw:0,act:'ready',t:0,span:1,cool:.4+id*.25,mercy:3,foe:null,side:id%2 ? 1 : -1,moving:0,blows:[]}; }
export function crew(game) { const want = ROSTER[game.stage] ?? []; for (const kind of want) if (!game.squad.some(g => g.kind === kind)) game.squad.push(recruit(kind,game.squad.length,game.layout.gate)); }

function begin(g,act,extra) { Object.assign(g,{act,t:ACTS[act].t,span:ACTS[act].t,blows:[...ACTS[act].blows ?? []],side:-g.side},extra); }
/** A creature can only choose somebody who is busy with it anyway, and only while the cat is somewhere else. */
export function rival(game,e) { const g = game.squad.find(g => g.foe === e && gap(g,e) < 2.9); return g && gap(game.cat,e) > 2 ? g : null; }

/** A blow is on its way to `g`. Answers true if it does no harm. */
export function meet(game,g,e) {
    if (['weave','vanish'].includes(g.act)) return true;
    if (g.act === 'brace' || g.act === 'hold') { game.emit('caught',{x:(g.x+e.x)/2,z:(g.z+e.z)/2,by:g.kind,kind:e.kind}); return true; }
    begin(g,'hit'); g.cool = 1; const away = ahead(g,yawTo(e,g),.7); g.x = away.x; g.z = away.z; game.emit('bonk',{...point(g),by:g.kind}); return false;
}
/** The iron one and the champion step under a hammer that is coming down. The Sentinel then stands there with its arm in the air. */
export function catcher(game,e) { return game.squad.find(g => g.act === 'hold' && g.foe === e && gap(g,e) < 2.6); }

function choose(game,g) {
    const {likes} = FIGHTERS[g.kind],taken = game.squad.filter(o => o !== g).map(o => o.foe); let best = null,score = 0; const from = game.stage === 'evac' || game.boss ? game.cat : game.site;
    for (const e of game.enemies) { if (e.state === 'drop' || e.thief || !likes[e.kind] || gap(e,g) > 9 || gap(e,from) > 10) continue; const s = likes[e.kind]*(taken.includes(e) ? .35 : 1)*(e === g.foe ? 1.3 : 1)*(e.state === 'latch' ? 1.6 : 1)/(1.5+gap(e,g)); if (s > score) { score = s; best = e; } } return best;
}
function react(game,g) {
    const e = g.foe; if (g.kind === 'tank' || g.kind === 'champion') { const s = game.enemies.find(e => e.kind === 'sentinel' && e.state === 'tell' && !e.bluff && e.t < .5 && gap(e,g) < 3.4); if (s && !(g.hero > 0)) { g.foe = s; g.hero = g.kind === 'tank' ? 9 : 15; begin(g,'hold'); const spot = ahead(s,s.yaw,.95); g.x = spot.x; g.z = spot.z; g.yaw = s.yaw+Math.PI; return true; } }
    if (e && e.at === g && e.state === 'tell' && e.t < .2 && !g.met) { g.met = true; if (g.kind === 'boxer' || g.kind === 'king') { begin(g,'weave'); game.emit('dodged',{...point(g),by:g.kind}); } else if (g.kind === 'ninja') { begin(g,'vanish'); game.emit('smoke',point(g)); const back = ahead(e,e.yaw+Math.PI,1.2); g.x = back.x; g.z = back.z; game.emit('smoke',point(g)); } else begin(g,'brace'); return true; }
    if (!e || e.state !== 'tell') g.met = false;
    const ring = game.strikes.find(s => !s.ours && s.left < .8 && gap(s,g) < s.r); if (ring) { begin(g,'duck'); g.away = yawTo(ring,g); return true; } return false;
}
function attack(game,g) {
    const e = g.foe,d = gap(g,e),soft = ['open','stun'].includes(e.state); g.cool = FIGHTERS[g.kind].rest*(.8+game.random()*.5);
    if (g.kind === 'ninja') begin(g,'star'); else if (g.kind === 'boxer') begin(g,'combo'); else if (g.kind === 'king') begin(g,'slash'); else if (g.kind === 'tank') begin(g,d > 2.2 ? 'ram' : 'swat'); else begin(g,soft && e.kind === 'sentinel' ? 'pound' : 'hook');
}
/** One blow of theirs. A shield stops them as well, but the big ones push it aside sooner or later. */
function land(game,g,force) {
    const e = g.foe; if (!e || e.hp <= 0 || !game.enemies.includes(e)) return; const far = g.kind === 'ninja'; if (!far && gap(g,e) > 2.4) return;
    if (far) game.emit('star',{from:point(g),x:e.x,z:e.z,kind:e.kind,id:e.id}); game.emit('punch',{x:e.x,z:e.z,by:g.kind,act:g.act,force,kind:e.kind,left:g.blows.length});
    if (e.kind === 'sentinel' && e.state !== 'open') { e.worn = (e.worn ?? 0)+force; if (e.worn >= 7 && e.state === 'walk') { e.worn = 0; e.state = 'open'; e.t = 1.6; game.emit('broken',{x:e.x,z:e.z,id:e.id,by:g.kind}); } return; }
    const last = (g.mercy <= 0 || game.boss?.seat >= 0) && e.kind !== 'sentinel',ends = last && force >= e.hp; game.hit(e,force,{last,from:force > 1 ? g : null,heavy:force >= 1.2,mate:g.kind}); if (ends) { g.mercy = FIGHTERS[g.kind].mercy; g.proud = true; }
}

/** A foot of the Colossus is stuck. The two big ones hold it, and the others hammer on it, for whatever that is worth. */
function brace(game,g,dt) {
    const {lock} = game.boss,big = g.kind === 'tank' || g.kind === 'champion',a = game.boss.yaw+Math.PI/2+({tank:0,champion:Math.PI,boxer:.8,king:Math.PI-.8}[g.kind] ?? 0),to = g.kind === 'ninja' ? ahead(lock,a+2,3.4) : ahead(lock,a,1.55);
    if (gap(g,to) > .35) { walk(g,to,(big ? 8 : 5.5)*dt); g.act = 'ready'; g.yaw += bend(g.yaw,yawTo(g,to))*Math.min(1,10*dt); return true; }
    g.yaw = yawTo(g,lock); if (big) { begin(g,'hold'); if (!game.boss.held) { game.boss.held = true; game.emit('caught',{...point(lock),by:g.kind,kind:'foot'}); } } else if (g.cool <= 0) { g.cool = FIGHTERS[g.kind].rest; begin(g,g.kind === 'ninja' ? 'star' : g.kind === 'king' ? 'slash' : 'combo'); game.emit('punch',{...point(lock),by:g.kind,act:g.act,force:1.2,kind:'lock',left:0}); } else g.act = 'ready';
    return true;
}

export function squad(game,dt) {
    const busy = game.enemies.length > 0; for (const g of game.squad) {
        const def = FIGHTERS[g.kind]; g.cool -= dt; g.mercy -= dt; g.hero = Math.max(0,(g.hero ?? 0)-dt); const was = point(g);
        if (g.foe && (g.foe.hp <= 0 || !game.enemies.includes(g.foe))) { g.foe = null; if (g.proud && !ACTS[g.act]) { g.proud = false; begin(g,'cheer'); } }
        // Whoever is in the middle of something drops it when a blow comes.
        if (ACTS[g.act]?.blows && g.act !== 'ram' && g.t > 0 && react(game,g)) { g.moving = 0; continue; }
        if (ACTS[g.act] && g.t > 0) {
            g.t -= dt; const gone = g.span-g.t,e = g.foe; while (g.blows.length && g.blows[0][0] <= gone) land(game,g,g.blows.shift()[1]);
            if (e && !['duck','weave','cheer','hold'].includes(g.act)) g.yaw += bend(g.yaw,yawTo(g,e))*Math.min(1,14*dt);
            // Footwork: into the blow, past the leap, out of the circle.
            if (['combo','hook','swat','slash','pound'].includes(g.act) && e && gap(g,e) > 1.05) walk(g,e,3.4*dt); if (g.act === 'ram' && e && gap(g,e) > 1) walk(g,e,11*dt); if (g.act === 'weave') { const p = ahead(g,g.yaw+Math.PI/2*g.side,1); walk(g,p,2.9*dt); } if (g.act === 'duck') { g.yaw = g.away; walk(g,ahead(g,g.away,1),5.4*dt); }
            if (g.t > 0) { g.moving = gap(was,g)/dt; continue; } if (g.act === 'weave' && g.foe) { begin(g,'combo',{blows:[[.12,1.2],[.4,1.2]]}); if (g.kind === 'king') begin(g,'slash'); } else g.act = 'ready';
        }
        g.foe = choose(game,g); if (react(game,g)) { g.moving = 0; continue; }
        if (!g.foe && game.boss?.lock && brace(game,g,dt)) { g.moving = gap(was,g)/dt; continue; }
        const free = game.stage === 'evac' || !!game.boss,lead = game.engaged && !free ? game.site : game.cat,n = game.squad.length,guarding = game.engaged && !free,slot = g.kind === 'champion' ? 3 : g.id,row = slot>>1,
            // On the way they run beside the cat in two files. The cat leads.
            a = guarding ? g.id*Math.PI*2/n+.6+.1*Math.sin(game.time*.3) : game.face+(slot%2 ? 1 : -1)*1.5,post = g.kind === 'king' && game.decree <= 0 && !game.boss ? game.kingPost() : ahead(lead,a,guarding ? 3 : 1.5+.75*row);
        const to = g.foe ?? post,d = gap(g,to),near = g.foe ? g.kind === 'ninja' ? 3.6 : def.reach*.85 : .5; let go = d > near;
        if (g.foe && g.kind === 'ninja' && d < 2.2) { walk(g,ahead(g,yawTo(g.foe,g),1),def.speed*.7*dt); go = false; } else if (go) walk(g,to,Math.min(d-near+.01,(g.foe ? def.speed : Math.min(5.2,def.speed*(d > 5 ? 1.25 : 1)))*dt));
        // Nobody steals the cat's place.
        const c = gap(g,game.cat); if (c < 1.15) walk(g,ahead(g,c > .02 ? yawTo(game.cat,g) : g.id*2,1),(1.15-c)*7*dt); for (const o of game.squad) if (o !== g) { const s = gap(o,g); if (s < 1 && s > .01) walk(g,ahead(g,yawTo(o,g),1),(1-s)*4*dt); }
        const threat = g.foe ?? (game.enemies.length ? game.enemies.reduce((a,b) => gap(a,g) < gap(b,g) ? a : b) : null),want = g.foe || !go ? threat ? yawTo(g,threat) : game.face : yawTo(g,to); g.yaw += bend(g.yaw,want)*Math.min(1,10*dt); g.moving = gap(was,g)/dt;
        g.act = g.foe || busy ? 'ready' : 'rest'; g.look = threat && (threat.kind === 'collector' || threat.kind === 'drone' && threat.state !== 'open') ? 1 : 0;
        if (g.foe && g.cool <= 0 && (d < def.reach || g.kind === 'tank' && d < 4.6 && d > 2.2)) attack(game,g);
    }
}
