import {t} from '../i18n/index.js';
import {huntTiers} from '../game/xenoRules.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {createWinConfetti} from './winConfetti.js';

/** Difficulty choice and result card for Project Pawl. */
export function labPanel(play,back) {
    const panel = document.createElement('dialog');
    panel.className = 'heist-panel lab-panel';
    panel.setAttribute('aria-labelledby','lab-title');
    document.body.append(panel);
    const card = document.createElement('div');
    card.className = 'wood-board heist-card';
    panel.append(card);
    const confetti = createWinConfetti(panel);
    let leave = back;
    const vertical = createHoldRepeat(), horizontal = createHoldRepeat();

    function element(tag,className,text = '') {
        const el = document.createElement(tag);
        if (className) el.className = className;
        el.textContent = text;
        return el;
    }
    function close() { confetti.stop(); panel.close(); }
    function button(kind,label,detail,action) {
        const el = element('button',kind);
        el.type = 'button';
        el.append(element('b','',label));
        if (detail) el.append(element('span','',detail));
        el.onclick = () => { close(); action(); };
        return el;
    }
    panel.oncancel = event => { event.preventDefault(); close(); leave(); };
    panel.onkeydown = event => {
        if (event.key.startsWith('Arrow')) {
            event.preventDefault();
            const buttons = [...card.querySelectorAll('button')], at = buttons.indexOf(document.activeElement);
            buttons[(at+(['ArrowUp','ArrowLeft'].includes(event.key) ? -1 : 1)+buttons.length)%buttons.length].focus();
        }
        event.stopPropagation();
    };
    function open(title,body,buttons,focus = 0) {
        const heading = element('h1','',title);
        heading.id = 'lab-title';
        const row = element('div','heist-tiers');
        row.append(...buttons);
        card.replaceChildren(element('p','wood-kicker',t('xeno.file')),heading,...body,row);
        panel.showModal();
        buttons[focus].focus();
        return row;
    }
    function choose() {
        leave = back;
        const row = open(t('xeno.title'),[element('p','',t('xeno.brief'))],huntTiers.map((tier,i) =>
            button('is-go',t('xeno.tier'+i),t(tier.checkpoints ? 'xeno.lives' : 'xeno.oneLife',{n:tier.chances}),() => play(i))));
        row.classList.add('is-three');
        row.after(button('heist-back is-quit',t('menu.mainMenu'),'',back));
    }
    return {
        choose,
        show(result,game,{titles,onContinue,more = ''}) {
            leave = onContinue ?? back;
            const won = result === 'won', seconds = Math.round(game.elapsed);
            const stats = element('div','heist-stats');
            for (const [label,value] of [['heist.time',Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')],['xeno.stat.consoles',game.done+'/'+game.consoles.length],['xeno.stat.caught',game.caughtTimes]]) {
                const cell = element('div','',t(label));
                cell.prepend(element('strong','',String(value)));
                stats.append(cell);
            }
            const tip = won ? 'xeno.won' : Math.max(game.uses.locker,game.uses.box) > 2 ? 'xeno.lost.habit' : game.cloaks ? 'xeno.lost.other' : 'xeno.lost.breath';
            const body = [element('p','',t(tip)),stats];
            if (titles.length) body.push(element('div','heist-awards',titles.join('  ★  ')));
            if (more) body.push(element('p','mini-more',more));
            const row = open(t(won ? 'xeno.escaped' : 'xeno.dinner'),body,onContinue ? [
                button('is-go',t('heist.continue'),'',onContinue)
            ] : [
                button('is-go',t('heist.replay'),t('xeno.tier'+game.level),() => play(game.level)),
                button('is-go',t('xeno.change'),'',choose)
            ]);
            row.classList.toggle('is-single',!!onContinue);
            if (!onContinue) row.after(button('heist-back is-quit',t('menu.mainMenu'),'',back));
            if (won) confetti.start();
        },
        update(pad,dt) {
            if (!pad?.connected) return;
            if (pad.just.b) { close(); leave(); }
            else navigateDialog(card,pad,dt,vertical,horizontal);
        }
    };
}
