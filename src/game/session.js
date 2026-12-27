import {
    finish as finishBootLoader,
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
import { shotMarks } from './ratshotRules.js';
import {ENCOUNTERS,recordBoss} from './ratshotBosses.js';
import { PURSE, fightAwards } from './fightRules.js';
import { noteFight } from './fightRecord.js';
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
import { createHuntSession } from '../systems/huntSession.js';
import { createTouchControls } from '../ui/touchControls.js';
import { mountHuntHud } from '../ui/huntHud.js';
import { pollGamepad, usingGamepad, PAD_BINDS } from '../core/gamepad.js';
import { requestMobilePlayMode } from '../ui/mobileDisplay.js';
import { createPwaInstallPrompt } from '../ui/pwaInstall.js';
import { refreshVisualViewportLayout } from '../ui/visualViewport.js';
import { resolveGardenContact } from './gardenContact.js';
import { createCatTips } from '../ui/catTips.js';
import { createGameMusic } from '../systems/gameMusic.js';
import { gameSfx } from '../systems/gameSfx.js';
import { createPowerups } from '../systems/powerups.js';
import { clearGardenSpot, distance } from '../systems/harvester.js';
import { createZenPortal } from '../systems/zenPortal.js';
import { createDayNight } from '../systems/dayNight.js';
import { matchesBind, bindLabel, getBind } from '../core/keybinds.js';
import { fleeUfo, panicRats, endPanic, resumeFromShelter } from './harvesterPanic.js';
import { createUfoEncounter } from '../systems/ufoEncounter.js';
import { unlockCoat, unlockHat } from './wardrobe.js';
import { createFireflies } from '../systems/fireflies.js';
import { saveRun, startScoreSync } from '../systems/highScores.js';
import { setRatNight, setSleepBushes } from './ratNight.js';
import { moonGlow } from './catFinery.js';
import {
    beginHunt,
    endHunt,
    noteBubbleStun,
    noteDogBite,
    noteStun,
    noteZenScore, noteHeist, noteHunt, noteRatshot,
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

export function startSession({ scene, camera, renderer, resolution, sky, installation }) {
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
    const ritual = createRatRitual();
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
        portal.rollForHunt(playMode);
        ritual.reset();
        visitors.reset();
        councilBeam.reset();
        dayNight.setActive(playMode === 'zen');
        document.body.dataset.mode = playMode;
        if(playMode==='zen'){
            phase=document.body.dataset.phase='cutscene';
            home.lightYard(dayNight.nightAmount());
            wake=createZenWake({player,camera,look,cameraDistance,start,owned:huntSession.wallet.profile.owned,again:awake,
                skipKey:()=>usingGamepad()?PAD_BINDS.back:document.body.classList.contains('touch-ui')?'':bindLabel(getBind('skill')),
                onEnd(){wake=null;awake=true;beginPlay();}});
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
        endTheft();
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

    startScoreSync({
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
        guild.event('catch',{...info,night:dayNight.nightAmount()>.5,nap:!!naps.sleeper});
        huntSession.noteZenCatch(info?.kind);
        if (huntSession.getLives() > livesBefore) gameSfx.heartChime();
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
        if (dog.deployed || dogWakes || pounce.catches < DOG_ARRIVAL_CATCHES) return;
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
            && !player.isTreeClimbing && !visitors.meeting && !ritualScenes.active;
    }
    const naps = createDogNaps(farm.den);
    function updateNaps(delta, dark) {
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
            onBanish(spot) {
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
        onQteStart: () => {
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

    const ufo = createUfoEncounter({
        sky,
        scene,
        player,
        getRats: () => rats,
        say: (text) => dogCatch.catSpeech?.say?.(text),
        onRitualFailure(spot, outcome) {
            if (outcome === 'cat') {
                ritualScenes.summonCat(spot, pounce.catches);
                return;
            }
            councilBeam.explode(spot);
            gameSfx.harvesterCue('boom');
            ritual.misfire(pounce.catches, outcome);
            if (outcome === 'dog') visitors.spawn(spot);
        },
        onArrival() { catTips.hide(); },
        onTruceEnd() { endPanic(rats); },
        onVictory() {
            farm.markVictory();
            for (const coat of ['green', 'nebula', 'comet']) {
                if (unlockCoat(coat)) break;
            }
            if (playMode === 'zen') {
                guild.event('ufo');
                pounce.score = huntSession.noteHarvesterVictory();
                pounce.syncScoreLabel();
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
        onRatAbducted(rat) {
            if (!rat || rat.isConsumed) return;
            if (pounce.targetRat === rat && pounce.isActive()) pounce.abortToIdle();
            const kind = rat.kind;
            const index = rats.indexOf(rat);
            if (index >= 0) rats.splice(index, 1);
            rat.dispose();
            // Hunt counts missing rats as catches. Always replace alien victims.
            if (huntSession.isEnded()) return;
            spawnReplacementRat(scene, rats, kind, player.container.position);
            rebindPouncerGuards(kind);
        }
    });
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
        openMinigamePanel(pawlMenu);
        if(won)gameMusic.playVictory();
        else gameMusic.stopCaves();
        const titles=noteHunt(result,game),prize=PAWL_PRIZES[pawlPrize%3];
        if(won&&!zen)reputation('win',{room:'lab'});
        if(zen && won){
            guild.event('win',{room:'lab'});
            pawlPrize++;
            if(prize==='ritual')ritual.postpone(RITUAL_DELAY);
            else ufo.sabotage(prize);
        }
        pawlMenu.show(result,game,{titles,onContinue:zen ? ()=>{
            resumeMinigame();
            gameMusic.stopVictory();
            backyard.leave(won,true,'xeno.exit.'+(won ? prize : 'lost'));
        } : null});
    }

    const fightMenu=fightPanel();
    function playFight(){
        enterMinigame('fight');
        return backyard.startFight();
    }
    function showFightOffer(fight){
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
        openMinigamePanel(fightMenu);
        if(result==='won'||result==='champion')wonRoom('fight');
        if(result==='lost')gameMusic.playLose();
        else gameMusic.playVictory();
        const awards=fightAwards(fight),titles=[...fight.earned];
        if(awards.headband && unlockHat('headband',{silent:true}))titles.push(t('hat.headband'));
        if(awards.belt && unlockHat('belt',{silent:true}))titles.push(t('hat.belt'));
        if(awards.scarred && unlockCoat('scarred',{silent:true}))titles.push(t('coat.scarred'));
        noteFight(result);
        const zen=playMode==='zen';
        if(zen){
            pounce.score=huntSession.addHeistMarks(PURSE[result]);
            pounce.syncScoreLabel();
        }
        fightMenu.show(result,fight,{titles,zen,
            again:zen ? ()=>{
                resumeMinigame();
                gameMusic.stopVictory();
                backyard.leave(result!=='lost',true,result==='lost'?'fight.exitLost':'fight.exitWon');
            } : playFight,
            leave:returnToMenu});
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
        openMinigamePanel(ratshotMenu);
        const won=result==='won',zen=playMode==='zen',titles=noteRatshot(result,game),marks=zen?Math.max(0,shotMarks(result,game.elite)-(game.paid??0)):0;
        // The first tank decides the run. Going deeper is for the fun of it and cannot lose the prize.
        if(won&&game.floor===1)wonRoom('ratshot');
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
        ratshotMenu.show(result,game,{titles,zen,marks,
            again:zen ? ()=>{
                resumeMinigame();
                gameMusic.stopVictory();
                backyard.leave(beaten,true,beaten?'ratshot.exitWon':'ratshot.exitLost');
            } : playRatshot,
            deeper:won ? ()=>{
                resumeMinigame();
                gameMusic.stopVictory();
                backyard.ratshot.deeper();
            } : null,
            leave:returnToMenu});
    }
    function wonRoom(room){
        if(playMode==='zen')guild.event('win',{room});
        else reputation('win',{room});
    }
    function showHeistPanel(result,game){
        openMinigamePanel(heistMenu);
        if(result){
            if(result==='won')gameMusic.playVictory();
            else gameMusic.stopCaves();
            game.rewards=noteHeist(result,game);
            const {titles,streak}=game.rewards;
            if(game.firstDelivery)titles.unshift(game.firstDelivery);
            if(result==='won' && game.bank===4 && unlockHat('thief',{silent:true}))titles.push(t('hat.thief'));
            if(streak===3 && unlockCoat('midnight',{silent:true}))titles.push(t('coat.midnight'));
        }
        if(playMode==='zen'){
            if(result==='won')guild.event('win',{room:'heist',bank:game.bank,alarm:game.alarm});
            const marks=heistMarks(result,game.bank);
            pounce.score=huntSession.addHeistMarks(marks);
            pounce.syncScoreLabel();
            heistMenu.show(result,game,marks,()=>{
                resumeMinigame();
                gameMusic.stopVictory();
                backyard.leave(result==='won');
            });
        }else{
            if(result==='won')reputation('win',{room:'heist'});
            heistMenu.show(result,game);
        }
    }
    const backyard = createBackyard({renderer,scene,player,rats,camera,look,environment,powerups,treeClimb,pounce,say,garden:ufo.garden,onHeistEnd:showHeistPanel,
        casinoHooks:{
            band:gameMusic.band,
            open:openMinigamePanel,resume:resumeMinigame,
            eligible:()=>dayNight.nightAmount()>.5 && huntSession.wallet.pocket>=1000,
            exchange(amount){
                pounce.score=huntSession.wallet.exchange(amount);
                pounce.syncScoreLabel();
            },
            finish(chips){
                if(playMode!=='zen'){if(chips>1000)reputation('win',{room:'casino',profit:chips-1000});returnToMenu();return;}
                if(chips>1000)guild.event('win',{room:'casino',profit:chips-1000});
                if(chips!==null)this.exchange(chips);
                resumeMinigame();
                backyard.leave(chips>=1000,true,chips===null?'cellar.backYard':chips?'casino.paid':'casino.broke');
            }
        },
        onFightOffer:showFightOffer,onFightWin:()=>gameMusic.playVictory(),onFightEnd:showFightResult,onXenoEnd:showPawlResult,onShotOffer:showRatshotOffer,onShotEnd:showRatshotResult});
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
    treeClimb.yieldTo = () => !training.active && phase === 'playing' && !settings.isOpen &&
        (openHome(true) || backyard.enter() || portal.tryInteract());

    look.touched = 0;

    function applyLook(dx, dy, sensitivity) {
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
        return !player.underground && phase === 'playing' && !settings.isOpen && leaveZenEl.hidden && !huntSession.isEnded()
            && !pounce.isActive() && !dogCatch.isActive() && (ufo.boss || player.lunarLeft > 0)
            && !player.controlsBlocked && !player.isStunned && !player.isRecovering && !player.isLocked;
    }
    function hop() {
        if (!canHop() || player.jumpLeft > 0) return;
        player.jumpLeft = player.hopDuration = player.lunarLeft ? 0.95 : 0.64;
        gameSfx.playJump();
    }
    window.addEventListener('keydown', event => {
        if(wake&&!event.repeat&&matchesBind('skill',event)){
            event.preventDefault();wake.skip();return;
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
        if (backyard.xeno) {
            backyard.xeno.applyPad(pad);
            if (pad.just.start) settings.setOpen(true);
            return;
        }
        if (pad.just.a) {
            if (canHop()) hop();
            else if (!pounce.submitSkill()) dogCatch.submitSkill();
        }
        if(pad.just.back&&openJournal())return;
        if (pad.just.x) pounce.requestPounce();
        if (pad.just.y) treeClimb.requestUse();
        if (pad.just.start && !dogCatch.isActive()) settings.setOpen(true);
    }

    const touchControls = createTouchControls({
        player,
        canvas: renderer.domElement,
        onLook: (dx, dy) => applyLook(dx, dy, 0.0052),
        onPounce: () => training.active ? training.pounce() : backyard.fight ? backyard.fight.pounce() : backyard.xeno ? backyard.xeno.toss() : backyard.ratshot ? backyard.ratshot.pounce() : pounce.requestPounce(),
        onClimb: () => treeClimb.requestUse(),
        onSkill: () => {
            if (training.active) return training.skill();
            if (backyard.fight) return backyard.fight.dodge();
            if (backyard.xeno) return backyard.xeno.cloak();
            if (backyard.ratshot) return backyard.ratshot.dodge();
            if (canHop()) return hop();
            if (pounce.submitSkill()) return;
            dogCatch.submitSkill();
        },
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
                hop: canHop(),
                fight: !!backyard.fight || !!backyard.ratshot,
                shot: !!backyard.ratshot,
                hunt: !!backyard.xeno,
                checking: !!backyard.xeno?.checking,
                showSkill: canHop() || ((!!backyard.fight || !!backyard.xeno || !!backyard.ratshot) && inPlay) || !settings.isOpen && !huntSession.isEnded() && (pounce.state === 'qte' || dogCatch.state === 'qte'),
                pounceReady: inPlay && (backyard.fight ? backyard.fight.canPounce : backyard.xeno ? backyard.xeno.canToss : backyard.ratshot ? backyard.ratshot.canPounce : !pounce.promptEl.hidden),
                climbReady: inPlay && (home.near || backyard.near || !treeClimb.promptEl.hidden),
                burrow: backyard.near,
                perched: player.isTreePerched
            };
        }
    });

    window.addEventListener('keydown', (event) => {
        if (event.code === 'Escape' && phase === 'cutscene' && !event.repeat) {
            event.preventDefault();
            if(wake)wake.skip();
            else if (ritualScenes.active) ritualScenes.skip();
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
    let idleTime = 1;

    function animate(time) {
        clock.update(time);
        if (player.catModel?.userData.alchemy) animateAlchemy(player.catModel,time*.001);
        const wallDelta = clock.getDelta();
        const delta = Math.min(wallDelta, 0.05);
        // The field journal lies on top of Casa Gato and keeps the controller to itself.
        const reading=fieldJournal.isOpen, input=pollGamepad();
        if(reading)fieldJournal.frame(input,delta);
        const pad=reading?{...input,connected:false,just:{},held:{}}:input;
        fieldJournal.tick(delta,phase!=='playing'||settings.isOpen);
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
            backyard.cellarFrame(0,renderer);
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
                    else if (ritualScenes.active) ritualScenes.skip();
                    else portal.skip();
                }
            } else if (settings.isOpen) {
                clearGamepadMove();
                if (ratshotMenu.reading) ratshotMenu.update(pad,delta);
                else settings.applyGamepad(pad, delta);
            } else if (phase === 'playing') {
                applyPlayGamepad(pad, delta);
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
        if (player.underground) {
            gameSfx.syncScoutWhistles(rats,true);
            void gameMusic.update(delta,{phase,player,paused,night:1,cave:true,caveChase:backyard.caveChase});
            if (!paused && !['heist','fight','lab','casino','ratshot'].includes(playMode)) huntSession.update(wallDelta);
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
        void gameMusic.update(delta, {
            phase, player, dog: visitors.threat || (dogIsPresent(dog) ? dog : null), dogCatch, paused, boss: paused ? null : ufo.boss,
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
                    player.update(delta, bushes, look.yaw, puddles, trees, ufo.garden.props);
                    if(playMode==='zen'&&!player.underground){
                        if(!player.leapActive)home.collide(oldX,oldZ);
                        const moved=Math.hypot(player.container.position.x-oldX,player.container.position.z-oldZ);
                        guild.tick(Math.min(wallDelta,1),night>.5,player.isRunning&&!player.isLocked&&moved<=delta*30?moved:0);
                    }
                    dayNight.syncCatLight();
                    gameSfx.tickEnvironment({ player, dog: visitors.threat || (dogIsPresent(dog) ? dog : null), sleeper: naps.sleeper, lookYaw: look.yaw, delta, phase, rats });
                    treeClimb.update(delta);
                    if (player.confuseLookDrift) {
                        look.yaw += player.confuseLookDrift * delta * 2.4;
                    }
                    soundVisual.update(player, delta);
                    staminaVisual.update(player);
                    staminaValue.textContent = `${Math.ceil(player.stamina)} / ${player.staminaMax}`;
                    if (!player.isAbducted) pounce.update(delta, look.yaw);
                    backyard.update(delta, playMode === 'zen',
                        !ufo.isActive() && !ufo.ritualProgress && !pounce.isActive() && !dogCatch.isActive() &&
                        !player.isAbducted && !player.isStunned && !player.isRecovering &&
                        !treeClimb.isActive() && !player.leapActive, ufo.garden.props);
                    if(playMode==='zen')home.track(!player.underground && !player.isLocked && !pounce.isActive() && !dogCatch.isActive() &&
                        !ufo.isActive() && !player.isStunned && !player.isRecovering && !treeClimb.isActive() &&
                        !player.leapActive && !player.isAbducted,look.yaw,delta,theft);
                    if(!paused)updateTheft(delta);
                    if(!paused)yardWatch.update(delta,{camera,cat:player.container.position,rats,thief:theft?.rat,circle:ritual.current?.center,
                        dog:dogIsPresent(dog)?dog:null,shadows:visitors.extras,scarecrow:farm.scarecrow,ufo:ufo.isActive()});
                    eatVfx.update(delta);
                    catVfx.update(delta);
                    puddleWaves.update(delta, player, rats);
                    bushVignette.update(player, delta, phase === 'playing' && !settings.isOpen);
                    bushCoverDebug?.update();
                    catTips.update(delta, !!ufo.boss || pounce.isActive() || dogCatch.isActive());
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
                    updateRatConversations(rats, delta, visibleCat, huntSession.wallet.active?guild.rank():0);
                    if (phase === 'playing' && playMode === 'zen' && player.isDeployed) {
                        const chanting=ritual.current?.started && !ufo.ritualBlocked;
                        council = ritual.update(delta, {
                            rats, catches: pounce.catches, cat: player.container.position, visible: !!visibleCat,
                            world: environment, props: ufo.garden.props, progress: ufo.ritualProgress,
                            blocked: ufo.ritualBlocked,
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
                            if (phase === 'playing') updateNaps(delta, night);
                            dog.update(delta, player, rats);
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
                    gathering: !!ritual.current,
                    canEscape: !pounce.isActive() && !dogCatch.isActive() && !player.isStunned && !player.isRecovering
                });
            }
            if (!ritualScenes.active && ritual.current && (phase !== 'playing' || huntSession.isEnded() || ufo.ritualBlocked)) {
                ritual.reset(0);
                council = null;
            }
            if (!ritualScenes.active) councilBeam.update(ufo.ritualProgress > 0 ? council : null, delta, ufo.ritualProgress);
            gameSfx.ritualHum(council, ufo.ritualProgress, delta);
            if (phase === 'playing' && !huntSession.isEnded() && !player.isAbducted && !ufo.boss && dog.state !== 'sheltering' && !visitors.meeting && (dogIsPresent(dog) || visitors.extras.length)) dogCatch.update(delta, visitors.extras);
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
