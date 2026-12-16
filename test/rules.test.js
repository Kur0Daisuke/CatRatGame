import { aggression, canGrab, hear, pursue, resetPursuit, ScentTrail, territorialBark } from '../src/game/dogPursuit.js';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import {
    clampPositionToArena,
    computeBushBlend,
    isInBushCover,
    pullInsideHome,
    resolveSphereOverlapXZ,
    setTerrainSampler
} from '../src/core/collision.js';
import { RAT_HOME_RADIUS, YARD_CENTER_X, YARD_CENTER_Z } from '../src/core/worldBounds.js';
import { assignPouncerDuties, beginPouncerEngage, finishPouncerEngage, updatePouncerEngage, updatePouncerSearch } from '../src/game/ratPouncer.js';
import { startWhistle, updateWhistle } from '../src/game/ratScout.js';
import { RAT_KIND } from '../src/game/ratConfig.js';
import { releaseAfterMiss, breakawaySpeed } from '../src/game/ratRoast.js';
import { steerEscape } from '../src/game/ratMovement.js';
import { DUMB_BOLT_CHANCE, jukedFleeDir, rollFleeStyle, tryFakeStupidity } from '../src/game/ratFlee.js';
import { PLAY_RADIUS } from '../src/core/worldBounds.js';
import {
    canRatHearCat,
    computeCatSourceDecibels,
    computePerceivedDecibels,
    hearingRangeFromSourceDb
} from '../src/systems/catSound.js';
import { effectiveVisionHalfAngle, isPointInVisionConeFromYaw } from '../src/game/ratVision.js';
import {
    initSkillQteRound,
    isSkillQteMarkerInZone,
    skillQteTimedOut,
    stepSkillQteMarker
} from '../src/systems/skillQteRound.js';
import {
    compareScores,
    compareZenScores,
    rankInTopList,
    validateScoreBody,
    validateZenScoreBody
} from '../netlify/functions/_shared/leaderboard.ts';
import { RAT_TOTAL, rollRatRoster } from '../src/game/ratRoster.js';
import { dumbTrickChance, rollDumbTrick } from '../src/game/dumbTrickChance.js';
import { PORTAL_CHANCE, huntEndsOnCatchCount, shouldOfferPortal, zenMarkForKind } from '../src/game/zenRules.js';

describe('bush cover', () => {
    it('is full cover at the bush center and none past the fade', () => {
        const bushes = [{ x: 0, z: 0, coverRadius: 1 }];
        const inside = new THREE.Vector3(0, 0, 0);
        const outside = new THREE.Vector3(3, 0, 0);
        assert.equal(computeBushBlend(inside, bushes), 1);
        assert.equal(computeBushBlend(outside, bushes), 0);
    });

    it('keeps the previous cover flag between the enter and exit thresholds', () => {
        assert.equal(isInBushCover(0.2, true), true);
        assert.equal(isInBushCover(0.2, false), false);
        assert.equal(isInBushCover(0.5, false), true);
        assert.equal(isInBushCover(0.05, true), false);
    });
});

describe('arena and overlap', () => {
    it('pulls a point outside the play disk back onto the limit', () => {
        setTerrainSampler(null);
        const position = new THREE.Vector3(PLAY_RADIUS, 0, 0);
        clampPositionToArena(position);
        assert.ok(Math.hypot(position.x, position.z) <= PLAY_RADIUS - 0.55 + 1e-6);
    });

    it('pushes overlapping spheres apart on XZ', () => {
        const a = new THREE.Vector3(0, 1, 0);
        const b = new THREE.Vector3(0.2, 4, 0);
        const outA = a.clone();
        const outB = b.clone();
        const moved = resolveSphereOverlapXZ(a, 0.5, b, 0.5, outA, outB);
        assert.equal(moved, true);
        assert.ok(Math.hypot(outB.x - outA.x, outB.z - outA.z) >= 0.99);
        assert.equal(outA.y, 1);
        assert.equal(outB.y, 4);
    });
});

describe('hearing', () => {
    it('treats a sprint as loud and a perch as quiet', () => {
        const running = computeCatSourceDecibels({ isMoving: true, isRunning: true }, 0);
        const perched = computeCatSourceDecibels({ isTreePerched: true }, 0);
        assert.ok(running > 80);
        assert.ok(perched < 10);
    });

    it('drops loudness with distance and stops hearing past the range', () => {
        const near = computePerceivedDecibels(80, 1);
        const far = computePerceivedDecibels(80, 40);
        assert.ok(near > far);
        const range = hearingRangeFromSourceDb(80);
        assert.equal(canRatHearCat(near, 1, 80), true);
        assert.equal(canRatHearCat(far, range + 5, 80), false);
    });
});

describe('vision', () => {
    it('widens the cone when the cat is close', () => {
        assert.ok(effectiveVisionHalfAngle(1, 40) >= 108);
        assert.equal(effectiveVisionHalfAngle(10, 40), 40);
    });

    it('sees a point straight ahead and misses one behind', () => {
        const rat = new THREE.Vector3(0, 0, 0);
        const ahead = new THREE.Vector3(0, 0, 2);
        const behind = new THREE.Vector3(0, 0, -2);
        assert.equal(isPointInVisionConeFromYaw(rat, 0, ahead, 6, 50), true);
        assert.equal(isPointInVisionConeFromYaw(rat, 0, behind, 6, 50), false);
    });
});

describe('skill check', () => {
    it('accepts a marker inside the zone and times out after it passes', () => {
        const state = { qteMarker: 0.5, qteZoneStart: 0.4, qteRoundZoneWidth: 0.2, qteDirection: 1 };
        assert.equal(isSkillQteMarkerInZone(state), true);
        stepSkillQteMarker(state, { speed: 1 }, 0.3);
        assert.equal(skillQteTimedOut(state), true);
    });

    it('centers the first check and uses the configured hit length', () => {
        const state = {};
        initSkillQteRound(state, { zoneWidth: 0.16 }, { centerZone: true });
        assert.equal(state.qteMarker, 0);
        assert.equal(state.qteDirection, 1);
        assert.equal(state.qteRoundZoneWidth, 0.16);
        assert.ok(Math.abs(state.qteZoneStart + state.qteRoundZoneWidth / 2 - 0.5) < 1e-6);
    });
});

describe('rat home and pouncers', () => {
    it('pulls a far point onto the home-disk radius', () => {
        const point = new THREE.Vector3(YARD_CENTER_X + 40, 0, YARD_CENTER_Z);
        pullInsideHome(point);
        const dist = Math.hypot(point.x - YARD_CENTER_X, point.z - YARD_CENTER_Z);
        assert.ok(Math.abs(dist - RAT_HOME_RADIUS) < 1e-6);
    });

    it('lets every nearby pouncer attack and keeps distant guards on duty', () => {
        const cat = new THREE.Vector3();
        const rats = [1, 2, 3, 4, 5, 18].map((x) => ({
            kind: 'pouncer', kindConfig: RAT_KIND.pouncer, threatMeter: 1,
            ratContainer: { position: new THREE.Vector3(x, 0, 0) },
            getAllRats: () => rats
        }));
        assignPouncerDuties(rats, cat);
        assert.deepEqual(rats.map((r) => beginPouncerEngage(r, cat)), [true, true, true, true, true, false]);
    });

    it('sidesteps after a missed leap without a stationary catch window', () => {
        const rat = {
            kindConfig: RAT_KIND.pouncer, threatMeter: 1, isEngaging: true,
            ratContainer: { position: new THREE.Vector3(2, 0, 0) },
            fleeBaseDir: new THREE.Vector3(), currentEscapeDir: new THREE.Vector3(),
            pouncerCircleSign: 1, pouncerCatchWindow: 0
        };
        finishPouncerEngage(rat, new THREE.Vector3());
        assert.equal(rat.isEngaging, false);
        assert.equal(rat.isEscaping, true);
        assert.equal(rat.escapeDelay, 0);
        assert.equal(rat.pouncerCatchWindow, 0);
        assert.ok(rat.escapeDuration > 0.78 && rat.escapeDuration < 1.5);
        assert.ok(rat.fleeBaseDir.z > 0.8);
    });

    it('steers outward escapes back into the yard without turning straight at the cat', () => {
        for (const side of [-1, 1]) {
            const dir = steerEscape(new THREE.Vector3(36, 0, 0), new THREE.Vector3(1, 0, 0), side);
            assert.ok(dir.x < 0 && dir.z * side > 0.7);
            assert.ok(Math.abs(dir.length() - 1) < 1e-6);
        }
    });

    for (const kind of ['dumb', 'scout', 'pouncer']) {
        it(kind + ' bolts immediately and gets three seconds of protection after a miss', () => {
            const rat = {
                kind, worldTime: 17, headingYaw: 0, isPinned: true, pouncerCatchWindow: 1,
                ratContainer: { position: new THREE.Vector3() },
                fleeBaseDir: new THREE.Vector3(), currentEscapeDir: new THREE.Vector3(),
                markAlerted() {}, showChatBubble() {}
            };
            releaseAfterMiss(rat, new THREE.Vector3());
            assert.equal(rat.isPinned, false);
            assert.equal(rat.unpounceableUntil, 20);
            assert.equal(rat.escapeDelay, 0);
            assert.equal(rat.pouncerCatchWindow, 0);
            assert.equal(rat.state, 'ESCAPING');
            assert.equal(rat.fleeBaseDir.length(), 1);
            assert.ok(breakawaySpeed(0.5) > 4.85);
        });
    }
});

describe('rat roster', () => {
    it('fills the hunt with a mix of every type', () => {
        const roster = rollRatRoster();
        assert.equal(roster.length, RAT_TOTAL);
        assert.ok(roster.includes('dumb'));
        assert.ok(roster.includes('scout'));
        assert.ok(roster.includes('pouncer'));
        assert.ok(roster.every((kind) => kind === 'dumb' || kind === 'scout' || kind === 'pouncer'));
    });

    it('changes the counts from hunt to hunt', () => {
        const scoutCounts = Array.from({ length: 8 }, () => (
            rollRatRoster().filter((kind) => kind === 'scout').length
        ));
        assert.ok(new Set(scoutCounts).size > 1);
    });
});

describe('rat flee', () => {
    it('holds a straight escape unless the juke roll hits', () => {
        const straight = jukedFleeDir(0, 1, 1.2, false);
        assert.equal(straight.x, 0);
        assert.equal(straight.z, 1);

        const cut = jukedFleeDir(0, 1, Math.PI / 2 / 6.4, true);
        const back = jukedFleeDir(0, 1, (3 * Math.PI) / 2 / 6.4, true);
        assert.ok(cut.z > 0.4 && cut.x < -0.4);
        assert.ok(back.z > 0.4 && back.x > 0.4);
    });

    it('gives every rat a juke sometimes, and only dumb rats a lightning sprint', () => {
        assert.deepEqual(rollFleeStyle('dumb', () => 0), { juke: true, bolt: true });
        assert.deepEqual(rollFleeStyle('scout', () => 0), { juke: true, bolt: false });
        assert.deepEqual(rollFleeStyle('dumb', () => 0.99), { juke: false, bolt: false });
        assert.ok(DUMB_BOLT_CHANCE < 0.15);
    });
});

describe('dumb rat tricks', () => {
    it('starts rare and climbs with each catch', () => {
        const fresh = dumbTrickChance(0, 25);
        const midway = dumbTrickChance(12, 25);
        const full = dumbTrickChance(25, 25);
        assert.ok(fresh < 0.04);
        assert.ok(midway > fresh);
        assert.ok(full > midway);
        assert.ok(full < 0.3);
        assert.equal(dumbTrickChance(40, 25), full);
    });

    it('only rolls a trick when the chance check hits', () => {
        const rolls = [0.99];
        assert.equal(rollDumbTrick(25, () => rolls.shift(), 25), null);
        const hit = [0, 0.1];
        assert.equal(rollDumbTrick(0, () => hit.shift(), 25), 'pine');
        const flash = [0, 0.8];
        assert.equal(rollDumbTrick(0, () => flash.shift(), 25), 'flash');
    });
});

describe('zen door', () => {
    it('hides the door once Zen is known, and during a Zen hunt', () => {
        assert.equal(shouldOfferPortal({ unlocked: true, roll: 0 }), false);
        assert.equal(shouldOfferPortal({ mode: 'zen', roll: 0 }), false);
        assert.equal(shouldOfferPortal({ roll: 0.99 }), false);
    });

    it('offers the door on a lucky roll in a normal hunt', () => {
        assert.equal(shouldOfferPortal({ roll: PORTAL_CHANCE - 0.001 }), true);
        assert.equal(shouldOfferPortal({ roll: 0, force: true, unlocked: true }), true);
    });

    it('scores dumb, scout, and pouncer catches as marks', () => {
        assert.equal(zenMarkForKind('dumb'), 100);
        assert.equal(zenMarkForKind('scout'), 200);
        assert.equal(zenMarkForKind('pouncer'), 300);
    });

    it('keeps Zen going no matter how many rats are caught', () => {
        assert.equal(huntEndsOnCatchCount({ mode: 'zen', caught: 80, goal: 25 }), false);
        assert.equal(huntEndsOnCatchCount({ mode: 'hunt', caught: 25, goal: 25 }), true);
        assert.equal(huntEndsOnCatchCount({ mode: 'hunt', caught: 24, goal: 25 }), false);
    });
});

describe('leaderboard rules', () => {
    it('rejects times and lives outside the hunt', () => {
        assert.equal('error' in validateScoreBody({ timeSeconds: 1, livesLeft: 3, catLabel: 'Orange' }), true);
        assert.equal('error' in validateScoreBody({ timeSeconds: 40, livesLeft: 1.5, catLabel: 'Orange' }), true);
        const ok = validateScoreBody({ timeSeconds: 42.5, livesLeft: 4, catLabel: '  Blue  ' });
        assert.deepEqual(ok, { timeSeconds: 42.5, livesLeft: 4, catLabel: 'Blue' });
    });

    it('ranks a faster clear above a slower one with more lives', () => {
        const fast = { timeSeconds: 30, livesLeft: 1 };
        const slow = { timeSeconds: 40, livesLeft: 9 };
        assert.ok(compareScores(fast, slow) < 0);
        const top = [
            { id: 1, timeSeconds: 30, livesLeft: 1 },
            { id: 2, timeSeconds: 40, livesLeft: 9 }
        ];
        assert.equal(rankInTopList(top, 2), 2);
        assert.equal(rankInTopList(top, 9), null);
    });

    it('ranks a higher Zen mark first', () => {
        const low = validateZenScoreBody({ marks: 100, timeSeconds: 12, catLabel: 'Orange' });
        assert.equal(low.marks, 100);
        assert.equal('error' in validateZenScoreBody({ marks: 0, timeSeconds: 12, catLabel: 'Orange' }), true);
        assert.ok(compareZenScores({ marks: 600, timeSeconds: 40 }, { marks: 300, timeSeconds: 10 }) < 0);
    });
});

describe('score saving', () => {
    it('allows long Zen hunts and rejects impossible marks', () => {
        const run = { marks: 12000, timeSeconds: 7200, catLabel: 'Blue' };
        assert.deepEqual(validateZenScoreBody(run), run);
        assert.ok('error' in validateZenScoreBody({ ...run, marks: 123 }));
        assert.ok('error' in validateZenScoreBody({ ...run, timeSeconds: 1 }));
    });

    it('retains a valid retry ID in both modes', () => {
        const runId = 'ab'.repeat(16);
        const run = { runId, timeSeconds: 90, livesLeft: 3, marks: 1200 };
        assert.equal(validateScoreBody(run).runId, runId);
        assert.equal(validateZenScoreBody(run).runId, runId);
        assert.equal(validateScoreBody({ ...run, runId: 'invalid' }).runId, undefined);
    });

    it('keeps failed scores, then retries each with the same ID', async (t) => {
        const { saveRun, retryPendingScores } = await import('../src/systems/highScores.js');
        const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
        const local = Object.create({
            getItem(key) { return this[key]; },
            setItem(key, value) { this[key] = value; },
            removeItem(key) { delete this[key]; }
        });
        Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true });
        t.after(() => {
            if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
            else delete globalThis.localStorage;
        });
        const requests = [];
        let online = false;
        t.mock.method(globalThis, 'fetch', async (_, options) => {
            requests.push(JSON.parse(options.body));
            if (!online) throw new Error('offline');
            return Response.json({ rank: 1, zen: [], scores: [] });
        });
        assert.equal((await saveRun({ timeSeconds: 50, livesLeft: 2 })).ok, false);
        assert.equal((await saveRun({ timeSeconds: 75, marks: 300 })).ok, false);
        assert.equal(Object.keys(local).length, 2);
        online = true;
        assert.equal(await retryPendingScores(), 2);
        assert.deepEqual(requests.slice(0, 2), requests.slice(2));
        assert.equal(await retryPendingScores(), 0);
        assert.equal(Object.keys(local).length, 0);
    });

    it('formats tenths consistently at minute boundaries', async () => {
        const { formatHuntTime } = await import('../src/systems/highScores.js');
        assert.equal(formatHuntTime(60.1), '1:00.1');
        assert.equal(formatHuntTime(1.2), '1.2s');
    });
});

describe('rat abilities', () => {
    const cat = new THREE.Vector3();
    const sight = { canSee: true, distance: 2.8 };
    function makeRat(kind, z = 2.8) {
        return {
            kind, kindConfig: RAT_KIND[kind], worldTime: 10, escapeSide: 1,
            state: 'IDLE', ratContainer: { position: new THREE.Vector3(0, 0, z) },
            currentEscapeDir: new THREE.Vector3(), fleeBaseDir: new THREE.Vector3(),
            showChatBubble() {}, hideChat() {}, rotateTowards() {}, markAlerted() {}
        };
    }

    it('waits for a visible approach, rolls once and dodges a charging cat', () => {
        const rat = makeRat('dumb');
        const player = { isDeployed: true, container: { position: cat } };
        const noRoll = () => assert.fail('unexpected roll');
        assert.equal(tryFakeStupidity(rat, { ...sight, bushHidden: true }, player, noRoll), false);
        assert.ok(tryFakeStupidity(rat, sight, player, () => 0.11));
        assert.equal(rat.state, 'PLAYING_DUMB');
        player.pounceAimRat = rat;
        player.pounceAimCharge = 0.45;
        assert.ok(tryFakeStupidity(rat, sight, player, noRoll));
        assert.equal(rat.state, 'ESCAPING');
        assert.ok(Math.abs(rat.fleeBaseDir.x) > 0.8);
        assert.ok(rat.fakeDashUntil > rat.worldTime);
    });

    it('does not reroll a failed trick every frame', () => {
        const rat = makeRat('dumb');
        const player = { isDeployed: true };
        assert.equal(tryFakeStupidity(rat, sight, player, () => 0.12), false);
        assert.equal(tryFakeStupidity(rat, sight, player, () => 0), false);
    });

    it('whistles once after 1.5 seconds, reports the latest position and respects cooldown', () => {
        const scout = makeRat('scout');
        const reports = [];
        const dog = { receiveCatReport: (pos) => reports.push(pos) };
        scout.beginFlee = () => { scout.isEscaping = true; };
        assert.equal(startWhistle(scout, 0, dog), false);
        scout.hasWhistle = true;
        assert.ok(startWhistle(scout, 0, dog));
        for (let i = 0; i < 89; i++) updateWhistle(scout, 1 / 60, sight, cat, dog);
        assert.equal(reports.length, 0);
        assert.ok(updateWhistle(scout, 1 / 60, sight, { x: 1, z: 2 }, dog));
        assert.equal(updateWhistle(scout, 0.05, sight, cat, dog), false);
        assert.deepEqual(reports, [{ x: 1, z: 2 }]);
        assert.ok(scout.isEscaping);
        scout.isEscaping = false;
        assert.equal(startWhistle(scout, 34.99, dog), false);
        assert.ok(startWhistle(scout, 35, dog));
    });

    it('cancels the warning on concealment, lost sight, pin or abduction', () => {
        const dog = { receiveCatReport: () => assert.fail('interrupted whistle') };
        for (const reason of ['bushHidden', 'lostSight', 'isPinned', 'isAbducted']) {
            const scout = makeRat('scout');
            scout.hasWhistle = true;
            startWhistle(scout, 0, dog);
            updateWhistle(scout, 1.49, sight, cat, dog);
            const senses = { ...sight };
            if (reason === 'bushHidden') senses.bushHidden = true;
            else if (reason === 'lostSight') senses.canSee = false;
            else scout[reason] = true;
            assert.equal(updateWhistle(scout, 0.02, senses, cat, dog), false);
            assert.equal(scout.isWarning, false);
        }
    });

    it('splits the wings, staggers attacks and promotes a new lead', () => {
        const pack = [2.6, 2.7, 2.8].map((z) => makeRat('pouncer', z));
        assignPouncerDuties(pack, cat);
        for (const rat of pack) beginPouncerEngage(rat, cat);
        assignPouncerDuties(pack, cat, 0.05, () => 0.39);
        const [lead, left, right] = pack;
        const plan = lead.flankPlan;
        assert.ok(plan.enabled);
        for (const r of pack) updatePouncerEngage(r, 0.05, cat, {}, sight);
        assert.ok(left.ratContainer.position.x * right.ratContainer.position.x < 0);
        for (const r of pack) {
            r.flankTime = r.bandHoldTimer = r.circleStalkTimer = 2;
            updatePouncerEngage(r, 0.05, cat, {}, sight);
        }
        assert.equal(lead.pouncerJumpPhase, 'windup');
        assert.equal(left.pouncerJumpPhase, 'circle');
        assert.equal(right.pouncerJumpPhase, 'circle');
        lead.isPinned = true;
        assignPouncerDuties(pack, cat, 0.05, () => assert.fail('rerolled group'));
        assert.deepEqual([left.flankSlot, right.flankSlot].sort(), [0, 1]);
        assert.equal(plan.strikeDelay, 0.45);
    });

    it('breaks every attack phase on cover and searches only the last sighting', () => {
        for (const [phase, cover] of [['circle', 'isTreeClimbing'], ['windup', 'isTreePerched'],
            ['leap', 'bushCoverActive'], ['feint', 'invisible']]) {
            const rat = makeRat('pouncer');
            const target = cat.clone();
            assignPouncerDuties([rat], target);
            beginPouncerEngage(rat, target);
            rat.pouncerJumpPhase = phase;
            rat.rallyPoint = rat.flankPlan = {};
            target.x = 8;
            assignPouncerDuties([rat], null);
            updatePouncerEngage(rat, 0.05, target, { [cover]: true }, sight);
            assert.equal(rat.state, 'SEARCHING');
            assert.equal(rat.isEngaging, false);
            assert.equal(rat.pouncerHunter, false);
            assert.equal(rat.flankPlan, null);
            assert.equal(rat.rallyPoint, null);
            assert.deepEqual(rat.lastSeenCat, { x: 0, z: 0 });
            const hidden = { ...sight, bushHidden: true };
            updatePouncerSearch(rat, 0.05, target, hidden);
            assert.equal(rat.ratContainer.position.x, 0);
            assert.ok(rat.ratContainer.position.z < 2.8);
            updatePouncerSearch(rat, 3.6, target, hidden);
            assert.equal(rat.state, 'IDLE');
            assert.equal(rat.lastSeenCat, null);
        }
    });

    it('requires fresh sight to resume a search attack', () => {
        const rat = makeRat('pouncer');
        assignPouncerDuties([rat], cat);
        beginPouncerEngage(rat, cat);
        updatePouncerEngage(rat, 0.05, cat, {}, { bushHidden: true });
        assignPouncerDuties([rat], cat);
        updatePouncerSearch(rat, 0.1, cat, { proximity: true, distance: 2 });
        assert.equal(rat.state, 'SEARCHING');
        updatePouncerSearch(rat, 0.1, cat, sight);
        assert.equal(rat.state, 'ENGAGING');
        assert.equal(rat.pouncerJumpPhase, 'circle');
    });

    it('an immune cat keeps its shield and cannot be stunned or confused by a leap', () => {
        const rat = makeRat('pouncer', 0.1);
        rat.pouncerHunter = true;
        beginPouncerEngage(rat, cat);
        rat.pouncerJumpPhase = 'leap';
        rat.collisionSphere = new THREE.Sphere(rat.ratContainer.position, 0.35);
        const fail = () => assert.fail('hit through immunity');
        const player = {
            collisionSphere: new THREE.Sphere(cat, 0.5),
            stunImmunityLeft: 0.1, stun: fail, confuse: fail, consumeShield: fail
        };
        updatePouncerEngage(rat, 0.05, cat, player, sight);
        assert.equal(rat.hasStunnedCat, false);
    });
});

describe('Shiba pursuit', () => {
    function setup(z = 4) {
        const cat = { isDeployed: true, container: { position: new THREE.Vector3(0, 0, z) } };
        const dog = {
            container: { position: new THREE.Vector3() }, worldTime: 0, headingYaw: 0,
            state: 'wander', huntPoint: new THREE.Vector3(), speech: { hide() {} },
            cues: [], cue(name) { this.cues.push(name); }, face() {}, stopBark() {},
            loseTrail() { this.state = 'wander'; },
            beginHunt() { this.state = 'hunt'; },
            moveToward(x, z, speed) { this.target = { x, z, speed }; return 2; }
        };
        resetPursuit(dog);
        const tick = (count = 1) => {
            for (let i = 0; i < count; i++) {
                dog.worldTime += 0.05;
                pursue(dog, cat, [], 0.05);
            }
        };
        return { dog, cat, tick };
    }

    it('scales normal hunts, Zen and repeated escapes with a capped finale', () => {
        assert.deepEqual([0, 5, 10, 15, 20].map(n => aggression('hunt', n, 0, 0)), [0, 1, 2, 3, 4]);
        assert.equal(aggression('hunt', 0, 0, 2), 1);
        assert.equal(aggression('zen', 25, 2500, 0), 2);
        assert.equal(aggression('zen', 99, 50000, 2), 4);
    });

    it('warns for 0.55s and travels 5.2 units on a fixed heading before sliding', () => {
        const { dog, cat, tick } = setup();
        tick();
        assert.equal(dog.state, 'windup');
        cat.container.position.x = 5;
        tick(10);
        assert.equal(dog.state, 'windup');
        assert.equal(dog.container.position.z, 0);
        tick();
        assert.equal(dog.state, 'dash');
        tick(16);
        assert.equal(dog.state, 'slide');
        assert.ok(Math.abs(dog.container.position.z - 5.2) < 1e-6);
        assert.equal(dog.container.position.x, 0);
        assert.equal(canGrab(dog, cat), false);
        tick(18);
        assert.equal(dog.state, 'search');
        assert.ok(Math.abs(dog.searchUntil - dog.worldTime - 6) < 1e-8);
    });

    it('uses a two-second inspection on witnessed cover and cannot see movement inside it', () => {
        const { dog, cat, tick } = setup(2);
        tick();
        cat.bushCoverActive = true;
        tick();
        assert.equal(dog.state, 'inspect');
        cat.container.position.x = 3;
        tick(39);
        assert.equal(canGrab(dog, cat), false);
        tick();
        assert.equal(dog.state, 'dash');
        assert.equal(dog.dashX, 0);
        assert.equal(canGrab(dog, cat), true); // contact distance is checked separately
        cat.isTreePerched = true;
        assert.equal(canGrab(dog, cat), false);
        cat.invisible = true;
        tick();
        assert.equal(dog.state, 'wander');
    });

    it('ignores unwitnessed, quiet cover and protects a recovering cat', () => {
        const { dog, cat, tick } = setup(1);
        cat.bushCoverActive = true;
        tick(50);
        assert.equal(dog.state, 'wander');
        assert.equal(canGrab(dog, cat), false);
        cat.bushCoverActive = false;
        tick();
        assert.equal(canGrab(dog, cat), true);
        cat.stunImmunityLeft = 0.01;
        assert.equal(canGrab(dog, cat), false);
        cat.stunImmunityLeft = 0;
        dog.catchImmunity = 2;
        assert.equal(canGrab(dog, cat), false);
    });

    it('investigates sound snapshots without following a silent cat outside hearing range', () => {
        const { dog, cat, tick } = setup(-13);
        hear(dog, cat, 'sprint');
        assert.equal(dog.noise, null);
        hear(dog, cat, 'miss');
        cat.container.position.z = -20;
        tick();
        assert.equal(dog.state, 'suspicious');
        assert.equal(dog.huntPoint.z, -13);
        assert.equal(dog.seeingCat, false);
    });

    it('only detects fresh nearby scent and loses it in water and trees', () => {
        const { cat } = setup(3);
        const trail = new ScentTrail();
        const origin = new THREE.Vector3();
        cat.isMoving = true;
        trail.record(cat, 0);
        assert.equal(trail.find(origin), null);
        cat.isRunning = true;
        trail.record(cat, 1);
        assert.equal(trail.find(origin).z, 3);
        trail.record(cat, 2);
        cat.isMoving = false;
        trail.record(cat, 8);
        assert.equal(trail.find(origin), null);
        cat.isMoving = true;
        for (const key of ['isDrinking', 'isTreeClimbing', 'invisible']) {
            trail.record(cat, 10);
            assert.equal(trail.points.length, 1);
            cat[key] = true;
            trail.record(cat, 11);
            assert.equal(trail.points.length, 0);
            cat[key] = false;
        }
    });

    it('leads moving targets late in the hunt and stops predicting when sight is lost', () => {
        const { dog, cat, tick } = setup(10);
        dog.tier = 3;
        tick();
        cat.container.position.x = 0.2;
        tick();
        assert.ok(dog.target.x > 0.2);
        assert.equal(dog.target.speed, 4.4);
        cat.container.position.x = 9;
        tick();
        assert.equal(dog.target.x, 0.2);
        assert.equal(dog.cues.filter(c => c === 'alarm').length, 1);
    });

    it('scatters dumb rats, alerts scouts and rallies pouncers without moving pinned rats', () => {
        const rats = ['dumb', 'scout', 'pouncer', 'dumb'].map(kind => ({
            kind, ratContainer: { position: new THREE.Vector3() }, worldTime: 3,
            markAlerted() { this.alerted = true; }, showChatBubble() {}, beginFlee() { this.fled = true; }
        }));
        rats[3].isPinned = true;
        territorialBark(new THREE.Vector3(), new THREE.Vector3(1, 0, 3), rats);
        assert.ok(rats[0].fled);
        assert.equal(rats[0].informedByScout, rats[1]);
        assert.deepEqual(rats[2].rallyPoint, { x: 1, z: 3, until: 7 });
        assert.equal(rats[3].alerted, undefined);
    });
});
