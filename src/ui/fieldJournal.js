import {t,onLanguageChange} from '../i18n/index.js';
import {bestiary,CHAPTERS,pagesOf} from '../game/bestiary.js';
import {createHoldRepeat} from '../core/gamepad.js';
import {gameSfx} from '../systems/gameSfx.js';
import '../styles/fieldJournal.css';

const note = (id,vars) => t('notes.'+id,vars);
/** A chapter may have its own words for things, such as “found” instead of “met”. */
const own = (chapter,id,vars) => { const key = 'notes.'+chapter.id+'.'+id, text = t(key,vars); return text === key ? note(id,vars) : text; };
const portrait = id => '/journal/'+id+'.webp';
const TOAST = 3.2;

function el(parent,tag,cls = '',text = '') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
}
function picture(parent,id) {
    const img = el(parent,'img');
    img.src = portrait(id); img.alt = ''; img.draggable = false; img.loading = 'lazy';
    return img;
}

/** The cat's notes about everybody it has met: chapters along the top, faces on the left, one page on the right. */
export function createFieldJournal() {
    const book = el(document.body,'dialog','fj-book');
    const cover = el(book,'section','fj-cover');
    const tabs = el(cover,'nav','fj-tabs'); tabs.setAttribute('role','tablist');
    const spread = el(cover,'div','fj-spread');
    const left = el(spread,'section','fj-left'), right = el(spread,'article','fj-right');
    const shut = el(cover,'button','wood-close','×'); shut.type = 'button';
    const toast = el(document.body,'aside','fj-toast'); toast.setAttribute('role','status'); toast.hidden = true;
    const horizontal = createHoldRepeat(), vertical = createHoldRepeat();
    let chapter = CHAPTERS[0], page = '', back = null, waiting = [], shown = 0;

    function paintTabs() {
        tabs.replaceChildren(...CHAPTERS.map(c => {
            const b = document.createElement('button'), {n,all} = bestiary.tally(c);
            b.type = 'button'; b.setAttribute('role','tab'); b.setAttribute('aria-selected',String(c === chapter));
            b.tabIndex = c === chapter ? 0 : -1;
            b.classList.toggle('has-new',pagesOf(c).some(bestiary.fresh));
            el(b,'span','',note(c.id)); el(b,'small','',n+'/'+all);
            b.onclick = () => turnTo(c);
            return b;
        }));
    }
    function paintLeft() {
        const {n,all} = bestiary.tally(chapter);
        left.replaceChildren();
        const head = el(left,'header');
        el(head,'small','',note('title'));
        el(head,'h2','',note(chapter.id));
        el(head,'q','',note(chapter.id+'.note'));
        for (const part of chapter.parts) {
            if (part.id) el(left,'h3','',note(part.id));
            const grid = el(left,'div','fj-faces'+(chapter.parts.length > 1 ? ' is-many' : ''));
            for (const id of part.pages) {
                const b = el(grid,'button','fj-face'), met = bestiary.met(id);
                b.type = 'button'; b.dataset.page = id;
                b.classList.toggle('is-unknown',!met); b.classList.toggle('has-new',bestiary.fresh(id));
                b.setAttribute('aria-label',met ? note(id+'.name')+'. '+note(id+'.real') : note('unknown'));
                picture(b,id);
                b.onclick = () => pick(id);
            }
        }
        const foot = el(left,'footer');
        if (n === all) el(foot,'b','fj-stamp',own(chapter,'done'));
        else el(foot,'span','',own(chapter,'met',{n,all}));
        el(foot,'small','',note('owner'));
    }
    function paintRight() {
        const met = bestiary.met(page);
        right.replaceChildren(); right.scrollTop = 0;
        right.classList.toggle('is-unknown',!met);
        const photo = el(right,'figure','fj-photo');
        picture(photo,page);
        const title = el(right,'header');
        el(title,'h2','',met ? note(page+'.name') : '? ? ?');
        el(title,'small','',met ? note(page+'.real') : own(chapter,'unknown'));
        if (!met) { const how = t('notes.'+page+'.how'); el(right,'p','fj-hint',how === 'notes.'+page+'.how' ? note('unknownHint') : how); return; }
        const facts = el(right,'div','fj-facts');
        el(facts,'h3','',own(chapter,'habits'));
        const list = el(facts,'dl');
        for (let i=0;i<2;i++) {
            const key = page+'.habit'+i, text = note(key);
            // Elites only have the one trick.
            if (text === 'notes.'+key) break;
            const [,name,how] = text.match(/^(.*?)[:：]\s*(.*)$/) ?? [text,'',text];
            el(list,'dt','',name); el(list,'dd','',how[0].toUpperCase()+how.slice(1));
        }
        el(facts,'h3','',own(chapter,'why'));
        el(facts,'p','',note(page+'.why'));
        el(right,'q','fj-quote',note(page+'.quote'));
    }
    function pick(id,quiet = false) {
        if (page !== id && !quiet) gameSfx.paper();
        page = id;
        for (const b of left.querySelectorAll('.fj-face')) b.toggleAttribute('aria-current',b.dataset.page === id);
        paintRight();
        right.classList.remove('is-turning'); void right.offsetWidth; right.classList.add('is-turning');
        bestiary.read(id);
        left.querySelector(`[data-page="${id}"]`)?.classList.remove('has-new');
        tabs.children[CHAPTERS.indexOf(chapter)]?.classList.toggle('has-new',pagesOf(chapter).some(bestiary.fresh));
    }
    /** Opens a chapter at its first unread page, or at somebody the cat knows. */
    function turnTo(next,quiet = false) {
        const pages = pagesOf(next);
        chapter = next; page = '';
        paintTabs(); paintLeft();
        if (!quiet) gameSfx.paper();
        pick(pages.find(bestiary.fresh) ?? pages.find(bestiary.met) ?? pages[0],true);
        const tab = tabs.children[CHAPTERS.indexOf(next)];
        tab.focus({preventScroll:true}); tab.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    const leaf = by => turnTo(CHAPTERS[(CHAPTERS.indexOf(chapter)+by+CHAPTERS.length)%CHAPTERS.length]);

    /** Arrow keys and the stick: across the tabs, down into the faces, and back up. */
    function move(x,y) {
        const faces = [...left.querySelectorAll('.fj-face')], at = faces.indexOf(document.activeElement);
        const go = b => { b.focus({preventScroll:true}); b.scrollIntoView({block:'nearest'}); pick(b.dataset.page); };
        if (at < 0) {
            if (x) leaf(x);
            else if (y > 0) go(faces.find(b => b.dataset.page === page) ?? faces[0]);
            return;
        }
        if (x) { const next = faces[at+x]; if (next) go(next); return; }
        const here = faces[at].getBoundingClientRect();
        const rows = faces.map(b => ({b,r:b.getBoundingClientRect()})).filter(({r}) => y > 0 ? r.top > here.top+4 : r.top < here.top-4);
        if (!rows.length) { if (y < 0) tabs.children[CHAPTERS.indexOf(chapter)].focus(); return; }
        const far = ({r}) => Math.abs(r.top-here.top)*10+Math.abs(r.left-here.left);
        go(rows.reduce((a,b) => far(b) < far(a) ? b : a).b);
    }
    function close() {
        if (!book.open) return;
        book.close();
        const then = back; back = null;
        then?.();
    }
    shut.onclick = close;
    book.oncancel = e => { e.preventDefault(); close(); };
    book.onclick = e => { if (e.target === book) close(); };
    book.onkeydown = e => {
        // The menu or the paused game behind the book must not hear any of this.
        e.stopPropagation();
        const step = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if (step) { e.preventDefault(); move(...step); }
        else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); leaf(e.key === 'PageDown' ? 1 : -1); }
    };
    onLanguageChange(() => { if (book.open) { paintTabs(); paintLeft(); pick(page,true); } });
    bestiary.onChange(id => { if (id) waiting.push(id); });

    return {
        get isOpen() { return book.open; },
        /** `done` runs when the book closes. */
        open(done = null) {
            if (book.open) return;
            back = done; waiting = []; shown = 0; toast.hidden = true;
            book.setAttribute('aria-label',note('menu')); shut.setAttribute('aria-label',t('menu.close'));
            book.showModal();
            gameSfx.paper();
            turnTo(CHAPTERS.find(c => pagesOf(c).some(bestiary.fresh)) ?? chapter,true);
        },
        frame(pad,dt) {
            if (!book.open || !pad?.connected) return;
            if (pad.just.b || pad.just.start || pad.just.back) return close();
            const turn = Number(pad.just.rb)-Number(pad.just.lb);
            if (turn) return leaf(turn);
            if (Math.abs(pad.lookY) > .15) right.scrollTop += pad.lookY*540*dt;
            const x = horizontal(pad.menuX,dt), y = vertical(pad.menuY,dt);
            if (x || y) move(x,x ? 0 : y);
            else if (pad.just.a) document.activeElement?.click();
        },
        /** A small slip for new pages. Several at once share one slip. */
        tick(dt,quiet) {
            if (quiet || book.open) { toast.hidden = true; return; }
            if (shown > 0) { shown -= dt; toast.hidden = shown <= 0; return; }
            if (!waiting.length) return;
            const [first,...rest] = waiting; waiting = [];
            toast.replaceChildren();
            picture(toast,first).loading = 'eager';
            const words = el(toast,'div');
            el(words,'small','',note('new'));
            el(words,'strong','',note(first+'.name'));
            if (rest.length) el(words,'span','',note('more',{n:rest.length}));
            toast.hidden = false; shown = TOAST;
        }
    };
}
