import {line} from './defenseHud.js';
import {ARROWS,EACH,LOCKS} from './releaseRules.js';

const GLASS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="cage" d="M6 2h12v3H6zM6 19h12v3H6zM7 6h2v12H7zM15 6h2v12h-2z"/><circle cx="12" cy="12" r="3.400"/></svg>',TURN = {up:0,right:90,down:180,left:270};
/** The clock of the Archive, twelve cages that open three at a time, and the row of arrows. `press` gets what a finger taps. */
export function releaseBoard(press) {
    const root = document.createElement('div'); root.className = 'code-hud'; root.hidden = true; root.innerHTML = '<div class="code-edge"></div><div class="code-top"><strong class="code-clock" role="timer"></strong><div class="code-cages"></div></div><p class="code-call" role="status"></p><div class="code-job"><b></b><div class="code-keys"></div></div><div class="code-pad"></div>'; document.body.append(root);
    const q = s => root.querySelector(s),clock = q('.code-clock'),cages = q('.code-cages'),words = q('.code-job b'),row = q('.code-keys'),call = q('.code-call'),pad = q('.code-pad'),job = q('.code-job'); let left = 0,shown = null,tick = 0,asked = null;
    const set = (o,s) => { if (o.textContent !== s) o.textContent = s; },again = (o,c) => { o.classList.remove(c); void o.offsetWidth; o.classList.add(c); };
    cages.innerHTML = LOCKS.map(() => '<span>'+('<i>'+GLASS+'</i>').repeat(EACH)+'</span>').join(''); const cells = [...cages.querySelectorAll('i')];
    for (const way of ARROWS) { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'is-'+way; b.setAttribute('aria-label',way); b.style.setProperty('--way',TURN[way]+'deg'); b.onpointerdown = e => { e.preventDefault(); press(way); }; pad.append(b); }
    const shout = (text,tone,seconds = 1) => { set(call,text); call.className = 'code-call '+tone; again(call,'is-live'); left = seconds; };
    return {
        show() { root.hidden = false; shown = asked = null; left = 0; call.classList.remove('is-live'); },hide() { root.hidden = true; },
        ready(lies) { shout(line(lies ? 'code.lies' : 'code.go'),lies ? 'is-bad' : 'is-go',lies ? 1.6 : .8); },free(n,all) { shout(line(all ? 'code.all' : 'code.open',{n}),'is-good',1.5); },
        wrong(lie) { shout(line(lie ? 'code.lie' : 'code.wrong'),'is-bad',1); again(root,'is-hit'); },hit(n) { const o = row.children[n-1]; if (o) again(o,'is-new'); },
        /** Answers true on every one of the last seconds, for whoever makes the clock tick. */
        update(b,dt,touch) {
            root.hidden = false; set(clock,Math.max(0,b.clock).toFixed(1)); root.classList.toggle('is-late',b.clock < 10 && b.state !== 'won'); root.classList.toggle('is-still',b.state !== 'play'); root.classList.toggle('has-pad',touch); if (left > 0 && (left -= dt) <= 0) call.classList.remove('is-live');
            cells.forEach((o,i) => { o.classList.toggle('is-open',i < b.free); o.classList.toggle('is-next',!['open','won'].includes(b.state) && Math.floor(i/EACH) === b.n); });
            job.hidden = b.state === 'open' || b.state === 'won'; if (shown !== b.row || asked !== touch) { shown = b.row; asked = touch; row.innerHTML = b.row.map(a => `<i class="${a.lie ? 'is-lie' : ''}" style="--way:${TURN[a.way]}deg"></i>`).join(''); set(words,line(b.lock.lies ? 'now.lies' : touch ? 'now.tap' : 'now.code')); }
            [...row.children].forEach((o,i) => { o.classList.toggle('is-on',i < b.done); o.classList.toggle('is-next',i === b.done && b.state !== 'open'); });
            const s = Math.ceil(b.clock),beat = b.state === 'play' && s !== tick && s <= 10; tick = s; return beat;
        }
    };
}
