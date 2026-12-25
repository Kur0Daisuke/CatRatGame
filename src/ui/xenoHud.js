import {t} from '../i18n/index.js';
import {bindLabel,getBind} from '../core/keybinds.js';
import {PAD_BINDS,usingGamepad} from '../core/gamepad.js';
import {MAX_CANS,TRACKER_RANGE,dist} from '../game/xenoRules.js';
import {applySkillQteVisuals} from '../systems/skillQteRound.js';
import '../styles/xeno.css';

/** Motion tracker, Pawl's comments, breath, legs and lives. */
export function createXenoHud() {
    const root = document.createElement('div');
    root.className = 'xeno-hud';
    root.hidden = true;
    root.innerHTML = `
        <div class="xeno-peek" hidden></div><div class="xeno-dread"></div>
        <div class="xeno-top"><b></b><span class="xeno-lives" role="img"></span><span class="xeno-lift"></span></div>
        <div class="xeno-say" role="status"><i aria-hidden="true"></i><p></p></div>
        <p class="xeno-prompt"></p>
        <div class="xeno-side">
            <canvas class="xeno-tracker" width="264" height="190" aria-hidden="true"></canvas>
            <div class="xeno-bar is-breath"><small></small><i></i></div>
            <div class="xeno-bar is-legs"><small></small><i></i></div>
        </div>
        <div class="xeno-heart" role="img"><i></i><svg viewBox="0 0 64 64" aria-hidden="true"><path class="vein" d="M27 17c-1-7 1-11 5-13M34 16c1-6 5-9 10-9M41 20c5-4 9-4 13-2"/><path d="M30 17c-9-5-20 0-21 12-1 13 13 21 24 31 8-7 21-16 22-31 1-11-9-17-17-13-3 1-5 1-8 1z"/><path class="shine" d="M17 24c2-4 6-5 9-4"/></svg></div>
        <div class="pounce-qte-overlay xeno-check" hidden><div class="pounce-qte"><div class="pounce-qte-label"></div><div class="pounce-qte-track"><div class="pounce-qte-zone"></div><div class="pounce-qte-marker"></div></div><div class="pounce-qte-timer"><div class="pounce-qte-timer-fill"></div></div></div></div>
        <div class="xeno-keys"></div><div class="xeno-black"></div>`;
    document.body.append(root);
    const find = name => root.querySelector('.xeno-'+name);
    const canvas = find('tracker'), ctx = canvas.getContext('2d'), say = find('say'), line = say.querySelector('p');
    const title = root.querySelector('.xeno-top b'), lives = find('lives'), lift = find('lift'), prompt = find('prompt'), keys = find('keys');
    const breath = root.querySelector('.is-breath'), legs = root.querySelector('.is-legs'), dread = find('dread'), black = find('black'), peek = find('peek');
    const heart = find('heart'), check = find('check'), bar = {overlay:check,zoneEl:check.querySelector('.pounce-qte-zone'),markerEl:check.querySelector('.pounce-qte-marker'),timerFillEl:check.querySelector('.pounce-qte-timer-fill')};
    const label = check.querySelector('.pounce-qte-label');
    let shown = null, grade = 0, gradeGood = false, fear = 0, throb = 0;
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
    let sweep = 0, painted = '', sayLeft = 0;

    const touch = () => document.body.classList.contains('touch-ui') && !usingGamepad();
    const key = action => usingGamepad() ? PAD_BINDS[action] : touch() ? {climb:t('touch.use'),skill:t(shown ? 'xeno.touch.hit' : 'xeno.touch.breath'),pounce:t('xeno.touch.throw')}[action] : bindLabel(getBind(action));
    const text = (el,value) => { if (el.textContent !== value) el.textContent = value; };

    function drawTracker(dt,game,cat,yaw) {
        const w = 264, h = 190, cx = w/2, cy = 168, R = 146;
        sweep = (sweep+dt*(game.contact ? 1.7 : .8))%1;
        ctx.clearRect(0,0,w,h);
        ctx.save();
        ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,R,Math.PI*1.08,Math.PI*1.92); ctx.closePath();
        ctx.fillStyle = game.tracker ? '#052018e8' : '#05100ec0'; ctx.fill(); ctx.clip();
        const tone = game.tracker ? '#6dffb8' : '#2c5a48';
        ctx.strokeStyle = tone+'66'; ctx.lineWidth = 2;
        for (const s of [.33,.66,1]) { ctx.beginPath(); ctx.arc(cx,cy,R*s,Math.PI,Math.PI*2); ctx.stroke(); }
        if (game.tracker) {
            ctx.strokeStyle = tone; ctx.lineWidth = 5; ctx.globalAlpha = 1-sweep;
            ctx.beginPath(); ctx.arc(cx,cy,R*sweep,Math.PI,Math.PI*2); ctx.stroke();
            const mark = (p,color,size,alpha) => {
                const dx = p.x-cat.x, dz = p.z-cat.z, x = dx*Math.cos(yaw)-dz*Math.sin(yaw), y = dx*Math.sin(yaw)+dz*Math.cos(yaw);
                ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 16;
                ctx.beginPath(); ctx.arc(cx+x/TRACKER_RANGE*R,cy+y/TRACKER_RANGE*R,size,0,Math.PI*2); ctx.fill();
            };
            for (const o of game.consoles) if (!o.on && dist(o,cat) < 7.5) mark(o,'#ffc04d',5,.8);
            if (game.contact) mark(game.contact,'#eafff2',10,Math.max(0,1-(game.elapsed-game.contact.time)/1.1));
        }
        ctx.restore();
        ctx.fillStyle = tone; ctx.font = '600 20px Oswald,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(game.tracker ? game.contact ? dist(game.xeno,cat).toFixed(0)+' m' : '- -' : key('climb'),cx,h-3);
    }

    return {
        show(on) { root.hidden = !on; shown = null; grade = fear = 0; if (on) { painted = ''; sayLeft = 0; say.classList.remove('is-on'); } },
        /** Black screen while the models arrive. */
        wait(on) { root.classList.toggle('is-waiting',on); if (on) black.style.opacity = 1; },
        /** One heartbeat, on screen and in the corners of the eye. */
        beat(level) {
            fear = level;
            for (const el of [heart,dread]) { el.classList.remove('is-beat'); void el.offsetWidth; el.classList.add('is-beat'); }
            throb = 1.3;
        },
        good() { grade = .45; gradeGood = true; }, bad() { grade = .6; gradeGood = false; },
        onCheck(act) { check.addEventListener('pointerdown',event => { event.preventDefault(); act(); }); },
        /** The film shows the bar and the heart before the player needs them. */
        demo(state,hit = false,level = 0) { shown = state; if (hit) { grade = .3; gradeGood = true; } if (!state && !hit) grade = 0; fear = level; if (!level) throb = 0; else throb = 1; },
        /** One line from Pawl. */
        speak(id,values,seconds = 3.4) {
            text(line,t('xeno.say.'+id,values));
            say.classList.remove('is-on'); void say.offsetWidth;
            say.classList.add('is-on'); sayLeft = seconds;
        },
        get talking() { return Math.max(0,sayLeft); },
        update(dt,game,cat,yaw) {
            if (sayLeft > 0 && (sayLeft -= dt) <= 0) say.classList.remove('is-on');
            text(title,game.lift ? game.lift.open ? t('xeno.goal.enter') : t('xeno.goal.wait') : game.finished ? t('xeno.goal.lift') : t('xeno.goal.consoles',{n:game.done,total:game.consoles.length}));
            text(lift,game.lift && !game.lift.open ? Math.ceil(game.lift.left)+'s' : '');
            text(lives,'🐾'.repeat(Math.max(0,game.chances)));
            lives.setAttribute('aria-label',t('xeno.lives',{n:game.chances}));
            breath.style.setProperty('--fill',game.breath); breath.classList.toggle('is-empty',game.winded);
            legs.style.setProperty('--fill',game.stamina); legs.classList.toggle('is-empty',game.tired);
            text(breath.querySelector('small'),t('xeno.breath')); text(legs.querySelector('small'),t('xeno.legs'));
            const action = game.action, busy = game.work ? Math.round(game.work.time/game.tier.hack*100)+'%' : '';
            text(prompt,game.held > 0 ? '' : action ? key('climb')+'  '+t('xeno.use.'+action)+(busy ? '  '+busy : '') : '');
            prompt.hidden = !prompt.textContent;
            const next = [key('climb'),key('skill'),key('pounce'),game.cans,game.tracker].join('|')+t('xeno.breath');
            if (next !== painted) {
                painted = next;
                keys.replaceChildren(...[['climb',t(game.tracker ? 'xeno.key.trackerOff' : 'xeno.key.tracker')],['skill',t('xeno.key.breath')],['pounce',t('xeno.key.throw')+'  '+game.cans+'/'+MAX_CANS]].map(([id,label]) => {
                    const el = document.createElement('span'), cap = document.createElement('kbd');
                    cap.textContent = key(id); el.append(cap,label);
                    return el;
                }));
            }
            root.classList.toggle('is-caught',game.held > 0);
            peek.hidden = !game.hidden; peek.classList.toggle('is-box',game.hidden?.spot.kind === 'box');
            const filming = document.body.classList.contains('heist-film');
            if (!filming) shown = game.skill;
            drawCheck(dt);
            throb = Math.max(0,throb-dt);
            heart.hidden = throb <= 0;
            heart.style.setProperty('--fear',fear.toFixed(2)); heart.dataset.level = fear > .66 ? 3 : fear > .33 ? 2 : 1;
            heart.setAttribute('aria-label',t('xeno.near'));
            const level = throb > 0 ? fear*(game.xeno.state === 'chase' ? 1 : .75) : 0;
            dread.style.setProperty('--fear',level.toFixed(2));
            black.style.opacity = game.held > 0 && game.held < .5 ? 1-game.held/.5 : 0;
            drawTracker(dt,game,cat,yaw);
        }
    };
}
