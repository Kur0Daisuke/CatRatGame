import {t} from '../i18n/index.js';
import {bindLabel,getBind} from '../core/keybinds.js';
import {PAD_BINDS,usingGamepad} from '../core/gamepad.js';
import {MAX_HEARTS,REQUIRED_ROUNDS,STAMINA,TITLES} from '../game/fightRules.js';
import {createSpeechBubbles} from './speechBubbles.js';

/** Hearts, opponent health, announcer banner and control prompts for the arena. Signs, meters and key hints are the yard's own. */
export function createFightHud({skip}) {
    const root = document.createElement('div');
    root.className = 'fight-hud';
    root.hidden = true;
    root.innerHTML = `
        <div class="fight-top"><p class="yard-event fight-name"></p><div class="fight-bars"></div><p class="fight-event"></p></div>
        <div class="fight-banner" role="status"><small></small><strong></strong><em></em></div>
        <p class="fight-call" aria-hidden="true"></p>
        <p class="yard-marker fight-prompt" hidden></p>
        <div class="play-status"><section class="game-hud"><div class="hud-bars">
            <div class="hud-stat--lives fight-hearts" role="img"></div>
            <div class="stamina-meter fight-breath"><div class="stamina-meter-label"></div><div class="stamina-meter-track"><div class="stamina-meter-fill"></div></div><span class="stamina-value"></span></div>
        </div></section><div class="hunt-inputs fight-keys"></div></div>
        <div class="fight-dim"></div>`;
    document.body.append(root);
    const find = name => root.querySelector('.fight-'+name);
    const name = find('name'), bars = find('bars'), note = find('event'), hearts = find('hearts');
    const banner = find('banner'), call = find('call'), prompt = find('prompt'), keys = find('keys'), dim = find('dim'), breath = find('breath');
    const bubbles = createSpeechBubbles(root);
    const wind = breath.querySelector('.stamina-meter-fill'), left = breath.querySelector('.stamina-value');
    // The film reuses the heist's letterbox subtitle.
    const subtitles = document.querySelector('.heist-subtitle');
    const skipButton = document.createElement('button');
    skipButton.type = 'button';
    skipButton.className = 'heist-skip fight-skip';
    skipButton.hidden = true;
    skipButton.onclick = skip;
    document.body.append(skipButton);
    let bannerTime = 0, callTime = 0, painted = '', asked = '';

    const touch = () => document.body.classList.contains('touch-ui') && !usingGamepad();
    function key(action) {
        if (usingGamepad()) return PAD_BINDS[action];
        if (touch()) return {skill:t('touch.dodge'),climb:t('touch.swipe'),pounce:t('touch.pounce')}[action];
        return action === 'climb' ? t('fight.click') : bindLabel(getBind(action));
    }
    function shout(text, tone = '') {
        call.textContent = text;
        call.className = 'fight-call '+tone;
        // Restart the pop animation for back-to-back calls.
        void call.offsetWidth;
        call.classList.add('is-live');
        callTime = .95;
    }
    let tip = '', labels3 = null;
    /** A fight outside the club brings its own words: {kicker, name, line, note, tip}. `parts` names the bars of an opponent that is taken apart. */
    function special(words) {
        root.hidden = false; painted = ''; labels3 = words.parts ?? null; root.classList.toggle('has-parts',!!labels3); note.classList.remove('is-hot');
        [words.kicker,words.name,words.line].forEach((text,i) => { banner.children[i].textContent = text; });
        banner.classList.add('is-live'); bannerTime = 3.2;
        name.textContent = words.name; note.textContent = words.note; tip = words.tip;
        breath.querySelector('.stamina-meter-label').textContent = t('fight.stamina'); bubbles.clear();
    }
    function round(game) {
        tip = '';
        const title = TITLES[game.round], champion = game.round === REQUIRED_ROUNDS;
        root.hidden = false;
        banner.children[0].textContent = champion ? t('fight.titleBout') : t('fight.round',{n:game.round+1,total:REQUIRED_ROUNDS});
        banner.children[1].textContent = t('fight.foe.'+title);
        banner.children[2].textContent = t('fight.line.'+title);
        banner.classList.add('is-live');
        bannerTime = 3.2;
        name.textContent = banner.children[0].textContent+'   ·   '+t('fight.foe.'+title);
        note.textContent = game.hazard ? t('fight.event.'+game.hazard.type) : t('fight.tip.'+title);
        painted = '';
        breath.querySelector('.stamina-meter-label').textContent = t('fight.stamina');
        bubbles.clear();
    }
    function event({type,strong,foe}, game) {
        if (type === 'alert' || (type === 'hit' && foe.hp <= 0)) bubbles.hush(foe);
        if (type === 'perfect') shout(t('fight.perfect'),'is-perfect');
        else if (type === 'tired') {
            shout(t('fight.tired'),'is-tired');
            breath.classList.remove('is-empty'); void breath.offsetWidth; breath.classList.add('is-empty');
        } else if (type === 'crash') shout(t('fight.crash'),'is-perfect');
        else if (type === 'clang') shout(t('fight.clang'));
        else if (type === 'block') shout(t('fight.block'));
        else if (type === 'closed') shout(t('fight.closed'));
        else if (type === 'ko') shout(t('fight.ko'),'is-big');
        else if (type === 'hit' && strong) shout(t('fight.counter'),'is-perfect');
        else if (type === 'snack') shout(t('fight.snack'),'is-perfect');
        else if (type === 'bell') note.textContent = tip || t('fight.tip.'+TITLES[game.round]);
    }
    /** `cue` is 'dodge' or 'kick' when that key has to be pressed right now. */
    function update(dt, game, ready, camera, cue = '') {
        bubbles.update(dt,camera);
        wind.style.width = game.stamina/STAMINA*100+'%';
        const dodges = Math.floor(game.stamina+.001)+'/'+STAMINA;
        if (left.textContent !== dodges) left.textContent = dodges;
        breath.classList.toggle('stamina-meter--low',game.stamina < 1);
        if (bannerTime > 0 && (bannerTime -= dt) <= 0) banner.classList.remove('is-live');
        if (callTime > 0 && (callTime -= dt) <= 0) call.classList.remove('is-live');
        const labels = ['skill','climb','pounce'].map(key);
        const state = [game.hearts,game.part,...game.rivals.map(f => f.hp),...game.foes.map(f => f.hp),...labels].join();
        if (state !== painted) {
            painted = state;
            hearts.innerHTML = Array.from({length:MAX_HEARTS},(_,i) => `<span class="hud-heart${i < game.hearts ? '' : ' is-lost'}">♥</span>`).join('');
            hearts.setAttribute('aria-label',t('fight.hearts',{n:game.hearts,total:MAX_HEARTS}));
            hearts.classList.toggle('is-low',game.hearts === 1);
            bars.replaceChildren(...game.rivals.map((foe,i) => {
                const bar = document.createElement('span');
                bar.className = 'fight-bar';
                bar.style.setProperty('--left',foe.hp/foe.def.hp);
                if (!labels3) return bar;
                // One box for every blow it takes.
                const part = document.createElement('span'), label = document.createElement('b');
                part.className = 'fight-part'+(foe.hp <= 0 ? ' is-gone' : i === game.part ? ' is-now' : ''); part.style.setProperty('--n',foe.def.hp); label.textContent = labels3[i]; part.append(label,bar);
                return part;
            }));
            keys.replaceChildren(...[['skill','dodge'],['climb','swipe'],['pounce','pounce']].map(([action,verb],i) => {
                const item = document.createElement('span'), cap = document.createElement('kbd');
                cap.textContent = labels[i];
                item.append(cap,t('fight.'+verb));
                return item;
            }));
        }
        prompt.hidden = !ready && !cue || game.phase !== 'fight';
        prompt.classList.toggle('is-counter',!cue && game.counter > 0); prompt.classList.toggle('is-cue',!!cue);
        if (!prompt.hidden) {
            const action = {dodge:'skill',kick:'climb'}[cue] ?? 'pounce', words = cue ? t('fight.'+{dodge:'dodge',kick:'swipe'}[cue])+'!' : t(game.counter > 0 ? 'fight.counterNow' : 'fight.pounceNow'), cap = touch() ? '' : key(action);
            // On a touch screen the button already carries that very word.
            if (asked !== cap+words) { asked = cap+words; const k = document.createElement('kbd'); k.textContent = cap; prompt.replaceChildren(...cap ? [k,words] : [words]); }
        }
        dim.className = 'fight-dim'+(game.slow > 0 && game.phase === 'fight' ? ' is-slow' : '');
    }
    return {round,special,event,update,element:root,
        /** A sentence under the name, until the next one. */
        note(text, hot = false) { if (note.textContent !== text) note.textContent = text; note.classList.toggle('is-hot',hot); },
        shout,
        say(who, id, where) { bubbles.say(who,t(id),where,2.7,who === 'crowd' ? 'is-crowd' : ''); },
        subtitle(id) { subtitles.textContent = id ? t(id) : ''; },
        film(on, label = 'heist.skip') {
            skipButton.hidden = !on;
            skipButton.textContent = t(label);
            subtitles.textContent = '';
            if (on) root.hidden = true;
        },
        hide() {
            root.hidden = skipButton.hidden = true;
            subtitles.textContent = '';
            banner.classList.remove('is-live'); call.classList.remove('is-live');
            bubbles.clear();
        }};
}
