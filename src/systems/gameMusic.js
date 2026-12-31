import victoryUrl from '../music/Victory.mp3';
import loseUrl from '../music/Lose.mp3';
import ratshotUrl from '../music/piston_heart.mp3';
import fightUrl from '../music/FightClub.mp3';
import tutorialUrl from '../music/Tuto.mp3';
import ritualUrl from '../music/summoning.mp3';
import bossUrl from '../music/UFOBoss.mp3';
import menuUrl from '../music/Menu.mp3';
import bgUrl from '../music/Bg.mp3';
import nightUrl from '../music/Bg_Night.mp3';
import chaseUrl from '../music/Chase.mp3';
import sugarUrl from '../music/Sugar_High_Pursuit.mp3';
import donUrl from '../music/LuckyWhisker.mp3';
import dropTheCall from '../music/Don_t_You_Drop_The_Call.mp3';
import gravity from '../music/Gravity_Never_heard_of_it.mp3';
import hound from '../music/hound_at_the_gate.mp3';
import whiskers from '../music/Whiskers_in_the_Vault.mp3';
import { bandLevel, createBand } from './casinoBand.js';
import caveChaseUrl from '../music/Cave_chase.mp3';
import jailbreakUrl from '../music/Jailbreak.mp3';
import caveUrl from '../music/Cave.mp3';
import cave2Url from '../music/Cave2.mp3';
import { audioSettings, onAudioChange } from '../core/audioSettings.js';
import { pickCaveTrack } from './caveTrack.js';

export { pickCaveTrack };

const BG_VOLUME = 0.5;
const TUTORIAL_VOLUME = BG_VOLUME * 0.4;
const BG_FAST_RATE = 1.16;
const BG_SLOW_RATE = 0.82;
const BG_BUSH_VOLUME = 0.3;
const MENU_VOLUME = 0.55;
const CHASE_VOLUME = 0.65;
const CAVE_VOLUME = 0.52;

const BG_DUCK_DURING_CHASE = 0.12;
const CHASE_TAIL_SECONDS = 3;

const FILTER_OPEN_HZ = 14000;
const FILTER_BUSH_HZ = 520;

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function makeLoopingAudio(url) {
    const el = new Audio();
    el.loop = true;
    el.preload = 'none';
    el.crossOrigin = 'anonymous';
    el.src = url;
    el.preservesPitch = true;
    return el;
}

/**
 * Menu, garden BGM, and chase stingers. Bush cover muffles BGM via a low-pass filter.
 */
export function createGameMusic() {
    const victoryEl = makeLoopingAudio(victoryUrl);
    victoryEl.loop = false;
    const loseEl = makeLoopingAudio(loseUrl);
    loseEl.loop = false;
    // The victory or defeat track that owns the speakers right now.
    let ending = null;
    const tutorialEl = makeLoopingAudio(tutorialUrl);
    let tutorialGain = null;
    const ritualEl = makeLoopingAudio(ritualUrl);
    let ritualGain = null;
    const bossEl = makeLoopingAudio(bossUrl);
    let bossGain = null;
    const menuEl = makeLoopingAudio(menuUrl);
    const bgEl = makeLoopingAudio(bgUrl);
    const nightEl = makeLoopingAudio(nightUrl);
    const chaseEl = makeLoopingAudio(chaseUrl);
    const sugarEl = makeLoopingAudio(sugarUrl);
    const caveEls = [makeLoopingAudio(caveUrl), makeLoopingAudio(cave2Url),makeLoopingAudio(caveChaseUrl), makeLoopingAudio(fightUrl), makeLoopingAudio(jailbreakUrl),makeLoopingAudio(donUrl)];
    // The Don hears the house tune slowly, from behind a closed door.
    const donTrack = caveEls.length-1, slow = caveEls[donTrack];
    slow.preservesPitch = false; slow.defaultPlaybackRate = slow.playbackRate = .7;
    const ratshotTrack = caveEls.push(makeLoopingAudio(ratshotUrl)) - 1;
    const bandStart = caveEls.length;
    const band = createBand([
        ['Don’t You Drop the Call', dropTheCall],
        ['Gravity Never Heard of It', gravity],
        ['Hound at the Gate', hound],
        ['Whiskers in the Vault', whiskers]
    ].map(([title, url]) => {
        const song = makeLoopingAudio(url);
        song.loop = false;
        return { title, index: caveEls.push(song) - 1 };
    }));

    let ctx = null;
    let unlocked = false;
    let bgGain = null;
    let nightGain = null;
    let bushFilter = null;
    let menuGain = null;
    let chaseGain = null;
    let sugarGain = null;
    let caveGains = [null, null];
    let masterGain = null;
    let earFilter = null;

    let mode = 'menu';
    let menuParty = false;
    let chaseTail = 0;
    let nightBed = false;
    let wasHunting = false;
    let dogCatchWasActive = false;
    let caveOn = false;
    let caveIndex = 0;
    let caveTrack = 0;
    let caveLevel = 1;

    function wireGraph() {
        if (ctx) return;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ctx = new Ctx();

        menuGain = ctx.createGain();
        chaseGain = ctx.createGain();
        sugarGain = ctx.createGain();
        bgGain = ctx.createGain();
        nightGain = ctx.createGain();
        masterGain = ctx.createGain();
        const victoryGain = ctx.createGain();
        victoryGain.gain.value = BG_VOLUME;
        ctx.createMediaElementSource(victoryEl).connect(victoryGain).connect(masterGain);
        ctx.createMediaElementSource(loseEl).connect(victoryGain);
        tutorialGain = ctx.createGain();
        tutorialGain.gain.value = 0;
        ctx.createMediaElementSource(tutorialEl).connect(tutorialGain).connect(masterGain);
        ritualGain = ctx.createGain();
        ritualGain.gain.value = 0;
        ctx.createMediaElementSource(ritualEl).connect(ritualGain).connect(masterGain);
        bossGain = ctx.createGain();
        bossGain.gain.value = 0;
        ctx.createMediaElementSource(bossEl).connect(bossGain).connect(masterGain);
        bushFilter = ctx.createBiquadFilter();
        bushFilter.type = 'lowpass';
        bushFilter.Q.value = 0.85;
        bushFilter.frequency.value = FILTER_OPEN_HZ;

        const menuSrc = ctx.createMediaElementSource(menuEl);
        const bgSrc = ctx.createMediaElementSource(bgEl);
        const nightSrc = ctx.createMediaElementSource(nightEl);
        const chaseSrc = ctx.createMediaElementSource(chaseEl);
        const sugarSrc = ctx.createMediaElementSource(sugarEl);
        caveGains = caveEls.map(() => ctx.createGain());

        menuSrc.connect(menuGain).connect(masterGain);
        bgSrc.connect(bgGain).connect(bushFilter);
        nightSrc.connect(nightGain).connect(bushFilter);
        bushFilter.connect(masterGain);
        chaseSrc.connect(chaseGain).connect(masterGain);
        sugarSrc.connect(sugarGain).connect(masterGain);
        caveEls.forEach((el, i) => {
            ctx.createMediaElementSource(el).connect(caveGains[i]).connect(masterGain);
            caveGains[i].gain.value = 0;
        });
        earFilter = ctx.createBiquadFilter();
        earFilter.type = 'lowpass';
        earFilter.frequency.value = 18000;
        earFilter.Q.value = 0.65;
        masterGain.connect(earFilter);
        earFilter.connect(ctx.destination);

        menuGain.gain.value = 0;
        bgGain.gain.value = 0;
        nightGain.gain.value = 0;
        chaseGain.gain.value = 0;
        sugarGain.gain.value = 0;
        applyMasterMute();
    }

    function applyMasterMute() {
        if (!masterGain) return;
        masterGain.gain.value = audioSettings.soundEnabled ? audioSettings.musicVolume : 0;
    }

    onAudioChange(applyMasterMute);

    async function ensureRunning() {
        wireGraph();
        if (!ctx) return;
        if (ctx.state === 'suspended') await ctx.resume();
    }

    async function unlock() {
        if (unlocked) return;
        unlocked = true;
        await ensureRunning();
    }

    function playIfPaused(el) {
        if (!el.paused) return;
        const p = el.play();
        if (p?.catch) p.catch(() => {});
    }

    function rampGain(node, target, delta, rate = 6) {
        if (!node) return;
        const t = 1 - Math.exp(-rate * delta);
        node.gain.value += (target - node.gain.value) * t;
    }

    function rampFilter(freq, delta) {
        if (!bushFilter) return;
        const t = 1 - Math.exp(-8 * delta);
        bushFilter.frequency.value += (freq - bushFilter.frequency.value) * t;
    }

    function bgTempo(player) {
        let rate = 1;
        if ((player?.speedBoostMul || 1) > 1.05) rate *= BG_FAST_RATE;
        if ((player?.slowMul || 1) < 0.95) rate *= BG_SLOW_RATE;
        return rate;
    }

    function rampRate(el, target, delta) {
        const t = 1 - Math.exp(-2.8 * delta);
        el.playbackRate += (target - el.playbackRate) * t;
    }

    function rampBgRate(target, delta) {
        rampRate(bgEl, target, delta);
        rampRate(nightEl, target, delta);
    }

    function stopBed(el, gain) {
        if (gain) gain.gain.value = 0;
        if (!el.paused) el.pause();
    }

    function stopCaves() {
        band.clear();
        caveEls.forEach((el, i) => stopBed(el, caveGains[i]));
        caveOn = false;
    }

    function mixCaves(delta, paused) {
        const target = CAVE_VOLUME * caveLevel * (paused ? 0.35 : 1);
        caveEls.forEach((el, i) => {
            if (i === caveIndex) playBed(el, caveGains[i], target, delta);
            else {
                rampGain(caveGains[i], 0, delta, 8);
                if (caveGains[i] && caveGains[i].gain.value < 0.02 && !el.paused) el.pause();
            }
        });
    }

    function playBed(el, gain, target, delta) {
        playIfPaused(el);
        rampGain(gain, target, delta, 2.4);
    }

    // The music warns across the yard. The local hum still points to the circle.
    function mixRitual(progress, paused, delta) {
        if (!ritualGain) return;
        if (progress > 0 && !paused) {
            playIfPaused(ritualEl);
            rampGain(ritualGain, lerp(0.18, 0.78, progress), delta, 4);
        } else {
            rampGain(ritualGain, 0, delta, 6);
            if (ritualGain.gain.value < 0.005) {
                stopBed(ritualEl, ritualGain);
                if (!progress && ritualEl.currentTime > 0) ritualEl.currentTime = 0;
            }
        }
    }

    const playVictory = () => playEnding(victoryEl);
    const playLose = () => playEnding(loseEl);
    function playEnding(el) {
        if (!unlocked || !ctx || ending) return;
        ending = el;
        stopCaves();
        stopSugar();
        stopBed(bgEl, bgGain);
        stopBed(nightEl, nightGain);
        stopBed(menuEl, menuGain);
        stopBed(chaseEl, chaseGain);
        stopBed(bossEl, bossGain);
        stopBed(ritualEl, ritualGain);
        stopBed(tutorialEl, tutorialGain);
        el.currentTime = 0;
        playIfPaused(el);
    }

    function stopVictory() {
        if (!ending) return;
        ending.pause();
        ending.currentTime = 0;
        ending = null;
    }

    function onMenu() {
        stopVictory();
        mode = 'menu';
        chaseTail = 0;
        nightBed = false;
        wasHunting = false;
        dogCatchWasActive = false;
        bgEl.playbackRate = 1;
        nightEl.playbackRate = 1;
        stopBed(bgEl, bgGain);
        stopBed(nightEl, nightGain);
        stopCaves();
    }

    function stopSugar() {
        menuParty = false;
        if (sugarGain) sugarGain.gain.value = 0;
        if (!sugarEl.paused) {
            sugarEl.pause();
            sugarEl.currentTime = 0;
        }
    }

    /** Menu easter egg: Sugar High Pursuit replaces the menu loop. */
    function setMenuParty(active) {
        wireGraph();
        if (!active) {
            stopSugar();
            return;
        }
        menuParty = true;
        menuEl.pause();
        if (menuGain) menuGain.gain.value = 0;
        sugarEl.currentTime = 0;
        if (sugarGain) sugarGain.gain.value = 0;
        playIfPaused(sugarEl);
        void ensureRunning();
    }

    function getPartyTime() {
        return sugarEl.currentTime || 0;
    }

    function isPartyAudible() {
        return menuParty && !sugarEl.paused && sugarEl.currentTime > 0.04;
    }

    function onGameplayStart() {
        stopVictory();
        mode = 'game';
        chaseTail = 0;
        wasHunting = false;
        dogCatchWasActive = false;
        stopSugar();
        bgEl.playbackRate = 1;
    }

    /** Cat slipped the dog — cut chase stinger immediately (no tail). */
    function onCatFreed() {
        wireGraph();
        chaseTail = 0;
        wasHunting = false;
        dogCatchWasActive = false;
        if (chaseGain) chaseGain.gain.value = 0;
        if (chaseEl && !chaseEl.paused) {
            chaseEl.pause();
            chaseEl.currentTime = 0;
        }
    }

    /** Start chase BGM on the same beat as the opening bark. */
    function onChaseStart() {
        wireGraph();
        wasHunting = true;
        chaseTail = 0;
        if (chaseGain) chaseGain.gain.value = CHASE_VOLUME;
        playIfPaused(chaseEl);
    }

    function updateChaseState(dog, dogCatch, delta) {
        const hunting = dog?.chasing;
        const catchActive = dogCatch?.isActive?.() ?? false;

        if (hunting) {
            chaseTail = 0;
        } else if (wasHunting && !hunting) {
            chaseTail = Math.max(chaseTail, CHASE_TAIL_SECONDS);
        }
        if (catchActive && !dogCatchWasActive) {
            chaseTail = Math.max(chaseTail, CHASE_TAIL_SECONDS);
        }
        if (chaseTail > 0) {
            chaseTail = Math.max(0, chaseTail - delta);
        }

        wasHunting = hunting;
        dogCatchWasActive = catchActive;

        return hunting || chaseTail > 0;
    }

    function bushMix(player) {
        if (!player?.isDeployed) return { volMul: 1, sneak: 0 };
        const latched = player.bushCoverActive === true || player.invisible === true;
        const blend = player.invisible ? 1 : Math.min(1, Math.max(0, player.bushBlend ?? 0));
        const sneak = latched ? Math.max(blend, 0.55) : blend * 0.65;
        const volMul = latched
            ? BG_BUSH_VOLUME / BG_VOLUME
            : lerp(1, BG_BUSH_VOLUME / BG_VOLUME, sneak);
        return { volMul, sneak };
    }

    async function update(delta, { phase, player, dog, dogCatch, boss, night = 0, ritualProgress = 0, paused = false, quiet = false, cave = false, caveChase = false }) {
        if (!unlocked) return;
        await ensureRunning();

        if (ending) return;
        if (phase === 'training') {
            playBed(tutorialEl, tutorialGain, paused ? TUTORIAL_VOLUME * 0.25 : TUTORIAL_VOLUME, delta);
        } else if (!tutorialEl.paused) {
            rampGain(tutorialGain, 0, delta, 10);
            if (!tutorialGain || tutorialGain.gain.value < 0.005) {
                stopBed(tutorialEl, tutorialGain);
                tutorialEl.currentTime = 0;
            }
        }
        const inGame = phase === 'playing' || phase === 'dropping';
        if (phase === 'menu') mode = 'menu';
        else if (inGame && mode === 'menu') mode = 'game';

        const charge = inGame && !boss ? Math.min(1, Math.max(0, ritualProgress)) : 0;
        mixRitual(charge, paused, delta);
        const backgroundMix = charge && !paused ? lerp(0.8, 0.14, charge) : 1;

        if (boss && inGame) {
            playIfPaused(bossEl);
            rampGain(bossGain, CHASE_VOLUME, delta, 2);
        } else {
            rampGain(bossGain, 0, delta, 4);
            if (bossGain?.gain.value < 0.01 && !bossEl.paused) {
                bossEl.pause();
                bossEl.currentTime = 0;
            }
        }
        const chaseOn = inGame && !boss && updateChaseState(dog, dogCatch, delta);
        const { volMul: bushVolMul, sneak } = inGame ? bushMix(player) : { volMul: 1, sneak: 0 };

        if (mode === 'menu') {
            rampBgRate(1, delta);
            if (menuParty) {
                playIfPaused(sugarEl);
                rampGain(sugarGain, MENU_VOLUME, delta, 8);
                rampGain(menuGain, 0, delta, 14);
                if (menuGain && menuGain.gain.value < 0.02 && !menuEl.paused) menuEl.pause();
            } else {
                playIfPaused(menuEl);
                rampGain(menuGain, MENU_VOLUME, delta);
                rampGain(sugarGain, 0, delta, 12);
                if (sugarGain && sugarGain.gain.value < 0.02 && !sugarEl.paused) {
                    sugarEl.pause();
                    sugarEl.currentTime = 0;
                }
            }
            rampGain(bgGain, 0, delta, 8);
            rampGain(nightGain, 0, delta, 8);
            rampGain(chaseGain, 0, delta, 10);
            if (bgGain && bgGain.gain.value < 0.02 && !bgEl.paused) bgEl.pause();
            if (nightGain && nightGain.gain.value < 0.02 && !nightEl.paused) nightEl.pause();
            if (chaseGain && chaseGain.gain.value < 0.02 && !chaseEl.paused) chaseEl.pause();
            stopCaves();
            return;
        }

        if (!menuEl.paused) {
            rampGain(menuGain, 0, delta, 10);
            if (menuGain && menuGain.gain.value < 0.02) menuEl.pause();
        }
        if (!sugarEl.paused) {
            rampGain(sugarGain, 0, delta, 10);
            if (sugarGain && sugarGain.gain.value < 0.02) {
                sugarEl.pause();
                sugarEl.currentTime = 0;
            }
        }

        if (inGame && cave) {
            // The band shares the cave mixer, including its pause and master volume controls.
            const casino = caveChase === 'casino';
            const don = caveChase === 'don', track = don ? donTrack : casino ? bandStart : caveChase === 'ratshot' ? ratshotTrack : caveChase === 'fight' ? 3 : caveChase === 'hunt' || caveChase === 'hunted' ? 4 : caveChase ? 2 : 0;
            // The hunt is played by ear, so its music stays far in the background and only rises a little in a chase.
            caveLevel = quiet ? 0 : don ? .55 : casino ? bandLevel(player.container.position) : caveChase === 'hunt' ? 0.18 : caveChase === 'hunted' ? 0.4 : 1;
            // The Don's room temporarily takes over the mixer. A paid request
            // belongs to the end of the band's current song, even across that visit.
            const advanceBand = casino && (!band.current || caveEls[band.current.index].ended);
            if (!caveOn || caveTrack !== track || advanceBand) {
                caveTrack = track;
                if (!casino && !don) band.clear();
                if (casino) caveIndex = (advanceBand ? band.next() : band.current).index;
                else caveIndex = track || pickCaveTrack();
                if (!casino || advanceBand) caveEls[caveIndex].currentTime = 0;
                caveOn = true;
            }
            stopBed(bgEl, bgGain);
            stopBed(nightEl, nightGain);
            rampGain(chaseGain, 0, delta, 10);
            if (chaseGain && chaseGain.gain.value < 0.02 && !chaseEl.paused) chaseEl.pause();
            mixCaves(delta, paused);
            return;
        }
        if (caveOn) stopCaves();

        if (inGame) {
            const nightMix = Math.min(1, Math.max(0, night));
            if (nightMix >= 0.62) nightBed = true;
            else if (nightMix <= 0.38) nightBed = false;
            const bgTarget = quiet ? 0 : boss ? BG_VOLUME * 0.14 :
                BG_VOLUME * bushVolMul * backgroundMix * (chaseOn ? BG_DUCK_DURING_CHASE : 1);
            if (nightBed) {
                stopBed(bgEl, bgGain);
                playBed(nightEl, nightGain, bgTarget, delta);
            } else {
                stopBed(nightEl, nightGain);
                playBed(bgEl, bgGain, bgTarget, delta);
            }
            rampFilter(
                boss ? 420 + 250 * Math.sin(boss.time * 9) : sneak > 0.02 ? lerp(FILTER_OPEN_HZ, FILTER_BUSH_HZ, sneak) : FILTER_OPEN_HZ,
                delta
            );
            const enraged = dog?.tier === 4;
            rampBgRate(boss ? 0.78 + 0.09 * Math.sin(boss.time * 4) : bgTempo(player) * (enraged ? 1.12 : 1), delta);
            rampRate(chaseEl, enraged ? 1.13 : 1, delta);

            if (chaseOn) {
                playIfPaused(chaseEl);
                rampGain(chaseGain, CHASE_VOLUME * (paused ? 1 : 1 - charge * 0.45), delta);
            } else {
                rampGain(chaseGain, 0, delta, 10);
                if (chaseGain && chaseGain.gain.value < 0.02 && !chaseEl.paused) {
                    chaseEl.pause();
                    chaseEl.currentTime = 0;
                }
            }
        } else {
            rampBgRate(1, delta);
            rampGain(bgGain, 0, delta, 8);
            rampGain(nightGain, 0, delta, 8);
            rampGain(chaseGain, 0, delta, 10);
            if (bgGain && bgGain.gain.value < 0.02 && !bgEl.paused) bgEl.pause();
            if (nightGain && nightGain.gain.value < 0.02 && !nightEl.paused) nightEl.pause();
            if (chaseGain && chaseGain.gain.value < 0.02 && !chaseEl.paused) chaseEl.pause();
        }
    }

    return {
        muffle(seconds = 3.6) {
            wireGraph();
            if (!earFilter || !ctx) return;
            const now = ctx.currentTime;
            const freq = earFilter.frequency;
            freq.cancelScheduledValues(now);
            freq.setValueAtTime(240, now);
            freq.exponentialRampToValueAtTime(16000, now + seconds);
        },
        unlock,
        band,
        playVictory,
        playLose,
        stopVictory,
        stopCaves,
        onMenu,
        onGameplayStart,
        onChaseStart,
        onCatFreed,
        setMenuParty,
        getPartyTime,
        isPartyAudible,
        update
    };
}