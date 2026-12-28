import { STAGE } from '../game/casinoLayout.js';

// Each set contains every song once. Keep the last song across visits, too.
export function createSetlist(songs, random = Math.random) {
    let remaining = [], last;
    return requested => {
        if (!remaining.length) remaining = [...songs];
        const choices = remaining.length > 1 ? remaining.filter(song => song !== last) : remaining;
        // An encore from earlier in the set should not displace an unplayed song.
        if (requested != null && requested !== last && songs.includes(requested)) {
            last = requested;
            const index = remaining.indexOf(last);
            if (index >= 0) remaining.splice(index, 1);
            return last;
        }
        last = choices[Math.floor(random() * choices.length)];
        remaining.splice(remaining.indexOf(last), 1);
        return last;
    };
}

export function createBand(songs, random = Math.random) {
    const draw = createSetlist(songs, random);
    let current = null, queued = null;
    return {
        songs,
        get current() { return current; },
        get queued() { return queued; },
        // An edit is valid only while the original paid request is still pending.
        request(song, replacing = null) {
            if (!current || queued !== replacing || queued === song || current === song || !songs.includes(song)) return false;
            queued = song;
            return true;
        },
        next() {
            current = draw(queued);
            queued = null;
            return current;
        },
        clear() { current = queued = null; }
    };
}

// The front row sits about 1.2 units from the stage centre. Keep a quiet
// background level even at the far end of the room.
export function bandLevel(position) {
    const distance = Math.hypot(position.x - STAGE.x, position.z - STAGE.z);
    const range = Math.max(0, distance - 1.2) / 5.5;
    return .18 + .82 / (1 + range * range);
}
