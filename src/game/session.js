import {
    finish as finishBootLoader,
    booting,
    holdMenu,
    offerRetry,
    waitForOfflineSave,
    setDetail as setBootDetail,
    setFloor as setBootFloor,
    show as showBootLoader,
    whenDownloadsSettled
} from '../ui/bootLoader.js';
import * as THREE from 'three';
import {createJournal} from '../ui/zenJournal.js';
import {createFieldJournal} from '../ui/fieldJournal.js';
import {createYardWatch} from './yardWatch.js';
import {createZenWake} from './zenWake.js';
import { createZenHome } from '../ui/zenHome.js';
import { lootSack } from './zenHomeExtras.js';
import { getCatLabel, Player } from './player.js';
import { prepareOfflineModels } from '../core/modelLoader.js';
import {animateAlchemy} from './alchemist.js';
import { applyEquippedHat } from './catHats.js';
import { spawnRats, spawnReplacementRat } from './ratSpawn.js';
import { createDumbRatTricks } from './dumbRatTricks.js';
import { loadWorld } from '../world/loadWorld.js';
import { createFarm } from '../world/farm.js';
import { yardLamps } from '../world/yardLamps.js';
import { createGrass } from '../world/grass.js';
import { createTerrain } from '../world/terrain.js';
import { setTerrainSampler, setTerrainNormalSampler, applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { debugSettings, onWireframesChange, setWireframesVisible } from '../core/debugSettings.js';
import { YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { aimAssistAmount } from '../core/aimAssist.js';
import { createSettings } from '../ui/settings.js';
import { heistMarks } from './heistRules.js';
import { heistPanel } from '../ui/heistPanel.js';
import { labPanel } from '../ui/labPanel.js';
import { fightPanel } from '../ui/fightPanel.js';
import { ratshotPanel } from '../ui/ratshotPanel.js';
import { racingPanel } from '../ui/racingPanel.js';
import { traderPanel } from '../ui/traderPanel.js';
import { createZenNight } from './zenNight.js';
import { createCrownHunt } from './crownHunt.js';
import { zenMarkForKind } from './zenRules.js';
import { CIRCUIT_IDS, hasGolden, noteCup, noteRaceWin, raceCareer, recordRace } from './racingRules.js';
import { Cup, raceFeats, raceMarks } from './racingGrandPrix.js';
import { shotMarks } from './ratshotRules.js';
import {ENCOUNTERS,recordBoss} from './ratshotBosses.js';
import { PURSE, fightAwards } from './fightRules.js';
import { fightRecord, noteFight } from './fightRecord.js';
import { seals, wonBefore, SEAL_ROOMS } from './royalSeals.js';
import { createBackyard } from './backyard.js';
import { createTraining } from '../tutorial/training.js';
import { createHandbook } from '../tutorial/handbook.js';
import { progress } from '../tutorial/progress.js';
import { createMenu } from '../ui/menu.js';
import { t } from '../i18n/index.js';
import { dlg, pickDlg } from '../i18n/say.js';
import { PounceSystem } from '../systems/pounce.js';
import { EatParticleBurst } from '../systems/eatParticles.js';
import { CatVfx } from '../systems/catVfx.js';
import { CatSoundVisual } from '../systems/soundVisual.js';
import { dbToMeterFill } from '../systems/catSound.js';
import { createCompass } from '../ui/compass.js';
import { found } from './foundRooms.js';
import { StaminaVisual } from '../systems/staminaVisual.js';
import { PuddleWaveSystem } from '../systems/puddleWaves.js';
import { createRatRitual, RITUAL_DELAY } from './ratRitual.js';
import { PAWL_PRIZES } from './xenoRules.js';
import { resetConversations, updateRatConversations } from './ratConversation.js';
import { createCouncilBeam } from './councilBeam.js';
import { isCatConcealed } from './ratDetection.js';
import { assignPouncerDuties } from './ratPouncer.js';
import { createBushVignette } from '../ui/bushVignette.js';
import { createBushCoverDebug } from '../world/bushCoverDebug.js';
import { createRitualScenes } from './ritualScenes.js';
import { createRitualVisitors } from './ritualVisitors.js';
import { Dog } from './dog.js';
import { DOG_ARRIVAL_CATCHES } from './dogArrival.js';
import { dogHasArrived, dogIsPresent, setHuntDog } from './huntDog.js';
import {dogEscapeSpot} from './dogEscape.js';
import { DogCatchSystem } from '../systems/dogCatch.js';
import { TreeClimbSystem } from '../systems/treeClimb.js';
import { createDogNaps } from './dogNaps.js';
import { createPatrol } from './zenPatrol.js';
import { createHuntSession } from '../systems/huntSession.js';
import { createTouchControls } from '../ui/touchControls.js';
import { mountHuntHud } from '../ui/huntHud.js';
import { pollGamepad, usingGamepad, PAD_BINDS } from '../core/gamepad.js';
import { requestMobilePlayMode } from '../ui/mobileDisplay.js';
import { createPwaInstallPrompt } from '../ui/pwaInstall.js';
import { refreshVisualViewportLayout } from '../ui/visualViewport.js';
import { resolveGardenContact } from './gardenContact.js';
import { createCatTips } from '../ui/catTips.js';
import { worldSpeechVisible } from '../ui/speechBubble.js';
import { createGameMusic } from '../systems/gameMusic.js';
import { gameSfx } from '../systems/gameSfx.js';
import { createPowerups } from '../systems/powerups.js';
import { clearGardenSpot, distance } from '../systems/harvester.js';
import { createZenPortal } from '../systems/zenPortal.js';
import { createKingdom } from './kingdom.js';
import { createStoryCinema } from './storyCinema.js';
import { LAST, readDefense } from './defenseRules.js';
import { resultCard } from '../ui/resultCard.js';
import { previewKingdom } from './kingdomRules.js';
import { createDayNight } from '../systems/dayNight.js';
import { matchesBind, bindLabel, getBind } from '../core/keybinds.js';
import { createUfoSaga } from './ufoSaga.js';
import { createSummons } from './ritualSummons.js';
import { CALLS, PRIZES, createPace, planCall, seatChoices } from './ritualRules.js';
import { ritualPanel } from '../ui/ritualPanel.js';
import { ufoPanel } from '../ui/ufoPanel.js';
import { noteFinale, unlockedAchievementIds } from '../systems/achievements.js';
import { REWARD_MARKS } from './ufoStory.js';
import { fleeUfo, panicRats, endPanic, resumeFromShelter } from './harvesterPanic.js';
import { createUfoEncounter } from '../systems/ufoEncounter.js';
import { unlockCoat, unlockHat } from './wardrobe.js';
import { createFireflies } from '../systems/fireflies.js';
import { LEADERBOARD_ON, saveRun, startScoreSync } from '../systems/highScores.js';
import { setRatNight, setSleepBushes } from './ratNight.js';
import { moonGlow } from './catFinery.js';
import {
    beginHunt,
    endHunt,
    noteBubbleStun,
    noteDogBite,
    noteStun,
    noteZenScore, noteHeist, noteHunt, noteRatshot, noteRace,
    noteBushPounce,
    noteCatch,
    noteDogEscape,
    noteInvulnSave,
    noteMiss,
    noteShieldSave,
    noteTeleport,
    bestHuntTime,
    noteWin,
    tick as tickAchievements
} from '../systems/achievements.js';

export function startSession({ scene, camera, renderer, resolution, filmFrame, sky, installation }) {
    const terrain = createTerrain(scene, renderer, { tracks: true });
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
    let nextGarden = null;
    let dropStarting = false;
    let wake=null, awake=false;
    let homeNews=()=>[], theft=null;
    const fieldJournal=createFieldJournal(), yardWatch=createYardWatch();
    let dropTime = 0;
    let landingSmokeSpawned = false;
    let gardenTime = 0;
    let pointerUnlockTime = -Infinity;
    document.body.dataset.phase = phase;

    const rats = spawnRats(scene, terrain);
    const environment = loadWorld(scene, terrain);
    const lamps = yardLamps(scene), eye = new THREE.Vector3();
    const farm = createFarm(scene, terrain);
    let gardenProps = null;
    // Just before every picture of the yard: the lamps that matter, and only the plants in view.
    scene.onBeforeRender = (_, __, view) => {
        lamps.update(eye.setFromMatrixPosition(view.matrixWorld));
        for (const group of [environment.bushGroup, environment.flowerGroup]) for (const plants of group.children) plants.look?.(view);
        gardenProps?.look(view);
    };
    farm.layout(environment.puddles);
    const bushes = environment.bushes || [];
    const puddles = environment.puddles || [];
    const updateGrass = createGrass(scene, terrain);
    const trees = environment.trees || [];
    const clouds = environment.clouds;
    const dayNight = createDayNight({ scene, sky, player });
    const fireflies = createFireflies({ scene, puddles, trees });
    setSleepBushes(bushes);

    const look = { yaw: 0, pitch: 0.4 };
    const cameraDistance = 6.6;
    /** Metres around Casa Gato in which the cat gets its breath back. */
    const HOME_REST = 3.4;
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
    const compass = createCompass();
    /** A full bar of stamina and a quiet cat need no picture. The keys are shown for the first half minute of a run. */
    const quietFor = { stamina: 0, sound: 0, keys: 0 };
    function calmBars(dt) {
        const rested = player.stamina > player.staminaMax * .985, quiet = dbToMeterFill(player.soundDecibel) < .3;
        quietFor.stamina = rested ? quietFor.stamina + dt : 0; quietFor.sound = quiet ? quietFor.sound + dt : 0; quietFor.keys += dt;
        staminaVisual.meterEl.classList.toggle('is-idle', quietFor.stamina > 1.5);
        soundVisual.meterEl.classList.toggle('is-idle', quietFor.sound > 1.5);
        document.body.classList.toggle('knows-keys', quietFor.keys > 30);
    }
    const staminaVisual = new StaminaVisual();
    const puddleWaves = new PuddleWaveSystem(scene, puddles, sky, trees);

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

    const bushVignette = createBushVignette();
    const councilBeam = createCouncilBeam(scene);
    /** What the rats can call at this hour, and what they settle on when they begin to gather. */
    const pace = createPace();
    let summons = null, cinema = null;
    const callState = () => ({ chapter: huntSession.wallet.profile.saga.chapter, night: dayNight.nightAmount() > .75, shipDue: ufo.shipDue, rested: pace.rested });
    const ritual = createRatRitual(Math.random, () => {
        const id = planCall(callState());
        void summons?.prepare(id);
        return id;
    });
    const bushCoverDebug = import.meta.env.DEV ? createBushCoverDebug(scene, () => bushes) : null;
    hudBars.append(staminaVisual.meterEl, soundVisual.meterEl);

    const staminaValue = document.createElement('span');
    staminaValue.className = 'stamina-value';
    staminaVisual.meterEl.appendChild(staminaValue);

    let playMode = 'hunt';

    function refillRats() {
        ritual.reset();
        resetConversations();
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
        farm.layout(environment.puddles);
        fireflies.relayout(environment.puddles);
        setSleepBushes(environment.bushes);
        refillRats();
        landingY = sampleTerrainHeight(YARD_CENTER_X, YARD_CENTER_Z);
        powerups?.reset();
    }

    async function warmScene() {
        landingY = sampleTerrainHeight(YARD_CENTER_X, YARD_CENTER_Z);
        // Render the actual actors in view once, without deploying them.
        const view = camera.clone();
        view.position.set(YARD_CENTER_X, landingY + 4, YARD_CENTER_Z + 8);
        view.lookAt(YARD_CENTER_X, landingY + 1.2, YARD_CENTER_Z);
        const actors = [player.container, dog.container];
        const saved = actors.map(obj => ({position:obj.position.clone(), visible:obj.visible}));
        try {
            actors.forEach((obj,i) => {
                obj.visible = true;
                obj.position.set(YARD_CENTER_X + (i ? 1 : -1), landingY, YARD_CENTER_Z);
            });
            if (typeof renderer.compileAsync === 'function') {
                await renderer.compileAsync(scene, view);
            } else {
                renderer.compile(scene, view);
            }
            // The menu animation hides the player while compileAsync yields.
            player.container.visible = true;
            ufo.warmUp(renderer, view);
            renderer.render(scene, view);
        } finally {
            actors.forEach((obj,i) => {
                obj.position.copy(saved[i].position);
                obj.visible = saved[i].visible;
                obj.updateMatrixWorld(true);
            });
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }

    async function settleCurrentGarden(firstLoad = false) {
        const generation = gardenGeneration;
        const slow = setTimeout(() => {
            if (generation !== gardenGeneration) return;
            if (!firstLoad) showBootLoader('Setting the yard', 'Growing the garden…');
            offerRetry();
        }, 45000);
        try {
            await Promise.all([environment.ready, menu.previewReady, dog.ready, ufo.modelReady,
                ...rats.map(rat => rat.modelReady)]);
            if (generation !== gardenGeneration) return false;
            // Some loaders log a failure and resolve without attaching a model.
            if (!player.catModel || !dog.model || rats.some(rat => !rat.ratModel)) {
                throw new Error('Missing cat, dog or rat model');
            }
            if (firstLoad) setBootDetail(t('boot.preparingGarden'), true);
            await training.prepare();
            await whenDownloadsSettled();
            if (generation !== gardenGeneration) return false;
            ufo.garden.layout(environment);
            if (firstLoad) {
                setBootDetail(t('boot.renderingYard'), true);
                setBootFloor(0.95);
                await warmScene();
                if (installation) {
                    clearTimeout(slow);
                    const saving = Promise.all([installation, prepareOfflineModels()])
                        .then(results => results.every(Boolean))
                        .catch(() => false);
                    const saved = await waitForOfflineSave(saving);
                    if (saved === null) void saving.then(menu.offlineStatus);
                    else menu.offlineStatus(saved);
                }
            }
            if (generation !== gardenGeneration) return false;
            gardenPendingPlay = true;
            return true;
        } catch (error) {
            if (generation !== gardenGeneration) return false;
            console.error('Garden failed to finish loading:', error);
            if (!firstLoad) showBootLoader('Setting the yard', 'Growing the garden…');
            offerRetry(true);
            return false;
        } finally {
            clearTimeout(slow);
        }
    }

    // A new layout can be prepared behind the menu. A quick Play press joins
    // the same job instead of generating a second yard.
    function prepareNextGarden() {
        rebuildGarden();
        const job = settleCurrentGarden();
        nextGarden = job;
        void job.then(ready => {
            if (job !== nextGarden) return;
            nextGarden = null;
            if (ready && menu.element.inert) finishBootLoader();
        });
        return job;
    }

    function parkOffstage() {
        player.aerialSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);
        player.sightSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);
        player.collisionSphere.center.set(YARD_CENTER_X, 1000, YARD_CENTER_Z);
    }

    function beginPlay(){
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
        pounce.setScoreMode(playMode);
        pounce.resetCatches();
        huntSession.begin({ mode: playMode });
        if (playMode === 'zen') { dog.sleepIn(farm.den); farm.den.asleep(); }
        patrol.reset();
        if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('cutscene')) {
            portal.debugBegin();
        }
        if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('dogdrop')) {
            pounce.catches = DOG_ARRIVAL_CATCHES;
            maybeWakeDog();
        }
        beginHunt();
    }

    async function startDrop(mode = playMode) {
        if (mode !== 'zen' && !progress.unlocked) { handbook.open({locked:true}); return; }
        if (dropStarting) return;
        dropStarting = true;
        settleZen();
        backyard.reset();
        try {
        playMode = mode === 'zen' ? 'zen' : 'hunt';
        endHunt();
        void gameMusic.unlock();
        void gameSfx.unlock();
        gameSfx.resetEnvironment();
        void requestMobilePlayMode().then(() => refreshVisualViewportLayout());
        refreshVisualViewportLayout();
        pounce.cancelForReset();
        dumbTricks?.clear();
        treeClimb.cancelForReset();
        dogCatch.abort();
        catTips.hide();
        huntSession.hideOverlay();
        huntSession.reset();
        if (!gardenPendingPlay) {
            phase = 'menu';
            document.body.dataset.phase = phase;
            player.container.visible = false;
            player.setControlsBlocked(true);
            if (!await (nextGarden ?? prepareNextGarden())) return;
        }
        gardenPendingPlay = false;
        gameMusic.onGameplayStart();
        ufo.begin(playMode);
        const start=playMode==='zen'?home.place(ufo.garden.props):{x:YARD_CENTER_X,z:YARD_CENTER_Z,yaw:0};
        player.prepareDrop(start.x,start.z);
        landingY=sampleTerrainHeight(start.x,start.z);
        if(playMode==='hunt'){
            applyEquippedHat(player.catModel,{roll:true});
            player.container.position.y=landingY+24;
        }
        parkOffstage();
        dog.hideOffstage();
        dogWakes = 0;
        naps.reset();
        farm.reset(playMode);
        powerups.reset();
        portal.openForHunt(playMode, look.yaw);
        ritual.reset();
        zenNight.reset();
        kingdom.reset();
        crown.reset();
        if(playMode==='zen'&&!kingdom.story.allied)crown.begin();
        quietFor.keys=0;
        visitors.reset();
        councilBeam.reset();
        dayNight.setActive(playMode === 'zen');
        document.body.dataset.mode = playMode;
        if(playMode==='zen'){
            phase=document.body.dataset.phase='cutscene';
            if(previewKingdom)dayNight.hold(.625);
            kingdom.start(dayNight.hour());
            home.lightYard(dayNight.nightAmount());
            wake=createZenWake({player,camera,look,cameraDistance,start,owned:huntSession.wallet.profile.owned,again:awake,
                skipKey:()=>usingGamepad()?PAD_BINDS.back:document.body.classList.contains('touch-ui')?'':bindLabel(getBind('skill')),
                onEnd(){wake=null;awake=true;beginPlay();}});
            if(previewKingdom)wake.skip();
            return;
        }
        phase = 'dropping';
        document.body.dataset.phase = phase;
        dropTime = 0;
        landingSmokeSpawned = false;
        look.yaw = start.yaw;
        look.pitch = 0.54;
        const arm = Math.cos(look.pitch) * cameraDistance;
        camera.position.set(
            start.x + Math.sin(look.yaw) * arm,
            landingY + Math.sin(look.pitch) * cameraDistance,
            start.z + Math.cos(look.yaw) * arm
        );
        camera.lookAt(start.x, landingY + 0.45, start.z);
        } finally {
            dropStarting = false;
        }
    }

    const leaveZenEl = document.createElement('div');
    leaveZenEl.className = 'hunt-end-overlay zen-leave';
    leaveZenEl.hidden = true;
    leaveZenEl.innerHTML = `
        <div class="hunt-end-card wood-board" role="dialog" aria-labelledby="zen-leave-title">
            <p class="eyebrow" data-i18n="zen.leave">Leave Zen</p>
            <h2 id="zen-leave-title" data-i18n="zen.saveMarks">Save these marks?</h2>
            <p class="hunt-end-detail"></p>
            <div class="hunt-end-actions">
                <button type="button" class="hunt-end-retry is-go" data-zen-leave="stay" data-i18n="zen.stay">Stay</button>
                <button type="button" class="hunt-end-menu is-quit" data-zen-leave="save" data-i18n="zen.saveAndLeave">Save and leave</button>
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
        stay.textContent = huntSession.isEnded() ? t('zen.backToResults') : t('zen.stay');
        const zenRun = huntSession.zenResult();
        const marks = zenRun.marks + backyard.casinoBalance;
        leaveZenDetail.textContent = marks > 0
            ? t('zen.saveDetail', { marks })
            : t('zen.noMarks');
        if(huntSession.wallet.active){
            leaveZenDetail.textContent+=' '+t('home.exit',{n:huntSession.wallet.pocket+backyard.casinoBalance});
        }
        leaveZenEl.querySelector('[data-zen-leave="save"]').textContent = marks > 0 ? t('zen.saveAndLeave') : t('zen.leaveOnly');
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

    function settleZen(){
        cinema?.reset();saga?.abort();after=null;summons?.reset();pace.reset();player.alarmed=false;
        endTheft();
        zenNight.reset();
        kingdom.reset();
        crown.reset();
        journal.hide();
        home.hide();
        if(!huntSession.wallet.active)return;
        if(backyard.casinoBalance)huntSession.wallet.exchange(backyard.casinoBalance);
        huntSession.wallet.finish();
    }

    function returnToMenu() {
        settleZen();
        backyard.reset();
        if (playMode === 'zen') {
            const zenRun = huntSession.zenResult();
            if (zenRun.marks > 0) {
                noteZenScore(zenRun.marks);
                if (LEADERBOARD_ON) showSaveStatus('Saving Zen marks…');
                if (LEADERBOARD_ON) void saveRun({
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
        dog.hideOffstage();
        dogWakes = 0;
        naps.reset();
        farm.reset(playMode);
        visitors.reset();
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
        void prepareNextGarden();
    }

    if (import.meta.env.DEV) {
        onWireframesChange((visible) => {
            rats.forEach((rat) => rat.setDebugVisible(visible));
        });
    }

    const settings = createSettings({
        canJournal:()=>phase==='playing' && huntSession.wallet.active && !player.underground,
        onJournal:()=>openJournal(false,true),
        canGiveUp:()=>phase==='playing'&&kingdom.canGiveUp,
        onGiveUp(){settings.setOpen(false);kingdom.giveUp();},
        canEvolve:()=>!!backyard.ratshot,
        onSynergies:()=>ratshotMenu.journal(backyard.ratshot.game),
        onChange(open) {
            player.setControlsBlocked(open || phase !== 'playing' || huntSession.isEnded());
            document.body.classList.toggle('settings-open', open);
        },
        onRestart() {
            settings.setOpen(false);
            if(playMode==='heist')return playHeist(heistLevel);
            if(playMode==='fight')return playFight();
            if(playMode==='ratshot')return playRatshot();
            if(playMode==='race')return void playRace(raceSetup);
            if(playMode==='casino')return playCasino();
            if(playMode==='lab')return playPawl(pawlLevel);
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

    if (import.meta.env.DEV) {
        const trainingFlag = new URLSearchParams(location.search).get('training');
        if (trainingFlag === 'reset' || trainingFlag === 'unlock') progress.debug(trainingFlag === 'unlock');
    }
    const menu = createMenu({
        onHome:()=>openHome(false),homeNews:()=>homeNews(),
        async onHeist(){
            void gameMusic.unlock();void gameSfx.unlock();
            playMode='heist';
            if(!gardenPendingPlay && !await (nextGarden??prepareNextGarden())){menu.show();return;}
            if(!await backyard.load('heist')){returnToMenu();return;}
            if(!playHeist(heistLevel)){returnToMenu();return;}
            showHeistPanel();
        },
        async onCasino(){
            void gameMusic.unlock();void gameSfx.unlock();
            playMode='casino';
            if(!gardenPendingPlay && !await (nextGarden??prepareNextGarden())){menu.show();return;}
            if(!await backyard.load('casino')){returnToMenu();return;}
            playCasino();
        },
        async onFight(){
            void gameMusic.unlock();void gameSfx.unlock();
            playMode='fight';
            if(!gardenPendingPlay && !await (nextGarden??prepareNextGarden())){menu.show();return;}
            if(!await backyard.load('fight')){returnToMenu();return;}
            if(!playFight())returnToMenu();
        },
        async onRatshot(){
            void gameMusic.unlock();void gameSfx.unlock();
            playMode='ratshot';
            if(!gardenPendingPlay && !await (nextGarden??prepareNextGarden())){menu.show();return;}
            if(!await backyard.load('ratshot')){returnToMenu();return;}
            playRatshot();
        },
        async onRace(){
            void gameMusic.unlock();void gameSfx.unlock();
            playMode='race';
            if(!gardenPendingPlay && !await (nextGarden??prepareNextGarden())){menu.show();return;}
            if(!await backyard.load('race')){returnToMenu();return;}
            enterMinigame('race');
            backyard.startRace();
            openMinigamePanel(raceMenu);
            raceMenu.choose();
        },
        async onLab(){
            void gameMusic.unlock();void gameSfx.unlock();
            playMode='lab';
            if(!gardenPendingPlay && !await (nextGarden??prepareNextGarden())){menu.show();return;}
            if(!await backyard.load('lab')){returnToMenu();return;}
            if(!playPawl(pawlLevel,true)){returnToMenu();return;}
            openMinigamePanel(pawlMenu);
            pawlMenu.choose();
        },
        onTraining: options => handbook.open(options),
        handbookOpen: () => handbook.visible || fieldJournal.isOpen,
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
    const training = createTraining({
        terrain,
        scene, camera, player, renderer, environment, rats, dog, pounce, treeClimb,
        onExit(graduate,index) {
            phase = document.body.dataset.phase = 'menu';
            gameMusic.onMenu();
            gameSfx.resetEnvironment();
            parkOffstage();
            menu.show();
            if (graduate) void handbook.graduate();
            else handbook.open({index});
        }
    });
    const handbook = createHandbook({
        player,menu,
        train(index) {
            void gameMusic.unlock();
            void gameSfx.unlock();
            gameMusic.onGameplayStart();
            menu.element.hidden = true;
            phase = document.body.dataset.phase = 'training';
            void training.start(index);
        }
    });

    if (LEADERBOARD_ON) startScoreSync({
        onSaved(count) {
            showSaveStatus(count === 1 ? 'Saved score uploaded.' : count + ' saved scores uploaded.');
            void menu.refreshHighScores();
        }
    });
    const pwaInstall = createPwaInstallPrompt();
    if (pwaInstall.root) {
        menu.element.querySelector('.menu-extras')?.appendChild(pwaInstall.root);
    }

    const huntSession = createHuntSession({
        getBestTime: bestHuntTime,
        getCatchCount: () => pounce.catches,
        getCatLabel: () => getCatLabel(player.catModelId),
        onEnd(result) {
            journal.hide();
            home.marker.hidden=true;
            dog.stopBark();
            dog.feedback.hide();
            player.setControlsBlocked(true);
            dogCatch.abort();
            visitors.reset();
            pounce.cancelForReset();
            ufo.stop();
            player.isAbducted = false;
            applyTerrainPose(player.container, player.headingYaw, 0);
            if (result.reason === 'win') gameMusic.playVictory();
            const titles = result.reason === 'win' ? noteWin(result) : endHunt();
            if (result.reason === 'win') reputation('clear');
            endTheft();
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

    const guild=huntSession.wallet.guild;
    homeNews=()=>huntSession.wallet.profile.news;
    /** Hunts and minigames from the menu build the same reputation. Zen counts its own. */
    function reputation(type,data){
        guild.outside(type,data);
        journal.rewards();
    }
    // Players who won a room before there were seals get theirs now.
    {
        const {wins,cups}=raceCareer();
        for(const room of wonBefore({awards:unlockedAchievementIds(),fight:fightRecord(),chips:Number(localStorage.getItem('lucky-whisker-best')),race:wins.flat().length>0||cups.some(Boolean),souvenirs:huntSession.wallet.profile.souvenirs}))seals.award(room);
        // On the Vite server, `?seals=4` hands out the first four.
        // Whoever has won a room before knows where it is. The others are found in Zen (`?games=all` opens them on the Vite server).
        found.adopt([...seals.rooms,...(import.meta.env.DEV&&new URLSearchParams(location.search).get('games')==='all'?SEAL_ROOMS:[])]);
        if(import.meta.env.DEV)for(const room of SEAL_ROOMS.slice(0,Number(new URLSearchParams(location.search).get('seals'))||0))seals.award(room);
    }
    pounce.onTiming=data=>guild.event('qte',data);
    treeClimb.onPerch=tree=>guild.event('tree',{key:tree.x+','+tree.z});
    player.onPouncerDodge=()=>guild.event('dodge');
    player.onFightRound=()=>guild.event('fight');
    pounce.onRatCaught = (info) => {
        player.restoreCatchStamina();
        noteCatch(info);
        if (info?.golden) backyard.caught();
        maybeWakeDog();
        if (playMode === 'hunt') {
            reputation('catch', info);
            huntSession.noteHuntCatch();
            return;
        }
        if (playMode !== 'zen') return;
        if (info?.loot) {
            huntSession.wallet.giveBack(info.loot);
            pounce.showToast(t('casa.caught',{n:info.loot.toLocaleString()}),'success');
            theft=null;
        }
        const livesBefore = huntSession.getLives();
        guild.event('catch',{...info,night:dayNight.nightAmount()>.5,nap:dog.state==='sleep'});
        huntSession.noteZenCatch(info?.kind);
        const star=zenNight.starBonus(zenMarkForKind(info?.kind));
        if(star){pounce.score=huntSession.addHeistMarks(star);pounce.syncScoreLabel();}
        const lucky=zenNight.bonus(zenMarkForKind(info?.kind));
        if(lucky){
            pounce.score=huntSession.addHeistMarks(lucky);pounce.syncScoreLabel();
            pounce.showToast(t('instinct.lucky.used',{n:lucky.toLocaleString()}),'success');
        }
        zenNight.caught();
        if (huntSession.getLives() > livesBefore) gameSfx.heartChime();
        // The Crown does not send another one.
        if (info?.guard) { crown.caught(info); return; }
        spawnReplacementRat(scene, rats, info?.kind, player.container.position);
        rebindPouncerGuards(info?.kind);
    };

    /** While the cat slept, a rat helped itself. There is half a minute to have a word with it. */
    function startTheft(n){
        const cat=player.container.position;
        const rat=rats.filter(r=>r.ratModel&&!r.isConsumed&&!r.isAbducted&&!r.golden&&!r.ritualRole&&distance(r.ratContainer.position,cat)>4)
            .sort((a,b)=>distance(a.ratContainer.position,cat)-distance(b.ratContainer.position,cat))[0];
        if(!rat){huntSession.wallet.giveBack(n);return;}
        const sack=lootSack();
        {
            // Tied to the back of whichever rat it is, big or small.
            const body=new THREE.Box3().setFromObject(rat.ratModel,true),tall=body.max.y-body.min.y,size=rat.ratContainer.scale.y;
            sack.scale.setScalar(tall*1.9/size);sack.position.set(0,(body.max.y-rat.ratContainer.position.y+tall*.04)/size,0);
        }
        rat.wakeFromSleep?.();rat.loot=n;rat.ratContainer.add(sack);rat.beginFlee(cat,'panic');
        theft={rat,sack,time:30,again:3};
        pounce.showToast(t('casa.thiefRuns',{n:n.toLocaleString()}),'fail');
    }
    function endTheft(){
        if(!theft)return;
        theft.rat.loot=0;theft.sack.removeFromParent();theft=null;
    }
    function updateTheft(delta){
        if(!theft)return;
        const {rat}=theft;
        if((theft.time-=delta)<=0||rat.isConsumed||rat.isAbducted||!rats.includes(rat)){
            if(theft.time<=0||rat.isAbducted)pounce.showToast(t('casa.thiefGone'),'fail');
            endTheft();
            return;
        }
        theft.x=rat.ratContainer.position.x;theft.z=rat.ratContainer.position.z;
        if((theft.again-=delta)<=0&&!rat.isPinned&&!pounce.isActive()){theft.again=3;rat.beginFlee(player.container.position,'panic');}
    }

    // The entrance waits for a quiet moment, so it never cuts into a pounce or a boss fight.
    let dogWakes = 0;
    function maybeWakeDog() {
        if (playMode === 'zen' || dog.deployed || dogWakes || pounce.catches < DOG_ARRIVAL_CATCHES) return;
        dogWakes = 0.7;
    }
    function updateDogEntrance(delta) {
        if (!dogWakes || farm.scare || !calm()) return;
        dogWakes = Math.max(0.001, dogWakes - delta);
        if (dogWakes > 0.001) return;
        dogWakes = 0;
        ritualScenes.dogWakes();
    }
    /** Nothing else has the camera or the cat right now. */
    function calm() {
        return phase === 'playing' && !huntSession.isEnded() && !ufo.isActive() && !player.isAbducted && !player.underground
            && !pounce.isActive() && !dogCatch.isActive() && !player.leapActive && !player.isStunned && !player.isRecovering
            && !player.isTreeClimbing && !visitors.meeting && !ritualScenes.active && !summons.active;
    }
    const naps = createDogNaps(farm.den);
    const patrol = createPatrol();
    function updatePatrol(delta) {
        if (!dog.model) return;
        const sleepy=dog.state==='sleep'&&player.marketGear?.effects.biscuit>0;
        const event = patrol.update(sleepy?delta*.5:delta, dog, {
            busy: dogCatch.isActive() || visitors.meeting || !!ufo.boss, goToBed: () => dog.goHome(farm.den, false)
        });
        if (event === 'asleep') dogCatch.catSpeech?.say?.(dlg('dlg.cat.dogAsleep'), 4);
        else if (event === 'up') dogCatch.catSpeech?.say?.(dlg('dlg.cat.dogComing'), 3);
    }
    function updateNaps(delta, dark) {
        if (playMode === 'zen') return updatePatrol(delta);
        const event = naps.update(delta, {
            dogs: [dog, ...visitors.extras], dark, busy: dogCatch.isActive() || visitors.meeting || huntSession.isEnded()
        });
        if (event === 'sleeps') dogCatch.catSpeech?.say?.(dlg('dlg.cat.dogAsleep'), 4);
    }
    const scareWash = document.createElement('div');
    scareWash.className = 'scare-wash';
    scareWash.setAttribute('aria-hidden', 'true');
    document.body.appendChild(scareWash);
    let scared = false;
    /** The screen darkens around the scarecrow, goes black, and he is back on his post. */
    function updateScareWash() {
        const time = farm.scare;
        if (time > 0) scareWash.classList.toggle('is-black', time > 1);
        scareWash.style.opacity = time > 0 ? Math.min(1, time * 9) : 0;
        if (scared && !time && phase === 'playing') dogCatch.catSpeech?.say?.(pickDlg('dlg.cat.scare', 4), 2.6);
        scared = time > 0;
    }
    function updateFarm(delta) {
        const circle = ritual.current;
        farm.update(delta, {
            camera, cat: player.container.position, night: dayNight.nightAmount(), hour: dayNight.hour(),
            playing: phase === 'playing', world: environment,
            statues: ufo.garden.props.filter((prop) => prop.kind === 2 && !prop.used),
            onCreep: () => dogCatch.catSpeech?.say?.(dlg('dlg.cat.statueHint'), 5),
            onBanish(spot, called) {
                if (called) { earnMarks(PRIZES.scarecrow); say(t('ritual.end.scarecrow'), 5); }
                catVfx.spawnLandingSmoke(spot);
                gameSfx.playMeow();
                dogCatch.catSpeech?.say?.(pickDlg('dlg.cat.banish', 3), 3);
            },
            // Between the dog's patrols and the rats' ritual there is always time for a scarecrow.
            calm: calm() && !circle && !dogWakes && !(dogIsPresent(dog) && dog.chasing) && !portal.controlsCamera(),
            ritual: circle && { ...circle.center.clone(), progress: ufo.ritualProgress || 0 }
        });
        updateScareWash();
    }
    pounce.onPounceLanded = (strike) => {
        dog.hear(player, 'pounce');
        noteBushPounce(strike?.bush);
    };

    function escapeDog(){
        const pos=player.container.position;
        const destination=dogEscapeSpot(pos,environment,{
            dogs:[dog,...visitors.extras].map(d=>d.container.position),
            props:ufo.garden.props,
            pouncers:rats.filter(r=>r.kind==='pouncer'&&!r.isConsumed&&!r.isAbducted).map(r=>r.ratContainer.position),
            home:home.site?.visible?home.site.position:null,
            burrow:backyard.burrowPosition,
            ritual:ritual.current?.center
        });
        player.stunImmunityLeft=Math.max(player.stunImmunityLeft,1.5);
        if(!destination)return;
        catVfx.spawnYardSmoke(pos);
        pos.set(destination.x,0,destination.z);
        player.headingYaw=look.yaw+Math.PI;
        applyTerrainPose(player.container,player.headingYaw,0);
        player.bushBlend=player.targetBushBlend=player._prevTargetBushBlend=0;
        player.hiddenInBush=player.bushCoverActive=false;
        player.aerialSphere.center.set(pos.x,pos.y+.35,pos.z);
        player.sightSphere.center.copy(player.aerialSphere.center);
        player.collisionSphere.center.set(pos.x,pos.y+.25,pos.z);
        catVfx.spawnYardSmoke(pos);

        // Cut directly from the dog's close-up to the normal follow camera.
        look.touched=performance.now();
        const arm=Math.cos(look.pitch)*cameraDistance;
        camera.position.set(pos.x+Math.sin(look.yaw)*arm,pos.y+Math.sin(look.pitch)*cameraDistance,pos.z+Math.cos(look.yaw)*arm);
        camera.lookAt(pos.x,pos.y+.45,pos.z);
    }

    const dogCatch = new DogCatchSystem({
        camera,
        renderer,
        player,
        dog,
        isPounceActive: () => pounce.isActive() || huntSession.isEnded(),
        isHuntEnded: () => huntSession.isEnded(),
        // A grab is only a warning. The heart goes when the skill check fails.
        onBitten: () => {
            if (playMode === 'zen' && zenNight.spare()) {
                noteDogBite();
                return;
            }
            huntSession.loseLifeFromDog();
            noteDogBite();
        },
        onCatFreed: () => {
            escapeDog();
            gameSfx.stopChaseBark();
            gameMusic.onCatFreed();
            noteDogEscape();
        }
    });

    const visitors = createRitualVisitors(scene, player, dog, dogCatch, catVfx);
    const ritualScenes = createRitualScenes({
        camera, player, dog, visitors, ritual, councilBeam, treeClimb, catVfx, environment, look, cameraDistance, den: farm.den,
        onBegin() {
            phase = document.body.dataset.phase = 'cutscene';
            player.setControlsBlocked(true);
            pounce.hidePrompt();
            treeClimb.hidePrompt();
            catTips.hide();
        },
        onEnd(shot) {
            if (shot === 'den') dogCatch.catSpeech?.say?.(dlg('dlg.cat.dogComing'), 2.4);
            phase = document.body.dataset.phase = 'playing';
            look.touched = performance.now();
            if (!huntSession.isEnded() && !settings.isOpen) player.setControlsBlocked(false);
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

    // The saga needs the ship and the ship asks the saga, so it calls through these.
    let saga = null;
    const ufo = createUfoEncounter({
        visits: Object.fromEntries(['story', 'next', 'arrive', 'board', 'victory', 'failed', 'reunion'].map(name => [name, (...args) => { if (name === 'next') pace.spend('boss'); return saga ? saga[name](...args) : true; }]).concat([['wait', () => ({ wait: huntSession.wallet.profile.saga.wait, onWait: nights => huntSession.wallet.shipWait(nights) })]])),
        isClear: p => clearGardenSpot(p, environment, 1.4) && ufo.garden.props.every(q => q.used || distance(p, q) > 1.7) && !(home.site?.visible && distance(p, home.site.position) < 4),
        getDogs: () => [...(dogIsPresent(dog) && !dog.napping ? [dog] : []), ...visitors.extras],
        getBait: () => playMode === 'zen' ? zenNight.bait : null,
        getDecoys: () => farm.scarecrow.visible ? [farm.scarecrow.position] : [],
        sky,
        scene,
        player,
        getRats: () => rats,
        say: (text) => dogCatch.catSpeech?.say?.(text, 3.4),
        onRitualFailure: (spot, outcome) => answerCall({ x: spot.x, y: spot.y, z: spot.z }, outcome),
        onArrival() { catTips.hide(); },
        onTruceEnd() { endPanic(rats); },
        onVictory() {
            farm.markVictory();
            for (const coat of ['green', 'nebula', 'comet']) {
                if (unlockCoat(coat)) break;
            }
            dogCatch.catSpeech?.say?.(dlg('dlg.cat.gravity'));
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
        onRatAbducted: loseRat
    });
    /** Somebody else got this one. Another takes its place. */
    function loseRat(rat) {
            if (!rat || rat.isConsumed) return;
            if (pounce.targetRat === rat && pounce.isActive()) pounce.abortToIdle();
            const kind = rat.kind;
            const index = rats.indexOf(rat);
            if (index >= 0) rats.splice(index, 1);
            rat.dispose();
            // Hunt counts missing rats as catches. Always replace alien victims.
            if (huntSession.isEnded() || rat.guard) return;
            spawnReplacementRat(scene, rats, kind, player.container.position);
            rebindPouncerGuards(kind);
    }
    /** The end of a ritual, whoever led it. */
    function answerCall(spot, id) {
        pace.spend(id);
        if (id === 'cat') { ritualScenes.summonCat(spot, pounce.catches); return; }
        councilBeam.explode(spot);
        gameSfx.harvesterCue('boom');
        ritual.misfire(pounce.catches, ['dog', 'misfire', 'feast'].includes(id) ? id : 'called');
        if (id === 'dog') visitors.spawn(spot);
        else if (id === 'boss') ufo.invite();
        else if (id !== 'misfire') { if (id === 'feast') zenNight.eaten(); void summons.call(id, spot); }
    }
    gardenProps = ufo.garden;
    hudStats.append(powerups.chipsEl);

    const catTips = createCatTips({
        speech: dogCatch.catSpeech,
        getProps: () => ufo.garden.props,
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
    const pauseButton = mountHuntHud(playStatus, hudTop);
    pauseButton.addEventListener('click', () => {
        if (phase === 'playing' && !dogCatch.isActive() && !huntSession.isEnded()) settings.setOpen(true);
    });

    const portal = createZenPortal({
        scene,
        player,
        camera,
        isClear: p => clearGardenSpot(p, environment, 1.25) && ufo.garden.props.every(prop => distance(p,prop) > 1.65),
        getDogPosition: () => dogIsPresent(dog) ? dog.container.position : null,
        canInteract: () => phase === 'playing' && !ufo.boss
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
    const say = (text,seconds) => text ? dogCatch.catSpeech.say(text,seconds) : dogCatch.catSpeech.hide();
    let heistLevel=1;
    const heistMenu=heistPanel(playHeist,returnToMenu);
    let minigameMenu=heistMenu;
    function enterMinigame(mode){
        backyard.reset();
        player.prepareDrop();
        player.isDeployed=true;
        player.setControlsBlocked(false);
        gameMusic.onGameplayStart();
        document.body.dataset.mode=mode;
        phase=document.body.dataset.phase='playing';
    }
    function playCasino(){
        enterMinigame('casino');
        backyard.startCasino();
    }
    function playHeist(level){
        heistLevel=level;
        enterMinigame('heist');
        return backyard.startHeist(level);
    }
    function openMinigamePanel(menu){
        minigameMenu=menu;
        phase=document.body.dataset.phase='heist';
        player.setControlsBlocked(true);
        if(document.pointerLockElement)document.exitPointerLock();
    }
    function resumeMinigame(){
        phase=document.body.dataset.phase='playing';
        player.setControlsBlocked(false);
    }

    // In Zen a minigame ends with a jump back into the yard. Its result and a word about the full game follow up there.
    let after=null;
    const upstairs=(win,line,show)=>{after={win,line,show,time:.7};};
    const stayInYard=()=>{resumeMinigame();gameMusic.stopVictory();};
    const moreOf=id=>t('zen.more.'+id)+' '+t('zen.more.where');
    const seatNear=()=>!!ritual.seat&&distance(ritual.seat,player.container.position)<=1.9;
    let rattled=0;
    /** The scarecrow does not care whom he frightens. */
    function scareRats(dt){
        if((rattled-=dt)>0)return;
        rattled=.6;const p=farm.scarecrow.position;
        for(const r of rats)if(r.ratModel&&!r.isConsumed&&!r.isPinned&&!r.isAbducted&&distance(r.ratContainer.position,p)<6)r.beginFlee(p,'panic');
    }
    function tickAfter(dt){
        if(!after||phase!=='playing')return;
        if(after.line!==null){const {win,line}=after;after.line=null;backyard.leave(win,true,line);return;}
        if(player.underground||player.leapActive||player.isStunned||player.isRecovering||pounce.isActive()||dogCatch.isActive()||saga.filming||ritualScenes.active||(after.time-=dt)>0)return;
        const {show}=after;after=null;show();
    }

    let pawlLevel=0,pawlPrize=0;
    const pawlMenu=labPanel(playPawl,returnToMenu);
    function playPawl(level,backdrop=false){
        pawlLevel=level;
        enterMinigame('lab');
        return backyard.startXeno(level,backdrop);
    }
    /** The hunt never scores marks. In Zen, an escape hampers the next ritual or UFO instead, in turn. */
    function showPawlResult(result,game){
        const zen=playMode==='zen',won=result==='won';
        if(result==='failed')return zen ? backyard.leave(false,true) : returnToMenu();
        if(won)gameMusic.playVictory();
        else gameMusic.stopCaves();
        const titles=noteHunt(result,game),prize=PAWL_PRIZES[pawlPrize%3];
        if(won)titles.push(...wonRoom('lab'));
        if(zen && won){
            pawlPrize++;
            if(prize==='ritual')ritual.postpone(RITUAL_DELAY);
            else ufo.sabotage(prize);
        }
        const show=()=>{openMinigamePanel(pawlMenu);pawlMenu.show(result,game,{titles,more:zen?moreOf('lab'):'',onContinue:zen?stayInYard:null});};
        if(zen)upstairs(won,'xeno.exit.'+(won ? prize : 'lost'),show);
        else show();
    }

    const fightMenu=fightPanel();
    function playFight(){
        enterMinigame('fight');
        return backyard.startFight();
    }
    function showFightOffer(fight){
        // The Champion is a reason to visit the full Fight Club.
        if(playMode==='zen')return backyard.fight.answer(false);
        openMinigamePanel(fightMenu);
        gameMusic.playVictory();
        fightMenu.offer(fight,choice=>{
            gameMusic.stopVictory();
            resumeMinigame();
            backyard.fight.answer(choice);
        });
    }
    // Zen still scores the win, but the arena never talks about marks. Losing to the Champion forfeits it.
    function showFightResult(result,fight){
        // A single bout with the Champion pays reputation, but the seal is for the tournament.
        const seal=result==='won'||result==='champion'?wonRoom('fight',{},!fight.duel):[];
        if(result==='lost')gameMusic.playLose();
        else gameMusic.playVictory();
        if(fight.duel){
            earnMarks(result==='champion'?PRIZES.champion:0);
            upstairs(result!=='lost',result==='lost'?'fight.exitLost':'fight.exitWon',()=>{openMinigamePanel(fightMenu);fightMenu.show(result,fight,{titles:[],zen:true,more:t('zen.more.duel')+' '+t('zen.more.where'),again:stayInYard,leave:returnToMenu});});
            return;
        }
        const awards=fightAwards(fight),titles=[...fight.earned,...seal];
        if(awards.headband && unlockHat('headband',{silent:true}))titles.push(t('hat.headband'));
        if(awards.belt && unlockHat('belt',{silent:true}))titles.push(t('hat.belt'));
        if(awards.scarred && unlockCoat('scarred',{silent:true}))titles.push(t('coat.scarred'));
        noteFight(result);
        const zen=playMode==='zen';
        if(zen){
            pounce.score=huntSession.addHeistMarks(PURSE[result]);
            pounce.syncScoreLabel();
        }
        const show=()=>{openMinigamePanel(fightMenu);fightMenu.show(result,fight,{titles,zen,more:zen?moreOf('fight'):'',again:zen?stayInYard:playFight,leave:returnToMenu});};
        if(zen)upstairs(result!=='lost',result==='lost'?'fight.exitLost':'fight.exitWon',show);
        else show();
    }
    const ratshotMenu=ratshotPanel({player,gameMusic});
    function playRatshot(){
        gameMusic.stopVictory();
        enterMinigame('ratshot');
        return backyard.startRatshot();
    }
    function showRatshotOffer(game,ids,done){
        openMinigamePanel(ratshotMenu);
        ratshotMenu.offer(game,ids,()=>{resumeMinigame();done();});
    }
    function showRatshotResult(result,game){
        const won=result==='won',zen=playMode==='zen',titles=noteRatshot(result,game),marks=zen?Math.max(0,shotMarks(result,game.elite)-(game.paid??0)):0;
        // The first tank decides the run. Going deeper is for the fun of it and cannot lose the prize.
        if(won&&game.floor===1)titles.push(...wonRoom('ratshot'));
        const beaten=won || game.floor>1;
        game.paid=(game.paid??0)+marks;
        if(won)gameMusic.playVictory();
        else gameMusic.playLose();
        if(won){
            const {hat}=ENCOUNTERS[game.encounter];
            recordBoss(game.encounter,game.floor);
            if(unlockHat(hat,{silent:true}))titles.push(t('hat.'+hat));
        }
        if(won && game.encounter==='tank' && game.elite && unlockCoat('camo',{silent:true}))titles.push(t('coat.camo'));
        if(marks){
            pounce.score=huntSession.addHeistMarks(marks);
            pounce.syncScoreLabel();
        }
        const show=()=>{openMinigamePanel(ratshotMenu);ratshotMenu.show(result,game,{titles,zen,marks,more:zen?moreOf('ratshot'):'',
            again:zen?stayInYard:playRatshot,
            deeper:won&&!zen ? ()=>{
                resumeMinigame();
                gameMusic.stopVictory();
                backyard.ratshot.deeper();
            } : null,
            leave:returnToMenu});};
        if(zen)upstairs(beaten,beaten?'ratshot.exitWon':'ratshot.exitLost',show);
        else show();
    }
    const raceMenu=racingPanel(pickRaceMode,returnToMenu);
    let raceSetup=null;
    function pickRaceMode(mode,{circuit,vehicle,level}){
        const cup=mode==='cup'?new Cup():null;
        void playRace({circuit:cup?cup.circuit:circuit==='random'?CIRCUIT_IDS[Math.floor(Math.random()*CIRCUIT_IDS.length)]:circuit,vehicle,level,trial:mode==='trial',cup});
    }
    async function playRace(setup){
        raceSetup=setup;
        gameMusic.stopVictory();
        if(!await backyard.load('race-'+setup.circuit)){returnToMenu();return;}
        enterMinigame('race');
        backyard.startRace(setup);
    }
    /** Back to the race office, with the road behind it. */
    function raceOffice(){gameMusic.stopVictory();raceMenu.choose();}
    function showRaceResult({race,setup,result}){
        if(playMode!=='zen')openMinigamePanel(raceMenu);
        const {circuit,level,trial,cup}=setup,{me}=race;
        if(trial){
            gameMusic.playVictory();
            raceMenu.trial(race,recordRace(circuit,me.laps),()=>void playRace(setup));
            return;
        }
        const zen=playMode==='zen',won=me.place===1,marks=zen?raceMarks(me.place):0,titles=noteRace(raceFeats({place:me.place,event:race.event,falls:me.falls}));
        if(me.place<=3)gameMusic.playVictory();
        else gameMusic.playLose();
        if(won){
            const golden=hasGolden(raceCareer());
            if(hasGolden(noteRaceWin(circuit,level))&&!golden)titles.push(t('race.v.cheese'));
            if(unlockHat('racer',{silent:true}))titles.push(t('hat.racer'));
            titles.push(...wonRoom('race'));
        }
        if(marks){
            pounce.score=huntSession.addHeistMarks(marks);
            pounce.syncScoreLabel();
        }
        if(cup)cup.note(result);
        if(zen){
            upstairs(me.place<=3,won?'race.exitWon':'race.exitLost',()=>{
                openMinigamePanel(raceMenu);
                raceMenu.result({race,result,titles,marks,more:moreOf('race'),next:{label:t('heist.continue'),run:stayInYard}});
            });
            return;
        }
        raceMenu.result({race,result,titles,marks,...cup ? {
            next:{label:t(cup.over?'race.toPodium':'race.standings'),run:()=>cup.over?showPodium(cup,setup):showCup(cup,setup)},leave:{label:t('menu.mainMenu'),run:returnToMenu}
        } : {
            next:{label:t('race.again'),run:()=>void playRace(setup)},leave:{label:t('race.office'),run:raceOffice}
        }});
    }
    function showCup(cup,setup,titles=[]){
        raceMenu.cup({cup,titles,next:cup.over?{label:t('race.office'),run:raceOffice}:{label:t('race.nextRace'),run:()=>void playRace({...setup,circuit:cup.circuit})},
            leave:{label:t('menu.mainMenu'),run:returnToMenu}});
    }
    function showPodium(cup,setup){
        const top=cup.standings.slice(0,3).map(r=>r.id),titles=[];
        if(top[0]==='cat'){
            noteCup(setup.level);
            titles.push(...noteRace(raceFeats({cup:true})));
            if(unlockCoat('checkered',{silent:true}))titles.push(t('coat.checkered'));
            titles.push(...wonRoom('race',{cup:true}));
        }
        resumeMinigame();
        backyard.race.podium(top,top.map(id=>t('race.n.'+id)),()=>{
            openMinigamePanel(raceMenu);
            showCup(cup,setup,titles);
        });
    }
    /** A win downstairs: reputation, contracts and the Royal Seal the first time. Answers what to write on the result card. */
    function wonRoom(room,data={},sealed=true){
        if(playMode==='zen')guild.event('win',{room,...data});
        else reputation('win',{room,...data});
        const n=sealed?seals.award(room):0;
        const rewards=n?[t('seal.got',{n})]:[];
        if(sealed)rewards.push(t('market.gained',{n:huntSession.wallet.market.win()}));
        return rewards;
    }
    function showHeistPanel(result,game){
        if(playMode!=='zen')openMinigamePanel(heistMenu);
        if(result){
            if(result==='won')gameMusic.playVictory();
            else gameMusic.stopCaves();
            game.rewards=noteHeist(result,game);
            const {titles,streak}=game.rewards;
            if(game.firstDelivery)titles.unshift(game.firstDelivery);
            if(result==='won' && game.bank===4 && unlockHat('thief',{silent:true}))titles.push(t('hat.thief'));
            if(streak===3 && unlockCoat('midnight',{silent:true}))titles.push(t('coat.midnight'));
            if(result==='won')titles.push(...wonRoom('heist',{bank:game.bank,alarm:game.alarm}));
        }
        if(playMode==='zen'){
            const marks=heistMarks(result,game.bank);
            pounce.score=huntSession.addHeistMarks(marks);
            pounce.syncScoreLabel();
            upstairs(result==='won',result==='won'?'cellar.heistExit':'cellar.backYard',()=>{
                openMinigamePanel(heistMenu);
                heistMenu.show(result,game,marks,stayInYard,moreOf('heist'));
            });
        }else{
            heistMenu.show(result,game);
        }
    }
    const backyard = createBackyard({saucer:()=>saga.room(),kingdom:()=>kingdom.room(),palace:()=>kingdom.palaceRoom(),invasion:()=>kingdom.invasionRoom(),renderer,scene,player,rats,camera,look,environment,powerups,treeClimb,pounce,say,garden:ufo.garden,onHeistEnd:showHeistPanel,
        casinoHooks:{
            band:gameMusic.band,
            open:openMinigamePanel,resume:resumeMinigame,
            eligible:()=>dayNight.nightAmount()>.5 && huntSession.wallet.pocket>=1000,
            exchange(amount){
                pounce.score=huntSession.wallet.exchange(amount);
                pounce.syncScoreLabel();
            },
            finish(chips){
                const won=chips>1000?wonRoom('casino',{profit:chips-1000}).at(-1)+'  ':'';
                if(playMode!=='zen'){returnToMenu();return;}
                if(chips!==null)this.exchange(chips);
                resumeMinigame();
                if(kingdom.guest){
                    // The door leads back to the street it was entered from.
                    backyard.leave(false,false);
                    kingdom.comeBack(chips===null?'gate.later':chips?'gate.paid':'casino.broke');
                }else backyard.leave(chips>=1000,true,chips===null?'cellar.backYard':chips?'casino.paid':'casino.broke');
                after={line:null,time:3.4,show:()=>say(won+moreOf('casino'),7)};
            }
        },
        onFightOffer:showFightOffer,onFightWin:()=>gameMusic.playVictory(),onFightEnd:showFightResult,onXenoEnd:showPawlResult,onShotOffer:showRatshotOffer,onShotEnd:showRatshotResult,onRaceEnd:showRaceResult});
    const home=createZenHome({
        scene,player,environment,huntSession,useLabel:()=>treeClimb.promptKeyLabel(),
        news:{...menu.news,rewards:()=>journal.rewards()},onTheft:startTheft,openNotes:done=>fieldJournal.open(done),
        world(view,dt){
            updateGrass(view,puddles,null);
            fireflies.update(dt,{night:dayNight.nightAmount()});
        },
        close(atHome){
            phase=document.body.dataset.phase=atHome?'playing':'menu';
            if(!atHome){dayNight.setActive(false);menu.element.hidden=false;menu.refreshTraining();menu.focusHome();}
            player.setControlsBlocked(!atHome);
        }
    });
    let journalPaused=false;
    const journal=createJournal({
        chapter:()=>kingdom,
        wallet:huntSession.wallet,hud:hudTop,say,onRank:()=>home.refresh(),
        close(){
            phase=document.body.dataset.phase='playing';
            player.setControlsBlocked(false);
            if(journalPaused)settings.setOpen(true);
        }
    });
    function openJournal(board=false,paused=false){
        if(!huntSession.wallet.active||phase!=='playing'||player.underground||settings.isOpen!==paused||
            (!paused&&(!calm()||player.isLocked||!leaveZenEl.hidden)))return false;
        journalPaused=paused;
        phase=document.body.dataset.phase='journal';
        if(paused)settings.setOpen(false);
        player.setControlsBlocked(true);clearGamepadMove();
        if(document.pointerLockElement)document.exitPointerLock();
        journal.open(board);
        return true;
    }
    function openHome(atHome){
        if(atHome&&home.board)return openJournal(true);
        if(atHome && (!home.near || player.underground || huntSession.isEnded() || settings.isOpen))return false;
        if(!atHome)menu.element.hidden=true;
        phase=document.body.dataset.phase='home';
        player.setControlsBlocked(true);
        clearGamepadMove();
        if(document.pointerLockElement)document.exitPointerLock();
        if(!atHome)dayNight.hold(.34);
        moonGlow.value=dayNight.nightAmount();home.open(atHome,ufo.garden.props,dayNight.nightAmount());
        return true;
    }
    // Built and compiled while the menu is quiet, so neither the home nor the first Zen run has to wait for it.
    void menu.previewReady.then(()=>document.fonts?.load('40px "Bebas Neue"').catch(()=>{})).then(()=>home.warm(renderer,camera)).catch(error=>console.error('Could not prepare the home',error));
    home.marker.onclick=()=>treeClimb.requestUse();
    const traderMenu=traderPanel(resumeMinigame);
    const zenNight=createZenNight({
        scene,renderer,camera,player,look,huntSession,pounce,powerups,ritual,say,
        packs:{count:()=>(dogIsPresent(dog)?1:0)+visitors.extras.length,banish:()=>visitors.banish()},
        getRats:()=>rats,getDogs:()=>[...(dogIsPresent(dog)?[dog]:[]),...visitors.extras.filter(d=>d.container.visible)],
        world:()=>environment,props:()=>ufo.garden.props,home:()=>home.site?.visible?home.site.position:null,
        burrow:{summon:backyard.summon,names:backyard.burrowNames},
        trade(offer){openMinigamePanel(traderMenu);traderMenu.trade(offer);},
        chooseBurrow(answer,names){openMinigamePanel(traderMenu);traderMenu.burrows(answer,names);}
    });
    hudBars.append(zenNight.tile);
    const crown=createCrownHunt({
        scene,renderer,camera,player,rats,say,world:()=>environment,props:()=>ufo.garden.props,home:()=>home.site?.visible?home.site.position:null,wallet:huntSession.wallet,
        keys:()=>({use:usingGamepad()?PAD_BINDS.climb:document.body.classList.contains('touch-ui')?t('touch.use'):bindLabel(getBind('climb'))}),
        begin:()=>sagaHooks.begin(),end:()=>sagaHooks.end(),earn:n=>earnMarks(n)
    });
    const kingdomCard=resultCard(resumeMinigame),showCard=(what,answer)=>{openMinigamePanel(kingdomCard);kingdomCard.show(what,answer);};
    const kingdom=createKingdom({
        keys:()=>sagaHooks.keys(),card:showCard,
        defenseHooks:{
            /** The sun comes up over the lawn, and it stays morning. */
            dawn(){dayNight.hold(.03);home.lightYard(dayNight.nightAmount());moonGlow.value=dayNight.nightAmount();},
            /** What the King hands over in the morning. Answers the names of everything that is new. */
            reward({first,flawless}){
                const titles=noteFinale({flawless});
                if(unlockHat('protector',{silent:true}))titles.unshift(t('hat.protector'));
                if(first){earnMarks(PRIZES.finale);titles.unshift('+'+PRIZES.finale.toLocaleString());}
                return titles;
            },
            home,isClear:p=>sagaHooks.isClear(p),
            /** `lawn` is a list of trampled circles {x, z, r}: whatever stood there does not stop anybody any more. */
            move(dt,lawn=null){
                const stands=list=>lawn?list.filter(o=>lawn.every(c=>Math.hypot(o.x-c.x,o.z-c.z)>c.r)):list;
                const {x,z}=player.container.position;
                player.update(dt,stands(bushes),look.yaw,puddles,stands(trees),stands(ufo.garden.props));
                home.collide(x,z);kingdom.collide();
            }
        },
        renderer,scene,camera,player,look,dog,rats,say,rank:()=>guild.rank(),
        commerce:{
            wallet:huntSession.wallet,refresh:()=>home.refresh(),
            mapKey:()=>usingGamepad()?PAD_BINDS.journal:document.body.classList.contains('touch-ui')?'':'M',
            enabled:()=>kingdom.inside&&!kingdom.indoors&&!kingdom.playing&&!kingdom.filming&&phase==='playing'&&!settings.isOpen&&!backyard.loading,
            lock(on){
                if(on||phase==='market'){
                    phase=document.body.dataset.phase=on?'market':'playing';
                    player.setControlsBlocked(on);clearGamepadMove();
                }
            }
        },standDown:()=>crown.reset(),recall:()=>crown.recall(),
        world:()=>environment,load:name=>backyard.load(name),casino:{open:()=>huntSession.wallet.pocket>=1000,enter:()=>backyard.startCasino(true)},key:()=>document.body.classList.contains('touch-ui')&&!usingGamepad()?t('touch.use'):treeClimb.promptKeyLabel(),begin:()=>sagaHooks.begin(),end:()=>sagaHooks.end()
    });
    window.addEventListener('keydown',e=>{
        if(kingdom.invading&&phase==='playing'&&!settings.isOpen){
            const action=['item','skill','pounce','climb','journal'].find(id=>matchesBind(id,e));
            if(action||kingdom.defense.open){
                e.preventDefault();e.stopImmediatePropagation();
                if(!e.repeat)kingdom.defense.input(action||e.code);
            }
            return;
        }
        if(kingdom.market?.active){kingdom.market.keys(e);return;}
        if(kingdom.inside&&!kingdom.indoors&&!e.repeat&&(e.code==='KeyM'||matchesBind('journal',e))&&!settings.isOpen&&phase==='playing'){
            e.preventDefault();e.stopImmediatePropagation();kingdom.market.map();
        }
    },true);
    window.addEventListener('keyup',e=>{
        if(kingdom.defense?.open&&matchesBind('item',e))kingdom.defense.release(settings.isOpen);
    });
    window.addEventListener('blur',()=>kingdom.defense?.release(true));
    let crownFlag=import.meta.env.DEV&&new URLSearchParams(location.search).get('crown');
    /** The one thing in the paws, on the item key. */
    function useItem(){
        if(kingdom.invading)return false;
        const fight=(ufo.boss||summons.active)&&zenNight.fights()&&!player.underground&&!player.isAbducted&&!player.leapActive&&!player.isStunned&&!player.isRecovering&&!pounce.isActive()&&!dogCatch.isActive();
        if(playMode!=='zen'||phase!=='playing'||settings.isOpen||player.isLocked||!fight&&!calm())return false;
        return zenNight.item();
    }
    const ufoMenu=ufoPanel(resumeMinigame);
    const sagaHooks={
        scene,renderer,camera,player,look,ufo,say,getRats:()=>rats,wallet:huntSession.wallet,environment:()=>environment,home:()=>home.site?.visible?home.site.position:null,
        isClear:p=>clearGardenSpot(p,environment,1)&&ufo.garden.props.every(q=>distance(p,q)>1.3),
        load:name=>backyard.load(name),
        keys(){
            const touch=document.body.classList.contains('touch-ui'),pad=usingGamepad();
            const key=(id,button,word)=>pad?button:touch?t(word):bindLabel(getBind(id));
            return {assist:key('item',PAD_BINDS.item||PAD_BINDS.back,'inv.call'),pounce:key('pounce',PAD_BINDS.pounce,'touch.pounce'),jump:key('skill',PAD_BINDS.skill,'touch.jump'),skip:touch?'':key('skill',PAD_BINDS.back,'')};
        },
        begin(){
            phase=document.body.dataset.phase='cutscene';
            player.setControlsBlocked(true);player.isStunned=player.isRecovering=false;treeClimb.cancelForReset();
            pounce.hidePrompt();treeClimb.hidePrompt();catTips.hide();say('');
        },
        end(){phase=document.body.dataset.phase='playing';player.setControlsBlocked(false);if(!player.underground)resetCamera();},
        win(visit,marks,told){
            guild.event('ufo');
            pounce.score=huntSession.addHeistMarks(marks);pounce.syncScoreLabel();
            // The last page of the story comes with a scroll, or with marks if every scroll has been read.
            if(told.finale){const [scroll]=huntSession.wallet.instincts.unread();if(scroll)huntSession.wallet.instincts.learn(scroll);else{pounce.score=huntSession.addHeistMarks(5000);pounce.syncScoreLabel();}}
        },
        retry(reason,answer){openMinigamePanel(ufoMenu);gameSfx.tutorialSound('fail');ufoMenu.retry(reason,answer);},
        /** Pawl can only come home if somebody got him out of the laboratory. */
        freed:()=>unlockedAchievementIds().includes('pawl-out'),
        full:()=>!!zenNight.held,healthy:()=>huntSession.getLives()>=9,
        present(offer){
            openMinigamePanel(ufoMenu);gameSfx.tutorialSound('success');
            ufoMenu.open({...offer,take(reward){
                if(!reward)return;
                const {id,item}=reward;
                if(item)zenNight.give(item);
                else if(id==='heart'){huntSession.heal(3);gameSfx.heartChime();}
                else if(id==='star'||id==='wind')zenNight.bless(id);
                else{pounce.score=huntSession.addHeistMarks(id==='double'?REWARD_MARKS*1.5:REWARD_MARKS);pounce.syncScoreLabel();}
                say(t('ufo.thanks'),4);
            }});
        }
    };
    saga=createUfoSaga(sagaHooks);
    // The story once more, film by film, for a cat that has seen the sun come up. On the Vite server `?cinema=1` opens it at once.
    const cinemaFlag=import.meta.env.DEV&&new URLSearchParams(location.search).has('cinema');
    let storyStorage=null;try{storyStorage=localStorage;}catch{/* private mode */}
    cinema=createStoryCinema({
        scene,player,look,camera,storage:storyStorage,site:()=>home.site,saga:()=>huntSession.wallet.profile.saga,
        ready:()=>playMode==='zen'&&(cinemaFlag||!previewKingdom&&readDefense(storyStorage,null).step===LAST),
        hour(at){if(at===undefined)return dayNight.at;dayNight.hold(at);home.lightYard(dayNight.nightAmount());moonGlow.value=dayNight.nightAmount();},
        show:openMinigamePanel,hide:resumeMinigame,begin:()=>sagaHooks.begin(),end:()=>sagaHooks.end(),
        play:{
            portal:(_,done)=>portal.replay(done),posters:(_,done)=>crown.replay(done),kingdom:(id,done)=>kingdom.replay(id,done),
            ufo:([name,options],done)=>saga.replay(name,options,done),
            // Inside a burrow the keys of the minigame skip the film.
            burrow(name,done){resumeMinigame();return backyard.playReel(name,done);}
        }
    });
    const ritualMenu=ritualPanel(resumeMinigame);
    const earnMarks=n=>{if(!n)return;pounce.score=huntSession.addHeistMarks(n);pounce.syncScoreLabel();};
    summons=createSummons({
        scene,renderer,camera,player,say,world:()=>environment,props:()=>ufo.garden.props,getRats:()=>rats,
        getDogs:()=>[...(dogIsPresent(dog)&&!dog.napping?[dog]:[]),...visitors.extras],getBait:()=>zenNight.snack,eaten:()=>zenNight.eaten(),
        keys:()=>sagaHooks.keys(),begin:()=>sagaHooks.begin(),end:()=>sagaHooks.end(),
        bite(){if(zenNight.spare())return;huntSession.loseLifeFromDog();},
        eat:loseRat,earn:earnMarks,golden:()=>powerups.goldenCatch(),pocket:()=>huntSession.wallet.pocket,
        haunt:()=>farm.callScarecrow(),
        duel:spot=>backyard.pullDown('fight',spot,()=>backyard.startFight(true)),
        don(pocket,settle){openMinigamePanel(ritualMenu);ritualMenu.don(pocket,settle);},
        settle(result){if(result>0){earnMarks(result);say(t('ritual.say.donPaid'),4);}else if(result<0){huntSession.wallet.spend(-result);say(t('ritual.say.donKept'),4);}}
    });
    /** The leader is caught and the circle is waiting. */
    function takeSeat(){
        const seat=ritual.seat;
        if(!seat||phase!=='playing'||distance(seat,player.container.position)>1.9||pounce.isActive()||player.isLocked)return false;
        const spot={x:seat.x,y:seat.y,z:seat.z};
        openMinigamePanel(ritualMenu);
        ritualMenu.seat(seatChoices(callState()),id=>{
            guild.event('ritual');
            if(id){void summons.prepare(id);answerCall(spot,id);}else ritual.misfire(pounce.catches);
        });
        return true;
    }
    function ritualNotes(){
        const circle=ritual.current,here=player.container.position;
        if(ritual.seat)return [{label:t('ritual.sign.seat',{s:Math.ceil(circle.vacant)}),at:ritual.seat,prompt:distance(ritual.seat,here)<=1.9?t('ritual.act.seat'):''}];
        return [];
    }
    // On the Vite server, `?ritual=xenorat` answers a call right in front of the cat, and `?ritual=seat` offers the choice.
    let ritualFlag=import.meta.env.DEV&&new URLSearchParams(location.search).get('ritual');
    function tryRitualFlag(){
        if(!ritualFlag||!calm()||huntSession.getElapsed()<2.5)return;
        for(let i=0;i<80;i++){
            const a=look.yaw+Math.PI+(Math.random()-.5)*(1+i*.07),p={x:player.container.position.x+Math.sin(a)*9,z:player.container.position.z+Math.cos(a)*9};
            if(!clearGardenSpot(p,environment,2.2)||ufo.garden.props.some(q=>!q.used&&distance(p,q)<2.4))continue;
            const id=ritualFlag;ritualFlag=null;p.y=sampleTerrainHeight(p.x,p.z);
            if(id==='seat'){openMinigamePanel(ritualMenu);ritualMenu.seat(seatChoices({chapter:4,night:true}),pick=>pick&&answerCall(p,pick));}
            else if(CALLS[id])answerCall(p,id);
            return;
        }
    }
    function resetCamera(){
        const p=player.container.position,flat=Math.cos(look.pitch)*cameraDistance;
        camera.position.set(p.x+Math.sin(look.yaw)*flat,p.y+Math.sin(look.pitch)*cameraDistance,p.z+Math.cos(look.yaw)*flat);
        camera.lookAt(p.x,p.y+.45,p.z);
    }
    // The Harvester comes first: with the ship on the ground, the pounce and skill keys belong to it.
    const requestPounce=pounce.requestPounce.bind(pounce),submitSkill=pounce.submitSkill.bind(pounce),free=()=>phase==='playing'&&!settings.isOpen;
    pounce.requestPounce=()=>{if(kingdom.inside){if(free())kingdom.talk();return;}if(!(free()&&!pounce.isActive()&&(saga.aboard||ufo.act('pounce')||summons.act())))requestPounce();};
    pounce.submitSkill=()=>free()&&(kingdom.strike()||saga.hop()||ufo.act('skill'))||submitSkill();
    window.addEventListener('keydown',event=>{
        if(!event.repeat&&matchesBind('item',event)&&useItem())event.preventDefault();
    });
    // On the Vite server, `?trader=1` brings him at once and fills the pockets, and `?trader=cheese` skips the shopping.
    const traderFlag=import.meta.env.DEV&&new URLSearchParams(location.search).get('trader');
    treeClimb.yieldTo = () => !training.active && phase === 'playing' && !settings.isOpen &&
        (kingdom.inside && kingdom.use() || playMode==='zen' && calm() && (kingdom.use() || cinema.use()) || saga.aboard || takeSeat() || openHome(true) || backyard.enter() || playMode === 'zen' && calm() && (zenNight.use() || crown.use()) || portal.tryInteract());

    look.touched = 0;

    function applyLook(dx, dy, sensitivity) {
        if(kingdom.defense?.open)return kingdom.defense.mouse(dx,dy);
        if (training.active) return training.look(dx * (sensitivity ?? 0.004),dy * (sensitivity ?? 0.004));
        if (phase !== 'playing' || settings.isOpen || pounce.controlsCamera() || dogCatch.controlsCamera() || portal.controlsCamera() || huntSession.isEnded()) return;
        look.touched = performance.now();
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
        look.touched = performance.now();
        look.yaw -= x * 1.9 * delta;
        look.pitch = THREE.MathUtils.clamp(look.pitch + y * 0.95 * delta, 0.22, 1.15);
    }

    function assistLook(delta) {
        const amount = aimAssistAmount();
        if (amount <= 0) return;
        if (huntSession.isEnded() || player.isLocked) return;
        if (performance.now() - look.touched < 500) return;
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

    function canHop() {
        if(kingdom.invading)return false;
        return !player.underground && phase === 'playing' && !settings.isOpen && leaveZenEl.hidden && !huntSession.isEnded()
            && !pounce.isActive() && !dogCatch.isActive() && (ufo.boss || player.lunarLeft > 0 || summons.hops)
            && !player.controlsBlocked && !player.isStunned && !player.isRecovering && !player.isLocked && ufo.boss?.state !== 'ride';
    }
    function hop() {
        if (!canHop() || player.jumpLeft > 0) return;
        player.jumpLeft = player.hopDuration = player.lunarLeft ? 0.95 : 0.64;
        gameSfx.playJump();
    }
    window.addEventListener('keydown', event => {
        if((wake||kingdom.filming||saga.filming||summons.filming)&&!event.repeat&&matchesBind('skill',event)){
            event.preventDefault();(wake??(kingdom.filming?kingdom:saga.filming?saga:summons)).skip();return;
        }
        if(!event.repeat&&matchesBind('journal',event)&&openJournal()){
            event.preventDefault();return;
        }
        if (!event.repeat && matchesBind('skill', event) && canHop()) {
            event.preventDefault();
            hop();
        }
    });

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
        if(kingdom.invading){
            if(pad.just.start){kingdom.defense.release(true);settings.setOpen(true);return;}
            if(!kingdom.defense.open)applyStickLook(pad.lookX,pad.lookY,delta);
            kingdom.defense.pad(pad);return;
        }
        applyStickLook(pad.lookX, pad.lookY, delta);
        if (backyard.fight) {
            backyard.fight.applyPad(pad);
            if (pad.just.start) settings.setOpen(true);
            return;
        }
        if (backyard.ratshot) {
            backyard.ratshot.applyPad(pad);
            if (pad.just.start) settings.setOpen(true);
            return;
        }
        if (backyard.race) {
            backyard.race.applyPad(pad);
            if (pad.just.start) settings.setOpen(true);
            return;
        }
        if (backyard.xeno) {
            backyard.xeno.applyPad(pad);
            if (pad.just.start) settings.setOpen(true);
            return;
        }
        if (pad.just.a) {
            if (canHop()) hop();
            else if (!pounce.submitSkill()) dogCatch.submitSkill();
        }
        if(pad.just.back&&kingdom.inside&&!kingdom.indoors){kingdom.market.map();return;}
        if(pad.just.back&&openJournal())return;
        if (pad.just.b) useItem();
        if (pad.just.x) pounce.requestPounce();
        if (pad.just.y) treeClimb.requestUse();
        if (pad.just.start && !dogCatch.isActive()) settings.setOpen(true);
    }

    const touchControls = createTouchControls({
        player,
        canvas: renderer.domElement,
        onLook: (dx, dy) => applyLook(dx, dy, 0.0052),
        onPounce: () => kingdom.invading ? kingdom.defense.input("pounce") : training.active ? training.pounce() : backyard.fight ? backyard.fight.pounce() : backyard.xeno ? backyard.xeno.toss() : backyard.ratshot ? backyard.ratshot.pounce() : backyard.race ? backyard.race.boost() : pounce.requestPounce(),
        onClimb: () => kingdom.invading ? kingdom.defense.input("climb") : treeClimb.requestUse(),
        onSkill: () => {
            if(kingdom.invading)return kingdom.defense.input("skill");
            if (training.active) return training.skill();
            if (backyard.fight) return backyard.fight.dodge();
            if (backyard.xeno) return backyard.xeno.cloak();
            if (backyard.ratshot) return backyard.ratshot.dodge();
            if (backyard.race) return backyard.race.item();
            if (canHop()) return hop();
            if (pounce.submitSkill()) return;
            dogCatch.submitSkill();
        },
        onItem: () => useItem(),
        onPause: () => {
            if (phase === 'menu' || dogCatch.isActive() || huntSession.isEnded()) return;
            settings.setOpen(!settings.isOpen);
        },
        getState: () => {
            if (training.active) return training.controls();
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
                hop: canHop() || saga.aboard,
                uses: kingdom.invading ? kingdom.defense.verb : '',
                leaps: kingdom.invading ? kingdom.defense.second : '',
                fight: !!backyard.fight || !!backyard.ratshot || !!backyard.race || kingdom.fighting || kingdom.invading,
                race: !!backyard.race,
                raceItem: !!backyard.race?.hasItem,
                shot: !!backyard.ratshot,
                hunt: !!backyard.xeno,
                checking: !!backyard.xeno?.checking,
                showSkill: kingdom.invading || canHop() || saga.aboard || (!!backyard.race && !backyard.race.race.trial && inPlay) || ((!!backyard.fight || !!backyard.xeno || !!backyard.ratshot) && inPlay) || !settings.isOpen && !huntSession.isEnded() && (kingdom.checking || kingdom.fighting || pounce.state === 'qte' || dogCatch.state === 'qte'),
                pounceReady: inPlay && (kingdom.invading ? !!kingdom.defense.game?.target : kingdom.inside ? kingdom.canPounce : backyard.fight ? backyard.fight.canPounce : backyard.xeno ? backyard.xeno.canToss : backyard.ratshot ? backyard.ratshot.canPounce : backyard.race ? backyard.race.canBoost : ufo.canAct || summons.canAct || !pounce.promptEl.hidden),
                item: inPlay && !kingdom.invading && playMode === 'zen' && !player.underground ? zenNight.held : null,
                climbReady: inPlay && (kingdom.invading ? !!kingdom.defense.game.action : kingdom.inside ? kingdom.near : kingdom.near || cinema.near || seatNear() || home.near || backyard.near || zenNight.near || crown.near || portal.near || !treeClimb.promptEl.hidden),
                burrow: kingdom.inside ? kingdom.near : kingdom.near || cinema.near || seatNear() || backyard.near || zenNight.near || crown.near || portal.near,
                perched: player.isTreePerched
            };
        }
    });

    window.addEventListener('keydown', (event) => {
        if (event.code === 'Escape' && phase === 'cutscene' && !event.repeat) {
            event.preventDefault();
            if(wake)wake.skip();
            else if (saga.filming) saga.skip();
                    else if (summons.filming) summons.skip();
            else if (ritualScenes.active) ritualScenes.skip();
            else if (crown.filming) crown.skip();
            else if (kingdom.filming) kingdom.skip();
            else portal.skip();
            return;
        }
        if (event.code === 'Escape' && phase !== 'heist' && phase !== 'journal' && phase !== 'home' && phase !== 'menu' && !event.repeat && !dogCatch.isActive() && !huntSession.isEnded()) {
            event.preventDefault();
            if (settings.isOpen && performance.now() - pointerUnlockTime < 150) return;
            settings.setOpen(!settings.isOpen);
        }
        if (import.meta.env.DEV && event.code === 'KeyH' && phase === 'playing') {
            setWireframesVisible(!debugSettings.showWireframes);
        }
    });

    // Browsers also send this event while the mouse is still being captured. Only a real loss pauses.
    let mouseHeld = false;
    document.addEventListener('pointerlockchange', () => {
        const lost = mouseHeld && !document.pointerLockElement;
        mouseHeld = !!document.pointerLockElement;
        if (document.body.classList.contains('touch-ui')) return;
        if (lost && phase === 'playing' && !player.isAbducted && !pounce.isActive() && !dogCatch.isActive() && !settings.isOpen && !huntSession.isEnded()) {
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
    let idleTime = 1, summonTime = 0;

    // Track dialogue even in scenes that suspend the gameplay mixer. Reuse live
    // collections because most HUDs and their bubbles are created on demand.
    const dialogue = ['heist-subtitle','fight-bubble','zen-caption__line','xeno-say','df-news']
        .map(name => document.getElementsByClassName(name));
    function speaking() {
        if (gameSfx.alienSpeaking || dogCatch.catSpeech.isShowing() || worldSpeechVisible()) return true;
        for (const group of dialogue) for (const el of group) {
            if (!el.textContent.trim()) continue;
            if (el.classList.contains('xeno-say') && !el.classList.contains('is-on')) continue;
            // Invasion hints share a panel with speaker-prefixed dialogue.
            if (el.classList.contains('df-news') && !/[·　]/.test(el.textContent)) continue;
            if (el.checkVisibility ? el.checkVisibility({visibilityProperty:true}) : el.getClientRects().length) return true;
        }
        return false;
    }

    let nextSpeechCheck = 0, speechUntil = 0;
    function animate(time) {
        if (time >= nextSpeechCheck) {
            nextSpeechCheck = time + 75;
            if (speaking()) speechUntil = time + 320;
            gameMusic.setSpeaking(time < speechUntil);
        }
        clock.update(time);
        if (player.catModel?.userData.alchemy) animateAlchemy(player.catModel,time*.001);
        const wallDelta = clock.getDelta();
        const delta = Math.min(wallDelta, 0.05) * ufo.tempo;
        filmFrame.update(wallDelta);
        // The field journal lies on top of Casa Gato and keeps the controller to itself.
        const reading=fieldJournal.isOpen, input=pollGamepad();
        const trading=kingdom.market?.active;
        if(trading)kingdom.market.pad(input);
        if(reading)fieldJournal.frame(input,delta);
        const pad=reading||trading?{...input,connected:false,just:{},held:{}}:input;
        fieldJournal.tick(delta,!['playing','menu'].includes(phase)||settings.isOpen||booting());
        if(phase==='journal'){
            touchControls.sync();journal.frame(pad,delta);return;
        }
        if(phase==='home'){
            touchControls.sync();
            home.frame(renderer,delta,pad);
            return;
        }
        // A room is getting ready behind its curtain. Leave it the whole processor.
        if (backyard.loading) return;
        // Do not replay the same confirm press in a menu opened by this frame.
        const menuOwnedInput = phase === 'menu' && !handbook.visible;
        if (training.active) {
            if (!pad.connected) clearGamepadMove();
            training.update(delta,pad);
            touchControls.sync();
            void gameMusic.update(delta,{phase,player,paused:training.paused});
            if (training.scene && training.active) renderer.render(training.scene,camera);
            return;
        }
        if(phase==='heist'){
            touchControls.sync();
            if(['casino','don'].includes(backyard.caveChase)){
                void gameMusic.update(delta,{phase:'playing',player,cave:true,caveChase:backyard.caveChase});
            }
            // The trader's stall stands in the yard, not in a burrow.
            if(saga.set)renderer.render(saga.set,camera);
            else if(kingdom.inside||kingdom.invading)renderer.render(kingdom.frame(0),camera);
            else if(player.underground)backyard.cellarFrame(0,renderer);
            else backyard.renderYard(renderer);
            minigameMenu.update(pad,delta);
            return;
        }
        if (handbook.visible) handbook.update(delta);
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
                if (pad.just.b) {
                    if(wake)wake.skip();
                    else if (saga.filming) saga.skip();
                    else if (summons.filming) summons.skip();
                    else if (ritualScenes.active) ritualScenes.skip();
                    else if (crown.filming) crown.skip();
                    else if (kingdom.filming) kingdom.skip();
                    else portal.skip();
                }
            } else if (settings.isOpen) {
                clearGamepadMove();
                if (ratshotMenu.reading) ratshotMenu.update(pad,delta);
                else settings.applyGamepad(pad, delta);
            } else if (phase === 'playing') {
                applyPlayGamepad(pad, delta);
                // A controller can open a panel mid-frame. Let its own loop take over
                // before gameplay sends the new phase to the mixer and clears the band.
                if (phase !== 'playing') return;
            } else {
                clearGamepadMove();
            }
        } else if (phase !== 'menu') {
            clearGamepadMove();
        }

        if(phase==='journal')return;
        touchControls.sync();
        const paused = settings.isOpen || !leaveZenEl.hidden;
        if (phase !== 'menu' && !paused) resolution?.frame(wallDelta);
        if (!paused) tickAfter(delta);
        const yard=playMode==='zen'&&phase==='playing'&&!player.underground;
        player.marketGear=yard?huntSession.wallet.profile.market:null;
        if(yard&&!paused)huntSession.wallet.market.tick(delta);
        if(!paused && playMode==='zen' && !kingdom.filming && !kingdom.inside && !kingdom.invading && !wake && phase!=='menu'){
            kingdom.tick(delta,dayNight.hour(),calm() && !player.isLocked && !after && !backyard.loading
                && !ritual.current && !crown.filming && !saga.filming && !portal.controlsCamera() && !dog.chasing);
        }
        if(kingdom.inside || kingdom.filming || kingdom.invading){
            gameSfx.syncScoutWhistles(rats,true);
            const stage=kingdom.frame(paused?0:delta);
            if(kingdom.inside)compass.update(delta,kingdom.marks,player.container.position,look.yaw);
            void gameMusic.update(delta,{phase:'playing',player,paused,cave:kingdom.inside||kingdom.invading,caveChase:kingdom.music,quiet:kingdom.hushed||kingdom.filming&&!kingdom.inside});
            if(stage===scene){
                dayNight.syncCatLight();catVfx.update(delta);
                updateGrass(camera,puddles,backyard.burrowPosition);
            }
            renderer.render(stage,camera);
            return;
        }
        const stage = saga.frame(paused ? 0 : delta) ?? summons.frame(paused ? 0 : delta);
        if (stage) {
            gameSfx.syncScoutWhistles(rats,true);
            dayNight.syncCatLight();
            catVfx.update(delta);
            if (summons.filming && !paused) councilBeam.update(null, delta);
            void gameMusic.update(delta,{phase:'playing',player,dog:null,dogCatch,paused,boss:paused ? null : saga.mood ?? ufo.boss,night:dayNight.nightAmount()});
            if (stage === scene) { updateGrass(camera,puddles,backyard.burrowPosition); backyard.renderYard(renderer); }
            else renderer.render(stage,camera);
            ufo.restoreLights();
            return;
        }
        if (player.underground) {
            gameSfx.syncScoutWhistles(rats,true);
            void gameMusic.update(delta,{phase,player,paused,night:1,cave:true,caveChase:backyard.caveChase});
            if (!paused && !['heist','fight','lab','casino','ratshot','race'].includes(playMode)) huntSession.update(wallDelta);
            backyard.cellarFrame(paused ? 0 : delta,renderer);
            return;
        }
        gameSfx.syncScoutWhistles(rats, paused || phase !== 'playing' || huntSession.isEnded());
        if(wake){
            wake.update(Math.min(wallDelta,.1));
            dayNight.syncCatLight();
            void gameMusic.update(delta,{phase:'playing',player,dog:null,dogCatch,paused:false,night:dayNight.nightAmount()});
            updateGrass(camera,puddles,backyard.burrowPosition);
            renderer.render(scene,camera);
            return;
        }
        if (ritualScenes.active) {
            if (!paused) {
                ritualScenes.update(delta);
                updateFarm(delta);
            }
            void gameMusic.update(delta, { phase, player, dog: dogIsPresent(dog) ? dog : null, dogCatch, paused, night: dayNight.nightAmount(), cave: !!player.underground });
            renderer.render(scene,camera);
            return;
        }
        if (!paused) portal.update(delta);
        if (!paused) crown.frame(delta);
        void gameMusic.update(delta, {
            phase, player, quiet:kingdom.quiet, dog: visitors.threat || (dogIsPresent(dog) ? dog : null), dogCatch, paused, boss: paused ? null : ufo.boss ?? (summons.loud ? { time: summonTime += delta } : null),
            night: dayNight.nightAmount(),
            ritualProgress: huntSession.isEnded() ? 0 : ufo.ritualProgress,
            cave: !!player.underground
        });
        menu.update(delta, menuOwnedInput);
        clouds?.update(delta, camera);
        if (!paused) dayNight.update(delta);
        setRatNight(dayNight.nightAmount());
        moonGlow.value=dayNight.nightAmount();
        const night = dayNight.nightAmount();
        if(playMode==='zen')home.lightYard(night);
        if (!paused) updateFarm(delta);
        if (!paused) fireflies.update(delta, {
            night,
            cat: player.container.position,
            rats,
            dog: dogIsPresent(dog) ? dog : null,
            camera,
            allowTalk: phase === 'playing'
        });
        if (!paused) powerups.update(delta, {
            canCollect: phase === 'playing' && !ufo.boss && !settings.isOpen && !huntSession.isEnded(),
            night
        });

        if (!paused) {
            if (phase === 'playing') {
                if (!huntSession.isEnded()) {
                    huntSession.update(wallDelta);
                    tickAchievements(delta, player.soundDecibel ?? 0, player.leapActive);
                }

                if (!huntSession.isEnded()) {
                    const oldX=player.container.position.x,oldZ=player.container.position.z;
                    player.atHome = playMode === 'zen' && !!home.site?.visible && distance(home.site.position, player.container.position) < HOME_REST;
                    player.update(delta, bushes, look.yaw, puddles, trees, ufo.garden.props);
                    if(playMode==='zen'&&!player.underground){
                        councilBeam.keepOut(player.container.position);
                        if(!player.leapActive)home.collide(oldX,oldZ);
                        kingdom.collide();cinema.collide();
                        const moved=Math.hypot(player.container.position.x-oldX,player.container.position.z-oldZ);
                        guild.tick(Math.min(wallDelta,1),night>.5,player.isRunning&&!player.isLocked&&moved<=delta*30?moved:0);
                    }
                    dayNight.syncCatLight();
                    gameSfx.tickEnvironment({ player, dog: visitors.threat || (dogIsPresent(dog) ? dog : null), sleeper: playMode === 'zen' ? dog.state === 'sleep' && dogIsPresent(dog) ? dog : null : naps.sleeper, lookYaw: look.yaw, delta, phase, rats });
                    treeClimb.update(delta);
                    if (player.confuseLookDrift) {
                        look.yaw += player.confuseLookDrift * delta * 2.4;
                    }
                    soundVisual.update(player, delta);
                    staminaVisual.update(player);
                    staminaValue.textContent = `${Math.ceil(player.stamina)} / ${player.staminaMax}`;
                    if (!player.isAbducted) pounce.update(delta, look.yaw);
                    if (playMode === 'zen') {
                        if (traderFlag && !zenNight.flagged) { zenNight.flagged = true; zenNight.hurry(traderFlag); pounce.score = huntSession.addHeistMarks(9000); pounce.syncScoreLabel(); }
                        pace.update(dayNight.nightAmount());
                        player.alarmed = summons.active && !summons.filming;
                        tryRitualFlag();
                        summons.update(delta);
                        if (farm.called) scareRats(delta);
                        zenNight.update(delta, { night: dayNight.nightAmount(), calm: calm() && !ufo.ritualProgress });
                        if (crownFlag === 'march') { crownFlag = null; crown.hurry(); }
                        crown.update(delta, { night: dayNight.nightAmount(), calm: !kingdom.withdraw && calm() && !ritual.current && !ufo.omen, peace: !ufo.isActive() && !summons.active && !player.isAbducted && !visitors.meeting });
                    }
                    backyard.update(delta, playMode === 'zen',
                        !ufo.isActive() && !ufo.ritualProgress && !pounce.isActive() && !dogCatch.isActive() &&
                        !player.isAbducted && !player.isStunned && !player.isRecovering &&
                        !treeClimb.isActive() && !player.leapActive, ufo.garden.props, playMode === 'zen' ? [...[...(summons.active ? [] : saga.notes()), ...summons.notes(), ...ritualNotes()].map(n => ({ ...n, urgent: true })), ...zenNight.notes(), ...kingdom.notes(), ...cinema.notes(), ...crown.notes()] : []);
                    if(playMode==='zen')home.track(!player.underground && !player.isLocked && !pounce.isActive() && !dogCatch.isActive() &&
                        !ufo.isActive() && !player.isStunned && !player.isRecovering && !treeClimb.isActive() &&
                        !player.leapActive && !player.isAbducted,delta,theft);
                    if(playMode==='zen'&&!paused)cinema.update(delta,dayNight.nightAmount(),sagaHooks.isClear);
                    compass.update(delta,[...backyard.marks,...(playMode==='zen'&&home.mark?[home.mark]:[])],player.container.position,look.yaw);
                    calmBars(delta);
                    if(!paused)updateTheft(delta);
                    if(!paused)yardWatch.update(delta,{camera,cat:player.container.position,rats,thief:theft?.rat,circle:ritual.current?.center,
                        dog:dogIsPresent(dog)?dog:null,shadows:visitors.extras,scarecrow:farm.scarecrow,ufo:ufo.isActive()});
                    eatVfx.update(delta);
                    catVfx.update(delta);
                    puddleWaves.update(delta, player, rats);
                    bushVignette.update(player, delta, phase === 'playing' && !settings.isOpen);
                    bushCoverDebug?.update();
                    catTips.update(delta, !!ufo.boss || summons.active || pounce.isActive() || dogCatch.isActive());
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
                        beginPlay();
                    }
                }
                catVfx.update(delta);
            }

            let council = null;
            if (phase !== 'cutscene' && !huntSession.isEnded()) {
                dumbTricks?.update(delta);
                if (ufo.boss) {
                    panicRats(ufo.boss, rats, bushes, player.container.position, delta);
                } else {
                    const visibleCat = isCatConcealed(player) ? null : player.container.position;
                    assignPouncerDuties(rats, visibleCat, delta);
                    rats.forEach((rat) => rat.update(delta));
                    if(!kingdom.quiet)updateRatConversations(rats, delta, visibleCat, huntSession.wallet.active?guild.rank():0);
                    if (phase === 'playing' && playMode === 'zen' && player.isDeployed) {
                        const chanting=ritual.current?.started && !ufo.ritualBlocked;
                        council = ritual.update(delta, {
                            rats, catches: pounce.catches, cat: player.container.position, visible: !!visibleCat,
                            world: environment, props: ufo.garden.props, progress: ufo.ritualProgress,
                            blocked: ufo.ritualBlocked || summons.active,
                            cheese: zenNight.cheese,
                            dogs: [...(dogIsPresent(dog) && !dog.napping ? [dog] : []), ...visitors.extras].map(d => d.container.position),
                            whistle: scout => gameSfx.playScoutWhistle(scout)
                        });
                        if(chanting&&!ritual.current)guild.event('ritual');
                    }
                }
                const dogsFleeing = !!ufo.boss || player.isAbducted;
                if (dogsFleeing) {
                    if (visitors.meeting) visitors.finishMeeting();
                    const scareTime = ufo.boss?.time ?? 4;
                    if (dogHasArrived(dog) || dog.state === 'sheltering') {
                        fleeUfo(dog, player.container.position, scareTime, delta);
                    }
                    if (dog.bait && !dog.napping) dog.update(delta, player, rats);
                    for (const extra of visitors.extras) {
                        fleeUfo(extra, player.container.position, scareTime, delta);
                    }
                } else {
                    if (dogHasArrived(dog) || dog.state === 'sheltering') {
                        resumeFromShelter(dog);
                        if (dog.container.visible === false) {
                            dog.resetFar(player.container.position.x, player.container.position.z);
                        }
                        if (phase === 'playing') dog.setProgress(playMode, pounce.catches, pounce.score);
                        if (!visitors.meeting) {
                            const protecting=playMode==='zen'&&kingdom.story.allied;
                            if (phase === 'playing'&&!protecting) updateNaps(delta, night);
                            dog.update(delta, player, rats,protecting);
                        }
                    }
                    updateDogEntrance(delta);
                    for (const extra of visitors.extras) resumeFromShelter(extra);
                    if (visitors.active) {
                        visitors.update(delta, rats, ufo.garden.props, pounce.catches, pounce.score,
                            !pounce.isActive() && !player.leapActive && !player.isStunned && !player.isRecovering);
                        if (visitors.meeting) ritualScenes.dogs();
                    }
                }
                // Conversation layout, panic and dog separation can all displace
                // rats. Resolve scenery after the last movement pass.
                const props = ufo.garden.props;
                if (dogIsPresent(dog) && resolveGardenContact(dog.container.position, dog.collisionRadius, props)) {
                    applyTerrainPose(dog.container, dog.headingYaw, 0, delta);
                }
                if (dogsFleeing) {
                    for (const extra of visitors.extras) {
                        if (resolveGardenContact(extra.container.position, extra.collisionRadius, props)) {
                            applyTerrainPose(extra.container, extra.headingYaw, 0, delta);
                        }
                    }
                }
                for (const rat of rats) {
                    if (!rat.ratModel || rat.isConsumed || rat.isPinned || rat.isAbducted || rat.wizardHold > 0) continue;
                    const pos = rat.ratContainer.position;
                    const height = rat.pouncerJumpPhase === 'leap' ? rat.ratModel.position.y - 0.1 : 0;
                    if (resolveGardenContact(pos, 0.17, props, height)) {
                        applyTerrainPose(rat.ratContainer, rat.headingYaw, 0, delta);
                        rat.collisionSphere.center.set(pos.x,pos.y+0.2,pos.z);
                    }
                }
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
                    council,
                    gathering: !!ritual.current || !pace.rested,
                    busy: summons.active,
                    canEscape: !pounce.isActive() && !dogCatch.isActive() && !player.isStunned && !player.isRecovering
                });
            }
            if (!ritualScenes.active && ritual.current && (phase !== 'playing' || huntSession.isEnded() || ufo.ritualBlocked)) {
                ritual.reset(0);
                council = null;
            }
            if (!ritualScenes.active) councilBeam.update(ufo.ritualProgress > 0 ? council : null, delta, ufo.ritualProgress, { members: ritual.current?.members, cat: player.container.position });
            if (phase === 'playing') councilBeam.darken(sky, camera.position, delta);
            gameSfx.ritualHum(council, ufo.ritualProgress, delta);
            if (!(playMode==='zen'&&kingdom.story.allied) && phase === 'playing' && !huntSession.isEnded() && !player.isAbducted && !ufo.boss && dog.state !== 'sheltering' && !visitors.meeting && (dogIsPresent(dog) || visitors.extras.length)) dogCatch.update(delta, visitors.extras);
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

        if(phase==='playing' && playMode==='zen' && !settings.isOpen)
            journal.tick(delta,calm()&&!player.isLocked&&!ufo.ritualProgress);
        if (phase === 'playing' && !settings.isOpen && !pounce.controlsCamera() && !dogCatch.controlsCamera() && !portal.controlsCamera()) {
            if (!ufo.boss) assistLook(delta);
            const focus = backyard.cameraFocus;
            const framing = ufo.boss ? 12.5 : cameraDistance*(1-.16*journal.zoom);
            const horizontal = Math.cos(look.pitch) * framing;
            const desired = new THREE.Vector3(
                focus.x + Math.sin(look.yaw) * horizontal,
                focus.y + Math.sin(look.pitch) * framing,
                focus.z + Math.cos(look.yaw) * horizontal
            );
            camera.position.lerp(desired, 1 - Math.exp(-8 * delta));
            lookTarget.set(focus.x, focus.y + (ufo.boss ? 2.35 : player.isAbducted ? 1.7 : (player.isTreePerched ? 1.05 : 0.45)), focus.z);
            camera.lookAt(lookTarget);
        }

        updateGrass(camera, puddles, backyard.burrowPosition);
        // The yard drifts slowly behind the menu and stands still behind a pause, so 30 frames are plenty.
        idleTime += wallDelta;
        if ((phase !== 'menu' && !paused) || idleTime > 0.03) {
            idleTime = 0;
            backyard.renderYard(renderer);
        }
        ufo.restoreLights();
    }

    holdMenu(menu.element);
    void settleCurrentGarden(true).then(ready => { if (ready) finishBootLoader(); });

    renderer.setAnimationLoop(animate);
}
