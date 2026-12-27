import '../styles/wardrobe.css';
import {t} from '../i18n/index.js';
import {createHoldRepeat} from '../core/gamepad.js';
import {CAT_MODELS} from '../game/player.js';
import {COSTUME_FILMS} from '../game/wardrobeFilms.js';
import {HATS,coatLockedCopy,equippedHatId,isCoatUnlocked,isHatUnlocked} from '../game/wardrobe.js';

/** The two racks. `none` is the bare head, which anyone can wear. */
const RACKS = {
    coat:{ids:CAT_MODELS.map(cat => cat.id),label:'menu.coat',open:isCoatUnlocked,how:coatLockedCopy},
    hat:{ids:['none',...HATS.map(hat => hat.id)],label:'menu.hats',open:id => id === 'none' || isHatUnlocked(id),how:id => t('hat.'+id+'.how')}
};
const LOCK = '<svg class="costume-lock" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.4A3.6 3.6 0 0 0 4.4 5v2.1H3.3A1.3 1.3 0 0 0 2 8.4v5.3A1.3 1.3 0 0 0 3.3 15h9.4a1.3 1.3 0 0 0 1.3-1.3V8.4a1.3 1.3 0 0 0-1.3-1.3h-1.1V5A3.6 3.6 0 0 0 8 1.4zm0 1.5A2.1 2.1 0 0 1 10.1 5v2.1H5.9V5A2.1 2.1 0 0 1 8 2.9z"/></svg>';
const TICK = '<svg class="costume-tick" viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" d="M3 8.6 6.6 12 13 4.6"/></svg>';

const paint = film => `--top:${film.colors[0]};--bottom:${film.colors[1]};--ink:${film.colors[2]}`;
const picture = id => `/wardrobe/${id === 'none' ? 'original' : id}.webp`;
const card = (kind,id) => {
    const film = COSTUME_FILMS[id];
    return `<button type="button" class="costume" data-${kind}="${id}" aria-pressed="false" style="${paint(film)}">
        <span class="costume-art" aria-hidden="true"><img src="${picture(id)}" alt="" loading="lazy" draggable="false"><b>${film.title}</b>${LOCK}${TICK}</span>
        <span class="costume-name"></span></button>`;
};

/** The wardrobe: every costume is a film poster, and the strip below says which film and how to earn it. */
export const wardrobeHtml = () => `
    <div class="wood-board wardrobe" role="dialog" aria-modal="true" aria-labelledby="board-customize-title">
        <button type="button" class="wood-close" data-close data-i18n-aria="menu.close" aria-label="Close">×</button>
        <h2 id="board-customize-title" data-i18n="casa.trunk">Costumes</h2>
        <div class="wardrobe-tabs" role="tablist" data-i18n-aria="menu.customize">
            ${Object.entries(RACKS).map(([kind,{label}]) => `<button type="button" class="wardrobe-tab" role="tab" id="wardrobe-tab-${kind}" aria-controls="wardrobe-rack-${kind}" data-rack="${kind}"><span data-i18n="${label}"></span><small></small></button>`).join('')}
        </div>
        ${Object.entries(RACKS).map(([kind,{ids}]) => `<div class="wardrobe-rack" role="tabpanel" id="wardrobe-rack-${kind}" aria-labelledby="wardrobe-tab-${kind}">${ids.map(id => card(kind,id)).join('')}</div>`).join('')}
        <div class="wardrobe-credit" aria-live="polite">
            <p class="wardrobe-film"><strong></strong><span></span></p>
            <p class="wardrobe-line"></p>
            <p class="wardrobe-state"></p>
        </div>
    </div>`;

/** `wear(kind,id)` puts a costume on. */
export function bindWardrobe(root,{player,wear}) {
    const board = root.querySelector('.wardrobe'), tabs = [...board.querySelectorAll('.wardrobe-tab')], racks = [...board.querySelectorAll('.wardrobe-rack')];
    const cards = [...board.querySelectorAll('.costume')], credit = board.querySelector('.wardrobe-credit'), repeatX = createHoldRepeat(), repeatY = createHoldRepeat();
    const kindOf = el => el.dataset.coat ? 'coat' : 'hat', idOf = el => el.dataset.coat ?? el.dataset.hat;
    const worn = kind => kind === 'coat' ? player.catModelId : equippedHatId() ?? 'none';
    let rack = 'coat', shown = null, busy = false;

    function describe(el) {
        shown = el;
        const kind = kindOf(el), id = idOf(el), film = COSTUME_FILMS[id], open = RACKS[kind].open(id), on = open && worn(kind) === id;
        credit.style.cssText = paint(film);
        credit.querySelector('strong').textContent = film.title;
        credit.querySelector('.wardrobe-film span').textContent = id==='alchemist' ? t('evo.mythic') : film.year;
        credit.querySelector('.wardrobe-line').textContent = t('film.'+id);
        const state = credit.querySelector('.wardrobe-state');
        state.className = 'wardrobe-state'+(on ? ' is-on' : open ? '' : ' is-locked');
        state.textContent = on ? t('wardrobe.wearing') : open ? t('wardrobe.wear') : RACKS[kind].how(id);
        for (const o of cards) o.classList.toggle('is-shown',o === el);
    }
    const wornCard = () => cards.find(el => kindOf(el) === rack && idOf(el) === worn(rack)) ?? cards.find(el => kindOf(el) === rack);
    function show(kind) {
        rack = kind;
        for (const tab of tabs) { const on = tab.dataset.rack === kind; tab.classList.toggle('is-active',on); tab.setAttribute('aria-selected',String(on)); tab.tabIndex = on ? 0 : -1; }
        for (const el of racks) el.hidden = el.id !== 'wardrobe-rack-'+kind;
        describe(wornCard());
    }
    function refresh() {
        for (const el of cards) {
            const kind = kindOf(el), id = idOf(el), open = RACKS[kind].open(id), name = t(kind+'.'+id);
            el.classList.toggle('is-locked',!open);
            el.setAttribute('aria-pressed',String(open && worn(kind) === id));
            el.querySelector('.costume-name').textContent = name;
            el.setAttribute('aria-label',`${name}. ${COSTUME_FILMS[id].title}. ${open ? '' : t('wardrobe.locked')+'. '+RACKS[kind].how(id)}`.trim());
        }
        for (const tab of tabs) {
            const {ids,open,label} = RACKS[tab.dataset.rack], real = ids.filter(id => id !== 'none'), n = real.filter(open).length;
            tab.querySelector('small').textContent = n+'/'+real.length;
            tab.setAttribute('aria-label',t(label)+'. '+t('wardrobe.collected',{n,all:real.length}));
        }
        describe(shown && kindOf(shown) === rack ? shown : wornCard());
    }
    /** Move through the posters. False when there is nothing further that way. */
    function move(x,y) {
        const list = cards.filter(el => kindOf(el) === rack), at = list.indexOf(document.activeElement);
        if (at < 0) return false;
        const columns = Math.max(1,list.filter(el => el.offsetTop === list[0].offsetTop).length), row = Math.floor(at/columns);
        let next = at+x;
        if (y) { next = at+y*columns; if (y > 0 && next >= list.length && row < Math.floor((list.length-1)/columns)) next = list.length-1; }
        if (y < 0 && next < 0) tabs.find(tab => tab.dataset.rack === rack).focus();
        else if (list[next]) { list[next].focus({preventScroll:true}); list[next].scrollIntoView({block:'nearest'}); }
        return true;
    }
    function enter() { const el = wornCard(); el.focus({preventScroll:true}); el.scrollIntoView({block:'center'}); }

    for (const tab of tabs) tab.addEventListener('click',() => show(tab.dataset.rack));
    for (const el of cards) {
        for (const type of ['focus','pointerenter']) el.addEventListener(type,() => describe(el));
        el.addEventListener('click',() => {
            describe(el);
            const kind = kindOf(el), id = idOf(el);
            if (busy) return;
            if (!RACKS[kind].open(id)) { el.classList.remove('is-refused'); void el.offsetWidth; el.classList.add('is-refused'); return; }
            if (worn(kind) !== id) void wear(kind,id);
        });
    }
    for (const el of racks) el.addEventListener('pointerleave',() => { const {activeElement} = document; describe(cards.includes(activeElement) && kindOf(activeElement) === rack ? activeElement : wornCard()); });
    board.addEventListener('keydown',event => {
        const [x,y] = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key] ?? [0,0];
        if (!x && !y) return;
        const onTab = tabs.includes(document.activeElement);
        if (onTab && x) { const tab = tabs.find(o => o !== document.activeElement); tab.click(); tab.focus(); } else if (onTab && y > 0) enter(); else if (!move(x,y)) return;
        event.preventDefault();
    });
    show('coat');
    return {
        refresh,
        /** Opened: start at the coat the cat is wearing. */
        open() { show('coat'); refresh(); enter(); },
        set busy(on) { busy = on; board.classList.toggle('is-busy',on); },
        /** Mark what was unlocked since the last visit. */
        news(pending) {
            for (const el of cards) el.classList.toggle('has-new',pending.has(kindOf(el)+':'+idOf(el)));
            for (const tab of tabs) tab.classList.toggle('has-new',cards.some(el => kindOf(el) === tab.dataset.rack && el.classList.contains('has-new')));
        },
        /** Controller. False leaves the frame to the usual dialog controls. */
        pad(pad,delta) {
            const active = document.activeElement;
            if (tabs.includes(active) && pad.menuY > 0 && repeatY(pad.menuY,delta)) { enter(); return true; }
            if (!cards.includes(active) || pad.just.a || pad.just.lb || pad.just.rb || Math.abs(pad.lookY) > .15) return false;
            const x = repeatX(pad.menuX,delta), y = repeatY(pad.menuY,delta);
            if (x || y) move(y ? 0 : x,y);
            return true;
        }
    };
}
