import { bindLabel, getBind } from '../core/keybinds.js';
import { PAD_BINDS, usingGamepad } from '../core/gamepad.js';
import { t } from '../i18n/index.js';

const TASK_COUNTS = [3, 2, 3, 3, 4, 3, 2, 3];
export const GUIDE_LINES = 3;

export function keys() {
    if (usingGamepad()) {
        const {moveForward,moveLeft,moveBack,moveRight}=PAD_BINDS;
        return {...PAD_BINDS, directions:[moveForward,moveLeft,moveBack,moveRight],
            move:t('train.moveControls'),look:t('train.lookStick')};
    }
    if (document.body.classList.contains('touch-ui')) return {
        move:t('train.leftStick'),look:t('train.lookTouch'),
        run:t('touch.run'),sneak:t('touch.sneak'),pounce:t('touch.pounce'),
        skill:t('touch.tap'),climb:t('touch.tree')
    };
    const key=id=>bindLabel(getBind(id));
    const directions=['moveForward','moveLeft','moveBack','moveRight'].map(key);
    return {directions,move:directions.join(' '),look:t('train.lookMouse'),
        run:key('run'),sneak:key('sneak'),pounce:key('pounce'),skill:key('skill'),climb:key('climb')};
}

export function chapterTaskCount(chapter) {
    return TASK_COUNTS[chapter];
}

export function chapterTask(chapter, i) {
    return t(`train.task.${chapter}.${i}`);
}

export function chapterTasks(chapter) {
    return Array.from({length: TASK_COUNTS[chapter]}, (_, i) => chapterTask(chapter, i));
}

export function guideLine(talk, line) {
    return t(`train.guide.${talk}.${line}`);
}
