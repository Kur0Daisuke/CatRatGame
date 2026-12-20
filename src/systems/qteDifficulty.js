/**
 * Adaptive skill-check difficulty.
 * New players start on Gentle. Successful streaks rank the checks up toward
 * Sharp, the original tuning. Misses can ease the level back down. The level
 * is saved in this browser.
 */

/** Index 0 is easiest. The last entry is the original difficulty. */
export const QTE_LEVELS = [
    { name: 'Gentle', speedMul: 0.62, zoneMul: 1.6 },
    { name: 'Relaxed', speedMul: 0.74, zoneMul: 1.4 },
    { name: 'Steady', speedMul: 0.87, zoneMul: 1.2 },
    { name: 'Sharp', speedMul: 1, zoneMul: 1 }
];
export const QTE_DEFAULT_LEVEL = 0;
export const QTE_TOP_LEVEL = QTE_LEVELS.length - 1;

/** Step down when this many of the last QTE_WINDOW checks were missed. */
export const QTE_WINDOW = 5;
export const QTE_MISSES_TO_EASE = 3;
/** Step up after this many successful checks in a row. */
export const QTE_STREAK_TO_HARDEN = 4;

export const QTE_SKILL_KEY = 'catrat-qte-skill-v2';

function clampLevel(level) {
    if (!Number.isInteger(level)) return QTE_DEFAULT_LEVEL;
    return Math.max(0, Math.min(QTE_TOP_LEVEL, level));
}

/** Fresh state for a new player: Gentle, no history. */
export function initialQteSkill() {
    return { level: QTE_DEFAULT_LEVEL, recent: [] };
}

/**
 * Records one whole skill check (every round of a pounce or a dog escape).
 * Returns the next state and how the level moved (-1, 0 or 1).
 * History is cleared on every level change so one bad patch only drops one level.
 */
export function recordQteResult(skill, success) {
    const recent = [...(skill.recent ?? []), success === true].slice(-QTE_WINDOW);
    const level = clampLevel(skill.level);

    const misses = recent.filter((hit) => !hit).length;
    if (misses >= QTE_MISSES_TO_EASE && level > 0) {
        return { skill: { level: level - 1, recent: [] }, change: -1 };
    }

    let streak = 0;
    for (let i = recent.length - 1; i >= 0 && recent[i]; i--) streak++;
    if (streak >= QTE_STREAK_TO_HARDEN && level < QTE_TOP_LEVEL) {
        return { skill: { level: level + 1, recent: [] }, change: 1 };
    }

    return { skill: { level, recent }, change: 0 };
}

/**
 * Player-facing skill rank for a level: 1 is the easiest, QTE_LEVELS.length is the top.
 * Used on the achievements screen.
 */
export function qteRankInfo(level) {
    const clamped = clampLevel(level);
    const top = clamped === QTE_TOP_LEVEL;
    return {
        name: QTE_LEVELS[clamped].name,
        rank: clamped + 1,
        total: QTE_LEVELS.length,
        top,
        hint: top
            ? 'Top rank. Skill checks run at full speed.'
            : `Skill checks are eased. Land ${QTE_STREAK_TO_HARDEN} in a row to rank up.`
    };
}

/** Applies a level to a QTE config ({ speed, zoneWidth, ... }). Other fields pass through. */
export function scaleQteConfig(cfg, level) {
    const tier = QTE_LEVELS[clampLevel(level)];
    return {
        ...cfg,
        speed: cfg.speed * tier.speedMul,
        zoneWidth: cfg.zoneWidth * tier.zoneMul
    };
}

/** Reads saved state, falling back to Gentle on missing or bad data. */
export function loadQteSkill(storage) {
    try {
        const saved = storage?.getItem(QTE_SKILL_KEY);
        if (saved) {
            const data = JSON.parse(saved);
            const recent = Array.isArray(data?.recent)
                ? data.recent.filter((hit) => typeof hit === 'boolean').slice(-QTE_WINDOW)
                : [];
            return { level: clampLevel(data?.level), recent };
        }
    } catch { /* corrupt or blocked storage */ }
    return initialQteSkill();
}

export function saveQteSkill(storage, skill) {
    try {
        storage?.setItem(QTE_SKILL_KEY, JSON.stringify(skill));
    } catch { /* keep in memory */ }
}

/** Stateful tracker backed by a Storage-like object (getItem / setItem). */
export function createQteSkill(storage) {
    let skill = loadQteSkill(storage);
    return {
        get level() { return skill.level; },
        get levelName() { return QTE_LEVELS[skill.level].name; },
        scale(cfg) { return scaleQteConfig(cfg, skill.level); },
        record(success) {
            const result = recordQteResult(skill, success);
            skill = result.skill;
            saveQteSkill(storage, skill);
            return result.change;
        },
        reset() {
            skill = initialQteSkill();
            saveQteSkill(storage, skill);
        }
    };
}

let browserStorage;
try { browserStorage = globalThis.localStorage; } catch { /* restricted browser */ }
/** Shared by the rat pounce check and the dog escape check. */
export const qteSkill = createQteSkill(browserStorage);
