import doorUrl from '../sfx/door_opening.mp3';
import swipeUrl from '../sfx/cheese_swipe.mp3';
import shatterUrl from '../sfx/bottle_shatter.mp3';
import woodCreakUrl from '../sfx/wood_creak.mp3';
import ventUrl from '../sfx/vent.mp3';
import tutorialSuccessUrl from '../sfx/tutorial_success.mp3';
import tutorialFailUrl from '../sfx/tutorial_fail.mp3';
import tutorialHintUrl from '../sfx/tutorial_clickhint.mp3';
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
    let masterGain = null, humLeft = 0;
    let earFilter = null;
    let unlocked = false;
    const buffers = new Map();
    let loadPromise = null;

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
    const listenerPos = { x: 0, y: 0, z: 0 };

    function applyMasterMute() {
        if (!masterGain) return;
        masterGain.gain.value = audioSettings.soundEnabled ? audioSettings.sfxVolume : 0;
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

    function playBuffer(buffer, volume = 1, when = 0, playbackRate = 1, spatial = null, worldPos = null) {
        if (!ctx || !masterGain || !buffer || !audioSettings.soundEnabled) return null;
        if (spatial && worldPos && distXZ(worldPos) > spatial.maxDistance) return null;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        src.playbackRate.value = playbackRate;
        gain.gain.value = volume;
        if (spatial && worldPos) {
            const panner = makePanner(spatial, worldPos);
            src.connect(gain).connect(panner).connect(masterGain);
            const t = when > 0 ? when : ctx.currentTime;
            src.start(t);
            return { source: src, gain, panner };
        }
        src.connect(gain).connect(masterGain);
        const t = when > 0 ? when : ctx.currentTime;
        src.start(t);
        return { source: src, gain };
    }

    function playNamed(name, spatial, worldPos) {
        const vol = VOLUMES[name] ?? 0.7;
        const buffer = buffers.get(name);
        if (buffer) playBuffer(buffer, vol, 0, 1, spatial, worldPos);
    }

    function playUrlVaried(url, volMin, volMax, rateMin, rateMax, spatial, worldPos) {
        const buffer = buffers.get(url);
        if (!buffer) return;
        const vol = volMin + Math.random() * (volMax - volMin);
        const rate = rateMin + Math.random() * (rateMax - rateMin);
        playBuffer(buffer, vol, 0, rate, spatial, worldPos);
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
        src.connect(gain).connect(panner).connect(masterGain);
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
            for (const multiplier of [1, 1.51, 2]) {
                const tone = ctx.createOscillator(), gain = ctx.createGain();
                tone.frequency.value = (61 + 24 * progress) * multiplier;
                gain.gain.setValueAtTime(0, t);
                gain.gain.linearRampToValueAtTime((0.035 + progress*0.065)/multiplier, t+0.24);
                gain.gain.linearRampToValueAtTime(0, t+0.56);
                tone.connect(gain).connect(panner);
                tone.start(t);
                tone.stop(t+0.57);
            }
        },

        harvesterCue(name) {
            if (!ctx || !masterGain || !unlocked) return;
            if (name === 'obstacleHit' || name === 'finalHit' || name === 'groundHit') {
                if (buffers.has(name)) return playNamed(name);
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
            const osc = ctx.createOscillator(), gain = ctx.createGain();
            osc.type = to < 60 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(from, now);
            osc.frequency.exponentialRampToValueAtTime(to, now + duration);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(to < 60 ? 0.52 : 0.12, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            osc.connect(gain).connect(masterGain);
            osc.start(now);
            osc.stop(now + duration);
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

        heistSound(name) { playNamed(name); },

        /** The dark lab has its own ears, because the yard's listener sleeps underground. */
        xenoEars(player, yaw) { if (ctx && unlocked) updateListener(player, yaw); },
        /** Tones and noise bursts for the hunt. `strength` runs from 0 to 1. */
        xeno(name, worldPos = null, strength = 1) {
            if (!ctx || !masterGain || !unlocked || !audioSettings.soundEnabled) return;
            const now = ctx.currentTime;
            let out = masterGain;
            if (worldPos) {
                if (distTo({ x: worldPos.x, y: 0.5, z: worldPos.z }) > 24) return;
                out = makePanner({ refDistance: 1.5, maxDistance: 24, rolloff: 1 }, { x: worldPos.x, y: 0.5, z: worldPos.z });
                out.connect(masterGain);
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
            if (name === 'beep') tone('square', 1100 + 900 * strength, 1000 + 880 * strength, 0.09, 0.045 + 0.05 * strength);
            else if (name === 'tick') tone('sine', 320, 260, 0.05, 0.05);
            else if (name === 'thud') { tone('sine', 90, 38, 0.16, 0.5 * strength); air(900, 300, 0.05, 0.12 * strength); }
            else if (name === 'heart') { tone('sine', 62, 40, 0.13, 0.4 * strength); tone('sine', 54, 36, 0.13, 0.28 * strength, 0.19); }
            else if (name === 'hiss') air(3200, 5200, 0.9, 0.3, 0.8);
            else if (name === 'lost') air(1800, 700, 0.8, 0.2, 2);
            else if (name === 'scream') {
                tone('sawtooth', 620, 1500, 0.28, 0.16); tone('sawtooth', 1500, 420, 0.7, 0.18, 0.26);
                tone('sawtooth', 1560, 455, 0.7, 0.14, 0.27); air(2600, 1100, 0.95, 0.4, 1.4);
            }
            else if (name === 'rattle') for (let i = 0; i < 5; i++) { air(2100, 900, 0.07, 0.4, 3, i * 0.13); tone('square', 170, 110, 0.05, 0.08, i * 0.13); }
            else if (name === 'open') { air(700, 240, 0.32, 0.6, 1); tone('triangle', 190, 60, 0.3, 0.4); }
            else if (name === 'ventIn' || name === 'ventOut') for (let i = 0; i < 4; i++) { tone('triangle', 210 - i * 22, 70, 0.22, 0.36, i * 0.2); air(1300, 500, 0.12, 0.3, 2, i * 0.2); }
            else if (name === 'clatter') for (let i = 0; i < 4; i++) { tone('triangle', 1900 - i * 210, 900, 0.09, 0.34 / (i + 1), i * 0.11); air(4200, 2200, 0.05, 0.3 / (i + 1), 3, i * 0.11); }
            else if (name === 'hum') { tone('sawtooth', 120, 240, 0.9, 0.09); tone('sine', 480, 960, 0.9, 0.06); }
            else if (name === 'klaxon') { tone('sawtooth', 440, 330, 0.5, 0.2); tone('sawtooth', 440, 330, 0.5, 0.2, 0.62); }
            else if (name === 'cloak') { air(500, 2400, 0.4, 0.2, 1); tone('sine', 300, 900, 0.35, 0.07); }
            else if (name === 'exhale' || name === 'gasp') { air(1600, 420, name === 'gasp' ? 0.8 : 0.4, name === 'gasp' ? 0.45 : 0.18, 1); }
            else if (name === 'empty') tone('triangle', 150, 90, 0.12, 0.14);
            else if (name === 'babble') { const f = 150 + Math.random() * 120; tone('sawtooth', f, f * (0.8 + Math.random() * 0.5), 0.07 + Math.random() * 0.05, 0.035); tone('triangle', f * 2.5, f * 2, 0.07, 0.03); }
            else if (name === 'skillWarn') { tone('sine', 1320, 1320, 0.12, 0.16); tone('sine', 1760, 1760, 0.18, 0.14, 0.12); }
            else if (name === 'skillMiss') { air(5200, 900, 0.35, 0.7, 0.7); tone('sawtooth', 240, 55, 0.4, 0.3); air(3000, 2400, 0.08, 0.4, 3, 0.4); air(3400, 2400, 0.06, 0.3, 3, 0.55); }
        },
        /** Ringside bell: one strike opens a round, three close it. */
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
            playUrlVaried(pickRandom(SQUEAK_URLS), 0.12, 0.24, 0.92, 1.14, RAT_VOICE, worldPos);
        },

        playDogSpeak(worldPos) {
            playUrlVaried(pickRandom(DOG_SPEAK_URLS), 0.28, 0.55, 0.86, 1.14, DOG_NEAR, worldPos);
        },

        playMeow() {
            playUrlVaried(pickRandom(MEOW_URLS), 0.2, 0.45, 0.9, 1.2);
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
            playUrlVaried(pickRandom(LAUGH_URLS), 0.42, 0.68, 0.94, 1.08);
        },

        /** Arrival and departure, flat in the mix so the whole yard hears them. */
        playUfoEnter() {
            playNamed('ufo_enter');
        },

        playUfoFlyaway() {
            playNamed('ufo_flyaway');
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