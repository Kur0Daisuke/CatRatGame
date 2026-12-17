import * as THREE from 'three';
import { Entity } from '../core/entity.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { clampPositionToArena, resolveSphereOverlapXZ, applyTerrainPose, nudgePointFromArenaEdge } from '../core/collision.js';
import { PLAY_RADIUS, YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { moveRatOnGround, steerEscape } from './ratMovement.js';
import { claimSleepBush, ratNight, releaseSleepBush } from './ratNight.js';
import { syncPouncerGuardAnchor } from './ratSpawn.js';
import { createAvoidDebugGroup, syncAvoidSpotDebug, disposeAvoidDebug } from './ratAvoidDebug.js';
import {
    interruptRatConversation,
    RAT_KIND_DEBUG_COLOR
} from './ratConversation.js';
import { releaseAfterMiss, breakawaySpeed } from './ratRoast.js';
import {
    tryStartScoutInvestigation,
    updateRatInvestigation
} from './ratInvestigation.js';
import { updateScoutEscort } from './ratCouncilResponse.js';
import { debugSettings } from '../core/debugSettings.js';
import { gameSfx } from '../systems/gameSfx.js';
import { paintJaggedSpeech } from '../ui/jaggedSpeech.js';
import { speakerNearCat, SPEECH_RENDER_ORDER } from '../ui/speechBubble.js';
import {
    createFleeBolts,
    DUMB_BOLT_MUL,
    DUMB_BOLT_SECONDS,
    fleeBoltLine,
    jukedFleeDir,
    rollFleeStyle,
    tryFakeStupidity
} from './ratFlee.js';

let sleepZTexture = null;

function getSleepZTexture() {
    if (sleepZTexture) return sleepZTexture;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#f7f4ea';
    ctx.font = '700 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Z', 32, 34);
    sleepZTexture = new THREE.CanvasTexture(canvas);
    sleepZTexture.colorSpace = THREE.SRGBColorSpace;
    sleepZTexture.needsUpdate = true;
    return sleepZTexture;
}

function makeSleepZs() {
    const group = new THREE.Group();
    group.visible = false;
    const map = getSleepZTexture();
    const sprites = [];
    for (let i = 0; i < 3; i++) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map,
            transparent: true,
            depthWrite: false,
            opacity: 0
        }));
        sprite.renderOrder = SPEECH_RENDER_ORDER;
        group.add(sprite);
        sprites.push(sprite);
    }
    return { group, sprites };
}
import { isPointInVisionCone, createVisionConeHelper } from './ratVision.js';
import { getRatKindConfig } from './ratConfig.js';
import {
    createAvoidanceList,
    alertRatsNearPouncer,
    steerDestinationFromAvoidance,
    pruneAvoidSpots
} from './ratIntel.js';
import { senseCat, threatLevelFromSenses, shouldFleeNow, shouldPouncerBreakCatAim } from './ratDetection.js';
import {
    startScoutWarning,
    startWhistle,
    updateWhistle,
    cancelWhistle,
    updateScoutWarning,
    handleScoutIntel as runScoutIntel
} from './ratScout.js';
import {
    beginPouncerEngage,
    updatePouncerEngage as runPouncerEngage,
    updatePouncerEscort,
    updatePouncerSearch,
    canPouncerEngage,
    cancelPouncerEngage
} from './ratPouncer.js';

const RAT_MODELS = {
    dumb: '/models/rat-dumb.glb',
    scout: '/models/rat-scout.glb',
    pouncer: '/models/rat-pouncer.glb'
};

const ratTemplateLoads = new Map();
const speechTextureCache = new Map();
const modelAttachQueue = [];
let modelAttachScheduled = false;

function ratTemplate(kind) {
    let pending = ratTemplateLoads.get(kind);
    if (!pending) {
        pending = new GLTFLoader().loadAsync(RAT_MODELS[kind]).then((gltf) => {
            gltf.scene.traverse((child) => {
                if (child.isMesh) child.castShadow = true;
            });
            return gltf.scene;
        });
        ratTemplateLoads.set(kind, pending);
    }
    return pending;
}

function speechTexture(text, color) {
    const key = `${color}\n${text}`;
    const cached = speechTextureCache.get(key);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    paintJaggedSpeech(canvas, text, color, { tail: 'bottom' });
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    speechTextureCache.set(key, texture);
    return texture;
}

function scheduleModelAttach(attach) {
    modelAttachQueue.push(attach);
    if (modelAttachScheduled) return;
    modelAttachScheduled = true;
    requestAnimationFrame(runModelAttachQueue);
}

function runModelAttachQueue() {
    const batch = 5;
    for (let i = 0; i < batch && modelAttachQueue.length; i++) {
        modelAttachQueue.shift()();
    }
    if (modelAttachQueue.length) {
        requestAnimationFrame(runModelAttachQueue);
        return;
    }
    modelAttachScheduled = false;
}

for (const kind of Object.keys(RAT_MODELS)) {
    void ratTemplate(kind).catch((error) => console.error(`Failed to load rat model (${kind}):`, error));
}

const POUNCER_STAY_RADIUS = 3.35;

export class Rat {
    constructor(scene, kind = 'dumb', index = 0) {
        this.scene = scene;
        this.kind = RAT_MODELS[kind] ? kind : 'dumb';
        this.kindConfig = getRatKindConfig(this.kind);
        this.ratModel = null;

        this.visionSphere = new THREE.Sphere();
        this.collisionSphere = new THREE.Sphere();
        this.visionRange = this.kindConfig.visionRange;
        this.visionHalfAngleDeg = this.kindConfig.visionHalfAngleDeg;
        this.isAlerted = false;
        this.alertCooldown = 0;
        this.debugVisionCone = null;
        this.threatMeter = 0;
        this.avoidSpots = createAvoidanceList();
        this.avoidDebugMarkers = [];
        this.avoidDebugGroup = createAvoidDebugGroup(scene);
        this.avoidDebugSyncTimer = Math.random() * 0.1;
        this.pouncerGuardCheckTimer = Math.random() * 0.8;
        this.informedByScout = null;
        this.worldTime = 0;
        this.fakeRolled = false;
        this.fakeDashUntil = 0;
        this.hasWhistle = this.kind === 'scout' && Math.random() < this.kindConfig.whistleChance;
        this.whistleReadyAt = 0;
        this.scoutBroadcastTimer = 0;
        this.pouncerAlarmCooldown = 0;
        this.guardClusterCenter = null;
        this.guardDumbRat = null;
        this.getAllRats = () => [];
        this.headingYaw = Math.random() * Math.PI * 2;
        this.isInvestigating = false;
        this.investigatePoint = null;
        this.investigatePartner = null;
        this.investigateTimer = 0;
        this.investigateChatted = false;
        this.unpounceableUntil = 0;
        this.escapeSide = Math.random() < 0.5 ? -1 : 1;
        this.isEscorting = false;
        this.escortPartner = null;
        this.escortTimer = 0;
        this.isBeingEscorted = false;
        this.escortLeader = null;

        const kindColor = RAT_KIND_DEBUG_COLOR[this.kind] ?? RAT_KIND_DEBUG_COLOR.dumb;
        this.debugVisionSphere = null;
        this.guessMesh = null;
        this.debugTargetMesh = null;
        this.debugKindRing = null;
        this.debugKindPole = null;
        this.debugVisionCone = null;
        this._debugVisionBaseRadius = 2.5;
        this._debugKindColor = kindColor;

        this.guessedPosition = new THREE.Vector3(0, 0, 0);
        if (import.meta.env.DEV) {
            const debugVisionGeo = new THREE.SphereGeometry(2.5, 16, 16);
            const debugVisionMat = new THREE.MeshBasicMaterial({
                color: kindColor,
                wireframe: true,
                transparent: true,
                opacity: 0.42,
                depthWrite: false
            });
            this.debugVisionSphere = new THREE.Mesh(debugVisionGeo, debugVisionMat);
            this.debugVisionSphere.visible = debugSettings.showWireframes;
            this.scene.add(this.debugVisionSphere);

            const debugGuessGeo = new THREE.SphereGeometry(0.3, 8, 8);
            const debugGuessMat = new THREE.MeshBasicMaterial({ color: 0xffff00, wireframe: true });
            this.guessMesh = new THREE.Mesh(debugGuessGeo, debugGuessMat);
            this.guessMesh.visible = debugSettings.showWireframes;
            this.scene.add(this.guessMesh);
        }

        this.state = 'IDLE';
        this.sleepsAtNight = this.kind === 'dumb'
            ? Math.random() < 0.55
            : this.kind === 'scout' && Math.random() < 0.22;
        this.isSleeping = false;
        this.sleepBush = null;
        this.sleepBreath = Math.random() * Math.PI * 2;
        this.sleepZs = this.sleepsAtNight ? makeSleepZs() : null;
        this.idleTimer = 0;
        this.idleDuration = 2.0;
        this.targetDestination = new THREE.Vector3();
        this.listenTimer = 0;
        this.listenScanPhase = 0;
        this.turnTimer = 0;
        this.scanYaw = Math.random() * Math.PI * 2;

        if (import.meta.env.DEV) {
            const debugTargetGeo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
            const debugTargetMat = new THREE.MeshBasicMaterial({ color: 0xff00ff, wireframe: true });
            this.debugTargetMesh = new THREE.Mesh(debugTargetGeo, debugTargetMat);
            this.debugTargetMesh.visible = debugSettings.showWireframes;
            this.scene.add(this.debugTargetMesh);
        }

        this.ratSpeed = this.kindConfig.wanderSpeed;
        this.nearbyRats = [];
        this.isSpeaking = false;
        this.chatBubbleSprite = null;
        this.chatTimeout = null;
        this.groupUpdateTimer = Math.random();
        this.groupRadius = 6.5;
        this.groupUpdateInterval = 0.45;

        const bubbleColors = ['#ff5733', '#33ff57', '#3357ff', '#f3ff33', '#ff33f3', '#33fff3', '#ff9133'];
        this.chatColor = bubbleColors[Math.floor(Math.random() * bubbleColors.length)];

        this.conversationTopics = [
            'Squeak squeak!',
            'Nibble nibble...',
            'Too bright out here...'
        ];
        this.alertTopic = "Quiet! Someone's moving.";
        this.panicTopic = 'OH MY GODD';
        this.scoutTopic = 'Cat that way!';
        this.pouncerTopic = 'Your move, cat.';

        this.modelRequest = 0;

        this._worldPosition = new THREE.Vector3();
        this.ratContainer = new THREE.Group();
        const spawnAngle = index * 2.39996 + (index % 3) * 0.7;
        const spawnRadius = 10 + (index % 6) * 2.8;
        this.ratContainer.position.set(
            YARD_CENTER_X + Math.cos(spawnAngle) * spawnRadius,
            0,
            YARD_CENTER_Z + Math.sin(spawnAngle) * spawnRadius
        );

        this.scene.add(this.ratContainer);
        if (this.sleepZs) this.ratContainer.add(this.sleepZs.group);

        if (import.meta.env.DEV) {
            const ringGeo = new THREE.RingGeometry(0.32, 0.52, 14);
            const ringMat = new THREE.MeshBasicMaterial({
                color: this._debugKindColor,
                wireframe: true,
                transparent: true,
                opacity: 0.95,
                side: THREE.DoubleSide,
                depthWrite: false
            });
            this.debugKindRing = new THREE.Mesh(ringGeo, ringMat);
            this.debugKindRing.rotation.x = -Math.PI / 2;
            this.debugKindRing.position.y = 0.06;
            this.debugKindRing.visible = debugSettings.showWireframes;
            this.ratContainer.add(this.debugKindRing);

            const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6);
            const poleMat = new THREE.MeshBasicMaterial({
                color: this._debugKindColor,
                wireframe: true,
                transparent: true,
                opacity: 0.85
            });
            this.debugKindPole = new THREE.Mesh(poleGeo, poleMat);
            this.debugKindPole.position.y = 0.35;
            this.debugKindPole.visible = debugSettings.showWireframes;
            this.ratContainer.add(this.debugKindPole);
        }

        this.targetQuaternion = new THREE.Quaternion();
        this.tempMatrix = new THREE.Matrix4();
        this.turnSlerpSpeed = 0.14;

        this.escapeTimer = 0;
        this.escapeDelay = this.kindConfig.fleeDelay;
        this.escapeDuration = this.kindConfig.fleeDuration;
        this.isEscaping = false;
        this.isEngaging = false;
        this.engageTimer = 0;
        this.pouncerJumpPhase = 'none';
        this.leapTimer = 0;
        this.pouncerEngageCooldown = 0;
        this.pouncerCatchWindow = 0;
        this.pouncerHunter = false;
        this.pouncerEscortChat = 2;
        this.pouncerCircleSign = 1;
        this.isWarning = false;
        this.warningTimer = 0;
        this.warningBroadcastTimer = 0;
        this.warnTargetRat = null;
        this.scoutHearBroadcastTimer = 0;
        this.hearHoldTimer = 0;
        this._wasHearingCat = false;
        this.currentEscapeDir = new THREE.Vector3();
        this.fleeBaseDir = new THREE.Vector3(0, 0, 1);
        this.fleeJuke = false;
        this.fleeBolt = false;
        this.fleeBolts = createFleeBolts(this.scene);
        this.fleeBoltCooldown = 0;
        this.lastFleePos = new THREE.Vector3();
        this.encounterTime = 0;
        this.hasStunnedCat = false;
        this.conversationId = null;
        this.conversationSlot = 0;

        this.isPinned = false;
        this.isAbducted = false;
        this.wizardHold = 0;
        this.isConsumed = false;
        this.flipProgress = 0;
        this.isFlipping = false;
        this.consumeProgress = 0;

        this.loadModel();
    }

    loadModel() {
        const request = ++this.modelRequest;
        const kind = this.kind;
        this.modelReady = new Promise((resolve) => {
        ratTemplate(kind).then((template) => {
            scheduleModelAttach(() => {
                if (request !== this.modelRequest || this.isConsumed || !this.ratContainer) {
                    resolve();
                    return;
                }
                const model = cloneSkinned(template);
                model.position.set(0, 0.1, 0);
                model.rotation.y = Math.PI;
                model.scale.set(0.15, 0.15, 0.15);
                this.ratModel = model;
                this.visionSphere.radius = this.visionRange;
                this.collisionSphere.radius = 0.35;
                this.visionSphere.center.copy(this.ratContainer.position);
                this.collisionSphere.center.copy(this.ratContainer.position);
                this.ratContainer.add(model);

                if (import.meta.env.DEV) {
                    const coneMat = new THREE.MeshBasicMaterial({
                        color: RAT_KIND_DEBUG_COLOR[this.kind] ?? RAT_KIND_DEBUG_COLOR.dumb,
                        wireframe: true,
                        transparent: true,
                        opacity: 0.38,
                        depthWrite: false
                    });
                    this.debugVisionCone = createVisionConeHelper(
                        this.visionRange,
                        this.visionHalfAngleDeg,
                        coneMat
                    );
                    this.debugVisionCone.visible = debugSettings.showWireframes;
                    this.ratContainer.add(this.debugVisionCone);
                }

                Entity.appendEntity('entity', this, 2);
                resolve();
            });
        }).catch((error) => {
            console.error(`Failed to load rat model (${kind}):`, error);
            resolve();
        });
        });
    }

    setDebugVisible(visible) {
        if (this.debugVisionSphere) this.debugVisionSphere.visible = visible;
        if (this.debugVisionCone) this.debugVisionCone.visible = visible;
        if (this.guessMesh) this.guessMesh.visible = visible;
        if (this.debugTargetMesh) this.debugTargetMesh.visible = visible;
        if (this.avoidDebugGroup) this.avoidDebugGroup.visible = visible;
        if (this.debugKindRing) this.debugKindRing.visible = visible;
        if (this.debugKindPole) this.debugKindPole.visible = visible;
    }

    receiveNeighborAlarm(catPos, distFromPouncer, now) {
        const cfg = this.kindConfig;
        const urgency = 1 - distFromPouncer / (cfg.notifyRadius ?? 7);
        let bump = 0.4 + urgency * 0.45;
        if (this.kind === 'dumb') bump *= 0.45;
        this.threatMeter = Math.max(this.threatMeter, bump);
        this.markAlerted(2.5);
        pruneAvoidSpots(this.avoidSpots, now);
    }

    interruptForSoundCheck() {
        if (this.state === 'WALKING' || this.state === 'TURNING' || this.state === 'IDLE') {
            this.state = 'LISTENING';
            this.listenTimer = 0;
        }
    }

    isCheckingSurroundings(senses) {
        const cfg = this.kindConfig;
        if (!senses.canHear && this.hearHoldTimer <= 0) return false;
        return this.listenTimer < cfg.minSurroundingsCheck || this.hearHoldTimer > 0;
    }

    updateSoundReaction(delta, senses, catCenter, ratPos) {
        const cfg = this.kindConfig;
        const hearing = senses.canHear || this.hearHoldTimer > 0;

        if (senses.canHear) {
            this.hearHoldTimer = 0.65;
            this.updateGuessPosition(catCenter, this.visionSphere.center, senses.perceivedDecibels);
            if (!this._wasHearingCat) {
                this._wasHearingCat = true;
                this.interruptForSoundCheck();
            }
        } else {
            this._wasHearingCat = false;
            this.hearHoldTimer = Math.max(0, this.hearHoldTimer - delta);
        }

        if (!hearing) return false;

        this.listenScanPhase += delta * cfg.listenSweepSpeed;
        this.listenTimer += delta;

        const turn =
            this.kind === 'dumb'
                ? cfg.turnSpeed * 0.75
                : this.kind === 'scout'
                  ? cfg.turnSpeed * 1.35
                  : cfg.turnSpeed * 1.15;
        this.lookAtHeardSound(ratPos, turn);
        this.sweepWhileListening(ratPos, delta, cfg);

        if (Math.random() < 0.0025) this.showChatBubble(this.alertTopic);
        return this.isCheckingSurroundings(senses);
    }

    sweepWhileListening(ratPos, delta, cfg) {
        const sweep = Math.sin(this.listenScanPhase) * THREE.MathUtils.degToRad(28);
        const look = this.guessedPosition.clone();
        look.y = ratPos.y;
        const offset = new THREE.Vector3(Math.sin(sweep) * 2, 0, Math.cos(sweep) * 2);
        look.add(offset);
        this.rotateTowards(look, cfg.turnSpeed * 0.85);
    }

    updateScoutSearch(delta, senses, catCenter) {
        if (this.kind !== 'scout' || this.isEscaping || this.isEngaging) return;

        if (senses.canSee) {
            this.rotateTowards(catCenter, this.kindConfig.turnSpeed * 1.5);
            return;
        }

        if (senses.bushHidden) return;

        this.scanYaw += delta * this.kindConfig.scanTurnSpeed * 2.8;
        const look = this.ratContainer.position.clone();
        look.x += Math.sin(this.scanYaw) * 2.2;
        look.z += Math.cos(this.scanYaw) * 2.2;
        this.rotateTowards(look, this.kindConfig.scanTurnSpeed * 1.15);
    }

    markAlerted(duration = 2.5) {
        this.isAlerted = true;
        this.alertCooldown = duration;
    }

    updateGuessPosition(catCenter, ratCenter, perceivedDb = 50) {
        const cfg = this.kindConfig;
        const distance = catCenter.distanceTo(ratCenter);
        const error =
            (12 * (1 - Math.min(perceivedDb / 75, 1)) + distance * 0.08) * cfg.guessErrorMult;
        const guessedX = catCenter.x + (Math.random() - 0.5) * error;
        const guessedZ = catCenter.z + (Math.random() - 0.5) * error;

        this.guessedPosition.set(guessedX, 0, guessedZ);
        if (this.guessMesh) this.guessMesh.position.set(guessedX, 0.2, guessedZ);
    }

    rotateTowards(targetPos, customSpeed = null, delta = 0.016) {
        const ratPos = this.ratContainer.position;
        const dx = targetPos.x - ratPos.x;
        const dz = targetPos.z - ratPos.z;
        if (dx * dx + dz * dz > 1e-6) {
            const targetYaw = Math.atan2(dx, dz);
            let yawDelta = targetYaw - this.headingYaw;
            while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
            while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
            const base = this.isEscaping ? cfgTurnEscape(this) : this.kindConfig.turnSpeed;
            const turnRate = customSpeed !== null ? customSpeed : base;
            this.headingYaw += yawDelta * Math.min(1, turnRate * 3.5);
        }
    }

    lookAtHeardSound(ratPos, turnSpeed) {
        const target = this.guessedPosition.clone();
        target.y = ratPos.y;

        const toSound = new THREE.Vector3().subVectors(target, ratPos);
        toSound.y = 0;
        if (toSound.lengthSq() > 0.02) {
            toSound.normalize();
            const wiggle = Math.sin(this.listenScanPhase) * THREE.MathUtils.degToRad(16);
            toSound.applyAxisAngle(new THREE.Vector3(0, 1, 0), wiggle);
            target.copy(ratPos).add(toSound);
        }

        this.rotateTowards(target, turnSpeed);
    }

    beginFlee(catPos, reason = 'panic') {
        if (this.isEscaping || this.isEngaging) return;
        if (this.isBeingEscorted || this.isEscorting) return;
        if (
            this.kind === 'scout' &&
            reason === 'sight' &&
            !this.isInvestigating
        ) {
            const roster = this.getAllRats();
            if (tryStartScoutInvestigation(this, catPos, roster.length ? roster : [])) {
                return;
            }
        }
        interruptRatConversation(this);
        cancelWhistle(this);
        this.isWarning = false;
        this.warnTargetRat = null;
        this.warnsDog = false;
        this.isEscaping = true;
        this.escapeTimer = 0;
        this.state = 'ESCAPING';
        this.isSpeaking = true;
        this.markAlerted(4);
        this.encounterTime += 1;

        const cfg = this.kindConfig;
        const ratPos = this.ratContainer.position;
        const baseDirAway = new THREE.Vector3().subVectors(ratPos, catPos);
        baseDirAway.y = 0;
        if (baseDirAway.lengthSq() < 0.01) {
            baseDirAway.set(Math.random() - 0.5, 0, Math.random() - 0.5);
        }
        baseDirAway.normalize();

        if (this.kind === 'dumb') {
            const wrong =
                (Math.random() - 0.5) * cfg.directionErrorRad +
                (Math.random() < 0.35 ? Math.PI * 0.5 : 0);
            this.currentEscapeDir.copy(baseDirAway).applyAxisAngle(new THREE.Vector3(0, 1, 0), wrong);
            this.escapeDelay = cfg.fleeDelay + Math.random() * 0.35;
            this.showChatBubble(this.panicTopic);
        } else if (this.kind === 'scout') {
            const jitter = (Math.random() - 0.5) * 0.45;
            this.currentEscapeDir.copy(baseDirAway).applyAxisAngle(new THREE.Vector3(0, 1, 0), jitter);
            this.escapeDelay = cfg.fleeDelay;
            this.showChatBubble(reason === 'sight' ? this.scoutTopic : this.panicTopic);
        } else {
            this.currentEscapeDir.copy(baseDirAway);
            this.escapeDelay = cfg.fleeDelay;
            this.showChatBubble(reason === 'panic' ? 'Fine — backing off.' : this.pouncerTopic);
        }

        this.escapeDuration =
            this.kind === 'pouncer'
                ? (cfg.braveRetreatDuration ?? cfg.fleeDuration ?? 1.35)
                : cfg.fleeDuration;
        this.ratSpeed = cfg.fleeSpeed;
        this.fleeBaseDir.copy(this.currentEscapeDir);
        const style = rollFleeStyle(this.kind);
        this.fleeJuke = style.juke;
        this.fleeBolt = style.bolt;
        this.fleeBoltCooldown = 0;
        this.lastFleePos.copy(ratPos);
        if (this.fleeBolt) {
            this.escapeDelay = 0.08;
            this.escapeDuration = Math.min(this.escapeDuration, DUMB_BOLT_SECONDS);
            this.showChatBubble(fleeBoltLine());
        }
    }

    handlePouncerAlarm(senses, catCenter, now) {
        if (this.kind !== 'pouncer' || this.pouncerAlarmCooldown > 0) return;
        if (senses.bushHidden) return;
        const detected =
            senses.canSee ||
            (senses.canHear && senses.perceivedDecibels >= this.kindConfig.alertHearingDb);
        if (!detected) return;

        alertRatsNearPouncer(this, catCenter, this.kindConfig.avoidSpotTtl ?? 18, now);
        this.pouncerAlarmCooldown = this.kindConfig.alarmCooldown;
    }

    pickRandomDestination(now) {
        if (this.kind === 'pouncer' && this.guardDumbRat) {
            syncPouncerGuardAnchor(this);
        }

        let radius = 2.5 + Math.random() * 3.5;
        if (this.kind === 'pouncer' && this.guardClusterCenter) {
            radius *= 0.55;
        }
        const angle = Math.random() * Math.PI * 2;

        let randomX = this.ratContainer.position.x + Math.cos(angle) * radius;
        let randomZ = this.ratContainer.position.z + Math.sin(angle) * radius;

        if (this.guardClusterCenter) {
            const leash = this.kind === 'pouncer' ? 0.72 : 0.45;
            randomX = THREE.MathUtils.lerp(randomX, this.guardClusterCenter.x, leash);
            randomZ = THREE.MathUtils.lerp(randomZ, this.guardClusterCenter.z, leash);
        }

        if (this.kind === 'pouncer' && this.guardDumbRat?.ratContainer) {
            const dumbPos = this.guardDumbRat.ratContainer.position;
            const dist = this.ratContainer.position.distanceTo(dumbPos);
            if (dist > POUNCER_STAY_RADIUS) {
                randomX = THREE.MathUtils.lerp(randomX, dumbPos.x, 0.85);
                randomZ = THREE.MathUtils.lerp(randomZ, dumbPos.z, 0.85);
            }
        }

        this.targetDestination.set(randomX, this.ratContainer.position.y, randomZ);
        steerDestinationFromAvoidance(this.avoidSpots, this.ratContainer.position, this.targetDestination, now, 2.2);
        if (this.kind === 'scout') {
            const radius = Math.hypot(this.targetDestination.x, this.targetDestination.z);
            const limit = PLAY_RADIUS - 8;
            if (radius > limit) {
                this.targetDestination.x *= limit / radius;
                this.targetDestination.z *= limit / radius;
            }
        }
        nudgePointFromArenaEdge(this.targetDestination);
        clampPositionToArena(this.targetDestination);
        if (this.debugTargetMesh) this.debugTargetMesh.position.copy(this.targetDestination);
    }

    canBePounced() {
        if (this.worldTime < this.unpounceableUntil) return false;
        if (!this.ratModel || !this.ratContainer || this.isPinned || this.isConsumed || this.isAbducted) return false;
        if (this.kind === 'pouncer' && (this.pouncerCatchWindow ?? 0) > 0) return true;
        if (this.kind === 'pouncer' && this.isEngaging) return false;
        return true;
    }

    hideChat() {
        if (this.chatTimeout) {
            clearTimeout(this.chatTimeout);
            this.chatTimeout = null;
        }
        if (this.chatBubbleSprite) {
            this.ratContainer.remove(this.chatBubbleSprite);
            this.chatBubbleSprite = null;
        }
        this.isSpeaking = false;
    }

    beginPin() {
        cancelWhistle(this);
        this.fakeDashUntil = 0;
        if (this.isSleeping || this.sleepBush) this.wakeFromSleep();
        this.isPinned = true;
        this.isEscaping = false;
        this.isEngaging = false;
        this.isInvestigating = false;
        this.isWarning = false;
        this.isEscorting = false;
        this.isBeingEscorted = false;
        this.pouncerJumpPhase = 'none';
        this.state = 'PINNED';
        this.flipProgress = 0;
        this.isFlipping = false;
        this.hasStunnedCat = false;
        this.pinX = this.ratContainer.position.x;
        this.pinZ = this.ratContainer.position.z;
        this.hideChat();
        if (this.ratModel) this.ratModel.position.y = 0.1;
        this.stayPinned();
    }

    stayPinned() {
        if (!this.ratContainer || !this.isPinned) return;
        this.isEscaping = false;
        this.state = 'PINNED';
        if (this.pinX != null) this.ratContainer.position.x = this.pinX;
        if (this.pinZ != null) this.ratContainer.position.z = this.pinZ;
        applyTerrainPose(this.ratContainer, this.headingYaw, 0, 0);
    }

    playFlip() {
        this.isFlipping = true;
        this.flipProgress = 0;
    }

    updateFlip(delta) {
        if (!this.ratModel || !this.isPinned) return;
        if (this.isFlipping) this.flipProgress = Math.min(1, this.flipProgress + delta * 4.2);
        const t = this.flipProgress;
        this.ratModel.rotation.x = t * Math.PI;
        const lift = Math.sin(t * Math.PI) * 0.28;
        this.ratModel.position.y = 0.12 + t * 0.06 + lift;
    }

    releaseAndFlee(catPos) {
        releaseAfterMiss(this, catPos);
    }

    beginConsume() {
        this.isConsumed = true;
        this.consumeProgress = 0;
        this.hideChat();
    }

    updateConsume(delta) {
        this.consumeProgress += delta / 0.45;
        const t = Math.min(1, this.consumeProgress);
        const scale = Math.max(0.08, 1 - t * 0.92);
        this.ratContainer.scale.setScalar(scale);
        if (this.pinX != null) this.ratContainer.position.x = this.pinX;
        if (this.pinZ != null) this.ratContainer.position.z = this.pinZ;
        applyTerrainPose(this.ratContainer, this.headingYaw, 0, 0);
        if (this.ratModel) {
            this.ratModel.rotation.x = Math.PI * 0.5 * t;
            this.ratModel.position.y = 0.12 * (1 - t * 0.35);
        }
        return t >= 1;
    }

    wakeFromSleep() {
        this.isSleeping = false;
        releaseSleepBush(this);
        if (this.sleepZs) this.sleepZs.group.visible = false;
        if (!this.ratModel) return;
        this.ratModel.position.y = 0.1;
        this.ratModel.rotation.z = 0;
    }

    tickSleepZs() {
        if (!this.sleepZs) return;
        this.sleepZs.group.visible = true;
        for (let i = 0; i < this.sleepZs.sprites.length; i++) {
            const sprite = this.sleepZs.sprites[i];
            const u = (this.sleepBreath * 0.22 + i / 3) % 1;
            sprite.position.set(0.02 + i * 0.03, 0.38 + u * 0.62, 0);
            sprite.scale.setScalar(0.15 + u * 0.16);
            sprite.material.opacity = Math.sin(u * Math.PI) * 0.92;
        }
    }

    updateNightSleep(delta, senses, catCenter, directCollision) {
        if (!this.sleepsAtNight) return false;
        const night = ratNight();
        if (night < 0.35) {
            if (this.isSleeping || this.sleepBush) this.wakeFromSleep();
            return false;
        }
        if (this.isPinned || this.isConsumed) return false;

        const danger = directCollision
            || senses.distance < 2.15
            || this.threatMeter > 0.55
            || (senses.canHear && senses.distance < 4.5);
        if (danger && (this.isSleeping || this.sleepBush)) {
            this.wakeFromSleep();
            this.beginFlee(catCenter, 'panic');
            return true;
        }
        if (
            this.isEscaping || this.isEngaging || this.isWarning || this.isInvestigating
            || this.isEscorting || this.isBeingEscorted || this.conversationId != null
        ) {
            return false;
        }
        if (senses.canSee && senses.distance < 6) return false;
        if (night < 0.62 && !this.isSleeping) return false;

        if (this.isSleeping) {
            this.sleepBreath += delta;
            if (this.ratModel) {
                this.ratModel.position.y = 0.08 + Math.sin(this.sleepBreath * 1.4) * 0.01;
                this.ratModel.rotation.z = 0;
            }
            this.tickSleepZs();
            this.state = 'IDLE';
            return true;
        }

        if (!this.sleepBush || this.sleepBush.sleeper !== this) {
            this.sleepBush = claimSleepBush(this);
        }
        if (!this.sleepBush) return false;
        const pos = this.ratContainer.position;
        const dx = this.sleepBush.x - pos.x;
        const dz = this.sleepBush.z - pos.z;
        const dist = Math.hypot(dx, dz);
        const bed = Math.max(0.28, (this.sleepBush.coverRadius ?? 0.45) * 0.7);
        if (dist <= bed) {
            this.isSleeping = true;
            this.state = 'IDLE';
            return true;
        }
        moveRatOnGround(this, dx / dist, dz / dist, this.ratSpeed * 0.72, delta);
        this.headingYaw = Math.atan2(dx, dz);
        this.state = 'WALKING';
        return true;
    }

    dispose() {
        this.isConsumed = true;
        releaseSleepBush(this);
        this.modelRequest += 1;
        this.hideChat();
        if (this.chatTimeout) clearTimeout(this.chatTimeout);
        if (this.debugVisionSphere) this.scene.remove(this.debugVisionSphere);
        if (this.guessMesh) this.scene.remove(this.guessMesh);
        if (this.debugTargetMesh) this.scene.remove(this.debugTargetMesh);
        disposeAvoidDebug(this);
        this.fleeBolts?.clear();
        this.scene.remove(this.ratContainer);
        Entity.removeEntity(this);
    }

    ensureChatTexture(text) {
        return speechTexture(text, this.chatColor);
    }

    showChatBubble(text, { warning = false } = {}) {
        if (this.state === 'WHISTLING' && !warning) return;
        if (this.chatBubbleSprite) {
            this.ratContainer.remove(this.chatBubbleSprite);
            this.chatBubbleSprite = null;
        }

        gameSfx.playRatSqueak(this.ratContainer.position);

        const texture = warning ? speechTexture(text, '#ff6359') : this.ensureChatTexture(text);
        const spriteMaterial = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: true,
            depthWrite: false
        });
        this.chatBubbleSprite = new THREE.Sprite(spriteMaterial);
        this.chatBubbleSprite.renderOrder = SPEECH_RENDER_ORDER;
        this.chatBubbleSprite.scale.set(1.5, 0.75, 1);
        this.chatBubbleSprite.position.set(0, 0.8, 0);
        this.ratContainer.add(this.chatBubbleSprite);
        this.syncChatVisibility();

        if (this.chatTimeout) clearTimeout(this.chatTimeout);
        if (warning) return; // Cleared by game time, including pauses.
        this.chatTimeout = setTimeout(() => {
            if (this.chatBubbleSprite) {
                this.ratContainer.remove(this.chatBubbleSprite);
                this.chatBubbleSprite = null;
            }
            this.isSpeaking = false;
        }, 3000);
    }

    updateNearbyRats() {
        this.nearbyRats = [];
        const allEntities = Entity.getEntitiesByType('entity');
        if (!allEntities) return;
        for (const otherEntity of allEntities) {
            if (
                otherEntity !== this &&
                otherEntity.ratContainer &&
                !otherEntity.isConsumed &&
                !otherEntity.isPinned
            ) {
                const dist = this.ratContainer.position.distanceTo(otherEntity.ratContainer.position);
                if (dist <= this.groupRadius) this.nearbyRats.push(otherEntity);
            }
        }
    }

    updateIdleBehavior(delta, senses, catCenter, now) {
        if (this.isWarning || this.state === 'CHATTING' || this.conversationId != null) return;
        const ratPos = this.ratContainer.position;

        const stillChecking = this.updateSoundReaction(delta, senses, catCenter, ratPos);
        this.updateScoutSearch(delta, senses, catCenter);

        if (stillChecking) {
            this.state = 'LISTENING';
            return;
        }

        if (this.state === 'LISTENING' && !senses.canHear && this.hearHoldTimer <= 0) {
            this.state = 'IDLE';
            this.idleTimer = 0;
            this.idleDuration = this.kind === 'dumb' ? 1.8 + Math.random() * 2.5 : 0.45 + Math.random() * 1;
            this.listenTimer = 0;
        }

        if (this.state === 'IDLE') {
            if (!this.idleTimer) this.idleActivity = Math.floor(Math.random() * 3);
            this.idleTimer += delta;
            const beat = Math.sin(this.idleTimer * 11);
            if (this.idleActivity === 0) this.ratModel.rotation.x = 0.13 + 0.08 * beat; // sniff
            else if (this.idleActivity === 1) { // groom
                this.ratModel.rotation.x = -0.25 + 0.1 * beat;
                this.ratModel.rotation.z = 0.12 * Math.sin(this.idleTimer * 6);
            } else {
                // Sweep the ground for food, then explore a new patch.
                this.ratModel.rotation.x = 0.25;
                this.headingYaw += Math.sin(this.idleTimer * 4) * delta;
                moveRatOnGround(this, Math.sin(this.headingYaw), Math.cos(this.headingYaw), 0.32, delta);
            }
            this.idlePose = true;
            if (this.idleTimer >= this.idleDuration) {
                this.pickRandomDestination(now);
                this.state = 'TURNING';
                this.turnTimer = 0;
            }
        } else if (this.state === 'TURNING') {
            this.turnTimer += delta;
            this.rotateTowards(this.targetDestination.clone(), this.turnSlerpSpeed);
            const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.ratContainer.quaternion);
            const toTarget = new THREE.Vector3().subVectors(this.targetDestination, ratPos).normalize();
            toTarget.y = 0;
            if (forward.dot(toTarget) > 0.86 || this.turnTimer > 1.25) {
                this.state = 'WALKING';
                this.turnTimer = 0;
            }
        } else if (this.state === 'WALKING') {
            const dirToDest = new THREE.Vector3().subVectors(this.targetDestination, ratPos);
            dirToDest.y = 0;
            if (dirToDest.length() < 0.2) {
                this.state = 'IDLE';
                this.idleTimer = 0;
                this.idleDuration =
                    this.kind === 'dumb' ? 2 + Math.random() * 3 : 1 + Math.random() * 2;
            } else {
                dirToDest.normalize();
                const walkRate = this.kind === 'scout' ? this.ratSpeed * 0.82 : this.ratSpeed;
                moveRatOnGround(this, dirToDest.x, dirToDest.z, walkRate, delta);
                this.rotateTowards(this.targetDestination.clone());
            }
        }
    }

    updateEscape(delta, catCenter) {
        this.escapeTimer += delta;
        const cfg = this.kindConfig;

        const running = this.escapeTimer >= this.escapeDelay;
        if (running) {
            const breakingAway = this.worldTime < this.unpounceableUntil;
            if (breakingAway || this.worldTime < this.fakeDashUntil || this.kind === 'scout') {
                steerEscape(this.ratContainer.position, this.fleeBaseDir, this.escapeSide);
            }
            const weave = jukedFleeDir(
                this.fleeBaseDir.x,
                this.fleeBaseDir.z,
                this.escapeTimer,
                this.fleeJuke
            );
            this.currentEscapeDir.set(weave.x, 0, weave.z);
            let escapeSpeed = Math.min(cfg.fleeSpeed * (1 + this.encounterTime * 0.1), 6.25);
            if (breakingAway) escapeSpeed = breakawaySpeed(this.escapeTimer);
            else if (this.worldTime < this.fakeDashUntil) escapeSpeed = cfg.fakeDashSpeed;
            else if (this.fleeBolt) escapeSpeed *= DUMB_BOLT_MUL;
            moveRatOnGround(this, this.currentEscapeDir.x, this.currentEscapeDir.z, escapeSpeed, delta);
            this.ratModel.position.y = 0.1;
            if (this.fleeBolt) {
                const pos = this.ratContainer.position;
                const dx = pos.x - this.lastFleePos.x;
                const dz = pos.z - this.lastFleePos.z;
                const moved = Math.hypot(dx, dz);
                this.fleeBoltCooldown -= delta;
                if (moved > 0.02 && this.fleeBoltCooldown <= 0) {
                    this.fleeBolts.spawn(this.lastFleePos.x, this.lastFleePos.y, this.lastFleePos.z, dx / moved, dz / moved);
                    this.fleeBoltCooldown = 0.045;
                }
                this.lastFleePos.copy(pos);
            }
        } else {
            const jumpProgress = this.escapeTimer / Math.max(this.escapeDelay, 0.01);
            const hop = Math.sin(jumpProgress * Math.PI) * (this.kind === 'dumb' ? 0.35 : 0.55);
            this.ratModel.position.y = 0.1 + Math.max(0, hop);
        }

        const lookTarget = this.ratContainer.position.clone().add(this.currentEscapeDir);
        const turn = this.fleeJuke ? Math.max(cfg.turnSpeed, 0.22) * 2.4 : cfg.turnSpeed * 1.8;
        this.rotateTowards(lookTarget, turn);

        if (this.escapeTimer >= this.escapeDuration) {
            this.isEscaping = false;
            this.fleeBolt = false;
            this.fleeJuke = false;
            this.state = 'IDLE';
            this.idleTimer = 0;
            this.ratModel.position.y = 0.1;
            this.ratSpeed = cfg.wanderSpeed;
            this.threatMeter = 0;
            if (this.kind === 'pouncer') {
                this.hasStunnedCat = false;
                this.pouncerEngageCooldown = Math.min(
                    this.pouncerEngageCooldown,
                    cfg.engageCooldown * 0.35
                );
            }
            this.markAlerted(1);
        }
    }

    syncChatVisibility() {
        if (!this.chatBubbleSprite) return;
        this.chatBubbleSprite.visible = speakerNearCat(this.ratContainer.position);
    }

    update(deltaTime) {
        if (!this.ratModel || !Entity.player || this.isConsumed) return;
        if (this.idlePose) {
            this.ratModel.rotation.x = this.ratModel.rotation.z = 0;
            this.idlePose = false;
        }
        this.fleeBolts.update(deltaTime);
        if (this.isAbducted) {
            cancelWhistle(this);
            if (this.collisionSphere) {
                this.collisionSphere.center.set(this.ratContainer.position.x, 80, this.ratContainer.position.z);
            }
            return;
        }
        if (!this.isSleeping && this.sleepZs) this.sleepZs.group.visible = false;
        this.syncChatVisibility();

        this.worldTime += deltaTime;
        const now = this.worldTime;

        if (this.wizardHold > 0) {
            this.wizardHold = Math.max(0, this.wizardHold - deltaTime);
            if (this.collisionSphere) {
                this.collisionSphere.center.set(this.ratContainer.position.x, 80, this.ratContainer.position.z);
            }
            return;
        }

        if (this.isPinned) {
            this.stayPinned();
            this.ratModel.getWorldPosition(this._worldPosition);
            this.visionSphere.center.copy(this._worldPosition);
            this.collisionSphere.center.set(
                this._worldPosition.x,
                this.ratContainer.position.y + 0.2,
                this._worldPosition.z
            );
            this.updateFlip(deltaTime);
            if (this.debugVisionSphere) this.debugVisionSphere.position.copy(this.visionSphere.center);
            return;
        }

        if (this.pouncerAlarmCooldown > 0) this.pouncerAlarmCooldown -= deltaTime;
        if (this.pouncerEngageCooldown > 0) this.pouncerEngageCooldown -= deltaTime;
        if (this.pouncerCatchWindow > 0) this.pouncerCatchWindow = Math.max(0, this.pouncerCatchWindow - deltaTime);

        this.groupUpdateTimer += deltaTime;
        if (this.groupUpdateTimer >= this.groupUpdateInterval) {
            this.groupUpdateTimer = 0;
            this.updateNearbyRats();
        }

        if (this.alertCooldown > 0) {
            this.alertCooldown -= deltaTime;
            if (this.alertCooldown <= 0) {
                this.alertCooldown = 0;
                this.isAlerted = false;
            }
        }

        pruneAvoidSpots(this.avoidSpots, now);

        const playerEntity = Entity.player.entity;
        const ratPos = this.ratContainer.position;
        const catCenter = playerEntity.aerialSphere.center;

        this.ratModel.getWorldPosition(this._worldPosition);
        this.visionSphere.center.copy(this._worldPosition);
        this.collisionSphere.center.set(this._worldPosition.x, ratPos.y + 0.2, this._worldPosition.z);

        const senses = senseCat(this, playerEntity, now);
        if (this.kind === 'dumb' && senses.distance > 5) this.fakeRolled = false;
        const directCollision = playerEntity.collisionSphere.intersectsSphere(this.collisionSphere);
        let threatLevel = threatLevelFromSenses(this, senses, directCollision);

        if (this.nearbyRats.some((r) => r.isEscaping && r !== this)) {
            threatLevel = Math.min(1, threatLevel + 0.25);
        }

        const cfg = this.kindConfig;
        if (senses.bushHidden && !directCollision) {
            this.threatMeter = Math.max(0, this.threatMeter - deltaTime * 1.65);
        } else if (threatLevel > 0.08) {
            const reactionScale = this.kind === 'dumb' ? 1 / cfg.reactionTime : 1;
            let build = cfg.threatBuildRate * threatLevel * reactionScale;
            if (this.kind === 'pouncer' && !this.isEngaging) build *= 0.55;
            this.threatMeter += deltaTime * build;
        } else {
            const decay = this.kind === 'pouncer' ? 0.55 : 0.35;
            this.threatMeter = Math.max(0, this.threatMeter - deltaTime * decay);
        }

        const allRats = this.getAllRats();
        const intelTargets = allRats.length ? allRats : Entity.getEntitiesByType('entity') ?? [];
        if (this.kind === 'scout') {
            this.scoutBroadcastTimer = Math.max(0, this.scoutBroadcastTimer - deltaTime);
            this.scoutHearBroadcastTimer = Math.max(0, this.scoutHearBroadcastTimer - deltaTime);
        }
        // Ritual participants follow their assigned route. Guards hand control
        // back to the ordinary pouncer AI when the visible cat comes close.
        const defending = this.ritualRole === 'guard' && (this.pouncerHunter ||
            this.isEngaging || this.state === 'SEARCHING' || this.rallyPoint?.until > now);
        if (this.ritualRole && !defending) return;
        runScoutIntel(this, senses, catCenter, intelTargets, now);
        this.handlePouncerAlarm(senses, catCenter, now);

        if (shouldPouncerBreakCatAim(this, playerEntity, senses)) {
            interruptRatConversation(this);
            cancelPouncerEngage(this);
            this.showChatBubble('Not today!');
            this.beginFlee(catCenter, 'panic');
        }

        if (senses.bushHidden && !directCollision) {
            cancelWhistle(this);
            if (this.isWarning) {
                this.isWarning = false;
                this.warnTargetRat = null;
                this.warnsDog = false;
                if (this.state === 'WARNING') this.state = 'IDLE';
            }
        }

        if (this.isInvestigating) {
            updateRatInvestigation(this, deltaTime, catCenter, senses);
        } else if (this.isEscorting) {
            updateScoutEscort(this, deltaTime, catCenter);
        } else if (this.isBeingEscorted) {
            if (!this.escortLeader?.isEscorting) {
                this.isBeingEscorted = false;
                this.escortLeader = null;
                if (this.state === 'ESCORTED') this.state = 'IDLE';
            }
        } else if (this.isEngaging) {
            runPouncerEngage(this, deltaTime, catCenter, playerEntity, senses);
        } else if (this.state === 'SEARCHING') {
            updatePouncerSearch(this, deltaTime, catCenter, senses);
        } else if (this.kind === 'pouncer' && this.pouncerCatchWindow > 0) {
            this.state = 'IDLE';
            if (this.ratModel) this.ratModel.position.y = 0.1;
        } else if (this.state === 'WHISTLING') {
            if (!playerEntity.isDeployed || playerEntity.isAbducted) cancelWhistle(this);
            else if (updateWhistle(this, deltaTime, senses, catCenter)) {
                gameSfx.playScoutWhistle(this.ratContainer.position);
            }
        } else if (this.isWarning) {
            const warnResult = updateScoutWarning(this, deltaTime, catCenter, intelTargets, now, senses);
            if (warnResult === 'flee') {
                this.beginFlee(catCenter, 'sight');
            } else if (warnResult === 'done') {
                this.state = 'IDLE';
                this.idleTimer = 0;
                this.ratSpeed = cfg.wanderSpeed;
            }
        } else if (this.isEscaping) {
            this.updateEscape(deltaTime, catCenter);
        } else if (this.kind === 'pouncer' && this.rallyPoint?.until > now && !senses.canSee && !senses.proximity) {
            const dx = this.rallyPoint.x - ratPos.x;
            const dz = this.rallyPoint.z - ratPos.z;
            const len = Math.hypot(dx, dz);
            if (len > 1) {
                moveRatOnGround(this, dx / len, dz / len, cfg.fleeSpeed, deltaTime);
                this.rotateTowards(this.rallyPoint, cfg.turnSpeed, deltaTime);
            } else this.rallyPoint = null;
        } else if (this.kind === 'pouncer' && !this.pouncerHunter && this.conversationId == null) {
            updatePouncerEscort(this, deltaTime, senses.bushHidden ? null : catCenter);
        } else if (this.updateNightSleep(deltaTime, senses, catCenter, directCollision)) {
            /* tucked into a bush, or walking there */
        } else if (this.kind === 'dumb' && this.conversationId == null && tryFakeStupidity(this, senses, playerEntity)) {
            // Hold still until the cat commits, then escape sideways.
        } else if (this.conversationId != null) {
            if (senses.canSee && !senses.bushHidden && senses.distance <= (cfg.visionRange ?? 3) + 1.2) {
                interruptRatConversation(this);
            }
        } else {
            const fleeReady =
                shouldFleeNow(this, senses, threatLevel, directCollision) &&
                (this.kind !== 'dumb' || directCollision || this.threatMeter >= 1);

            if (
                this.kind === 'scout' &&
                senses.canSee &&
                !senses.bushHidden &&
                playerEntity.isDeployed && !playerEntity.isAbducted &&
                (senses.distance > (cfg.scoutFleeDist ?? 3.15) ||
                    (this.hasWhistle && now >= this.whistleReadyAt))
            ) {
                interruptRatConversation(this);
                if (!startWhistle(this, now)) startScoutWarning(this, catCenter, intelTargets, now);
            } else if (
                this.kind === 'pouncer' &&
                (canPouncerEngage(senses, senses.distance, cfg) ||
                    (senses.canSee && senses.distance <= (cfg.engageRange ?? 5) + 0.3))
            ) {
                beginPouncerEngage(this, catCenter);
            } else if (fleeReady) {
                this.beginFlee(catCenter, senses.canSee ? 'sight' : 'panic');
            } else {
                this.updateIdleBehavior(deltaTime, senses, catCenter, now);
            }
        }

        if (
            !this.idlePose && !this.isSleeping &&
            !this.isEngaging &&
            !this.isEscaping &&
            !this.isWarning &&
            !this.isInvestigating &&
            !this.isEscorting &&
            !this.isBeingEscorted &&
            !this.conversationId
        ) {
            this.ratModel.position.y = 0.1;
            this.ratModel.rotation.z = 0;
        }

        for (const otherRat of this.nearbyRats) {
            if (!otherRat.collisionSphere || otherRat.isPinned || otherRat.isConsumed) continue;
            resolveSphereOverlapXZ(
                this.ratContainer.position,
                this.collisionSphere.radius,
                otherRat.ratContainer.position,
                otherRat.collisionSphere.radius,
                this.ratContainer.position,
                otherRat.ratContainer.position
            );
        }

        if (this.debugVisionSphere) {
            this.debugVisionSphere.position.copy(this.visionSphere.center);
            const scale = this.visionRange / this._debugVisionBaseRadius;
            this.debugVisionSphere.scale.setScalar(scale);
        }

        if (
            this.kind === 'pouncer' &&
            this.guardDumbRat?.ratContainer &&
            !this.isEngaging &&
            !this.isEscaping &&
            !this.isWarning &&
            !this.isInvestigating &&
            !this.isEscorting &&
            !this.isBeingEscorted &&
            (this.state === 'IDLE' || this.state === 'WALKING' || this.state === 'TURNING')
        ) {
            this.pouncerGuardCheckTimer -= deltaTime;
            if (this.pouncerGuardCheckTimer <= 0) {
                this.pouncerGuardCheckTimer = 1.15;
                syncPouncerGuardAnchor(this);
                const dumbPos = this.guardDumbRat.ratContainer.position;
                const dist = this.ratContainer.position.distanceTo(dumbPos);
                if (dist > POUNCER_STAY_RADIUS + 1.2) {
                    this.pickRandomDestination(now);
                    this.state = 'TURNING';
                    this.turnTimer = 0;
                }
            }
        }

        this.avoidDebugSyncTimer += deltaTime;
        if (debugSettings.showWireframes && this.avoidDebugSyncTimer >= 0.12) {
            this.avoidDebugSyncTimer = 0;
            syncAvoidSpotDebug(this, now);
        }

        applyTerrainPose(this.ratContainer, this.headingYaw, 0, this.conversationId != null ? 0 : deltaTime);
    }
}

function cfgTurnEscape(rat) {
    return THREE.MathUtils.lerp(0.12, 0.45, Math.min(rat.encounterTime * 0.15, 1));
}
