import { dlg, pickDlg } from '../i18n/say.js';

const ROAST_COUNTS = { dumb: 4, scout: 4, pouncer: 4 };

export function getAllRoastPhrases() {
    const set = new Set();
    for (const [kind, count] of Object.entries(ROAST_COUNTS)) {
        for (let i = 0; i < count; i++) set.add(dlg(`dlg.roast.${kind}.${i}`));
    }
    return [...set];
}

export const ESCAPE_PROTECTION = 3;
export const BREAKAWAY_SPEED = 7.5;

export function releaseAfterMiss(rat, catPos) {
    rat.isPinned = false;
    rat.isFlipping = false;
    rat.flipProgress = 0;
    rat.pinX = rat.pinZ = null;
    if (rat.ratModel) {
        rat.ratModel.rotation.x = 0;
        rat.ratModel.position.y = 0.1;
    }
    rat.hasStunnedCat = false;
    rat.pouncerCatchWindow = 0;
    rat.unpounceableUntil = rat.worldTime + ESCAPE_PROTECTION;
    // A failed skill check overrides hesitation, tricks and random wrong turns.
    const pos = rat.ratContainer.position;
    const dir = rat.fleeBaseDir.set(pos.x - catPos.x, 0, pos.z - catPos.z);
    if (dir.lengthSq() < 0.0001) dir.set(Math.sin(rat.headingYaw), 0, Math.cos(rat.headingYaw));
    dir.normalize();
    rat.currentEscapeDir.copy(dir);
    rat.isEscaping = true;
    rat.state = 'ESCAPING';
    rat.escapeDelay = rat.escapeTimer = 0;
    rat.escapeDuration = ESCAPE_PROTECTION;
    rat.fleeBolt = rat.fleeJuke = false;
    rat.markAlerted(4);
    const kind = ROAST_COUNTS[rat.kind] ? rat.kind : 'dumb';
    rat.showChatBubble(pickDlg(`dlg.roast.${kind}`, ROAST_COUNTS[kind]));
}

export function breakawaySpeed(seconds) {
    // Outrun a sprinting cat first, then ease into an ordinary retreat.
    return Math.max(2.5, BREAKAWAY_SPEED - Math.max(0, seconds - 0.65) * 5);
}
