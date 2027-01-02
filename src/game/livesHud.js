import {line} from './defenseHud.js';

const HEAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3l5 4h6l5-4 1 11c0 5-4 8-9 8s-9-3-9-8z"/></svg>',TURN = {up:0,right:90,down:180,left:270};
/** The clock of the Archive, nine cats that go out one by one, and one sentence that says what to do now. */
export function livesBoard() {
    const root = document.createElement('div'); root.className = 'nine-hud'; root.hidden = true; root.innerHTML = '<div class="nine-edge"></div><div class="nine-top"><strong class="nine-clock" role="timer"></strong><div class="nine-row"></div></div><p class="nine-call" role="status"></p><div class="nine-job"><kbd></kbd><b></b><div class="nine-keys"></div><div class="nine-bar"><i></i></div></div>'; document.body.append(root);
    const q = s => root.querySelector(s),clock = q('.nine-clock'),row = q('.nine-row'),job = q('.nine-job'),cap = q('kbd'),words = q('.nine-job b'),keysRow = q('.nine-keys'),bar = q('.nine-bar'),call = q('.nine-call'); let left = 0,asked = '',lit = -1; const set = (o,s) => { if (o.textContent !== s) o.textContent = s; };
    const shout = (text,tone,seconds = 1) => { set(call,text); call.className = 'nine-call '+tone; void call.offsetWidth; call.classList.add('is-live'); left = seconds; };
    return {
        show(n) { root.hidden = false; lit = -1; asked = ''; left = 0; call.classList.remove('is-live'); row.innerHTML = Array.from({length:n},() => '<i>'+HEAD+'</i>').join(''); },hide() { root.hidden = true; },
        go(id) { shout(line('life.'+id),'is-go',1); },life(n) { [...row.children].forEach((o,i) => o.classList.toggle('is-used',i < n)); shout(line('life.done',{n}),'is-good',.9); },oops(why) { shout(line('oops.'+why),'is-bad',.9); root.classList.remove('is-hit'); void root.offsetWidth; root.classList.add('is-hit'); },flawless() { shout(line('ninth'),'is-good',2); },
        /** `key` is the name of the button that counts now. Walking keys have none: the sentence is enough. */
        update(b,dt,{key = '',touch = false}) {
            root.hidden = false; const s = Math.max(0,b.clock); set(clock,s.toFixed(1)); root.classList.toggle('is-late',s < 10); root.classList.toggle('is-still',b.state !== 'play'); if (left > 0 && (left -= dt) <= 0) call.classList.remove('is-live');
            if (lit !== b.n) { lit = b.n; [...row.children].forEach((o,i) => { o.classList.toggle('is-next',i === b.n); }); }
            const {id} = b.life,play = b.state === 'play' || b.state === 'cut',button = b.verb === 'move' ? '' : key,next = id+button+touch; job.hidden = !play || id === 'pounce'; if (asked !== next) { asked = next; cap.hidden = !button; set(cap,button); set(words,line('now.'+id)); keysRow.hidden = id !== 'hack'; if (id === 'hack') keysRow.innerHTML = b.act.list.map(a => `<i style="--way:${TURN[a]}deg"></i>`).join(''); }
            if (id === 'hack') [...keysRow.children].forEach((o,i) => { o.className = i < b.done ? 'is-on' : i === b.done ? 'is-next' : ''; });
            const red = id === 'sneak' && b.act?.phase !== 'off'; job.classList.toggle('is-stop',red); if (id === 'sneak') set(words,line(red ? 'now.freeze' : 'now.sneak')); bar.style.setProperty('--done',b.done/b.life.need);
        }
    };
}
