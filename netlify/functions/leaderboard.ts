import type { Config, Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import { getDatabase } from '@netlify/database';
import {
    MAX_ENTRIES,
    rankInTopList,
    validateScoreBody,
    validateZenScoreBody,
    type LeaderboardRow,
    type ZenScoreRow
} from './_shared/leaderboard';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' };
const LEGACY_STORE = 'cat-rat-leaderboard';
const LEGACY_KEY = 'scores';
/** Stable lock so two first requests cannot both copy the old blob list. */
const IMPORT_LOCK = 7482101;

const TOP_SQL = `
    SELECT id,
           time_seconds AS "timeSeconds",
           lives_left AS "livesLeft",
           cat_label AS "catLabel",
           created_at AS "savedAt"
    FROM hunt_scores
    ORDER BY time_seconds ASC, lives_left DESC, id ASC
    LIMIT $1
`;

function json(body: unknown, status = 200) {
    return Response.json(body, { status, headers: JSON_HEADERS });
}

function asRows(result: { rows?: Array<Record<string, unknown>> }): LeaderboardRow[] {
    return (result.rows ?? []).map((row) => ({
        id: Number(row.id),
        timeSeconds: Number(row.timeSeconds),
        livesLeft: Number(row.livesLeft),
        catLabel: String(row.catLabel || 'Cat'),
        savedAt:
            row.savedAt instanceof Date
                ? row.savedAt.toISOString()
                : typeof row.savedAt === 'string'
                  ? row.savedAt
                  : new Date().toISOString()
    }));
}

async function readLegacyBlobScores(): Promise<LeaderboardRow[]> {
    try {
        const store = getStore({ name: LEGACY_STORE, consistency: 'strong' });
        const data = await store.get(LEGACY_KEY, { type: 'json' });
        if (!Array.isArray(data)) return [];
        const rows: LeaderboardRow[] = [];
        for (const row of data) {
            const parsed = validateScoreBody(row);
            if ('error' in parsed) continue;
            const savedAt =
                row && typeof row === 'object' && typeof (row as { savedAt?: unknown }).savedAt === 'string'
                    ? (row as { savedAt: string }).savedAt
                    : new Date().toISOString();
            rows.push({
                id: 0,
                timeSeconds: parsed.timeSeconds,
                livesLeft: parsed.livesLeft,
                catLabel: parsed.catLabel,
                savedAt
            });
        }
        return rows;
    } catch (err) {
        console.error('legacy blob leaderboard skipped', err);
        return [];
    }
}

type SqlClient = {
    query: (text: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
};

async function importLegacyIfEmpty(client: SqlClient) {
    await client.query('SELECT pg_advisory_xact_lock($1)', [IMPORT_LOCK]);
    const count = await client.query('SELECT COUNT(*)::int AS n FROM hunt_scores');
    if (Number(count.rows[0]?.n) > 0) return;
    const legacy = await readLegacyBlobScores();
    for (const row of legacy) {
        await client.query(
            `INSERT INTO hunt_scores (time_seconds, lives_left, cat_label, created_at)
             VALUES ($1, $2, $3, $4)`,
            [row.timeSeconds, row.livesLeft, row.catLabel, row.savedAt]
        );
    }
}

const ZEN_SQL = `
    SELECT id,
           marks,
           time_seconds AS "timeSeconds",
           cat_label AS "catLabel",
           created_at AS "savedAt"
    FROM zen_marks
    ORDER BY marks DESC, time_seconds ASC, id ASC
    LIMIT $1
`;

function asZenRows(result: { rows?: Array<Record<string, unknown>> }): ZenScoreRow[] {
    return (result.rows ?? []).map((row) => ({
        id: Number(row.id),
        marks: Number(row.marks),
        timeSeconds: Number(row.timeSeconds),
        catLabel: String(row.catLabel || 'Cat'),
        savedAt:
            row.savedAt instanceof Date
                ? row.savedAt.toISOString()
                : typeof row.savedAt === 'string'
                  ? row.savedAt
                  : new Date().toISOString()
    }));
}

async function topScores(client: SqlClient) {
    const result = await client.query(TOP_SQL, [MAX_ENTRIES]);
    return asRows(result);
}

async function topZen(client: SqlClient) {
    const result = await client.query(ZEN_SQL, [MAX_ENTRIES]);
    return asZenRows(result);
}

async function handleGet() {
    const db = getDatabase();
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');
        await importLegacyIfEmpty(client);
        const clears = await topScores(client);
        const zen = await topZen(client);
        await client.query('COMMIT');
        return json({ clears, zen });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('leaderboard GET failed', err);
        return json({ error: 'Failed to load leaderboard' }, 500);
    } finally {
        client.release();
    }
}

async function handleZenPost(body: unknown) {
    const parsed = validateZenScoreBody(body);
    if ('error' in parsed) {
        return json({ error: parsed.error }, 400);
    }
    const db = getDatabase();
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');
        const inserted = await client.query(
            `INSERT INTO zen_marks (marks, time_seconds, cat_label)
             VALUES ($1, $2, $3)
             RETURNING id`,
            [parsed.marks, parsed.timeSeconds, parsed.catLabel]
        );
        const zen = await topZen(client);
        const clears = await topScores(client);
        await client.query('COMMIT');
        const id = Number(inserted.rows[0]?.id);
        return json({ rank: rankInTopList(zen, id), zen, clears }, 201);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('zen marks POST failed', err);
        return json({ error: 'Failed to save marks' }, 500);
    } finally {
        client.release();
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
    if ('error' in parsed) {
        return json({ error: parsed.error }, 400);
    }

    const db = getDatabase();
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');
        await importLegacyIfEmpty(client);
        const inserted = await client.query(
            `INSERT INTO hunt_scores (time_seconds, lives_left, cat_label)
             VALUES ($1, $2, $3)
             RETURNING id`,
            [parsed.timeSeconds, parsed.livesLeft, parsed.catLabel]
        );
        const scores = await topScores(client);
        await client.query('COMMIT');
        const id = Number(inserted.rows[0]?.id);
        return json({ rank: rankInTopList(scores, id), scores }, 201);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('leaderboard POST failed', err);
        return json({ error: 'Failed to save score' }, 500);
    } finally {
        client.release();
    }
}

export default async function handler(req: Request, _context: Context) {
    try {
        if (req.method === 'GET') return await handleGet();
        if (req.method === 'POST') return await handlePost(req);
        return new Response('Method not allowed', { status: 405 });
    } catch (err) {
        console.error('leaderboard failed', err);
        return json({ error: 'Failed to load leaderboard' }, 500);
    }
}

export const config: Config = {
    path: '/api/leaderboard',
    method: ['GET', 'POST']
};
