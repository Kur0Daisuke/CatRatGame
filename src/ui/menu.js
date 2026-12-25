import { mountControllerSetup } from '../core/padSetup.js';
import { progress, chapters } from '../tutorial/progress.js';
import { gameSfx } from '../systems/gameSfx.js';
import { crumple, warmPaper } from '../tutorial/paper.js';
import { loadLeaderboard, renderHighScoresHtml } from '../systems/highScores.js';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { CAT_SWATCHES, getCatLabel } from '../game/player.js';
import { audioSettings, onAudioChange, setMusicVolume, setSfxVolume, setSoundEnabled } from '../core/audioSettings.js';
import { mountAimAssistControls } from '../core/aimAssist.js';
import { matchesBind } from '../core/keybinds.js';
import { mountResetDataControl } from '../core/savedData.js';
import { CONTROLLER_HELP, createHoldRepeat, gamepadFrame, navigateDialog } from '../core/gamepad.js';
import { bindSettingsTabs, mountKeybindSettings } from './keybindSettings.js';
import { catVoiceSettings, setCatChatterEnabled, setTutorialTipsEnabled } from './catTips.js';
import { PARTY_SPINS, discoColor, partyFrame } from './menuParty.js';
import { createMenuHighlights } from './menuHighlights.js';
import { achievementSummary, unlockedAchievementIds, onAchievementsChange, renderAchievementsHtml } from '../systems/achievements.js';
import { RATS_TO_WIN } from '../systems/huntSession.js';
import { isZenUnlocked } from '../game/zenRules.js';
import { minigameSheetHtml, refreshMinigames } from './minigameMenu.js';
import { applyEquippedHat } from '../game/catHats.js';
import { bindPlaytestForm, playtestSheetHtml } from './playtestForm.js';
import {
    HATS,
    coatLockedCopy,
    equippedHatId,
    isCoatUnlocked,
    isHatUnlocked,
    onWardrobeChange,
    setEquippedCoat,
    setEquippedHat,
    unlockHat
} from '../game/wardrobe.js';
import { applyI18n, mountLanguageSettings, onLanguageChange, t } from '../i18n/index.js';

const POPUPS = ['minigames', 'leaderboard', 'achievements', 'settings', 'customize', 'feedback'];

export function createMenu({ player, onHeist, onFight, onLab, onCasino, onTraining, handbookOpen, onStart, onZen, onPartyStart, onPartyStop, getPartyTime, isPartyAudible }) {
    const touch = document.body.classList.contains('touch-ui');

    const root = document.createElement('main');
    root.className = 'main-menu';
    root.innerHTML = `
        <svg class="menu-noise-svg" aria-hidden="true" width="0" height="0">
            <filter id="menu-noise-filter">
                <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="4" stitchTiles="stitch"/>
            </filter>
        </svg>
        <div class="menu-grain" aria-hidden="true"></div>
        <div class="menu-disco" hidden aria-hidden="true">
            <span class="disco-spot"></span>
            <span class="disco-spot"></span>
            <span class="disco-spot"></span>
            <span class="disco-spot"></span>
            <span class="disco-flash"></span>
        </div>
        <aside class="menu-rail">
            <h1 class="menu-title" id="menu-title">
                <span class="menu-title-main">Gato</span>
                <span class="menu-title-sub">Rato</span>
            </h1>
            <nav class="menu-nav" data-i18n-aria="menu.mainMenu" aria-label="Main menu">
                <button type="button" class="menu-item menu-item--mode is-active" data-menu="start" disabled><span data-i18n="menu.hunt">Hunt</span><span class="menu-lock" hidden><span class="menu-lock-label" data-i18n="menu.locked">Locked</span><svg class="menu-lock-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.4A3.6 3.6 0 0 0 4.4 5v2.1H3.3A1.3 1.3 0 0 0 2 8.4v5.3A1.3 1.3 0 0 0 3.3 15h9.4A1.3 1.3 0 0 0 14 13.7V8.4A1.3 1.3 0 0 0 12.7 7.1H11.6V5A3.6 3.6 0 0 0 8 1.4zm0 1.5A2.1 2.1 0 0 1 10.1 5v2.1H5.9V5A2.1 2.1 0 0 1 8 2.9z"/></svg></span><span class="menu-item-arrow" aria-hidden="true"></span></button>
                <button type="button" class="menu-item menu-item--mode" data-menu="zen" disabled><span data-i18n="menu.zen">Zen</span><span class="menu-lock" hidden><span class="menu-lock-label" data-i18n="menu.locked">Locked</span><svg class="menu-lock-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.4A3.6 3.6 0 0 0 4.4 5v2.1H3.3A1.3 1.3 0 0 0 2 8.4v5.3A1.3 1.3 0 0 0 3.3 15h9.4A1.3 1.3 0 0 0 14 13.7V8.4A1.3 1.3 0 0 0 12.7 7.1H11.6V5A3.6 3.6 0 0 0 8 1.4zm0 1.5A2.1 2.1 0 0 1 10.1 5v2.1H5.9V5A2.1 2.1 0 0 1 8 2.9z"/></svg></span><span class="menu-item-arrow" aria-hidden="true"></span></button>
                <button type="button" class="menu-item menu-item--mode" data-menu="minigames" disabled><span data-i18n="menu.minigames">Minigames</span><span class="menu-item-arrow" aria-hidden="true"></span></button>
                <button type="button" class="menu-item" data-menu="training" disabled><span data-i18n="menu.tutorial">Tutorial</span> <span class="menu-training-count"></span></button>
                <button type="button" class="menu-item" data-menu="achievements"><span data-i18n="menu.achievements">Achievements</span> <span class="menu-ach-count"></span></button>
                <button type="button" class="menu-item" data-menu="leaderboard" data-i18n="menu.leaderboard">Leaderboard</button>
                <button type="button" class="menu-item" data-menu="customize" data-i18n="menu.customize">Customization</button>
                <button type="button" class="menu-item" data-menu="settings" data-i18n="menu.settings">Settings</button>
            </nav>
            <p class="menu-status" role="status"></p>
            <div class="menu-extras"></div>
        </aside>
        <section class="menu-stage">
            <div class="cat-preview" data-i18n-aria="menu.selectedCat" aria-label="Selected cat"></div>
        </section>
        <button type="button" class="menu-feedback" data-menu="feedback" data-i18n-aria="menu.feedback" aria-label="Playtest feedback">
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M6 3.5h9.2L19 7.2V20.5H6V3.5zm8.2 1.2V8H18v11.3H7.2V4.7h7zM8.6 11h6.8v1.2H8.6V11zm0 2.8h6.8v1.2H8.6v-1.2zm0 2.8h4.4V18H8.6v-1.4z"/>
            </svg>
        </button>
        <div class="menu-popup" hidden data-popup="minigames">
            ${minigameSheetHtml()}
        </div>
        <div class="menu-popup" hidden data-popup="leaderboard">
            <section class="training-paper score-page" role="dialog" aria-modal="true" aria-labelledby="board-leaderboard-title">
                <button type="button" class="book-close" data-close data-i18n-aria="menu.close" aria-label="Close">×</button>
                <div class="book-kicker" data-i18n-html="handbook.kicker">GATO RATO &nbsp; / &nbsp; FIELD NOTES</div>
                <h2 id="board-leaderboard-title" data-i18n="menu.leaderboard">Leaderboard</h2>
                <div class="score-tabs" role="tablist" aria-label="Leaderboard boards">
                    <button type="button" class="is-active" role="tab" aria-selected="true" data-board-tab="hunt" data-i18n="menu.huntTab">Hunt</button>
                    <button type="button" role="tab" aria-selected="false" data-board-tab="zen" data-i18n="menu.zenTab">Zen</button>
                </div>
                <div class="high-scores-body"></div>
                <p class="wood-foot" data-board-foot>Hunt clears rank by time. More lives break a tie.</p>
            </section>
        </div>
        <div class="menu-popup" hidden data-popup="achievements">
            <div class="wood-board wood-board--wide" role="dialog" aria-modal="true" aria-labelledby="board-achievements-title">
                <button type="button" class="wood-close" data-close data-i18n-aria="menu.close" aria-label="Close">×</button>
                <p class="wood-kicker" data-i18n="menu.scratchMarks">Scratch marks</p>
                <h2 id="board-achievements-title" data-i18n="menu.achievements">Achievements</h2>
                <div class="achievements-body wood-body"></div>
                <p class="wood-foot" data-i18n="menu.achievementsFoot">Kept in this browser. A hunt has to be underway for new ones to count.</p>
            </div>
        </div>
        <div class="menu-popup" hidden data-popup="settings">
            <div class="wood-board wood-board--wide" role="dialog" aria-modal="true" aria-labelledby="board-settings-title">
                <button type="button" class="wood-close" data-close data-i18n-aria="menu.close" aria-label="Close">×</button>
                <p class="wood-kicker" data-i18n="menu.takeBreather">Take a breather</p>
                <h2 id="board-settings-title" data-i18n="menu.settings">Settings</h2>
                <div class="settings-tabs" role="tablist" aria-label="Settings sections">
                    <button type="button" class="settings-tab is-active" role="tab" aria-selected="true" data-settings-tab="general" data-i18n="menu.general">General</button>
                    <button type="button" class="settings-tab" role="tab" aria-selected="false" data-settings-tab="controls" data-i18n="menu.controls">Controls</button>
                    <button type="button" class="settings-tab" role="tab" aria-selected="false" data-settings-tab="about" data-i18n="menu.about">About</button>
                </div>
                <div class="settings-pane" data-settings-pane="general">
                    <label class="wood-toggle"><input type="checkbox" id="menu-sound-toggle"> <span data-i18n="menu.gameSound">Game sound</span></label>
                    <label class="wood-slider"><span data-i18n="menu.music">Music</span><input type="range" id="menu-music-volume" min="0" max="100" step="1"></label>
                    <label class="wood-slider"><span data-i18n="menu.effects">Effects</span><input type="range" id="menu-sfx-volume" min="0" max="100" step="1"></label>
                    <label class="wood-toggle"><input type="checkbox" id="menu-tutorial-toggle"> <span data-i18n="menu.tutorialTips">Tutorial tips</span> <span class="about-hint" data-i18n="menu.onceEach">(once each)</span></label>
                    <label class="wood-toggle"><input type="checkbox" id="menu-chatter-toggle"> <span data-i18n="menu.catLines">Random cat lines</span></label>
                </div>
                <div class="settings-pane" data-settings-pane="controls" hidden>
                    <div class="wood-controls">${touch
                        ? '<p data-i18n="settings.touch1">Left stick moves. Drag the garden to look.</p><p data-i18n="settings.touch2">Hold RUN to sprint, SNEAK for quiet steps.</p><p data-i18n="settings.touch3">POUNCE attacks. TREE climbs. TAP the skill checks.</p>'
                        : ''
                    }</div>
                    <p class="about-hint controller-help" data-i18n="settings.controllerHelp">${CONTROLLER_HELP}</p>
                </div>
                <div class="settings-pane about-copy" data-settings-pane="about" hidden>
                    <p data-about="p1"></p>
                    <p data-i18n-html="about.p2">This web game was built with <strong>Three.js</strong> and <strong>Vite</strong>. The global leaderboard runs on <strong>Netlify</strong>.</p>
                    <h3 data-i18n="about.zenTitle">Zen</h3>
                    <p data-i18n="about.zen">Every 10 rats you catch restores one missing heart, up to nine. All rat types count equally.</p>
                    <h3 data-i18n="about.harvesterTitle">The Harvester</h3>
                    <p data-i18n="about.harvester1">In Zen, eleven rats need 20 seconds to summon the UFO. Catch the scout in the center to stop them. Sometimes the rats summon you, or another dog. As many as three dogs can share the yard.</p>
                    <p data-i18n="about.harvester2">In Zen, amber rings mark heavy objects. Lure the UFO over one and escape its beam. Three overloaded cores drive it away. Stand still for green scans and jump over blue pulses with the skill check button.</p>
                    <h3 data-i18n="about.credits">Credits</h3>
                    <ul>
                        <li data-i18n="about.creditModels">Cat, rat, Shiba Inu, tree, flower, and bush models — glTF assets used in the garden</li>
                        <li data-i18n="about.creditMusic">Music and sound effects composed for this hunt</li>
                        <li data-i18n="about.creditThree">Three.js — real-time 3D renderer</li>
                        <li data-i18n="about.creditVite">Vite &amp; PWA tooling — local play and installable fullscreen</li>
                    </ul>
                </div>
            </div>
        </div>
        <div class="menu-popup" hidden data-popup="customize">
            <div class="wood-board" role="dialog" aria-modal="true" aria-labelledby="board-customize-title">
                <button type="button" class="wood-close" data-close data-i18n-aria="menu.close" aria-label="Close">×</button>
                <p class="wood-kicker" data-i18n="menu.lookThePart">Look the part</p>
                <h2 id="board-customize-title" data-i18n="menu.customize">Customization</h2>
                <p class="wardrobe-label" data-i18n="menu.coat">Coat</p>
                <div class="wardrobe-options" role="group" data-i18n-aria="menu.catCoat" aria-label="Cat coat">
                    ${CAT_SWATCHES.map((cat) => `
                        <button type="button" class="cat-option" data-cat="${cat.id}"
                            aria-label="${cat.label} coat" aria-pressed="false" disabled>
                            <span class="cat-swatch" style="--swatch:${cat.swatch}" aria-hidden="true"></span>
                            <span class="cat-option-label">${cat.label}</span>
                        </button>
                    `).join('')}
                </div>
                <p class="wardrobe-label" data-i18n="menu.hats">Hats</p>
                <div class="wardrobe-options" role="group" data-i18n-aria="menu.hats" aria-label="Hats">
                    ${HATS.map((hat) => `
                        <button type="button" class="cat-option" data-hat="${hat.id}"
                            aria-label="${hat.label}" aria-pressed="false" disabled>
                            <span class="cat-hat" data-hat="${hat.id}" aria-hidden="true"></span>
                            <span class="cat-option-label">${hat.label}</span>
                        </button>
                    `).join('')}
                </div>
            </div>
        </div>
        <div class="menu-popup" hidden data-popup="feedback">
            ${playtestSheetHtml()}
        </div>
    `;
    document.body.appendChild(root);
    const menuSettingsTabs = bindSettingsTabs(root.querySelector('[data-popup="settings"]'));
    const menuControls = root.querySelector('[data-popup="settings"] [data-settings-pane="controls"]');
    mountAimAssistControls(menuControls, { before: menuControls.firstChild });
    mountControllerSetup(menuControls);
    if (!touch) mountKeybindSettings(root.querySelector('.wood-controls'));

    const scoresBody = root.querySelector('.high-scores-body');
    const startBtn = root.querySelector('[data-menu="start"]');
    const status = root.querySelector('.menu-status');
    let statusTimer = 0;
    function setStatus(text, { persist = false } = {}) {
        window.clearTimeout(statusTimer);
        status.textContent = text;
        if (!text || persist) return;
        statusTimer = window.setTimeout(() => {
            if (status.textContent === text) status.textContent = '';
        }, 4000);
    }
    const swatches = [...root.querySelectorAll('.cat-option[data-cat]')];
    const hatButtons = [...root.querySelectorAll('.cat-option[data-hat]')];
    const menuItems = [...root.querySelectorAll('.menu-item')];
    const minigamesBtn = root.querySelector('[data-menu="minigames"]');
    const trainingBtn = root.querySelector('[data-menu="training"]');
    const zenBtn = root.querySelector('[data-menu="zen"]');
    function unlocks() {
        return {
            start: progress.unlocked ? ['hunt'] : [],
            zen: isZenUnlocked() ? ['zen'] : [],
            achievements: unlockedAchievementIds().map(id => 'award:' + id),
            customize: [
                ...CAT_SWATCHES.filter(cat => isCoatUnlocked(cat.id)).map(cat => 'coat:' + cat.id),
                ...HATS.filter(hat => !hat.free && isHatUnlocked(hat.id)).map(hat => 'hat:' + hat.id)
            ]
        };
    }
    const highlights = createMenuHighlights(Object.values(unlocks()).flat());
    function refreshHighlights() {
        const groups = unlocks();
        for (const item of menuItems) {
            const ids = groups[item.dataset.menu];
            if (!ids) continue;
            const fresh = highlights.pending(ids).length > 0;
            item.classList.toggle('has-new', fresh);
            if (fresh) item.setAttribute('aria-description', 'New unlock');
            else item.removeAttribute('aria-description');
        }
    }
    function acknowledge(section) {
        const ids = unlocks()[section];
        if (!ids) return;
        const pending = new Set(highlights.pending(ids));
        if (section === 'achievements') {
            for (const row of achBody.querySelectorAll('[data-achievement]')) {
                row.classList.toggle('has-new', pending.has('award:' + row.dataset.achievement));
            }
        } else if (section === 'customize') {
            for (const button of [...swatches, ...hatButtons]) {
                const { cat, hat } = button.dataset;
                button.classList.toggle('has-new', pending.has(cat ? 'coat:' + cat : 'hat:' + hat));
            }
        }
        highlights.acknowledge(ids);
        refreshHighlights();
    }
    const playtest = bindPlaytestForm(root);
    root.querySelector('.menu-feedback')?.addEventListener('click', () => {
        playtest?.showPage(1);
        openPopup('feedback');
    });
    const soundToggle = root.querySelector('#menu-sound-toggle');
    const musicSlider = root.querySelector('#menu-music-volume');
    const sfxSlider = root.querySelector('#menu-sfx-volume');
    const tutorialToggle = root.querySelector('#menu-tutorial-toggle');
    const chatterToggle = root.querySelector('#menu-chatter-toggle');

    const achCount = root.querySelector('.menu-ach-count');
    const achBody = root.querySelector('.achievements-body');
    function refreshAchievements() {
        if (achCount) achCount.textContent = achievementSummary();
        if (achBody) achBody.innerHTML = renderAchievementsHtml();
        refreshHighlights();
    }
    refreshAchievements();
    onAchievementsChange(refreshAchievements);

    let boardTab = 'hunt';
    const boardFoot = root.querySelector('[data-board-foot]');
    const boardTabs = [...root.querySelectorAll('[data-board-tab]')];
    function showBoard(tab) {
        boardTab = tab === 'zen' ? 'zen' : 'hunt';
        boardTabs.forEach((button) => {
            const on = button.dataset.boardTab === boardTab;
            button.classList.toggle('is-active', on);
            button.setAttribute('aria-selected', String(on));
        });
        if (boardFoot) {
            boardFoot.textContent = boardTab === 'zen' ? t('menu.zenFoot') : t('menu.huntFoot');
        }
        if (scoresBody) scoresBody.innerHTML = renderHighScoresHtml(boardTab);
    }
    boardTabs.forEach((button) => {
        button.addEventListener('click', () => showBoard(button.dataset.boardTab));
    });

    async function refreshHighScores() {
        if (!scoresBody) return;
        const loading = loadLeaderboard();
        showBoard(boardTab);
        await loading;
        showBoard(boardTab);
    }
    void refreshHighScores();

    const discoEl = root.querySelector('.menu-disco');
    const discoSpots = [...discoEl.querySelectorAll('.disco-spot')];
    const discoFlash = discoEl.querySelector('.disco-flash');
    const titleMain = root.querySelector('.menu-title-main');
    const titleSub = root.querySelector('.menu-title-sub');

    const preview = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xfff1e0, 0x3a2418, 1.15);
    preview.add(hemi);
    const key = new THREE.DirectionalLight(0xffe6c4, 3.2);
    key.position.set(2.8, 5.6, 3.1);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.2;
    key.shadow.camera.far = 16;
    key.shadow.camera.left = -2.4;
    key.shadow.camera.right = 2.4;
    key.shadow.camera.top = 2.4;
    key.shadow.camera.bottom = -2.4;
    preview.add(key);
    const fill = new THREE.DirectionalLight(0xc48a58, 0.85);
    fill.position.set(-2.6, 1.4, 2.2);
    preview.add(fill);
    const rim = new THREE.DirectionalLight(0xffd8a8, 1.35);
    rim.position.set(-2.8, 2.4, -3.2);
    preview.add(rim);
    const bounce = new THREE.DirectionalLight(0x8a5a32, 0.45);
    bounce.position.set(0.2, -2.4, 1.2);
    preview.add(bounce);
    const ground = new THREE.Mesh(
        new THREE.CircleGeometry(1.8, 48),
        new THREE.ShadowMaterial({ opacity: 0.55 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    preview.add(ground);
    const disc = new THREE.Mesh(
        new THREE.CircleGeometry(1.55, 32),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.002;
    preview.add(disc);

    const camera = new THREE.PerspectiveCamera(26, 1.4, 0.01, 100);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    root.querySelector('.cat-preview').appendChild(renderer.domElement);

    let framedSpan = 0;

    function frameCatCamera() {
        if (!framedSpan) return;
        const span = framedSpan;
        camera.position.set(span * 0.22, span * 0.16, span * 1.85);
        camera.lookAt(0, span * 0.02, 0);
    }

    const resize = new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        if (!width || !height) return;
        renderer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        frameCatCamera();
    });
    resize.observe(root.querySelector('.cat-preview'));

    const restLight = {
        hemiSky: hemi.color.getHex(),
        hemiGround: hemi.groundColor.getHex(),
        key: key.color.getHex(),
        fill: fill.color.getHex(),
        rim: rim.color.getHex(),
        bounce: bounce.color.getHex()
    };

    let model;
    let modelRestY = 0;
    let spinPresses = 0;
    let spinVel = 0;
    const heldSpin = { left: false, right: false };
    let party = false;
    let partyDir = 1;
    let partyTime = 0;

    function spinInputAllowed() {
        if (root.hidden || handbookOpen() || isPopupOpen()) return false;
        return true;
    }

    function restorePreviewLights() {
        hemi.color.setHex(restLight.hemiSky);
        hemi.groundColor.setHex(restLight.hemiGround);
        key.color.setHex(restLight.key);
        fill.color.setHex(restLight.fill);
        rim.color.setHex(restLight.rim);
        bounce.color.setHex(restLight.bounce);
        hemi.intensity = 1.15;
        key.intensity = 3.2;
    }

    function paintDisco(frame) {
        discoSpots.forEach((spot, index) => {
            const phase = partyTime * (0.7 + index * 0.21) + index * 1.35;
            const x = 50 + Math.sin(phase) * 34 + Math.sin(phase * 2.1) * 8;
            const y = 48 + Math.cos(phase * 0.82 + index) * 28;
            const blink = Math.sin(partyTime * 10 * frame.flicker + index * 1.7) > 0.08 ? 1 : 0.18;
            spot.style.left = `${x}%`;
            spot.style.top = `${y}%`;
            spot.style.background = discoColor(partyTime, index * 1.6);
            spot.style.opacity = String(Math.min(0.58, frame.energy * blink * 0.55));
        });
        const flash = discoColor(partyTime, 1);
        discoFlash.style.opacity = String(frame.kick * frame.energy * 0.62);
        discoFlash.style.background = `radial-gradient(circle at 50% 40%, ${flash}, transparent 58%)`;
        if (frame.energy > 0.42) {
            const main = discoColor(partyTime, 0);
            const sub = discoColor(partyTime, 2);
            titleMain.style.color = main;
            titleSub.style.color = sub;
            titleMain.style.textShadow = `0 0 16px ${main}`;
            titleSub.style.textShadow = `0 0 12px ${sub}`;
        } else {
            titleMain.style.color = '';
            titleSub.style.color = '';
            titleMain.style.textShadow = '';
            titleSub.style.textShadow = '';
        }
        key.color.set(discoColor(partyTime, 0));
        fill.color.set(discoColor(partyTime, 2));
        rim.color.set(discoColor(partyTime, 3));
        bounce.color.set(discoColor(partyTime, 4));
        hemi.color.set(discoColor(partyTime, 1));
        hemi.groundColor.set(discoColor(partyTime, 5));
        hemi.intensity = 1.2 + frame.kick * 0.9;
        key.intensity = 3.2 + frame.kick * frame.energy * 2.6;
        if (!framedSpan) return;
        const hop = frame.kick * framedSpan * 0.018;
        camera.position.set(framedSpan * 0.22, framedSpan * 0.16 + hop, framedSpan * 1.85);
        camera.lookAt(0, framedSpan * 0.02 + hop * 0.3, 0);
    }

    function clearDiscoLook() {
        discoEl.hidden = true;
        root.classList.remove('is-disco');
        discoFlash.style.opacity = '0';
        titleMain.style.color = '';
        titleSub.style.color = '';
        titleMain.style.textShadow = '';
        titleSub.style.textShadow = '';
        restorePreviewLights();
        frameCatCamera();
    }

    function stopParty() {
        const wasParty = party;
        party = false;
        partyTime = 0;
        spinPresses = 0;
        spinVel = 0;
        heldSpin.left = false;
        heldSpin.right = false;
        if (model) {
            model.rotation.x = 0;
            model.rotation.z = 0;
            model.position.y = modelRestY;
        }
        clearDiscoLook();
        if (wasParty) onPartyStop?.();
        if (status && player.catModel) setStatus('');
    }

    function startParty(direction) {
        if (party) return;
        party = true;
        partyDir = direction < 0 ? -1 : 1;
        partyTime = 0;
        spinVel = 0;
        discoEl.hidden = false;
        root.classList.add('is-disco');
        const freshHat = unlockHat('tophat');
        refreshWardrobe();
        setStatus(freshHat ? t('menu.topHatSugar') : t('menu.sugarHigh'));
        onPartyStart?.();
    }

    function addSpinKick(dir) {
        if (party) return;
        spinPresses += 1;
        const kick = 1.15 * (1.13 ** (spinPresses - 1));
        spinVel += dir * kick;
        const cap = 2.8 + spinPresses * 1.25;
        spinVel = Math.max(-cap, Math.min(cap, spinVel));
        if (spinPresses >= PARTY_SPINS) startParty(Math.sign(spinVel) || dir);
    }

    function onSpinKey(event) {
        if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
        if (event.target?.closest?.('input, textarea, [contenteditable="true"]')) return;
        const left = matchesBind('moveLeft', event);
        const right = matchesBind('moveRight', event);
        if (!left && !right) return;
        if (!spinInputAllowed()) return;
        event.preventDefault();
        if (left) heldSpin.left = true;
        if (right) heldSpin.right = true;
        addSpinKick(left ? 1 : -1);
    }

    function onSpinUp(event) {
        if (matchesBind('moveLeft', event)) heldSpin.left = false;
        if (matchesBind('moveRight', event)) heldSpin.right = false;
    }

    window.addEventListener('keydown', onSpinKey);
    window.addEventListener('keyup', onSpinUp);
    window.addEventListener('blur', () => {
        heldSpin.left = false;
        heldSpin.right = false;
        heldSpin.padLeft = false;
        heldSpin.padRight = false;
    });

    const repeatMenuY = createHoldRepeat();
    const repeatMenuX = createHoldRepeat();

    function applyMenuGamepad(delta) {
        const pad = gamepadFrame();
        if (!pad?.connected) {
            heldSpin.padLeft = false;
            heldSpin.padRight = false;
            return;
        }
        if (isPopupOpen()) {
            heldSpin.padLeft = false;
            heldSpin.padRight = false;
            if (crumpling) return;
            if (pad.just.b || pad.just.start) {
                closePopups();
                return;
            }
            const board = root.querySelector('.menu-popup:not([hidden]) :is(.wood-board, .playtest-sheet, .score-page)');
            if (board) navigateDialog(board, pad, delta, repeatMenuY, repeatMenuX);
            return;
        }
        heldSpin.padLeft = pad.menuX < 0;
        heldSpin.padRight = pad.menuX > 0;
        if (pad.just.left) addSpinKick(1);
        if (pad.just.right) addSpinKick(-1);
        const step = repeatMenuY(pad.menuY, delta);
        if (step) {
            const current = menuItems.findIndex((item) => item.classList.contains('is-active'));
            const next = menuItems[(current + step + menuItems.length) % menuItems.length];
            setActiveItem(next);
            next.focus();
        }
        if (pad.just.a || pad.just.start) {
            menuItems.find((item) => item.classList.contains('is-active'))?.click();
        }
    }

    function bodyBounds(object) {
        const box = new THREE.Box3();
        object.updateWorldMatrix(true, true);
        object.traverse((child) => {
            let node = child;
            let hat = false;
            while (node) {
                if (node.name === 'cat-hat') hat = true;
                node = node.parent;
            }
            if (!child.isMesh || hat) return;
            box.union(new THREE.Box3().setFromObject(child, true));
        });
        return box;
    }

    function showPreview() {
        if (model) preview.remove(model);
        model = cloneSkinned(player.catModel);
        model.position.set(0, 0, 0);
        model.quaternion.identity();
        model.rotation.y = ['graduate', 'thief', 'headband', 'visor', 'aces'].includes(equippedHatId()) ? 0.4 : Math.PI;
        model.updateWorldMatrix(false, true, true);
        const box = bodyBounds(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        model.position.sub(center);
        model.traverse((child) => {
            if (!child.isMesh) return;
            child.castShadow = true;
            child.receiveShadow = true;
        });
        const floorY = box.min.y - center.y;
        ground.position.y = floorY;
        disc.position.y = floorY + 0.002;
        const floorScale = Math.max(size.x, size.z) * 0.7;
        ground.scale.setScalar(floorScale);
        disc.scale.setScalar(floorScale * 0.92);
        preview.add(model);
        modelRestY = model.position.y;
        framedSpan = size.length();
        frameCatCamera();
    }

    function syncSwatches() {
        swatches.forEach((button) => {
            const id = button.dataset.cat;
            const open = isCoatUnlocked(id);
            const label = t('coat.' + id);
            button.classList.toggle('is-locked', !open);
            button.setAttribute('aria-pressed', String(open && button.dataset.cat === player.catModelId));
            button.setAttribute('aria-label', open ? t('menu.coatAria', { coat: label }) : coatLockedCopy(id));
            const coatName = button.querySelector('.cat-option-label');
            if (coatName) coatName.textContent = label;
        });
        hatButtons.forEach((button) => {
            const id = button.dataset.hat;
            const open = isHatUnlocked(id);
            const def = HATS.find((hat) => hat.id === id);
            const label = t('hat.' + id);
            button.classList.toggle('is-locked', !open);
            button.disabled = false;
            button.setAttribute('aria-pressed', String(open && equippedHatId() === id));
            button.setAttribute('aria-label', open ? label : `${label}. ${t('hat.' + id + '.how') || def.how}`);
            const hatName = button.querySelector('.cat-option-label');
            if (hatName) hatName.textContent = label;
        });
    }

    function refreshWardrobe() {
        syncSwatches();
        refreshHighlights();
    }

    function refreshTraining() {
        trainingBtn.querySelector('.menu-training-count').textContent = progress.done + '/' + chapters.length;
        const zen = isZenUnlocked();
        for (const [btn, unlocked] of [[startBtn, progress.unlocked], [zenBtn, zen]]) {
            btn.dataset.locked = String(!unlocked);
            btn.querySelector('.menu-lock').hidden = unlocked;
            const mode = btn === startBtn ? t('menu.hunt') : t('menu.zen');
            btn.setAttribute('aria-label', unlocked ? mode : t('menu.lockedAria', { mode }));
        }
        const tutorialNew = !progress.unlocked;
        trainingBtn.classList.toggle('has-new', tutorialNew);
        if (tutorialNew) trainingBtn.setAttribute('aria-description', t('menu.startHere'));
        else trainingBtn.removeAttribute('aria-description');
        refreshHighlights();
        setActiveItem(tutorialNew ? trainingBtn : zenBtn.classList.contains('has-new') ? zenBtn : startBtn);
    }

    function ready() {
        minigamesBtn.disabled=trainingBtn.disabled=false;
        refreshTraining();
        showPreview();
        swatches.forEach((button) => { button.disabled = false; });
        startBtn.disabled = false;
        zenBtn.disabled = false;
        setStatus('');
        refreshWardrobe();
    }

    const previewReady = player.ready.then(ready);
    previewReady.catch(() => {
        swatches.forEach((button) => { button.disabled = false; });
        setStatus(t('menu.catLoadFail'), { persist: true });
    });

    swatches.forEach((button) => button.addEventListener('click', async () => {
        const id = button.dataset.cat;
        if (!isCoatUnlocked(id)) {
            setStatus(coatLockedCopy(id));
            return;
        }
        const nextId = id === player.catModelId ? 'original' : id;
        swatches.forEach((item) => { item.disabled = true; });
        startBtn.disabled = zenBtn.disabled = minigamesBtn.disabled = trainingBtn.disabled = true;
        setStatus(t('menu.loadingCoat'), { persist: true });
        try {
            setEquippedCoat(nextId);
            await player.setCatModel(nextId);
            ready();
        } catch {
            setStatus(t('menu.coatLoadFail'), { persist: true });
            startBtn.disabled = zenBtn.disabled = minigamesBtn.disabled = trainingBtn.disabled = !player.catModel;
        } finally {
            swatches.forEach((item) => { item.disabled = false; });
            refreshWardrobe();
        }
    }));

    hatButtons.forEach((button) => button.addEventListener('click', () => {
        const id = button.dataset.hat;
        const def = HATS.find((hat) => hat.id === id);
        if (!isHatUnlocked(id)) {
            setStatus((def && t('hat.' + id + '.how')) || t('menu.hatLocked'));
            return;
        }
        setEquippedHat(equippedHatId() === id ? null : id);
        void applyEquippedHat(player.catModel, { roll: false }).then((applied) => {
            if (applied) showPreview();
        });
        refreshWardrobe();
        setStatus(equippedHatId() === id ? t('menu.hatOn', { hat: t('hat.' + id) }) : t('menu.hatOff'));
    }));

    onWardrobeChange(() => refreshWardrobe());

    function setActiveItem(item) {
        menuItems.forEach((el) => el.classList.toggle('is-active', el === item));
    }

    menuItems.forEach((item) => {
        item.addEventListener('mouseenter', () => setActiveItem(item));
        item.addEventListener('focus', () => setActiveItem(item));
    });

    function openPopup(name) {
        POPUPS.forEach((id) => {
            const popup = root.querySelector(`[data-popup="${id}"]`);
            if (!popup) return;
            popup.hidden = id !== name;
        });
        const dialog = root.querySelector(`[data-popup="${name}"] :is(.wood-board, .playtest-sheet, .score-page)`);
        dialog?.querySelector('[data-close]')?.focus();
        if (name === 'achievements') refreshAchievements();
        if (name === 'minigames') {
            refreshMinigames(root);
            dialog.querySelector('[data-minigame]').focus();
        }
        acknowledge(name);
        if (name === 'customize') placeCustomize();
        if (name === 'leaderboard') {
            void refreshHighScores();
            void gameSfx.unlock().then(() => gameSfx.paper());
            warmPaper();
            dialog.scrollTop = 0;
            boardTabs.find((tab) => tab.classList.contains('is-active'))?.focus({ preventScroll: true });
        }
        if (name === 'settings') {
            menuSettingsTabs.show('general');
            if (document.body.classList.contains('using-pad')) dialog.querySelector('[data-settings-tab="general"]')?.focus();
            tutorialToggle.checked = catVoiceSettings.tutorials;
            chatterToggle.checked = catVoiceSettings.chatter;
        }
    }

    function placeCustomize() {
        const popup = root.querySelector('[data-popup="customize"]');
        const board = popup?.querySelector('.wood-board');
        const btn = root.querySelector('[data-menu="customize"]');
        if (!popup || popup.hidden || !board || !btn) return;
        const btnRect = btn.getBoundingClientRect();
        const rootRect = root.getBoundingClientRect();
        const width = board.offsetWidth;
        const height = board.offsetHeight;
        let left = btnRect.right - rootRect.left + 28;
        let top = btnRect.top - rootRect.top + btnRect.height / 2 - height / 2;
        if (left + width > rootRect.width - 16) {
            left = Math.max(16, btnRect.left - rootRect.left);
            top = btnRect.bottom - rootRect.top + 10;
        }
        top = Math.max(16, Math.min(top, rootRect.height - height - 16));
        board.style.left = `${left}px`;
        board.style.top = `${top}px`;
    }

    window.addEventListener('resize', placeCustomize);

    const scorePopup = root.querySelector('[data-popup="leaderboard"]');
    const scorePage = scorePopup.querySelector('.score-page');
    let crumpling = false;
    /** The score page is crumpled up and thrown away, like the handbook. */
    async function tossScores() {
        crumpling = true;
        await crumple(scorePage);
        crumpling = false;
        scorePopup.hidden = true;
        scorePage.hidden = false;
        if (!root.hidden) root.querySelector('[data-menu="leaderboard"]').focus({ preventScroll: true });
    }
    function closePopups() {
        if (crumpling) return;
        POPUPS.forEach((id) => {
            const popup = root.querySelector(`[data-popup="${id}"]`);
            if (!popup || popup.hidden) return;
            if (popup === scorePopup && !root.hidden) void tossScores();
            else popup.hidden = true;
        });
    }

    function isPopupOpen() {
        return POPUPS.some((id) => {
            const popup = root.querySelector(`[data-popup="${id}"]`);
            return popup && !popup.hidden;
        });
    }

    function handleItem(item) {
        const action = item.dataset.menu;
        if (action === 'zen' && !isZenUnlocked()) {
            setStatus(progress.unlocked ? t('menu.zenNeedDoor') : t('menu.zenNeedTutorial'));
            return;
        }
        if (action === 'training' || (action === 'start' && !progress.unlocked)) {
            closePopups();
            onTraining({locked:action === 'start'});
            return;
        }
        setActiveItem(item);
        if (item.disabled) return;
        if (action === 'start' || action === 'zen') {
            acknowledge(action);
            closePopups();
            root.hidden = true;
            if (action === 'zen') onZen?.();
            else onStart();
            return;
        }
        openPopup(action);
    }

    menuItems.forEach((item) => item.addEventListener('click', () => handleItem(item)));

    root.querySelectorAll('[data-minigame]').forEach((tile) => {
        tile.addEventListener('click', () => {
            closePopups();
            root.hidden = true;
            if (tile.dataset.minigame === 'heist') onHeist();
            else if (tile.dataset.minigame === 'lab') onLab();
            else if (tile.dataset.minigame === 'casino') onCasino();
            else onFight();
        });
    });

    root.querySelectorAll('[data-close]').forEach((btn) => {
        btn.addEventListener('click', closePopups);
    });
    root.querySelectorAll('.menu-popup').forEach((popup) => {
        popup.addEventListener('click', (event) => {
            if (event.target === popup) closePopups();
        });
    });
    function syncAudioUi() {
        soundToggle.checked = audioSettings.soundEnabled;
        musicSlider.value = String(Math.round(audioSettings.musicVolume * 100));
        sfxSlider.value = String(Math.round(audioSettings.sfxVolume * 100));
    }
    syncAudioUi();
    soundToggle.addEventListener('change', () => setSoundEnabled(soundToggle.checked));
    musicSlider.addEventListener('input', () => setMusicVolume(Number(musicSlider.value) / 100));
    sfxSlider.addEventListener('input', () => setSfxVolume(Number(sfxSlider.value) / 100));
    onAudioChange(syncAudioUi);

    mountLanguageSettings(root.querySelector('[data-popup="settings"] [data-settings-pane="general"]'), {
        after: root.querySelector('#menu-chatter-toggle')?.closest('label')
    });
    mountResetDataControl(root.querySelector('[data-popup="settings"] [data-settings-pane="general"]'));
    function refreshLanguage() {
        applyI18n(root);
        const about = root.querySelector('[data-about="p1"]');
        if (about) about.textContent = t('about.p1', { n: RATS_TO_WIN });
        refreshAchievements();
        showBoard(boardTab);
        refreshTraining();
        refreshWardrobe();
        refreshMinigames(root);
    }
    onLanguageChange(refreshLanguage);
    refreshLanguage();
    tutorialToggle.checked = catVoiceSettings.tutorials;
    chatterToggle.checked = catVoiceSettings.chatter;
    tutorialToggle.addEventListener('change', () => setTutorialTipsEnabled(tutorialToggle.checked));
    chatterToggle.addEventListener('change', () => setCatChatterEnabled(chatterToggle.checked));

    root.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isPopupOpen()) {
            event.preventDefault();
            closePopups();
            return;
        }
        const tiles = [...root.querySelectorAll('[data-popup="minigames"]:not([hidden]) [data-minigame]')];
        if (tiles.length && event.key.startsWith('Arrow')) {
            event.preventDefault();
            const step = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1;
            const at = tiles.indexOf(document.activeElement);
            tiles[at < 0 ? 0 : (at + step + tiles.length) % tiles.length].focus();
            return;
        }
        if (isPopupOpen()) return;
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        const current = menuItems.findIndex((item) => item.classList.contains('is-active'));
        const dir = event.key === 'ArrowDown' ? 1 : -1;
        const next = menuItems[(current + dir + menuItems.length) % menuItems.length];
        setActiveItem(next);
        next.focus();
    });

    return {
        element: root,
        previewReady,
        offlineStatus(saved) {
            setStatus(saved ? t('menu.offlineReady') : t('menu.offlineIncomplete'));
        },
        refreshTraining() { refreshTraining(); refreshWardrobe(); showPreview(); },
        show() {
            root.hidden = false;
            closePopups();
            setStatus('');
            refreshTraining();
        },
        revealZen() {
            refreshTraining();
        },
        update(delta, acceptInput = true) {
            if (root.hidden) {
                heldSpin.padLeft = false;
                heldSpin.padRight = false;
                if (party || spinPresses) stopParty();
                return;
            }
            if (acceptInput && !root.inert && !handbookOpen()) applyMenuGamepad(delta);
            if (model) {
                if (party) {
                    const audioTime = getPartyTime?.() ?? 0;
                    if (isPartyAudible?.() && audioTime > 0.04) partyTime = audioTime;
                    else partyTime += delta;
                    const frame = partyFrame(partyTime, partyDir);
                    model.rotation.y += frame.omega * delta;
                    model.rotation.x = THREE.MathUtils.damp(model.rotation.x, frame.tilt, 5, delta);
                    const lean = THREE.MathUtils.clamp(-frame.omega * 0.012, -0.4, 0.4);
                    model.rotation.z = THREE.MathUtils.damp(model.rotation.z, lean, 8, delta);
                    model.position.y = modelRestY + frame.bob;
                    paintDisco(frame);
                } else {
                    const held = ((heldSpin.left || heldSpin.padLeft) ? 1 : 0)
                        + ((heldSpin.right || heldSpin.padRight) ? -1 : 0);
                    if (held && spinInputAllowed()) {
                        spinVel += held * (2.4 + spinPresses * 0.9) * delta;
                        const cap = 2.8 + Math.max(spinPresses, 1) * 1.25;
                        spinVel = Math.max(-cap, Math.min(cap, spinVel));
                    }
                    if (spinPresses > 0) {
                        spinVel *= Math.exp(-0.9 * delta);
                        model.rotation.y += spinVel * delta;
                        const lean = THREE.MathUtils.clamp(-spinVel * 0.04, -0.28, 0.28);
                        model.rotation.z = THREE.MathUtils.damp(model.rotation.z, lean, 8, delta);
                    } else {
                        model.rotation.y += delta * 0.16;
                        model.rotation.z = THREE.MathUtils.damp(model.rotation.z, 0, 6, delta);
                    }
                }
            }
            renderer.render(preview, camera);
        },
        refreshHighScores,
        redrawScores() { showBoard(boardTab); },
        getSelectedCatLabel() {
            return getCatLabel(player.catModelId);
        }
    };
}
