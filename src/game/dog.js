import * as THREE from 'three';
import {cancelPouncerEngage} from './ratPouncer.js';
import { thinScene } from '../core/simplifyModel.js';
import { ModelLoader } from '../core/modelLoader.js';
import {
    applyTerrainPose,
    clampPositionToArena,
    deflectDirFromArenaEdge,
    resolveSphereOverlapXZ,
    sampleTerrainHeight
} from '../core/collision.js';
import { PLAY_RADIUS } from '../core/worldBounds.js';
import { farPatrolStart } from './dogArrival.js';
import { applyWalkBob, createWalkBob } from '../systems/walkBob.js';
import { wakesDog } from './backyardRules.js';
import { NAP_SECONDS } from './dogNaps.js';
import { aggression, committed, hear, pursue, pursuing, resetPursuit } from './dogPursuit.js';
import { createDogFeedback, prepareDogExpressions, poseDog } from './dogFeedback.js';
import { SpeechBubble } from '../ui/speechBubble.js';
import {
    DOG_ACK,
    DOG_ESCAPE,
    DOG_GREET,
    DOG_LOST,
    DOG_NAP,
    DOG_SHIFT,
    RAT_GREET,
    pickLine
} from './dogLines.js';
import { gameSfx } from '../systems/gameSfx.js';
import { dlg } from '../i18n/say.js';

const MODEL_URL = '/models/shiba_inu.glb';
const TARGET_HEIGHT = 0.95;
const WANDER_SPEED = 1.45;
const CATCH_RADIUS = 1.2;
const GREET_RANGE = 2.45;
/** Lying down with the nose in the doorway. */
const BED = 0.24;
export class Dog {
    constructor(scene, catX, catZ, template = null, tint = 0x524c65) {
        this.scene = scene;
        this.container = new THREE.Group();
        this.container.name = 'shiba';
        const spawn = patrolStart(catX, catZ);
        this.container.position.set(spawn.x, 0, spawn.z);
        this.scene.add(this.container);

        this.model = null;
        this.footY = 0;
        this.modelBaseScale = 1;
        this.modelHeight = TARGET_HEIGHT;
        this.deployed = false;
        this.dropping = false;
        this.headingYaw = Math.atan2(-spawn.x, -spawn.z);
        this.walkBob = createWalkBob();
        this.playTime = 0;
        this.seeingCat = false;
        this.speech = new SpeechBubble(this.container, { y: 1.15, color: '#f3d2a4', voice: 'dog' });

        this.feedback = createDogFeedback(this.container);
        resetPursuit(this);
        this.state = 'wander';
        this.wanderX = spawn.x;
        this.wanderZ = spawn.z;
        this.idleLeft = 0.4;
        this.worldTime = 0;

        this.huntPoint = new THREE.Vector3();
        this.hasHuntPoint = false;
        this.huntAfterStun = false;
        this.onHuntStart = null;

        this.greetRat = null;
        this.greetLeft = 0;
        this.greetCooldown = 1.5;
        this.greetMemory = new WeakMap();

        this.stunTimer = 0;
        this.stunEntry = 0;
        this.recover = 0;
        this.catchImmunity = 0;
        this.catchRadius = CATCH_RADIUS;
        this.collisionRadius = 0.42;

        this.pickWander();
        applyTerrainPose(this.container, this.headingYaw, 0);
        if (template) {
            // Share the loaded geometry and textures, but keep independent
            // expressions and coat materials for the summoned Shiba.
            this.container.name = 'shadow-shiba';
            this.container.visible = false;
            this.ready = template.ready.then(() => {
                if (!template.model) return;
                this.model = template.model.clone();
                this.footY = template.footY;
                this.modelHeight = template.modelHeight;
                this.speech.setHeight(this.footY + this.modelHeight + 0.18);
                this.expressions = [];
                this.model.traverse(mesh => {
                    if (!mesh.isMesh) return;
                    mesh.material = mesh.material.clone();
                    mesh.material.color.multiply(new THREE.Color(tint));
                    this.expressions.push(mesh);
                });
                this.modelBaseScale = this.model.scale.x;
                this.container.add(this.model);
            });
        } else this.loadModel();
        this.hideOffstage();
    }

    loadModel() {
        this.ready = new Promise((resolve) => {
            new ModelLoader().load(
                MODEL_URL,
                async (gltf) => {
                    const model = await thinScene(gltf, 'shiba_inu.glb');
                    model.traverse((child) => {
                        if (!child.isMesh) return;
                        child.castShadow = true;
                        child.receiveShadow = true;
                    });
                    const bounds = new THREE.Box3().setFromObject(model);
                    const size = bounds.getSize(new THREE.Vector3());
                    const scale = TARGET_HEIGHT / Math.max(size.y, 0.001);
                    model.scale.setScalar(scale);
                    model.updateMatrixWorld(true);
                    const fitted = new THREE.Box3().setFromObject(model);
                    this.footY = -fitted.min.y;
                    this.modelHeight = fitted.max.y - fitted.min.y;
                    model.position.y = this.footY;
                    this.speech.setHeight(this.footY + this.modelHeight + 0.18);
                    this.expressions = prepareDogExpressions(model);
                    this.model = model;
                    this.modelBaseScale = scale;
                    this.container.add(model);
                    resolve();
                },
                undefined,
                (error) => {
                    console.error('Could not load shiba:', error);
                    resolve();
                }
            );
        });
    }

    say(text) {
        this.speech.say(text);
    }

    get chasing() { return pursuing(this.state); }

    hear(cat, action) {
        if (!this.deployed || this.dropping) return;
        hear(this, cat, action);
    }

    cue(name) {
        if (name === 'dust' || name === 'skid') this.onDust?.(this.container.position);
        if (name !== 'dust') gameSfx.dogCue(name, this.container.position);
    }

    stopBark() { gameSfx.stopChaseBark(); }

    loseTrail() {
        this.stopBark();
        this.clearHunt();
        this.state = 'wander';
        this.idleLeft = 0.35;
        this.pickWander();
        this.speech.say(pickLine(DOG_LOST), 1.6, { voice: false });
        this.cue('whine');
    }

    setProgress(mode, catches, marks) {
        const tier = aggression(mode, catches, marks, this.escapes);
        if (tier === 4 && this.tier < 4) {
            this.cue('rage');
            this.idleLeft = 0;
            if (this.state === 'greet') this.endGreet();
        }
        this.tier = tier;
    }

    receiveCatReport(catPos) {
        if (!catPos || committed(this.state) || this.seeingCat) return;
        if (this.state === 'denIn' || this.state === 'denOut') return;
        this.inspectTarget = false;
        this.giveUpAt = this.worldTime + 22;
        this.huntPoint.set(catPos.x, 0, catPos.z);
        this.hasHuntPoint = true;
        if (this.state === 'stunned' || this.state === 'recover' || this.state === 'caught') {
            this.huntAfterStun = true;
            return;
        }
        if (this.state === 'sleep') {
            this.leaveNap('hunt');
            return;
        }
        this.beginHunt(true);
    }

    beginHunt(fromReport = false) {
        if (!this.hasHuntPoint) return;
        const starting = this.state !== 'hunt';
        this.state = 'hunt';
        this.greetRat = null;
        this.huntAfterStun = false;
        if (starting) {
            if (fromReport) this.say(pickLine(DOG_ACK));
            else this.speech.hide();
            gameSfx.startChaseBark(this.container.position);
            this.onHuntStart?.();
        }
    }

    forceHunt(catPos) {
        this.huntPoint.set(catPos.x, 0, catPos.z);
        this.hasHuntPoint = true;
        this.huntAfterStun = false;
        this.giveUpAt = this.worldTime + 6;
        this.state = 'hunt';
        this.greetRat = null;
        gameSfx.startChaseBark(this.container.position);
    }

    clearHunt() {
        this.hasHuntPoint = false;
        this.huntAfterStun = false;
        this.seeingCat = false;
        this.lastSeen = null;
        this.inspectTarget = this.bushDash = false;
        this.noise = null;
        this.trail.clear();
    }

    /** Walking home, asleep or on the way out again. */
    get napping() { return ['denIn', 'sleep', 'denOut'].includes(this.state); }

    /** It still chases a cat it meets on the way. */
    goHome(den, shared) {
        this.den = den;
        this.homebound = true;
        this.idleLeft = 0;
        if (this.state === 'greet') this.endGreet();
        this.speech.say(pickLine(shared ? DOG_SHIFT : DOG_NAP), 2.6);
    }

    /** Zen: the dog lies in its house and only a scout's whistle gets it out. */
    sleepIn(den) {
        this.hideOffstage();
        this.den = den;
        this.container.visible = true;
        this.deployed = true;
        this.deepSleep = true;
        this.state = 'sleep';
        this.denTime = 3;
        this.napLeft = NAP_SECONDS;
        this.headingYaw = den.yaw;
        this.placeAtDen(BED);
        applyTerrainPose(this.container, den.yaw, 0);
    }

    leaveNap(next) {
        this.state = 'denOut';
        this.denTime = 0;
        this.afterNap = next;
        this.speech.hide();
        this.resetPose();
    }

    /** `out` metres in front of the doghouse door, along its middle. */
    placeAtDen(out) {
        const { x, z, yaw } = this.den;
        this.container.position.set(x + Math.sin(yaw) * out, 0, z + Math.cos(yaw) * out);
        this.container.scale.setScalar(THREE.MathUtils.lerp(0.74, 1, THREE.MathUtils.smoothstep(out, 0.4, 1.5)));
    }

    updateDen(delta, player) {
        const { smoothstep, lerp } = THREE.MathUtils;
        this.denTime += delta;
        if (this.state === 'denIn') {
            const t = this.denTime / 1.7;
            this.placeAtDen(lerp(this.denFrom, BED, smoothstep(t, 0, 0.72)));
            // In nose first, then the turn every dog makes before lying down.
            this.headingYaw = this.den.yaw + Math.PI * (1 - smoothstep(t, 0.62, 1));
            this.trot(delta, 0.6);
            if (t >= 1) {
                this.state = 'sleep';
                this.denTime = 0;
                this.napLeft = NAP_SECONDS;
                this.noise = null;
                this.resetPose();
            }
        } else if (this.state === 'denOut') {
            const t = this.denTime / 0.75;
            this.placeAtDen(lerp(BED, 4.2, smoothstep(t, 0, 1)));
            this.headingYaw = this.den.yaw;
            this.trot(delta, 1);
            if (t >= 1) {
                this.container.scale.setScalar(1);
                this.resetPose();
                this.homebound = false;
                this.state = 'wander';
                this.idleLeft = 0.3;
                this.pickWander();
                if (this.afterNap === 'hunt' && this.hasHuntPoint) {
                    this.giveUpAt = this.worldTime + 6;
                    this.beginHunt();
                }
            }
        } else {
            if (!this.deepSleep) this.napLeft -= delta;
            this.placeAtDen(BED);
            const lie = Math.min(1, this.denTime * 2);
            // The legs fold away under the floorboards and the ribs rise and fall.
            if (this.model) {
                this.model.scale.y = this.modelBaseScale * (1 - lie * (0.12 + 0.03 * Math.sin(this.worldTime * 2.2)));
                this.model.position.y = this.footY * this.model.scale.y / this.modelBaseScale - lie * TARGET_HEIGHT * 0.36;
                this.model.rotation.x = lie * 0.08;
                this.model.rotation.z = 0;
            }
            if (Math.floor(this.denTime / 9) !== Math.floor((this.denTime - delta) / 9)) this.speech.say(dlg('dlg.dog.zzz'), 4, { voice: false });
            if (this.noise?.expires < this.worldTime) this.noise = null;
            const p = player.container.position, d = this.container.position;
            const present = player.isDeployed && !player.invisible && !player.isAbducted;
            if (!this.deepSleep && this.denTime > 2 && present && (this.noise || wakesDog(player.soundDecibel, Math.hypot(p.x - d.x, p.z - d.z)))) {
                this.huntPoint.set(p.x, 0, p.z);
                this.hasHuntPoint = true;
                this.cue('growl');
                this.leaveNap('hunt');
            } else if (this.napLeft <= 0) this.leaveNap('wander');
        }
        applyTerrainPose(this.container, this.headingYaw, 0);
        // The floorboards sit a little above the grass.
        const { x, z } = this.container.position;
        this.container.position.y += 0.12 * (1 - smoothstep(Math.hypot(x - this.den.x, z - this.den.z), 0.55, 1.1));
    }

    hideOffstage() {
        this.deepSleep = false;
        this.bait = null;
        this.homebound = false;
        this.deployed = false;
        this.dropping = false;
        this.container.visible = false;
        this.container.scale.setScalar(1);
        this.stopBark();
        this.clearHunt();
        resetPursuit(this);
        this.feedback.hide();
        this.speech.hide();
        this.state = 'wander';
        this.resetPose();
    }

    /** Wakes up in the doghouse. The entrance scene moves it until `leaveDen`. */
    wakeInDen({ x, z, yaw }) {
        this.hideOffstage();
        this.container.visible = true;
        this.container.position.set(x, 0, z);
        this.headingYaw = yaw;
        this.dropping = true;
        applyTerrainPose(this.container, yaw, 0);
    }

    /** The scene is over. A cat right next to the doghouse gets a head start. */
    leaveDen(cat) {
        const { x, z } = this.container.position;
        this.resetFar(cat.x, cat.z);
        if (Math.hypot(x - cat.x, z - cat.z) > 16) {
            this.container.position.set(x, 0, z);
            clampPositionToArena(this.container.position);
            applyTerrainPose(this.container, this.headingYaw, 0);
        }
        this.catchImmunity = 2;
    }

    trot(delta, amount = 1) {
        if (!this.model) return;
        this.playTime += delta * 15 * amount;
        this.model.position.y = this.footY + Math.abs(Math.sin(this.playTime)) * 0.13 * amount;
        this.model.rotation.x = Math.sin(this.playTime * 2) * 0.09 * amount;
    }

    resetFar(catX, catZ) {
        this.container.visible = true;
        this.container.scale.setScalar(1);
        this.deployed = true;
        this.dropping = false;
        this.homebound = false;
        const spawn = farPatrolStart(catX, catZ);
        this.container.position.set(spawn.x, 0, spawn.z);
        this.headingYaw = Math.atan2(catX - spawn.x, catZ - spawn.z);
        gameSfx.stopChaseBark();
        this.clearHunt();
        resetPursuit(this);
        this.feedback.hide();
        this.speech.hide();
        this.greetMemory = new WeakMap();
        this.greetCooldown = 1.5;
        this.state = 'wander';
        this.idleLeft = 0.4;
        this.stunTimer = 0;
        this.stunEntry = 0;
        this.recover = 0;
        this.catchImmunity = 0;
        this.greetRat = null;
        this.greetLeft = 0;
        this.playTime = 0;
        this.resetPose();
        // Cross the garden early, without tracking the cat after it lands.
        this.wanderX = catX + (Math.random() - 0.5) * 12;
        this.wanderZ = catZ + (Math.random() - 0.5) * 12;
        applyTerrainPose(this.container, this.headingYaw, 0);
    }

    stun(seconds = 3) {
        this.stopBark();
        this.lastSeen = null;
        this.seeingCat = false;
        this.state = 'stunned';
        this.stunTimer = seconds;
        this.stunEntry = 0;
        this.recover = 0;
        this.greetRat = null;
        gameSfx.playDogStun(this.container.position);
        this.say(pickLine(DOG_ESCAPE));
    }

    pickWander() {
        const limit = PLAY_RADIUS - 3.2;
        if (Math.random() < 0.62) {
            const angle = Math.random() * Math.PI * 2;
            const radius = Math.sqrt(Math.random()) * (limit - 2);
            this.wanderX = Math.cos(angle) * radius;
            this.wanderZ = Math.sin(angle) * radius;
            return;
        }
        const angle = Math.random() * Math.PI * 2;
        const dist = 3.5 + Math.random() * 7;
        this.wanderX = this.container.position.x + Math.cos(angle) * dist;
        this.wanderZ = this.container.position.z + Math.sin(angle) * dist;
        const fromOrigin = Math.hypot(this.wanderX, this.wanderZ);
        if (fromOrigin > limit) {
            this.wanderX = (this.wanderX / fromOrigin) * limit;
            this.wanderZ = (this.wanderZ / fromOrigin) * limit;
        }
    }

    update(delta, player, rats = [], protecting = false) {
        if (!this.deployed || this.dropping) return;
        this.speech.syncNear();
        this.worldTime += delta;
        if (this.catchImmunity > 0) this.catchImmunity = Math.max(0, this.catchImmunity - delta);
        if (this.greetCooldown > 0) this.greetCooldown = Math.max(0, this.greetCooldown - delta);

        if (!player?.isDeployed || player.invisible || player.isAbducted) {
            this.trail.clear();
            this.huntAfterStun = false;
            this.noise = null;
        }

        let moving = false;

        if(protecting&&this.napping)this.leaveNap('wander');
        if (this.napping) {
            this.updateDen(delta, player);
            return;
        }

        if(protecting){
            this.stopBark();this.clearHunt();this.feedback.hide();
            this.state='wander';this.homebound=false;
            const pos=player.container.position;
            const enemy=rats.find(r=>r.kind==='pouncer'&&r.isEngaging&&distanceXZ(pos,r.ratContainer.position)<6);
            const goal=enemy?.ratContainer.position??pos;
            moving=distanceXZ(this.container.position,goal)>(enemy?1:2.6);
            if(moving)this.moveToward(goal.x,goal.z,5.2,delta);
            if(enemy&&distanceXZ(this.container.position,goal)<1.6){
                cancelPouncerEngage(enemy);enemy.beginFlee(this.container.position,'panic');
                this.cue('growl');
            }
        }else if (this.state === 'caught') {
            if (player?.container) {
                this.face(player.container.position.x, player.container.position.z, delta);
            }
        } else if (this.state === 'stunned') {
            this.stunTimer -= delta;
            this.stunEntry = Math.min(1, this.stunEntry + delta * 2.8);
            this.poseStun(this.stunEntry);
            if (this.stunTimer <= 0) {
                this.state = 'recover';
                this.recover = 0;
            }
        } else if (this.state === 'recover') {
            this.recover += delta * 2.4;
            this.poseStun(1 - Math.min(1, this.recover));
            if (this.recover >= 1) {
                this.resetPose();
                if (this.huntAfterStun && this.hasHuntPoint) this.beginHunt();
                else {
                    this.state = 'wander';
                    this.idleLeft = 0.5;
                }
            }
        } else if (this.bait) {
            moving = this.updateBait(delta);
        } else {
            const movement = pursue(this, player, rats, delta);
            if (movement !== null) moving = movement;
            else if (this.state === 'greet') this.updateGreet(delta);
            else moving = this.updateWander(delta, rats);
        }

        if (this.tier === 4 && this.chasing && this.worldTime >= this.nextBreath) {
            this.nextBreath = this.worldTime + 0.72;
            this.cue('pant');
        }
        this.feedback.update(this, player);
        if (this.model && this.state !== 'stunned' && this.state !== 'recover') {
            this.model.scale.y = this.model.scale.x;
            const playful = this.state === 'wander' || this.state === 'greet';
            if (playful) this.applyPlayBounce(moving, delta);
            else {
                this.model.rotation.x = 0;
                applyWalkBob(this.walkBob, this.model, moving, delta, this.footY);
            }
        }

        if (this.model) poseDog(this);
        if (this.state !== 'dash' && this.state !== 'slide') this.separateFromRats(rats);
        applyTerrainPose(this.container, this.headingYaw, 0, delta);
    }

    updateWander(delta, rats) {
        if (this.homebound) {
            const { x, z, yaw } = this.den, front = 4.4;
            const left = this.moveToward(x + Math.sin(yaw) * front, z + Math.cos(yaw) * front, 2.6, delta);
            if (left > 0.6) return true;
            this.stopBark();
            this.clearHunt();
            this.feedback.hide();
            this.speech.hide();
            this.denFrom = Math.max(1, Math.hypot(this.container.position.x - x, this.container.position.z - z));
            this.denTime = 0;
            this.state = 'denIn';
            return true;
        }
        if (this.idleLeft > 0) {
            this.idleLeft -= delta;
            this.tryGreet(rats);
            return false;
        }
        const left = this.moveToward(this.wanderX, this.wanderZ, WANDER_SPEED + this.tier * 0.23, delta);
        if (left <= 0.4) {
            this.idleLeft = (0.8 + Math.random() * 1.7) / (1 + this.tier * 0.65);
            this.pickWander();
            return false;
        }
        this.tryGreet(rats);
        return true;
    }

    /** Free to leave everything for a strip of bacon. */
    get canSnack() {
        return this.deployed && !this.dropping && !this.napping && !this.bait && !this.homebound &&
            ['wander', 'greet', 'search', 'suspicious', 'hunt', 'sheltering'].includes(this.state);
    }

    /** Runs to the bacon and eats. Nothing else matters until it is gone. */
    updateBait(delta) {
        const bait = this.bait;
        this.seeingCat = false;
        this.noise = null;
        if (this.state !== 'wander') {
            this.stopBark();
            this.clearHunt();
            this.feedback.hide();
            this.state = 'wander';
        }
        if (!bait.eating && this.moveToward(bait.x, bait.z, 4.6, delta) > 0.7) return true;
        bait.eating = true;
        bait.left -= delta;
        this.face(bait.x, bait.z, delta);
        if (bait.left <= 0) {
            this.bait = null;
            this.idleLeft = 1.5;
        }
        return false;
    }

    applyPlayBounce(moving, delta) {
        if (!this.model) return;
        const rate = moving ? 8.6 : 3.6;
        this.playTime += delta * rate;
        const wave = Math.sin(this.playTime);
        const hop = Math.abs(wave);
        this.model.position.y = this.footY + hop * (moving ? 0.22 : 0.09);
        this.model.rotation.z = wave * (moving ? 0.2 : 0.1);
        this.model.rotation.x = moving ? -Math.max(0, wave) * 0.26 : hop * 0.06;
    }

    updateGreet(delta) {
        const rat = this.greetRat;
        this.greetLeft -= delta;
        if (!rat?.ratContainer || rat.isConsumed || rat.isEscaping || rat.isWarning || this.greetLeft <= 0) {
            this.endGreet();
            return;
        }
        const dist = distanceXZ(this.container.position, rat.ratContainer.position);
        if (dist > GREET_RANGE + 1.3) {
            this.endGreet();
            return;
        }
        this.face(rat.ratContainer.position.x, rat.ratContainer.position.z, delta);
    }

    tryGreet(rats) {
        if (this.homebound || this.tier >= 2 || this.greetCooldown > 0 || this.state !== 'wander') return;
        let best = null;
        let bestDist = GREET_RANGE;
        for (const rat of rats) {
            if (!this.ratOpenToGreet(rat)) continue;
            const last = this.greetMemory.get(rat) ?? -999;
            if (this.worldTime - last < 14) continue;
            const dist = distanceXZ(this.container.position, rat.ratContainer.position);
            if (dist < bestDist) {
                best = rat;
                bestDist = dist;
            }
        }
        if (!best) return;
        this.state = 'greet';
        this.greetRat = best;
        this.greetLeft = 2.3 + Math.random() * 1.1;
        this.greetMemory.set(best, this.worldTime);
        this.say(pickLine(DOG_GREET));
        const pool = RAT_GREET[best.kind] ?? RAT_GREET.dumb;
        best.showChatBubble?.(pickLine(pool));
    }

    ratOpenToGreet(rat) {
        if (!rat?.ratContainer || rat.isConsumed || rat.isPinned) return false;
        if (rat.isEscaping || rat.isWarning || rat.isEngaging || rat.isInvestigating) return false;
        if (rat.isEscorting || rat.isBeingEscorted) return false;
        return true;
    }

    endGreet() {
        this.greetRat = null;
        this.greetCooldown = 1.6 + this.tier * 3;
        if (this.state === 'greet') {
            this.state = 'wander';
            this.idleLeft = 0.25;
        }
    }

    moveToward(x, z, speed, delta) {
        const pos = this.container.position;
        let dx = x - pos.x;
        let dz = z - pos.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.08) return len;
        dx /= len;
        dz /= len;
        const deflected = deflectDirFromArenaEdge(pos.x, pos.z, dx, dz);
        pos.x += deflected.x * speed * delta;
        pos.z += deflected.z * speed * delta;
        clampPositionToArena(pos);
        this.face(pos.x + deflected.x, pos.z + deflected.z, delta);
        return len;
    }

    face(x, z, delta) {
        const dx = x - this.container.position.x;
        const dz = z - this.container.position.z;
        if (dx * dx + dz * dz < 1e-6) return;
        const targetYaw = Math.atan2(dx, dz);
        let yawDelta = targetYaw - this.headingYaw;
        while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
        while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
        const turn = 1 - Math.exp(-10 * delta);
        this.headingYaw += yawDelta * turn;
    }

    separateFromRats(rats) {
        for (const rat of rats) {
            if (!rat?.ratContainer || !rat.collisionSphere || rat.isPinned || rat.isConsumed) continue;
            resolveSphereOverlapXZ(
                this.container.position,
                this.collisionRadius,
                rat.ratContainer.position,
                rat.collisionSphere.radius,
                this.container.position,
                rat.ratContainer.position
            );
        }
    }

    poseStun(amount) {
        if (!this.model) return;
        const t = THREE.MathUtils.clamp(amount, 0, 1);
        this.model.rotation.x = t * (Math.PI * 0.5);
        this.model.rotation.z = 0;
        this.model.position.y = this.footY + Math.sin(t * Math.PI) * 0.12;
    }

    resetPose() {
        if (!this.model) return;
        this.model.scale.y = this.model.scale.x;
        this.model.rotation.x = 0;
        this.model.rotation.z = 0;
        this.model.position.y = this.footY;
    }
}

function patrolStart(catX, catZ) {
    const angle = Math.atan2(-catZ, -catX) + (Math.random() - 0.5) * 2.4;
    const range = 21 + Math.random() * 5;
    return { x: catX + Math.cos(angle) * range, z: catZ + Math.sin(angle) * range };
}

function distanceXZ(a, b) {
    if (!a || !b) return Infinity;
    return Math.hypot(a.x - b.x, a.z - b.z);
}
