import '../styles/palace.css';
import {t} from '../i18n/index.js';
import {applySkillQteVisuals} from '../systems/skillQteRound.js';
import {STEPS} from '../game/fairRules.js';

function el(parent,tag,cls = '',text = '') { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; parent?.append(e); return e; }
const ARROW = {up:'▲',left:'◀',right:'▶',down:'▼'};

/** One sign, a row of pips, and for the fountain the bar everybody knows from the yard. The four stones can also be tapped. */
export function createFairHud({strike,step}) {
    const root = el(document.body,'div','fight-hud palace-hud fair-hud'); root.hidden = true;
    root.innerHTML = `<div class="fight-top"><p class="yard-event fight-name" role="status"></p><div class="fair-pips"></div></div>
        <div class="pounce-qte-overlay xeno-check" hidden><div class="pounce-qte"><div class="pounce-qte-label"></div><div class="pounce-qte-track"><div class="pounce-qte-zone"></div><div class="pounce-qte-marker"></div></div></div></div><div class="fair-steps" hidden></div><p class="fight-call" aria-hidden="true"></p>`;
    const find = name => root.querySelector('.'+name), sign = find('fight-name'), pips = find('fair-pips'), check = find('pounce-qte-overlay'), label = find('pounce-qte-label'), pad = find('fair-steps'), call = find('fight-call');
    const bar = {overlay:check,zoneEl:find('pounce-qte-zone'),markerEl:find('pounce-qte-marker'),timerFillEl:document.createElement('i')};
    check.addEventListener('pointerdown',event => { event.preventDefault(); strike(); });
    for (const id of STEPS) { const b = el(pad,'button','is-'+id,ARROW[id]); b.type = 'button'; b.addEventListener('pointerdown',event => { event.preventDefault(); step(id); }); }
    let painted = '', shoutLeft = 0;
    const text = (node,value) => { if (node.textContent !== value) node.textContent = value; };
    return {
        show(on) { root.hidden = !on; painted = ''; shoutLeft = 0; call.className = 'fight-call'; check.hidden = pad.hidden = true; },
        shout(words,tone = '') { call.textContent = words; call.className = 'fight-call '+tone; void call.offsetWidth; call.classList.add('is-live'); shoutLeft = .95; },
        /** `row` is one word for every pip: '', 'is-on', 'is-gold' or 'is-lost'. `state` is the bar of the fountain. */
        update(dt,{line,row,state = null,key = '',steps = null}) {
            text(sign,line); sign.style.visibility = line ? '' : 'hidden';
            const next = row.join(); if (next !== painted) { painted = next; pips.innerHTML = row.map(c => `<i class="${c}"></i>`).join(''); }
            if (shoutLeft > 0 && (shoutLeft -= dt) <= 0) call.className = 'fight-call';
            check.hidden = !state; pad.hidden = !steps;
            if (steps) { pad.classList.toggle('is-waiting',steps.waiting); for (const b of pad.children) b.classList.toggle('is-lit',b.className.includes('is-'+steps.lit)); }
            if (!state) return;
            const html = t('fair.toss.key',{key}); if (check.dataset.text !== html) { check.dataset.text = html; label.innerHTML = html; }
            applySkillQteVisuals(state,bar);
        }
    };
}
