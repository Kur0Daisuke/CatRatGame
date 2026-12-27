/** When the tin knocks, bursts and locks each card, in seconds. Cards lock from the plainest to the rarest. */
export function revealPlan(tiers,crate = true) {
    const best = Math.max(...tiers), knocks = crate ? Array.from({length:best+1},(_,i) => .24+i*.2) : [], burst = crate ? .24+(best+1)*.2 : 0;
    const order = tiers.map((tier,i) => [tier,i]).sort((a,b) => a[0]-b[0] || a[1]-b[1]).map(([,i]) => i), locks = [];
    let at = burst+.42; for (const i of order) { if (locks.length) at += .2; if (tiers[i] > 1) at += .16*tiers[i]; locks.push({i,at}); }
    return {best,knocks,burst,locks,end:at+.12};
}
