import { createGardenRemarks } from '../game/gardenContact.js';
import * as THREE from 'three';
import { bindLabel, getBind } from '../core/keybinds.js';
import { usingGamepad } from '../core/gamepad.js';

const STORAGE_TUTORIALS = 'catrat-tutorial-tips';
const STORAGE_CHATTER = 'catrat-cat-chatter';
const STORAGE_SEEN = 'catrat-tip-seen';

const STUN_LINES = ['Stopppppp', 'Why man why?', "U're dead", "You're next", "Ouch","Nooo","Chig"];

const MISS_LINES = [
    'It slipped out. Rude.',
    'That one got away. I am choosing to be furious.',
    'Missed. That rat is telling its friends.',
    'So close I could taste the excuse.',
    'Gone. I will pretend that was a feint.',
    'The skill check betrayed me. Personally.',
    'It ran. My dignity stayed. Mostly.',
    'Next time I do not blink.',
    'Lost it. The garden is mocking me.',
    'That rat owes me a rematch.',
    'I had it. Then I did not. Awful.',
    'There it goes. Laugh it up, puddle.'
];

const CHATTER = [
    "Weather's nice to pounce on a rat, innit.",
    'My human Sakuta makes other projects too. Go peek, then come back. I am hungry.',
    'If I miss, it was the wind. The wind is very rude.',
    'These rats think they are the main character.',
    'I would share, but I do not share rats.',
    'Sneaking is just walking, but quieter and smug.',
    'That puddle looks like a spa. The rats are not invited.',
    'One more rat and I open a restaurant.',
    'The dog wants to talk. I want to eat.',
    'Hold still. I am doing the math. It is mostly teeth.',
    'Bushes are a look. Also a plan.',
    'A leaf moved. This is personal now.',
    'I hunt because the garden asked nicely.',
    'Quiet paws. Loud opinions.'
];

function readFlag(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        if (value === '0') return false;
        if (value === '1') return true;
    } catch {
        /* private mode */
    }
    return fallback;
}

function writeFlag(key, enabled) {
    try {
        localStorage.setItem(key, enabled ? '1' : '0');
    } catch {
        /* private mode */
    }
}

function loadSeen() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_SEEN) || '{}');
        if (saved && typeof saved === 'object') return saved;
    } catch {
        /* keep empty */
    }
    return {};
}

const seen = loadSeen();

export const catVoiceSettings = {
    tutorials: readFlag(STORAGE_TUTORIALS, true),
    chatter: readFlag(STORAGE_CHATTER, true)
};

export function setTutorialTipsEnabled(enabled) {
    catVoiceSettings.tutorials = Boolean(enabled);
    writeFlag(STORAGE_TUTORIALS, catVoiceSettings.tutorials);
}

export function setCatChatterEnabled(enabled) {
    catVoiceSettings.chatter = Boolean(enabled);
    writeFlag(STORAGE_CHATTER, catVoiceSettings.chatter);
}

function markSeen(id) {
    if (seen[id]) return;
    seen[id] = true;
    try {
        localStorage.setItem(STORAGE_SEEN, JSON.stringify(seen));
    } catch {
        /* private mode */
    }
}

function keyLabels() {
    if (usingGamepad()) return { sneak: 'LT', pounce: 'X', skill: 'A', climb: 'Y' };
    const touch = document.body.classList.contains('touch-ui');
    if (touch) return { sneak: 'SNEAK', pounce: 'POUNCE', skill: 'TAP', climb: 'TREE' };
    return {
        sneak: bindLabel(getBind('sneak')),
        pounce: bindLabel(getBind('pounce')),
        skill: bindLabel(getBind('skill')),
        climb: bindLabel(getBind('climb'))
    };
}

function tutorialLine(id) {
    const keys = keyLabels();
    if (id === 'catch') {
        return `Hold ${keys.sneak} and sneak in. Wait till the bar fills, then ${keys.pounce}. Hit ${keys.skill} in the green zone.`;
    }
    if (id === 'tree') {
        return `Press ${keys.climb} at a trunk to climb. Up there, the dog loses your scent.`;
    }
    if (id === 'dumb') {
        return 'Dumb rats sometimes play clueless. Track the sideways dodge or sneak up from behind.';
    }
    if (id === 'scout') {
        return 'Red whistle? Pin the scout or hide before it calls the dog!';
    }
    if (id === 'pouncer') {
        return 'Dodge the pouncer, then aim where it sidesteps. You can catch it before it circles again.';
    }
    if (id === 'pouncer-hide') {
        return 'Pouncers can flank you. After a stun you have 1.5 seconds to slip away.';
    }
    if (id === 'pond') {
        return 'Walk into water to refill stamina and wash away your scent.';
    }
    return '';
}

function staminaRatio(player) {
    const max = player.staminaMax || 1;
    return (player.stamina ?? max) / max;
}

const _screen = new THREE.Vector3();

function ratInView(rat, camera, playerPos) {
    if (!rat?.ratContainer || rat.isConsumed) return false;
    const pos = rat.ratContainer.position;
    const dist = Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z);
    if (dist < 1.2 || dist > 12.5) return false;
    _screen.set(pos.x, pos.y + 0.35, pos.z);
    _screen.project(camera);
    if (_screen.z > 1) return false;
    return Math.abs(_screen.x) < 0.62 && Math.abs(_screen.y) < 0.72;
}

export function createCatTips({ speech, player, getRats, getProps, camera, treeClimb }) {
    const remarks = createGardenRemarks();
    let playTime = 0;
    let cooldown = 0.4;
    let chatterWait = 26;
    let pouncerStruggling = false;
    let pendingMiss = false;
    let lastChatter = '';
    let lastMiss = '';
    const bag = [];

    function refillBag() {
        bag.length = 0;
        const pool = CHATTER.filter((line) => line !== lastChatter);
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const swap = pool[i];
            pool[i] = pool[j];
            pool[j] = swap;
        }
        bag.push(...pool);
    }

    function nextChatter() {
        if (!bag.length) refillBag();
        return bag.pop() || CHATTER[0];
    }

    function speak(text, seconds, options) {
        speech.say(text, seconds, options);
        cooldown = seconds + 1.1;
        chatterWait = Math.max(chatterWait, 16 + Math.random() * 10);
    }

    function nextMissLine() {
        const pool = MISS_LINES.filter((line) => line !== lastMiss);
        const line = pool[Math.floor(Math.random() * pool.length)] || MISS_LINES[0];
        lastMiss = line;
        return line;
    }

    function voiceAllowed() {
        return catVoiceSettings.tutorials || catVoiceSettings.chatter;
    }

    function tutorialReady(id) {
        return catVoiceSettings.tutorials && !seen[id];
    }

    function pickTutorial() {
        if (!catVoiceSettings.tutorials) return null;
        if (!seen.catch) {
            if (playTime > 1.7) return 'catch';
            return null;
        }

        const lowStamina = staminaRatio(player) <= 0.25 && !player.isDrinking;
        if (tutorialReady('pond') && lowStamina && playTime > 4) return 'pond';

        const treeReady = treeClimb?.state === 'idle' && treeClimb.promptEl && !treeClimb.promptEl.hidden;
        if (tutorialReady('tree') && treeReady && playTime > 4) return 'tree';

        const rats = getRats?.() || [];
        const pos = player.container.position;
        let nearest = null;
        let nearestDist = Infinity;
        for (const rat of rats) {
            if (!ratInView(rat, camera, pos)) continue;
            if (!tutorialReady(rat.kind)) continue;
            const dist = Math.hypot(rat.ratContainer.position.x - pos.x, rat.ratContainer.position.z - pos.z);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearest = rat;
            }
        }
        if (nearest) return nearest.kind;

        if (pouncerStruggling && tutorialReady('pouncer')) return 'pouncer';
        if (pouncerStruggling && seen.pouncer && tutorialReady('pouncer-hide')) return 'pouncer-hide';
        return null;
    }

    return {
        noteStun() {
            if (!voiceAllowed()) return;
            const line = STUN_LINES[Math.floor(Math.random() * STUN_LINES.length)];
            speech.say(line, 2.2);
            cooldown = 2.8;
        },
        noteMiss(rat) {
            pendingMiss = true;
            if (rat?.kind === 'pouncer') pouncerStruggling = true;
        },
        hide() {
            remarks.reset();
            speech.hide?.();
            cooldown = 1.2;
            playTime = 0;
        },
        update(delta, blocked) {
            if (blocked) return;
            playTime += delta;
            if (speech.isShowing?.()) return;
            cooldown = Math.max(0, cooldown - delta);

            if (player.isStunned || player.confuseTimer > 0.35) {
                const rats = getRats?.() || [];
                const jumped = rats.some((rat) => rat.kind === 'pouncer' && rat.isEngaging && !rat.isConsumed);
                if (jumped) pouncerStruggling = true;
            }

            if (cooldown > 0) return;

            if (pendingMiss) {
                const holdForCatch = catVoiceSettings.tutorials && !seen.catch;
                if (!holdForCatch) {
                    pendingMiss = false;
                    if (voiceAllowed()) {
                        speak(nextMissLine(), 3.4, { meow: false });
                        return;
                    }
                }
            }

            const tipId = pickTutorial();
            if (tipId) {
                const text = tutorialLine(tipId);
                if (!text) return;
                markSeen(tipId);
                if (tipId === 'pouncer' || tipId === 'pouncer-hide') pouncerStruggling = false;
                const long = tipId === 'catch' || tipId === 'pouncer' || tipId === 'pouncer-hide' || tipId === 'pond';
                speak(text, long ? 5.2 : 4.4);
                return;
            }

            if (!catVoiceSettings.chatter) return;
            if (!player.isStunned && !player.isRecovering && !player.isLocked && !player.jumpLeft) {
                const remark = remarks.approach(player.container.position, getProps(), delta);
                if (remark) {
                    speak(remark, 3.6);
                    return;
                }
            }
            if (playTime < 18) return;
            chatterWait -= delta;
            if (chatterWait > 0) return;
            const line = nextChatter();
            lastChatter = line;
            chatterWait = 48 + Math.random() * 28;
            speak(line, 3.6);
        }
    };
}
