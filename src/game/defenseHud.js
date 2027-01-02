import '../styles/invasion.css';
import {gameSfx} from '../systems/gameSfx.js';
import * as T from 'three';
import {calls,gap,LIFE,STAMINA} from './defenseRules.js';
import {PERFECT_WINDOW} from './fightRules.js';
import {createSpeechBubbles} from '../ui/speechBubbles.js';
import {t} from '../i18n/index.js';
import {usingGamepad} from '../core/gamepad.js';

export const line = (id,words) => t('inv.'+id,words);
const ids = Object.keys(calls),turn = Math.PI*2,set = (o,s) => { if (o.textContent !== s) o.textContent = s; };
const draw = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
/** Calls that are the same in the ring. */
const CLUB = ['counter','ko','clang','tired','perfect'];
const ICONS = {
    medic:draw('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'),
    pounce:draw('M12 12c3 0 6 3 6 6 0 2-2 3-3.500 2.500C13 20 11 20 9.500 20.500 8 21 6 20 6 18c0-3 3-6 6-6zM5.500 9a2 2.600 0 1 0 .01 0zM9.500 4.500a2 2.700 0 1 0 .01 0zM14.500 4.500a2 2.700 0 1 0 .01 0zM18.500 9a2 2.600 0 1 0 .01 0z'),
    recon:draw('M12 5c5 0 9 4 10.500 7C21 15 17 19 12 19S3 15 1.500 12C3 9 7 5 12 5zm0 3a4 4 0 1 0 .01 0zm0 2.200a1.800 1.800 0 1 1-.01 0z'),
    dog:draw('M4 5l4 2h8l4-2 1 7-2 1c0 4-3 8-7 8s-7-4-7-8l-2-1zM9 11a1.200 1.200 0 1 0 .01 0zM15 11a1.200 1.200 0 1 0 .01 0zM10 15h4l-2 2.500z'),
    artillery:draw('M12 2c3 2 4 5 4 8v7H8v-7c0-3 1-6 4-8zM7 18.500h10V22H7z'),
    shield:draw('M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z'),
    decree:draw('M3 7l4.500 4L12 4l4.500 7L21 7l-1.800 10H4.800zM5 18.500h14V21H5z')
};
/** Hearts, energy, orders, the wheel of the alliance and an arrow at the edge of the screen. The boards are those of the arena. */
// Use dialogue IDs so every language gets the same speaker and delivery.
const info = new Set(['boss.core','ship.searching','ship.storm','ship.pulse','ship.bare','hitit','tokill',
    'ship.relay','ship.arms','ship.missed','ship.bolt','ship.turn','notours','nanaa','nanaa.t','aboard',
    'aboard.t','upthere','glass','orders0','thought','howto','cages0','codes','mend','together']);
const alarm = new Set(['ship.reverse','ship.mem.xenorat','jump','youcat','wayout']);
/** The Archive, and whoever sits in the last ship of the film. */
const deep = new Set(['specimen','threat','purge0','threat2','revised','space','what0','housecat']);
export function pawlLine(id) {
    // Each HUD message or shot is a new line, even if a warning repeats.
    gameSfx.alienVoice(false);
    if (deep.has(id)) gameSfx.alienVoice(id,'deep'); else if (info.has(id) || alarm.has(id)) gameSfx.alienVoice(id,alarm.has(id));
}

export function commandPost({keys,key,camera}) {
    const hud = document.createElement('div'); hud.className = 'fight-hud defense'; hud.hidden = true;
    hud.innerHTML = `<div class="fight-top"><p class="yard-event fight-name"></p><div class="df-pips"></div><div class="df-bar"><i></i></div><p class="fight-event"></p></div>
        <div class="fight-banner" role="status"><small></small><strong></strong><em></em></div><p class="fight-call" aria-hidden="true"></p>
        <div class="df-cross" hidden><u></u><i></i><b></b></div><p class="yard-marker fight-prompt" hidden></p><p class="df-news" role="status" hidden></p>
        <div class="df-way" hidden><i></i><span></span></div>
        <div class="play-status"><section class="game-hud"><div class="hud-bars"><div class="hud-stat--lives fight-hearts" role="img"></div>
            <div class="stamina-meter fight-breath"><div class="stamina-meter-label"></div><div class="stamina-meter-track"><div class="stamina-meter-fill"></div></div><span class="stamina-value"></span></div>
            <div class="stamina-meter df-energy"><div class="stamina-meter-label"></div><div class="stamina-meter-track"><div class="stamina-meter-fill"></div></div><span class="stamina-value"></span></div><div class="df-active"></div></div></section><div class="hunt-inputs fight-keys"></div></div>
        <button type="button" class="df-ally"></button><div class="df-wheel" hidden></div><div class="fight-dim"></div>`;
    document.body.append(hud);
    const q = s => hud.querySelector(s),name = q('.fight-name'),pips = q('.df-pips'),bar = q('.df-bar'),order = q('.fight-event'),banner = q('.fight-banner'),call = q('.fight-call'),prompt = q('.fight-prompt'),news = q('.df-news'),way = q('.df-way'),cross = q('.df-cross'),hearts = q('.fight-hearts'),energy = q('.df-energy'),breath = q('.fight-breath'),active = q('.df-active'),caps = q('.fight-keys'),ally = q('.df-ally'),wheel = q('.df-wheel'),dim = q('.fight-dim'),bubbles = createSpeechBubbles(hud),spot = new T.Vector3();
    let selected = '',game = null,x = 0,y = 0,method = '',newsLeft = 0,callLeft = 0,bannerLeft = 0,painted = '',asked = '',low = false;
    const center = document.createElement('button'); center.type = 'button'; center.className = 'df-center'; center.innerHTML = '<strong></strong><span></span>'; wheel.append(center);
    const options = ids.map((id,i) => {
        const o = document.createElement('button'),a = turn*i/ids.length; o.type = 'button'; o.className = 'df-option'; o.style.left = 50+39*Math.sin(a)+'%'; o.style.top = 50-39*Math.cos(a)+'%'; o.innerHTML = ICONS[id]+'<b></b>'; wheel.append(o);
        o.onpointerenter = () => { if (method === 'touch') selected = id; }; o.onclick = () => { selected = id; release(); }; return o;
    });
    const open = () => !wheel.hidden;
    function start(source) { if (open() || hud.hidden || !game || game.aloft || game.status !== 'play') return; selected = ''; x = y = 0; method = source; wheel.hidden = false; hud.classList.add('is-calling'); }
    function release(cancel = false) { if (!open()) return; wheel.hidden = true; hud.classList.remove('is-calling'); if (!cancel && selected) game.call(selected); selected = method = ''; }
    const direct = (a,b) => { selected = Math.hypot(a,b) < .28 ? '' : ids[(Math.round(Math.atan2(a,-b)*7/turn)+7)%7]; };
    function mouse(dx,dy) { if (method !== 'keys') return; x += dx/82; y += dy/82; const d = Math.max(1,Math.hypot(x,y)); x /= d; y /= d; direct(x,y); }
    function input(code) {
        if (!open()) { if (code === 'item') start('keys'); return; }
        if (['Escape','skill'].includes(code)) release(true);
        if (['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(code)) { const step = ['ArrowRight','ArrowDown'].includes(code) ? 1 : -1; selected = ids[selected ? (ids.indexOf(selected)+7+step)%7 : 0]; }
        if (/^Digit[1-7]$/.test(code)) selected = ids[Number(code.at(-1))-1];
    }
    center.onclick = () => release(true); ally.onclick = () => open() ? release(true) : start('touch');
    function pad(p) { if (p.just.b) start('pad'); if (method !== 'pad') return; if (p.just.a) return release(true); if (!p.held.b) return release(); if (Math.hypot(p.moveX,p.moveY) > .32) direct(p.moveX,p.moveY); }
    /** A sentence somebody says, or one that explains something. */
    function show(id,seconds = 3.4) { pawlLine(id); set(news,line(id)); newsLeft = seconds; }
    function shout(id,tone = '') { set(call,CLUB.includes(id) ? t('fight.'+id) : line(id)); if (id === 'tired') { breath.classList.remove('is-empty'); void breath.offsetWidth; breath.classList.add('is-empty'); } call.className = 'fight-call '+tone; void call.offsetWidth; call.classList.add('is-live'); callLeft = .95; }
    /** The sight jumps when something is hit. */
    function aimed(good) { if (!good) return; cross.classList.remove('is-hit'); void cross.offsetWidth; cross.classList.add('is-hit'); }
    function title(kicker,strong,text,seconds = 3.4) { [kicker,strong,text].forEach((s,i) => { banner.children[i].textContent = s; }); banner.classList.add('is-live'); bannerLeft = seconds; }
    /** What to do now, in one short sentence. */
    function task(g) {
        if (g.boss) return 'do.'+g.boss.hint;
        if (g.stage === 'evac') { if (g.families.some(f => f.shy)) return 'chase'; if (g.families.some(f => f.wait && gap(f,g.cat) > 9)) return 'wait'; return g.families.some(f => !f.free) ? g.engaged && gap(g.goal,g.cat) < 9 ? 'break' : 'find' : 'guide'; }
        if (g.stage === 'cells') return g.install ? g.drained ? 'leech' : 'cover' : g.cell.held ? 'plug' : g.cell.thief ? 'catch' : 'take';
        return !g.engaged ? 'homeward' : g.drained ? 'leech' : g.enemies.some(e => e.kind === 'sentinel') ? 'flank' : 'defend';
    }
    function pointer(g) {
        const goal = g.goal,harvest = g.boss?.kind === 'harvest',seated = g.boss?.seat >= 0; if (g.boss && !harvest && goal.y === undefined && gap(goal,g.cat) < 15 || g.boss?.state === 'fallen' || g.stage === 'home' && g.engaged || g.stage === 'cells' && g.install) { way.hidden = true; return; }
        spot.set(goal.x,goal.y !== undefined && g.boss ? goal.y : camera.position.y-3.2,goal.z).project(camera); const w = innerWidth,h = innerHeight,behind = spot.z > 1; let px = spot.x*(behind ? -1 : 1),py = -spot.y*(behind ? -1 : 1); const inside = !behind && Math.abs(px) < .82 && Math.abs(py) < .7; way.hidden = inside && (seated || g.boss?.kind === 'gravity' || gap(goal,g.cat) < 9); if (way.hidden) return;
        if (!inside) { if (behind) py = Math.max(py,.3); const k = Math.min(.86/Math.max(.001,Math.abs(px)),.62/Math.max(.001,Math.abs(py))); px *= k; py *= k; }
        way.style.transform = `translate(${(px+1)*w/2}px,${(py+1)*h/2}px)`; way.firstChild.style.transform = `rotate(${inside ? 180 : Math.atan2(px*w,-py*h)*180/Math.PI}deg)`; way.classList.toggle('is-near',inside); set(way.lastChild,Math.ceil(gap(goal,g.cat))+' m');
    }
    function update(g,dt,{slow = false,first = false} = {}) {
        game = g; hud.hidden = false; hud.classList.toggle('is-siege',!!g.boss && g.boss.kind !== 'harvest'); const seated = g.boss?.seat >= 0,air = g.stage === 'ascent',total = g.stage === 'gravity' ? 2 : 3; hud.classList.toggle('is-seated',seated); hud.classList.toggle('is-aloft',!!g.aloft); cross.hidden = !seated; if (seated) { cross.style.setProperty('--heat',g.boss.jam > 0 ? 1 : g.boss.heat); cross.classList.toggle('is-jam',g.boss.jam > 0); cross.classList.toggle('is-on',['node','heart','rocket','foe'].includes(g.boss.sight)); cross.classList.toggle('is-strong',g.boss.power > 1); const left = g.warning(),ring = cross.firstChild; ring.hidden = left > 1.5; if (!ring.hidden) { ring.style.transform = `scale(${1+2.2*left})`; ring.classList.toggle('is-now',left <= PERFECT_WINDOW+.05); } } const k = keys(),evac = g.stage === 'evac',cells = g.stage === 'cells'; bubbles.update(dt,camera);
        set(name,line(g.stage)+'   ·   '+(evac ? g.rescued+' / 8' : air ? Math.round(g.boss.share*100)+' %' : g.count+' / '+total));
        const job = task(g); set(order,line(job)); order.classList.toggle('is-hot',['leech','chase','catch','do.tear','do.leap','do.return','do.off','do.rayoff','do.light','do.throw','do.heart','do.gen','do.missile','do.cage','do.turn','do.lined','do.arm','do.bolt','do.eye','do.ghost'].includes(job));
        const lift = evac ? Math.max(0,...g.families.map(f => f.free ? 0 : f.lift)) : 0,share = g.boss ? g.boss.share : cells ? g.install ? g.install/g.installs : -1 : evac ? lift > .3 ? 1-lift : -1 : g.integrity/100; bar.hidden = share < 0; bar.style.setProperty('--left',Math.max(0,share)); bar.className = 'df-bar '+(cells ? g.drained ? 'is-drained' : 'is-power' : share < .35 ? 'is-low' : '');
        const on = ['shield','decree','recon'].filter(id => g[id] > 0).map(id => line(id)+' '+Math.ceil(g[id])).join('   '),swat = usingGamepad() || document.body.classList.contains('touch-ui') ? key() : t('fight.click'),labels = [k.pounce,k.jump,k.assist,swat],state = [g.life,g.stage,air ? g.boss.gens+g.action : g.count,seated,...labels].join(); set(active,on);
        if (state !== painted) {
            painted = state; hearts.innerHTML = Array.from({length:LIFE},(_,i) => `<span class="hud-heart${i < g.life ? '' : ' is-lost'}">♥</span>`).join(''); hearts.setAttribute('aria-label',t('fight.hearts',{n:g.life,total:LIFE})); hearts.classList.toggle('is-low',g.life <= 1);
            pips.replaceChildren(...[0,1,2].slice(0,total).map(i => { const o = document.createElement('i'); if (i < (air ? 3-g.boss.gens : g.count)) o.className = 'is-on'; else if (i === (air ? 3-g.boss.gens : g.count)) o.className = 'is-next'; return o; }));
            caps.replaceChildren(...[[swat,line(seated || air ? 'fire' : 'attack')],...seated ? [] : air ? [[key(),line('bubble')]] : [[k.pounce,t('fight.pounce')]],[k.jump,line(seated ? 'hopoff' : 'dodge')],...g.aloft ? [] : [[k.assist,line('call')]]].map(([cap,verb]) => { const o = document.createElement('span'),b = document.createElement('kbd'); b.textContent = cap; o.append(b,verb); return o; }));
        }
        set(breath.children[0],t('fight.stamina')); breath.querySelector('.stamina-meter-fill').style.width = g.stamina/STAMINA*100+'%'; set(breath.lastElementChild,Math.floor(g.stamina+.001)+'/'+STAMINA); breath.classList.toggle('stamina-meter--low',g.stamina < 1);
        set(energy.children[0],line('call')); energy.querySelector('.stamina-meter-fill').style.width = g.energy+'%'; set(energy.lastElementChild,String(Math.floor(g.energy)));
        const can = ids.some(id => id !== 'medic' && g.energy >= calls[id] && g.unavailable(id) !== 'locked'); energy.classList.toggle('is-full',can); ally.classList.toggle('is-ready',can); set(ally,line('call')+'\n'+Math.floor(g.energy));
        const use = g.action,leap = !g.act && !!g.target && (!use || g.counter > 0),back = g.boss?.shells.some(s => !s.back && gap(s,g.cat) < 4),strike = !use && !leap && (first && g.prey || back); prompt.hidden = !use && !strike && !leap || air || seated || open() || !!g.boss?.check; prompt.classList.toggle('is-counter',leap && g.counter > 0); prompt.classList.toggle('is-leap',leap); if (!prompt.hidden) { const cap = leap ? k.pounce : use && use !== 'grab' && use !== 'throw' ? key() : swat,words = leap ? t(g.counter > 0 ? 'fight.counterNow' : 'fight.pounceNow') : line(use || (back ? 'strikeback' : 'attack')); if (asked !== cap+words) { asked = cap+words; const b = document.createElement('kbd'); b.textContent = cap; prompt.replaceChildren(b,words); } }
        // One thing to read at a time: a sentence waits until the board is gone.
        if (newsLeft > 0 && bannerLeft <= 0) newsLeft -= dt; news.hidden = newsLeft <= 0 || bannerLeft > 0 || open(); if (callLeft > 0 && (callLeft -= dt) <= 0) call.classList.remove('is-live'); if (bannerLeft > 0 && (bannerLeft -= dt) <= 0) banner.classList.remove('is-live');
        dim.className = 'fight-dim'+(slow || open() ? ' is-slow' : ''); if (low !== g.life <= 2) { low = g.life <= 2; hud.classList.toggle('is-low',low); } pointer(g);
        if (open()) {
            options.forEach((o,i) => { const id = ids[i],why = g.unavailable(id); set(o.lastChild,why === 'locked' ? '–' : String(calls[id])); o.setAttribute('aria-label',line(id)); o.classList.toggle('is-off',!!why); o.classList.toggle('is-locked',why === 'locked'); o.classList.toggle('is-on',id === selected); });
            const why = selected && g.unavailable(selected); set(center.children[0],selected ? line(selected) : line('call')); set(center.children[1],selected ? line(why || 'help.'+selected) : line('cancel')); center.classList.toggle('is-off',!!why);
        }
    }
    return {
        climbing(on) { hud.classList.toggle('is-climbing',on); },get open() { return open(); },get selected() { return selected; },update,show,shout,title,cross:aimed,release,pad,input,mouse,
        say(who,id,where) { bubbles.say(who,line(id),where,3); },
        hide() { release(true); hud.hidden = true; newsLeft = callLeft = bannerLeft = 0; banner.classList.remove('is-live'); call.classList.remove('is-live'); painted = ''; bubbles.clear(); hud.classList.remove('is-low'); low = false; }
    };
}
