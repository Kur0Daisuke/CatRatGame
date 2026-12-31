import { bestiary } from './bestiary.js';

// The story of the Rat Kingdom (GATO_RATO_STORY.md) without a scene: one Royal Seal for the first win in each of the six
// operations under the lawn. A seal is a page in the cat's journal, so it is saved, counted and announced there.

/** In the order of the trophies in the cabinet. */
export const SEAL_ROOMS = ['heist', 'fight', 'lab', 'casino', 'ratshot', 'race'];
export const sealPage = room => 'seal-' + room;
/** What the cat works out for itself once it holds this many different seals. */
export const CLUES = [[2, 'crest'], [4, 'portrait'], [6, 'below']];

/** Chapter of the story: I the yard, II two seals, III four, IV all six. The last burrow is chapter V. */
export const chapterOf = count => count >= 6 ? 4 : count >= 4 ? 3 : count >= 2 ? 2 : 1;

/** Rooms that were already won before seals existed, as far as older saves remember. */
export function wonBefore({ awards = [], fight = 0, chips = 0, race = false, souvenirs = [] } = {}) {
    const proof = {
        heist: awards.includes('getaway'), fight: fight > 0, lab: awards.includes('pawl-out'),
        casino: chips > 1000, ratshot: awards.includes('ratshot-tank'), race
    };
    return SEAL_ROOMS.filter(room => proof[room] || souvenirs.includes(room));
}

export function createSeals(book = bestiary) {
    const held = () => SEAL_ROOMS.filter(room => book.met(sealPage(room)));
    return {
        /** True once the King and the cat fight on the same side. The yard hears about it as well. */
        allied: false,
        has: room => book.met(sealPage(room)),
        get count() { return held().length; },
        get rooms() { return held(); },
        get chapter() { return chapterOf(held().length); },
        /** The first win in a room pays its seal. Answers how many the cat has now, or 0 when nothing is new. */
        award(room) {
            if (!SEAL_ROOMS.includes(room) || !book.see(sealPage(room))) return 0;
            const count = held().length;
            for (const [need, page] of CLUES) if (count >= need) book.see(page);
            return count;
        }
    };
}
export const seals = createSeals();

const KITTEN = 3, KINGDOM = 6, EXPLOITS = 2, WANTED = 4, ALLY = 4;
/**
 * What the rats of the yard say about the kingdom, as a key and the number of its lines, or null. They only mention what
 * this cat has really done.
 */
export function gossip({ count, rooms, allied = false }, random = Math.random) {
    if (allied) return random() < 0.3 ? ['dlg.royal.ally', ALLY] : null;
    if (count < 2) return random() < 0.12 && !count ? ['dlg.royal.kitten', KITTEN] : rooms.length && random() < 0.15 ? ['dlg.royal.' + rooms[0], EXPLOITS] : null;
    if (random() >= 0.24) return null;
    if (count >= 4 && random() < 0.35) return ['dlg.royal.wanted', WANTED];
    return random() < 0.45 ? ['dlg.royal.any', KINGDOM] : ['dlg.royal.' + rooms[Math.floor(random() * rooms.length)], EXPLOITS];
}
