import { t } from './index.js';

export function dlg(key, vars) {
    return t(key, vars);
}

export function pickDlg(prefix, count, rng = Math.random) {
    return t(`${prefix}.${Math.floor(rng() * count)}`);
}
