import * as T from 'three';
import {t} from '../i18n/index.js';
import {bindLabel,getBind} from '../core/keybinds.js';
import {PAD_BINDS,usingGamepad} from '../core/gamepad.js';
import {BOSS,STAGES,UPGRADE_KIND} from '../game/ratshotRules.js';

/** Hearts, ammo, sights, prompts and the tank's armour. Shares its signs and meters with the arena. */
export function createRatshotHud() {
    const root = document.createElement('div');
    root.className = 'fight-hud ratshot-hud'; root.hidden = true;
    root.innerHTML = `
        <div class="fight-top"><p class="yard-event fight-name"></p><div class="fight-bars"></div><p class="fight-event"></p></div>
        <div class="shot-sight" aria-hidden="true"><i></i></div>
        <div class="shot-warnings" aria-hidden="true"></div>
        <div class="fight-banner" role="status"><small></small><strong></strong><em></em></div>
        <p class="fight-call" aria-hidden="true"></p>
        <p class="yard-marker fight-prompt" hidden></p>
        <div class="play-status"><section class="game-hud"><div class="hud-bars">
            <div class="hud-stat--lives fight-hearts" role="img"></div>
            <div class="stamina-meter fight-breath"><div class="stamina-meter-label"></div><div class="stamina-meter-track"><div class="stamina-meter-fill"></div></div><span class="stamina-value"></span></div>
            <div class="shot-gun"><b></b><strong></strong><span></span><div class="stamina-meter-track"><div class="stamina-meter-fill"></div></div></div>
            <div class="shot-other"></div>
            <div class="shot-perks"></div>
        </div></section><div class="hunt-inputs fight-keys"></div></div>
        <div class="fight-dim"></div>`;
    document.body.append(root);
    const find = q => root.querySelector(q), name = find('.fight-name'), bars = find('.fight-bars'), note = find('.fight-event'), sight = find('.shot-sight'), warnings = find('.shot-warnings'), banner = find('.fight-banner'), call = find('.fight-call'), prompt = find('.fight-prompt'), hearts = find('.fight-hearts'), gun = find('.shot-gun'), other = find('.shot-other'), perks = find('.shot-perks'), keys = find('.fight-keys'), dim = find('.fight-dim'), fill = gun.querySelector('.stamina-meter-fill'), breath = find('.fight-breath'), wind = breath.querySelector('.stamina-meter-fill'), dodges = breath.querySelector('.stamina-value');
    const arrows = Array.from({length:4},() => { const i = document.createElement('i'); i.hidden = true; warnings.append(i); return i; });
    const at = new T.Vector3();
    let bannerTime = 0, callTime = 0, painted = '', hurt = 0;
    const touch = () => document.body.classList.contains('touch-ui') && !usingGamepad();
    function key(action) {
        if (usingGamepad()) return action === 'fire' ? 'RT' : PAD_BINDS[action];
        if (touch()) return {skill:t('touch.dodge'),climb:t('touch.swap'),pounce:t('touch.pounce'),fire:''}[action];
        return action === 'fire' ? t('fight.click') : bindLabel(getBind(action));
    }
    function sign(small,strong,em,seconds = 3) { [small,strong,em].forEach((text,i) => { banner.children[i].textContent = text; }); banner.classList.add('is-live'); bannerTime = seconds; }
    function shout(id,tone = '') { call.textContent = t(id); call.className = 'fight-call '+tone; void call.offsetWidth; call.classList.add('is-live'); callTime = .95; }
    return {
        sign,shout,
        room(game) {
            root.hidden = false; painted = ''; breath.querySelector('.stamina-meter-label').textContent = t('fight.stamina');
            const title = t(game.inElite ? 'ratshot.room.lounge' : 'ratshot.room.'+game.room);
            sign(game.stage === BOSS && game.floor === 1 ? t('ratshot.lastRoom') : t(game.floor > 1 ? 'ratshot.floorOf' : 'ratshot.roomOf',{n:game.stage+1,total:STAGES,floor:game.floor}),title,t('ratshot.line.'+game.room)); name.textContent = title;
        },
        event(e,game) {
            if (e.type === 'perfect') shout('fight.perfect','is-perfect'); else if (e.type === 'returned') shout('ratshot.returned','is-perfect'); else if (e.type === 'driver') shout('ratshot.driver','is-big');
            else if (e.type === 'cleared') shout('ratshot.cleared','is-big'); else if (e.type === 'part' && e.part) shout('ratshot.part'+e.part,'is-big'); else if (e.type === 'hurt') hurt = .5; else if (e.type === 'hit') { sight.classList.remove('is-hit'); void sight.offsetWidth; sight.classList.add('is-hit'); }
            else if (e.type === 'tired') { shout('fight.tired','is-tired'); breath.classList.remove('is-empty'); void breath.offsetWidth; breath.classList.add('is-empty'); } else if (e.type === 'won') shout('ratshot.wonShout','is-big'); else if (e.type === 'empty') shout('ratshot.empty','is-tired'); else if (e.type === 'rush') shout('ratshot.up.streak','is-perfect'); else if (e.type === 'spare') shout('ratshot.up.spare','is-big');
        },
        /** `aimed`: where the shot will land. `warn`: rats taking aim outside the picture. */
        update(dt,game,camera,aimed,locked,prey,warn,yaw) {
            if (bannerTime > 0 && (bannerTime -= dt) <= 0) banner.classList.remove('is-live');
            if (callTime > 0 && (callTime -= dt) <= 0) call.classList.remove('is-live');
            hurt = Math.max(0,hurt-dt); wind.style.width = game.stamina/game.breath*100+'%'; const held = Math.floor(game.stamina+.001)+'/'+game.breath; if (dodges.textContent !== held) dodges.textContent = held; breath.classList.toggle('stamina-meter--low',game.stamina < 1);
            at.copy(aimed).project(camera); sight.style.transform = `translate(${((at.x+1)*50).toFixed(2)}vw,${((1-at.y)*50).toFixed(2)}vh)`; sight.classList.toggle('is-locked',locked); sight.hidden = !['fight','open'].includes(game.phase);
            arrows.forEach((el,i) => { const w = warn[i]; el.hidden = !w; if (w) el.style.transform = `rotate(${w}rad) translateY(calc(-1*min(34vh,34vw)))`; });
            fill.style.width = (game.reload > 0 ? 1-game.reload/game.reloadTime : game.gun.mag/game.mag)*100+'%'; gun.classList.toggle('is-reloading',game.reload > 0);
            const tank = game.tank, spare = game.guns[1-game.hand], labels = ['fire','skill','climb','pounce'].map(key), left = tank ? tank.part : game.left.length+game.waves.flat().length;
            const early = game.hazard && game.phaseTime < 9; const state = [early,game.hearts,game.top,[...game.upgrades],game.rush > 0,game.gun.id,game.gun.mag,game.gun.load,spare?.id,spare?.mag,spare?.load,game.phase,left,tank && [tank.wheels,tank.cannon,tank.driver],labels].join();
            if (state !== painted) {
                painted = state;
                hearts.innerHTML = Array.from({length:game.top},(_,i) => `<span class="hud-heart${i < game.hearts ? '' : ' is-lost'}">♥</span>`).join(''); hearts.setAttribute('aria-label',t('fight.hearts',{n:game.hearts,total:game.top})); hearts.classList.toggle('is-low',game.hearts === 1);
                gun.children[0].textContent = t('ratshot.gun.'+game.gun.id); gun.children[1].textContent = game.gun.mag; gun.children[2].textContent = '/ '+(game.gun.load === Infinity ? '∞' : game.gun.load);
                other.hidden = !spare; if (spare) other.textContent = labels[2]+'  '+t('ratshot.gun.'+spare.id)+'  '+(spare.mag+(spare.load === Infinity ? 0 : spare.load))+(spare.load === Infinity ? '∞' : '');
                perks.replaceChildren(...[...game.upgrades].map(id => { const el = document.createElement('i'); el.className = 'shot-chip is-'+(UPGRADE_KIND[id] ?? 'luck'); el.textContent = t('ratshot.up.'+id); if (id === 'spare' && game.spared) el.classList.add('is-used'); return el; })); root.classList.toggle('is-rush',game.rush > 0);
                const list = tank && tank.part < 3 ? (tank.part === 0 ? tank.wheels.map(hp => hp/tank.full[0]) : [tank.part === 1 ? tank.cannon/tank.full[1] : tank.driver/tank.full[2]]) : [];
                bars.hidden = !list.length; bars.replaceChildren(...list.map(value => { const b = document.createElement('span'); b.className = 'fight-bar'; b.style.setProperty('--left',value); return b; }));
                note.textContent = early ? t('ratshot.event.'+game.hazard.type) : tank ? (tank.part < 3 ? t('ratshot.tank'+tank.part) : '') : game.phase === 'open' ? t('ratshot.go') : game.phase === 'fight' ? t('ratshot.left',{n:left}) : '';
                keys.replaceChildren(...[['fire',0],['dodge',1],['pounce',3]].map(([verb,i]) => { const item = document.createElement('span'), cap = document.createElement('kbd'); cap.textContent = labels[i]; item.append(cap,t(verb === 'fire' ? 'ratshot.fire' : 'fight.'+verb)); return item; }));
            }
            prompt.hidden = !prey || !['fight','clear','open'].includes(game.phase); if (prey) { const text = key('pounce')+'  '+t(prey === tank ? 'ratshot.finish' : 'ratshot.shake'); if (prompt.textContent !== text) prompt.textContent = text; }
            dim.className = 'fight-dim'+(hurt > 0 ? ' is-hurt' : game.slow > 0 ? ' is-slow' : '');
        },
        key,
        hide() { root.hidden = true; banner.classList.remove('is-live'); call.classList.remove('is-live'); }
    };
}
