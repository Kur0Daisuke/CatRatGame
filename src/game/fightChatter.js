// Who says what in the arena. Text lives in the language files under fight.film, fight.taunt and fight.hurtTaunt.
export const FILM_SETS = 7;
export const TAUNTS = {rookie:5, boxer:5, ninja:5, tank:5, twins:4, champion:5, rogue:3};
export const HURT_TAUNTS = 4;
export const DUEL_SETS = 3;

/** Draws 0 to count-1 in random order, and reshuffles without repeating the last one. */
export function shuffled(count, random = Math.random) {
    let bag = [], last = -1;
    return () => {
        if (!bag.length) bag = Array.from({length:count},(_,i) => i).filter(i => i !== last || count === 1);
        [last] = bag.splice(Math.floor(random()*bag.length),1);
        return last;
    };
}

/** Taunts from the opponents, and one spectator with strong feelings about falling timber. */
export function fightChatter(say, random = Math.random) {
    const next = {hurt:shuffled(HURT_TAUNTS,random)};
    for (const [who,count] of Object.entries(TAUNTS)) next[who] = shuffled(count,random);
    let wait = 0, reply = null, crowdRest = 0;

    function taunt(game) {
        const foes = game.rivals.filter(f => f.hp > 0 && !f.hidden);
        if (!foes.length) return;
        const [foe,partner] = foes;
        if (game.phase === 'fight') for (const talker of foes) game.showOff(talker);
        if (foe.kind !== 'twin') { say(foe,`fight.taunt.${foe.kind}.${next[foe.kind]()}`); return; }
        // The twins finish each other's sentences, so a lone twin has nothing to say.
        if (!partner) return;
        const n = next.twins();
        say(foe,`fight.taunt.twins.${n}.a`);
        reply = {foe:partner, key:`fight.taunt.twins.${n}.b`, t:.9};
    }
    return {
        round(quiet = false) { wait = quiet ? 6 : 1.5; reply = null; crowdRest = 0; },
        event(event, game) {
            if (event.type === 'crushed' && crowdRest <= 0) { crowdRest = 4; say('crowd','fight.caesar',event); }
            if (event.type === 'rogue') say(game.foes.at(-1),`fight.taunt.rogue.${next.rogue()}`);
            if (event.type === 'hurt' && game.hearts > 0 && random() < .55) {
                const foe = game.rivals.find(f => f.hp > 0 && !f.hidden);
                if (foe) { say(foe,`fight.hurtTaunt.${next.hurt()}`); reply = null; wait = Math.max(wait,5); }
            }
        },
        update(dt, game) {
            crowdRest -= dt;
            if (game.phase !== 'enter' && game.phase !== 'fight') return;
            if (reply && (reply.t -= dt) <= 0) {
                if (reply.foe.hp > 0) say(reply.foe,reply.key);
                reply = null;
            }
            if ((wait -= dt) > 0) return;
            // Between attacks only, so nobody talks over a warning.
            if (game.phase === 'fight' && game.rivals.some(f => f.hp > 0 && f.state !== 'stalk')) return;
            wait = 7+4*random();
            taunt(game);
        }
    };
}
