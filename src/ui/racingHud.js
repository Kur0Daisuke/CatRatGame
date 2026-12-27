import {t} from '../i18n/index.js';
import {bindLabel,getBind} from '../core/keybinds.js';
import {PAD_BINDS,usingGamepad} from '../core/gamepad.js';
import {DRIFT_TIERS,LAPS,MAX_CANS,raceClock} from '../game/racingRules.js';
import '../styles/racing.css';

const CAN = '<svg viewBox="0 0 26 18" aria-hidden="true"><rect x="1" y="2" width="24" height="14" rx="5"/><path d="M6 9q5-5 10 0q-5 5-10 0M16 9l4-3v6z"/></svg>';
const PADS = {gas:'run',drift:'drift',boost:'pounce',item:'item',back:'climb'}, KEYS = {gas:'moveForward',drift:'skill',boost:'pounce',item:'item',back:'climb'};
export const ITEM_ART = {banana:'🍌',yarn:'🧶',fish:'🐟',soap:'🧼',whistle:'📯',ufo:'🛸'};
const DOTS = {cat:'#ffd34f',pip:'#6fbf4a',vex:'#a06fe0',bruno:'#4a93dc',miso:'#ff8fb8',gouda:'#f0993a'};

/** Place, lap, clock, cans, item, drift and a map. Its signs and meters are those of the other minigames. */
export function createRacingHud() {
    const root = document.createElement('div');
    root.className = 'fight-hud racing-hud'; root.hidden = true;
    root.innerHTML = `
        <div class="fight-top"><p class="yard-event fight-name"></p><p class="fight-event race-clock"></p></div>
        <p class="race-place"><b></b><span></span></p>
        <svg class="race-map" aria-hidden="true"></svg>
        <div class="fight-banner" role="status"><small></small><strong></strong><em></em></div>
        <p class="fight-call" aria-hidden="true"></p>
        <p class="yard-marker fight-prompt" role="status" hidden></p>
        <div class="play-status"><section class="game-hud"><div class="hud-bars">
            <div class="race-item" role="img"><i></i><span></span></div>
            <div class="race-cans" role="img"></div>
            <div class="stamina-meter race-drift"><div class="stamina-meter-label"></div><div class="stamina-meter-track"><div class="stamina-meter-fill"></div></div><span class="stamina-value"></span></div>
            <div class="race-laps"></div>
        </div></section><div class="hunt-inputs fight-keys"></div></div>`;
    document.body.append(root);
    const find = q => root.querySelector(q), name = find('.fight-name'), clock = find('.race-clock'), place = find('.race-place'), map = find('.race-map'), banner = find('.fight-banner'), call = find('.fight-call'), prompt = find('.fight-prompt'), item = find('.race-item');
    const cans = find('.race-cans'), drift = find('.race-drift'), driftName = find('.stamina-meter-label'), fill = find('.stamina-meter-fill'), worth = find('.stamina-value'), laps = find('.race-laps'), keys = find('.fight-keys');
    let bannerTime = 0, callTime = 0, painted = '', dots = new Map(), way = null, dogDot = null;
    const text = (el,value) => { if (el.textContent !== value) el.textContent = value; };
    const line = (words,kind = '') => { const el = document.createElement('span'); el.className = kind; el.textContent = words; return el; };
    const steps = (path,close) => 'M'+path.samples.filter((_,i) => i%4 === 0 || !close && i === path.count-1).map(p => p.x.toFixed(1)+' '+p.z.toFixed(1)).join('L')+(close ? 'Z' : '');
    function drawMap({track,racers}) {
        const xs = track.samples.map(p => p.x), zs = track.samples.map(p => p.z), pad = 5, left = Math.min(...xs)-pad, top = Math.min(...zs)-pad, start = track.point(0), jump = track.point(track.ramp.lip), road = steps(track,true), side = steps(track.fork,false);
        map.setAttribute('viewBox',[left,top,Math.max(...xs)+pad-left,Math.max(...zs)+pad-top].join(' ')); map.classList.toggle('is-wide',Math.max(...xs) > 45);
        map.innerHTML = `<path class="edge way" d="${side}"/><path class="edge" d="${road}"/><path class="road way" d="${side}"/><path class="road" d="${road}"/><path class="line" d="M${start.x-4} ${start.z}h8"/><circle class="jump" cx="${jump.x}" cy="${jump.z}" r="1.7"/>${racers.map(r => `<circle class="${r.id === 'cat' ? 'me' : 'rival'}" data-id="${r.id}" r="${r.id === 'cat' ? 3 : 2.3}" fill="${DOTS[r.id]}"/>`).reverse().join('')}<text class="dog" text-anchor="middle" dominant-baseline="central" font-size="8">🐕</text>`;
        dots = new Map([...map.querySelectorAll('[data-id]')].map(el => [el.dataset.id,el])); way = [...map.querySelectorAll('.way')]; dogDot = map.querySelector('.dog');
    }
    /** What to press, under the player's own names for it. */
    function key(action) {
        if (usingGamepad()) return PAD_BINDS[PADS[action]];
        if (document.body.classList.contains('touch-ui')) return action === 'gas' ? '' : t('race.touch.'+action);
        return bindLabel(getBind(KEYS[action]));
    }
    return {
        key,
        show(race) { root.hidden = false; painted = ''; prompt.hidden = true; root.classList.toggle('is-trial',race.trial); drawMap(race); },
        hide() { root.hidden = true; banner.classList.remove('is-live'); call.classList.remove('is-live'); },
        sign(small,strong,em,seconds = 3) { [small,strong,em].forEach((s,i) => { banner.children[i].textContent = s; }); banner.classList.add('is-live'); bannerTime = seconds; },
        shout(words,tone = '',seconds = .95) { call.textContent = words; call.className = 'fight-call '+tone; void call.offsetWidth; call.classList.add('is-live'); callTime = seconds; },
        update(dt,race,best) {
            const {me,trial} = race;
            if (bannerTime > 0 && (bannerTime -= dt) <= 0) banner.classList.remove('is-live');
            if (callTime > 0 && (callTime -= dt) <= 0) call.classList.remove('is-live');
            text(clock,raceClock(trial && me.phase !== 'done' ? me.lapTime : me.time));
            for (const r of race.racers) { const el = dots.get(r.id); el.setAttribute('cx',r.kart.x.toFixed(1)); el.setAttribute('cy',r.kart.z.toFixed(1)); }
            for (const el of way) el.style.display = race.course.fork === 'main' ? 'none' : ''; dogDot.style.display = race.dog ? '' : 'none'; if (race.dog) { dogDot.setAttribute('x',race.dog.x.toFixed(1)); dogDot.setAttribute('y',race.dog.z.toFixed(1)); }
            // The meter fills once for every can the slide has earned.
            const {charge,tier} = me, from = tier ? DRIFT_TIERS[tier-1] : 0, to = DRIFT_TIERS[tier];
            fill.style.width = (to ? (charge-from)/(to-from) : 1)*100+'%'; drift.dataset.tier = tier; text(worth,tier ? '+'+tier : '');
            const labels = ['gas','drift','boost',...(trial ? [] : ['item'])].map(id => [id,key(id)]), state = [me.cans,me.lap,me.laps.length,me.item,me.place,best.lap,labels,t('race.lap')].join();
            if (state !== painted) {
                painted = state; text(name,t('race.lap',{n:me.lap,total:LAPS})); text(driftName,t('race.key.drift')); text(place.firstChild,String(me.place)); text(place.lastChild,'/ '+race.racers.length); place.setAttribute('aria-label',t('race.place'+me.place)); place.dataset.place = me.place;
                cans.innerHTML = Array.from({length:MAX_CANS},(_,i) => `<span class="${i < me.cans ? 'is-full' : ''}">${CAN}</span>`).join(''); cans.setAttribute('aria-label',t('race.cans',{n:me.cans}));
                item.classList.toggle('is-full',!!me.item); text(item.firstChild,me.item ? ITEM_ART[me.item] : ''); text(item.lastChild,me.item ? key('item')+'  '+t('race.i.'+me.item) : ''); item.setAttribute('aria-label',me.item ? t('race.i.'+me.item) : '');
                laps.replaceChildren(...(trial ? [...me.laps.map((v,i) => line((i+1)+'  '+raceClock(v))),...(best.lap ? [line(t('race.best')+'  '+raceClock(best.lap),'is-best')] : [])] : []));
                keys.replaceChildren(...labels.map(([id,label]) => { const el = document.createElement('span'), cap = document.createElement('kbd'); cap.textContent = label; el.append(cap,t('race.key.'+id)); return el; }));
            }
            const dog = race.chased(), note = me.phase !== 'race' ? '' : me.isWrong ? t('race.wrong')+'   ·   '+t('race.stuck',{key:key('back')}) : me.isStuck ? t('race.stuck',{key:key('back')}) : dog !== null ? t('race.dogNear',{n:Math.max(1,Math.round(dog))}) : '';
            prompt.hidden = !note; text(prompt,note); prompt.classList.toggle('is-wrong',me.isWrong || dog !== null);
        }
    };
}
