import * as THREE from 'three';
import { resolveGardenContact } from './gardenContact.js';
import { Entity } from '../core/entity.js';
import { ModelLoader } from '../core/modelLoader.js';
import { clampPositionToArena, computeBushBlend, resolveSphereOverlapXZ, applyTerrainPose, sampleTerrainHeight, isInBushCover, BUSH_COVER_EXIT } from '../core/collision.js';
import { YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { resolveTreeTrunkOverlapXZ } from '../world/trees.js';
import { computeCatSourceDecibels } from '../systems/catSound.js';
import { findPuddleAtPosition } from '../world/puddles.js';
import { applyWalkBob, createWalkBob } from '../systems/walkBob.js';
import { ALARM_DRAIN, ALARM_RECOVERY, isWinded, recoverStamina } from './stamina.js';
import { gameSfx } from '../systems/gameSfx.js';
import { codeMatchesBind, getBind, onKeybindsChange } from '../core/keybinds.js';
import { applyEquippedHat } from './catHats.js';
import { equippedCoatId } from './wardrobe.js';
import { wearScars } from './catScars.js';
import { wearFinery } from './catFinery.js';

export const CAT_MODELS = [
    { id: 'original', label: 'Original', url: '/models/cat-original.glb' },
    { id: 'orange', label: 'Orange', url: '/models/cat-orange.glb' },
    { id: 'white', label: 'White', url: '/models/cat-white.glb' },
    { id: 'blue', label: 'Blue', url: '/models/cat-blue.glb' },
    { id: 'green', label: 'Alien Green', url: '/models/cat-original.glb', tint: 0x3dcc6a },
    { id: 'nebula', label: 'Nebula', url: '/models/cat-original.glb', tint: 0xbc63ff },
    { id: 'moonstone', label: 'Moonstone', url: '/models/cat-original.glb', finery: true },
    { id: 'midnight', label: 'Midnight', url: '/models/cat-original.glb', tint: 0x575c73 },
    { id: 'scarred', label: 'Battle-scarred', url: '/models/cat-original.glb', scars: true },
    { id: 'comet', label: 'Comet', url: '/models/cat-original.glb', tint: 0x52fff1 },
    { id: 'tuxedo', label: 'Tuxedo', url: '/models/cat-original.glb', finery: true },
    { id: 'tiger', label: 'Tiger', url: '/models/cat-original.glb', finery: true },
    { id: 'camo', label: 'Camouflage', url: '/models/cat-original.glb', finery: true },
    { id: 'checkered', label: 'Checkered', url: '/models/cat-original.glb', finery: true },
    { id: 'gold', label: 'Solid Gold', url: '/models/cat-original.glb', finery: true }
];

/** Coats to earn; original is the cat's own. */
export const CAT_SWATCHES = CAT_MODELS.filter((cat) => cat.id !== 'original');

export function getCatLabel(id) {
    return CAT_MODELS.find((model) => model.id === id)?.label || 'Cat';
}

export class Player {
    constructor(scene) {
        this.scene = scene;
        this.container = new THREE.Group();
        
        this.container.position.set(YARD_CENTER_X, 0, YARD_CENTER_Z);
        this.scene.add(this.container);

        this.catModel = null;
        this.catModelId = 'original';
        this.modelCache = new Map();
        this.modelRequest = 0;
        this.controlsBlocked = false;
        this.isDeployed = false;
        this.walkSpeed = 2;
        this.runSpeed = 4.85;
        this.sneakSpeed = 1.15;
        this.speed = this.walkSpeed;
        this.walkDirectionX = 0;
        this.walkDirectionZ = 0;
        this.isRunning = false;
        this.isSneaking = false;
        this.shiftHeld = false;
        this.sneakHeld = false;
        this.touchRun = false;
        this.touchSneak = false;
        this.padStick = false;
        this.padMoveX = 0;
        this.padMoveZ = 0;
        this.padRun = false;
        this.padSneak = false;
        this.soundTime = 0;

        this.targetQuaternion = new THREE.Quaternion();
        this.tempMatrix = new THREE.Matrix4();
        this.slerpSpeed = 0.1;

        this.walkBob = createWalkBob();

        this.soundDecibel = 0;
        this.aerialSphere = new THREE.Sphere();
        this.sightSphere = new THREE.Sphere();
        this.collisionSphere = new THREE.Sphere();
        this.baseAerialRadius = 4;

        // Stun & Recovery Configuration
        this.isStunned = false;
        this.stunTimer = 0;
        this.stunImmunityLeft = 0;
        this.stunEntryProgress = 0; 
        this.isRecovering = false;
        this.recoveryProgress = 0;
        this.confuseTimer = 0;
        this.confuseStrength = 0;
        this.confuseLookDrift = 0;
        this.confuseScrambleTimer = 0;

        // Bush Stealth & Sound Flags
        this.hiddenInBush = false;
        this.bushCoverActive = false;
        this.bushBlend = 0;
        this.targetBushBlend = 0;
        this.isMoving = false;

        this.jumpLeft = this.jumpHeight = this.empLeft = this.lunarLeft = 0;
        this.tractorX = this.tractorZ = 0;
        this.staminaMax = 100;
        this.stamina = 100;
        this.speedBoostMul = 1;
        this.slowMul = 1;
        this.invisible = false;
        this._invulnLookActive = false;
        this.runStaminaDrain = 26;
        this.winded = false;
        /** Next to Casa Gato the cat gets its breath back as fast as in a pond. */
        this.atHome = false;
        this.drinkRate = 38;
        this.isDrinking = false;

        this.isLocked = false;
        this.leapActive = false;
        this.leapElapsed = 0;
        this.leapDuration = 0.42;
        this.leapFrom = new THREE.Vector3();
        this.leapTo = new THREE.Vector3();
        this.leapArcHeight = 0;
        this.headingYaw = 0;

        this.catVfx = null;
        this._prevTargetBushBlend = 0;
        this._bushEffectInside = false;

        this.pounceAimRat = null;
        this.pounceAimCharge = 0;

        this.isTreeClimbing = false;
        this.isTreePerched = false;
        this.isAbducted = false;

        this.initControls();
        this.loadModel();
    }

    loadModel() {
        this.aerialSphere.radius = this.baseAerialRadius;
        this.sightSphere.radius = this.baseAerialRadius;
        this.collisionSphere.radius = 0.5;
        Entity.appendEntity('player', this, 1);
        this.ready = this.setCatModel(equippedCoatId());
        this.ready.catch((error) => console.error('Could not load cat:', error));
    }

    /** The cat in one of its coats, loaded once. */
    loadCoat(id) {
        const variant = CAT_MODELS.find((model) => model.id === id);
        if (!variant) throw new Error(`Unknown cat model: ${id}`);
        if (!this.modelCache.has(id)) {
            const pending = new ModelLoader().loadAsync(variant.url).then(async ({ scene }) => {
                const tint = variant.tint != null ? new THREE.Color(variant.tint) : null;
                scene.traverse((child) => {
                    if (!child.isMesh) return;
                    child.castShadow = true;
                    const materials = Array.isArray(child.material) ? child.material : [child.material];
                    const next = materials.filter(Boolean).map((material) => {
                        const colored = tint ? material.clone() : material;
                        colored.transparent = false;
                        colored.opacity = 1;
                        if (tint && colored.color) {
                            if (id==='midnight') colored.color.multiply(tint);
                            else colored.color.lerp(tint, 0.72);
                        }
                        return colored;
                    });
                    if (!next.length) return;
                    child.material = Array.isArray(child.material) ? next : next[0];
                });
                if (variant.scars) await wearScars(scene);
                if (variant.finery) wearFinery(scene, id);
                return scene;
            }).catch((error) => {
                this.modelCache.delete(id);
                throw error;
            });
            this.modelCache.set(id, pending);
        }
        return this.modelCache.get(id);
    }

    async setCatModel(id) {
        const request = ++this.modelRequest;
        const model = await this.loadCoat(id);
        if (request !== this.modelRequest) return;
        if (this.catModel) {
            model.position.copy(this.catModel.position);
            model.quaternion.copy(this.catModel.quaternion);
            this.container.remove(this.catModel);
        }
        this.catModel = model;
        this.catModelId = id;
        this.container.add(model);
        await applyEquippedHat(model, { roll: false });
        if (request !== this.modelRequest) return;
        this._invulnLookActive = null;
        this.applyInvulnLook(this.invisible, 0);
    }

    /**
     * Fade the coat while the invulnerability bubble is up.
     * `flicker` is 0..1 and only affects the ghost opacity.
     */
    applyInvulnLook(active, flicker = 0) {
        if (!this.catModel) return;
        const opacity = active ? 0.28 + flicker * 0.16 : 1;
        const switched = this._invulnLookActive !== active;
        this._invulnLookActive = active;
        this.catModel.traverse((child) => {
            if (!child.isMesh || child.userData.keepGlass) return;
            child.renderOrder = active ? 6 : 0;
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.filter(Boolean).forEach((material) => {
                material.opacity = opacity;
                if (!switched) return;
                material.transparent = active;
                material.depthWrite = !active;
                material.needsUpdate = true;
            });
        });
    }

    setControlsBlocked(blocked) {
        this.controlsBlocked = blocked;
        this.walkDirectionX = 0;
        this.walkDirectionZ = 0;
        this.shiftHeld = false;
        this.sneakHeld = false;
        this.touchRun = false;
        this.touchSneak = false;
        this.padStick = false;
        this.padMoveX = 0;
        this.padMoveZ = 0;
        this.padRun = false;
        this.padSneak = false;
        this.applyHeldMovement();
    }

    /** Analog stick from a standard gamepad. x is right, z is backward. */
    setGamepadInput({ stick, x, z, run, sneak }) {
        const blocked = this.controlsBlocked;
        this.padStick = Boolean(stick) && !blocked;
        this.padMoveX = this.padStick ? x : 0;
        this.padMoveZ = this.padStick ? z : 0;
        this.padRun = Boolean(run) && !blocked;
        this.padSneak = Boolean(sneak) && !blocked;
    }

    setTouchRun(held) {
        this.touchRun = Boolean(held) && !this.controlsBlocked;
    }

    setTouchSneak(held) {
        this.touchSneak = Boolean(held) && !this.controlsBlocked;
    }

    /** Analog stick. x is right, z is backward, each from -1 to 1. */
    setTouchMove(x, z) {
        if (this.controlsBlocked || this.isStunned || this.isRecovering || this.isLocked || this.leapActive) {
            this.walkDirectionX = 0;
            this.walkDirectionZ = 0;
            return;
        }
        this.walkDirectionX = x;
        this.walkDirectionZ = z;
    }

    heldKeys = new Set();

    heldHas(actionId) {
        const bind = getBind(actionId);
        for (const code of this.heldKeys) {
            if (codeMatchesBind(bind, code)) return true;
        }
        return false;
    }

    applyHeldMovement() {
        const blocked = this.controlsBlocked || this.isStunned || this.isRecovering || this.isLocked || this.leapActive;
        if (blocked) {
            this.walkDirectionX = 0;
            this.walkDirectionZ = 0;
            this.shiftHeld = false;
            this.sneakHeld = false;
            return;
        }
        let x = 0;
        let z = 0;
        if (this.heldHas('moveLeft')) x -= 1;
        if (this.heldHas('moveRight')) x += 1;
        if (this.heldHas('moveForward')) z -= 1;
        if (this.heldHas('moveBack')) z += 1;
        this.walkDirectionX = x;
        this.walkDirectionZ = z;
        this.shiftHeld = this.heldHas('run');
        this.sneakHeld = this.heldHas('sneak');
    }

    initControls() {
        window.addEventListener('keydown', (e) => {
            this.heldKeys.add(e.code);
            if (this.isDeployed && (this.heldHas('sneak') || this.heldHas('run'))) e.preventDefault();
            this.applyHeldMovement();
        });

        window.addEventListener('keyup', (e) => {
            this.heldKeys.delete(e.code);
            this.applyHeldMovement();
        });

        window.addEventListener('blur', () => {
            this.heldKeys.clear();
            this.applyHeldMovement();
        });

        onKeybindsChange(() => this.applyHeldMovement());
    }

    stun(duration = 1.5, { staminaCost = 0 } = {}) {
        if (!this.isDeployed || this.isLocked || this.isStunned || this.isRecovering || this.stunImmunityLeft > 0) {
            return false;
        }
        this.isStunned = true;
        this.stunTimer = duration;
        this.stunEntryProgress = 0;
        this.walkDirectionX = 0;
        this.walkDirectionZ = 0;
        if (staminaCost > 0) {
            this.stamina = Math.max(0, this.stamina - this.staminaMax * staminaCost);
        }
        gameSfx.playStun();
        this.onStunned?.();
        return true;
    }

    /** Pouncer feints — scrambled movement and camera drift, not a full flip stun. */
    confuse(duration = 1.1, strength = 0.85) {
        if (!this.isDeployed || this.isLocked) return;
        if (this.isStunned || this.isRecovering) return;
        this.confuseTimer = Math.max(this.confuseTimer, duration);
        this.confuseStrength = Math.max(this.confuseStrength, strength);
    }

    beginLeap(targetPos, duration = 0.42, height = 0) {
        this.leapArcHeight = height;
        this.isLocked = true;
        this.leapActive = true;
        this.leapElapsed = 0;
        this.leapDuration = duration;
        this.leapFrom.copy(this.container.position);
        this.leapTo.copy(targetPos);
        this.leapTo.y = sampleTerrainHeight(this.leapTo.x, this.leapTo.z);
        this.walkDirectionX = 0;
        this.walkDirectionZ = 0;
        this.isMoving = false;
    }

    endPounce() {
        this.isLocked = false;
        this.leapActive = false;
        if (this.catModel && !this.isStunned && !this.isRecovering) {
            this.catModel.position.y = 0;
            this.catModel.rotation.x = 0;
        }
    }

    /** A successful catch gives back a fifth of the stamina bar. */
    restoreCatchStamina() {
        this.stamina = Math.min(this.staminaMax, this.stamina + this.staminaMax * 0.2);
    }

    /** Put the cat back on the drop spot, ready for another entrance. */
    prepareDrop(x = YARD_CENTER_X, z = YARD_CENTER_Z) {
        this.endPounce();
        this.isDeployed = false;
        this.isLocked = false;
        this.isStunned = false;
        this.isRecovering = false;
        this.stunTimer = 0;
        this.stunImmunityLeft = 0;
        this.stunEntryProgress = 0;
        this.recoveryProgress = 0;
        this.confuseTimer = 0;
        this.confuseStrength = 0;
        this.confuseLookDrift = 0;
        this.stamina = this.staminaMax;
        this.winded = this.atHome = false;
        this.speedBoostMul = 1;
        this.slowMul = 1;
        this.invisible = false;
        this.applyInvulnLook(false, 0);
        this.walkDirectionX = 0;
        this.walkDirectionZ = 0;
        this.shiftHeld = false;
        this.sneakHeld = false;
        this.touchRun = false;
        this.touchSneak = false;
        this.padStick = false;
        this.padMoveX = 0;
        this.padMoveZ = 0;
        this.padRun = false;
        this.padSneak = false;
        this.headingYaw = 0;
        this.hiddenInBush = false;
        this.bushCoverActive = false;
        this.bushBlend = 0;
        this.targetBushBlend = 0;
        this._prevTargetBushBlend = 0;
        this.isTreeClimbing = false;
        this.isTreePerched = false;
        this.isAbducted = false;
        this.container.position.set(x, 0, z);
        this.container.visible = true;
        applyTerrainPose(this.container, 0, 0);
        this.setControlsBlocked(true);
        if (this.catModel) {
            this.catModel.position.y = 0;
            this.catModel.rotation.set(0, 0, 0);
            this.catModel.scale.set(1, 1, 1);
        }
    }

    updateLeap(delta, props) {
        this.leapElapsed += delta;
        const t = Math.min(this.leapElapsed / this.leapDuration, 1);
        const eased = t * t * (3 - 2 * t);

        const x = THREE.MathUtils.lerp(this.leapFrom.x, this.leapTo.x, eased);
        const z = THREE.MathUtils.lerp(this.leapFrom.z, this.leapTo.z, eased);
        this.container.position.set(x, 0, z);
        // Clamping samples ground height. Apply the burrow launch above it.
        clampPositionToArena(this.container.position);
        this.container.position.y += 4*t*(1-t)*this.leapArcHeight;

        const dx = this.leapTo.x - this.leapFrom.x;
        const dz = this.leapTo.z - this.leapFrom.z;
        if (dx * dx + dz * dz > 1e-6) {
            this.tempMatrix.lookAt(
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(-dx, 0, -dz),
                new THREE.Vector3(0, 1, 0)
            );
            this.targetQuaternion.setFromRotationMatrix(this.tempMatrix);
            this.container.quaternion.slerp(this.targetQuaternion, 0.35);
        }

        if (this.catModel) {
            this.catModel.position.y = Math.sin(t * Math.PI) * 0.35;
            this.catModel.rotation.z = 0;
        }

        if (t >= 1) {
            this.leapActive = false;
            resolveGardenContact(this.container.position, 0.22, props);
            applyTerrainPose(this.container, this.headingYaw, 0, null);
            if (this.catModel) this.catModel.position.y = 0;
        }
    }

    update(delta, bushes = [], cameraYaw = 0, puddles = [], trees = [], props = [], collisionRats = null) {
        if (!this.aerialSphere || !this.sightSphere || !this.collisionSphere) return;
        if (this.stunImmunityLeft > 0) {
            this.stunImmunityLeft -= delta;
            if (this.stunImmunityLeft < 1e-9) this.stunImmunityLeft = 0;
        }

        if (this.isAbducted) {
            this.leapActive = false;
            this.walkDirectionX = 0;
            this.walkDirectionZ = 0;
            this.isMoving = false;
            this.isRunning = false;
            return;
        }

        if (this.leapActive) {
            this.updateLeap(delta, props);
        }

        const bodyCenter = this.container.position;
        const sphereY = bodyCenter.y + 0.35;
        this.aerialSphere.center.set(bodyCenter.x, sphereY, bodyCenter.z);
        this.aerialSphere.radius = this.baseAerialRadius;
        this.sightSphere.center.set(bodyCenter.x, sphereY, bodyCenter.z);
        this.collisionSphere.center.set(bodyCenter.x, bodyCenter.y + 0.25, bodyCenter.z);

        this.targetBushBlend = this.isDeployed ? computeBushBlend(bodyCenter, bushes) : 0;
        const bushLerp = 1 - Math.exp(-10 * delta);
        if (!this.isDeployed) {
            this.bushBlend = THREE.MathUtils.lerp(this.bushBlend, 0, bushLerp);
            this.bushCoverActive = false;
            this.hiddenInBush = false;
        } else {
            this.bushCoverActive = isInBushCover(this.targetBushBlend, this.bushCoverActive);
            this.hiddenInBush = this.bushCoverActive;
            const blendTarget = this.bushCoverActive ? this.targetBushBlend : this.targetBushBlend;
            const blendRate = this.targetBushBlend <= BUSH_COVER_EXIT ? bushLerp * 3.5 : bushLerp;
            this.bushBlend = THREE.MathUtils.lerp(this.bushBlend, blendTarget, blendRate);
        }

        if (this.catVfx && this.isDeployed) {
            const cur = this.targetBushBlend;
            const prev = this._prevTargetBushBlend ?? 0;
            const THRESH = 0.22;

            if (prev < THRESH && cur >= THRESH) {
                this.catVfx.spawnBushLeaves(bodyCenter, Math.max(0.55, cur));
            } else if (prev >= THRESH && cur < THRESH) {
                this.catVfx.spawnBushLeaves(bodyCenter, Math.max(0.45, prev));
            }

            this._prevTargetBushBlend = cur;
            this._bushEffectInside = cur >= THRESH;
        }

        this.sightSphere.radius = THREE.MathUtils.lerp(
            this.baseAerialRadius,
            0.15,
            this.bushBlend
        );
        const padBlocked = this.controlsBlocked || this.isStunned || this.isRecovering || this.isLocked || this.leapActive;
        if (this.padStick && !padBlocked) {
            this.walkDirectionX = this.padMoveX;
            this.walkDirectionZ = this.padMoveZ;
        } else if (this.padWasMoving && !padBlocked) {
            this.applyHeldMovement();
        }
        this.padWasMoving = this.padStick && !padBlocked;
        this.isMoving = this.walkDirectionX !== 0 || this.walkDirectionZ !== 0;
        const runHeld = this.shiftHeld || this.touchRun || this.padRun;
        const sneakHeld = this.sneakHeld || this.touchSneak || this.padSneak;
        const wantsRun = this.isMoving && runHeld && !sneakHeld;
        this.empLeft = Math.max(0, this.empLeft - delta);
        this.winded = isWinded(this.stamina, this.winded);
        const canRun = !this.empLeft && !this.runLocked && (this.underground || !this.winded);
        this.isRunning = wantsRun && canRun;
        this.isSneaking = this.isMoving && sneakHeld && !runHeld;
        const pace = this.isRunning
            ? this.runSpeed
            : this.isSneaking
              ? this.sneakSpeed
              : this.walkSpeed;
        const gear=this.marketGear;
        const boots=gear?.owned.includes('boots') ? .05 : 0;
        const drink=gear?.effects.tonic>0 ? .25 : gear?.effects.tea>0 ? .15 : 0;
        const strideBonus=boots+drink;
        this.speed = pace * (1+strideBonus) * (this.empLeft ? 1 : this.speedBoostMul || 1) * (this.slowMul || 1);

        if (!this.underground && this.isRunning && !this.isStunned && !this.isRecovering && !this.leapActive) {
            const cost=(gear?.owned.includes('flask') ? .85 : 1) * (gear?.effects.roll>0 ? .5 : 1);
            this.stamina = Math.max(0, this.stamina - this.runStaminaDrain * cost * (this.harvesterActive || this.alarmed ? ALARM_DRAIN : 1) * delta);
        }

        this.isDrinking = false;
        if (!this.leapActive && !this.isStunned && puddles.length > 0) {
            const puddle = findPuddleAtPosition(puddles, bodyCenter.x, bodyCenter.z);
            if (puddle) {
                this.isDrinking = true;
            }
        }
        if (!this.underground && !this.leapActive && !this.isStunned) {
            this.stamina = recoverStamina(this.stamina, this.staminaMax, delta, {
                moving: this.isMoving, running: this.isRunning, fast: this.isDrinking || this.atHome ? this.drinkRate : (this.harvesterActive || this.alarmed) && !this.isRunning ? ALARM_RECOVERY : 0
            });
        }

        this.soundTime += delta;
        this.soundDecibel = computeCatSourceDecibels(this, this.soundTime);

        if (this.leapActive || (this.isLocked && !this.isTreeClimbing && !this.isTreePerched)) {
            if (!this.leapActive) {
                applyTerrainPose(this.container, this.headingYaw, 0, delta);
            }
            return;
        }

        if (this.isTreeClimbing || this.isTreePerched) {
            return;
        }

        if (this.confuseTimer > 0) {
            this.confuseTimer = Math.max(0, this.confuseTimer - delta);
            this.confuseScrambleTimer -= delta;
            const s = this.confuseStrength * (this.confuseTimer > 0 ? 1 : 0);
            this.confuseLookDrift = Math.sin(this.soundTime * 13.5) * 0.038 * s;
            if (this.confuseScrambleTimer <= 0) {
                this.confuseScrambleTimer = 0.12 + Math.random() * 0.18;
                if (Math.random() < 0.45 * s) {
                    const tx = this.walkDirectionX;
                    this.walkDirectionX = this.walkDirectionZ;
                    this.walkDirectionZ = tx;
                }
                if (Math.random() < 0.35 * s) {
                    this.walkDirectionX *= -1;
                }
                if (Math.random() < 0.35 * s) {
                    this.walkDirectionZ *= -1;
                }
            }
            if (this.confuseTimer <= 0) {
                this.confuseStrength = 0;
                this.confuseLookDrift = 0;
            }
        } else {
            this.confuseLookDrift = 0;
        }

        if (this.isStunned) {
            this.stunTimer -= delta;
            if (this.catModel) {
                if (this.stunEntryProgress < 1.0) {
                    this.stunEntryProgress += delta * 4.0;
                }
                const progress = Math.min(this.stunEntryProgress, 1.0);
                this.catModel.rotation.x = progress * Math.PI;
                const flipArc = Math.sin(progress * Math.PI) * 0.8;
                this.catModel.position.y = 0.4 * progress + flipArc;
                this.catModel.rotation.z = 0;
            }
            if (this.stunTimer <= 0) {
                this.isStunned = false;
                this.isRecovering = true;
                this.recoveryProgress = 0;
            }
            return; 
        }

        if (this.isRecovering) {
            this.recoveryProgress += delta * 3.5; 
            if (this.catModel) {
                const progress = Math.min(this.recoveryProgress, 1.0);
                this.catModel.rotation.x = Math.PI + progress * (Math.PI * 2);
                const jumpHeight = Math.sin(progress * Math.PI) * 1.2;
                this.catModel.position.y = 0.4 * (1.0 - progress) + jumpHeight;
                this.catModel.rotation.z = 0;
            }
            if (this.recoveryProgress >= 1.0) {
                this.isRecovering = false;
                this.stunImmunityLeft = 1.5;
                if (this.catModel) {
                    this.catModel.rotation.x = 0;
                    this.catModel.position.y = 0;
                }
            }
            return; 
        }

        const aimYaw = cameraYaw + (this.confuseTimer > 0 ? this.confuseLookDrift * 2.2 : 0);
        const forwardX = -Math.sin(aimYaw);
        const forwardZ = -Math.cos(aimYaw);
        const rightX = -forwardZ;
        const rightZ = forwardX;
        const inputForward = -this.walkDirectionZ;
        const inputRight = this.walkDirectionX;
        let moveX = forwardX * inputForward + rightX * inputRight;
        let moveZ = forwardZ * inputForward + rightZ * inputRight;
        const moveLen = Math.hypot(moveX, moveZ);
        const moveScale = Math.min(1, moveLen);
        let targetYaw = this.headingYaw;
        if (moveLen > 0) {
            moveX /= moveLen;
            moveZ /= moveLen;
            targetYaw = Math.atan2(moveX, moveZ);
        } else {
            targetYaw = Math.atan2(forwardX, forwardZ);
        }
        let yawDelta = targetYaw - this.headingYaw;
        while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
        while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
        const turnT = 1 - Math.exp(-12 * delta);
        this.headingYaw += yawDelta * turnT;

        let moveDirection = new THREE.Vector3(
            moveLen > 0 ? moveX : 0,
            0,
            moveLen > 0 ? moveZ : 0
        );
        
        applyWalkBob(this.walkBob, this.catModel, moveDirection.lengthSq() > 0, delta, 0);

        const oldX = this.container.position.x, oldZ = this.container.position.z;
        this.container.position.x += (moveX * moveScale * this.speed + this.tractorX) * delta;
        this.container.position.z += (moveZ * moveScale * this.speed + this.tractorZ) * delta;
        clampPositionToArena(this.container.position);
        resolveTreeTrunkOverlapXZ(
            this.container.position,
            this.collisionSphere.radius,
            trees,
            this.container.position
        );
        clampPositionToArena(this.container.position);

        const rats = collisionRats ?? Entity.getEntitiesByType('entity');
        for (const rat of rats) {
            if (!rat.collisionSphere || !rat.ratContainer) continue;
            if (rat.isPinned || rat.isConsumed || rat.isAbducted) continue;
            resolveSphereOverlapXZ(
                this.container.position,
                this.collisionSphere.radius,
                rat.ratContainer.position,
                rat.collisionSphere.radius,
                this.container.position,
                rat.ratContainer.position
            );
        }

        this.jumpLeft = Math.max(0, this.jumpLeft - delta);
        this.jumpHeight = this.jumpLeft ? Math.sin(Math.PI * this.jumpLeft / this.hopDuration) * (this.hopDuration > 0.7 ? 1.55 : 0.95) : 0;
        // Use the body footprint here, not the wider combat hit sphere.
        resolveGardenContact(this.container.position, 0.22, props, this.jumpHeight, oldX, oldZ);
        applyTerrainPose(this.container, this.headingYaw, 0, delta);
        this.container.position.y += this.jumpHeight;
    }
}
