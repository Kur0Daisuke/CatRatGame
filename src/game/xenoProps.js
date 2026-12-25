import * as T from 'three';
import {Kit} from './heistProps.js';
import {COLORS,glow} from './labProps.js';
import {ringLight} from './ringLight.js';
import {lockerModel} from './xenoCast.js';
import {TILE} from './xenoRules.js';

// Everything here faces +z, away from the wall it stands against.
export const WALL_HEIGHT = 2.5;
const TAU = Math.PI*2;

function part(group,geometry,material,x = 0,y = 0,z = 0) {
    const mesh = new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
}

let rusted = null;
/** Rusted plates. The picture is laid over the whole maze, so neighbouring walls never show the same patch. */
function rust() {
    if (rusted) return rusted;
    const load = file => { const map = new T.TextureLoader().load('/lab/'+file+'.jpg'); map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 8; return map; };
    const map = load('rust'); map.colorSpace = T.SRGBColorSpace;
    rusted = new T.MeshStandardMaterial({map,normalMap:load('rust_n'),roughness:.74,metalness:.3,envMap:ringLight(),envMapIntensity:.7,vertexColors:true});
    rusted.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
            #ifdef USE_INSTANCING
                vec3 plate = (instanceMatrix*vec4(position,1.)).xyz;
                vMapUv = vNormalMapUv = vec2(plate.x+plate.z*1.13,plate.y)*.31;
            #endif`);
    };
    return rusted;
}

/** One tile of corridor wall. `kind` varies the pipes and panels. */
export function wallPanel(kind) {
    const kit = new Kit(700+kind,{ground:.45}), w = TILE, out = .05;
    kit.box('rust',0,.62,-.02,w,1.24,.08,{soft:.01,tone:1});
    kit.box('rust',0,1.86,-.04,w,1.24,.08,{soft:.01,tone:.8});
    kit.box('steel',0,1.24,out,w,.09,.1,{soft:.01});
    kit.box('steel',0,.08,.04,w,.16,.14,{soft:.01,tone:.3});
    for (const x of [-w/2+.05,w/2-.05]) kit.box('rust',x,1.25,.03,.1,2.5,.14,{soft:.012,tone:.7});
    for (const x of [-.7,0,.7]) for (const y of [.3,1.08]) kit.rivet(x,y,.045,.018);
    if (kind === 0) {
        for (const [y,r] of [[2.1,.07],[1.92,.04]]) kit.rod(y > 2 ? 'brass' : 'steel',0,y,.13,r,w,{rz:Math.PI/2,tone:y > 2 ? 1 : .55});
    } else if (kind === 1) {
        kit.box('rust',0,.68,.04,1.1,.7,.05,{soft:.02,tone:1.25});
        for (let i=0;i<5;i++) kit.box('steel',0,.45+i*.11,.075,.9,.05,.02,{rx:.6,soft:.004,tone:.42});
        kit.rod('steel',0,2.12,.12,.05,w,{rz:Math.PI/2,tone:.55});
    } else {
        for (const x of [-.45,-.3,.42]) kit.rod('steel',x,1.25,.09,.045,2.5,{tone:.5});
        kit.add('brass',new T.TorusGeometry(.13,.025,8,20),.42,1.05,.17);
        kit.box('steel',-.375,1.55,.1,.34,.08,.08,{tone:.7});
    }
    return kit.build(true,{rust:rust()});
}

/** Tall steel cabinet. The model is shared, only the doors move on their own. */
export function locker(seed) {
    const group = new T.Group(), made = {group,door:null};
    lockerModel().then(({scene}) => {
        for (const name of ['body','door']) {
            const obj = scene.getObjectByName(name).clone();
            obj.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; Object.assign(o.material,{envMap:ringLight(),envMapIntensity:.8}); } });
            group.add(obj);
            if (name === 'door') made.door = obj;
        }
        // Nobody ever closes these properly.
        made.ajar = [0,-.05,-.02][seed%3];
    });
    return made;
}

/** Hatch in the ceiling. The grate hangs from one hinge once something has fallen through it. */
export function ceilingHatch() {
    const kit = new Kit(770,{ground:1}), group = new T.Group(), grate = new T.Group(), bars = new Kit(771,{ground:1});
    for (const [x,z,w,d] of [[-.5,0,.1,1.1],[.5,0,.1,1.1],[0,-.5,1.1,.1],[0,.5,1.1,.1]]) kit.box('steel',x,-.03,z,w,.09,d,{soft:.012,tone:.9});
    part(group,new T.PlaneGeometry(.92,.92).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0x010202}),0,-.012,0);
    for (let i=0;i<7;i++) bars.box('steel',.45,0,-.36+i*.12,.86,.022,.035,{soft:.004,tone:1.1});
    for (const x of [.03,.87]) bars.box('steel',x,0,0,.05,.03,.88,{soft:.006});
    grate.add(bars.build()); grate.position.set(-.45,-.07,0);
    group.add(kit.build(),grate);
    return {group,grate};
}

let cardboard;
/** The finest hiding place known to cats. */
export function cardboardBox(seed) {
    if (!cardboard) {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#b48752'; ctx.fillRect(0,0,256,256);
        for (let y=0;y<256;y+=5) { ctx.fillStyle = y%2 ? '#0000000a' : '#ffffff0c'; ctx.fillRect(0,y,256,2); }
        ctx.fillStyle = '#d9c08a99'; ctx.fillRect(108,0,40,256);
        ctx.fillStyle = '#46301d'; ctx.font = 'bold 34px Georgia'; ctx.textAlign = 'center';
        ctx.fillText('CHEESE',128,120); ctx.font = '19px Georgia'; ctx.fillText('NOT A CAT',128,150);
        const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
        cardboard = new T.MeshStandardMaterial({map,roughness:.95,side:T.DoubleSide});
    }
    const group = new T.Group(), lid = new T.Group();
    part(group,new T.BoxGeometry(.78,.56,.66),cardboard,0,.28,0);
    for (const s of [-1,1]) {
        const flap = part(lid,new T.PlaneGeometry(.38,.64).rotateX(-Math.PI/2),cardboard,s*.56,.6,0);
        flap.rotation.z = s*(.35+.12*(seed%3));
    }
    const dark = new T.MeshBasicMaterial({color:0x120c08});
    part(group,new T.PlaneGeometry(.3,.09),dark,0,.4,.332);
    group.add(lid);
    group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return {group,lid};
}

/** Broken grate the Xenorat comes and goes through. */
export function vent() {
    const kit = new Kit(760,{ground:.8}), group = new T.Group();
    for (const [x,y,w,h] of [[-.48,.52,.1,1.04],[.48,.52,.1,1.04],[0,1.02,1.06,.1],[0,.04,1.06,.08]]) kit.box('steel',x,y,.06,w,h,.12,{soft:.012,tone:.8});
    for (let i=0;i<3;i++) kit.box('steel',.05-i*.03,.78-i*.09,.1,.8,.03,.05,{rz:.12*(i-1)+.2,soft:.004,tone:.6});
    part(group,new T.PlaneGeometry(.9,.94),new T.MeshBasicMaterial({color:0x020303}),0,.52,.035);
    group.add(kit.build());
    return group;
}

/** Waist-high console with one screen. */
export function terminal(seed,screen) {
    const kit = new Kit(780+seed), group = new T.Group(), lamp = glow(COLORS.red);
    kit.box('steel',0,.36,0,.8,.6,.5,{soft:.02,tone:.55});
    kit.box('steel',0,.04,-.02,.74,.08,.42,{soft:.01,tone:.25});
    kit.box('steel',0,.36,.25,.66,.46,.02,{soft:.008,tone:.75});
    for (let i=0;i<4;i++) kit.box('steel',-.12,.24+i*.05,.262,.32,.018,.02,{rx:.5,soft:.003,tone:.3});
    kit.box('steel',.22,.36,.268,.03,.14,.03,{soft:.006,tone:1.3});
    for (const x of [-.3,.3]) for (const y of [.16,.56]) kit.rivet(x,y,.262,.012);
    kit.box('steel',0,.68,.02,.86,.05,.56,{soft:.014});
    for (let i=0;i<9;i++) kit.box('steel',-.24+i*.06,.712,.2,.045,.02,.045,{soft:.004,tone:i%4 === 2 ? 1.4 : .35});
    kit.box('steel',0,.96,-.12,.7,.5,.12,{soft:.02,rx:-.3,tone:.5});
    part(group,new T.PlaneGeometry(.58,.38),screen,0,.98,-.053).rotation.x = -.3;
    kit.rod('steel',.3,1.32,-.16,.02,.3);
    part(group,new T.SphereGeometry(.07,14,10),lamp,.3,1.5,-.16);
    group.add(kit.build());
    return {group,lamp};
}

/** The service lift: a round pad with four posts and a beam when it is open. */
export function lift() {
    const kit = new Kit(790,{ground:.8}), group = new T.Group(), lamp = glow(COLORS.amber);
    kit.rod('steel',0,.03,0,1.05,.06,{sides:36,tone:.6});
    for (let i=0;i<4;i++) {
        const a = i*TAU/4+TAU/8, x = Math.sin(a)*1.02, z = Math.cos(a)*1.02;
        kit.rod('steel',x,1.2,z,.045,2.4);
        part(group,new T.CylinderGeometry(.075,.075,.1,12),lamp,x,1.35,z);
    }
    kit.add('brass',new T.TorusGeometry(1.02,.045,8,40),0,2.3,0,Math.PI/2);
    const beam = part(group,new T.CylinderGeometry(.9,.9,2.4,32,1,true),glow(COLORS.teal,.2),0,1.2,0);
    const pad = part(group,new T.CircleGeometry(.92,36).rotateX(-Math.PI/2),glow(COLORS.teal,.35),0,.07,0);
    beam.visible = pad.visible = false;
    group.add(kit.build());
    return {group,lamp,beam,pad};
}

/** Dented can of something the rats call food. */
export function can() {
    const kit = new Kit(795,{ground:1});
    kit.rod('steel',0,.09,0,.065,.17,{sides:16}); kit.rod('redWax',0,.09,0,.068,.1,{sides:16});
    return kit.build(false);
}
