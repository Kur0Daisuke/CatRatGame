import {t} from '../i18n/index.js';
import {unlockedAchievementIds} from '../systems/achievements.js';
import {fightRecord} from '../game/fightRecord.js';
import {raceTrophy} from '../game/racingRules.js';
import {found} from '../game/foundRooms.js';

/** Trophy levels: 0 unbeaten, 1 beaten, 2 beaten with the hardest finish. */
const MINIGAMES = [
    {id:'heist', title:'heist.title', image:'/minigames/heist.jpg', trophy() {
        const ids = unlockedAchievementIds();
        return ids.includes('gold-thief') ? 2 : ids.includes('getaway') ? 1 : 0;
    }},
    {id:'fight', title:'fight.title', image:'/minigames/fight.jpg', trophy:fightRecord},
    {id:'lab', title:'xeno.title', image:'/minigames/lab.jpg', trophy() {
        const ids = unlockedAchievementIds();
        return ids.includes('pawl-nightmare') ? 2 : ids.includes('pawl-out') ? 1 : 0;
    }},
    {id:'ratshot', title:'ratshot.title', image:'/minigames/ratshot.jpg', trophy() {
        const ids = unlockedAchievementIds();
        return ids.includes('ratshot-elite') ? 2 : ids.includes('ratshot-tank') ? 1 : 0;
    }},
    {id:'casino',title:'casino.title',image:'/minigames/casino.jpg',trophy(){
        const best=Number(localStorage.getItem('lucky-whisker-best'));
        return best>=5000?2:best>1000?1:0;
    }},
    {id:'race',title:'race.title',image:'/minigames/race.jpg',trophy:() => raceTrophy()}
];
const TROPHY = '<svg class="mini-trophy" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 2h12v2h4v3a5 5 0 0 1-4.6 5A6 6 0 0 1 13 14.9V18h4v3H7v-3h4v-3.1A6 6 0 0 1 6.6 12 5 5 0 0 1 2 7V4h4V2zm0 4H4v1a3 3 0 0 0 2 2.8V6zm12 0v3.8A3 3 0 0 0 20 7V6h-2z"/></svg>';

export function minigameSheetHtml() {
    const tiles = MINIGAMES.map(({id,image}) => `
        <button type="button" class="mini-tile" data-minigame="${id}">
            <span class="mini-art"><img src="${image}" alt="" loading="lazy">${TROPHY}<i class="mini-hidden" aria-hidden="true">?</i></span>
            <strong></strong>
            <span class="mini-note"></span>
        </button>`).join('');
    return `<div class="wood-board mini-board" role="dialog" aria-modal="true" aria-labelledby="board-minigames-title">
        <button type="button" class="wood-close" data-close data-i18n-aria="menu.close" aria-label="Close">×</button>
        <p class="wood-kicker" data-i18n="mini.kicker"></p>
        <h2 id="board-minigames-title" data-i18n="menu.minigames"></h2>
        <div class="mini-grid">${tiles}</div>
        <p class="wood-foot mini-foot" role="status"></p>
    </div>`;
}

/** A game can only be started here once the cat has found its burrow in Zen. */
export const canPlay = id => found.has(id);
export function refreshMinigames(root) {
    root.querySelector('.mini-foot').textContent = found.count < MINIGAMES.length ? t('mini.footHidden',{n:found.count,all:MINIGAMES.length}) : t('mini.foot');
    for (const {id,title,trophy} of MINIGAMES) {
        const tile = root.querySelector(`[data-minigame="${id}"]`), level = trophy();
        tile.dataset.trophy = String(level);
        const open = canPlay(id); tile.classList.toggle('is-locked',!open); tile.setAttribute('aria-disabled',String(!open));
        tile.querySelector('strong').textContent = open ? t(title) : '? ? ?'; tile.querySelector('.mini-note').textContent = t(open ? 'mini.'+id : 'mini.hidden');
        if (!open) { tile.dataset.trophy = '0'; tile.setAttribute('aria-label',t('mini.hidden')); continue; }
        tile.setAttribute('aria-label',`${t(title)}. ${t(['mini.unbeaten','mini.beaten','mini.mastered'][level])}. ${t('mini.'+id)}`);
    }
}
