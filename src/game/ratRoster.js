export const RAT_TOTAL = 50;
const RAT_KINDS = ['dumb', 'scout', 'pouncer'];

/** Each hunt gets a fresh mix. Every type shows up at least once. */
export function rollRatRoster(total = RAT_TOTAL) {
    const roster = [...RAT_KINDS];
    for (let i = roster.length; i < total; i++) {
        roster.push(RAT_KINDS[Math.floor(Math.random() * RAT_KINDS.length)]);
    }
    return roster;
}
