// Some USB controllers expose a POV hat as a single axis (eight stops
// from -1 to 1, with neutral outside that range). Other drivers expose X/Y.
const hatDirections = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
const neutral = [0,0];

export function buttonDown(pad, index) {
    const button = pad.buttons[index];
    return typeof button === 'number' ? button > .55 : !!button && (button.pressed || button.value > .55);
}

export function readDpad(pad) {
    const x = Number(buttonDown(pad,15)) - Number(buttonDown(pad,14));
    const y = Number(buttonDown(pad,13)) - Number(buttonDown(pad,12));
    if (x || y || pad.mapping === 'standard') return [x,y];
    const axes = pad.axes;
    const hat = axes[9];
    if (Number.isFinite(hat) && Math.abs(hat) <= 1) {
        const step = (hat + 1) * 3.5;
        // A centered, unused analog axis (0) is not a hat position.
        if (Math.abs(step - Math.round(step)) < .08) return hatDirections[Math.round(step)];
    }
    if (axes.length === 8) {
        const digital = v => Math.abs(v) > .7 ? Math.sign(v) : 0;
        return [digital(axes[6]),digital(axes[7])];
    }
    return neutral;
}

// Prefer the last controller that actually moved. An idle virtual pad
// or a second controller in slot zero must not steal input every frame.
export function createPadSelector() {
    const previous = new Map();
    let selected = '';
    return pads => {
        let fallback, current, active;
        const present = new Set();
        for (const pad of pads) {
            if (!pad || pad.connected === false || !pad.buttons?.length || !pad.axes) continue;
            const id = pad.index + ':' + pad.id;
            present.add(id);
            fallback ??= pad;
            if (selected === id) current = pad;
            const [x,y] = readDpad(pad);
            let buttons = 0;
            for(let i=0;i<Math.min(pad.buttons.length, 30);i++){
                if(buttonDown(pad,i)) buttons |= 1 << i;
            }
            const axes = [pad.axes[0] || 0,pad.axes[1] || 0,pad.axes[2] || 0,pad.axes[3] || 0];
            const old = previous.get(id);
            const moved = axes.some((v,i)=>Math.abs(v)>.32 &&
                (old ? Math.abs(old.axes[i])<=.32 || Math.abs(v-old.axes[i])>.25 : i<2));
            if ((buttons & ~(old?.buttons ?? 0)) || ((x || y) && (x!==old?.x || y!==old?.y)) || moved) active = pad;
            previous.set(id,{buttons,x,y,axes});
        }
        for(const key of previous.keys()) if(!present.has(key)) previous.delete(key);
        const pad=active || current || fallback;
        selected=pad ? pad.index + ':' + pad.id : '';
        return pad ?? null;
    };
}

const slots = ['a','b','x','y','lb','rb','lt','rt','back','start','l3','r3','up','down','left','right'];
const xbox = ['Ⓐ','Ⓑ','Ⓧ','Ⓨ','LB','RB','LT','RT','⧉','☰','LS','RS','D ↑','D ↓','D ←','D →'];
const playstation = ['✕','○','□','△','L1','R1','L2','R2','SHARE','OPTIONS','L3','R3','D ↑','D ↓','D ←','D →','PS','PAD'];
export const iconFamilies = {auto:'Auto', xbox:'Xbox', playstation:'PlayStation', numbered:'Numbered'};

export function detectIcons(id, standard) {
    if (/dualsense|dualshock|playstation|\b054c\b|\bps[345]\b/i.test(id)) return 'playstation';
    if (/xbox|xinput|x-box|\b045e\b/i.test(id)) return 'xbox';
    return standard ? 'xbox' : 'numbered';
}

function buttonIcon(family, index) {
    const layout = family === 'playstation' ? playstation : family === 'xbox' ? xbox : null;
    if (layout?.[index]) return layout[index];
    // Unicode has circled numbers up to 50 in three blocks.
    if (index < 20) return String.fromCodePoint(0x2460 + index);
    if (index < 35) return String.fromCodePoint(0x3251 + index - 20);
    if (index < 50) return String.fromCodePoint(0x32b1 + index - 35);
    return '(' + (index+1) + ')';
}
const controls = {
    moveForward:'up', moveLeft:'left', moveBack:'down', moveRight:'right',
    run:'rt', sneak:'lt', pounce:'x', climb:'y', journal:'back', skill:'a', drift:'rb', item:'b', pause:'start', back:'b'
};
const arrows = {up:'↑',left:'←',down:'↓',right:'→'};

// Raw USB indices are zero-based. Generic pads usually number their buttons from 1.
export function controllerLabels(family, profile) {
    function label(name) {
        const binding = profile?.[name];
        if (!binding && arrows[name]) return 'LS ' + arrows[name];
        if (binding && binding.button == null) {
            const {axis,value,rest} = binding;
            if (axis === 9 || Math.abs(rest)>1) {
                const arrow = ['↑','↗','→','↘','↓','↙','←','↖'][Math.round((value+1)*3.5)];
                if (arrow) return 'D ' + arrow;
            }
            if (axis===0 || axis===1 || axis===6 || axis===7) {
                const dir = axis%2 ? (value<0?'↑':'↓') : (value<0?'←':'→');
                return (axis<2?'LS ':'D ') + dir;
            }
            return 'Axis ' + (axis+1) + (value>(rest??0)?'+':'−');
        }
        const index = binding?.button ?? slots.indexOf(name);
        return buttonIcon(family,index);
    }
    return Object.fromEntries(Object.entries(controls).map(([action,name])=>[action,label(name)]));
}
