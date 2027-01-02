import { formatHuntTime, huntRecord } from '../game/huntRecord.js';
import {heistProgress} from '../game/heistRules.js';
import {fightFeats} from '../game/fightRules.js';
import {huntFeats} from '../game/xenoRules.js';
import {synergyProgress,synergyFeats} from '../game/ratshotEvolutions.js';
import {shotFeats} from '../game/ratshotRules.js';
import { dbToMeterFill } from './catSound.js';
import { qteRankInfo, qteSkill } from './qteDifficulty.js';
import { t } from '../i18n/index.js';

const STORAGE_KEY = 'catrat-achievements';
const LOUD_FILL = 0.65;
const FAST_CLEAR_SECONDS = 180;
const TELEPORT_CATCH_SECONDS = 10;

export function certifyHunter() { return unlock('certified-hunter'); }

export const ACHIEVEMENTS = [
    { id: 'certified-hunter', name: 'Certified Rat Hunter', detail: 'Complete all eight chapters of the Hunter’s Handbook.' },
    { id: 'first-bite', name: 'First Bite', detail: 'Catch your first rat.' },
    { id: 'garden-asked', name: 'The Garden Asked Nicely', detail: 'Clear a hunt.' },
    { id: 'nine-lives', name: 'Nine Lives, All of Them', detail: 'Win without losing a life.' },
    { id: 'still-hungry', name: 'Still Hungry', detail: 'Win with one heart left.' },
    { id: 'fast-paws', name: 'Fast Paws', detail: 'Win in under 3 minutes.' },
    { id: 'restaurant', name: 'Restaurant Opening', detail: 'Catch 100 rats.', goal: 100, stat: 'catches' },
    { id: 'quiet-smug', name: 'Quiet and Smug', detail: 'Catch 5 rats in one hunt without the sound meter going loud.', goal: 5, stat: 'bestQuiet' },
    { id: 'bush-look', name: 'Bush Look', detail: 'Land 5 pounces that start from inside a bush.', goal: 5, stat: 'bushPounces' },
    { id: 'never-saw', name: 'They Never Saw It', detail: 'Catch a rat while the speed bubble is active.' },
    { id: 'feint', name: 'Feint', detail: 'Miss a skill check, then catch that same kind of rat on the next try.' },
    { id: 'easy-snack', name: 'Easy Snack', detail: 'Catch a dumb rat.' },
    { id: 'snitch', name: 'Snitch', detail: 'Catch a scout while it is still warning the others.' },
    { id: 'three-rounds', name: 'Three Rounds of Teeth', detail: 'Catch a pouncer.' },
    { id: 'full-menu', name: 'Full Menu', detail: 'Catch a dumb rat, a scout, and a pouncer in the same hunt.' },
    { id: 'interrupted', name: 'Interrupted', detail: 'Pounce a rat that is mid-conversation.' },
    { id: 'dog-can-wait', name: 'The Dog Can Wait', detail: 'Escape a dog grab by clearing every skill check.' },
    { id: 'one-free-save', name: 'One Free Save', detail: 'Block a dog bite with a shield bubble.' },
    { id: 'act-smug', name: 'Act Smug', detail: 'Vanish while the dog is hunting you.' },
    { id: 'where-did', name: 'Where Did the Garden Go?', detail: 'Catch a rat within 10 seconds of a teleport bubble.' },
    { id: 'stars', name: 'Stars', detail: 'Get stunned by a bubble and still clear the hunt.' },
    {id:'cheese-runner',name:'Special Delivery',detail:'Deliver one wheel.'},
    {id:'getaway',name:'Getaway Cat',detail:'Escape with three wheels.'},
    {id:'gold-thief',name:'The Big Cheese',detail:'Escape with the golden wheel.'},
    {id:'silent-paws',name:'Silent Paws',detail:'Win on Normal without being spotted.'},
    {id:'vault-ghost',name:'Ghost of the Vault',detail:'Three consecutive unspotted wins.',goal:3,stat:'cleanHeists'},
    {id:'opening-bell',name:'First Rule of Fight Club',detail:'Win your first bout in Rat Fight Club.'},
    {id:'counter-offer',name:'Counter Offer',detail:'Land a counterattack after a perfect dodge.'},
    {id:'not-a-scratch',name:'Not a Scratch',detail:'Win the Fight Club tournament without taking a hit.'},
    {id:'fries-included',name:'Fries Included',detail:'Defeat the Fight Club Champion.'},
    {id:'twelve-times',name:'Twelve Times Better',detail:'Win all six bouts in one run without taking a hit.'},
    {id:'pawl-out',name:'Unlikely Friends',detail:'Escape with Pawl in Project Pawl.'},
    {id:'pawl-hard',name:'Soft Paws',detail:'Escape in Project Pawl on Hard or Nightmare.'},
    {id:'pawl-nightmare',name:'Last Cat Breathing',detail:'Escape in Project Pawl on Nightmare.'},
    {id:'pawl-ghost',name:'Not on the Menu',detail:'Escape in Project Pawl without being caught once.'},
    {id:'casino-first',name:'Beginner’s Luck',detail:'Win a hand or a round at any casino table.'},
    {id:'casino-eyes',name:'Sharp Eyes',detail:'Track the cheese five times in a row in one visit.'},
    {id:'casino-natural',name:'Nine Lives, Twenty-One',detail:'Get three natural blackjacks.'},
    {id:'casino-bluff',name:'Poker Face',detail:'Make every rat fold with a high-card bluff after the flop.'},
    {id:'casino-high',name:'High Roller',detail:'Reach 5,000 chips.'},
    {id:'casino-rich',name:'From Rags to Riches',detail:'Reach 10,000 chips in one visit.'},
    {id:'casino-all',name:'House Cat',detail:'Win at all three Lucky Whisker tables.'},
    {id:'casino-don',name:'Made Cat',detail:'Beat the Don in his own room.'},
    {id:'casino-thief',name:'Paws Off',detail:'Catch the pickpocket before he reaches the door.'},
    {id:'casino-empty',name:'The House Always Wins',detail:'Lose your last chip.'},
    {id:'evo-first',name:'Something Clicked',detail:'Discover a synergy.'},
    {id:'evo-five',name:'Mad Scientist',detail:'Discover 5 different synergies.'},
    {id:'evo-ten',name:'Forbidden Knowledge',detail:'Discover 10 different synergies.'},
    {id:'evo-legend',name:'Beyond Legendary',detail:'Discover a legendary evolution.'},
    {id:'evo-stack',name:'Absolutely Broken',detail:'Activate 5 synergies in one Rat Shot run.'},
    {id:'evo-tank',name:'Overqualified',detail:'Beat the Sardine Tank with 7 active synergies.'},
    {id:'evo-theory',name:'The Theory of Everything',detail:'Discover all 4 legendary evolutions.'},
    {id:'evo-all',name:'I Have Become Cat',detail:'Discover all 14 synergies.'},
    {id:'ratshot-tank',name:'Canned Fish',detail:'Beat the Sardine Tank in Ratshot.'},
    {id:'ratshot-elite',name:'Conduct Unbecoming',detail:'Clear the officers’ lounge and beat the Sardine Tank in one run.'},
    {id:'ratshot-summoner',name:'Wrong Number',detail:'Beat the Summoner in Ratshot.'},
    {id:'ratshot-alien',name:'Close Encounter',detail:'Beat the Visitor in Ratshot.'},
    {id:'ratshot-shake',name:'Shakedown',detail:'Shake out fifteen dizzy rats in one run of Ratshot.'},
    {id:'ratshot-return',name:'Return to Sender',detail:'Shoot a soup can back at the Sardine Tank.'},
    {id:'race-first',name:'Tin Can Champion',detail:'Win a race in the Underground Grand Prix.'},
    {id:'race-dry',name:'Dry Paws',detail:'Win a race without falling off the jump.'},
    {id:'race-dog',name:'Bad Dog, Good Lap',detail:'Win a race with the dog on the track.'},
    {id:'race-ufo',name:'Road Closed',detail:'Win a race after a UFO has taken the road.'},
    {id:'race-cup',name:'Cat Class Hero',detail:'Win a Grand Prix cup.'},
    {id:'inv-archive',name:'Negligible Threat',detail:'Defeat the Archive inside the mothership.'},
    {id:'inv-lives',name:'Perfect Paws',detail:'Open every cage without one wrong arrow.'},
    {id:'inv-dawn',name:'Just Another Morning',detail:'See the sun come up over the backyard.'},
];

const listeners = new Set();

function emptySave() {
    return {
        unlocked: {},
        cleanHeists: 0,
        tablesWon:0,blackjackWins:0,naturals:0,
        catches: 0,
        caughtDumb: 0,
        caughtScout: 0,
        caughtPouncer: 0,
        bushPounces: 0,
        bestQuiet: 0,
        stuns: 0,
        bites: 0,
        wins: 0,
        bestTime: null,
        bestZen: 0
    };
}

function load() {
    try {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        if (!data || typeof data !== 'object') return emptySave();
        return {
            // Trophies of modes that were removed must not count toward the total.
            unlocked: Object.fromEntries(ACHIEVEMENTS.filter(({ id }) => data.unlocked?.[id]).map(({ id }) => [id, data.unlocked[id]])),
            cleanHeists: Number.isInteger(data.cleanHeists) ? Math.max(0,Math.min(3,data.cleanHeists)) : 0,
            tablesWon:Number(data.tablesWon)&7,
            blackjackWins:Number(data.blackjackWins)||0,
            naturals:Number(data.naturals)||0,
            catches: Number(data.catches) || 0,
            caughtDumb: Number(data.caughtDumb) || 0,
            caughtScout: Number(data.caughtScout) || 0,
            caughtPouncer: Number(data.caughtPouncer) || 0,
            bushPounces: Number(data.bushPounces) || 0,
            bestQuiet: Number(data.bestQuiet) || 0,
            stuns: Number(data.stuns) || 0,
            bites: Number(data.bites) || 0,
            wins: Number(data.wins) || 0,
            bestTime: typeof data.bestTime === 'number' && Number.isFinite(data.bestTime) ? data.bestTime : null,
            bestZen: Number(data.bestZen) || 0
        };
    } catch {
        return emptySave();
    }
}

const save = load();

let huntOpen = false;
let loudBroken = false;
let quietCatches = 0;
let bubbleStunned = false;
let teleportLeft = 0;
let feintKind = null;
const kinds = new Set();

let toastEl = null;
let toastTimer = 0;
const toastQueue = [];

function persist() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
        /* private mode */
    }
    listeners.forEach((fn) => fn());
}

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
}

function ensureToast() {
    if (toastEl || typeof document === 'undefined') return toastEl;
    toastEl = document.createElement('div');
    toastEl.className = 'achievement-toast';
    toastEl.hidden = true;
    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);
    return toastEl;
}

function pumpToast() {
    const el = ensureToast();
    if (!el || toastTimer || !toastQueue.length) return;
    const title = toastQueue.shift();
    el.hidden = false;
    el.innerHTML = `<span class="achievement-toast-kicker">${escapeHtml(t('ach.kicker'))}</span><span class="achievement-toast-name">${escapeHtml(title)}</span>`;
    toastTimer = window.setTimeout(() => {
        toastTimer = 0;
        if (!toastQueue.length) el.hidden = true;
        pumpToast();
    }, 2400);
}

function unlock(id) {
    if (save.unlocked[id]) return null;
    const def = ACHIEVEMENTS.find((entry) => entry.id === id);
    if (!def) return null;
    save.unlocked[id] = Date.now();
    persist();
    const name = t('ach.' + id + '.name');
    toastQueue.push(name);
    pumpToast();
    return name;
}

/** The night is over. Answers the names of the trophies that are new. */
export function noteFinale({ flawless }) {
    return [unlock('inv-archive'), flawless && unlock('inv-lives'), unlock('inv-dawn')].filter(Boolean);
}

function grant(titles, id) {
    const name = unlock(id);
    if (name) titles.push(name);
}

export function noteSynergies(game) {
    const progress = synergyProgress(game?.evolutions);
    for (const id of synergyFeats(progress,game?.evolutions.size)) unlock(id);
    return progress;
}

export function onAchievementsChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function unlockedAchievementIds() {
    return Object.keys(save.unlocked);
}

/** Rats caught in all hunts so far. The Rat King keeps count too. */
export const totalCatches = () => save.catches;

export function unlockedAchievementCount() {
    return Object.keys(save.unlocked).length;
}

export function achievementSummary() {
    const done = unlockedAchievementCount();
    return `${done}/${ACHIEVEMENTS.length}`;
}

export function bestHuntTime() {
    return save.bestTime;
}

function statCell(label, value) {
    return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
}

/** Current adaptive skill-check level, shown above the stats. */
export function skillRankHtml(level, fixed = false) {
    const info = qteRankInfo(level);
    const pips = Array.from({ length: info.total }, (_, i) =>
        `<span class="ach-skill-pip${i < info.rank ? ' is-on' : ''}"></span>`).join('');
    return `<div class="ach-skill${info.top ? ' is-top' : ''}" data-skill-rank="${info.rank}">
        <p class="ach-skill-label">${escapeHtml(t('ach.skillRank'))}</p>
        <p class="ach-skill-name">${escapeHtml(t('ach.rank.' + info.name.toLowerCase()) || info.name)}
            <span class="ach-skill-pips" role="img" aria-label="${escapeHtml(t('ach.rankOf', { rank: info.rank, total: info.total }))}">${pips}</span>
        </p>
        <p class="ach-skill-hint">${escapeHtml(fixed ? t('settings.skillFixedHint') : info.top ? t('ach.rankTop') : t('ach.rankEase', { n: 4 }))}</p>
    </div>`;
}

export function renderAchievementsHtml() {
    const done = Object.keys(save.unlocked).length;
    const stats = `<dl class="ach-stats">
        ${statCell(t('ach.ratsEaten'), save.catches)}
        ${statCell(t('ach.dumb'), save.caughtDumb)}
        ${statCell(t('ach.scouts'), save.caughtScout)}
        ${statCell(t('ach.pouncers'), save.caughtPouncer)}
        ${statCell(t('ach.stunned'), save.stuns)}
        ${statCell(t('ach.bites'), save.bites)}
        ${statCell(t('ach.wins'), save.wins)}
        ${statCell(t('ach.bestClear'), save.bestTime > 0 ? formatHuntTime(save.bestTime) : '—')}
        ${statCell(t('ach.bestZen'), save.bestZen || '—')}
    </dl>`;
    const rows = ACHIEVEMENTS.map((entry) => {
        const got = Boolean(save.unlocked[entry.id]);
        const progress = !got && entry.goal
            ? `<p class="ach-progress">${Math.min(save[entry.stat] || 0, entry.goal)}/${entry.goal}</p>`
            : '';
        return `<li data-achievement="${entry.id}" class="ach-row${got ? ' is-unlocked' : ' is-locked'}">
            <span class="ach-mark" aria-hidden="true">${got ? '★' : '○'}</span>
            <div>
                <p class="ach-name">${escapeHtml(t('ach.' + entry.id + '.name'))}</p>
                <p class="ach-detail">${escapeHtml(t('ach.' + entry.id + '.detail'))}</p>
                ${progress}
            </div>
        </li>`;
    }).join('');
    return `<p class="ach-summary">${t('ach.summary', { done, total: ACHIEVEMENTS.length })}</p>${skillRankHtml(qteSkill.level, qteSkill.fixed !== null)}${stats}<ul class="ach-list">${rows}</ul>`;
}

export function beginHunt() {
    endHunt();
    huntOpen = true;
    loudBroken = false;
    quietCatches = 0;
    bubbleStunned = false;
    teleportLeft = 0;
    feintKind = null;
    kinds.clear();
}

export function endHunt() {
    if (!huntOpen) return [];
    huntOpen = false;
    if (quietCatches > save.bestQuiet) {
        save.bestQuiet = quietCatches;
        persist();
    }
    quietCatches = 0;
    feintKind = null;
    teleportLeft = 0;
    return [];
}

export function tick(delta, decibels, leaping) {
    if (!huntOpen) return;
    if (teleportLeft > 0) teleportLeft = Math.max(0, teleportLeft - delta);
    if (!leaping && dbToMeterFill(decibels) > LOUD_FILL) loudBroken = true;
}

export function noteCatch(info) {
    if (!huntOpen || !info?.kind) return [];
    const titles = [];
    save.catches += 1;
    if (info.kind === 'dumb') save.caughtDumb += 1;
    else if (info.kind === 'scout') save.caughtScout += 1;
    else if (info.kind === 'pouncer') save.caughtPouncer += 1;
    if (!loudBroken) {
        quietCatches += 1;
        if (quietCatches > save.bestQuiet) save.bestQuiet = quietCatches;
    }
    persist();

    grant(titles, 'first-bite');
    if (save.catches >= 100) grant(titles, 'restaurant');
    if (!loudBroken && quietCatches >= 5) grant(titles, 'quiet-smug');
    if (info.speed) grant(titles, 'never-saw');
    if (feintKind && feintKind === info.kind) grant(titles, 'feint');
    feintKind = null;
    if (info.kind === 'dumb') grant(titles, 'easy-snack');
    if (info.kind === 'scout' && info.warning) grant(titles, 'snitch');
    if (info.kind === 'pouncer') grant(titles, 'three-rounds');
    kinds.add(info.kind);
    if (kinds.has('dumb') && kinds.has('scout') && kinds.has('pouncer')) grant(titles, 'full-menu');
    if (info.chatting) grant(titles, 'interrupted');
    if (teleportLeft > 0) grant(titles, 'where-did');
    return titles;
}

export function noteBushPounce(fromBush) {
    if (!huntOpen || !fromBush) return;
    save.bushPounces += 1;
    persist();
    if (save.bushPounces >= 5) unlock('bush-look');
}

export function noteMiss(kind) {
    if (!huntOpen || !kind) return;
    feintKind = kind;
}

export function noteDogEscape() {
    if (!huntOpen) return;
    unlock('dog-can-wait');
}

export function noteShieldSave() {
    if (!huntOpen) return;
    unlock('one-free-save');
}

export function noteInvulnSave() {
    if (!huntOpen) return;
    unlock('act-smug');
}

export function noteTeleport() {
    if (!huntOpen) return;
    teleportLeft = TELEPORT_CATCH_SECONDS;
}

export function noteStun() {
    if (!huntOpen) return;
    save.stuns += 1;
    persist();
}

export function noteDogBite() {
    if (!huntOpen) return;
    save.bites += 1;
    persist();
}

export function noteCasino({table,cash,won,streak,natural,bluff,don,thief}){
    const titles=[];
    if(don)grant(titles,'casino-don');
    if(thief)grant(titles,'casino-thief');
    if(won){
        grant(titles,'casino-first');
        save.tablesWon |= 1<<table;
        if(save.tablesWon===7)grant(titles,'casino-all');
        if(table===1)save.blackjackWins++;
    }
    if(natural && ++save.naturals>=3)grant(titles,'casino-natural');
    if(streak>=5)grant(titles,'casino-eyes');
    if(bluff)grant(titles,'casino-bluff');
    if(cash>=5000)grant(titles,'casino-high');
    if(cash>=10000)grant(titles,'casino-rich');
    if(cash===0)grant(titles,'casino-empty');
    persist();
    return {titles,visor:save.blackjackWins>=10};
}

export function noteDelivery(){return unlock('cheese-runner');}

export function breakHeistStreak(){
    if(save.cleanHeists){save.cleanHeists=0;persist();}
}

export function noteHeist(result,game){
    const {streak,awards}=heistProgress(save.cleanHeists,result,game);
    save.cleanHeists=streak;
    const titles=[];
    for(const id of awards)grant(titles,id);
    persist();
    return {streak,titles};
}

/** Returns the names of achievements this run of Project Pawl unlocked. */
export function noteHunt(result,game){
    const titles=[];
    for(const id of huntFeats(result,game))grant(titles,id);
    return titles;
}

/** Returns the names of achievements this run of Ratshot unlocked. */
export function noteRatshot(result,game){
    const titles=[];
    for(const id of [...shotFeats(result,game),...synergyFeats(synergyProgress(game.evolutions),game.evolutions?.size,result==='won' && game.encounter==='tank')])grant(titles,id);
    return titles;
}

/** Returns the names of achievements a race or a cup unlocked. See raceFeats. */
export function noteRace(feats) {
    const titles = [];
    for (const id of feats) grant(titles,id);
    return titles;
}

/** Returns the names of achievements this Fight Club event unlocked. */
export function noteFightEvent(event,game){
    const titles=[];
    for(const id of fightFeats(event,game))grant(titles,id);
    return titles;
}

export function noteZenScore(marks) {
    const total = Number(marks) || 0;
    if (total <= save.bestZen) return;
    save.bestZen = total;
    persist();
}

export function noteBubbleStun() {
    if (!huntOpen) return;
    bubbleStunned = true;
}

export function noteWin({ elapsed = 0, lives = 0 } = {}) {
    if (!huntOpen) return [];
    const stunned = bubbleStunned;
    const titles = [];
    save.wins += 1;
    save.bestTime = huntRecord(elapsed, save.bestTime).best;
    persist();
    grant(titles, 'garden-asked');
    if (lives >= 9) grant(titles, 'nine-lives');
    if (lives === 1) grant(titles, 'still-hungry');
    if (elapsed < FAST_CLEAR_SECONDS) grant(titles, 'fast-paws');
    if (stunned) grant(titles, 'stars');
    endHunt();
    return titles;
}
