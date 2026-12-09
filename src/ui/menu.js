import { loadLeaderboard, renderHighScoresHtml } from '../systems/highScores.js';
import * as THREE from 'three';
import { CAT_SWATCHES, getCatLabel } from '../game/player.js';
import { audioSettings, onAudioChange, setMusicVolume, setSfxVolume, setSoundEnabled } from '../core/audioSettings.js';
import { debugSettings, onWireframesChange, setWireframesVisible } from '../core/debugSettings.js';
import { controlsBlurb, matchesBind, onKeybindsChange } from '../core/keybinds.js';
import { CONTROLLER_HELP, createHoldRepeat, gamepadFrame, navigateDialog } from '../core/gamepad.js';
import { bindSettingsTabs, mountKeybindSettings } from './keybindSettings.js';
import { catVoiceSettings, setCatChatterEnabled, setTutorialTipsEnabled } from './catTips.js';
import { PARTY_SPINS, discoColor, partyFrame } from './menuParty.js';
import { achievementSummary, onAchievementsChange, renderAchievementsHtml } from '../systems/achievements.js';
import { RATS_TO_WIN } from '../systems/huntSession.js';
import { isZenUnlocked } from '../game/zenRules.js';

const POPUPS = ['leaderboard', 'achievements', 'settings', 'about', 'exit'];

export function createMenu({ player, onStart, onZen, onExit, onPartyStart, onPartyStop, getPartyTime, isPartyAudible }) {
    const touch = document.body.classList.contains('touch-ui');
    const controlsHint = touch
        ? 'Stick to move · drag to look · RUN · SNEAK · POUNCE · TREE · TAP skill checks'
        : controlsBlurb();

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
            <nav class="menu-nav" aria-label="Main menu">
                <button type="button" class="menu-item is-active" data-menu="start" disabled>
                    Start<span class="menu-item-arrow" aria-hidden="true">▶</span>
                </button>
                <button type="button" class="menu-item" data-menu="leaderboard">Leaderboard</button>
                <button type="button" class="menu-item" data-menu="achievements">Achievements <span class="menu-ach-count"></span></button>
                <button type="button" class="menu-item" data-menu="settings">Settings</button>
                <button type="button" class="menu-item" data-menu="about">About</button>
                <button type="button" class="menu-item" data-menu="exit">Exit</button>
            </nav>
            <p class="menu-status" role="status">Getting your paws ready.</p>
            <div class="menu-extras"></div>
            <p class="menu-credit">A little hunt. A lot of trouble.</p>
        </aside>
        <section class="menu-stage">
            <div class="cat-preview" aria-label="Selected cat"></div>
            <div class="cat-swatches" role="group" aria-label="Cat coat">
                ${CAT_SWATCHES.map((cat) => `
                    <button type="button" class="cat-swatch" data-cat="${cat.id}"
                        style="--swatch:${cat.swatch}"
                        aria-label="${cat.label} coat" aria-pressed="false" disabled></button>
                `).join('')}
            </div>
        </section>
        <div class="menu-popup" hidden data-popup="leaderboard">
            <div class="wood-board" role="dialog" aria-modal="true" aria-labelledby="board-leaderboard-title">
                <button type="button" class="wood-close" data-close aria-label="Close">×</button>
                <p class="wood-kicker">Field notes</p>
                <h2 id="board-leaderboard-title">Leaderboard</h2>
                <div class="settings-tabs" role="tablist" aria-label="Leaderboard boards">
                    <button type="button" class="settings-tab is-active" role="tab" aria-selected="true" data-board-tab="hunt">Hunt</button>
                    <button type="button" class="settings-tab" role="tab" aria-selected="false" data-board-tab="zen">Zen</button>
                </div>
                <div class="high-scores-body wood-body"></div>
                <p class="wood-foot" data-board-foot>Hunt clears rank by time. More lives break a tie.</p>
            </div>
        </div>
        <div class="menu-popup" hidden data-popup="achievements">
            <div class="wood-board wood-board--wide" role="dialog" aria-modal="true" aria-labelledby="board-achievements-title">
                <button type="button" class="wood-close" data-close aria-label="Close">×</button>
                <p class="wood-kicker">Scratch marks</p>
                <h2 id="board-achievements-title">Achievements</h2>
                <div class="achievements-body wood-body"></div>
                <p class="wood-foot">Kept in this browser. A hunt has to be underway for new ones to count.</p>
            </div>
        </div>
        <div class="menu-popup" hidden data-popup="settings">
            <div class="wood-board" role="dialog" aria-modal="true" aria-labelledby="board-settings-title">
                <button type="button" class="wood-close" data-close aria-label="Close">×</button>
                <p class="wood-kicker">Take a breather</p>
                <h2 id="board-settings-title">Settings</h2>
                <div class="settings-tabs" role="tablist" aria-label="Settings sections">
                    <button type="button" class="settings-tab is-active" role="tab" aria-selected="true" data-settings-tab="general">General</button>
                    <button type="button" class="settings-tab" role="tab" aria-selected="false" data-settings-tab="controls">Controls</button>
                </div>
                <div class="settings-pane" data-settings-pane="general">
                    <label class="wood-toggle"><input type="checkbox" id="menu-sound-toggle"> Game sound</label>
                    <label class="wood-slider"><span>Music</span><input type="range" id="menu-music-volume" min="0" max="100" step="1"></label>
                    <label class="wood-slider"><span>Effects</span><input type="range" id="menu-sfx-volume" min="0" max="100" step="1"></label>
                    <label class="wood-toggle"><input type="checkbox" id="menu-wireframe-toggle"> Debug wireframes</label>
                    <label class="wood-toggle"><input type="checkbox" id="menu-tutorial-toggle"> Tutorial tips <span class="about-hint">(once each)</span></label>
                    <label class="wood-toggle"><input type="checkbox" id="menu-chatter-toggle"> Random cat lines</label>
                </div>
                <div class="settings-pane" data-settings-pane="controls" hidden>
                    <div class="wood-controls">${touch
                        ? '<p>Left stick moves. Drag the garden to look.</p><p>Hold RUN to sprint, SNEAK for quiet steps.</p><p>POUNCE attacks. TREE climbs. TAP the skill checks.</p>'
                        : ''
                    }</div>
                    <p class="about-hint controller-help">${CONTROLLER_HELP}</p>
                </div>
            </div>
        </div>
        <div class="menu-popup" hidden data-popup="about">
            <div class="wood-board wood-board--wide" role="dialog" aria-modal="true" aria-labelledby="board-about-title">
                <button type="button" class="wood-close" data-close aria-label="Close">×</button>
                <p class="wood-kicker">The garden is alive</p>
                <h2 id="board-about-title">About</h2>
                <div class="wood-body about-copy">
                    <p>GatoRato is a stealth hunt in a backyard garden. Catch ${RATS_TO_WIN} of the 50 rats before the dog spends your nine lives. You drop in from the sky. After that, it is paws, patience, and a little chaos.</p>
                    <p>This web game was built with <strong>Three.js</strong> and <strong>Vite</strong>. The global leaderboard runs on <strong>Netlify</strong>.</p>
                    <h3>Credits</h3>
                    <ul>
                        <li>Cat, rat, Shiba Inu, tree, flower, and bush models — glTF assets used in the garden</li>
                        <li>Music and sound effects composed for this hunt</li>
                        <li>Three.js — real-time 3D renderer</li>
                        <li>Vite &amp; PWA tooling — local play and installable fullscreen</li>
                    </ul>
                    <p class="about-hint">${controlsHint}</p>
                    <p class="about-hint controller-help">${CONTROLLER_HELP}</p>
                </div>
            </div>
        </div>
        <div class="menu-popup" hidden data-popup="exit">
            <div class="wood-board" role="dialog" aria-modal="true" aria-labelledby="board-exit-title">
                <button type="button" class="wood-close" data-close aria-label="Close">×</button>
                <p class="wood-kicker">The rats will wait</p>
                <h2 id="board-exit-title">Leave the garden?</h2>
                <p class="wood-body">You can close this tab, or come back whenever the hunt calls.</p>
                <div class="wood-actions">
                    <button type="button" class="wood-btn wood-btn--ghost" data-close>Stay</button>
                    <button type="button" class="wood-btn" data-confirm-exit>Exit</button>
                </div>
            </div>
        </div>
        <div class="menu-exit-screen" hidden>
            <div class="wood-board">
                <p class="wood-kicker">Until next time</p>
                <h2>Thanks for hunting.</h2>
                <p class="wood-body">You can close this tab, or return to the garden.</p>
                <div class="wood-actions">
                    <button type="button" class="wood-btn" data-return-menu>Return</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(root);
    const menuSettingsTabs = bindSettingsTabs(root.querySelector('[data-popup="settings"]'));
    if (!touch) {
        mountKeybindSettings(root.querySelector('.wood-controls'));
        onKeybindsChange(() => {
            const hint = root.querySelector('.about-hint');
            if (hint) hint.textContent = controlsBlurb();
        });
    }

    const scoresBody = root.querySelector('.high-scores-body');
    const startBtn = root.querySelector('[data-menu="start"]');
    const status = root.querySelector('.menu-status');
    const swatches = [...root.querySelectorAll('.cat-swatch')];
    const menuItems = [...root.querySelectorAll('.menu-item')];
    const exitScreen = root.querySelector('.menu-exit-screen');
    const soundToggle = root.querySelector('#menu-sound-toggle');
    const musicSlider = root.querySelector('#menu-music-volume');
    const sfxSlider = root.querySelector('#menu-sfx-volume');
    const wireToggle = root.querySelector('#menu-wireframe-toggle');
    const tutorialToggle = root.querySelector('#menu-tutorial-toggle');
    const chatterToggle = root.querySelector('#menu-chatter-toggle');

    const achCount = root.querySelector('.menu-ach-count');
    const achBody = root.querySelector('.achievements-body');
    function refreshAchievements() {
        if (achCount) achCount.textContent = achievementSummary();
        if (achBody) achBody.innerHTML = renderAchievementsHtml();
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
            boardFoot.textContent = boardTab === 'zen'
                ? 'Zen marks rank by points. Dumb 100, scout 200, pouncer 300.'
                : 'Hunt clears rank by time. More lives break a tie.';
        }
        if (scoresBody) scoresBody.innerHTML = renderHighScoresHtml(boardTab);
    }
    boardTabs.forEach((button) => {
        button.addEventListener('click', () => showBoard(button.dataset.boardTab));
    });

    async function refreshHighScores() {
        if (!scoresBody) return;
        scoresBody.innerHTML = '<p class="high-scores-empty">Loading the board…</p>';
        await loadLeaderboard();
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
        camera.position.set(span * 0.04, span * 0.28, span * 1.32);
        camera.lookAt(0, 0, 0);
        camera.rotateX(THREE.MathUtils.degToRad(camera.fov) * 0.18);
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
        if (root.hidden || exitScreen.hidden === false || isPopupOpen()) return false;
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
        camera.position.set(framedSpan * 0.04, framedSpan * 0.28 + hop, framedSpan * 1.32);
        camera.lookAt(0, hop * 0.3, 0);
        camera.rotateX(THREE.MathUtils.degToRad(camera.fov) * 0.18);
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
        if (status && player.catModel) status.textContent = '';
    }

    function startParty(direction) {
        if (party) return;
        party = true;
        partyDir = direction < 0 ? -1 : 1;
        partyTime = 0;
        spinVel = 0;
        discoEl.hidden = false;
        root.classList.add('is-disco');
        status.textContent = 'Sugar high.';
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
            if (pad.just.b || pad.just.start) {
                closePopups();
                return;
            }
            const board = root.querySelector('.menu-popup:not([hidden]) .wood-board');
            if (board) navigateDialog(board, pad, delta, repeatMenuY, repeatMenuX);
            return;
        }
        if (!exitScreen.hidden) {
            heldSpin.padLeft = false;
            heldSpin.padRight = false;
            const board = exitScreen.querySelector('.wood-board');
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

    function showPreview() {
        if (model) preview.remove(model);
        model = player.catModel.clone(true);
        model.position.set(0, 0, 0);
        model.quaternion.identity();
        const box = new THREE.Box3().setFromObject(model);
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
            button.setAttribute('aria-pressed', String(button.dataset.cat === player.catModelId));
        });
    }

    function ready() {
        showPreview();
        swatches.forEach((button) => { button.disabled = false; });
        startBtn.disabled = false;
        const zenBtn = root.querySelector('[data-menu="zen"]');
        if (zenBtn) zenBtn.disabled = false;
        status.textContent = '';
        syncSwatches();
    }

    player.ready.then(ready).catch(() => {
        swatches.forEach((button) => { button.disabled = false; });
        status.textContent = 'Cat could not load. Try another coat.';
    });

    swatches.forEach((button) => button.addEventListener('click', async () => {
        const nextId = button.dataset.cat === player.catModelId ? 'original' : button.dataset.cat;
        swatches.forEach((item) => { item.disabled = true; });
        startBtn.disabled = true;
        status.textContent = 'Loading coat…';
        try {
            await player.setCatModel(nextId);
            ready();
        } catch {
            status.textContent = 'Could not load this coat. Try another.';
            startBtn.disabled = !player.catModel;
        } finally {
            swatches.forEach((item) => { item.disabled = false; });
        }
    }));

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
        const dialog = root.querySelector(`[data-popup="${name}"] .wood-board`);
        dialog?.querySelector('.wood-close')?.focus();
        if (name === 'leaderboard') void refreshHighScores();
        if (name === 'achievements') refreshAchievements();
        if (name === 'settings') {
            menuSettingsTabs.show('general');
            tutorialToggle.checked = catVoiceSettings.tutorials;
            chatterToggle.checked = catVoiceSettings.chatter;
        }
    }

    function closePopups() {
        POPUPS.forEach((id) => {
            const popup = root.querySelector(`[data-popup="${id}"]`);
            if (popup) popup.hidden = true;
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
        setActiveItem(item);
        if (action === 'start' || action === 'zen') {
            if (item.disabled) return;
            closePopups();
            root.hidden = true;
            if (action === 'zen') onZen?.();
            else onStart();
            return;
        }
        openPopup(action);
    }

    menuItems.forEach((item) => item.addEventListener('click', () => handleItem(item)));

    function mountZenItem({ announce = false } = {}) {
        if (!isZenUnlocked() || root.querySelector('[data-menu="zen"]')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'menu-item menu-item--zen';
        btn.dataset.menu = 'zen';
        btn.disabled = startBtn.disabled;
        btn.innerHTML = 'Zen<span class="menu-item-arrow" aria-hidden="true">▶</span>';
        startBtn.after(btn);
        menuItems.splice(menuItems.indexOf(startBtn) + 1, 0, btn);
        btn.addEventListener('mouseenter', () => setActiveItem(btn));
        btn.addEventListener('focus', () => setActiveItem(btn));
        btn.addEventListener('click', () => handleItem(btn));
        if (announce) status.textContent = 'A quiet door opened. Zen is on the menu.';
    }

    if (isZenUnlocked()) mountZenItem();

    root.querySelectorAll('[data-close]').forEach((btn) => {
        btn.addEventListener('click', closePopups);
    });
    root.querySelectorAll('.menu-popup').forEach((popup) => {
        popup.addEventListener('click', (event) => {
            if (event.target === popup) closePopups();
        });
    });
    root.querySelector('[data-confirm-exit]')?.addEventListener('click', () => {
        closePopups();
        root.classList.add('is-exited');
        exitScreen.hidden = false;
        try { window.close(); } catch { /* ignore */ }
        onExit?.();
    });
    root.querySelector('[data-return-menu]')?.addEventListener('click', () => {
        root.classList.remove('is-exited');
        exitScreen.hidden = true;
        setActiveItem(startBtn);
        startBtn.focus();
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

    if (import.meta.env.DEV) {
        wireToggle.checked = debugSettings.showWireframes;
        wireToggle.addEventListener('change', () => setWireframesVisible(wireToggle.checked));
        onWireframesChange((visible) => { wireToggle.checked = visible; });
    } else {
        wireToggle.closest('label')?.remove();
    }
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
        if (isPopupOpen() || exitScreen.hidden === false) return;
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
        show() {
            root.hidden = false;
            root.classList.remove('is-exited');
            exitScreen.hidden = true;
            closePopups();
            mountZenItem({ announce: true });
            setActiveItem(startBtn);
        },
        revealZen() {
            mountZenItem({ announce: true });
        },
        update(delta) {
            if (root.hidden) {
                heldSpin.padLeft = false;
                heldSpin.padRight = false;
                if (party || spinPresses) stopParty();
                return;
            }
            applyMenuGamepad(delta);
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
        getSelectedCatLabel() {
            return getCatLabel(player.catModelId);
        }
    };
}
