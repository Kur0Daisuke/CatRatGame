import { compareScores, compareZenScores } from '../../netlify/functions/_shared/leaderboard.ts';

const LEADERBOARD_URL = '/api/leaderboard';
const MAX_ENTRIES = 8;

export { compareScores };

/** @type {{ timeSeconds: number, livesLeft: number, catLabel: string, savedAt?: string, id?: number }[]} */
let cachedScores = [];
/** @type {{ marks: number, timeSeconds: number, catLabel: string, savedAt?: string, id?: number }[]} */
let cachedZen = [];
/** @type {'idle' | 'loading' | 'ready' | 'error'} */
let loadState = 'idle';
let loadError = null;

export function formatHuntTime(seconds) {
    const total = Math.max(0, seconds);
    const mins = Math.floor(total / 60);
    const secs = Math.floor(total % 60);
    const tenths = Math.floor((total % 1) * 10);
    if (mins > 0) {
        return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
    }
    return `${secs}.${tenths}s`;
}

export function getHighScores() {
    return cachedScores
        .filter((e) => typeof e.timeSeconds === 'number' && e.timeSeconds >= 0)
        .sort(compareScores)
        .slice(0, MAX_ENTRIES);
}

export function getZenScores() {
    return cachedZen
        .filter((e) => Number.isInteger(e.marks) && e.marks > 0)
        .sort(compareZenScores)
        .slice(0, MAX_ENTRIES);
}

export function getLeaderboardLoadState() {
    return { state: loadState, error: loadError };
}

/**
 * @returns {Promise<typeof cachedScores>}
 */
export async function loadLeaderboard() {
    loadState = 'loading';
    loadError = null;
    try {
        const res = await fetch(LEADERBOARD_URL, {
            method: 'GET',
            headers: { Accept: 'application/json' }
        });
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (Array.isArray(data)) {
            cachedScores = data.map(normalizeRow);
            cachedZen = [];
        } else if (data && typeof data === 'object') {
            cachedScores = Array.isArray(data.clears) ? data.clears.map(normalizeRow) : [];
            cachedZen = Array.isArray(data.zen) ? data.zen.map(normalizeZenRow) : [];
        } else {
            throw new Error('Invalid response');
        }
        loadState = 'ready';
        return getHighScores();
    } catch (err) {
        loadState = 'error';
        loadError = err?.message || 'unavailable';
        cachedScores = [];
        return [];
    }
}

/**
 * @param {{ timeSeconds: number, livesLeft: number, catLabel?: string }} entry
 * @returns {Promise<{ rank: number|null, scores: ReturnType<typeof getHighScores> }>}
 */
export async function submitScore(entry) {
    const res = await fetch(LEADERBOARD_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
            timeSeconds: entry.timeSeconds,
            livesLeft: entry.livesLeft ?? 0,
            catLabel: entry.catLabel ?? 'Cat'
        })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
    }
    if (Array.isArray(data.scores) || Array.isArray(data.clears)) {
        cachedScores = (data.clears || data.scores).map(normalizeRow);
        if (Array.isArray(data.zen)) cachedZen = data.zen.map(normalizeZenRow);
        loadState = 'ready';
        loadError = null;
    } else {
        await loadLeaderboard();
    }
    const rank = typeof data.rank === 'number' ? data.rank : null;
    return { rank, scores: getHighScores() };
}

export async function submitZenScore(entry) {
    const res = await fetch(LEADERBOARD_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
            mode: 'zen',
            marks: entry.marks,
            timeSeconds: entry.timeSeconds,
            catLabel: entry.catLabel ?? 'Cat'
        })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
    }
    if (Array.isArray(data.zen)) cachedZen = data.zen.map(normalizeZenRow);
    if (Array.isArray(data.clears)) cachedScores = data.clears.map(normalizeRow);
    loadState = 'ready';
    loadError = null;
    const rank = typeof data.rank === 'number' ? data.rank : null;
    return { rank, scores: getZenScores() };
}

/** @deprecated Use submitScore — kept for any stray imports */
export async function addHighScore(entry) {
    const { rank } = await submitScore(entry);
    return rank;
}

function scoreList(rows, empty, line) {
    if (!rows.length) return `<p class="high-scores-empty">${empty}</p>`;
    return `<ol class="high-scores-list">${rows.map(line).join('')}</ol>`;
}

export function renderHighScoresHtml(board = 'hunt') {
    if (loadState === 'loading') {
        return '<p class="high-scores-empty">Loading the board…</p>';
    }
    if (loadState === 'error') {
        return '<p class="high-scores-empty">Leaderboard unavailable right now. Try again from the main menu after your next hunt.</p>';
    }
    if (board === 'zen') {
        return scoreList(
            getZenScores(),
            'No Zen marks yet. Leave a Zen run from the menu after you have caught something.',
            (row, i) =>
                `<li><span class="high-scores-rank">${String(i + 1).padStart(2, '0')}</span>` +
                `<span class="high-scores-time">${row.marks} marks</span>` +
                `<span class="high-scores-meta">${formatHuntTime(row.timeSeconds)} · ${escapeHtml(row.catLabel || 'Cat')}</span></li>`
        );
    }
    return scoreList(
        getHighScores(),
        'No clears yet. Catch 25 rats before the dog costs you all nine lives.',
        (row, i) =>
            `<li><span class="high-scores-rank">${String(i + 1).padStart(2, '0')}</span>` +
            `<span class="high-scores-time">${formatHuntTime(row.timeSeconds)}</span>` +
            `<span class="high-scores-meta">${row.livesLeft} lives · ${escapeHtml(row.catLabel || 'Cat')}</span></li>`
    );
}

function normalizeZenRow(row) {
    return {
        id: row.id,
        marks: Number(row.marks) || 0,
        timeSeconds: Number(row.timeSeconds) || 0,
        catLabel: String(row.catLabel || 'Cat'),
        savedAt: row.savedAt
    };
}

function normalizeRow(row) {
    return {
        id: row.id,
        timeSeconds: Number(row.timeSeconds),
        livesLeft: Number(row.livesLeft),
        catLabel: String(row.catLabel || 'Cat'),
        savedAt: row.savedAt
    };
}

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
