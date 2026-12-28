import {t} from '../i18n/index.js';
import {createHoldRepeat} from '../core/gamepad.js';
import {gameSfx} from '../systems/gameSfx.js';
import {createSpeechBubbles} from './speechBubbles.js';
import '../styles/casino.css';

export const money = n => n.toLocaleString('en-US');
const point = {};

/** Everything flat in the Lucky Whisker: the signs of the yard while walking, a row of buttons at the tables, and wooden cards for a talk. */
export function casinoPanel({hooks,use,onPick}) {
    const hud = document.createElement('div');
    hud.className = 'lw-hud'; hud.hidden = true;
    hud.innerHTML = `
        <div class="lw-tags"></div><div class="lw-talk"></div>
        <div class="lw-top"><p class="yard-event lw-sign"></p><div class="lw-duel" hidden><b></b><i><u></u></i><b></b></div><p class="lw-line" role="status"></p></div>
        <p class="lw-toast" role="status"></p>
        <button type="button" class="yard-marker lw-prompt" hidden></button>
        <div class="play-status"><section class="game-hud"><div class="hud-bars">
            <div class="lw-purse"><b></b><span class="lw-heat" role="img"></span></div>
            <ul class="lw-dares"></ul><p class="lw-favours"></p>
            <div class="lw-music" aria-live="polite" hidden><p></p><p></p></div>
        </div></section><div class="hunt-inputs lw-keys"></div></div>`;
    const dialog = document.createElement('dialog');
    dialog.className = 'lw-dialog';
    document.body.append(hud,dialog);
    const find = name => hud.querySelector('.lw-'+name);
    const sign = find('sign'), line = find('line'), toast = find('toast'), prompt = find('prompt'), tags = find('tags');
    const music = find('music');
    let playing, requested;
    const bubbles = createSpeechBubbles(find('talk'));
    const vertical = createHoldRepeat(), horizontal = createHoldRepeat(), labels = new Map();
    let back = null, seated = false, toastLeft = 0, keys = [];
    prompt.onclick = use;

    const buttons = () => [...dialog.querySelectorAll('button:not(:disabled)')];
    function element(tag, className, text = '') {
        const el = document.createElement(tag);
        if (className) el.className = className;
        el.textContent = text;
        return el;
    }
    function move(step) {
        const list = buttons();
        if (list.length) list[(list.indexOf(document.activeElement)+step+list.length)%list.length].focus();
    }
    function press(action) { gameSfx.casinoClick(); action.run(); }
    /** A box to type any amount into. Buttons whose detail is a function follow along. */
    function amount({id = 'amount',value,min = 1,max,cap = 0,set,enter}) {
        const box = element('label','lw-amount'), input = element('input');
        input.type = 'text'; input.inputMode = 'numeric'; input.autocomplete = 'off'; input.maxLength = 9; input.value = value; input.dataset.id = id; input.setAttribute('aria-label',t('lw.amount'));
        const read = () => Math.max(min,Math.min(max,Math.floor(Number(input.value.normalize('NFKC').replace(/\D/g,'')) || 0)));
        const show = () => { set(read()); dialog.querySelectorAll('button').forEach(b => { if (b.follow) b.querySelector('span').textContent = b.follow(); }); };
        input.oninput = show; input.onfocus = () => input.select();
        input.onblur = () => { input.value = read(); show(); };
        input.onkeydown = event => { if (event.key === 'Enter') { event.preventDefault(); input.blur(); enter?.(); } };
        box.append(element('span','','◉'),input);
        if (cap) box.append(element('small','',t('lw.limit',{n:money(cap)})));
        return box;
    }
    const build = action => action.input ? amount(action) : button(action);
    function button(action) {
        const el = element('button',action.kind ?? 'is-go');
        el.type = 'button'; el.disabled = !!action.off; el.dataset.id = action.id ?? '';
        el.append(element('b','',action.label));
        if (action.detail) el.append(element('span','',typeof action.detail === 'function' ? action.detail() : action.detail));
        if (typeof action.detail === 'function') el.follow = action.detail;
        el.onclick = () => { if (el.isConnected) press(action); };
        return el;
    }
    function show(mode, content, cancel, focus) {
        const list = buttons(), was = document.activeElement?.dataset?.id;
        back = cancel ?? null;
        dialog.className = 'lw-dialog heist-panel '+mode;
        dialog.replaceChildren(...content);
        if (!dialog.open) { hooks.open(api); dialog.showModal(); }
        const next = buttons(), again = list.length && next.find(b => b.dataset.id && b.dataset.id === (focus ?? was));
        (again || next.find(b => b.dataset.id === focus) || next[0])?.focus({preventScroll:true});
    }
    dialog.oncancel = event => { event.preventDefault(); back?.(); };
    dialog.onkeydown = event => {
        event.stopPropagation();
        if (event.target.matches('input')) return;
        if (event.key.startsWith('Arrow')) { event.preventDefault(); move(['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : 1); }
        else if (/^[1-9]$/.test(event.key) && !event.repeat) keys[event.key-1]?.();
    };
    const at = event => seated && !event.target.closest('button,label') ? onPick : null;
    dialog.onpointermove = event => at(event)?.(event.clientX,event.clientY,false);
    dialog.onpointerdown = event => at(event)?.(event.clientX,event.clientY,true);

    const api = {
        hud,bubbles,words:t,
        get visible() { return dialog.open; },
        get seated() { return seated; },
        get choosingSong() { return dialog.open && !!dialog.querySelector('.lw-requests'); },
        get editingSong() { return !!dialog.querySelector('.lw-requests.is-editing'); },
        updateSong(current,queued) {
            if (playing===current && requested===queued) return false;
            playing=current; requested=queued;
            music.hidden=!current;
            music.firstChild.textContent=current?'♫  '+t('lw.band.now')+' · '+current.title:'';
            music.lastChild.textContent=queued?t('lw.band.next')+' · '+queued.title:'';
            return true;
        },
        /** A row of buttons under the table. `number` lets the number keys press them. */
        bar(actions, {cancel,focus,number} = {}) {
            seated = true;
            const row = element('div','lw-row heist-card');
            row.append(...actions.map(build));
            keys = number ? actions.map(a => () => press(a)) : [];
            show('is-table',[row],cancel,focus);
        },
        /** A wooden card, for talking and for money matters. */
        card({kicker = t('casino.title'),title,lines = [],stats = [],amount:field = null,wide = false,actions,quit = null,cancel = quit?.run,tone = '',from = null,focus}) {
            seated = false; keys = [];
            const card = element('div','wood-board heist-card lw-card '+tone);
            card.append(element('p','wood-kicker',kicker),element('h1','',title));
            if (from) card.append(element('p','lw-quote',from));
            for (const text of lines) card.append(element('p','',text));
            if (stats.length) {
                const row = element('div','heist-stats');
                for (const [label,value] of stats) { const cell = element('div','',label); cell.prepend(element('strong','',value)); row.append(cell); }
                card.append(row);
            }
            if (field) card.append(amount(field));
            if (wide) card.classList.add('is-wide');
            const row = element('div','heist-tiers'+(actions.length === 1 ? ' is-one' : ''));
            row.append(...actions.map(button));
            card.append(row);
            if (quit) card.append(button({kind:'heist-back is-quit',...quit}));
            show('is-talk',[card],cancel,focus);
        },
        close() { seated = false; back = null; keys = []; if (dialog.open) { dialog.close(); hooks.resume(); } },
        sign(text) { if (sign.textContent !== text) sign.textContent = text; },
        line(text = '', tone = '') { line.textContent = text; line.className = 'lw-line '+tone; },
        toast(text, seconds = 3.2) { toast.textContent = text; toast.classList.add('is-on'); toastLeft = seconds; },
        prompt(text) { prompt.hidden = !text; if (text && prompt.textContent !== text) prompt.textContent = text; },
        keys(list) { find('keys').innerHTML = list.map(([key,text]) => `<span><kbd>${key}</kbd>${text}</span>`).join(''); },
        /** Purse, security, dares and favours. */
        status(cash, visit, safe = 0) {
            const favours = [safe && t('lw.has.safe',{n:money(safe)}),visit.slow && t('lw.has.milk',{n:visit.slow}),visit.sober && t('lw.has.fizz',{n:visit.sober}),visit.insured && t('lw.has.round'),visit.debt && t('lw.has.debt',{n:visit.debt})].filter(Boolean);
            hud.querySelector('.lw-purse b').textContent = '◉ '+money(cash);
            const heat = find('heat');
            heat.innerHTML = [0,1,2].map(i => `<i class="${i < visit.heat ? 'is-on' : ''}"></i>`).join('');
            heat.setAttribute('aria-label',t('lw.security')+' '+visit.heat+'/3'); heat.dataset.heat = visit.heat;
            find('dares').replaceChildren(...visit.dares.map(d => { const el = element('li',d.have >= d.need ? 'is-done' : '',d.label ?? t('lw.dare.'+d.id)); if (d.need > 1) el.append(element('b','',' '+d.have+'/'+d.need)); return el; }));
            find('favours').textContent = favours.join('  ·  ');
        },
        /** The cat's stack against the Don's, pulling on one rope. */
        duel(match = null) {
            const el = find('duel'); el.hidden = !match;
            if (!match) return;
            const [mine,his] = el.querySelectorAll('b'), all = match.mine+match.his;
            mine.textContent = t('lw.you')+'  ◉ '+money(match.mine); his.textContent = '◉ '+money(match.his)+'  '+t('lw.rat.don');
            el.querySelector('u').style.width = (all ? match.mine/all*100 : 50)+'%'; el.dataset.phase = match.phase;
        },
        /** A small label that stays over something on the table. */
        tag(key, text = '', where = null, tone = '') {
            let tag = labels.get(key);
            if (!text) { tag?.el.remove(); labels.delete(key); return; }
            if (!tag) { tag = {el:element('span','lw-tag')}; tags.append(tag.el); labels.set(key,tag); }
            tag.el.textContent = text; tag.el.className = 'lw-tag '+tone; tag.where = where;
        },
        untag() { for (const tag of labels.values()) tag.el.remove(); labels.clear(); },
        reset() { api.untag(); api.duel(); bubbles.clear(); api.line(); api.prompt(''); toast.classList.remove('is-on'); if (dialog.open) dialog.close(); seated = false; back = null; },
        frame(dt, camera, spot) {
            if (toastLeft > 0 && (toastLeft -= dt) <= 0) toast.classList.remove('is-on');
            bubbles.update(dt,camera);
            for (const {el,where} of labels.values()) {
                where(spot).project(camera);
                point.x = (spot.x*.5+.5)*innerWidth; point.y = (.5-spot.y*.5)*innerHeight;
                el.style.transform = `translate(${point.x}px,${point.y}px) translate(-50%,-50%)`;
            }
        },
        update(pad, dt) {
            if (!pad?.connected) return;
            const step = horizontal(pad.menuX,dt) || vertical(pad.menuY,dt);
            if (step) move(step);
            if (pad.just.b) back?.();
            else if (pad.just.a || pad.just.start) document.activeElement?.click();
        }
    };
    return api;
}
