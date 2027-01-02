import '../styles/story.css';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {t} from '../i18n/index.js';

const el = (parent,tag,cls = '',text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent?.append(e); return e; };
export const still = id => '/story/'+id+'.webp';
/** The picture of a film. Without one there is a paw. */
function photo(parent,id,lazy) { const box = el(parent,'span','story-photo'),img = el(box,'img'); img.alt = ''; if (lazy) img.loading = 'lazy'; img.onerror = () => { img.remove(); box.classList.add('is-bare'); }; img.src = still(id); return box; }

/** The programme of the cinema, and the page between two films. `done` is called whenever the book closes. */
export function storyBook(done) {
    const panel = el(document.body,'dialog','heist-panel story-panel'),vertical = createHoldRepeat(),horizontal = createHoldRepeat(); let leave = () => {};
    panel.oncancel = e => { e.preventDefault(); leave(); };
    panel.onkeydown = e => {
        if (e.key.startsWith('Arrow')) { const all = [...panel.querySelectorAll('button:not(:disabled)')],i = all.indexOf(document.activeElement); if (i >= 0) { e.preventDefault(); const next = all[(i+(['ArrowUp','ArrowLeft'].includes(e.key) ? -1 : 1)+all.length)%all.length]; next.focus(); next.scrollIntoView({block:'nearest'}); } } e.stopPropagation();
    };
    const shut = then => { panel.close(); done(); then?.(); };
    function open(focus) { if (!panel.open) panel.showModal(); focus.focus({preventScroll:true}); }
    return {
        get open() { return panel.open; },
        /** Everything there is. `answer` gets the id of a film, or null. */
        list(chapters,mark,answer) {
            panel.replaceChildren(); panel.className = 'heist-panel story-panel'; leave = () => shut(() => answer(null)); const board = el(panel,'div','wood-board heist-card story-board'),reels = chapters.flatMap(c => c.reels); panel.setAttribute('aria-labelledby','story-title');
            el(board,'p','wood-kicker',t('story.kicker')); el(board,'h1','',t('story.cinema')).id = 'story-title'; el(board,'p','',t('story.intro'));
            const row = el(board,'div','story-start'),button = (words,cls,id) => { const b = el(row,'button',cls,words); b.type = 'button'; b.onclick = () => shut(() => answer(id)); return b; }; const go = mark && mark !== reels[0].id ? button(t('story.resume',{name:t('story.'+mark)}),'is-go',mark) : null,first = button(t('story.start'),go ? 'is-plain' : 'is-go',reels[0].id); button(t('story.leave'),'is-quit',null);
            const shelf = el(board,'div','story-shelf'); let n = 0;
            for (const c of chapters) { el(shelf,'h2','',t('story.ch.'+c.id)); const grid = el(shelf,'div','story-grid'); for (const r of c.reels) { const b = el(grid,'button','story-tile'+(r.id === mark ? ' is-here' : '')); b.type = 'button'; photo(b,r.id,true); el(b,'b','',++n+'  '+t('story.'+r.id)); b.onclick = () => shut(() => answer(r.id)); } }
            open(go ?? first); panel.scrollTop = shelf.scrollTop = 0;
        },
        /** What happened before the next film. `answer` gets 'play', 'next' or 'back'. Without a film it is the last page. */
        page({id,chapter,n,of,last = false},answer) {
            panel.replaceChildren(); panel.className = 'heist-panel story-panel is-page'; leave = () => shut(() => answer('back')); const page = el(panel,'article','story-page'); panel.setAttribute('aria-labelledby','story-title');
            photo(page,last ? 'credits' : id); const words = el(page,'div','story-words'); el(words,'small','',last ? t('story.cinema') : t('story.ch.'+chapter)); el(words,'h1','',t(last ? 'story.end' : 'story.'+id)).id = 'story-title'; for (const s of t(last ? 'story.end.text' : 'story.'+id+'.text').split('|')) el(words,'p','',s.trim());
            const row = el(words,'div','story-turn'),button = (words_,cls,pick) => { const b = el(row,'button',cls,words_); b.type = 'button'; b.onclick = () => shut(() => answer(pick)); return b; };
            const go = last ? button(t('story.again'),'is-plain','again') : button(t('story.play'),'is-go','play'); if (!last && n < of) button(t('story.next'),'is-plain','next'); button(t(last ? 'story.yard' : 'story.back'),last ? 'is-go' : 'is-quit','back'); if (!last) el(words,'em','',n+' / '+of); open(last ? row.lastChild : go);
        },
        update(pad,dt) { if (!pad?.connected || !panel.open) return; if (pad.just.b) leave(); else { navigateDialog(panel,pad,dt,vertical,horizontal); if (pad.menuX || pad.menuY) document.activeElement?.scrollIntoView?.({block:'nearest'}); } }
    };
}
