import { formatHuntTime, saveRun } from './highScores.js';
import { CATCHES_PER_HEART, advanceZenRecovery, huntEndsOnCatchCount, zenMarkForKind } from '../game/zenRules.js';
import { bindLabel, getBind, matchesBind, onKeybindsChange } from '../core/keybinds.js';
import { createHoldRepeat, onInputDeviceChange, PAD_BINDS, usingGamepad } from '../core/gamepad.js';
import { createWinConfetti } from '../ui/winConfetti.js';
import { onLanguageChange, t } from '../i18n/index.js';
import { createHuntCombo } from '../game/huntCombo.js';

export const START_LIVES = 9;
export const RATS_TO_WIN = 25;

const BEST_POINTS = 'catrat-hunt-best-points';

/** Remembers the best score on this device. Returns true for a new record. */
function keepBestPoints(points) {
    try {
        if (points <= (Number(localStorage.getItem(BEST_POINTS)) || 0)) return false;
        localStorage.setItem(BEST_POINTS, String(points));
        return true;
    } catch { return false; }
}

export function createHuntSession({ onEnd, getCatLabel, onCombo }) {
    const combo = createHuntCombo();
    let generation = 0;
    let active = false;
    let ended = false;
    let elapsed = 0;
    let lives = START_LIVES;
    let totalRats = 0;
    let ratsRemaining = 0;
    let mode = 'hunt';
    let zenMarks = 0, progress = 0;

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

    const comboEl = document.createElement('div');
    comboEl.className = 'hunt-combo';
    comboEl.innerHTML = '<b></b><span></span>';
    function syncCombo() {
        comboEl.hidden = mode === 'zen' || !combo.points;
        comboEl.classList.toggle('is-on', combo.times > 1);
        comboEl.children[0].textContent = '×' + Math.max(1, combo.times);
        comboEl.children[1].textContent = combo.points.toLocaleString();
        comboEl.setAttribute('aria-label', t('combo.label', { times: Math.max(1, combo.times), points: combo.points }));
    }
    function noteComboCatch(kind, golden) {
        if (mode === 'zen' || !active || ended) return 0;
        const { times, gained } = combo.caught(kind, golden);
        syncCombo();
        comboEl.animate?.([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], 320);
        onCombo?.(t(times > 1 ? 'combo.up' : 'combo.first', { times, points: gained }), 'success');
        return times;
    }
    /** @param {'noticed'|'missed'|'bitten'} reason */
    function breakCombo(reason) {
        if (mode === 'zen' || !active || ended) return;
        const lost = combo.broken(reason);
        if (!lost) return;
        syncCombo();
        if (lost > 1) onCombo?.(t('combo.' + reason), 'fail');
    }

    const overlayEl = document.createElement('div');
    overlayEl.className = 'hunt-end-overlay';
    overlayEl.hidden = true;
    overlayEl.innerHTML = `
        <div class="hunt-end-card wood-board" role="dialog" aria-labelledby="hunt-end-title">
            <p class="eyebrow" id="hunt-end-eyebrow" data-i18n="end.huntOver">HUNT OVER</p>
            <h2 id="hunt-end-title">Title</h2>
            <p class="hunt-end-detail"></p>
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
    const retryBtn = overlayEl.querySelector('.hunt-end-retry');
    const menuBtn = overlayEl.querySelector('.hunt-end-menu');
    const keysEl = overlayEl.querySelector('.hunt-end-keys');
    const choices = [retryBtn, menuBtn];
    const confetti = createWinConfetti();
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

    function begin(total, options = {}) {
        generation++;
        active = true;
        ended = false;
        elapsed = 0;
        lives = START_LIVES;
        totalRats = total;
        ratsRemaining = total;
        mode = options.mode === 'zen' ? 'zen' : 'hunt';
        zenMarks = progress = 0;
        combo.reset();
        syncCombo();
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
        totalRats = 0;
        ratsRemaining = 0;
        mode = 'hunt';
        zenMarks = progress = 0;
        combo.reset();
        syncCombo();
        syncRecovery();
        overlayEl.hidden = true;
        syncHud();
    }

    function update(delta) {
        if (!active || ended) return;
        elapsed += delta;
        combo.update(delta);
        syncHud();
    }

    function ratsCaught() {
        return Math.max(0, totalRats - ratsRemaining);
    }

    function setRatsRemaining(count) {
        ratsRemaining = count;
        if (!active || ended) return;
        if (huntEndsOnCatchCount({ mode, caught: ratsCaught(), goal: RATS_TO_WIN })) finish('win');
    }

    function noteZenCatch(kind) {
        if (mode !== 'zen' || !active || ended) return 0;
        zenMarks += zenMarkForKind(kind);
        const next = advanceZenRecovery(progress, lives, START_LIVES);
        progress = next.progress;
        if (next.lives > lives) {
            lives = next.lives;
            syncHud();
            hearts[lives - 1].animate?.([{ transform: 'scale(1.7)', filter: 'brightness(2)' }, { transform: 'scale(1)' }], 550);
        } else syncRecovery();
        return zenMarks;
    }

    function loseLifeFromDog() {
        if (!active || ended) return;
        breakCombo('bitten');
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
        const result = { reason, elapsed, lives, ratsRemaining, totalRats };
        const label = getCatLabel?.() ?? 'Cat';
        const caught = ratsCaught();

        if (reason === 'win') {
            eyebrowEl.textContent = t('end.yardCleared');
            titleEl.textContent = t('end.winTitle', { n: RATS_TO_WIN });
            detailEl.textContent = t('end.winDetail', { caught, time: formatHuntTime(elapsed), lives });
            openOverlay();
            confetti.start();
        } else if (reason === 'ufo') {
            eyebrowEl.textContent = t('end.taken');
            titleEl.textContent = t('end.lightTook');
            detailEl.textContent = mode === 'zen'
                ? t('end.ufoZen', { marks: zenMarks, time: formatHuntTime(elapsed) })
                : t('end.ufoHunt', { caught, n: RATS_TO_WIN });
            openOverlay();
        } else if (mode === 'zen') {
            eyebrowEl.textContent = t('end.quietDoor');
            titleEl.textContent = t('end.lastLifeZen');
            detailEl.textContent = t('end.zenDetail', { marks: zenMarks, time: formatHuntTime(elapsed) });
            openOverlay();
        } else {
            eyebrowEl.textContent = t('end.huntOver');
            titleEl.textContent = reason === 'lives' ? t('end.dogLastLife') : t('end.timeUp');
            detailEl.textContent =
                reason === 'lives'
                    ? t('end.livesDetail', { caught, n: RATS_TO_WIN, total: totalRats, time: formatHuntTime(elapsed) })
                    : t('end.timeDetail', { caught, n: RATS_TO_WIN });
            openOverlay();
        }

        if (mode !== 'zen' && combo.points) {
            appendDetail(t('combo.result', { points: combo.points.toLocaleString(), best: combo.best }));
            if (keepBestPoints(combo.points)) appendDetail(t('combo.record'));
        }

        // Finish locally before any network work. A retry owns a new overlay.
        onEnd?.(result);
        if (reason !== 'win') return;
        const summary = detailEl.textContent;
        appendDetail(t('end.saving'));
        const saved = await saveRun({ timeSeconds: result.elapsed, livesLeft: result.lives, catLabel: label });
        if (generation !== current || overlayEl.hidden) return;
        detailEl.textContent = summary;
        appendDetail(saved.message);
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
        syncCombo();
    });

    syncHud();
    syncRecovery();
    syncCombo();

    return {
        timerEl,
        comboEl,
        noteComboCatch,
        breakCombo,
        livesEl,
        begin,
        reset,
        update,
        finish,
        setRatsRemaining,
        noteZenCatch,
        addHeistMarks(value) {
            if(active && !ended && mode==='zen')zenMarks+=value;
            return zenMarks;
        },
        noteHarvesterVictory() {
            if (active && !ended && mode === 'zen') zenMarks += 2000;
            return zenMarks;
        },
        loseLifeFromDog,
        getMode: () => mode,
        isActive: () => active && !ended,
        isEnded: () => ended,
        getElapsed: () => elapsed,
        zenResult() {
            return { marks: zenMarks, timeSeconds: elapsed };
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
