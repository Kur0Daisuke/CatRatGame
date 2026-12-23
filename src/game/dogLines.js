import { t } from '../i18n/index.js';

function keys(prefix, count) {
    return Array.from({ length: count }, (_, i) => `${prefix}.${i}`);
}

export const DOG_GREET = keys('dlg.dog.greet', 5);
export const RAT_GREET = {
    dumb: keys('dlg.dog.rat.dumb', 4),
    scout: keys('dlg.dog.rat.scout', 4),
    pouncer: keys('dlg.dog.rat.pouncer', 4)
};
export const SCOUT_SEEK_DOG = keys('dlg.dog.seek', 3);
export const SCOUT_REPORT_DOG = keys('dlg.dog.report', 3);
export const DOG_ACK = keys('dlg.dog.ack', 3);
export const DOG_LOST = keys('dlg.dog.lost', 3);
export const DOG_CAUGHT = keys('dlg.dog.caught', 3);
export const CAT_CAUGHT = keys('dlg.dog.catCaught', 3);
export const DOG_ESCAPE = keys('dlg.dog.escape', 3);
export const CAT_ESCAPE = keys('dlg.dog.catEscape', 3);
export const DOG_FAIL = keys('dlg.dog.fail', 3);
export const CAT_FAIL = keys('dlg.dog.catFail', 3);

export function pickLine(pool) {
    return t(pool[Math.floor(Math.random() * pool.length)]);
}
