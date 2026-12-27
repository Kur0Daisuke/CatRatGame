import {t} from '../i18n/index.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {REQUIRED_ROUNDS} from '../game/fightRules.js';
import {createWinConfetti} from './winConfetti.js';

/** Double-or-nothing offer and the final result card. */
export function fightPanel() {
    const panel = document.createElement('dialog');
    panel.className = 'heist-panel fight-panel';
    panel.setAttribute('aria-labelledby','fight-title');
    document.body.append(panel);
    const card = document.createElement('div');
    card.className = 'wood-board heist-card';
    panel.append(card);
    const confetti = createWinConfetti(panel);
    const vertical = createHoldRepeat(), horizontal = createHoldRepeat();

    function element(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        el.textContent = text;
        return el;
    }
    function button(kind, label, detail, action) {
        const el = element('button',kind,'');
        el.type = 'button';
        el.append(element('b','',label));
        if (detail) el.append(element('span','',detail));
        el.onclick = () => { confetti.stop(); panel.close(); action(); };
        return el;
    }
    function open(kicker, title, body, buttons) {
        const heading = element('h1','',title);
        heading.id = 'fight-title';
        const row = element('div','heist-tiers','');
        row.append(...buttons);
        card.replaceChildren(element('p','wood-kicker',kicker),heading,...body,row);
        panel.showModal();
        buttons[0].focus();
    }
    // The offer needs an answer, so Escape does not dismiss either card.
    panel.oncancel = event => event.preventDefault();
    panel.onkeydown = event => {
        if (event.key.startsWith('Arrow')) {
            event.preventDefault();
            const buttons = [...card.querySelectorAll('button')], at = buttons.indexOf(document.activeElement);
            const step = ['ArrowUp','ArrowLeft'].includes(event.key) ? -1 : 1;
            buttons[(at+step+buttons.length)%buttons.length].focus();
        }
        event.stopPropagation();
    };
    return {
        offer(game, choose) {
            panel.classList.remove('heist-gold');
            open(t('fight.offerKicker'),t('fight.offerTitle'),[
                element('p','fight-quote',t('fight.offerRat')),
                element('p','fight-quote is-cat',t('fight.offerCat'))
            ],[
                button('is-quit',t('fight.take'),t('fight.takeDetail'),() => choose(false)),
                button('is-go',t('fight.risk'),t('fight.riskDetail'),() => choose(true))
            ]);
            confetti.start();
        },
        show(result, game, {titles,zen,again,leave,more = ''}) {
            panel.classList.toggle('heist-gold',result === 'champion');
            const stats = element('div','heist-stats','');
            const seconds = Math.round(game.elapsed);
            const time = Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
            for (const [label,value] of [['fight.statKos',game.kos],['fight.statPerfect',game.perfects],['fight.statHits',game.hits],['fight.statTime',time]]) {
                const cell = element('div','',t(label));
                cell.prepend(element('strong','',String(value)));
                stats.append(cell);
            }
            const forfeited = result === 'lost' && game.kos >= REQUIRED_ROUNDS && !game.duel;
            const body = [
                element('p','',t(game.duel ? 'ritual.duel.'+result : forfeited ? 'fight.lostPurse' : 'fight.'+result+'Text')),
                stats
            ];
            if (titles.length) body.push(element('div','heist-awards',t('fight.unlocked',{list:titles.join('  ★  ')})));
            if (more) body.push(element('p','mini-more',more));
            open(t('fight.kicker'),t('fight.'+result),body,[
                button('is-go',t(zen ? 'heist.continue' : 'heist.replay'),'',again),
                ...(zen ? [] : [button('is-quit',t('menu.mainMenu'),'',leave)])
            ]);
            card.querySelector('.heist-tiers')?.classList.toggle('is-single',zen);
            if (result !== 'lost') confetti.start();
        },
        update(pad, dt) {
            if (pad?.connected) navigateDialog(card,pad,dt,vertical,horizontal);
        }
    };
}
