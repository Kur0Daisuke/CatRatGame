import '../styles/palace.css';
import {t} from '../i18n/index.js';
import {applySkillQteVisuals} from '../systems/skillQteRound.js';

/** The timing bar from the yard for a moment inside a fight or a film. A tap on it counts like the key. */
export function createCheckBar(press) {
    const root = document.createElement('div'); root.className = 'palace-check'; root.hidden = true;
    root.innerHTML = '<div class="pounce-qte-overlay"><div class="pounce-qte"><strong class="palace-check-title"></strong><div class="pounce-qte-label"></div><div class="pounce-qte-track"><div class="pounce-qte-zone"></div><div class="pounce-qte-marker"></div></div><div class="fair-pips"></div></div></div>'; document.body.append(root);
    const find = name => root.querySelector('.'+name), title = find('palace-check-title'), label = find('pounce-qte-label'), pips = find('fair-pips'), track = find('pounce-qte-track');
    const bar = {overlay:find('pounce-qte-overlay'),zoneEl:find('pounce-qte-zone'),markerEl:find('pounce-qte-marker'),timerFillEl:document.createElement('i')}; let painted = '', flash = 0, word = '';
    // The yard hides its key hints while such a bar is on the screen, so the bar itself has to say that it is not.
    const seen = on => { root.hidden = bar.overlay.hidden = !on; }; seen(false);
    bar.overlay.addEventListener('pointerdown',event => { event.preventDefault(); event.stopPropagation(); press(); });
    return {
        hide() { seen(false); painted = word = ''; flash = 0; root.classList.remove('is-good','is-bad'); },
        /** Says at once whether a press was good. The word stays for a moment. */
        answer(good,text) { word = text; flash = performance.now()+520; root.classList.remove('is-good','is-bad'); void root.offsetWidth; root.classList.add(good ? 'is-good' : 'is-bad'); },
        /** `check` is one from knightRules.js, `words` the headline and `id` the sentence with the key in it. */
        show(check,words,id,key) {
            seen(true); if (flash && performance.now() > flash) { flash = 0; word = ''; root.classList.remove('is-good','is-bad'); }
            words = word || words; const next = [words,id,key,check.hits,check.rounds].join('|');
            if (next !== painted) { painted = next; title.textContent = words; label.innerHTML = t(id,{key,n:check.rounds-check.hits}); pips.innerHTML = Array.from({length:check.rounds},(_,i) => `<i class="${i < check.hits ? 'is-on' : ''}"></i>`).join(''); pips.hidden = check.rounds < 2; }
            track.classList.toggle('is-still',check.pause > 0); applySkillQteVisuals(check.bar,bar);
        }
    };
}
