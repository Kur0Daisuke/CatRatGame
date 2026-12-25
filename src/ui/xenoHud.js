import {t} from '../i18n/index.js';
import {bindLabel,getBind} from '../core/keybinds.js';
import {PAD_BINDS,usingGamepad} from '../core/gamepad.js';
import {MAX_CANS} from '../game/xenoRules.js';
import {traceJaggedBubble} from './jaggedSpeech.js';
import {FACES} from './pawlPortrait.js';
import {applySkillQteVisuals} from '../systems/skillQteRound.js';
import '../styles/xeno.css';

const FACE = 160;
const CAN = '<svg viewBox="0 0 14 18" aria-hidden="true"><path d="M2 3v12c0 3 10 3 10 0V3"/><ellipse cx="7" cy="3" rx="5" ry="2"/></svg>';

/** Everything on screen during the hunt. It borrows the yard's own signs, meters and key hints, so every mode looks the same. */
export function createXenoHud() {
    const root = document.createElement('div');
    root.className = 'xeno-hud';
    root.hidden = true;
    root.innerHTML = `
        <div class="xeno-peek" hidden></div><div class="xeno-dread"></div>
        <div class="yard-event xeno-top"></div>
        <aside class="xeno-pawl"><canvas class="xeno-face" width="${FACE}" height="${FACE}" aria-hidden="true"></canvas><div class="xeno-say" role="status"><canvas aria-hidden="true"></canvas><p></p></div></aside>
        <div class="play-status"><section class="game-hud"><div class="hud-bars">
            <div class="hud-stat--lives xeno-lives"></div>
            <div class="stamina-meter"><div class="stamina-meter-label"></div><div class="stamina-meter-track"><div class="stamina-meter-fill"></div></div><span class="stamina-value"></span></div>
            <div class="noise-meter"><div class="noise-meter-label"></div><div class="noise-meter-track"><div class="noise-meter-fill"></div></div><span class="noise-meter-value"></span></div>
        </div></section><div class="hunt-inputs xeno-keys"></div></div>
        <p class="yard-marker xeno-prompt"></p>
        <div class="xeno-heart" role="img"><i></i><svg viewBox="0 0 64 64" aria-hidden="true"><path class="vein" d="M27 17c-1-7 1-11 5-13M34 16c1-6 5-9 10-9M41 20c5-4 9-4 13-2"/><path d="M30 17c-9-5-20 0-21 12-1 13 13 21 24 31 8-7 21-16 22-31 1-11-9-17-17-13-3 1-5 1-8 1z"/><path class="shine" d="M17 24c2-4 6-5 9-4"/></svg></div>
        <div class="xeno-alert" role="alert" hidden><b></b><i></i></div>
        <div class="pounce-qte-overlay xeno-check" hidden><div class="pounce-qte"><div class="pounce-qte-label"></div><div class="pounce-qte-track"><div class="pounce-qte-zone"></div><div class="pounce-qte-marker"></div></div><div class="pounce-qte-timer"><div class="pounce-qte-timer-fill"></div></div></div></div>
        <div class="xeno-black"></div>`;
    document.body.append(root);
    const find = name => root.querySelector('.xeno-'+name), all = name => root.querySelector('.'+name);
    const alert = find('alert'), alertText = alert.querySelector('b'), say = find('say'), line = say.querySelector('p'), balloon = say.querySelector('canvas');
    const title = find('top'), lives = find('lives'), prompt = find('prompt'), keys = find('keys'), face = find('face'), pawl = find('pawl');
    const legs = all('stamina-meter'), breath = all('noise-meter'), dread = find('dread'), black = find('black'), peek = find('peek');
    const heart = find('heart'), check = find('check'), bar = {overlay:check,zoneEl:check.querySelector('.pounce-qte-zone'),markerEl:check.querySelector('.pounce-qte-marker'),timerFillEl:check.querySelector('.pounce-qte-timer-fill')};
    const label = check.querySelector('.pounce-qte-label');
    let shown = null, grade = 0, gradeGood = false, fear = 0, demoFear = 0, strip = null, mood = '', frame = -1, clock = 0;
    /** Cream paper with a torn edge and a tail toward Pawl, like the cat's own speech bubble. */
    function paintBalloon() {
        const w = say.offsetWidth, h = say.offsetHeight, k = Math.min(2,devicePixelRatio || 1), ctx = balloon.getContext('2d');
        if (!w) return;
        balloon.width = w*k; balloon.height = h*k; ctx.scale(k,k);
        traceJaggedBubble(ctx,{x:21,y:6,w:w-28,h:h-12,tail:'left',seed:line.textContent.length*131,amp:3});
        ctx.lineJoin = 'round'; ctx.fillStyle = '#f7f1e4'; ctx.fill();
        ctx.strokeStyle = '#24180f'; ctx.lineWidth = 5; ctx.stroke();
        ctx.strokeStyle = '#fffaf3'; ctx.lineWidth = 1.8; ctx.stroke();
    }
    function drawFace(dt) {
        if (!strip) return;
        clock += dt;
        const talking = sayLeft > .6, list = FACES[mood && !(mood === 'scared' && talking) ? mood : talking ? 'talk' : ''];
        const next = list[Math.floor(clock*(talking ? 9 : .45))%list.length];
        if (next === frame) return;
        frame = next;
        const ctx = face.getContext('2d');
        ctx.clearRect(0,0,FACE,FACE); ctx.drawImage(strip,next*FACE,0,FACE,FACE,0,0,FACE,FACE);
    }
    function drawCheck(dt) {
        grade = Math.max(0,grade-dt);
        check.hidden = !shown && !grade;
        if (check.hidden) return;
        check.classList.toggle('is-good',grade > 0 && gradeGood); check.classList.toggle('is-bad',grade > 0 && !gradeGood);
        check.classList.toggle('is-warn',!!shown && shown.warn > 0);
        const html = grade > 0 ? t(gradeGood ? 'xeno.check.good' : 'xeno.check.bad') : t('qte.press',{key:key('skill')});
        if (check.dataset.text !== html) { check.dataset.text = html; label.innerHTML = html; }
        if (shown) applySkillQteVisuals(shown,bar);
    }
    let painted = '', sayLeft = 0;

    const touch = () => document.body.classList.contains('touch-ui') && !usingGamepad();
    const key = action => usingGamepad() ? PAD_BINDS[action] : touch() ? {climb:t('touch.use'),skill:t(shown ? 'xeno.touch.hit' : 'xeno.touch.breath'),pounce:t('xeno.touch.throw')}[action] : bindLabel(getBind(action));
    const text = (el,value) => { if (el.textContent !== value) el.textContent = value; };

    return {
        show(on) { root.hidden = !on; shown = null; grade = fear = demoFear = 0; mood = ''; if (on) { painted = ''; sayLeft = 0; say.classList.remove('is-on'); } },
        /** Black screen while the models arrive. */
        wait(on) { root.classList.toggle('is-waiting',on); if (on) black.style.opacity = 1; },
        /** One heartbeat, on screen and in the corners of the eye. */
        beat() { for (const el of [heart,dread]) { el.classList.remove('is-beat'); void el.offsetWidth; el.classList.add('is-beat'); } },
        good() { grade = .45; gradeGood = true; }, bad() { grade = .6; gradeGood = false; },
        onCheck(act) { check.addEventListener('pointerdown',event => { event.preventDefault(); act(); }); },
        /** The film shows the bar and the heart before the player needs them. */
        demo(state,hit = false,level = 0) { shown = state; if (hit) { grade = .3; gradeGood = true; } if (!state && !hit) grade = 0; demoFear = level; },
        portrait(pictures) { strip = pictures; frame = -1; },
        get painted() { return !!strip; },
        /** '', 'scared' or 'hush'. */
        face(next) { mood = next; },
        /** One line from Pawl. */
        speak(id,values,seconds = 3.4) {
            text(line,t('xeno.say.'+id,values));
            say.classList.remove('is-on'); void say.offsetWidth;
            say.classList.add('is-on'); sayLeft = seconds;
            paintBalloon();
        },
        get talking() { return Math.max(0,sayLeft); },
        /** Where the cat's heart is on screen, from 0 to 1. */
        chest(x,y,size) {
            heart.style.setProperty('--x',(x*100).toFixed(2)+'%'); heart.style.setProperty('--y',(y*100).toFixed(2)+'%'); heart.style.setProperty('--size',size.toFixed(3));
        },
        /** `way` points to the next goal, like the pointer in the cheese heist. */
        update(dt,game,way = '') {
            if (sayLeft > 0 && (sayLeft -= dt) <= 0) say.classList.remove('is-on');
            drawFace(dt);
            const goal = game.lift ? game.lift.open ? t('xeno.goal.enter') : t('xeno.goal.wait')+'  '+Math.ceil(game.lift.left)+'s' : game.finished ? t('xeno.goal.lift') : t('xeno.goal.consoles',{n:game.done,total:game.consoles.length});
            text(title,goal+(way && !game.hidden ? '   ·   '+way : ''));
            const {breath:air,stamina} = game;
            legs.querySelector('.stamina-meter-fill').style.width = stamina*100+'%'; legs.classList.toggle('stamina-meter--low',game.tired || stamina < .25);
            breath.querySelector('.noise-meter-fill').style.width = air*100+'%'; breath.classList.toggle('noise-meter--loud',game.winded || air < .3);
            text(legs.querySelector('.stamina-value'),Math.round(stamina*100)+'%'); text(breath.querySelector('.noise-meter-value'),Math.round(air*100)+'%');
            const action = game.action, busy = game.work ? Math.round(game.work.time/game.tier.hack*100)+'%' : '', left = game.sniffing;
            text(prompt,game.held > 0 || left ? '' : action ? key('climb')+'  '+t('xeno.use.'+action)+(busy ? '  '+busy : '') : '');
            prompt.hidden = !prompt.textContent;
            const next = [key('climb'),key('skill'),key('pounce'),game.cans,game.chances,game.tier.chances].join('|')+t('xeno.breath');
            if (next !== painted) {
                painted = next;
                text(legs.querySelector('.stamina-meter-label'),t('hud.stamina')); text(breath.querySelector('.noise-meter-label'),t('xeno.breath'));
                lives.innerHTML = Array.from({length:game.tier.chances},(_,i) => `<span class="hud-heart${i < game.chances ? '' : ' is-lost'}">♥</span>`).join('')+`<span class="xeno-cans">${CAN}${game.cans}/${MAX_CANS}</span>`;
                lives.setAttribute('aria-label',t('hud.lives',{n:game.chances}));
                keys.replaceChildren(...[['climb','xeno.key.use'],['skill','xeno.key.breath'],['pounce','xeno.key.throw']].map(([id,name]) => {
                    const el = document.createElement('span'), cap = document.createElement('kbd');
                    cap.textContent = key(id); el.append(cap,t(name));
                    return el;
                }));
            }
            root.classList.toggle('is-caught',game.held > 0);
            peek.hidden = !game.hidden; peek.classList.toggle('is-box',game.hidden?.spot.kind === 'box');
            // At the door: a thin line runs down until it opens, next to the key that saves the cat.
            alert.hidden = !left;
            document.body.classList.toggle('xeno-sniffed',!!left && !game.cloaked);
            if (left) {
                alert.classList.toggle('is-safe',game.cloaked);
                alert.style.setProperty('--left',left.toFixed(3));
                const html = game.cloaked ? t('xeno.alert.hold') : t('xeno.alert.breath',{key:key('skill')});
                if (alert.dataset.text !== html) { alert.dataset.text = html; alertText.innerHTML = html; }
            }
            const filming = document.body.classList.contains('heist-film');
            if (!filming) shown = game.skill;
            drawCheck(dt);
            // The heart glows all the time it is near, brighter with every step it takes toward the cat.
            fear += ((filming ? demoFear : game.held > 0 ? 0 : game.fear)-fear)*Math.min(1,dt*6);
            heart.hidden = fear < .02;
            heart.style.setProperty('--fear',fear.toFixed(3));
            heart.setAttribute('aria-label',t('xeno.near'));
            dread.style.setProperty('--fear',(fear*(game.xeno.state === 'chase' ? 1 : .6)).toFixed(2));
            black.style.opacity = game.held > 0 && game.held < .5 ? 1-game.held/.5 : 0;
        }
    };
}
