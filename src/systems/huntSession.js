import { huntRecord } from '../game/huntRecord.js';
import { formatHuntTime, LEADERBOARD_ON, saveRun } from './highScores.js';
import { CATCHES_PER_HEART, advanceZenRecovery, huntEndsOnCatchCount, zenMarkForKind } from '../game/zenRules.js';
import { bindLabel, getBind, matchesBind, onKeybindsChange } from '../core/keybinds.js';
import { createHoldRepeat, onInputDeviceChange, PAD_BINDS, usingGamepad } from '../core/gamepad.js';
import { createWinConfetti } from '../ui/winConfetti.js';
import { onLanguageChange, t } from '../i18n/index.js';
import { createZenProfile } from '../game/zenProfile.js';

export const START_LIVES = 9;
export const RATS_TO_WIN = 25;

export function createHuntSession({ onEnd, getCatLabel, getCatchCount, getBestTime }) {
    let generation = 0;
    let active = false;
    let ended = false;
    let elapsed = 0;
    let lives = START_LIVES;
    let mode = 'hunt';
    const wallet=createZenProfile({
        getItem:key=>localStorage.getItem(key),
        setItem:(key,value)=>localStorage.setItem(key,value)
    });
    let progress = 0;

    const timerEl = document.createElement('div');
    timerEl.className = 'pounce-score hud-stat--timer';
    timerEl.innerHTML = `
        <svg class="hud-hourglass" viewBox="0 0 16 16" aria-hidden="true">
            <path fill="currentColor" d="M3.15 1.15h9.7V2.7c0 1.62-.82 3.08-2.1 3.98L8 8.85l2.75 2.17c1.28.9 2.1 2.36 2.1 3.98v1.55h-9.7v-1.55c0-1.62.82-3.08 2.1-3.98L8 8.85 5.25 6.68c-1.28-.9-2.1-2.36-2.1-3.98V1.15zm1.45 1.2v.35c0 1.02.52 1.95 1.36 2.52L8 6.85l2.04-1.63c.84-.57 1.36-1.5 1.36-2.52v-.35H4.6zm0 11.3h6.8v-.35c0-1.02-.52-1.95-1.36-2.52L8 9.15l-2.04 1.63c-.84.57-1.36 1.5-1.36 2.52v.35z"/>
        </svg>
        <span class="hud-time">0.0s</span>
    `;
    const timeReadout = timerEl.querySelector('.hud-time');

    const livesEl = document.createElement('div');
    livesEl.className = 'pounce-score hud-stat--lives';
    livesEl.setAttribute('aria-label', `Lives ${START_LIVES}`);

    const overlayEl = document.createElement('div');
    overlayEl.className = 'hunt-end-overlay';
    overlayEl.hidden = true;
    overlayEl.innerHTML = `
        <div class="hunt-end-card wood-board" role="dialog" aria-labelledby="hunt-end-title">
            <p class="eyebrow" id="hunt-end-eyebrow" data-i18n="end.huntOver">HUNT OVER</p>
            <h2 id="hunt-end-title">Title</h2>
            <div class="hunt-record" hidden>
                <strong class="hunt-finish-time"></strong>
                <span class="hunt-finish-caught"></span>
                <div class="hunt-comparison"></div>
                <strong class="hunt-gain"></strong>
            </div>
            <p class="hunt-end-detail"></p>
            <p class="hunt-save" role="status"></p>
            <div class="hunt-end-actions" role="listbox" data-i18n-aria="end.afterHunt" aria-label="After the hunt">
                <button type="button" class="hunt-end-retry is-go" role="option" data-i18n="end.tryAgain">Try again</button>
                <button type="button" class="hunt-end-menu is-quit" role="option" data-i18n="end.mainMenu">Main menu</button>
            </div>
            <p class="hunt-end-keys"></p>
        </div>
    `;
    document.body.appendChild(overlayEl);

    const titleEl = overlayEl.querySelector('#hunt-end-title');
    const eyebrowEl = overlayEl.querySelector('#hunt-end-eyebrow');
    const detailEl = overlayEl.querySelector('.hunt-end-detail');
    const recordEl = overlayEl.querySelector('.hunt-record');
    const saveEl = overlayEl.querySelector('.hunt-save');
    const retryBtn = overlayEl.querySelector('.hunt-end-retry');
    const menuBtn = overlayEl.querySelector('.hunt-end-menu');
    const keysEl = overlayEl.querySelector('.hunt-end-keys');
    const choices = [retryBtn, menuBtn];
    const confetti = createWinConfetti(overlayEl);
    let choice = 0;
    let openedAt = 0;

    let retryHandler = null;
    let menuHandler = null;

    function syncKeyHint() {
        if (document.body.classList.contains('touch-ui') && !usingGamepad()) {
            keysEl.hidden = true;
            return;
        }
        keysEl.hidden = false;
        if (usingGamepad()) {
            keysEl.textContent = t('end.padHint', { skill: PAD_BINDS.skill });
            return;
        }
        const move = ['moveForward', 'moveLeft', 'moveBack', 'moveRight']
            .map((id) => bindLabel(getBind(id)))
            .join(' ');
        keysEl.textContent = t('end.keyHint', { move });
    }

    function syncChoice() {
        choices.forEach((button, index) => {
            const selected = index === choice;
            button.classList.toggle('is-chosen', selected);
            button.setAttribute('aria-selected', String(selected));
        });
    }

    function moveChoice(step) {
        choice = (choice + step + choices.length) % choices.length;
        syncChoice();
        choices[choice].focus();
    }

    function openOverlay() {
        choice = 0;
        syncChoice();
        syncKeyHint();
        // Releasing the mouse lock clicks the center of the screen. The card
        // sits there, so ignore that click or it instantly hits Try again.
        openedAt = performance.now();
        overlayEl.classList.add('is-settling');
        overlayEl.hidden = false;
        if (document.pointerLockElement) document.exitPointerLock();
        window.setTimeout(() => {
            overlayEl.classList.remove('is-settling');
            if (!overlayEl.hidden) choices[choice].focus();
        }, 600);
    }

    function acceptChoice(handler) {
        if (performance.now() - openedAt < 700) return;
        closeOverlay();
        handler?.();
    }

    function closeOverlay() {
        overlayEl.hidden = true;
        confetti.stop();
    }

    retryBtn.addEventListener('click', () => acceptChoice(retryHandler));
    menuBtn.addEventListener('click', () => acceptChoice(menuHandler));
    choices.forEach((button, index) => {
        button.addEventListener('mouseenter', () => {
            choice = index;
            syncChoice();
        });
        button.addEventListener('focus', () => {
            choice = index;
            syncChoice();
        });
    });
    onKeybindsChange(syncKeyHint);
    onInputDeviceChange(syncKeyHint);
    const repeatChoice = createHoldRepeat();

    window.addEventListener('keydown', (event) => {
        if (overlayEl.hidden || event.repeat) return;
        const left = matchesBind('moveLeft', event) || event.code === 'ArrowLeft';
        const right = matchesBind('moveRight', event) || event.code === 'ArrowRight';
        const up = matchesBind('moveForward', event) || event.code === 'ArrowUp';
        const down = matchesBind('moveBack', event) || event.code === 'ArrowDown';
        if (left || up) {
            event.preventDefault();
            moveChoice(-1);
            return;
        }
        if (right || down) {
            event.preventDefault();
            moveChoice(1);
            return;
        }
        if (event.code === 'Enter' || event.code === 'NumpadEnter') {
            event.preventDefault();
            if (performance.now() - openedAt < 700) return;
            choices[choice].click();
        }
    });

    syncChoice();
    syncKeyHint();

    const hearts = Array.from({ length: START_LIVES }, () => {
        const heart = document.createElement('span');
        heart.className = 'hud-heart';
        heart.setAttribute('aria-hidden', 'true');
        heart.textContent = '❤';
        livesEl.appendChild(heart);
        return heart;
    });
    const recovery = document.createElement('span');
    recovery.className = 'zen-recovery';
    recovery.title = 'Every 10 rats caught restores one missing heart';
    livesEl.appendChild(recovery);
    function syncRecovery() {
        recovery.hidden = mode !== 'zen';
        recovery.textContent = t('zen.recovery', { progress, need: CATCHES_PER_HEART });
        livesEl.setAttribute('aria-label', t('hud.lives', { n: lives }) + (recovery.hidden ? '' :
            ', ' + t('zen.recovery', { progress, need: CATCHES_PER_HEART })));
    }
    let shownLives = -1;
    let shownTenths = -1;

    function syncHud() {
        const tenths = Math.floor(elapsed * 10);
        if (tenths !== shownTenths) {
            shownTenths = tenths;
            const label = formatHuntTime(elapsed);
            timeReadout.textContent = label;
            timerEl.setAttribute('aria-label', 'Time ' + label);
        }
        if (shownLives === lives) return;
        shownLives = lives;
        syncRecovery();
        hearts.forEach((heart, i) => heart.classList.toggle('is-lost', i >= lives));
    }

    function begin(options = {}) {
        generation++;
        active = true;
        ended = false;
        elapsed = 0;
        lives = START_LIVES;
        mode = options.mode === 'zen' ? 'zen' : 'hunt';
        progress = 0;
        if(mode==='zen')wallet.begin();
        syncRecovery();
        overlayEl.hidden = true;
        syncHud();
    }

    function reset() {
        generation++;
        active = false;
        ended = false;
        elapsed = 0;
        lives = START_LIVES;
        mode = 'hunt';
        progress = 0;
        syncRecovery();
        overlayEl.hidden = true;
        syncHud();
    }

    function update(delta) {
        if (!active || ended) return;
        elapsed += delta;
        syncHud();
    }

    function noteHuntCatch() {
        if (active && !ended && huntEndsOnCatchCount({ mode, caught: getCatchCount(), goal: RATS_TO_WIN })) finish('win');
    }

    function noteZenCatch(kind) {
        if (mode !== 'zen' || !active || ended) return 0;
        wallet.earn(zenMarkForKind(kind),true);
        const next = advanceZenRecovery(progress, lives, START_LIVES);
        progress = next.progress;
        if (next.lives > lives) {
            lives = next.lives;
            syncHud();
            hearts[lives - 1].animate?.([{ transform: 'scale(1.7)', filter: 'brightness(2)' }, { transform: 'scale(1)' }], 550);
        } else syncRecovery();
        return wallet.score;
    }

    function loseLifeFromDog() {
        if (!active || ended) return;
        wallet.guild.event('damage');
        lives = Math.max(0, lives - 1);
        syncHud();
        if (lives <= 0) finish('lives');
    }

    async function finish(reason) {
        if (ended) return;
        ended = true;
        active = false;
        syncHud();

        const current = generation;
        const result = { reason, elapsed, lives, caught: getCatchCount() };
        const label = getCatLabel?.() ?? 'Cat';
        const huntDetail = t('end.huntDetail', { caught: result.caught, time: formatHuntTime(elapsed) });

        recordEl.hidden = reason !== 'win';
        saveEl.textContent = '';
        if (reason === 'win') {
            // onEnd persists the new best, so read the old one first.
            const previous = getBestTime?.();
            const record = huntRecord(elapsed, previous);
            eyebrowEl.textContent = t('end.yardCleared');
            titleEl.textContent = t(record.improved ? 'end.newBest' : record.first ? 'end.firstBest' : 'end.winTitle');
            recordEl.querySelector('.hunt-finish-time').textContent = formatHuntTime(elapsed);
            recordEl.querySelector('.hunt-finish-caught').textContent = t('end.caught', { caught: result.caught });
            recordEl.querySelector('.hunt-comparison').textContent = previous > 0
                ? t(record.improved ? 'end.previousBest' : 'end.bestTime') + ' · ' + formatHuntTime(previous)
                : '';
            recordEl.querySelector('.hunt-gain').textContent = record.improved ? t('end.faster', { time: record.gain }) : '';
            detailEl.textContent = '';
            openOverlay();
            confetti.start();
        } else if (reason === 'ufo') {
            eyebrowEl.textContent = t('end.taken');
            titleEl.textContent = t('end.lightTook');
            detailEl.textContent = mode === 'zen'
                ? t('end.ufoZen', { marks: wallet.score, time: formatHuntTime(elapsed) })
                : huntDetail;
            openOverlay();
        } else if (mode === 'zen') {
            eyebrowEl.textContent = t('end.quietDoor');
            titleEl.textContent = t('end.lastLifeZen');
            detailEl.textContent = t('end.zenDetail', { marks: wallet.score, time: formatHuntTime(elapsed) });
            openOverlay();
        } else {
            eyebrowEl.textContent = t('end.huntOver');
            titleEl.textContent = reason === 'lives' ? t('end.dogLastLife') : t('end.timeUp');
            detailEl.textContent = huntDetail;
            openOverlay();
        }

        // Finish locally before any network work. A retry owns a new overlay.
        if(mode==='zen'){
            const transfer=wallet.finish(true);
            if(transfer)appendDetail(t('home.loss',{n:transfer.amount,lost:transfer.forfeited}));
            if(wallet.failed)appendDetail(t('home.error'));
        }
        onEnd?.(result);
        if (reason !== 'win' || !LEADERBOARD_ON) return;
        saveEl.textContent = t('end.saving');
        const saved = await saveRun({ timeSeconds: result.elapsed, livesLeft: result.lives, catLabel: label });
        if (generation !== current || overlayEl.hidden) return;
        saveEl.textContent = saved.message || '';
    }

    function appendDetail(text) {
        if (!text) return;
        detailEl.textContent = `${detailEl.textContent} ${text}`;
    }

    onLanguageChange(() => {
        retryBtn.textContent = t('end.tryAgain');
        menuBtn.textContent = t('end.mainMenu');
        syncKeyHint();
        syncRecovery();
    });

    syncHud();
    syncRecovery();

    return {
        timerEl,
        noteHuntCatch,
        livesEl,
        begin,
        reset,
        update,
        finish,
        noteZenCatch,
        wallet,
        addHeistMarks(value) {return wallet.earn(value);},
        rest(){return this.heal(1);},
        /** False when every heart is there already. */
        heal(n){
            if(!wallet.active||lives>=START_LIVES)return false;
            lives=Math.min(START_LIVES,lives+n);
            syncHud();
            return true;
        },
        loseLifeFromDog,
        getMode: () => mode,
        isActive: () => active && !ended,
        isEnded: () => ended,
        getElapsed: () => elapsed,
        zenResult() {
            return { marks: mode==='zen'?wallet.score:0, timeSeconds: elapsed };
        },
        getLives: () => lives,
        setHandlers({ onRetry, onMenu }) {
            retryHandler = onRetry;
            menuHandler = onMenu;
        },
        appendDetail,
        showResults: openOverlay,
        hideOverlay() {
            closeOverlay();
            ended = false;
        },
        applyGamepad(pad, delta) {
            if (!pad?.connected || overlayEl.hidden) return;
            const step = repeatChoice(pad.menuX || pad.menuY, delta);
            if (step) moveChoice(step);
            if (pad.just.a || pad.just.start) choices[choice].click();
        }
    };
}
