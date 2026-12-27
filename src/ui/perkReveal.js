import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';
import {UPGRADES} from '../game/ratshotRules.js';
import {revealPlan} from './revealPlan.js';

// The sardine tin after a room: it lands, rattles brighter for every step up in rarity, bursts,
// and the cards spin like reels until they lock, best one last. Any press shows everything at once.
const TIERS = ['common','rare','epic','legendary'], LIGHT = ['#fff3d6','#7ec5ff','#c98cff','#ffc23a'], TAU = Math.PI*2;
const tierOf = button => Math.max(0,TIERS.indexOf(button.dataset.rarity ?? (button.classList.contains('is-gun') ? 'rare' : 'common')));
const picture = src => { const img = new Image(); img.src = src; return img; };
let tin = null, lid = null;
const clamp = v => Math.max(0,Math.min(1,v)), out = v => 1-(1-clamp(v))**3;

export function perkReveal(panel,row,slots,buttons,{crate = true} = {}) {
    tin ??= picture('/ratshot/tin.webp'); lid ??= picture('/ratshot/lid.webp');
    const tiers = buttons.map(tierOf), plan = revealPlan(tiers,crate), canvas = document.createElement('canvas'), c = canvas.getContext('2d'), scale = Math.min(1.5,window.devicePixelRatio || 1);
    canvas.className = 'shot-burst'; canvas.setAttribute('aria-hidden','true'); panel.append(canvas); canvas.width = innerWidth*scale; canvas.height = innerHeight*scale;
    const board = panel.querySelector('.heist-card'), bits = [], waves = [], done = new Set();
    let time = 0, last = performance.now(), frame = 0, active = true, level = 0, jolt = 0, lit = 0;
    const reels = slots.map((slot,i) => {
        slot.classList.add('is-spinning'); const reel = document.createElement('div'), strip = document.createElement('div'); reel.className = 'shot-reel'; reel.style.setProperty('--spin',.34+i*.05+'s');
        const list = Array.from({length:6},() => t('ratshot.up.'+UPGRADES[Math.floor(Math.random()*UPGRADES.length)])); strip.append(...[...list,...list].map(name => { const b = document.createElement('b'); b.textContent = name; return b; })); reel.append(strip); slot.append(reel); return reel;
    });
    if (crate) row.classList.add('is-sealed');
    const middle = el => { const r = el.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}; };
    function spill(p,n,force) {
        for (let i=0;i<n;i++) { const a = -Math.PI/2+(Math.random()-.5)*2.1, v = force*(.45+Math.random()*.75); bits.push({x:p.x+(Math.random()-.5)*p.w*.4,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:5+Math.random()*6,turn:Math.random()*TAU,spin:6+Math.random()*12,coin:Math.random() < .72,life:1.7+Math.random()*.6}); }
    }
    function lock({i},quiet) {
        const slot = slots[i], tier = tiers[i]; if (done.has(i)) return; done.add(i);
        reels[i].remove(); slot.classList.remove('is-spinning'); slot.classList.add('is-landed'); if (tier > 1) slot.classList.add('is-jackpot');
        if (quiet) return;
        const p = middle(slot); jolt = .16+tier*.13; waves.push({...p,t:0,tier}); spill(p,[3,7,22,54][tier],420+tier*130);
        if (tier === 3) lit = 1; gameSfx.perkReveal(TIERS[tier]); if (tier > 1) gameSfx.perkTin('coins',tier);
    }
    const events = [...plan.knocks.map((at,i) => ({at,run() { level = i; jolt = .12+i*.07; gameSfx.perkTin('knock',i); }})),
        {at:plan.burst,run(quiet) { row.classList.remove('is-sealed'); if (quiet || !crate) return; const p = middle(row); jolt = .3+plan.best*.12; lit = .75; waves.push({...p,w:180,h:140,t:0,tier:plan.best}); spill({...p,w:120},[10,18,30,56][plan.best],620+plan.best*90); gameSfx.perkTin('open',plan.best); }},
        ...plan.locks.map(l => ({at:l.at,run:quiet => lock(l,quiet)}))].sort((a,b) => a.at-b.at);
    let ticks = plan.burst;
    function drawTin(p) {
        const size = Math.min(300,p.h*1.5,innerWidth*.5), shown = clamp(time/.2), drop = (1-out(shown))*-innerHeight*.6, after = time-plan.burst;
        if (after > .42) return;
        const since = time-(plan.knocks[level] ?? 0), kick = level >= 0 && time > .22 ? Math.exp(-since*11) : 0, grow = 1+level*.05+kick*.13, fade = after > 0 ? 1-clamp(after/.4) : 1, x = p.x, y = p.y+drop;
        // Light leaks out in the best colour reached so far.
        const glow = c.createRadialGradient(x,y,4,x,y,size*(.75+level*.12)); glow.addColorStop(0,LIGHT[level]); glow.addColorStop(1,LIGHT[level]+'00'); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (.2+.16*level+.5*kick)*fade*shown; c.fillStyle = glow; c.fillRect(x-size,y-size,size*2,size*2);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade; c.save(); c.translate(x+Math.sin(time*70)*kick*7,y); c.rotate(Math.sin(time*58)*kick*.09); c.scale(grow*(1+kick*.05),grow*(1-kick*.07));
        if (tin.complete && tin.naturalWidth) c.drawImage(tin,-size/2,-size/2,size,size);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = fade*(after > 0 ? 1 : (.12+.2*level)*(.7+.3*Math.sin(time*30))); const seam = c.createRadialGradient(0,-size*.02,2,0,-size*.02,size*.4); seam.addColorStop(0,LIGHT[level]); seam.addColorStop(1,LIGHT[level]+'00'); c.save(); c.scale(1,.35); c.fillStyle = seam; c.fillRect(-size/2,-size/2,size,size); c.restore(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade;
        const up = Math.max(0,after); if (after > 0) { c.translate(up*size*.9,-size*(up*4.6-up*up*4)); c.rotate(up*7); } else c.translate(0,-kick*size*.05);
        if (lid.complete && lid.naturalWidth) c.drawImage(lid,-size/2,-size/2,size,size); c.restore(); c.globalAlpha = 1;
    }
    function rays(p,power,tier,reach) {
        c.save(); c.translate(p.x,p.y); c.rotate(time*.9); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0,0,reach*.06,0,0,reach); g.addColorStop(0,LIGHT[tier]); g.addColorStop(1,LIGHT[tier]+'00'); c.fillStyle = g; c.globalAlpha = power;
        const n = 9+tier*2; for (let i=0;i<n;i++) { const a = i*TAU/n, w = .1+.05*(i%3); c.beginPath(); c.moveTo(0,0); c.arc(0,0,reach,a-w,a+w); c.fill(); } c.restore();
    }
    function draw(dt) {
        c.setTransform(scale,0,0,scale,0,0); c.clearRect(0,0,innerWidth,innerHeight); const p = middle(row);
        if (crate) { if (time < plan.burst) { if (time > .24) rays(p,.1+.1*level,level,Math.max(innerWidth,innerHeight)*.42); } else rays(p,.5*Math.exp(-(time-plan.burst)*2.6),plan.best,Math.max(innerWidth,innerHeight)*.8); drawTin(p); }
        for (const w of waves) { w.t += dt; const u = clamp(w.t/.5); if (w.tier > 1) rays(w,.42*(1-clamp(w.t/1.1)),w.tier,260+w.tier*110); c.globalCompositeOperation = 'lighter'; c.strokeStyle = LIGHT[w.tier]; c.globalAlpha = (1-u)*.9; c.lineWidth = 7*(1-u)+1; const e = out(u)*(26+w.tier*20); c.strokeRect(w.x-w.w/2-e,w.y-w.h/2-e,w.w+e*2,w.h+e*2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        for (const b of bits) {
            b.life -= dt; b.vy += 1500*dt; b.x += b.vx*dt; b.y += b.vy*dt; b.turn += b.spin*dt; const thin = Math.abs(Math.cos(b.turn))*.88+.12; c.globalAlpha = clamp(b.life*3); c.save(); c.translate(b.x,b.y);
            if (b.coin) { c.fillStyle = '#9a5c12'; c.beginPath(); c.ellipse(1.2,1.2,b.r*thin,b.r,0,0,TAU); c.fill(); c.fillStyle = thin > .75 ? '#ffe07a' : '#f4b02e'; c.beginPath(); c.ellipse(0,0,b.r*thin,b.r,0,0,TAU); c.fill(); c.fillStyle = '#b8741a'; c.beginPath(); c.ellipse(0,b.r*.18,b.r*.36*thin,b.r*.3,0,0,TAU); for (const s of [-.42,0,.42]) { c.moveTo(b.r*s*thin,-b.r*.35); c.ellipse(b.r*s*thin,-b.r*(s ? .28 : .46),b.r*.15*thin,b.r*.18,0,0,TAU); } c.fill(); }
            else { c.rotate(b.turn); c.fillStyle = LIGHT[plan.best]; c.beginPath(); for (let i=0;i<8;i++) { const a = i*TAU/8, r = i%2 ? b.r*.3 : b.r; c.lineTo(Math.cos(a)*r,Math.sin(a)*r); } c.fill(); }
            c.restore();
        }
        c.globalAlpha = 1; if (lit > .01) { c.fillStyle = plan.best > 1 ? LIGHT[plan.best] : '#fff6df'; c.globalAlpha = lit*.42; c.fillRect(0,0,innerWidth,innerHeight); c.globalAlpha = 1; } lit *= Math.exp(-7*dt);
        board.style.translate = jolt > .01 ? `${(Math.random()-.5)*jolt*26}px ${(Math.random()-.5)*jolt*22}px` : ''; jolt *= Math.exp(-8*dt);
        for (let i=bits.length-1;i>=0;i--) if (bits[i].life <= 0 || bits[i].y > innerHeight+40) bits.splice(i,1);
        for (let i=waves.length-1;i>=0;i--) if (waves[i].t > 1.2) waves.splice(i,1);
    }
    function finish() { cancelAnimationFrame(frame); active = false; canvas.remove(); board.style.translate = ''; }
    function step(now) {
        if (!panel.open || !row.isConnected) { finish(); return; }
        const dt = Math.min(.05,Math.max(0,(now-last)/1000)); last = now; time += dt;
        while (events.length && events[0].at <= time) events.shift().run(false);
        if (events.length && time > ticks && time > plan.burst) { ticks = time+.075; gameSfx.perkTin('tick',(time-plan.burst)*8); }
        if (!events.length) active = false;
        draw(dt);
        if (events.length || bits.length || waves.length || lit > .02) frame = requestAnimationFrame(step); else finish();
    }
    frame = requestAnimationFrame(step);
    return {
        get active() { return active && events.length > 0; }, length:plan.end,
        /** Show every card now. The best one still gets its moment. */
        skip() {
            if (!events.length) return; const top = plan.locks.at(-1); time = Math.max(time,plan.burst+.5); row.classList.remove('is-sealed');
            for (const e of events.splice(0)) e.run(true); const slot = slots[top.i], p = middle(slot), tier = tiers[top.i]; bits.length = 0; waves.push({...p,t:0,tier}); if (tier) spill(p,[0,8,20,44][tier],420+tier*130); jolt = .1+tier*.1; gameSfx.perkReveal(TIERS[tier]); active = false;
        },
        stop:finish
    };
}
