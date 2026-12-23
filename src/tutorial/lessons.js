import { bindLabel, getBind } from '../core/keybinds.js';
import { PAD_BINDS, usingGamepad } from '../core/gamepad.js';

export function keys() {
    if (usingGamepad()) {
        const {moveForward,moveLeft,moveBack,moveRight}=PAD_BINDS;
        return {...PAD_BINDS, directions:[moveForward,moveLeft,moveBack,moveRight],
            move:'the movement controls',look:'Move the right stick'};
    }
    if (document.body.classList.contains('touch-ui')) return {move:'Left stick',look:'Drag the right side',run:'RUN',sneak:'SNEAK',pounce:'POUNCE',skill:'TAP',climb:'TREE'};
    const key=id=>bindLabel(getBind(id));
    const directions=['moveForward','moveLeft','moveBack','moveRight'].map(key);
    return {directions,move:directions.join(' '),look:'Move the mouse',
        run:key('run'),sneak:key('sneak'),pounce:key('pounce'),skill:key('skill'),climb:key('climb')};
}

export const tasks = [
    ['Turn the camera','Reach the golden ring','Follow the next trail'],
    ['Run towards the rat','Sneak up quietly'],
    ['Get close','Keep the rat in view','Pounce when ready'],
    ['Practice at 40% speed','Practice at 70% speed','Make a full-speed catch'],
    ['Catch the trickster','Stop the scout’s whistle','Dodge the pouncer','Catch it after the dodge'],
    ['Hide in the bush','Climb the marked tree','Come back down'],
    ['Dodge the dash','Escape a dog grab'],
    ['Catch a dumb rat','Catch a scout','Catch a pouncer']
];

export const guideLines = {
    dumb: [
        'See that rat playing innocent? I fell for it once.',
        'Dumb rats can fake a freeze. Watch for a sideways dash.',
        'Sneak up behind it, then hold your aim until the bar fills.'
    ],
    scout: [
        'Scouts spread the news. Some carry a whistle.',
        'That red warning gives you a moment before the dog hears.',
        'Pin this scout before it whistles. In the yard you can also hide.'
    ],
    pouncer: [
        'That one hunts cats. I take it personally.',
        'When the exclamation mark shakes, step sideways.',
        'Watch where it lands. A second pouncer can flank you.'
    ],
    dog: [
        'Meet the dog. He can hear a sprint and follow your scent.',
        'His dash goes straight ahead. Move sideways when the mark shakes.',
        'If he grabs you, hit the zone several times. Try it here for free.'
    ],
    timing: [
        'The little marker moves across the bar. Watch the striped zone.',
        'Press once inside the zone. A scout takes two hits. A pouncer takes three.',
        'Miss and the rat bolts. You can’t catch it again for three seconds.'
    ]
};
