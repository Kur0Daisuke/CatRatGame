import '../styles/palace.css';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';

function el(parent,tag,cls = '',text = '') { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; parent?.append(e); return e; }

/** The wooden card at the end of a round in the kingdom: what happened, what was earned, once more or enough. */
export function resultCard(done) {
    const panel = el(document.body,'dialog','heist-panel palace-panel'), card = el(panel,'div','wood-board heist-card'), vertical = createHoldRepeat(), horizontal = createHoldRepeat();
    panel.setAttribute('aria-labelledby','royal-result'); let leave = () => {};
    panel.oncancel = e => { e.preventDefault(); leave(); };
    panel.onkeydown = e => {
        if (e.key.startsWith('Arrow')) { e.preventDefault(); const all = [...card.querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement); all[(i+(['ArrowUp','ArrowLeft'].includes(e.key) ? -1 : 1)+all.length)%all.length].focus(); }
        e.stopPropagation();
    };
    return {
        /** `buttons` are [id, words, class]. The first is chosen at once, and `away` is what Escape means. `answer` gets the id.
         * `picks` are larger choices with a line of their own: [id, words, line, {mark, locked}], and `first` is the one chosen at once. */
        show({kicker,title,text,stars = null,reward = '',note = '',picks = [],first = 0,buttons,away},answer) {
            const close = pick => { panel.close(); done(); answer(pick); }; leave = () => close(away);
            card.replaceChildren(); el(card,'p','wood-kicker',kicker); el(card,'h1','',title).id = 'royal-result';
            if (stars !== null) { const row = el(card,'p','royal-stars'); row.setAttribute('role','img'); row.setAttribute('aria-label',stars+' / 3'); for (let i = 0; i < 3; i++) el(row,'i',i < stars ? 'is-won' : '','★'); }
            if (text) el(card,'p','',text); if (reward) el(card,'p','heist-marks',reward); if (note) el(card,'p','royal-note',note);
            const list = picks.length ? el(card,'div','royal-picks') : null; let chosen = null;
            picks.forEach(([id,words,line,{mark = '',locked = false} = {}],i) => { const b = el(list,'button','royal-pick'); b.type = 'button'; b.disabled = locked; el(b,'b','',words); el(b,'span','',line); if (mark) el(b,'em','','✓ '+mark); b.onclick = () => close(id); if (i === first) chosen = b; });
            const row = el(card,'div','heist-tiers'); row.classList.toggle('is-single',buttons.length === 2); row.hidden = buttons.length === 1;
            buttons.forEach(([id,words,cls],i) => { const under = i === 2 || buttons.length === 1, b = el(under ? card : row,'button',(under ? 'heist-back ' : '')+cls,words); b.type = 'button'; b.onclick = () => close(id); chosen ??= b; });
            if (!panel.open) panel.showModal(); chosen.focus();
        },
        update(pad,dt) { if (!pad?.connected || !panel.open) return; if (pad.just.b) leave(); else navigateDialog(card,pad,dt,vertical,horizontal); }
    };
}
