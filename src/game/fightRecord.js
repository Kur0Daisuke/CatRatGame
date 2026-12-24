const STORAGE_KEY = 'catrat-fight';

/** 0 unbeaten, 1 tournament won, 2 Champion beaten. */
export function fightRecord() {
    try {
        const value = Number(localStorage.getItem(STORAGE_KEY));
        return value === 1 || value === 2 ? value : 0;
    } catch {
        return 0;
    }
}

export function noteFight(result) {
    const rank = {won:1, champion:2}[result] ?? 0;
    if (rank <= fightRecord()) return;
    try {
        localStorage.setItem(STORAGE_KEY, String(rank));
    } catch {
        /* private mode */
    }
}
