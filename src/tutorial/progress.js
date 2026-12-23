export const chapters = [
    ['Finding Your Paws','Look around and follow the paw prints.'],
    ['The Silent Hunter','Compare running with sneaking. Watch the sound meter.'],
    ['Your First Catch','Aim at a rat and wait until you can pounce.'],
    ['Perfect Timing','Stop the marker in the target zone at three speeds.'],
    ['Know Your Enemy','Counter a fake-out, a whistle and a pouncer.'],
    ['Hide and Seek','Lose a pursuer in a bush and climb a tree.'],
    ['Beware of the Dog','Dodge a dash and escape a grab.'],
    ['The Final Hunt','Catch all three kinds of rat while the dog patrols.']
];

const key = 'catrat-training-v1';
export function trainingProgress(storage) {
    let done = 0, veteran = false;
    try {
        const saved = storage.getItem(key);
        if (saved !== null) {
            const data = JSON.parse(saved);
            if (Number.isInteger(data.done)) done = Math.max(0, Math.min(chapters.length,data.done));
            veteran = data.veteran === true;
        } else {
            const old = JSON.parse(storage.getItem('catrat-achievements') || '{}') || {};
            veteran = old.catches > 0 || old.wins > 0 || old.bestZen > 0 || old.bites > 0 ||
                !!old.unlocked?.['first-bite'] || storage.getItem('catrat-zen-unlocked') === '1';
        }
    } catch { /* Session-only progress when browser storage is unavailable. */ }
    function save() {
        try { storage.setItem(key,JSON.stringify({done,veteran})); } catch { /* keep in memory */ }
    }
    save();
    return {
        get done() { return done; },
        get unlocked() { return veteran || done === chapters.length; },
        skip() { veteran = true; save(); },
        pass(i) {
            if (i !== done || done === chapters.length) return false;
            done++;
            save();
            return true;
        },
        debug(complete) {
            veteran = false;
            done = complete ? chapters.length : 0;
            save();
        }
    };
}
let storage;
try { storage = globalThis.localStorage; } catch { /* restricted browser */ }
export const progress = trainingProgress(storage);
