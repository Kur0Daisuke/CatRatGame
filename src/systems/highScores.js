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
    const ticks = Math.floor(total * 10);
    const mins = Math.floor(ticks / 600);
    const secs = Math.floor(ticks / 10) % 60;
    const tenths = ticks % 10;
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
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
            runId: entry.runId,
            timeSeconds: entry.timeSeconds,
            livesLeft: entry.livesLeft ?? 0,
            catLabel: entry.catLabel ?? 'Cat'
        })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw Object.assign(new Error(data.error || 'Score submission failed'), { status: res.status });
    }
    if (!Array.isArray(data.scores) && !Array.isArray(data.clears)) throw new Error('Invalid response');
    cachedScores = (data.clears || data.scores).map(normalizeRow);
    if (Array.isArray(data.zen)) cachedZen = data.zen.map(normalizeZenRow);
    loadState = 'ready';
    loadError = null;
    const rank = typeof data.rank === 'number' ? data.rank : null;
    return { rank, scores: getHighScores() };
}

export async function submitZenScore(entry) {
    const res = await fetch(LEADERBOARD_URL, {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
            mode: 'zen',
            marks: entry.marks,
            runId: entry.runId,
            timeSeconds: entry.timeSeconds,
            catLabel: entry.catLabel ?? 'Cat'
        })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw Object.assign(new Error(data.error || 'Score submission failed'), { status: res.status });
    }
    if (!Array.isArray(data.zen)) throw new Error('Invalid response');
    cachedZen = data.zen.map(normalizeZenRow);
    if (Array.isArray(data.clears)) cachedScores = data.clears.map(normalizeRow);
    loadState = 'ready';
    loadError = null;
    const rank = typeof data.rank === 'number' ? data.rank : null;
    return { rank, scores: getZenScores() };
}

// One key per run keeps concurrent tabs from overwriting other pending scores.
const prefix = 'catrat-pending-score-';
const sending = new Set();
let pendingChanged = () => {};
const isOffline = () => globalThis.navigator?.onLine === false;

function pendingRuns() {
    const runs = [];
    try {
        for (const key of Object.keys(localStorage)) {
            if (!key.startsWith(prefix)) continue;
            try {
                const entry = JSON.parse(localStorage.getItem(key));
                if (entry?.runId && prefix + entry.runId === key &&
                    ['zen','hunt'].includes(entry.mode) && Number.isFinite(entry.timeSeconds) &&
                    Number.isSafeInteger(entry.mode === 'zen' ? entry.marks : entry.livesLeft)) {
                    runs.push(entry);
                }
            } catch { /* An unreadable run must not block the other scores. */ }
        }
    } catch { /* Browser storage is disabled. */ }
    return runs;
}

const queuedMessage = 'Saved on this device. Uploads automatically when connected.';

async function sendRun(entry, stored) {
    const key = prefix + entry.runId;
    sending.add(key);
    let remove = false;
    try {
        const { rank } = await (entry.mode === 'zen' ? submitZenScore(entry) : submitScore(entry));
        remove = true;
        return { ok: true, message: rank ? 'Saved · Rank #' + rank : 'Saved outside the top eight.' };
    } catch (error) {
        if (error.status === 400) {
            remove = true;
            return { ok: false, message: 'Score rejected by the leaderboard.' };
        }
        return { ok: false, message: stored
            ? queuedMessage
            : 'Score could not be saved online or on this device.' };
    } finally {
        sending.delete(key);
        if (remove && stored) {
            try { localStorage.removeItem(key); } catch { /* storage disabled */ }
        }
    }
}

export function saveRun(result) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const runId = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const entry = { ...result, mode: result.marks == null ? 'hunt' : 'zen', runId };
    let stored = false;
    try {
        localStorage.setItem(prefix + runId, JSON.stringify(entry));
        stored = true;
    } catch { /* try the network even when storage is disabled */ }
    if (stored && isOffline()) {
        pendingChanged();
        return Promise.resolve({ ok: false, message: queuedMessage });
    }
    return sendRun(entry, stored).finally(() => pendingChanged());
}

export async function retryPendingScores() {
    let saved = 0;
    for (const entry of pendingRuns()) {
        if (isOffline()) break;
        const key = prefix + entry.runId;
        if (sending.has(key)) continue;
        try {
            // A different tab or a reset may have removed this run while we waited.
            if (!localStorage.getItem(key)) continue;
            const result = await sendRun(entry, true);
            if (result.ok) saved++;
            else if (localStorage.getItem(key)) break; // Server unavailable. Back off.
        } catch { /* Storage may become unavailable mid-sync. */ }
    }
    return saved;
}

// Reconnection can precede the leaderboard becoming reachable. Retry transient
// failures even if no further browser online event arrives.
export function startScoreSync({ onSaved, onChange }) {
    let timer;
    let busy = false;
    let delay = 5000;
    function schedule() {
        clearTimeout(timer);
        onChange();
        if (!busy && !isOffline() && pendingRuns().length) {
            timer = setTimeout(sync, delay);
        }
    }
    async function sync() {
        if (busy || isOffline()) return;
        busy = true;
        try {
            const count = await retryPendingScores();
            if (count) onSaved(count);
            delay = count || !pendingRuns().length ? 5000 : Math.min(300000, delay * 2);
        } finally {
            busy = false;
            schedule();
        }
    }
    function resume() {
        if (document.hidden) return;
        delay = 5000;
        void sync();
    }
    pendingChanged = schedule;
    window.addEventListener('online', sync);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('storage', event => {
        if (event.key === null || event.key.startsWith(prefix)) schedule();
    });
    void sync();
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
    const pending = pendingRuns().filter(run => run.mode === board);
    const rows = pending.map(run => board === 'zen'
        ? run.marks + ' marks · ' + formatHuntTime(run.timeSeconds)
        : formatHuntTime(run.timeSeconds) + ' · ' + run.livesLeft + ' lives');
    const local = rows.length ? '<div class="pending-scores"><strong>Saved on this device · ' +
        rows.length + ' pending</strong><p>' + rows.join('</p><p>') +
        '</p><small>Uploads automatically when connected.</small></div>' : '';
    return local + renderRankings(board);
}

function renderRankings(board) {
    if (loadState === 'loading') {
        return '<p class="high-scores-empty">Loading the board…</p>';
    }
    if (loadState === 'error') {
        return '<p class="high-scores-empty">Live rankings are unavailable right now.</p>';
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
