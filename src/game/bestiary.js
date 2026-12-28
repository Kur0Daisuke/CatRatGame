/** Everybody the cat writes about, chapter by chapter. A page needs texts under `notes.<id>` and a portrait in public/journal. */
export const CHAPTERS = [
    {id:'yard',parts:[{pages:['dumb','scout','pouncer','golden','council','burglar','shiba','shadow','scarecrow','harvester']}]},
    // The story: one page for every Royal Seal and what the cat makes of them. See royalSeals.js.
    {id:'royal',parts:[{pages:['seal-heist','seal-fight','seal-lab','seal-casino','seal-ratshot','seal-race']},{id:'clues',pages:['crest','portrait','below']},{id:'hunters',pages:['wanted','royal-guard']}]},
    {id:'heist',parts:[{pages:['heist-dumb','heist-scout','heist-pouncer']}]},
    {id:'fight',parts:[{pages:['rookie','boxer','ninja','tank','twins','fight-champion','rogue']}]},
    {id:'casino',parts:[{pages:['shuffler','sharks','nicky','slick','squint','vinnie','dolly','moe','bouncer','pickpocket','don']}]},
    {id:'lab',parts:[{pages:['xenorat','pawl']}]},
    {id:'ratshot',parts:[
        {pages:['recruit','shield','shot-pouncer','sniper','officer','berserker','shot-boxer','shot-scout','medic','shot-ninja','grenadier','engineer','turret','juggernaut']},
        {id:'elite',pages:['enraged','armored','volatile','vampiric','electric','commander','duplicating']},
        {id:'boss',pages:['tank-boss','champion','summoner','alien']}
    ]}
];
export const pagesOf = chapter => chapter.parts.flatMap(part => part.pages);
export const PAGES = CHAPTERS.flatMap(pagesOf);

/** Names that mean somebody else in another mode. */
const FIGHTERS = {twin:'twins',champion:'fight-champion'};
const SOLDIERS = {boxer:'shot-boxer',pouncer:'shot-pouncer',ninja:'shot-ninja',scout:'shot-scout'};
/** Casino regulars by the seat they hold. */
const REGULARS = {'cups-dealer':'shuffler','snap-dealer':'nicky','bouncer2':'bouncer',guard:'bouncer',thief:'pickpocket'};
export const fighterPage = kind => FIGHTERS[kind] ?? kind;
export const soldierPage = kind => SOLDIERS[kind] ?? kind;
export const regularPage = id => id.startsWith('poker-') ? 'sharks' : REGULARS[id] ?? id;

const KEY = 'catrat-bestiary-v1';

export function createBestiary(storage) {
    const seen = new Set(), read = new Set(), listeners = new Set();
    try {
        const saved = JSON.parse(storage?.getItem(KEY) || '{}');
        for (const [into,ids] of [[seen,saved.seen],[read,saved.read]])
            if (Array.isArray(ids)) for (const id of ids) if (PAGES.includes(id)) into.add(id);
    } catch { /* A damaged or blocked save starts an empty journal. */ }
    function save() {
        try { storage?.setItem(KEY,JSON.stringify({seen:[...seen],read:[...read]})); } catch { /* private mode */ }
    }
    return {
        /** The cat has met somebody. Cheap enough to call every frame. */
        see(id) {
            if (seen.has(id) || !PAGES.includes(id)) return false;
            seen.add(id);
            save();
            for (const listener of listeners) listener(id);
            return true;
        },
        met: id => seen.has(id),
        fresh: id => seen.has(id) && !read.has(id),
        get unread() { return [...seen].filter(id => !read.has(id)); },
        get count() { return seen.size; },
        read(id) {
            if (!seen.has(id) || read.has(id)) return;
            read.add(id);
            save();
            for (const listener of listeners) listener(null);
        },
        tally(chapter) { const pages = pagesOf(chapter); return {n:pages.filter(id => seen.has(id)).length,all:pages.length}; },
        onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
}
function browserStorage() {
    try { return globalThis.localStorage; } catch { return null; }
}
export const bestiary = createBestiary(browserStorage());
