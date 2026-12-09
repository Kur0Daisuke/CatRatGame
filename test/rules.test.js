import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import {
    clampPositionToArena,
    computeBushBlend,
    isInBushCover,
    resolveSphereOverlapXZ,
    setTerrainSampler
} from '../src/core/collision.js';
import { PLAY_RADIUS } from '../src/core/worldBounds.js';
import {
    canRatHearCat,
    computeCatSourceDecibels,
    computePerceivedDecibels,
    hearingRangeFromSourceDb
} from '../src/systems/catSound.js';
import { effectiveVisionHalfAngle, isPointInVisionConeFromYaw } from '../src/game/ratVision.js';
import {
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
