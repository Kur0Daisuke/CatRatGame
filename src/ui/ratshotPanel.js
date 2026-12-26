import {t} from '../i18n/index.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {UPGRADE_KIND,WEAPONS} from '../game/ratshotRules.js';
import {createWinConfetti} from './winConfetti.js';

/** The choice of one card out of three after a room, and the result card. */
export function ratshotPanel() {
    const panel = document.createElement('dialog'); panel.className = 'heist-panel fight-panel ratshot-panel'; panel.setAttribute('aria-labelledby','ratshot-title'); document.body.append(panel);
    const card = document.createElement('div'); card.className = 'wood-board heist-card'; panel.append(card);
    const confetti = createWinConfetti(panel), vertical = createHoldRepeat(), horizontal = createHoldRepeat();
    let opened = 0;
    function element(tag,className,text = '') { const el = document.createElement(tag); if (className) el.className = className; el.textContent = text; return el; }
    function button(kind,label,detail,action) {
        const el = element('button',kind); el.type = 'button'; el.append(element('b','',label)); if (detail) el.append(element('span','',detail));
        // A finger or button that is still firing must not pick a card.
        el.onclick = () => { if (performance.now()-opened < 350) return; confetti.stop(); panel.close(); action(); };
        return el;
    }
    function open(kicker,title,body,buttons,rowClass = 'heist-tiers') {
        const heading = element('h1','',title), row = element('div',rowClass); heading.id = 'ratshot-title'; row.append(...buttons);
        card.replaceChildren(element('p','wood-kicker',kicker),heading,...body,row); opened = performance.now(); panel.showModal(); buttons[0].focus();
    }
    panel.oncancel = event => event.preventDefault();
    panel.onkeydown = event => {
        if (event.key.startsWith('Arrow')) { event.preventDefault(); const list = [...card.querySelectorAll('button')], step = ['ArrowUp','ArrowLeft'].includes(event.key) ? -1 : 1; list[(list.indexOf(document.activeElement)+step+list.length)%list.length].focus(); }
        event.stopPropagation();
    };
    return {
        offer(game,ids,choose) {
            panel.classList.remove('heist-gold');
            open(t('ratshot.supplies'),t(!game.guns[1] ? 'ratshot.pickGun' : game.due > 1 ? 'ratshot.pickMore' : 'ratshot.pick',{n:game.due}),[],ids.map(id => { const el = button('is-plain shot-card',t((WEAPONS[id] ? 'ratshot.gun.' : 'ratshot.up.')+id),t((WEAPONS[id] ? 'ratshot.gunHow.' : 'ratshot.upHow.')+id),() => choose(id)); el.dataset.card = id; el.classList.add('is-'+(WEAPONS[id] ? 'gun' : UPGRADE_KIND[id] ?? 'luck')); el.prepend(element('i','',t('ratshot.kind.'+(WEAPONS[id] ? 'gun' : UPGRADE_KIND[id] ?? 'luck')))); return el; }),'heist-tiers shot-cards');
        },
        show(result,game,{titles,zen,marks,again,leave,deeper}) {
            panel.classList.toggle('heist-gold',result === 'won' && game.elite);
            const stats = element('div','heist-stats'), seconds = Math.round(game.elapsed);
            for (const [label,value] of [['ratshot.statRats',game.downed],['fight.statPerfect',game.perfects],['fight.statHits',game.hits],['fight.statTime',Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')]]) { const cell = element('div','',t(label)); cell.prepend(element('strong','',String(value))); stats.append(cell); }
            const body = [element('p','',t(result === 'won' ? (game.elite ? 'ratshot.wonElite' : 'ratshot.wonText') : game.floor > 1 ? 'ratshot.lostDeep' : 'ratshot.lostText',{n:game.stage+1,floor:game.floor})),stats];
            if (zen && marks) body.push(element('p','shot-marks',t('ratshot.marks',{n:marks.toLocaleString('en-US')})));
            if (titles.length) body.push(element('div','heist-awards',t('fight.unlocked',{list:titles.join('  ★  ')})));
            if (deeper) body.push(element('p','shot-deeper',t('ratshot.deeperText')));
            open(t('ratshot.title'),t(result === 'won' ? 'ratshot.won' : 'ratshot.lost'),body,[...(deeper ? [button('is-go',t('ratshot.deeper'),'',deeper)] : []),button(deeper ? 'is-plain' : 'is-go',t(zen ? 'heist.continue' : 'heist.replay'),'',again),button('is-quit',t(zen ? 'zen.saveAndLeave' : 'menu.mainMenu'),'',leave)]);
            if (result === 'won') confetti.start();
        },
        update(pad,dt) { if (pad?.connected) navigateDialog(card,pad,dt,vertical,horizontal); }
    };
}
