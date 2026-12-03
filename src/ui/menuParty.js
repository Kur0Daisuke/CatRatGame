/** Beat map for Sugar High Pursuit (150 BPM, ~2:59). */
const BPM = 150;
const BEAT = 60 / BPM;

export const PARTY_SPINS = 20;
export const PARTY_DURATION = 179.2;

const DISCO_COLORS = ['#ff3d8a', '#3dffe4', '#ffe14a', '#7c5cff', '#ff6a2c', '#4d9bff'];

function wrap01(value) {
    return value - Math.floor(value);
}

/** One smooth hump each `every` beats. `widthBeats` is how long the hump lasts. */
function beatBurst(time, every, widthBeats) {
    const frac = wrap01(time / BEAT / every);
    const width = widthBeats / every;
    if (frac >= width || width <= 0) return 0;
    return Math.sin((frac / width) * Math.PI);
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

/**
 * Spin rate (radians/sec) and light energy for a moment in the track.
 * Positive omega follows the direction the cat was spun to start the party.
 */
export function partyFrame(time, direction) {
    const t = ((time % PARTY_DURATION) + PARTY_DURATION) % PARTY_DURATION;
    const dir = direction < 0 ? -1 : 1;
    let omega = 0;
    let bob = 0;
    let tilt = 0;
    let energy = 0.4;
    let flicker = 1;
    let kick = 0;

    if (t < 12.8) {
        // Intro: hits on every 4th beat, then every 2nd, speeding up slightly.
        const u = t / 12.8;
        const every = u < 0.5 ? 4 : 2;
        const env = beatBurst(t, every, 0.9);
        omega = dir * (3.6 + u * 8.5) * env;
        bob = env * 0.035;
        energy = 0.26 + u * 0.38;
        flicker = 0.45 + env * 0.55;
        kick = env;
    } else if (t < 38.4) {
        // Main groove: one turn per beat, brighter on the snares (2 and 4).
        const beatInBar = Math.floor(t / BEAT) % 4;
        const snare = beatInBar === 1 || beatInBar === 3 ? 1.22 : 1;
        kick = beatBurst(t, 1, 0.24);
        omega = dir * (Math.PI * 2 / BEAT) * snare * (1 + 0.08 * kick);
        bob = kick * 0.05;
        energy = 0.84;
        flicker = 1;
    } else if (t < 64) {
        // Verse: half-time accents, with short bursts on the vocal chops.
        const local = t - 38.4;
        const env = beatBurst(local, 2, 0.72);
        omega = dir * 12.2 * env;
        kick = env * 0.65;
        const chops = [1.7, 4.4, 6.9, 9.8, 12.6, 15.9, 18.4, 21.2, 23.7];
        for (const chop of chops) {
            const age = local - chop;
            if (age >= 0 && age < 0.16) {
                const burst = Math.sin((age / 0.16) * Math.PI);
                omega += dir * 30 * burst;
                kick = Math.max(kick, burst);
            }
        }
        bob = kick * 0.045;
        tilt = env * 0.1 * dir;
        energy = 0.32 + kick * 0.6;
        flicker = 0.35 + kick;
    } else if (t < 89.6) {
        // Theme return: full-speed spins on the kicks.
        kick = beatBurst(t, 1, 0.26);
        omega = dir * 19.2 * (1 + 0.16 * kick);
        bob = kick * 0.055;
        energy = 0.94;
        flicker = 1.15;
    } else if (t < 115.2) {
        // Breakbeat: fast hats, then a stop or a reverse on the drum shifts.
        const cycle = (t - 89.6) % 3.2;
        let gate = 0;
        if (cycle < 0.62) {
            kick = beatBurst(cycle, 0.5, 0.22);
            omega = dir * (18 + 9 * kick);
            gate = 1;
        } else if (cycle < 0.92) {
            omega = 0;
        } else if (cycle < 1.32) {
            omega = -dir * 13.5;
            gate = 0.85;
            kick = 0.7;
        } else if (cycle < 1.58) {
            omega = 0;
        } else if (cycle < 2.42) {
            const roll = 0.5 + 0.5 * Math.sin(cycle * 52);
            omega = dir * (22 + 11 * roll);
            gate = 1;
            kick = 0.55 + 0.45 * roll;
        } else if (cycle < 2.78) {
            omega = 0;
        } else if (cycle < 3.05) {
            omega = -dir * 16;
            gate = 0.9;
            kick = 0.8;
        }
        energy = 0.12 + gate * 0.82;
        flicker = gate > 0.5 ? 1.45 : 0.2;
        bob = gate * 0.03;
    } else if (t < 140.8) {
        // Bridge: wide, slow turns over the half-time pads.
        const local = t - 115.2;
        const sway = Math.sin((local * Math.PI) / (BEAT * 4));
        omega = dir * (0.95 + 0.6 * sway);
        bob = Math.sin(local * 0.82) * 0.075;
        tilt = Math.sin(local * 0.4) * 0.2;
        energy = 0.3 + sway * 0.12;
        flicker = 0.32;
        kick = 0.2 + 0.15 * sway;
    } else if (t < 166.4) {
        // Final chorus: overdrive, about two turns per beat.
        kick = beatBurst(t, 1, 0.2);
        omega = dir * 31.5 * (1 + 0.12 * kick);
        bob = kick * 0.06;
        energy = 1;
        flicker = 1.65;
    } else {
        // Outro: ease down, then one last hit and a hard stop.
        const u = (t - 166.4) / (PARTY_DURATION - 166.4);
        if (u >= 0.93) {
            const hit = u < 0.985 ? Math.sin(((u - 0.93) / 0.055) * Math.PI) : 0;
            omega = dir * 10 * Math.max(0, hit);
            kick = Math.max(0, hit);
            energy = kick * 0.85;
            flicker = kick;
        } else {
            const slow = Math.cos(u * Math.PI * 0.5);
            const every = u < 0.45 ? 1 : 2;
            const env = 0.35 + 0.65 * beatBurst(t - 166.4, every, 0.65);
            omega = dir * 13.5 * slow * slow * env;
            kick = env * slow;
            energy = 0.72 * slow;
            flicker = 0.4 + 0.6 * slow;
            bob = env * slow * 0.03;
        }
    }

    return {
        omega,
        bob,
        tilt,
        energy: clamp(energy, 0, 1),
        flicker,
        kick: clamp(kick, 0, 1)
    };
}

export function discoColor(time, offset = 0) {
    const index = Math.floor(time / BEAT + offset);
    return DISCO_COLORS[((index % DISCO_COLORS.length) + DISCO_COLORS.length) % DISCO_COLORS.length];
}
