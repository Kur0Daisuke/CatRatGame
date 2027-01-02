import doorUrl from '../sfx/door_opening.mp3';
import swipeUrl from '../sfx/cheese_swipe.mp3';
import shatterUrl from '../sfx/bottle_shatter.mp3';
import woodCreakUrl from '../sfx/wood_creak.mp3';
import ventUrl from '../sfx/vent.mp3';
import tutorialSuccessUrl from '../sfx/tutorial_success.mp3';
import tutorialFailUrl from '../sfx/tutorial_fail.mp3';
import tutorialHintUrl from '../sfx/tutorial_clickhint.mp3';
import {bassRoom,subDrop} from './alienBass.js';
import alienInfo1 from '../sfx/alien info 1.mp3';
import alienInfo2 from '../sfx/alien info 2.mp3';
import alienInfo3 from '../sfx/alien info 3.mp3';
import alienScared from '../sfx/alien scared.mp3';
import creature1Url from '../sfx/creature_sound.mp3';
import creature2Url from '../sfx/creature_sound2.mp3';
import creatureWalkUrl from '../sfx/creature_walking.mp3';
import machineUrl from '../sfx/machine_working.mp3';
import canDropUrl from '../sfx/can_drop.mp3';
import enterBoxUrl from '../sfx/enter_cardBox.mp3';
import whistleUrl from '../sfx/whistle.mp3';
import jumpUrl from '../sfx/jump.mp3';
import landUrl from '../sfx/land.mp3';
import mouseHitUrl from '../sfx/mouse_hit.mp3';
import biteUrl from '../sfx/bite.mp3';
import drinkUrl from '../sfx/drink.mp3';
import bushUrl from '../sfx/bush.mp3';
import climbUrl from '../sfx/climb.mp3';
import barkUrl from '../sfx/bark.mp3';
import stunUrl from '../sfx/stun.mp3';
import dogStunUrl from '../sfx/dog_stun.mp3';
import skillHitUrl from '../sfx/skill_hit.mp3';
import bubblePopUrl from '../sfx/bubble_pop.mp3';
import shieldUrl from '../sfx/shield.mp3';
import shieldBreakUrl from '../sfx/shielkd_break.mp3';
import teleportUrl from '../sfx/teleport.mp3';
import squeak1Url from '../sfx/squeak_1.mp3';
import squeak2Url from '../sfx/squeak_2.mp3';
import squeak3Url from '../sfx/squeak_3.mp3';
import squeak4Url from '../sfx/squeak_4.mp3';
import squeak5Url from '../sfx/squeak_5.mp3';
import dogSpeak1Url from '../sfx/dog_speak_1.mp3';
import dogSpeak2Url from '../sfx/dog_speak_2.mp3';
import dogSpeak3Url from '../sfx/dog_speak_3.mp3';
import dogSpeak4Url from '../sfx/dog_speak_4.mp3';
import dogSpeak5Url from '../sfx/dog_speak_5.mp3';
import meow1Url from '../sfx/meow_1.mp3';
import meow2Url from '../sfx/meow_2.mp3';
import meow3Url from '../sfx/meow_3.mp3';
import meow4Url from '../sfx/meow_4.mp3';
import meow5Url from '../sfx/meow_5.mp3';
import laugh1Url from '../sfx/laugh_1.mp3';
import laugh2Url from '../sfx/laugh_2.mp3';
import laugh3Url from '../sfx/laugh_3.mp3';
import laugh4Url from '../sfx/laugh_4.mp3';
import laugh5Url from '../sfx/laugh_5.mp3';
import flashbangUrl from '../sfx/flashbang.mp3';
import snoreUrl from '../sfx/snore.mp3';
import obstacleHitUrl from '../sfx/ufo_obstavle_hit.mp3';
import finalHitUrl from '../sfx/ufo_final_hit.mp3';
import groundHitUrl from '../sfx/ufo_hit_ground.mp3';
import ufoEnterUrl from '../sfx/ufo_enter.mp3';
import ufoFlyawayUrl from '../sfx/ufo_flyaway.mp3';
import ufoMovingUrl from '../sfx/ufo_moving.mp3';
import ufoAbductingUrl from '../sfx/ufo_abducting.mp3';
import { audioSettings, onAudioChange } from '../core/audioSettings.js';

const SQUEAK_URLS = [squeak1Url, squeak2Url, squeak3Url, squeak4Url, squeak5Url];
const DOG_SPEAK_URLS = [dogSpeak1Url, dogSpeak2Url, dogSpeak3Url, dogSpeak4Url, dogSpeak5Url];
const MEOW_URLS = [meow1Url, meow2Url, meow3Url, meow4Url, meow5Url];
const LAUGH_URLS = [laugh1Url, laugh2Url, laugh3Url, laugh4Url, laugh5Url];

const VOLUMES = {
    tutorial_success: 1.25,
    tutorial_fail: 0.38,
    tutorial_hint: 0.84,
    whistle: 1.55,
    jump: 0.72,
    land: 0.78,
    mouse_hit: 0.82,
    bite: 0.75,
    drink: 0.42,
    bush: 0.62,
    climb: 0.68,
    stun: 0.68,
    dog_stun: 0.72,
    skill_hit: 0.42,
    bubble_pop: 0.78,
    shield: 0.74,
    shield_break: 0.8,
    teleport: 0.76,
    chase_bark: 0.48,
    flashbang: 0.95,
    snore: 0.34,
    // The recording is very quiet.
    machine: 7,
    ufo_enter: 0.86,
    ufo_flyaway: 0.86,
    ufo_moving: 0.7,
    ufo_abducting: 0.74
};

const RAT_VOICE = { refDistance: 1, maxDistance: 6, rolloff: 1 };
const RAT_NEAR = { refDistance: 1.8, maxDistance: 16, rolloff: 1 };
const DOG_NEAR = { refDistance: 2.4, maxDistance: 22, rolloff: 1 };
const BARK_NEAR = { refDistance: 3, maxDistance: 26, rolloff: 1 };
const SNORE_NEAR = { refDistance: 1.6, maxDistance: 9, rolloff: 1 };
const SNORE_HEAR = 8;
/** Full volume roughly overhead; gone once the saucer is a short walk away. */
const UFO_NEAR = { refDistance: 12, maxDistance: 28, rolloff: 1 };
const MAX_SNORES = 3;
/** Metres of corridor after which nothing of the hunt can be heard. */
const HUNT_RANGE = 24;
const MACHINE_NEAR = { refDistance: 1.2, maxDistance: 11, rolloff: 1 };
/** Where each footstep and each phrase starts, in seconds. */
const CREATURE_STEPS = [0.28, 1.52, 2.72, 3.98, 5.18, 6.4, 7.62];
const ALIEN_INFO = ['alien_info_1','alien_info_2','alien_info_3'];
/** What the thing in the laboratory does with its throat and its feet. Doors and cans stay as they are. */
const BEAST = new Set(['thud','roar','growl','scream','hiss']);
/** The drop under every alien sound: from and to in hertz, seconds and level. */
const SUBS = {
    arrival: [72, 23, 2.3, .9], warning: [62, 40, .4, .5], beam: [58, 36, .6, .5], emp: [120, 27, 1.1, .85], scan: [50, 33, .9, .4],
    shock: [95, 34, .4, .6], detected: [78, 44, .32, .5], lift: [38, 72, 1.1, .5], overload: [104, 24, 1.3, .85], boom: [122, 26, 1.2, 1]
};

function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function setNodePos(node, x, y, z) {
    if (node.positionX) {
        node.positionX.value = x;
        node.positionY.value = y;
        node.positionZ.value = z;
    } else if (node.setPosition) {
        node.setPosition(x, y, z);
    }
}

function setListenerPose(listener, x, y, z, fx, fy, fz) {
    if (listener.positionX) {
        listener.positionX.value = x;
        listener.positionY.value = y;
        listener.positionZ.value = z;
        listener.forwardX.value = fx;
        listener.forwardY.value = fy;
        listener.forwardZ.value = fz;
        listener.upX.value = 0;
        listener.upY.value = 1;
        listener.upZ.value = 0;
    } else if (listener.setPosition && listener.setOrientation) {
        listener.setPosition(x, y, z);
        listener.setOrientation(fx, fy, fz, 0, 1, 0);
    }
}

export function createGameSfx() {
    let ctx = null, noiseBuffer = null;
    let masterGain = null, voiceGain = null, humLeft = 0;
    /** Three rooms with a lot of bass in them: for what the aliens do, for Pawl, and for everybody who is larger than Pawl. */
    let alienGain = null, pawlGain = null, deepGain = null, lastSub = 0;
    let earFilter = null;
    let unlocked = false;
    const buffers = new Map();
    let loadPromise = null;

    let motor = null;
    let wasDrinking = false;
    let wasBushCover = false;

    let chaseBarkLoop = null;
    const whistleLoops = new Map();
    let practiceWhistle = null;
    let tutorialCue = null;
    const snoreLoops = new Map();
    let drinkLoop = null;
    let ufoMoveLoop = null;
    let ufoAbductLoop = null;
    let voiceCue = '', lastInfo = '';
    let machineLoop = null, alienVoice = null, corridor = null, hearing = null, echoes = [];
    const listenerPos = { x: 0, y: 0, z: 0 };

    function applyMasterMute() {
        if (!masterGain) return;
        masterGain.gain.value = audioSettings.soundEnabled ? audioSettings.sfxVolume : 0;
        voiceGain.gain.value = audioSettings.soundEnabled ? audioSettings.voiceVolume : 0;
    }

    function wireCtx() {
        if (ctx) return;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ctx = new Ctx();
        masterGain = ctx.createGain();
        earFilter = ctx.createBiquadFilter();
        earFilter.type = 'lowpass';
        earFilter.frequency.value = 18000;
        earFilter.Q.value = 0.7;
        masterGain.connect(earFilter);
        voiceGain = ctx.createGain();
        voiceGain.connect(earFilter);
        alienGain = bassRoom(ctx, masterGain);
        pawlGain = bassRoom(ctx, voiceGain, { lift: 9, below: 190, drive: 1.7, cut: 0, level: .95 });
        deepGain = bassRoom(ctx, voiceGain, { lift: 13, below: 150, drive: 3.2, cut: 2, level: .95 });
        earFilter.connect(ctx.destination);
        applyMasterMute();
    }

    onAudioChange(applyMasterMute);

    async function ensureReady() {
        wireCtx();
        if (!ctx) return;
        if (ctx.state === 'suspended') await ctx.resume();
        if (!loadPromise) {
            const entries = [
                ['wood_creak',woodCreakUrl],
                ['alien_info_1',alienInfo1],['alien_info_2',alienInfo2],['alien_info_3',alienInfo3],['alien_scared',alienScared],
                ['creature_1',creature1Url],['creature_2',creature2Url],['creature_walk',creatureWalkUrl],['machine',machineUrl],['can_drop',canDropUrl],['enter_box',enterBoxUrl],
                ['door',doorUrl],['swipe',swipeUrl],['shatter',shatterUrl],['vent',ventUrl],
                ['tutorial_success', tutorialSuccessUrl],
                ['tutorial_fail', tutorialFailUrl],
                ['tutorial_hint', tutorialHintUrl],
                ['whistle', whistleUrl],
                ['jump', jumpUrl],
                ['land', landUrl],
                ['mouse_hit', mouseHitUrl],
                ['bite', biteUrl],
                ['drink', drinkUrl],
                ['bush', bushUrl],
                ['climb', climbUrl],
                ['bark', barkUrl],
                ['stun', stunUrl],
                ['dog_stun', dogStunUrl],
                ['skill_hit', skillHitUrl],
                ['bubble_pop', bubblePopUrl],
                ['shield', shieldUrl],
                ['shield_break', shieldBreakUrl],
                ['teleport', teleportUrl],
                ['flashbang', flashbangUrl],
                ['snore', snoreUrl],
                ['obstacleHit', obstacleHitUrl],
                ['finalHit', finalHitUrl],
                ['groundHit', groundHitUrl],
                ['ufo_enter', ufoEnterUrl],
                ['ufo_flyaway', ufoFlyawayUrl],
                ['ufo_moving', ufoMovingUrl],
                ['ufo_abducting', ufoAbductingUrl],
                ...SQUEAK_URLS.map((url, i) => [`squeak_${i + 1}`, url]),
                ...DOG_SPEAK_URLS.map((url, i) => [`dog_speak_${i + 1}`, url]),
                ...MEOW_URLS.map((url, i) => [`meow_${i + 1}`, url]),
                ...LAUGH_URLS.map((url, i) => [`laugh_${i + 1}`, url])
            ];
            loadPromise = Promise.all(
                entries.map(async ([key, url]) => {
                    const res = await fetch(url);
                    const data = await res.arrayBuffer();
                    const buf = await ctx.decodeAudioData(data);
                    buffers.set(key, buf);
                    buffers.set(url, buf);
                })
            ).catch(() => {});
        }
        await loadPromise;
    }

    async function unlock() {
        if (unlocked) return;
        unlocked = true;
        await ensureReady();
    }

    function distXZ(pos) {
        if (!pos) return 0;
        const dx = pos.x - listenerPos.x;
        const dz = pos.z - listenerPos.z;
        return Math.hypot(dx, dz);
    }

    function makePanner(spatial, pos) {
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'linear';
        panner.refDistance = spatial.refDistance;
        panner.maxDistance = spatial.maxDistance;
        panner.rolloffFactor = spatial.rolloff;
        setNodePos(panner, pos.x, pos.y ?? 0.4, pos.z);
        return panner;
    }

    function playBuffer(buffer, volume = 1, when = 0, playbackRate = 1, spatial = null, worldPos = null, output = masterGain) {
        if (!ctx || !masterGain || !buffer || !audioSettings.soundEnabled) return null;
        if (spatial && worldPos && distXZ(worldPos) > spatial.maxDistance) return null;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        src.playbackRate.value = playbackRate;
        gain.gain.value = volume;
        if (spatial && worldPos) {
            const panner = makePanner(spatial, worldPos);
            src.connect(gain).connect(panner).connect(output);
            const t = when > 0 ? when : ctx.currentTime;
            src.start(t);
            return { source: src, gain, panner };
        }
        src.connect(gain).connect(output);
        const t = when > 0 ? when : ctx.currentTime;
        src.start(t);
        return { source: src, gain };
    }

    function playNamed(name, spatial, worldPos, output = masterGain) {
        const vol = VOLUMES[name] ?? 0.7;
        const buffer = buffers.get(name);
        if (buffer) playBuffer(buffer, vol, 0, 1, spatial, worldPos, output);
    }
    /** One drop at a time, or a volley would turn into mud. */
    function sub(name) {
        const drop = SUBS[name];
        if (!drop || !ctx || !unlocked || !audioSettings.soundEnabled || ctx.currentTime - lastSub < .16) return;
        lastSub = ctx.currentTime;
        const [from, to, length, level] = drop;
        subDrop(ctx, alienGain, { from, to, length, level });
    }

    function playVoiceVaried(url, volMin, volMax, rateMin, rateMax, spatial, worldPos) {
        const buffer = buffers.get(url);
        if (!buffer) return;
        const vol = volMin + Math.random() * (volMax - volMin);
        const rate = rateMin + Math.random() * (rateMax - rateMin);
        playBuffer(buffer, vol, 0, rate, spatial, worldPos, voiceGain);
    }

    function updateListener(player, lookYaw) {
        if (!ctx || !player?.container) return;
        const p = player.container.position;
        listenerPos.x = p.x;
        listenerPos.y = p.y;
        listenerPos.z = p.z;
        const yaw = lookYaw ?? player.headingYaw ?? 0;
        setListenerPose(ctx.listener, p.x, p.y + 0.45, p.z, -Math.sin(yaw), 0, -Math.cos(yaw));
    }

    function placeChaseBark(worldPos) {
        if (!chaseBarkLoop?.panner || !worldPos) return;
        setNodePos(chaseBarkLoop.panner, worldPos.x, (worldPos.y ?? 0) + 0.5, worldPos.z);
    }

    function distTo(pos) {
        const dx = pos.x - listenerPos.x;
        const dy = (pos.y ?? 0) - (listenerPos.y + 0.45);
        const dz = pos.z - listenerPos.z;
        return Math.hypot(dx, dy, dz);
    }

    function stopHeld(loop) {
        if (!loop) return;
        try {
            loop.source.stop();
        } catch {
            /* already stopped */
        }
    }

    function startHeld(name, spatial, worldPos) {
        if (!audioSettings.soundEnabled || !ctx || !worldPos) return null;
        const buffer = buffers.get(name);
        if (!buffer) return null;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        const panner = makePanner(spatial, worldPos);
        src.buffer = buffer;
        src.loop = true;
        gain.gain.value = VOLUMES[name] ?? 0.7;
        src.connect(gain).connect(panner).connect(name.startsWith('ufo_') ? alienGain : masterGain);
        // Keep the breaths between notes, skip the recording's quiet lead-in.
        if (name === 'whistle') {
            src.loopStart = 0.6;
            src.loopEnd = Math.min(4.6, buffer.duration);
        }
        src.start(0, src.loopStart);
        return { source: src, gain, panner };
    }

    function syncHeld(current, active, name, spatial, worldPos) {
        const inRange = !!(worldPos && distTo(worldPos) <= spatial.maxDistance);
        if (!active || !audioSettings.soundEnabled || !inRange) {
            stopHeld(current);
            return null;
        }
        if (!current) return startHeld(name, spatial, worldPos);
        setNodePos(current.panner, worldPos.x, worldPos.y ?? 0, worldPos.z);
        return current;
    }

    return {
        unlock,
        ensureReady,

        /** The first birds of the morning, somewhere behind the fence. */
        birds() {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            for (let b = 0; b < 4; b++) for (let i = 0; i < 3 + b % 3; i++) {
                const start = ctx.currentTime + b * 0.85 + i * (0.11 + b * 0.012), high = 2500 + b * 330 + (i % 2) * 420, tone = ctx.createOscillator(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
                tone.type = 'sine';
                tone.frequency.setValueAtTime(high, start);
                tone.frequency.exponentialRampToValueAtTime(high * (i % 2 ? 0.72 : 1.35), start + 0.085);
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.linearRampToValueAtTime(0.055, start + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
                pan.pan.value = [-0.7, 0.5, -0.2, 0.8][b];
                tone.connect(gain).connect(pan).connect(masterGain);
                tone.start(start);
                tone.stop(start + 0.12);
            }
        },

        heartChime() {
            if (!ctx || !masterGain || !unlocked) return;
            const notes = [523,659,784,1047];
            notes.forEach((frequency,i) => {
                const start = ctx.currentTime + i * 0.11;
                const tone = ctx.createOscillator(), gain = ctx.createGain();
                tone.frequency.value = frequency;
                gain.gain.setValueAtTime(0,start);
                gain.gain.linearRampToValueAtTime(0.065,start + 0.008);
                gain.gain.exponentialRampToValueAtTime(0.0001,start + 0.28);
                tone.connect(gain).connect(masterGain);
                tone.start(start);
                tone.stop(start + 0.3);
            });
        },

        // Short overlapping notes let the sound fade on pause or interruption.
        ritualHum(spot, progress, dt) {
            if (!spot || !progress) { humLeft = 0; return; }
            if (!ctx || !unlocked || !audioSettings.soundEnabled || (humLeft -= dt) > 0) return;
            humLeft = 0.28;
            const t = ctx.currentTime;
            const panner = makePanner({refDistance: 5, maxDistance: 36, rolloff: 1}, spot);
            panner.connect(masterGain);
            for (const multiplier of [1, 1.06, 1.414, 2.12]) {
                const tone = ctx.createOscillator(), gain = ctx.createGain();
                tone.type = multiplier > 2 ? 'sine' : 'triangle';
                tone.frequency.value = (43 + 15 * progress) * multiplier;
                gain.gain.setValueAtTime(0, t);
                gain.gain.linearRampToValueAtTime((0.035 + progress*0.065)/multiplier, t+0.24);
                gain.gain.linearRampToValueAtTime(0, t+0.56);
                tone.connect(gain).connect(panner);
                tone.start(t);
                tone.stop(t+0.57);
            }
        },

        /** The reward tin: knock, open, tick and coins. A higher tier rings higher and longer. */
        perkTin(kind,tier = 0) {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const now = ctx.currentTime;
            const note = (type,from,to,level,duration,delay = 0) => {
                const osc = ctx.createOscillator(), gain = ctx.createGain(), start = now+delay;
                osc.type = type; osc.frequency.setValueAtTime(from,start); osc.frequency.exponentialRampToValueAtTime(to,start+duration);
                gain.gain.setValueAtTime(0,start); gain.gain.linearRampToValueAtTime(level,start+.005); gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
                osc.connect(gain).connect(masterGain); osc.start(start); osc.stop(start+duration);
            };
            const scale = [523,587,659,784,880,1047,1175,1319,1568,1760,2093];
            if (kind === 'knock') { note('sine',190+tier*30,62,.2,.13); note('triangle',scale[tier*2]*1.5,scale[tier*2]*1.49,.07,.2); note('square',2300,900,.012,.04); }
            else if (kind === 'tick') note('triangle',760+tier*70,520+tier*60,.028,.035);
            else if (kind === 'open') { note('sine',150,38,.24,.42); note('triangle',300,1500,.05,.3); for (let i=0;i<4+tier*2;i++) note('triangle',scale[i],scale[i]*.998,.075,.34,.05+i*.052); }
            else if (kind === 'coins') for (let i=0;i<6+tier*4;i++) { const f = scale[(i*3)%5+6]*(1+(i%2)*.5); note('sine',f,f*1.002,.03,.16,.1+i*.062+(i%3)*.011); }
        },

        // A soft card snap, with glass or bell partials for the two highest tiers.
        perkReveal(rarity) {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const now = ctx.currentTime;
            function ring(from,to,level,duration,delay = 0) {
                const osc = ctx.createOscillator(), gain = ctx.createGain(), start = now+delay;
                osc.frequency.setValueAtTime(from,start);
                osc.frequency.exponentialRampToValueAtTime(to,start+duration);
                gain.gain.setValueAtTime(0,start);
                gain.gain.linearRampToValueAtTime(level,start+.006);
                gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
                osc.connect(gain).connect(masterGain);
                osc.start(start);
                osc.stop(start+duration);
            }
            ring(440,105,.07,.065);
            if (rarity === 'evolution') {
                ring(280,46,.19,.44);
                ring(620,1270,.09,.28);
                ring(1320,1310,.1,1.1,.12);
                ring(2640,2650,.035,.83,.16);
            } else if (rarity === 'epic') {
                ring(985,980,.095,.48);
                ring(2090,2080,.035,.32,.025);
            } else if (rarity === 'legendary') {
                ring(155,58,.15,.28);
                ring(735,731,.12,.88);
                ring(1480,1470,.06,.73,.035);
                ring(2220,2240,.035,.64,.08);
            }
        },

        harvesterCue(name) {
            if (!ctx || !masterGain || !unlocked) return;
            if (name === 'obstacleHit' || name === 'finalHit' || name === 'groundHit') {
                sub('boom');
                if (buffers.has(name)) return playNamed(name, null, null, alienGain);
                name = name === 'groundHit' ? 'boom' : 'overload';
            }
            const tones = {
                arrival: [150, 32, 1.6], warning: [350, 930, 0.72], beam: [170, 45, 0.55],
                emp: [80, 900, 1], scan: [890, 190, 1], shock: [430, 55, 0.32],
                detected: [280, 680, 0.28], rescue: [520, 1040, 0.34],
                lift: [80, 540, 1.2], overload: [210, 24, 1.3], boom: [135, 22, 1.15]
            };
            if (!tones[name]) return;
            const [from, to, duration] = tones[name], now = ctx.currentTime;
            sub(name);
            const osc = ctx.createOscillator(), low = ctx.createOscillator(), gain = ctx.createGain();
            osc.type = to < 60 ? 'triangle' : 'sine';
            // The same movement an octave further down, a little out of tune.
            low.type = 'sawtooth';
            for (const [tone, k] of [[osc, 1], [low, .497]]) {
                tone.frequency.setValueAtTime(from * k, now);
                tone.frequency.exponentialRampToValueAtTime(to * k, now + duration);
            }
            const body = ctx.createGain();
            body.gain.value = .45;
            low.connect(body).connect(gain);
            low.start(now);
            low.stop(now + duration);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(to < 60 ? 0.52 : 0.12, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            osc.connect(gain).connect(alienGain);
            osc.start(now);
            osc.stop(now + duration);
        },
        /** One arrow of a code. `k` runs from 0 to 1 along the row: higher every time, with a thump underneath. */
        codeTone(k) {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const now = ctx.currentTime, step = [0, 2, 4, 7, 9, 12, 14][Math.min(6, Math.floor(k * 6.99))], root = 330 * 2 ** (step / 12);
            for (const [n, level, length] of [[1, .2, .3], [2, .09, .2], [3.01, .04, .12]]) {
                const tone = ctx.createOscillator(), gain = ctx.createGain();
                tone.type = n > 1 ? 'sine' : 'triangle';
                tone.frequency.value = root * n;
                gain.gain.setValueAtTime(0.0001, now);
                gain.gain.linearRampToValueAtTime(level, now + .008);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
                tone.connect(gain).connect(masterGain);
                tone.start(now);
                tone.stop(now + length + .02);
            }
            subDrop(ctx, alienGain, { from: 130, to: 48, length: .2, level: .55 });
        },

        /** A few rough crow calls from somewhere in the yard. */
        caw(worldPos, count = 2) {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const out = makePanner({ refDistance: 9, maxDistance: 70, rolloff: 0.8 }, worldPos);
            out.connect(masterGain);
            for (let i = 0; i < count; i++) {
                const start = ctx.currentTime + i * 0.36 + Math.random() * 0.12, pitch = 0.88 + Math.random() * 0.3;
                const tone = ctx.createOscillator(), rasp = ctx.createOscillator(), depth = ctx.createGain();
                const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
                tone.type = rasp.type = 'sawtooth';
                tone.frequency.setValueAtTime(560 * pitch, start);
                tone.frequency.linearRampToValueAtTime(640 * pitch, start + 0.05);
                tone.frequency.exponentialRampToValueAtTime(400 * pitch, start + 0.27);
                rasp.frequency.value = 74;
                depth.gain.value = 130;
                rasp.connect(depth).connect(tone.frequency);
                filter.type = 'bandpass';
                filter.frequency.value = 1500 * pitch;
                filter.Q.value = 1.3;
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.linearRampToValueAtTime(0.3, start + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
                tone.connect(filter).connect(gain).connect(out);
                for (const part of [tone, rasp]) { part.start(start); part.stop(start + 0.32); }
            }
        },

        /** Old wood taking weight, close enough to turn around for. */
        creak(worldPos) {
            const buffer = buffers.get('wood_creak');
            if (buffer) playBuffer(buffer, 0.5, 0, 0.62 + Math.random() * 0.1, { refDistance: 6, maxDistance: 40, rolloff: 0.9 }, worldPos);
        },

        /** The scarecrow, all at once: a torn screech over a drop that is felt more than heard. */
        scare() {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const t = ctx.currentTime, length = 1.05, out = ctx.createGain();
            out.gain.setValueAtTime(0.0001, t);
            out.gain.linearRampToValueAtTime(0.5, t + 0.012);
            out.gain.setValueAtTime(0.42, t + 0.5);
            out.gain.exponentialRampToValueAtTime(0.0001, t + length);
            out.connect(masterGain);
            const noise = ctx.createBufferSource(), band = ctx.createBiquadFilter(), hiss = ctx.createGain();
            noise.buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
            const samples = noise.buffer.getChannelData(0);
            for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 90));
            band.type = 'bandpass';
            band.Q.value = 2.2;
            band.frequency.setValueAtTime(3200, t);
            band.frequency.exponentialRampToValueAtTime(900, t + length);
            hiss.gain.value = 0.9;
            noise.connect(band).connect(hiss).connect(out);
            noise.start(t);
            // Neighbouring notes that refuse to agree
            for (const [type, from, to, level] of [['sawtooth', 830, 610, 0.16], ['sawtooth', 881, 655, 0.16], ['sawtooth', 1244, 890, 0.1], ['sine', 92, 31, 0.9]]) {
                const tone = ctx.createOscillator(), gain = ctx.createGain();
                tone.type = type;
                tone.frequency.setValueAtTime(from, t);
                tone.frequency.exponentialRampToValueAtTime(to, t + length);
                gain.gain.value = level;
                tone.connect(gain).connect(out);
                tone.start(t);
                tone.stop(t + length);
            }
        },

        paper(crush = false) {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const duration = crush ? 0.57 : 0.31;
            const buffer = ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate);
            const channel = buffer.getChannelData(0);
            for (let i=0;i<channel.length;i++) {
                const t=i/channel.length;
                const folds=Math.abs(Math.sin(t*19+Math.sin(t*47)));
                channel[i]=(Math.random()*2-1)*Math.sin(Math.PI*t)*folds**5;
            }
            const filter=ctx.createBiquadFilter();
            filter.type='bandpass';
            filter.frequency.value=crush?2600:1600;
            const source=ctx.createBufferSource(), gain=ctx.createGain();
            source.buffer=buffer;
            gain.gain.value=0.26;
            source.connect(filter).connect(gain).connect(masterGain);
            source.start();
        },

        playJump() {
            playNamed('jump');
        },

        playLand() {
            playNamed('land');
        },

        playMouseHit() {
            playNamed('mouse_hit');
        },

        playPounceLand() {
            playNamed('land');
            playNamed('mouse_hit');
        },

        playBite() {
            playNamed('bite');
        },

        playBush() {
            playNamed('bush');
        },

        playClimb() {
            playNamed('climb');
        },

        playStun() {
            playNamed('stun');
        },

        dogCue(name, worldPos) {
            if (!ctx || !masterGain || !audioSettings.soundEnabled) return;
            const rage = name === 'rage';
            if (!rage && distXZ(worldPos) > DOG_NEAR.maxDistance) return;
            if (name === 'alarm') {
                const bark = playBuffer(buffers.get('bark'), 0.75, 0, 0.82, BARK_NEAR, worldPos);
                bark?.source.stop(ctx.currentTime + 0.75);
                return;
            }
            const out = rage ? masterGain : makePanner(DOG_NEAR, worldPos);
            if (!rage) out.connect(masterGain);
            const growl = rage || name === 'growl';
            const vocal = growl || name === 'listen' || name === 'whine';
            const duration = rage ? 1.2 : growl ? 0.52 : name === 'whine' ? 0.48 : name === 'skid' ? 0.36 : 0.19;
            const t = ctx.currentTime;
            const envelope = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            filter.type = vocal ? 'lowpass' : 'bandpass';
            filter.frequency.value = growl ? 440 : name === 'skid' ? 620 : 1850;
            filter.Q.value = 1;
            filter.connect(envelope).connect(out);
            envelope.gain.setValueAtTime(0.0001, t);
            envelope.gain.linearRampToValueAtTime(vocal ? 0.14 : 0.32, t + 0.035);
            envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
            if (vocal) {
                const tone = ctx.createOscillator();
                tone.type = growl ? 'sawtooth' : 'triangle';
                tone.frequency.setValueAtTime(growl ? 99 : 460, t);
                tone.frequency.exponentialRampToValueAtTime(growl ? 62 : name === 'listen' ? 740 : 245, t + duration);
                if (growl) {
                    const flutter = ctx.createOscillator();
                    const depth = ctx.createGain();
                    flutter.frequency.value = 24;
                    depth.gain.value = 15;
                    flutter.connect(depth).connect(tone.frequency);
                    flutter.start(t);
                    flutter.stop(t + duration);
                }
                tone.connect(filter);
                tone.start(t);
                tone.stop(t + duration);
            } else {
                const noise = ctx.createBufferSource();
                noise.buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
                const samples = noise.buffer.getChannelData(0);
                for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
                if (name === 'pant') filter.frequency.value = 950;
                noise.connect(filter);
                noise.start(t);
            }
        },

        playDogStun(worldPos) {
            playNamed('dog_stun', DOG_NEAR, worldPos);
        },

        /** @param {number} hitIndex — 1-based successful hit in a multi-round check */
        playSkillHit(hitIndex = 1) {
            const n = Math.max(1, hitIndex);
            const buffer = buffers.get('skill_hit');
            if (!buffer) return;
            const vol = Math.min(0.95, VOLUMES.skill_hit + (n - 1) * 0.13);
            const rate = Math.min(1.38, 0.9 + (n - 1) * 0.09);
            playBuffer(buffer, vol, 0, rate);
        },

        casinoClick() {
            if(!ctx || !masterGain || !audioSettings.soundEnabled)return;
            const now=ctx.currentTime;
            for(const [offset,freq] of [[0,1450],[.026,2070]]){
                const osc=ctx.createOscillator(),gain=ctx.createGain();
                osc.frequency.value=freq;
                gain.gain.setValueAtTime(.052,now+offset);
                gain.gain.exponentialRampToValueAtTime(.0001,now+offset+.045);
                osc.connect(gain).connect(masterGain);
                osc.start(now+offset);osc.stop(now+offset+.05);
            }
        },
        /** A card sliding over felt: a short breath of filtered noise. */
        casinoCard() {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const now = ctx.currentTime, length = Math.floor(ctx.sampleRate*.09), buffer = ctx.createBuffer(1,length,ctx.sampleRate), data = buffer.getChannelData(0);
            for (let i=0;i<length;i++) data[i] = (Math.random()*2-1)*(1-i/length)**2;
            const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
            source.buffer = buffer; band.type = 'bandpass'; band.frequency.value = 2600+Math.random()*900; band.Q.value = .8; gain.gain.value = .13;
            source.connect(band).connect(gain).connect(masterGain); source.start(now);
        },
        heistSound(name) { playNamed(name); },

        /** The dark lab has its own ears, because the yard's listener sleeps underground. */
        /** `hear` tells how far a sound has to walk to the cat and whether anything stands in between. Moving sources stay in tune. */
        xenoEars(player, yaw, hear) {
            if (!ctx || !unlocked) return;
            updateListener(player, yaw);
            hearing = hear;
            echoes = echoes.filter((echo) => echo.until > ctx.currentTime);
            for (const echo of echoes) echo.tune(0.09);
        },
        /** Everything heard in the hunt. `strength` runs from 0 to 1. */
        xeno(name, worldPos = null, strength = 1) {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const now = ctx.currentTime;
            const room = BEAST.has(name) ? alienGain : masterGain;
            let out = room;
            if (worldPos) {
                const path = () => hearing?.(worldPos) ?? { far: distXZ(worldPos), clear: true };
                if (path().far > HUNT_RANGE) return;
                if (!corridor) {
                    // A long steel corridor: two seconds of fading, slightly different in each ear.
                    corridor = ctx.createConvolver();
                    const tail = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate);
                    for (const side of [0, 1]) {
                        const data = tail.getChannelData(side);
                        let low = 0;
                        for (let i = 0; i < data.length; i++) { low += (Math.random() * 2 - 1 - low) * 0.35; data[i] = low * (1 - i / data.length) ** 3.4; }
                    }
                    corridor.buffer = tail;
                    corridor.connect(masterGain);
                }
                out = ctx.createGain();
                const dull = ctx.createBiquadFilter(), level = ctx.createGain(), send = ctx.createGain();
                const panner = makePanner({ refDistance: 1, maxDistance: 100, rolloff: 0 }, { x: worldPos.x, y: 0.5, z: worldPos.z });
                dull.type = 'lowpass';
                out.connect(dull); dull.connect(level).connect(panner).connect(room); dull.connect(send).connect(corridor);
                // Near is loud and sharp. Far, or round a corner, is quiet, dull and mostly echo.
                const tune = (glide) => {
                    if (glide && worldPos.state === 'vent') return;
                    const { far, clear } = path(), left = Math.max(0, 1 - far / HUNT_RANGE), t = ctx.currentTime;
                    const set = (param, value) => { if (glide) param.setTargetAtTime(value, t, glide); else param.value = value; };
                    set(level.gain, left ** 1.9 * (clear ? 1.15 : 0.85));
                    set(send.gain, left ** 1.2 * (0.1 + 0.35 * (1 - left)));
                    set(dull.frequency, clear ? 3000 + 13000 * left : 420 + 4200 * left ** 2);
                    setNodePos(panner, worldPos.x, 0.5, worldPos.z);
                };
                level.gain.value = send.gain.value = 0.3;
                tune(0);
                echoes.push({ tune, until: now + 9 });
            }
            const tone = (type, from, to, length, level, delay = 0) => {
                const osc = ctx.createOscillator(), gain = ctx.createGain(), start = now + delay;
                osc.type = type;
                osc.frequency.setValueAtTime(from, start);
                osc.frequency.exponentialRampToValueAtTime(to, start + length);
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.linearRampToValueAtTime(level, start + Math.min(0.02, length / 4));
                gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
                osc.connect(gain).connect(out);
                osc.start(start);
                osc.stop(start + length + 0.02);
            };
            const air = (from, to, length, level, q = 1, delay = 0) => {
                if (!noiseBuffer) {
                    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
                    const data = noiseBuffer.getChannelData(0);
                    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
                }
                const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain(), start = now + delay;
                src.buffer = noiseBuffer; src.loop = true;
                filter.type = 'bandpass'; filter.Q.value = q;
                filter.frequency.setValueAtTime(from, start);
                filter.frequency.exponentialRampToValueAtTime(to, start + length);
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.linearRampToValueAtTime(level, start + Math.min(0.05, length / 3));
                gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
                src.connect(filter).connect(gain).connect(out);
                src.start(start);
                src.stop(start + length + 0.02);
            };
            /** A piece of a recording, faded at both ends. */
            const clip = (key, level, rate = 1, from = 0, length = 99) => {
                const buffer = buffers.get(key);
                if (!buffer) return;
                const long = Math.min(length, buffer.duration - from) / rate;
                // A film that starts late may ask for a part that is already over.
                if (long <= 0) return;
                const src = ctx.createBufferSource(), gain = ctx.createGain();
                src.buffer = buffer; src.playbackRate.value = rate;
                gain.gain.setValueAtTime(0.0001, now);
                gain.gain.linearRampToValueAtTime(level, now + 0.02);
                gain.gain.setValueAtTime(level, now + Math.max(0.03, long * 0.7));
                gain.gain.linearRampToValueAtTime(0.0001, now + long);
                src.connect(gain).connect(out);
                src.start(now, from, long * rate);
            };
            if (name === 'thud') { clip('creature_walk', 2.2 * strength, 0.94 + Math.random() * 0.12, pickRandom(CREATURE_STEPS), 0.5); tone('sine', 80, 38, 0.14, 0.22 * strength); }
            else if (name === 'heart') { tone('sine', 62, 40, 0.13, 0.4 * strength); tone('sine', 54, 36, 0.13, 0.28 * strength, 0.19); }
            else if (name === 'hiss') { air(3200, 5200, 0.9, 0.18, 0.8); clip('creature_2', 0.35, 1.25, 0, 1.4); }
            else if (name === 'roar') clip('creature_1', 0.8 * strength, 0.92 + Math.random() * 0.1);
            else if (name === 'growl') clip('creature_1', 0.5 * strength, 0.72 + Math.random() * 0.12, 0.15, 2.2);
            else if (name === 'sniff') { for (let i = 0; i < 6; i++) air(900 + (i % 2) * 500, 2100 + (i % 2) * 500, 0.2, 0.5, 1.6, i * 0.42); clip('creature_1', 0.16, 0.6, 4.2, 2.2); }
            else if (name === 'lost') air(1800, 700, 0.8, 0.2, 2);
            else if (name === 'scream') clip('creature_2', 1.1 * strength, 1);
            else if (name === 'rattle') for (let i = 0; i < 5; i++) { air(2100, 900, 0.07, 0.4, 3, i * 0.13); tone('square', 170, 110, 0.05, 0.08, i * 0.13); }
            else if (name === 'open') { air(700, 240, 0.32, 0.6, 1); tone('triangle', 190, 60, 0.3, 0.4); }
            else if (name === 'ventIn' || name === 'ventOut') for (let i = 0; i < 4; i++) { tone('triangle', 210 - i * 22, 70, 0.22, 0.36, i * 0.2); air(1300, 500, 0.12, 0.3, 2, i * 0.2); }
            // The can recording starts with silence.
            else if (name === 'clatter') clip('can_drop', 1.1, 0.95 + Math.random() * 0.12, 0.7, 0.8);
            else if (name === 'toss') air(500, 1900, 0.22, 0.16, 1.2);
            else if (name === 'box') clip('enter_box', 1.2 * strength, strength < 1 ? 1.12 : 1);
            else if (name === 'klaxon') { tone('sawtooth', 440, 330, 0.5, 0.2); tone('sawtooth', 440, 330, 0.5, 0.2, 0.62); }
            else if (name === 'cloak') { air(500, 2400, 0.4, 0.2, 1); tone('sine', 300, 900, 0.35, 0.07); }
            else if (name === 'exhale' || name === 'gasp') { air(1600, 420, name === 'gasp' ? 0.8 : 0.4, name === 'gasp' ? 0.45 : 0.18, 1); }
            else if (name === 'empty') tone('triangle', 150, 90, 0.12, 0.14);
            else if (name === 'skillWarn') { tone('sine', 1320, 1320, 0.12, 0.16); tone('sine', 1760, 1760, 0.18, 0.14, 0.12); }
            else if (name === 'skillMiss') { air(5200, 900, 0.35, 0.7, 0.7); tone('sawtooth', 240, 55, 0.4, 0.3); air(3000, 2400, 0.08, 0.4, 3, 0.4); air(3400, 2400, 0.06, 0.3, 3, 0.55); }
        },
        get alienSpeaking() { return !!alienVoice; },
        /** A line can stay visible for hundreds of frames. Play one clip per cue. `scared` may also be 'deep', for somebody who is not Pawl. */
        alienVoice(cue, scared = false) {
            const deep = scared === 'deep';
            const next = cue ? (scared && !deep ? 'scared' : cue) : '';
            if (next === voiceCue) return;
            if (alienVoice) {
                const end = ctx.currentTime + .06;
                for (const {source,gain} of [alienVoice,...alienVoice.more ?? []]) {
                    gain.gain.setValueAtTime(gain.gain.value,ctx.currentTime);
                    gain.gain.linearRampToValueAtTime(0,end);
                    source.stop(end + .01);
                }
                alienVoice = null;
            }
            voiceCue = '';
            if (!next || !ctx || !unlocked || !audioSettings.soundEnabled) return;
            const ready = ALIEN_INFO.filter(key => buffers.has(key));
            const key = scared && !deep ? 'alien_scared' : pickRandom(ready.length > 1 ? ready.filter(id => id !== lastInfo) : ready);
            // A machine as old as that speaks at half the speed, twice at once, and the floor shakes when it begins.
            const clip = playBuffer(buffers.get(key),deep ? .9 : scared ? .8 : 1,0,deep ? .54 : 1,null,null,deep ? deepGain : pawlGain);
            if (!clip) return;
            if (deep) { clip.more = [playBuffer(buffers.get(key),.6,0,.405,null,null,deepGain)].filter(Boolean); subDrop(ctx,deepGain,{from:84,to:29,length:1.5,level:.8}); }
            // Pawl has a small voice. An octave below it there is a second one that hums along.
            else clip.more = [playBuffer(buffers.get(key),scared ? .3 : .42,0,.5,null,null,pawlGain)].filter(Boolean);
            if (!scared || deep) lastInfo = key;
            voiceCue = next;
            alienVoice = clip;
            clip.source.onended = () => { if (!deep) for (const {source} of clip.more) source.stop(); if (alienVoice === clip) alienVoice = null; };
        },
        /** A console or the lift at work. Without a position it stops. */
        machine(worldPos, strength = 1) {
            if (!ctx || !unlocked) return;
            machineLoop = syncHeld(machineLoop, !!worldPos, 'machine', MACHINE_NEAR, worldPos && { x: worldPos.x, y: 0.6, z: worldPos.z });
            if (machineLoop) machineLoop.gain.gain.setTargetAtTime(VOLUMES.machine * strength, ctx.currentTime, 0.15);
        },
        /** The little motor of the race kart, from 0 to 1 and above, and the squeal of a slide. `null` switches it off. */
        kartEngine(pace, boost = false, skid = false) {
            if (pace === null || !audioSettings.soundEnabled) {
                if (!motor) return;
                const old = motor; motor = null;
                old.gain.gain.setTargetAtTime(0,ctx.currentTime,.04);
                for (const tone of old.tones) tone.stop(ctx.currentTime+.25);
                return;
            }
            if (!ctx || !masterGain || !unlocked) return;
            if (!motor) {
                const gain = ctx.createGain(), filter = ctx.createBiquadFilter(), squeal = ctx.createGain();
                gain.gain.value = 0; squeal.gain.value = 0; filter.type = 'lowpass'; filter.frequency.value = 420;
                const tones = ['sawtooth','square','triangle'].map(type => { const tone = ctx.createOscillator(); tone.type = type; return tone; });
                tones[0].connect(filter); tones[1].connect(filter); tones[2].connect(squeal).connect(gain);
                filter.connect(gain).connect(masterGain);
                for (const tone of tones) tone.start();
                motor = {tones,gain,filter,squeal};
            }
            const now = ctx.currentTime, pitch = 46+74*pace+(boost ? 26 : 0);
            motor.tones[0].frequency.setTargetAtTime(pitch,now,.06); motor.tones[1].frequency.setTargetAtTime(pitch*.502,now,.06);
            motor.tones[2].frequency.setTargetAtTime(760+90*Math.sin(now*37),now,.02);
            motor.filter.frequency.setTargetAtTime(300+520*pace+(boost ? 500 : 0),now,.08);
            motor.squeal.gain.setTargetAtTime(skid ? .22 : 0,now,.05);
            motor.gain.gain.setTargetAtTime(.05+.035*Math.min(1,pace),now,.08);
        },
        /** Ringside bell: one strike opens a round, three close it. */
        ratshotWhistle() {
            const source=playBuffer(buffers.get('whistle'),.55);
            if (source) source.source.stop(ctx.currentTime+1.25);
        },
        fightBell(strikes = 1) {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            for (let i = 0; i < strikes; i++) {
                const start = ctx.currentTime + i * 0.24;
                for (const [frequency, level] of [[1240, 0.13], [1873, 0.07], [2960, 0.035]]) {
                    const tone = ctx.createOscillator(), gain = ctx.createGain();
                    tone.frequency.value = frequency;
                    gain.gain.setValueAtTime(level, start);
                    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
                    tone.connect(gain).connect(masterGain);
                    tone.start(start);
                    tone.stop(start + 0.95);
                }
            }
        },
        heistCountdown(seconds) {
            // Reuse the short UI click, lifting pitch and level toward the deadline.
            const urgency=(10-seconds)/10;
            playBuffer(buffers.get('tutorial_hint'),.38+.44*urgency,0,.9+.55*urgency);
        },
        woodCreak(){
            playBuffer(buffers.get('wood_creak'),.53,0,.94+Math.random()*.12);
        },
        tutorialSound(event) {
            const name = 'tutorial_' + event;
            stopHeld(tutorialCue);
            tutorialCue = playBuffer(buffers.get(name), VOLUMES[name]);
        },

        playScoutWhistle(scout) {
            // One alarm per scout, even when it reports the cat again.
            if (!whistleLoops.has(scout)) whistleLoops.set(scout, null);
        },

        syncScoutWhistles(rats, paused) {
            for (const [rat, loop] of whistleLoops) {
                if (rat.isConsumed || !rat.ratContainer || !rats.includes(rat)) {
                    stopHeld(loop);
                    whistleLoops.delete(rat);
                    continue;
                }
                const audible = !paused && !rat.isPinned && !rat.isAbducted;
                whistleLoops.set(rat, syncHeld(loop, audible, 'whistle', RAT_NEAR, rat.ratContainer.position));
            }
        },

        syncPracticeWhistle(player, yaw, position) {
            updateListener(player, yaw);
            practiceWhistle = syncHeld(practiceWhistle, !!position, 'whistle', RAT_NEAR, position);
        },

        playRatSqueak(worldPos) {
            playVoiceVaried(pickRandom(SQUEAK_URLS), 0.12, 0.24, 0.92, 1.14, RAT_VOICE, worldPos);
        },

        /** The same rats, one very large. */
        donVoice() { playVoiceVaried(pickRandom(SQUEAK_URLS), 0.3, 0.4, 0.44, 0.54); },

        playDogSpeak(worldPos) {
            playVoiceVaried(pickRandom(DOG_SPEAK_URLS), 0.28, 0.55, 0.86, 1.14, DOG_NEAR, worldPos);
        },

        playMeow() {
            playVoiceVaried(pickRandom(MEOW_URLS), 0.2, 0.45, 0.9, 1.2);
        },

        playBubblePop() {
            const buffer = buffers.get('bubble_pop');
            if (!buffer) return;
            const rate = 0.94 + Math.random() * 0.12;
            playBuffer(buffer, VOLUMES.bubble_pop, 0, rate);
        },

        playShield() {
            playNamed('shield');
        },

        playShieldBreak() {
            playNamed('shield_break');
        },

        playTeleport() {
            playNamed('teleport');
        },

        /** Loud bang straight to the speakers, then the rest of the mix goes dull. */
        playFlashbang() {
            wireCtx();
            const buffer = buffers.get('flashbang');
            if (!ctx || !buffer || !audioSettings.soundEnabled) return;
            const src = ctx.createBufferSource();
            const gain = ctx.createGain();
            src.buffer = buffer;
            gain.gain.value = VOLUMES.flashbang;
            src.connect(gain).connect(ctx.destination);
            src.start();
            this.muffle(3.6);
        },

        muffle(seconds = 3.6) {
            wireCtx();
            if (!earFilter || !ctx) return;
            const now = ctx.currentTime;
            const freq = earFilter.frequency;
            freq.cancelScheduledValues(now);
            freq.setValueAtTime(280, now);
            freq.exponentialRampToValueAtTime(17000, now + seconds);
        },

        playLaugh() {
            playVoiceVaried(pickRandom(LAUGH_URLS), 0.42, 0.68, 0.94, 1.08);
        },

        /** Arrival and departure, flat in the mix so the whole yard hears them. */
        playUfoEnter() {
            sub('arrival');
            playNamed('ufo_enter', null, null, alienGain);
        },

        playUfoFlyaway() {
            sub('lift');
            playNamed('ufo_flyaway', null, null, alienGain);
        },

        /** Engine hum and beam, both pinned to the saucer and quiet beyond a short walk. */
        syncUfo(worldPos, moving, abducting) {
            ufoMoveLoop = syncHeld(ufoMoveLoop, moving, 'ufo_moving', UFO_NEAR, worldPos);
            ufoAbductLoop = syncHeld(ufoAbductLoop, abducting, 'ufo_abducting', UFO_NEAR, worldPos);
        },

        stopUfo() {
            stopHeld(ufoMoveLoop);
            stopHeld(ufoAbductLoop);
            ufoMoveLoop = null;
            ufoAbductLoop = null;
        },

        startChaseBark(worldPos) {
            if (!audioSettings.soundEnabled || chaseBarkLoop || !ctx) return;
            const buffer = buffers.get('bark');
            if (!buffer) return;
            const src = ctx.createBufferSource();
            const gain = ctx.createGain();
            const panner = makePanner(BARK_NEAR, worldPos ?? listenerPos);
            src.buffer = buffer;
            src.loop = true;
            gain.gain.value = VOLUMES.chase_bark;
            src.connect(gain).connect(panner).connect(masterGain);
            src.start(0);
            chaseBarkLoop = { source: src, gain, panner };
        },

        stopSnore(rat) {
            const loop = snoreLoops.get(rat);
            if (!loop) return;
            try {
                loop.source.stop();
            } catch {
                /* already stopped */
            }
            snoreLoops.delete(rat);
        },

        stopAllSnores() {
            for (const rat of [...snoreLoops.keys()]) this.stopSnore(rat);
        },

        syncSnores(rats, player, dog, yaw) {
            if (!ctx || !audioSettings.soundEnabled || !player?.container) {
                this.stopAllSnores();
                return;
            }
            if (yaw !== undefined) updateListener(player, yaw);
            const buffer = buffers.get('snore');
            if (!buffer) return;
            const cat = player.container.position;
            const near = [];
            for (const rat of rats || []) {
                if (!rat?.isSleeping || rat.isConsumed || !rat.ratContainer) continue;
                const pos = rat.ratContainer.position;
                const dist = Math.hypot(pos.x - cat.x, pos.z - cat.z);
                if (dist <= SNORE_HEAR) near.push({ rat, pos, dist });
            }
            if (dog?.state === 'sleep') {
                const pos = dog.container.position;
                const dist = Math.hypot(pos.x - cat.x, pos.z - cat.z);
                if (dist <= SNORE_HEAR) near.push({rat:dog, pos, dist});
            }
            near.sort((a, b) => a.dist - b.dist);
            const keep = new Set(near.slice(0, MAX_SNORES).map((entry) => entry.rat));
            for (const rat of [...snoreLoops.keys()]) {
                if (!keep.has(rat)) this.stopSnore(rat);
            }
            for (const entry of near.slice(0, MAX_SNORES)) {
                let loop = snoreLoops.get(entry.rat);
                if (!loop) {
                    const src = ctx.createBufferSource();
                    const gain = ctx.createGain();
                    const panner = makePanner(SNORE_NEAR, entry.pos);
                    src.buffer = buffer;
                    src.loop = true;
                    gain.gain.value = VOLUMES.snore;
                    src.connect(gain).connect(panner).connect(masterGain);
                    src.start(0);
                    loop = { source: src, gain, panner };
                    snoreLoops.set(entry.rat, loop);
                }
                setNodePos(loop.panner, entry.pos.x, entry.pos.y + 0.25, entry.pos.z);
            }
        },

        stopChaseBark() {
            if (!chaseBarkLoop) return;
            try {
                chaseBarkLoop.source.stop();
            } catch {
                /* already stopped */
            }
            chaseBarkLoop = null;
        },

        startDrinkLoop() {
            if (!audioSettings.soundEnabled || drinkLoop || !ctx) return;
            const buffer = buffers.get('drink');
            if (!buffer) return;
            const src = ctx.createBufferSource();
            const gain = ctx.createGain();
            src.buffer = buffer;
            src.loop = true;
            gain.gain.value = VOLUMES.drink;
            src.connect(gain).connect(masterGain);
            src.start(0);
            drinkLoop = { source: src, gain };
        },

        stopDrinkLoop() {
            if (!drinkLoop) return;
            try {
                drinkLoop.source.stop();
            } catch {
                /* already stopped */
            }
            drinkLoop = null;
        },

        tickEnvironment({ player, dog, sleeper = null, lookYaw, delta, phase, rats }) {
            void delta;
            if (phase !== 'playing' || !player?.isDeployed) {
                if (wasDrinking) this.stopDrinkLoop();
                wasDrinking = false;
                wasBushCover = false;
                this.stopAllSnores();
                return;
            }
            updateListener(player, lookYaw);
            this.syncSnores(rats, player, sleeper);
            if (dog?.container) placeChaseBark(dog.container.position);

            const drinking = player.isDrinking === true;
            if (drinking && !wasDrinking) {
                this.startDrinkLoop();
            } else if (!drinking && wasDrinking) {
                this.stopDrinkLoop();
            }
            wasDrinking = drinking;

            const inBush = player.bushCoverActive === true;
            if (inBush && !wasBushCover) this.playBush();
            wasBushCover = inBush;
        },

        resetEnvironment() {
            for (const loop of whistleLoops.values()) stopHeld(loop);
            whistleLoops.clear();
            stopHeld(practiceWhistle);
            practiceWhistle = null;
            stopHeld(tutorialCue);
            tutorialCue = null;
            wasDrinking = false;
            wasBushCover = false;
            this.stopDrinkLoop();
            this.stopChaseBark();
            this.stopAllSnores();
            this.stopUfo();
        }
    };
}

export const gameSfx = createGameSfx();