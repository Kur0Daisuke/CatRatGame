import { noteSynergies, onAchievementsChange, unlockedAchievementCount } from '../systems/achievements.js';
import { isZenUnlocked } from './zenRules.js';
import { t } from '../i18n/index.js';

const STORAGE_KEY = 'catrat-wardrobe';

/** Coat colors earned by filling the achievement list. */
export const COAT_MILESTONES = [
    { id: 'orange', need: 5, label: 'Orange' },
    { id: 'white', need: 10, label: 'White' },
    { id: 'blue', need: 15, label: 'Blue' }
];

/** Coats earned by a specific feat, not the achievement count. */
export const SPECIAL_COATS = [
    { id: 'moonstone', label: 'Moonstone', how: 'Reach Zen rank 6.' },
    { id: 'midnight', label: 'Midnight', how: 'Win three consecutive heists without being spotted.' },
    { id: 'scarred', label: 'Battle-scarred', how: 'Win the Fight Club tournament without taking a hit.' },
    { id: 'green', label: 'Alien Green', how: 'Overload all three Harvester cores.' },
    { id: 'nebula', label: 'Nebula', how: 'Defeat the Harvester with Alien Green unlocked.' },
    { id: 'tuxedo', label: 'Tuxedo', how: 'Buy it from Slick at the Lucky Whisker.' },
    { id: 'tiger', label: 'Tiger', how: 'Buy it from Slick at the Lucky Whisker.' },
    { id: 'gold', label: 'Solid Gold', how: 'Buy it from Slick at the Lucky Whisker.' },
    { id: 'camo', label: 'Camouflage', how: 'Clear the officers’ lounge in Ratshot and beat the Sardine Tank.' },
    { id: 'checkered', label: 'Checkered', how: 'Win a Grand Prix cup.' },
    { id: 'comet', label: 'Comet', how: 'Defeat the Harvester with Nebula unlocked.' }
];

export const HATS = [
    { id: 'collar', label: 'Hunter’s collar', how: 'Reach Zen rank 4.' },
    { id: 'royal', label: 'Backyard crown', how: 'Reach Zen rank 10.' },
    { id: 'protector', label: 'Protector’s crown', how: 'Bring the sun back to the backyard.' },
    { id: 'propeller', label: 'Propeller cap', how: 'Buy it from Slick at the Lucky Whisker.' },
    { id: 'fedora', label: 'Mob fedora', how: 'Buy it from Slick at the Lucky Whisker.' },
    { id: 'don', label: 'The Don’s hat', how: 'Beat the Don in his own room.' },
    { id: 'crown', label: 'Cheese crown', how: 'Buy it from Slick at the Lucky Whisker.' },
    { id: 'visor', label: 'Dealer’s visor', how: 'Win ten blackjack rounds.' },
    { id: 'aces', label: 'Ace of hearts', how: 'Win a poker showdown.' },
    { id: 'velvet', label: 'Velvet fedora', how: 'Buy at Tailor & Tail.' },
    { id: 'jade', label: 'Jade fedora', how: 'Buy at Tailor & Tail.' },
    { id: 'thief', label: 'Thief hat', how: 'Escape with the golden cheese.' },
    { id: 'headband', label: 'Boxer headband', how: 'Win the Fight Club tournament.' },
    { id: 'belt', label: 'Champion belt', how: 'Defeat the Fight Club Champion.' },
    { id: 'alchemist', label: 'The Alchemist', how: 'Discover all 13 Rat Shot synergies.', rarity:'mythic' },
    { id: 'gloves', label: 'Golden boxing gloves', how: 'Defeat the Iron Champion in Rat Shot.' },
    { id: 'helmet', label: 'Military helmet', how: 'Beat the Sardine Tank in Ratshot.' },
    { id: 'hood', label: 'Ritual hood', how: 'Beat the Summoner in Ratshot.' },
    { id: 'antenna', label: 'Foil antenna', how: 'Beat the Visitor in Ratshot.' },
    { id: 'racer', label: 'Racing helmet', how: 'Win a race in the Underground Grand Prix.' },
    { id: 'graduate', label: 'Graduation cap', how: 'Complete the Hunter’s Handbook.' },
    { id: 'tophat', label: 'Top hat', how: 'Spin the menu cat until it dances.' },
    { id: 'fisher', label: 'Fisherman hat', how: 'Find the quiet door and open Zen.' },
    { id: 'christmas', label: 'Christmas hat', free: true },
    { id: 'wizard', label: 'Wizard hat', free: true }
];

const listeners = new Set();

function emptyState() {
    return {
        coats: {},
        hats: {},
        equippedCoat: 'original',
        equippedHat: null
    };
}

function load() {
    try {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        if (!data || typeof data !== 'object') return emptyState();
        return {
            coats: data.coats && typeof data.coats === 'object' ? data.coats : {},
            hats: data.hats && typeof data.hats === 'object' ? data.hats : {},
            equippedCoat: typeof data.equippedCoat === 'string' ? data.equippedCoat : 'original',
            equippedHat: typeof data.equippedHat === 'string' ? data.equippedHat : null
        };
    } catch {
        return emptyState();
    }
}

const state = load();

function persist() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
        /* private mode */
    }
    listeners.forEach((fn) => fn());
}

function announce(text) {
    if (typeof document === 'undefined') return;
    let el = document.querySelector('.wardrobe-toast');
    if (!el) {
        el = document.createElement('div');
        el.className = 'wardrobe-toast';
        el.setAttribute('role', 'status');
        document.body.appendChild(el);
    }
    el.hidden = false;
    el.textContent = text;
    window.clearTimeout(announce.timer);
    announce.timer = window.setTimeout(() => {
        el.hidden = true;
    }, 2600);
}

export function onWardrobeChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function coatMilestone(id) {
    return COAT_MILESTONES.find((coat) => coat.id === id) || null;
}

export function coatLockedCopy(id) {
    const milestone = coatMilestone(id);
    if (milestone) return t('coat.lockedMilestone', { coat: t('coat.' + id), n: milestone.need });
    const special = SPECIAL_COATS.find((coat) => coat.id === id);
    if (special) return t('coat.' + id + '.how');
    return t('coat.locked');
}

/**
 * @param {string} id
 * @param {{ silent?: boolean }} [options]
 * @returns {boolean} true the first time this coat is earned
 */
export function unlockCoat(id, { silent = false } = {}) {
    if (!id || id === 'original' || state.coats[id]) return false;
    const milestone = coatMilestone(id);
    const special = SPECIAL_COATS.find((coat) => coat.id === id);
    if (!milestone && !special) return false;
    state.coats[id] = true;
    persist();
    if (!silent) announce(t('coat.unlocked', { coat: t('coat.' + id) }));
    return true;
}

export function isCoatUnlocked(id) {
    if (!id || id === 'original') return true;
    return Boolean(state.coats[id]);
}

export function isHatUnlocked(id) {
    const def = HATS.find((hat) => hat.id === id);
    if (def?.free) return true;
    return Boolean(id && state.hats[id]);
}

export function equippedCoatId() {
    return isCoatUnlocked(state.equippedCoat) ? state.equippedCoat : 'original';
}

export function equippedHatId() {
    return isHatUnlocked(state.equippedHat) ? state.equippedHat : null;
}

export function setEquippedCoat(id) {
    const next = !id || id === 'original' || isCoatUnlocked(id) ? (id || 'original') : 'original';
    if (state.equippedCoat === next) return;
    state.equippedCoat = next;
    persist();
}

export function setEquippedHat(id) {
    const next = id && isHatUnlocked(id) ? id : null;
    if (state.equippedHat === next) return;
    state.equippedHat = next;
    persist();
}

/**
 * @param {string} id
 * @param {{ equip?: boolean, silent?: boolean }} [options]
 * @returns {boolean} true the first time this hat is earned
 */
export function unlockHat(id, { equip = false, silent = false } = {}) {
    const def = HATS.find((hat) => hat.id === id);
    if (!def || state.hats[id]) return false;
    state.hats[id] = true;
    if (equip) state.equippedHat = id;
    persist();
    if (!silent) announce(t('hat.unlocked', { hat: t('hat.' + id) }));
    return true;
}

function syncCoats(toast) {
    const count = unlockedAchievementCount();
    const fresh = [];
    for (const coat of COAT_MILESTONES) {
        if (count < coat.need || state.coats[coat.id]) continue;
        state.coats[coat.id] = true;
        fresh.push(coat);
    }
    if (!fresh.length) return;
    persist();
    if (toast) fresh.forEach((coat) => announce(t('coat.unlocked', { coat: t('coat.' + coat.id) })));
}

export function syncSynergyRewards(game) {
    const progress = noteSynergies(game);
    return progress.complete && unlockHat('alchemist',{silent:true});
}

syncSynergyRewards();
syncCoats(false);
if (isZenUnlocked()) unlockHat('fisher', { silent: true });
onAchievementsChange(() => syncCoats(true));
