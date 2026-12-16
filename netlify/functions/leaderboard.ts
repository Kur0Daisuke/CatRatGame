import type { Config, Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import {
    MAX_ENTRIES,
    compareScores,
    compareZenScores,
    rankInTopList,
    validateScoreBody,
    validateZenScoreBody,
    type LeaderboardEntry,
    type LeaderboardRow,
    type ZenScoreEntry,
    type ZenScoreRow
} from './_shared/leaderboard';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' };
const STORE = 'cat-rat-leaderboard';
const BOARD_KEY = 'board';
const LEGACY_KEY = 'scores';
const WRITE_ATTEMPTS = 6;

type Board = {
    nextId: number;
    clears: LeaderboardRow[];
    zen: ZenScoreRow[];
};

function json(body: unknown, status = 200) {
    return Response.json(body, { status, headers: JSON_HEADERS });
}

function store() {
    return getStore({ name: STORE, consistency: 'strong' });
}

function emptyBoard(): Board {
    return { nextId: 1, clears: [], zen: [] };
}

function topClears(rows: LeaderboardRow[]) {
    return [...rows].sort(compareScores).slice(0, MAX_ENTRIES);
}

function topZen(rows: ZenScoreRow[]) {
    return [...rows].sort(compareZenScores).slice(0, MAX_ENTRIES);
}

function asBoard(value: unknown): Board | null {
    if (!value || typeof value !== 'object') return null;
    const data = value as Partial<Board>;
    const nextId = Number(data.nextId);
    return {
        nextId: Number.isInteger(nextId) && nextId > 0 ? nextId : 1,
        clears: Array.isArray(data.clears) ? data.clears.filter(isClearRow) : [],
        zen: Array.isArray(data.zen) ? data.zen.filter(isZenRow) : []
    };
}

function isClearRow(row: unknown): row is LeaderboardRow {
    if (!row || typeof row !== 'object') return false;
    const item = row as Partial<LeaderboardRow>;
    return (
        typeof item.id === 'number' &&
        typeof item.timeSeconds === 'number' &&
        typeof item.livesLeft === 'number' &&
        typeof item.catLabel === 'string' &&
        typeof item.savedAt === 'string'
    );
}

function isZenRow(row: unknown): row is ZenScoreRow {
    if (!row || typeof row !== 'object') return false;
    const item = row as Partial<ZenScoreRow>;
    return (
        typeof item.id === 'number' &&
        typeof item.marks === 'number' &&
        typeof item.timeSeconds === 'number' &&
        typeof item.catLabel === 'string' &&
        typeof item.savedAt === 'string'
    );
}

async function readLegacyBlobScores(): Promise<LeaderboardRow[]> {
    try {
        const data = await store().get(LEGACY_KEY, { type: 'json', consistency: 'strong' });
        if (!Array.isArray(data)) return [];
        const rows: LeaderboardRow[] = [];
        let nextId = 1;
        for (const row of data) {
            const parsed = validateScoreBody(row);
            if ('error' in parsed) continue;
            const savedAt =
                row && typeof row === 'object' && typeof (row as { savedAt?: unknown }).savedAt === 'string'
                    ? (row as { savedAt: string }).savedAt
                    : new Date().toISOString();
            rows.push({
                id: nextId++,
                timeSeconds: parsed.timeSeconds,
                livesLeft: parsed.livesLeft,
                catLabel: parsed.catLabel,
                savedAt
            });
        }
        return topClears(rows);
    } catch (err) {
        console.error('legacy blob leaderboard skipped', err);
        return [];
    }
}

async function readBoard(): Promise<{ board: Board; etag: string | null; exists: boolean }> {
    const entry = await store().getWithMetadata(BOARD_KEY, { type: 'json', consistency: 'strong' });
    if (entry) {
        return { board: asBoard(entry.data) ?? emptyBoard(), etag: entry.etag ?? null, exists: true };
    }
    const legacy = await readLegacyBlobScores();
    const board = emptyBoard();
    if (legacy.length) {
        board.clears = legacy;
        board.nextId = Math.max(...legacy.map((row) => row.id)) + 1;
    }
    return { board, etag: null, exists: false };
}

async function writeBoard(change: (board: Board) => void): Promise<Board> {
    const blobs = store();
    for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt++) {
        const { board, etag, exists } = await readBoard();
        change(board);
        board.clears = topClears(board.clears);
        board.zen = topZen(board.zen);
        // A missing etag with an existing key happens in local dev. onlyIfNew can never win then.
        const result = etag
            ? await blobs.setJSON(BOARD_KEY, board, { onlyIfMatch: etag })
            : exists
                ? await blobs.setJSON(BOARD_KEY, board)
                : await blobs.setJSON(BOARD_KEY, board, { onlyIfNew: true });
        if (result.modified || (exists && !etag)) return board;
        if (attempt < WRITE_ATTEMPTS - 1) {
            await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
        }
    }
    throw new Error('leaderboard busy');
}

function addClear(board: Board, entry: LeaderboardEntry) {
    const previous = entry.runId && board.clears.find((row) => row.runId === entry.runId);
    if (previous) return previous.id;
    const id = board.nextId++;
    board.clears.push({
        id,
        runId: entry.runId,
        timeSeconds: entry.timeSeconds,
        livesLeft: entry.livesLeft,
        catLabel: entry.catLabel,
        savedAt: new Date().toISOString()
    });
    return id;
}

function addZen(board: Board, entry: ZenScoreEntry) {
    const previous = entry.runId && board.zen.find((row) => row.runId === entry.runId);
    if (previous) return previous.id;
    const id = board.nextId++;
    board.zen.push({
        id,
        runId: entry.runId,
        marks: entry.marks,
        timeSeconds: entry.timeSeconds,
        catLabel: entry.catLabel,
        savedAt: new Date().toISOString()
    });
    return id;
}

async function handleGet() {
    const { board } = await readBoard();
    return json({ clears: topClears(board.clears), zen: topZen(board.zen) });
}

async function handleZenPost(body: unknown) {
    const parsed = validateZenScoreBody(body);
    if ('error' in parsed) return json({ error: parsed.error }, 400);
    try {
        let insertedId = 0;
        const board = await writeBoard((current) => {
            insertedId = addZen(current, parsed);
        });
        return json({ rank: rankInTopList(board.zen, insertedId), zen: board.zen, clears: board.clears }, 201);
    } catch (err) {
        console.error('zen marks POST failed', err);
        return json({ error: 'Failed to save marks' }, 500);
    }
}

async function handlePost(req: Request) {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return json({ error: 'Invalid JSON' }, 400);
    }

    if (body && typeof body === 'object' && (body as { mode?: unknown }).mode === 'zen') {
        return handleZenPost(body);
    }

    const parsed = validateScoreBody(body);
    if ('error' in parsed) return json({ error: parsed.error }, 400);

    try {
        let insertedId = 0;
        const board = await writeBoard((current) => {
            insertedId = addClear(current, parsed);
        });
        return json({ rank: rankInTopList(board.clears, insertedId), scores: board.clears }, 201);
    } catch (err) {
        console.error('leaderboard POST failed', err);
        return json({ error: 'Failed to save score' }, 500);
    }
}

export default async function handler(req: Request, _context: Context) {
    try {
        if (req.method === 'GET') return await handleGet();
        if (req.method === 'POST') return await handlePost(req);
        return new Response('Method not allowed', { status: 405 });
    } catch (err) {
        console.error('leaderboard failed', err);
        const message = req.method === 'POST' ? 'Failed to save score' : 'Failed to load leaderboard';
        return json({ error: message }, 500);
    }
}

export const config: Config = {
    path: '/api/leaderboard',
    method: ['GET', 'POST']
};
