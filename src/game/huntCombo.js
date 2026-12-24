import { zenMarkForKind } from './zenRules.js';

export const MAX_COMBO = 5;
export const GOLDEN_BONUS = 500;
/** Rats that scatter from a catch are not counted as noticing the cat (seconds). */
const GRACE = 2.5;

/** Points for a chain of catches. The multiplier grows until a rat spots the cat. */
export function createHuntCombo() {
    let chain = 0, best = 0, points = 0, grace = 0;
    return {
        reset() { chain = best = points = grace = 0; },
        update(dt) { grace = Math.max(0, grace - dt); },
        caught(kind, golden = false) {
            chain++;
            best = Math.max(best, chain);
            grace = GRACE;
            const times = Math.min(chain, MAX_COMBO);
            const gained = (zenMarkForKind(kind) + (golden ? GOLDEN_BONUS : 0)) * times;
            points += gained;
            return { times, gained };
        },
        /** Ends the chain and returns how long it was. Being noticed is forgiven right after a catch. */
        broken(reason) {
            if (reason === 'noticed' && grace > 0) return 0;
            const lost = chain;
            chain = 0;
            return lost;
        },
        get times() { return Math.min(chain, MAX_COMBO); },
        get best() { return best; },
        get points() { return points; }
    };
}
