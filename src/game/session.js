import {
    finish as finishBootLoader,
    holdMenu,
    setDetail as setBootDetail,
    setFloor as setBootFloor,
    show as showBootLoader,
    whenDownloadsSettled
} from '../ui/bootLoader.js';
import * as THREE from 'three';
import { getCatLabel, Player } from './player.js';
import { applyEquippedHat } from './catHats.js';
import { spawnRats, spawnReplacementRat } from './ratSpawn.js';
import { createDumbRatTricks } from './dumbRatTricks.js';
import { loadWorld } from '../world/loadWorld.js';
import { createTerrain } from '../world/terrain.js';
import { setTerrainSampler, setTerrainNormalSampler, applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { debugSettings, onWireframesChange, setWireframesVisible } from '../core/debugSettings.js';
import { YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { aimAssistAmount } from '../core/aimAssist.js';
import { createSettings } from '../ui/settings.js';
import { createMenu } from '../ui/menu.js';
import { PounceSystem } from '../systems/pounce.js';
import { EatParticleBurst } from '../systems/eatParticles.js';
import { CatVfx } from '../systems/catVfx.js';
import { CatSoundVisual } from '../systems/soundVisual.js';
import { StaminaVisual } from '../systems/staminaVisual.js';
import { PuddleWaveSystem } from '../systems/puddleWaves.js';
import { getCouncilSummon, updateRatConversations } from './ratConversation.js';
import { createCouncilBeam } from './councilBeam.js';
import { isCatConcealed } from './ratDetection.js';
import { assignPouncerDuties } from './ratPouncer.js';
import { createBushVignette } from '../ui/bushVignette.js';
import { createBushCoverDebug } from '../world/bushCoverDebug.js';
import { Dog } from './dog.js';
import { setHuntDog } from './huntDog.js';
import { DogCatchSystem } from '../systems/dogCatch.js';
import { TreeClimbSystem } from '../systems/treeClimb.js';
import { createHuntSession } from '../systems/huntSession.js';
import { createTouchControls } from '../ui/touchControls.js';
import { pollGamepad } from '../core/gamepad.js';
import { requestMobilePlayMode } from '../ui/mobileDisplay.js';
import { createPwaInstallPrompt } from '../ui/pwaInstall.js';
import { refreshVisualViewportLayout } from '../ui/visualViewport.js';
import { createCatTips } from '../ui/catTips.js';
import { createGameMusic } from '../systems/gameMusic.js';
import { gameSfx } from '../systems/gameSfx.js';
import { createPowerups } from '../systems/powerups.js';
import { createZenPortal } from '../systems/zenPortal.js';
import { createDayNight } from '../systems/dayNight.js';
import { createUfoEncounter } from '../systems/ufoEncounter.js';
import { unlockCoat } from './wardrobe.js';
import { createFireflies } from '../systems/fireflies.js';
import { saveRun, retryPendingScores } from '../systems/highScores.js';
import { setRatNight, setSleepBushes } from './ratNight.js';
import {
    beginHunt,
    endHunt,
    noteBubbleStun,
    noteDogBite,
    noteStun,
    noteZenScore,
    noteBushPounce,
    noteCatch,
    noteDogEscape,
    noteInvulnSave,
    noteMiss,
    noteShieldSave,
    noteTeleport,
    noteWin,
    tick as tickAchievements
} from '../systems/achievements.js';

export function startSession({ scene, camera, renderer, sky }) {
    const terrain = createTerrain(scene, renderer);
    setTerrainSampler((x, z) => terrain.getHeightAt(x, z));
    setTerrainNormalSampler((x, z) => terrain.getNormalAt(x, z));

    const player = new Player(scene);
    applyTerrainPose(player.container, player.headingYaw, 0);
    let landingY = player.container.position.y;
    player.container.visible = false;
    player.container.position.y = landingY + 24;
    player.setControlsBlocked(true);
    player.aerialSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);
    player.sightSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);
    player.collisionSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);

    let phase = 'menu';
    let gardenGeneration = 0;
    let gardenPendingPlay = false;
    let dropStarting = false;
    let dropTime = 0;
    let landingSmokeSpawned = false;
    let gardenTime = 0;
    let pointerUnlockTime = -Infinity;
    document.body.dataset.phase = phase;

    const rats = spawnRats(scene, terrain);
    const environment = loadWorld(scene, terrain);
    const bushes = environment.bushes || [];
    const puddles = environment.puddles || [];
    const trees = environment.trees || [];
    const clouds = environment.clouds;
    const dayNight = createDayNight({ scene, sky, player });
    const fireflies = createFireflies({ scene, puddles, trees });
    setSleepBushes(bushes);

    const look = { yaw: 0, pitch: 0.4 };
    const cameraDistance = 6.6;
    const lookTarget = new THREE.Vector3();

    const eatVfx = new EatParticleBurst(scene);
    const catVfx = new CatVfx(scene);
    player.catVfx = catVfx;

    const pounce = new PounceSystem({ camera, renderer, player, rats, eatVfx });
    let dumbTricks = null;
    const dog = new Dog(scene, player.container.position.x, player.container.position.z);
    setHuntDog(dog);
    dog.onDust = (position) => catVfx.spawnDogDust(position);

    const gameMusic = createGameMusic();
    dumbTricks = createDumbRatTricks({ scene, player, catVfx, trees, music: gameMusic });
    pounce.dumbTricks = dumbTricks;
    const unlockGameMusic = () => {
        void gameMusic.unlock();
        void gameSfx.unlock();
        window.removeEventListener('pointerdown', unlockGameMusic);
        window.removeEventListener('keydown', unlockGameMusic);
    };
    window.addEventListener('pointerdown', unlockGameMusic);
    window.addEventListener('keydown', unlockGameMusic);

    const treeClimb = new TreeClimbSystem({ player, trees, camera });
    const soundVisual = new CatSoundVisual(scene);
    const staminaVisual = new StaminaVisual();
    const puddleWaves = new PuddleWaveSystem(scene, puddles);

    treeClimb.onLand = () => dog.hear(player, 'land');
    const playStatus = document.createElement('div');
    playStatus.className = 'play-status';
    const hud = document.createElement('section');
    hud.className = 'game-hud';
    hud.setAttribute('aria-label', 'Hunter status');
    playStatus.appendChild(hud);
    document.body.appendChild(playStatus);

    const hudStats = document.createElement('div');
    hudStats.className = 'hud-stats';
    const hudBars = document.createElement('div');
    hudBars.className = 'hud-bars';
    hud.append(hudStats, hudBars);
    hudStats.append(treeClimb.hudEl);

    const bushVignette = createBushVignette();
    const councilBeam = createCouncilBeam(scene);
    const bushCoverDebug = import.meta.env.DEV ? createBushCoverDebug(scene, () => bushes) : null;
    hudBars.append(staminaVisual.meterEl, soundVisual.meterEl);

    const staminaValue = document.createElement('span');
    staminaValue.className = 'stamina-value';
    staminaVisual.meterEl.appendChild(staminaValue);

    let playMode = 'hunt';

    function refillRats() {
        for (const rat of rats) rat.dispose();
        rats.length = 0;
        const fresh = spawnRats(scene, terrain);
        for (const rat of fresh) {
            rats.push(rat);
            rat.getAllRats = () => rats;
        }
    }

    function rebuildGarden() {
        gardenGeneration += 1;
        gardenPendingPlay = false;
        terrain.reshuffle();
        loadWorld(scene, terrain, environment);
        fireflies.relayout(environment.puddles);
        setSleepBushes(environment.bushes);
        refillRats();
        landingY = sampleTerrainHeight(YARD_CENTER_X, YARD_CENTER_Z);
        powerups?.reset();
    }

    async function warmScene() {
        landingY = sampleTerrainHeight(YARD_CENTER_X, YARD_CENTER_Z);
        player.container.visible = true;
        camera.position.set(YARD_CENTER_X, landingY + 14, YARD_CENTER_Z + 22);
        camera.lookAt(YARD_CENTER_X, landingY + 1.2, YARD_CENTER_Z);
        try {
            if (typeof renderer.compileAsync === 'function') {
                await renderer.compileAsync(scene, camera);
            } else {
                renderer.compile(scene, camera);
            }
            ufo.warmUp(renderer, camera);
            renderer.render(scene, camera);
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        } finally {
            if (phase !== 'dropping' && phase !== 'playing') player.container.visible = false;
        }
    }

    function settleCurrentGarden() {
        const generation = gardenGeneration;
        return (async () => {
            const loaded = await Promise.race([
                (async () => {
                    await environment.ready;
                    await Promise.all(rats.map((rat) => rat.modelReady ?? Promise.resolve()));
                    await Promise.all([dog.ready, ufo.modelReady]);
                    await player.ready.catch(() => {});
                    await whenDownloadsSettled();
                    return true;
                })(),
                new Promise((resolve) => setTimeout(() => resolve(false), 45000))
            ]);
            if (!loaded) console.warn('Yard load timed out; continuing with what is ready.');
            if (generation !== gardenGeneration) return false;
            landingY = sampleTerrainHeight(YARD_CENTER_X, YARD_CENTER_Z);
            setBootDetail('Rendering the yard…', true);
            setBootFloor(0.92);
            await warmScene();
            if (generation !== gardenGeneration) return false;
            gardenPendingPlay = true;
            return true;
        })().catch((error) => {
            console.error('Garden failed to finish loading:', error);
            if (generation !== gardenGeneration) return false;
            gardenPendingPlay = true;
            return true;
        });
    }

    function revealPreparedGarden(generation) {
        if (generation !== gardenGeneration || !gardenPendingPlay) return;
        finishBootLoader();
    }

    function parkOffstage() {
        player.aerialSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);
        player.sightSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);
        player.collisionSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);
    }

    async function startDrop(mode = playMode) {
        if (dropStarting) return;
        dropStarting = true;
        try {
        playMode = mode === 'zen' ? 'zen' : 'hunt';
        endHunt();
        void gameMusic.unlock();
        void gameSfx.unlock();
        gameSfx.resetEnvironment();
        void requestMobilePlayMode(renderer.domElement).then(() => refreshVisualViewportLayout());
        refreshVisualViewportLayout();
        pounce.cancelForReset();
        dumbTricks?.clear();
        treeClimb.cancelForReset();
        dogCatch.abort();
        catTips.hide();
        huntSession.hideOverlay();
        huntSession.reset();
        if (!gardenPendingPlay) {
            showBootLoader('Setting the yard', 'Growing the garden…');
            phase = 'menu';
            document.body.dataset.phase = phase;
            player.container.visible = false;
            player.setControlsBlocked(true);
            rebuildGarden();
            const generation = gardenGeneration;
            const ready = await settleCurrentGarden();
            if (generation !== gardenGeneration) return;
            if (ready) revealPreparedGarden(generation);
            if (!ready) return;
        }
        gardenPendingPlay = false;
        gameMusic.onGameplayStart();
        player.prepareDrop(YARD_CENTER_X, YARD_CENTER_Z);
        applyEquippedHat(player.catModel, { roll: true });
        player.container.position.y = landingY + 24;
        parkOffstage();
        dog.resetFar(YARD_CENTER_X, YARD_CENTER_Z);
        powerups.reset();
        portal.rollForHunt(playMode);
        ufo.begin(playMode);
        dayNight.setActive(playMode === 'zen');
        document.body.dataset.mode = playMode;
        phase = 'dropping';
        document.body.dataset.phase = phase;
        dropTime = 0;
        landingSmokeSpawned = false;
        look.yaw = 0;
        look.pitch = 0.54;
        camera.position.set(
            YARD_CENTER_X,
            landingY + Math.sin(look.pitch) * cameraDistance,
            YARD_CENTER_Z + Math.cos(look.pitch) * cameraDistance
        );
        camera.lookAt(YARD_CENTER_X, landingY + 0.45, YARD_CENTER_Z);
        } finally {
            dropStarting = false;
        }
    }

    const leaveZenEl = document.createElement('div');
    leaveZenEl.className = 'hunt-end-overlay zen-leave';
    leaveZenEl.hidden = true;
    leaveZenEl.innerHTML = `
        <div class="hunt-end-card wood-board" role="dialog" aria-labelledby="zen-leave-title">
            <p class="eyebrow">Leave Zen</p>
            <h2 id="zen-leave-title">Save these marks?</h2>
            <p class="hunt-end-detail"></p>
            <div class="hunt-end-actions">
                <button type="button" class="hunt-end-retry" data-zen-leave="stay">Stay</button>
                <button type="button" class="hunt-end-menu" data-zen-leave="save">Save and leave</button>
            </div>
        </div>
    `;
    document.body.appendChild(leaveZenEl);
    const leaveZenDetail = leaveZenEl.querySelector('.hunt-end-detail');

    const stay = leaveZenEl.querySelector('[data-zen-leave="stay"]');
    const leave = leaveZenEl.querySelector('[data-zen-leave="save"]');
    let previousFocus;
    function askLeaveZen() {
        previousFocus = document.activeElement;
        stay.textContent = huntSession.isEnded() ? 'Back to results' : 'Stay';
        const zenRun = huntSession.zenResult();
        const marks = zenRun.marks;
        leaveZenDetail.textContent = marks > 0
            ? `Save ${marks} marks to the leaderboard and go back to the menu.`
            : 'No marks yet. Leave Zen without saving a score?';
        leaveZenEl.querySelector('[data-zen-leave="save"]').textContent = marks > 0 ? 'Save and leave' : 'Leave';
        leaveZenEl.hidden = false;
        stay.focus();
        if (document.pointerLockElement) document.exitPointerLock();
    }

    stay.addEventListener('click', () => {
        leaveZenEl.hidden = true;
        if (huntSession.isEnded()) huntSession.showResults();
        else previousFocus?.focus();
    });
    window.addEventListener('keydown', (event) => {
        if (leaveZenEl.hidden) return;
        if (event.code === 'Escape' || event.key === 'Tab') {
            event.preventDefault();
            if (event.code === 'Escape') stay.click();
            else (document.activeElement === stay ? leave : stay).focus();
        }
        event.stopImmediatePropagation();
    }, true);
    leaveZenEl.querySelector('[data-zen-leave="save"]').addEventListener('click', () => {
        leaveZenEl.hidden = true;
        settings.setOpen(false);
        returnToMenu();
    });

    const saveStatus = document.createElement('div');
    saveStatus.className = 'score-save-status';
    saveStatus.setAttribute('role', 'status');
    saveStatus.hidden = true;
    document.body.appendChild(saveStatus);
    let statusTimeout;
    function showSaveStatus(message) {
        clearTimeout(statusTimeout);
        saveStatus.textContent = message;
        saveStatus.hidden = false;
        statusTimeout = setTimeout(() => { saveStatus.hidden = true; }, 6500);
    }

    function returnToMenu() {
        if (playMode === 'zen') {
            const zenRun = huntSession.zenResult();
            if (zenRun.marks > 0) {
                noteZenScore(zenRun.marks);
                showSaveStatus('Saving Zen marks…');
                void saveRun({
                    marks: zenRun.marks,
                    timeSeconds: zenRun.timeSeconds,
                    catLabel: getCatLabel(player.catModelId)
                }).then((saved) => {
                    showSaveStatus(saved.message);
                    if (saved.ok) void menu.refreshHighScores();
                });
            }
        }
        endHunt();
        dog.resetFar(YARD_CENTER_X, YARD_CENTER_Z);
        gameMusic.onMenu();
        gameSfx.resetEnvironment();
        pounce.cancelForReset();
        dumbTricks?.clear();
        treeClimb.cancelForReset();
        dogCatch.abort();
        catTips.hide();
        huntSession.reset();
        huntSession.hideOverlay();
        powerups.reset();
        portal.dismiss();
        ufo.stop();
        dayNight.setActive(false);
        phase = 'menu';
        document.body.dataset.phase = phase;
        player.isAbducted = false;
        player.container.visible = false;
        player.isDeployed = false;
        player.setControlsBlocked(true);
        gardenTime = 0;
        menu.show();
        showBootLoader('Setting the yard', 'Growing a new garden…');
        rebuildGarden();
        const generation = gardenGeneration;
        void settleCurrentGarden().then(() => revealPreparedGarden(generation));
    }

    if (import.meta.env.DEV) {
        onWireframesChange((visible) => {
            rats.forEach((rat) => rat.setDebugVisible(visible));
        });
    }

    const settings = createSettings({
        onChange(open) {
            player.setControlsBlocked(open || phase !== 'playing' || huntSession.isEnded());
            document.body.classList.toggle('settings-open', open);
        },
        onRestart() {
            settings.setOpen(false);
            startDrop();
        },
        onMenu() {
            if (playMode === 'zen') {
                askLeaveZen();
                return;
            }
            settings.setOpen(false);
            returnToMenu();
        }
    });

    const menu = createMenu({
        player,
        onStart() {
            void gameMusic.unlock();
            void gameSfx.unlock();
            startDrop('hunt');
        },
        onZen() {
            void gameMusic.unlock();
            void gameSfx.unlock();
            startDrop('zen');
        },
        onPartyStart() {
            void gameMusic.unlock();
            gameMusic.setMenuParty(true);
        },
        onPartyStop() {
            gameMusic.setMenuParty(false);
        },
        getPartyTime: () => gameMusic.getPartyTime(),
        isPartyAudible: () => gameMusic.isPartyAudible()
    });
    async function syncScores() {
        const count = await retryPendingScores();
        if (count) {
            showSaveStatus('Pending scores saved.');
            void menu.refreshHighScores();
        }
    }
    window.addEventListener('online', syncScores);
    void syncScores();
    const pwaInstall = createPwaInstallPrompt();
    if (pwaInstall.root) {
        menu.element.querySelector('.menu-extras')?.appendChild(pwaInstall.root);
    }

    const huntSession = createHuntSession({
        getCatLabel: () => getCatLabel(player.catModelId),
        onEnd(result) {
            dog.stopBark();
            dog.feedback.hide();
            player.setControlsBlocked(true);
            dogCatch.abort();
            pounce.cancelForReset();
            ufo.stop();
            player.isAbducted = false;
            applyTerrainPose(player.container, player.headingYaw, 0);
            const titles = result.reason === 'win' ? noteWin(result) : endHunt();
            if (titles.length) {
                huntSession.appendDetail(`New achievements: ${titles.join(', ')}.`);
            }
        }
    });

    huntSession.setHandlers({
        onRetry() {
            settings.setOpen(false);
            startDrop();
        },
        onMenu() {
            settings.setOpen(false);
            if (playMode === 'zen') {
                askLeaveZen();
                return;
            }
            returnToMenu();
        }
    });

    function rebindPouncerGuards(kind) {
        if (kind !== 'dumb') return;
        const dumb = rats.find((rat) => rat.kind === 'dumb' && !rat.isConsumed && !rat.isAbducted);
        for (const rat of rats) {
            if (rat.kind !== 'pouncer' || !rat.guardDumbRat || rats.includes(rat.guardDumbRat)) continue;
            rat.guardDumbRat = dumb || null;
            if (dumb) {
                const pos = dumb.ratContainer.position;
                rat.guardClusterCenter = new THREE.Vector3(pos.x, pos.y, pos.z);
            }
        }
    }

    pounce.onRatEliminated = (remaining) => huntSession.setRatsRemaining(remaining);
    pounce.onRatCaught = (info) => {
        player.restoreCatchStamina();
        noteCatch(info);
        if (playMode !== 'zen') return;
        huntSession.noteZenCatch(info?.kind);
        spawnReplacementRat(scene, rats, info?.kind, player.container.position);
        rebindPouncerGuards(info?.kind);
    };
    pounce.onPounceLanded = (strike) => {
        dog.hear(player, 'pounce');
        noteBushPounce(strike?.bush);
    };

    const dogCatch = new DogCatchSystem({
        camera,
        renderer,
        player,
        dog,
        isPounceActive: () => pounce.isActive() || huntSession.isEnded(),
        isHuntEnded: () => huntSession.isEnded(),
        onQteStart: () => {
            huntSession.loseLifeFromDog();
            noteDogBite();
        },
        onCatFreed: () => {
            gameSfx.stopChaseBark();
            gameMusic.onCatFreed();
            noteDogEscape();
        }
    });

    const powerups = createPowerups({
        scene,
        player,
        trees,
        say: (text, seconds, opts) => dogCatch.catSpeech.say(text, seconds, opts),
        hooks: {
            onTeleport: () => noteTeleport(),
            onBubbleStun: () => noteBubbleStun(),
            onInvulnSave: () => noteInvulnSave(),
            onShieldSave: () => noteShieldSave()
        }
    });
    dogCatch.tryBlockCatch = (caughtDog) => powerups.tryBlockCatch(caughtDog);
    environment.onReady = () => powerups.reset();

    const ufo = createUfoEncounter({
        scene,
        player,
        getRats: () => rats,
        say: (text) => dogCatch.catSpeech?.say?.(text),
        onEscaped() {
            const fresh = unlockCoat('green');
            dogCatch.catSpeech?.say?.(fresh ? 'Green. I can live with that.' : 'Not this cat.');
        },
        onCatTaken() {
            if (huntSession.isEnded() || player.isAbducted) return;
            player.isAbducted = true;
            player.setControlsBlocked(true);
            treeClimb.reset();
            if (pounce.isActive()) pounce.abortToIdle();
            dogCatch.abort();
            catTips.hide();
            dogCatch.catSpeech?.hide?.();
        },
        onAbductionDone() {
            if (huntSession.isEnded()) return;
            settings.setOpen(false);
            phase = 'playing';
            document.body.dataset.phase = phase;
            huntSession.finish('ufo');
        },
        onRatAbducted(rat) {
            if (!rat || rat.isConsumed) return;
            if (pounce.targetRat === rat && pounce.isActive()) pounce.abortToIdle();
            const kind = rat.kind;
            const index = rats.indexOf(rat);
            if (index >= 0) rats.splice(index, 1);
            rat.dispose();
            if (playMode !== 'zen' || huntSession.isEnded()) return;
            spawnReplacementRat(scene, rats, kind, player.container.position);
            rebindPouncerGuards(kind);
        }
    });
    hudStats.append(powerups.chipsEl);

    const catTips = createCatTips({
        speech: dogCatch.catSpeech,
        player,
        getRats: () => rats,
        camera,
        treeClimb
    });
    pounce.onPounceMiss = (rat) => {
        dog.hear(player, 'miss');
        catTips.noteMiss(rat);
        noteMiss(rat?.kind);
    };
    player.onStunned = () => {
        catTips.noteStun();
        noteStun();
    };

    dog.onHuntStart = () => gameMusic.onChaseStart();

    hudBars.prepend(huntSession.livesEl);
    const hudTop = document.createElement('div');
    hudTop.className = 'hud-top';
    playStatus.appendChild(hudTop);
    hudTop.append(pounce.scoreEl, huntSession.timerEl);

    const portal = createZenPortal({
        scene,
        player,
        camera,
        getDogPosition: () => dog.container.position,
        canInteract: () => phase === 'playing'
            && !settings.isOpen
            && !huntSession.isEnded()
            && !pounce.isActive()
            && !dogCatch.isActive()
            && !player.isStunned
            && !player.isRecovering
            && !player.isTreePerched
            && !player.isTreeClimbing,
        onBegin() {
            phase = 'cutscene';
            document.body.dataset.phase = phase;
            player.setControlsBlocked(true);
            if (document.pointerLockElement) document.exitPointerLock();
            catTips.hide();
            dogCatch.catSpeech?.hide?.();
        },
        onEnd({ yaw, pitch }) {
            look.yaw = yaw;
            look.pitch = pitch;
            phase = 'playing';
            document.body.dataset.phase = phase;
            if (!huntSession.isEnded() && !settings.isOpen) player.setControlsBlocked(false);
            menu.revealZen();
        }
    });
    treeClimb.yieldTo = () => portal.tryInteract();

    let lastLookInput = 0;

    function applyLook(dx, dy, sensitivity) {
        if (phase !== 'playing' || settings.isOpen || pounce.controlsCamera() || dogCatch.controlsCamera() || portal.controlsCamera() || huntSession.isEnded()) return;
        lastLookInput = performance.now();
        const sens = sensitivity ?? (document.pointerLockElement === renderer.domElement ? 0.0026 : 0.004);
        look.yaw -= THREE.MathUtils.clamp(dx, -80, 80) * sens;
        look.pitch = THREE.MathUtils.clamp(look.pitch + THREE.MathUtils.clamp(dy, -80, 80) * sens, 0.22, 1.15);
    }

    function clearGamepadMove() {
        player.setGamepadInput({ stick: false, x: 0, z: 0, run: false, sneak: false });
    }

    function applyStickLook(x, y, delta) {
        if (phase !== 'playing' || settings.isOpen || pounce.controlsCamera() || dogCatch.controlsCamera() || portal.controlsCamera() || huntSession.isEnded()) return;
        if (!x && !y) return;
        lastLookInput = performance.now();
        look.yaw -= x * 1.9 * delta;
        look.pitch = THREE.MathUtils.clamp(look.pitch + y * 0.95 * delta, 0.22, 1.15);
    }

    function assistLook(delta) {
        const amount = aimAssistAmount();
        if (amount <= 0) return;
        if (huntSession.isEnded() || player.isLocked) return;
        if (performance.now() - lastLookInput < 500) return;
        const origin = player.container.position;
        let best = null;
        let bestDist = 8.5;
        for (const rat of rats) {
            if (!rat?.ratContainer || rat.isConsumed) continue;
            const dx = rat.ratContainer.position.x - origin.x;
            const dz = rat.ratContainer.position.z - origin.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.45 || dist >= bestDist) continue;
            best = { dx, dz, dist };
            bestDist = dist;
        }
        if (!best) return;
        const desired = Math.atan2(-best.dx / best.dist, -best.dz / best.dist);
        let deltaYaw = desired - look.yaw;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        if (Math.abs(deltaYaw) < 0.02) return;
        const falloff = 1 - best.dist / 8.5;
        const speed = (0.28 + falloff * 0.55) * amount;
        look.yaw += Math.sign(deltaYaw) * Math.min(Math.abs(deltaYaw), speed * delta);
    }

    function applyPlayGamepad(pad, delta) {
        const sneak = pad.held.lt || pad.held.lb;
        const run = (pad.held.rt || pad.held.rb) && !sneak;
        player.setGamepadInput({
            stick: Math.hypot(pad.moveX, pad.moveY) > 0,
            x: pad.moveX,
            z: pad.moveY,
            run,
            sneak
        });
        applyStickLook(pad.lookX, pad.lookY, delta);
        if (pad.just.a) {
            if (!pounce.submitSkill()) dogCatch.submitSkill();
        }
        if (pad.just.x) pounce.requestPounce();
        if (pad.just.y) treeClimb.requestUse();
        if (pad.just.start && !dogCatch.isActive()) settings.setOpen(true);
    }

    const touchControls = createTouchControls({
        player,
        canvas: renderer.domElement,
        onLook: (dx, dy) => applyLook(dx, dy, 0.0052),
        onPounce: () => pounce.requestPounce(),
        onClimb: () => treeClimb.requestUse(),
        onSkill: () => {
            if (pounce.submitSkill()) return;
            dogCatch.submitSkill();
        },
        onPause: () => {
            if (phase === 'menu' || dogCatch.isActive() || huntSession.isEnded()) return;
            settings.setOpen(!settings.isOpen);
        },
        getState: () => {
            const inPlay =
                (phase === 'playing' || phase === 'dropping') &&
                !settings.isOpen &&
                !huntSession.isEnded() &&
                !pounce.controlsCamera() &&
                !dogCatch.controlsCamera() &&
                !portal.controlsCamera();
            return {
                showStick:
                    phase === 'playing' && inPlay && !player.isLocked && !player.isStunned && !player.isRecovering,
                showActions: inPlay,
                showLook: inPlay,
                showPause: phase !== 'menu' && phase !== 'cutscene' && !settings.isOpen && !huntSession.isEnded() && !dogCatch.isActive() && pounce.state !== 'qte',
                showSkill: !settings.isOpen && !huntSession.isEnded() && (pounce.state === 'qte' || dogCatch.state === 'qte'),
                pounceReady: inPlay && !pounce.promptEl.hidden,
                climbReady: inPlay && !treeClimb.promptEl.hidden,
                perched: player.isTreePerched
            };
        }
    });

    window.addEventListener('keydown', (event) => {
        if (event.code === 'Escape' && phase === 'cutscene' && !event.repeat) {
            event.preventDefault();
            portal.skip();
            return;
        }
        if (event.code === 'Escape' && phase !== 'menu' && !event.repeat && !dogCatch.isActive() && !huntSession.isEnded()) {
            event.preventDefault();
            if (settings.isOpen && performance.now() - pointerUnlockTime < 150) return;
            settings.setOpen(!settings.isOpen);
        }
        if (import.meta.env.DEV && event.code === 'KeyH' && phase === 'playing') {
            setWireframesVisible(!debugSettings.showWireframes);
        }
    });

    document.addEventListener('pointerlockchange', () => {
        if (document.body.classList.contains('touch-ui')) return;
        if (!document.pointerLockElement && phase === 'playing' && !player.isAbducted && !pounce.isActive() && !dogCatch.isActive() && !settings.isOpen && !huntSession.isEnded()) {
            pointerUnlockTime = performance.now();
            settings.setOpen(true);
        }
    });

    window.addEventListener('mousemove', (event) => {
        if (document.body.classList.contains('touch-ui')) return;
        applyLook(event.movementX, event.movementY);
    });

    renderer.domElement.addEventListener('click', () => {
        if (document.body.classList.contains('touch-ui')) return;
        if (phase !== 'playing' || settings.isOpen || pounce.isActive() || dogCatch.isActive() || huntSession.isEnded()) return;
        renderer.domElement.requestPointerLock();
    });

    renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());

    const clock = new THREE.Timer();

    function animate(time) {
        clock.update(time);
        const wallDelta = clock.getDelta();
        const delta = Math.min(wallDelta, 0.05);
        const pad = pollGamepad();
        if (pad?.connected && phase !== 'menu') {
            if (!leaveZenEl.hidden) {
                clearGamepadMove();
                if (pad.just.b) stay.click();
                else if (pad.just.a) (document.activeElement === leave ? leave : stay).click();
                else if (pad.menuX || pad.menuY) ((pad.menuX || pad.menuY) > 0 ? leave : stay).focus();
            } else if (huntSession.isEnded()) {
                clearGamepadMove();
                huntSession.applyGamepad(pad, delta);
            } else if (phase === 'cutscene') {
                clearGamepadMove();
                if (pad.just.b) portal.skip();
            } else if (settings.isOpen) {
                clearGamepadMove();
                settings.applyGamepad(pad, delta);
            } else if (phase === 'playing') {
                applyPlayGamepad(pad, delta);
            } else {
                clearGamepadMove();
            }
        } else if (phase !== 'menu') {
            clearGamepadMove();
        }

        touchControls.sync();
        const paused = settings.isOpen || !leaveZenEl.hidden;
        if (!paused) portal.update(delta);
        void gameMusic.update(delta, { phase, player, dog, dogCatch, night: dayNight.nightAmount() });
        menu.update(delta);
        clouds?.update(delta, camera);
        if (!paused) dayNight.update(delta);
        setRatNight(dayNight.nightAmount());
        const night = dayNight.nightAmount();
        if (!paused) fireflies.update(delta, {
            night,
            cat: player.container.position,
            rats,
            dog,
            camera,
            allowTalk: phase === 'playing'
        });
        if (!paused) powerups.update(delta, {
            canCollect: phase === 'playing' && !settings.isOpen && !huntSession.isEnded(),
            night
        });

        if (!paused) {
            if (phase === 'playing') {
                if (!huntSession.isEnded()) {
                    huntSession.update(wallDelta);
                    tickAchievements(delta, player.soundDecibel ?? 0, player.leapActive);
                }

                if (!huntSession.isEnded()) {
                    player.update(delta, bushes, look.yaw, puddles, trees);
                    gameSfx.tickEnvironment({ player, dog, lookYaw: look.yaw, delta, phase, rats });
                    treeClimb.update(delta);
                    if (player.confuseLookDrift) {
                        look.yaw += player.confuseLookDrift * delta * 2.4;
                    }
                    soundVisual.update(player, delta);
                    staminaVisual.update(player);
                    staminaValue.textContent = `${Math.ceil(player.stamina)} / ${player.staminaMax}`;
                    if (!player.isAbducted) pounce.update(delta, look.yaw);
                    eatVfx.update(delta);
                    catVfx.update(delta);
                    puddleWaves.update(delta, player, rats);
                    bushVignette.update(player, delta, phase === 'playing' && !settings.isOpen);
                    bushCoverDebug?.update();
                    catTips.update(delta, pounce.isActive() || dogCatch.isActive());
                }
            } else if (phase === 'dropping') {
                dropTime += delta;
                const duration = 1.65;
                if (dropTime < duration) {
                    player.container.position.y = landingY + 24 * (1 - (dropTime / duration) ** 2);
                    if (player.catModel) player.catModel.rotation.z = Math.sin(dropTime * 5) * 0.1;
                } else {
                    if (!landingSmokeSpawned) {
                        landingSmokeSpawned = true;
                        catVfx.spawnLandingSmoke(player.container.position);
                        gameSfx.playLand();
                    }
                    const t = Math.min((dropTime - duration) / 0.4, 1);
                    player.container.position.y = landingY + Math.sin(t * Math.PI) * 0.35;
                    if (player.catModel) {
                        player.catModel.rotation.z = 0;
                        player.catModel.scale.set(
                            1 + Math.sin(t * Math.PI) * 0.15,
                            1 - Math.sin(t * Math.PI) * 0.2,
                            1 + Math.sin(t * Math.PI) * 0.15
                        );
                    }
                    if (t === 1) {
                        phase = 'playing';
                        document.body.dataset.phase = phase;
                        refreshVisualViewportLayout();
                        player.isDeployed = true;
                        player.setControlsBlocked(false);
                        player.bushBlend = 0;
                        player.targetBushBlend = 0;
                        player.hiddenInBush = false;
                        player.bushCoverActive = false;
                        player._prevTargetBushBlend = 0;
                        const total = rats.length;
                        pounce.setScoreMode(playMode);
                        pounce.setRatTotal(total);
                        huntSession.begin(total, { mode: playMode });
                        if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('cutscene')) {
                            portal.debugBegin();
                        }
                        beginHunt();
                    }
                }
                catVfx.update(delta);
            }

            if (phase !== 'cutscene' && !huntSession.isEnded()) {
                dumbTricks?.update(delta);
                const visibleCat = isCatConcealed(player) ? null : player.container.position;
                assignPouncerDuties(rats, visibleCat, delta);
                rats.forEach((rat) => rat.update(delta));
                updateRatConversations(rats, delta, visibleCat);
                councilBeam.update(getCouncilSummon(), delta);
                if (phase === 'playing' && !huntSession.isEnded()) dog.setProgress(playMode, pounce.catches, pounce.score);
                if (!huntSession.isEnded()) dog.update(delta, player, rats);
            }
            if (phase === 'menu') {
                if (ufo.isActive()) ufo.stop();
                player.isAbducted = false;
                player.container.visible = false;
                player.isDeployed = false;
            } else if (phase === 'playing') {
                ufo.update(delta, {
                    playing: !huntSession.isEnded(),
                    night,
                    lookYaw: look.yaw,
                    canEscape: !pounce.controlsCamera() && !dogCatch.controlsCamera()
                });
            }
            if (phase === 'playing' && !huntSession.isEnded() && !player.isAbducted) dogCatch.update(delta);
        }

        if (phase === 'menu') {
            gardenTime += delta * 0.035;
            camera.position.set(
                YARD_CENTER_X + Math.sin(gardenTime) * 18,
                landingY + 5.4,
                YARD_CENTER_Z + Math.cos(gardenTime) * 18
            );
            camera.lookAt(YARD_CENTER_X, landingY + 3.1, YARD_CENTER_Z);
        }

        if (phase === 'playing' && !settings.isOpen && !pounce.controlsCamera() && !dogCatch.controlsCamera() && !portal.controlsCamera()) {
            assistLook(delta);
            const focus = player.container.position;
            const horizontal = Math.cos(look.pitch) * cameraDistance;
            const desired = new THREE.Vector3(
                focus.x + Math.sin(look.yaw) * horizontal,
                focus.y + Math.sin(look.pitch) * cameraDistance,
                focus.z + Math.cos(look.yaw) * horizontal
            );
            camera.position.lerp(desired, 1 - Math.exp(-8 * delta));
            lookTarget.set(focus.x, focus.y + (player.isAbducted ? 1.7 : (player.isTreePerched ? 1.05 : 0.45)), focus.z);
            camera.lookAt(lookTarget);
        }

        renderer.render(scene, camera);
    }

    holdMenu(menu.element);
    const bootGeneration = gardenGeneration;
    void settleCurrentGarden().then(() => revealPreparedGarden(bootGeneration));

    renderer.setAnimationLoop(animate);
}
