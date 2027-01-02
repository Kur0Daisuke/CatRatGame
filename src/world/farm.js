import * as T from 'three';
import { ModelLoader, loadScenery } from '../core/modelLoader.js';
import { FENCE_RADIUS, PLAY_RADIUS } from '../core/worldBounds.js';
import { simplifyModel } from '../core/simplifyModel.js';
import { AGED, AGED_DARK, AGED_PALE, foliage, kit, plantCards, skinned, withSkins } from './farmSkins.js';
import { instanceModel } from './instances.js';
import { isClearOfPuddles } from './puddles.js';
import { createHaunt, HAUNT_STEPS } from '../game/scarecrowHaunt.js';
import { gameSfx } from '../systems/gameSfx.js';
import { BARN, CORN, CROP_CIRCLE, GATE, HOUSE, PUMP, SPOTS, SUNFLOWERS, TOWER, isFarmSpot, isFlattened, pathAmount } from './farmPlan.js';

const CAT_CIRCLE = 'catrat-crop-cat';
const { clamp, lerp, smoothstep } = T.MathUtils;

function dice(seed) {
    return (low = 0, high = 1) => { seed = seed * 16807 % 2147483647; return low + (high - low) * seed / 2147483647; };
}

/** Wind and slow turning are done on the graphics card, so a whole field costs one draw. */
const clock = { value: 0 }, catAt = { value: new T.Vector3() };
function swaying(amount, { follow = false, cut } = {}) {
    return foliage({ cut, uniforms: { farmClock: clock, farmCat: catAt }, bend: `
        #ifdef USE_INSTANCING
            vec2 root = instanceMatrix[3].xz;
        #else
            vec2 root = position.xz;
        #endif
        ${follow ? `
        vec2 toCat = farmCat.xz - root;
        float turn = atan(toCat.x, toCat.y);
        transformed.xz = mat2(cos(turn),-sin(turn),sin(turn),cos(turn)) * transformed.xz;` : ''}
        float gust = sin(farmClock*1.3 + root.x*.21 + root.y*.17) + .4*sin(farmClock*3.1 + root.x*1.7);
        transformed.x += gust * ${amount.toFixed(3)} * max(0., position.y) * max(0., position.y);` });
}

function paint(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}
function lettering(ctx, text, x, y, size, color, width) {
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${size}px "Bebas Neue",Impact,sans-serif`;
    ctx.fillText(text, x, y, width);
}
function poster(ctx, x, y, w, h, tilt, lines) {
    const r = dice(Math.round(x * 7 + 11));
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(tilt);
    ctx.shadowColor = '#000a'; ctx.shadowBlur = 10; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 6;
    // Torn edges
    ctx.beginPath();
    const corners = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    corners.forEach(([ax, ay], c) => {
        const [bx, by] = corners[(c + 1) % 4];
        for (let i = 0; i < 26; i++) ctx.lineTo(lerp(ax, bx, i / 26) + r(-2.4, 2.4), lerp(ay, by, i / 26) + r(-2.4, 2.4));
    });
    ctx.closePath();
    ctx.fillStyle = '#cdb68a'; ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.clip();
    for (let i = 0; i < 2600; i++) { ctx.fillStyle = i % 2 ? '#fff2cf' : '#5e4420'; ctx.globalAlpha = r(0, .16); ctx.fillRect(r(-w / 2, w / 2), r(-h / 2, h / 2), r(1, 3), r(1, 3)); }
    for (let i = 0; i < 7; i++) {
        const sx = r(-w / 2, w / 2), sy = r(-h / 2, h / 2), size = r(24, 90), stain = ctx.createRadialGradient(sx, sy, size * .5, sx, sy, size);
        stain.addColorStop(0, '#6b48201c'); stain.addColorStop(.86, '#6b482048'); stain.addColorStop(1, '#6b482000');
        ctx.globalAlpha = .8; ctx.fillStyle = stain; ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    for (const v of [-.02, .34]) { ctx.globalAlpha = .3; ctx.fillStyle = '#3a2610'; ctx.fillRect(-w / 2, v * h, w, 2); ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2, v * h + 2, w, 2); }
    ctx.globalAlpha = .84;
    ctx.strokeStyle = '#4a2f16'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2 + 11, -h / 2 + 11, w - 22, h - 22);
    for (const [text, dy, size, color] of lines) lettering(ctx, text, 0, dy * h, size, color, w - 40);
    // Worn ink
    ctx.fillStyle = '#cdb68a';
    for (let i = 0; i < 900; i++) { ctx.globalAlpha = r(.1, .6); ctx.fillRect(r(-w / 2, w / 2), r(-h / 2, h / 2), r(.6, 2.4), r(.6, 2)); }
    ctx.restore();
    ctx.fillStyle = '#2c2622'; ctx.beginPath(); ctx.arc(x + w / 2, y + 14, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#b9b0a4'; ctx.beginPath(); ctx.arc(x + w / 2 - 1.5, y + 12.5, 1.8, 0, 7); ctx.fill();
}

/**
 * Nine Lives Farm: everything beyond the fence and the set pieces along it.
 * Built once. `settle` puts it back on the ground when the hills change.
 */
export function createFarm(scene, terrain) {
    const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = new T.Group();
    root.name = 'farm';
    scene.add(root);
    let kennel;
    const settlers = [], sways = [];
    let time = 0;
    const skin = skinned(), cloth = skinned({ side: T.DoubleSide }), stuffing = skinned();

    // The terrain stops short of the horizon. Farther out, a ring slopes away from the fence.
    const inner = FENCE_RADIUS - .5, outer = FENCE_RADIUS + 52;
    function ground(x, z) {
        const r = Math.hypot(x, z), near = Math.abs(x) < 55 && Math.abs(z) < 55 ? terrain.getHeightAt(x, z) : -1;
        if (r <= inner) return near;
        const cx = x / r, cz = z / r;
        const ring = lerp(terrain.getHeightAt(cx * inner, cz * inner) + .04, terrain.getHeightAt(cx * outer, cz * outer) * .35 + .25, Math.min(1, (r - inner) / (outer - inner)));
        return Math.max(near, ring) + cornHill(x, z);
    }
    /** The corn climbs a hillside, so the shapes in it can be read from the yard. */
    function cornHill(x, z) {
        const r = Math.hypot(x, z), a = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
        const wide = smoothstep(a, CORN.from - .22, CORN.from + .16) * (1 - smoothstep(a, CORN.to - .16, CORN.to + .22));
        return wide * 14 * clamp((r - 46.5) / 34, 0, 1) * (1 - .8 * smoothstep(r, 82, 97));
    }
    const up = new T.Vector3(), heading = new T.Quaternion();
    function stand(object, { x, z, yaw = 0 }, sink = .04, lean = 0) {
        object.rotation.y = yaw;
        root.add(object);
        settlers.push(() => {
            object.position.set(x, ground(x, z) - sink, z);
            // Small set pieces lean with the slope, so nothing floats on one side.
            if (lean) {
                up.set(ground(x - lean, z) - ground(x + lean, z), lean * 2, ground(x, z - lean) - ground(x, z + lean)).normalize();
                object.quaternion.setFromUnitVectors(object.up, up).multiply(heading.setFromAxisAngle(object.up, yaw));
            }
            object.updateMatrixWorld(true);
        });
        return object;
    }
    function field(geometry, material, places, sink = 0, keep = true) {
        const mesh = new T.InstancedMesh(geometry, material, places.length), pose = new T.Object3D();
        root.add(mesh);
        mesh.settle = () => {
            places.forEach((p, i) => {
                pose.position.set(p.x, ground(p.x, p.z) - sink + (p.y ?? 0), p.z);
                pose.rotation.set(p.pitch ?? 0, p.yaw ?? 0, p.roll ?? 0, 'YXZ');
                pose.scale.set(p.size ?? 1, p.tall ?? p.size ?? 1, p.size ?? 1);
                pose.updateMatrix();
                mesh.setMatrixAt(i, pose.matrix);
                if (p.color !== undefined) mesh.setColorAt(i, new T.Color(p.color));
            });
            mesh.instanceMatrix.needsUpdate = true;
            mesh.computeBoundingSphere();
        };
        if (keep) settlers.push(mesh.settle);
        return mesh;
    }

    // --- glowing things ---------------------------------------------------
    const halo = paint(64, 64, (ctx) => {
        const fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
        fade.addColorStop(0, '#fff'); fade.addColorStop(.18, '#fffb'); fade.addColorStop(.5, '#fff3'); fade.addColorStop(1, '#fff0');
        ctx.fillStyle = fade; ctx.fillRect(0, 0, 64, 64);
    });
    const glows = [];
    function glow(parent, color, size, x, y, z, power = () => 1) {
        const sprite = new T.Sprite(new T.SpriteMaterial({ map: halo, color, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
        sprite.position.set(x, y, z); sprite.scale.setScalar(size); sprite.visible = false;
        parent.add(sprite);
        glows.push({ sprite, power });
        return sprite;
    }

    // --- farmhouse ----------------------------------------------------------
    // Curtains, frames and the sky's reflection are painted. At night the lamp behind them takes over.
    const panes = paint(256, 256, (ctx) => {
        const room = ctx.createLinearGradient(0, 0, 0, 256);
        room.addColorStop(0, '#7d92a0'); room.addColorStop(.55, '#46525a'); room.addColorStop(1, '#2a2f33');
        ctx.fillStyle = room; ctx.fillRect(0, 0, 256, 256);
        for (const s of [0, 1]) for (let i = 0; i < 46; i++) {
            const x = s ? 256 - i * 1.7 : i * 1.7, fold = .5 + .5 * Math.sin(i * .62);
            ctx.strokeStyle = `rgba(${176 + 70 * fold},${166 + 66 * fold},${140 + 60 * fold},.92)`; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + (s ? 6 : -6), 130, s ? 256 - i * 1.05 : i * 1.05, 256); ctx.stroke();
        }
        ctx.globalAlpha = .16; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(30, 256); ctx.lineTo(150, 0); ctx.lineTo(204, 0); ctx.lineTo(84, 256); ctx.fill();
        ctx.globalAlpha = 1;
    });
    const lit = () => {
        const lamp = { value: 0 }, material = new T.MeshBasicMaterial({ map: panes, fog: false });
        material.onBeforeCompile = (shader) => {
            shader.uniforms.farmLamp = lamp;
            shader.fragmentShader = 'uniform float farmLamp;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                float cloth = dot(diffuseColor.rgb, vec3(.4));
                float near = 1. - .55 * distance(vMapUv, vec2(.5, .62));
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .5, .13) * (.55 + .75 * cloth) * near * 1.25, farmLamp);`);
        };
        material.userData.lamp = lamp;
        return material;
    };
    const glass = lit(), attic = lit();
    let someone, smoke = [];
    {
        const k = kit(41, skin), W = 9.4, D = 6.4, H = 3.6, WHITE = [1.08, 1, 1.02], PALE = [1.16, 1.05, 1.1], GREEN = 0x5f7a6c, ROOF = [.95, .82, .76];
        k.block('stone', [W + .24, .6, D + .24], 0xd9d2c6, [0, .22, 0]);
        k.block('siding', [W, H - .1, D], PALE, [0, .45 + H / 2, 0]);
        for (const x of [-1, 1]) for (const z of [-1, 1]) k.board([.26, H, .26], WHITE, [x * W / 2, H / 2 + .42, z * D / 2], undefined, .05, 'paint');
        // Gables, then the shingled roof with its ridge along x and a front dormer.
        const roofY = H + .35, rise = 2.9, slope = Math.atan2(rise, D / 2 + .5), run = Math.hypot(rise, D / 2 + .5);
        for (const s of [-1, 1]) {
            const gable = new T.Shape([new T.Vector2(-D / 2, 0), new T.Vector2(D / 2, 0), new T.Vector2(0, rise * .9)]);
            k.round('siding', new T.ExtrudeGeometry(gable, { depth: .1, bevelEnabled: false }), 1 / 1.9, 1 / 1.9, PALE, [s * (W / 2 - .06) - (s < 0 ? .1 : 0), roofY - .08, 0], [0, Math.PI / 2, 0], .02);
            k.block('shingles', [W + 1, .13, run + .1], ROOF, [0, roofY + rise / 2 + .02, s * (D / 4 + .25)], [slope, s > 0 ? 0 : Math.PI, 0, 'YXZ']);
            // Barge boards and the gutter line
            for (const x of [-1, 1]) k.board([.08, .2, run + .1], WHITE, [x * (W / 2 + .48), roofY + rise / 2 - .06, s * (D / 4 + .25)], [slope * s, 0, 0], .05, 'paint');
            k.board([W + 1, .16, .06], WHITE, [0, roofY - .02, s * (D / 2 + .5)], undefined, .05, 'paint');
        }
        k.board([W + 1.02, .1, .3], ROOF, [0, roofY + rise + .08, 0], undefined, .05, 'boards');
        k.block('siding', [2.1, 1.7, 1.5], PALE, [0, roofY + .95, D / 2 - .55]);
        const peak = new T.Shape([new T.Vector2(-1.05, 0), new T.Vector2(1.05, 0), new T.Vector2(0, .78)]);
        k.round('siding', new T.ExtrudeGeometry(peak, { depth: .1, bevelEnabled: false }), 1 / 1.9, 1 / 1.9, PALE, [0, roofY + 1.78, D / 2 + .1], undefined, .02);
        for (const s of [-1, 1]) k.block('shingles', [2, .1, 1.55], ROOF, [s * .62, roofY + 2.14, D / 2 - .5], [.62, s * Math.PI / 2, 0, 'YXZ']);
        k.block('brick', [.95, 3, .95], 0xe6d3c6, [-2.9, roofY + rise - .2, -.6]);
        k.block('stone', [1.15, .16, 1.15], 0xb9b2a6, [-2.9, roofY + rise + 1.34, -.6]);
        k.round('brick', new T.CylinderGeometry(.2, .24, .34, 10), 1, .3, 0xc98a6c, [-2.9, roofY + rise + 1.58, -.6]);
        // Porch
        k.block('boards', [W * .8, .16, 2.1], AGED_PALE, [0, .42, D / 2 + 1]);
        for (let i = 0; i < 4; i++) k.block('stone', [.4, .5, .4], 0xc9c2b4, [(i - 1.5) * 2.3, .1, D / 2 + 1.7]);
        k.block('shingles', [W * .86, .1, 2.45], ROOF, [0, 3.08, D / 2 + 1.05], [.16, 0, 0]);
        k.board([W * .82, .2, .14], WHITE, [0, 2.88, D / 2 + 1.9], undefined, .05, 'paint');
        for (const x of [-3.5, -1.3, 1.3, 3.5]) {
            k.board([.16, 2.5, .16], WHITE, [x, 1.7, D / 2 + 1.85], undefined, .05, 'paint');
            for (const s of [-1, 1]) k.board([.07, .5, .07], WHITE, [x + s * .19, 2.62, D / 2 + 1.85], [0, 0, -s * .8], .05, 'paint');
        }
        for (const s of [-1, 1]) {
            for (const y of [.72, 1.3]) k.board([2.1, .08, .1], WHITE, [s * 2.4, y, D / 2 + 1.85], undefined, .05, 'paint');
            for (let i = 0; i < 9; i++) k.board([.055, .56, .055], WHITE, [s * 2.4 + (i - 4) * .22, 1.01, D / 2 + 1.85], undefined, .05, 'paint');
        }
        for (let i = 0; i < 2; i++) k.block('boards', [1.6, .16, .4], AGED_PALE, [0, .26 - i * .18, D / 2 + 2.2 + i * .36]);
        // Door with sunk panels
        const front = D / 2 + .06;
        k.board([1.3, 2.3, .1], WHITE, [0, 1.6, front - .02], undefined, .04, 'paint');
        k.board([1, 2.1, .1], GREEN, [0, 1.53, front + .03], undefined, .04, 'paint');
        for (const x of [-.23, .23]) for (const [y, h] of [[1.05, .72], [1.98, .82]]) k.board([.34, h, .05], 0x4a6156, [x, y, front + .07], undefined, .03, 'paint');
        k.round('metal', new T.SphereGeometry(.045, 10, 8), 1, 1, 0xd8b860, [.4, 1.5, front + .14]);
        // Two chairs that rock a little even when there is no wind would be too much. One will do.
        for (const s of [-1, 1]) { k.board([.06, .95, .06], AGED, [2.5 + s * .3, 1.05, D / 2 + .6], [-.16, 0, 0]); k.board([.06, .5, .06], AGED, [2.5 + s * .3, .74, D / 2 + 1.15]); k.board([.05, .06, .95], AGED, [2.5 + s * .3, .53, D / 2 + .9], [.08, 0, 0]); }
        for (let i = 0; i < 5; i++) k.board([.07, .8, .03], AGED, [2.5 + (i - 2) * .12, 1.2, D / 2 + .55], [-.16, 0, 0]);
        k.board([.66, .05, .6], AGED, [2.5, .95, D / 2 + .9]);
        const windows = [];
        const pane = (w, h, x, y, z, yaw = 0, mat = glass, shutters = true) => {
            const place = (dx, dy, dz) => [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), y + dy, z - dx * Math.sin(yaw) + dz * Math.cos(yaw)];
            for (const s of [-1, 1]) {
                k.board([.1, h + .2, .1], WHITE, place(s * (w / 2 + .03), 0, .03), [0, yaw, 0], .04, 'paint');
                k.board([w + .26, .11, s < 0 ? .2 : .12], WHITE, place(0, s * (h / 2 + .05), .04), [0, yaw, 0], .04, 'paint');
                if (shutters) for (let i = 0; i < 9; i++) k.board([.36, h / 9 * .95, .035], GREEN, place(s * (w / 2 + .28), (i - 4) * h / 9, .02), [.25, yaw, 0, 'YXZ'], .08, 'paint');
            }
            k.board([.045, h, .05], WHITE, place(0, 0, .03), [0, yaw, 0], .04, 'paint');
            k.board([w, .045, .05], WHITE, place(0, 0, .03), [0, yaw, 0], .04, 'paint');
            const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(...place(0, 0, .012)); m.rotation.y = yaw;
            windows.push(m);
        };
        for (const x of [-2.9, 2.9]) pane(1.2, 1.35, x, 2.05, D / 2);
        for (const s of [-1, 1]) for (const z of [-1.5, 1.5]) pane(1, 1.3, s * W / 2, 2.05, z, s * Math.PI / 2);
        pane(1.15, 1.1, 0, roofY + .98, D / 2 + .2, 0, attic, false);
        const house = k.build();
        house.add(...windows);
        // At three in the morning something stands behind the glass. Three pictures, each one nearer.
        const watcher = paint(768, 256, (ctx) => {
            const figure = (left, x, y, size, tilt) => {
                ctx.save();
                ctx.beginPath(); ctx.rect(left, 0, 256, 256); ctx.clip();
                ctx.translate(left + x, y); ctx.scale(size, size);
                ctx.fillStyle = ctx.shadowColor = '#070403'; ctx.shadowBlur = 5;
                // Shoulders far too narrow for the height, sleeves hanging
                ctx.beginPath(); ctx.moveTo(-9, 26); ctx.quadraticCurveTo(-40, 34, -43, 62); ctx.lineTo(-50, 300); ctx.lineTo(50, 300); ctx.lineTo(43, 62); ctx.quadraticCurveTo(40, 34, 9, 26); ctx.fill();
                ctx.translate(0, 22); ctx.rotate(tilt);
                ctx.fillRect(-6, -14, 12, 24);
                ctx.beginPath(); ctx.ellipse(0, -28, 18, 24, 0, 0, 7); ctx.fill();
                ctx.beginPath(); ctx.ellipse(0, -42, 50, 7.5, .05, 0, 7); ctx.fill();
                ctx.beginPath(); ctx.moveTo(-20, -42); ctx.quadraticCurveTo(-17, -72, -4, -70); ctx.quadraticCurveTo(17, -74, 20, -42); ctx.fill();
                ctx.shadowColor = '#ff8a2a'; ctx.shadowBlur = 7; ctx.fillStyle = '#ffd9a0';
                for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 7.5, -28, size > 1.6 ? 1.9 : 1.1, 0, 7); ctx.fill(); }
                ctx.restore();
            };
            figure(0, 128, 118, .95, 0);
            figure(256, 128, 122, 1.55, .5);
            figure(512, 128, 176, 3, -.2);
        });
        someone = new T.Mesh(new T.PlaneGeometry(1.15, 1.1), new T.MeshBasicMaterial({ map: watcher, transparent: true, depthWrite: false, fog: false }));
        watcher.repeat.x = 1 / 3;
        someone.position.set(0, roofY + .98, D / 2 + .216); someone.visible = false; house.add(someone);
        glow(house, 0xffa64a, 5, -2.9, 2, front + .5, (n) => n * .34); glow(house, 0xffa64a, 5, 2.9, 2, front + .5, (n) => n * .34);
        glow(house, 0xffd08a, 1.9, 1.3, 2.6, D / 2 + 1.7, (n, t) => n * (.75 + .06 * Math.sin(t * 9)));
        const puff = new T.SpriteMaterial({ map: halo, color: 0xe9e2d8, transparent: true, opacity: .3, depthWrite: false });
        smoke = Array.from({ length: 5 }, () => { const s = new T.Sprite(puff); house.add(s); return s; });
        smoke.origin = [-2.9, roofY + rise + 1.8, -.6];
        stand(house, HOUSE);
    }

    // --- gate, sign and road ---------------------------------------------------
    const signs = paint(1024, 1024, (ctx) => { ctx.fillStyle = '#6b553c'; ctx.fillRect(0, 0, 1024, 1024); });
    withSkins((stamp) => {
        const canvas = signs.image, ctx = canvas.getContext('2d'), r = dice(17);
        const under = document.createElement('canvas'); under.width = under.height = 512;
        const boards = under.getContext('2d'); boards.translate(512, 0); boards.rotate(Math.PI / 2); stamp(boards, 'wood', 0, 0, 512);
        ctx.filter = 'saturate(.55) brightness(.78)';
        for (const [i, y] of [0, 128, 256].entries()) ctx.drawImage(under, 0, i * 128, 512, 128, 0, y, 1024, 128);
        ctx.filter = 'none';
        for (const y of [126, 254]) { ctx.fillStyle = '#120a04'; ctx.fillRect(0, y, 1024, 4); }
        // Paint that has been out in the sun for years
        const paintwork = document.createElement('canvas'); paintwork.width = 1024; paintwork.height = 384;
        const p = paintwork.getContext('2d');
        p.strokeStyle = '#d9cba6'; p.lineWidth = 9; p.strokeRect(26, 24, 972, 336);
        lettering(p, 'NINE LIVES FARM', 512, 168, 178, '#e9dcb8', 900);
        lettering(p, 'NO DOGS · NO UFOS · RATS WELCOME', 512, 296, 56, '#d0bd90', 880);
        p.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 5200; i++) { p.globalAlpha = r(.15, .95); p.fillRect(r(0, 1024), r(0, 384), r(2, 26), r(.6, 2.4)); }
        ctx.globalAlpha = .9; ctx.drawImage(paintwork, 0, 0); ctx.globalAlpha = 1;
        stamp(ctx, 'boards', 0, 384, 512); stamp(ctx, 'boards', 512, 384, 512); stamp(ctx, 'boards', 0, 896, 512); stamp(ctx, 'boards', 512, 896, 512);
        poster(ctx, 44, 428, 432, 560, -.035, [['RAT', -.3, 112, '#7c1c10'], ['FIGHT CLUB', -.12, 100, '#7c1c10'], ['TONIGHT · DOWNSTAIRS', .06, 46, '#2e1c0e'], ['RULE ONE:', .2, 50, '#2e1c0e'], ['STOP READING THIS', .3, 54, '#2e1c0e']]);
        poster(ctx, 536, 440, 432, 540, .045, [['MISSING', -.32, 124, '#2e1c0e'], ['3 WHEELS', -.1, 80, '#2e1c0e'], ['OF CHEESE', .05, 80, '#2e1c0e'], ['LAST SEEN WITH A CAT', .22, 44, '#2e1c0e'], ['REWARD: LESS CHEESE', .33, 44, '#2e1c0e']]);
        signs.anisotropy = 8;
        signs.needsUpdate = true;
    });
    const signMaterial = new T.MeshStandardMaterial({ map: signs, roughness: .9, side: T.DoubleSide });
    function signFace(w, h, top, bottom) {
        const plane = new T.PlaneGeometry(w, h), { uv } = plane.attributes;
        for (let i = 0; i < 4; i++) uv.setY(i, uv.getY(i) > .5 ? top : bottom);
        return new T.Mesh(plane, signMaterial);
    }
    {
        const k = kit(7, skin);
        for (const s of [-1, 1]) {
            k.board([.3, 3.9, .3], AGED, [s * 2.05, 1.9, 0]);
            k.board([.46, .14, .46], AGED_DARK, [s * 2.05, 3.9, 0]);
            k.board([.14, 1.1, .14], AGED, [s * 1.7, 3.15, 0], [0, 0, s * .75]);
        }
        k.board([5.2, .26, .26], AGED, [0, 3.62, 0]);
        // Iron straps on the gate and bolts in the posts
        for (const s of [-1, 1]) for (const y of [.35, 1.15]) k.block('metal', [.5, .06, .09], 0x55504c, [s * 1.72, y, 0]);
        // Both halves of the gate stand shut.
        for (const s of [-1, 1]) {
            for (const y of [.35, .75, 1.15]) k.board([1.86, .14, .07], AGED_PALE, [s * .97, y, 0]);
            k.board([2, .12, .06], AGED_PALE, [s * .97, .75, .06], [0, 0, s * .4]);
        }
        const gate = k.build({ shadow: true });
        const name = signFace(3, 1.12, 1, .625); name.position.set(0, 2.78, .06); gate.add(name);
        stand(gate, { ...GATE, yaw: Math.atan2(-GATE.x, -GATE.z) });
        const b = kit(8, skin);
        for (const s of [-1, 1]) b.board([.12, 1.7, .12], AGED, [s * .95, .8, -.06]);
        b.block('shingles', [2.2, .07, .5], [.95, .82, .76], [0, 1.74, .06], [.3, 0, 0]);
        b.board([1.9, 1.2, .05], AGED, [0, 1.08, -.04], undefined, .1, 'boards');
        const board = b.build({ shadow: true });
        const notices = signFace(1.8, 1.12, .625, 0); notices.position.y = 1.08; board.add(notices);
        const a = Math.atan2(GATE.z, GATE.x) + .095;
        stand(board, { x: Math.cos(a) * 44.6, z: Math.sin(a) * 44.6, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) - .15 });
    }
    {
        // Dirt road from the gate to the porch and the barn door.
        const legs = [[[GATE.x, GATE.z + 1], [8, -50], [15, -52.5], [18.8, -52.8]], [[8, -50], [2, -52.5], [-9.6, -53.4]]];
        const dirt = skinned({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, relief: .03 });
        for (const leg of legs) {
            const curve = new T.CatmullRomCurve3(leg.map(([x, z]) => new T.Vector3(x, 0, z))), n = 22;
            const strip = new T.PlaneGeometry(1, 1, 6, n), { position, uv } = strip.attributes;
            const shades = new Float32Array(position.count * 4), tone = dice(5);
            // Wheels have worn two ruts. The verge fades into the grass.
            for (let v = 0; v < position.count; v++) { const i = v % 7, c = (i === 2 || i === 4 ? .84 : 1.02) * tone(.94, 1.06); shades.set([c, c * .97, c * .9, i % 6 ? 1 : 0], v * 4); }
            strip.setAttribute('color', new T.BufferAttribute(shades, 4));
            strip.setAttribute('skin', new T.BufferAttribute(new Float32Array(position.count).fill(17), 1));
            const road = new T.Mesh(strip, dirt);
            road.receiveShadow = true;
            root.add(road);
            settlers.push(() => {
                for (let j = 0; j <= n; j++) {
                    const p = curve.getPoint(j / n), t = curve.getTangent(j / n);
                    for (let i = 0; i < 7; i++) {
                        const w = (i - 3) * .52, x = p.x + t.z * w, z = p.z - t.x * w, v = j * 7 + i;
                        position.setXYZ(v, x, ground(x, z) + (i % 6 ? .07 : .03), z);
                        uv.setXY(v, x / 3.4, z / 3.4);
                    }
                }
                position.needsUpdate = uv.needsUpdate = true;
                strip.computeVertexNormals(); strip.computeBoundingSphere();
            });
        }
    }

    // --- wind pump ---------------------------------------------------------------
    const wheel = new T.Group();
    {
        const k = kit(19, skin), H = 7.6;
        for (const x of [-1, 1]) for (const z of [-1, 1]) k.board([.14, H + .1, .14], AGED, [x * .68, H / 2, z * .68], [-z * .122, 0, x * .122]);
        for (let i = 1; i < 5; i++) {
            const w = 1.32 * (2 - i * .34) / 1.0, y = i * 1.55;
            for (const s of [-1, 1]) { k.board([w * .82, .08, .08], AGED, [0, y, s * w * .4]); k.board([.08, .08, w * .82], AGED, [s * w * .4, y, 0]); }
        }
        k.round('metal', new T.CylinderGeometry(.16, .2, .7, 12), 1, .5, 0x8f8a84, [0, H + .25, .1], [Math.PI / 2, 0, 0]);
        k.block('metal', [.03, .75, 1.3], 0xc4553c, [0, H + .3, -1.6]);
        k.block('metal', [.06, .06, 1.5], 0x8f8a84, [0, H + .25, -.75]);
        k.round('metal', new T.CylinderGeometry(.95, .92, .55, 26, 3, true), 4, .4, 0xd2d2cc, [1.9, .28, .5]);
        for (const y of [.12, .54]) k.round('metal', new T.TorusGeometry(.95, .03, 6, 30), 4, .1, 0xa8a8a4, [1.9, y, .5], [Math.PI / 2, 0, 0]);
        k.round('metal', new T.CircleGeometry(.93, 26), .4, .4, 0x3c5a5c, [1.9, .47, .5], [-Math.PI / 2, 0, 0]);
        const pump = k.build(), b = kit(20, cloth);
        // Curved sheet metal, wider toward the rim
        const blade = new T.PlaneGeometry(.36, .95, 4, 1), bent = blade.attributes.position;
        for (let i = 0; i < bent.count; i++) { const x = bent.getX(i) * (bent.getY(i) > 0 ? 1.1 : .6); bent.setXYZ(i, x, bent.getY(i), x * x * 1.6); }
        blade.translate(0, 1.02, 0).rotateY(.5); blade.computeVertexNormals();
        for (let i = 0; i < 16; i++) {
            const a = i * Math.PI / 8;
            b.round('metal', blade.clone(), 1, 1, i % 4 ? 0xf2efe6 : 0xc4553c, [0, 0, 0], [0, 0, a]);
        }
        for (const r of [.62, 1.12]) b.round('metal', new T.TorusGeometry(r, .02, 5, 36), 6, .2, 0x9a958e, [0, 0, 0]);
        b.round('metal', new T.CylinderGeometry(.16, .16, .2, 14), 1, .3, 0x9a958e, [0, 0, 0], [Math.PI / 2, 0, 0]);
        wheel.add(...b.build().children); wheel.position.set(0, H + .25, .62); pump.add(wheel);
        stand(pump, PUMP);
    }

    {
        const hill = new T.PlaneGeometry(1, 1, 40, 18), { position, uv } = hill.attributes;
        // Furrows run along the rows
        const tone = new Float32Array(position.count * 3), r = dice(8);
        for (let i = 0; i < position.count; i++) { const c = r(.62, .8), q = i % 41, edge = Math.min(q, 40 - q) < 6 ? 1 : 0; tone.set(edge ? [c * .62, c * .92, c * .42] : [c * .9, c * .95, c * .68], i * 3); }
        hill.setAttribute('color', new T.BufferAttribute(tone, 3));
        hill.setAttribute('skin', new T.BufferAttribute(new Float32Array(position.count).fill(17), 1));
        const mesh = new T.Mesh(hill, skinned({ side: T.DoubleSide, relief: .04 }));
        root.add(mesh);
        settlers.push(() => {
            for (let i = 0; i < position.count; i++) {
                const a = CORN.from - .24 + (i % 41) / 40 * (CORN.to - CORN.from + .48), r = 47 + Math.floor(i / 41) * 2.75;
                const x = Math.cos(a) * r, z = Math.sin(a) * r;
                position.setXYZ(i, x, ground(x, z) - .04 - .5 * (1 - Math.min(1, cornHill(x, z) * 4)), z);
                uv.setXY(i, x / 3.4, z / 3.4);
            }
            position.needsUpdate = uv.needsUpdate = true;
            hill.computeVertexNormals(); hill.computeBoundingSphere();
        });
    }

    // --- corn and the thing that lands in it ---------------------------------------
    const cornSpots = [];
    {
        const r = dice(5);
        for (let row = CORN.inner; row < CORN.outer; row += .86) {
            const step = .66 / row;
            for (let a = CORN.from; a < CORN.to; a += step) {
                const d = row + r(-.12, .12), b = a + r(-.2, .2) * step;
                cornSpots.push({ x: Math.cos(b) * d, z: Math.sin(b) * d, turn: r(0, 6.3), size: r(.85, 1.15), high: r(.84, 1.12), color: new T.Color().setHSL(r(.11, .2), r(.1, .45), r(.62, .86)).getHex() });
            }
        }
    }
    const stalk = plantCards([['cornA'], ['cornB', Math.PI / 2]]);
    // The flattened shape itself lies on the hillside. After dark it glows a little.
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = cropCanvas.height = 1024;
    const cropMap = new T.CanvasTexture(cropCanvas);
    cropMap.colorSpace = T.SRGBColorSpace; cropMap.anisotropy = 8;
    const cropMaterial = new T.MeshLambertMaterial({ map: cropMap, emissiveMap: cropMap, emissive: 0x000000, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const cropGlow = new T.Color(0x3fd08a);
    sways.push((night) => cropMaterial.emissive.copy(cropGlow).multiplyScalar(night * (.2 + .1 * Math.sin(time * .9))));
    {
        const patch = new T.PlaneGeometry(1, 1, 20, 20), { position, uv } = patch.attributes, wide = CROP_CIRCLE.r * 1.3;
        const mesh = new T.Mesh(patch, cropMaterial);
        root.add(mesh);
        settlers.push(() => {
            for (let i = 0; i < position.count; i++) {
                const x = CROP_CIRCLE.x - wide * (uv.getY(i) * 2 - 1), z = CROP_CIRCLE.z - wide * (uv.getX(i) * 2 - 1);
                position.setXYZ(i, x, ground(x, z) + .12, z);
            }
            position.needsUpdate = true;
            patch.computeVertexNormals(); patch.computeBoundingSphere();
        });
    }
    let stampSkin = null, catShape = false;
    function drawCrop(cat) {
        catShape = cat;
        const n = 512, mask = document.createElement('canvas'), wide = CROP_CIRCLE.r * 1.3;
        mask.width = mask.height = n;
        const m = mask.getContext('2d'), image = m.createImageData(n, n);
        for (let i = 0; i < n * n; i++) {
            const up = 1 - Math.floor(i / n) / (n / 2), side = 1 - (i % n) / (n / 2);
            // Combed into rings, like the real ones
            const comb = 150 + 70 * Math.sin(Math.hypot(up, side) * 150 + Math.sin(Math.atan2(up, side) * 23) * 1.5);
            const ragged = .012 * Math.sin(up * 90 + side * 31) + .01 * Math.sin(side * 120 - up * 57);
            image.data.set([comb, comb, comb, isFlattened(CROP_CIRCLE.x - wide * (up + ragged), CROP_CIRCLE.z + wide * (side - ragged), cat) ? 255 : 0], i * 4);
        }
        m.putImageData(image, 0, 0);
        const ctx = cropCanvas.getContext('2d');
        ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, 1024, 1024);
        ctx.drawImage(mask, 0, 0, 1024, 1024);
        if (stampSkin) {
            ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = '#b3a27e'; ctx.fillRect(0, 0, 1024, 1024);
            ctx.globalCompositeOperation = 'hard-light'; ctx.globalAlpha = .8;
            for (let i = 0; i < 16; i++) stampSkin(ctx, 'straw', i % 4 * 256, Math.floor(i / 4) * 256, 256);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(mask, 0, 0, 1024, 1024);
        }
        cropMap.needsUpdate = true;
    }
    withSkins((stamp) => { stampSkin = stamp; drawCrop(catShape); });

    const cornMaterial = swaying(.012, { cut: .3 });
    let cornFields = [];
    function plantCorn() {
        for (const mesh of cornFields) { mesh.removeFromParent(); mesh.dispose(); }
        let cat = false;
        try { cat = localStorage.getItem(CAT_CIRCLE) === '1'; } catch { /* Private browsing. */ }
        drawCrop(cat);
        const chunks = [[], [], [], []];
        for (const p of cornSpots) {
            const flat = Math.hypot(p.x - CROP_CIRCLE.x, p.z - CROP_CIRCLE.z) < CROP_CIRCLE.r * 1.3 && isFlattened(p.x, p.z, cat);
            if (flat) continue;
            const a = (Math.atan2(p.z, p.x) + Math.PI * 2) % (Math.PI * 2);
            const far = smoothstep(Math.hypot(p.x, p.z), 50, 55);
            chunks[clamp(Math.floor((a - CORN.from) / (CORN.to - CORN.from) * 4), 0, 3)].push({ ...p, yaw: p.turn, size: p.size * lerp(1, .7, far), tall: p.high * lerp(1, .5, far) });
        }
        cornFields = chunks.map((places) => field(stalk, cornMaterial, places, .05, false));
        for (const mesh of cornFields) mesh.settle();
    }

    // --- scarecrow ------------------------------------------------------------------
    const scarecrow = new T.Group(), post = { x: 0, z: 0 }, haunt = createHaunt();
    let lunge = 0, fall = 0, attic3 = 0;
    {
        const k = kit(77, stuffing), r = k.random;
        /** Stuffed cloth: lumpy, and pinched where it is tied. */
        const lumpy = (geometry, amount, seed) => {
            const { position: p } = geometry.attributes;
            for (let i = 0; i < p.count; i++) {
                const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
                const f = 1 + amount * (Math.sin(a * 3 + y * 9 + seed) * .6 + Math.sin(a * 7 - y * 17 + seed * 2) * .4);
                p.setXYZ(i, x * f, y, z * f);
            }
            geometry.computeVertexNormals();
            return geometry;
        };
        const straws = (x, y, z, count, spread, aim) => {
            for (let i = 0; i < count; i++) k.round('straw', new T.CylinderGeometry(.004, .008, r(.16, .34), 3, 1, true).translate(0, .12, 0), .2, .4, [1.5, 1.35, 1.05], [x + r(-.05, .05), y + r(-.03, .03), z + r(-.05, .05)], [r(-spread, spread), 0, aim + r(-spread, spread)], .2);
        };
        k.board([.12, 2.5, .12], AGED, [0, 1.2, -.08]);
        k.board([2, .09, .09], AGED, [0, 1.76, -.08], [0, 0, .04]);
        const profile = [[.3, 0], [.33, .1], [.3, .3], [.29, .55], [.31, .78], [.24, .92], [.12, 1]].map(([x, y]) => new T.Vector2(x, y));
        k.round('plaid', lumpy(new T.LatheGeometry(profile, 22), .07, 1), 3, 1.4, 0xffffff, [0, .93, 0], undefined, 0);
        for (const s of [-1, 1]) {
            k.round('plaid', lumpy(new T.CylinderGeometry(.1, .15, .74, 14, 6, true), .12, 4 + s), 1.2, 1.1, 0xf4f4f4, [s * .5, 1.75, 0], [0, 0, s * 1.5], .02);
            k.round('denim', lumpy(new T.CylinderGeometry(.15, .12, .82, 14, 7, true), .1, 8 + s), 1.2, 1.2, 0xffffff, [s * .14, .62, 0], [0, 0, s * .07], .04);
            straws(s * .86, 1.77, 0, 18, .5, -s * 1.57); straws(s * .17, .26, 0, 14, .45, Math.PI);
        }
        k.board([.16, .2, .02], [.9, .8, .5], [.14, 1.36, .31], [-.05, 0, .1], .05, 'plaid');
        straws(0, 1.9, .06, 16, 1.1, 0);
        k.round('sack', lumpy(new T.SphereGeometry(.25, 24, 18).scale(1, 1.1, .96), .05, 3), 2.2, 1.4, 0xf2e2c8, [0, 2.17, 0], undefined, 0);
        k.round('sack', lumpy(new T.CylinderGeometry(.1, .2, .16, 16, 2, true), .16, 6), 1.4, .3, 0xd9c6a4, [0, 1.9, 0], undefined, 0);
        for (const y of [1.94, 1.96]) k.round('straw', new T.TorusGeometry(.125, .014, 5, 18), 4, .2, 0xd8c08a, [0, y, 0], [Math.PI / 2, 0, 0]);
        // Straw hat, darkened by rain and bent at the brim
        const brim = new T.RingGeometry(.2, .56, 30, 4).rotateX(-Math.PI / 2), { position: bp } = brim.attributes;
        for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i), d = Math.hypot(x, z); bp.setY(i, -.35 * (d - .2) ** 2 + .05 * Math.sin(Math.atan2(z, x) * 2 + .6) * d * 2); }
        brim.computeVertexNormals();
        const under = brim.clone(); under.index.array.reverse(); under.computeVertexNormals();
        for (const g of [brim, under]) k.round('straw', g, 1.6, 1.6, [.92, .78, .62], [0, 2.33, 0], [.07, 0, .05], .02);
        k.round('straw', lumpy(new T.LatheGeometry([[.23, 0], [.225, .1], [.2, .22], [.13, .3], [0, .31]].map(([x, y]) => new T.Vector2(x, y)), 22), .05, 5), 2, .6, [.92, .78, .62], [0, 2.32, 0], [.07, 0, .05], .02);
        k.round('denim', new T.CylinderGeometry(.232, .236, .06, 22, 1, true), 2, .1, 0x9a5a50, [0, 2.38, 0], [.07, 0, .05], .02);
        // Button eyes on stitched crosses, and a sewn mouth
        for (const s of [-1, 1]) {
            k.round('metal', new T.CylinderGeometry(.04, .04, .018, 14), .2, .2, 0x2a2320, [s * .09, 2.21, .235], [Math.PI / 2 - .1, 0, 0], 0);
            for (const q of [-1, 1]) k.round('denim', new T.CylinderGeometry(.005, .005, .11, 4), .1, .2, 0x33201a, [s * .09, 2.21, .248], [0, 0, q * .8], 0);
        }
        for (let i = 0; i < 11; i++) { const u = (i - 5) / 5; k.round('denim', new T.CylinderGeometry(.004, .004, .045, 4), .1, .1, 0x33201a, [u * .125, 2.055 + .035 * u * u, .232 - .035 * u * u], [0, 0, u * .5], 0); }
        const seam = new T.TubeGeometry(new T.CatmullRomCurve3([-1, -.5, 0, .5, 1].map((u) => new T.Vector3(u * .13, 2.055 + .035 * u * u, .234 - .035 * u * u))), 14, .0045, 4);
        k.round('denim', seam, .2, .1, 0x33201a, [0, 0, 0], undefined, 0);
        scarecrow.add(...k.build().children);
        const a = Math.PI * 1.06, d = FENCE_RADIUS + 1.5;
        post.x = Math.cos(a) * d; post.z = Math.sin(a) * d;
        stand(scarecrow, { ...post, yaw: Math.PI / 2 });
        for (const s of [-1, 1]) glow(scarecrow, 0xff5a22, .2, s * .09, 2.21, .29, (n) => Math.max(n * .95, lunge > 0 ? 1 : 0));
    }

    // --- set pieces along the fence ------------------------------------------------------
    {
        const k = kit(3, skin), r = k.random;
        const log = (x, y, z, size, tilt = 0, spin = r(0, 6)) => {
            k.round('bark', new T.CylinderGeometry(size * .96, size, 1.25, 12, 1, true), 1.2, 1.3, [1.5, 1.4, 1.3], [x, y, z], [Math.PI / 2, spin, tilt], .22);
            for (const s of [-1, 1]) k.round('rings', new T.CircleGeometry(size * .97, 12).rotateZ(spin), 1, 1, [1.35, 1.25, 1.1], [x, y, z + s * .624], [0, s < 0 ? Math.PI : 0, 0], .16);
        };
        for (let row = 0; row < 4; row++) for (let i = 0; i < 7 - row; i++) log((i - (6 - row) / 2) * .37 + r(-.02, .02), .18 + row * .305, -.3 + r(-.07, .07), r(.155, .185));
        for (const s of [-1, 1]) k.board([.09, 1.5, .09], AGED, [s * 1.42, .7, -.3], [0, 0, -s * .06]);
        // Chopping block with the axe still in it, and what it made
        k.round('bark', new T.CylinderGeometry(.34, .4, .5, 18, 1, true), 2.4, .6, [1.5, 1.4, 1.3], [1.75, .25, .85]);
        k.round('rings', new T.CircleGeometry(.345, 18), 1, 1, [1.2, 1.1, 1], [1.75, .502, .85], [-Math.PI / 2, 0, 0]);
        k.board([.05, .85, .036], AGED_PALE, [1.99, .88, .85], [0, 0, -.62]);
        const head = new T.Shape([[0, -.045], [.13, -.10], [.15, 0], [.13, .10], [0, .045], [-.07, .04], [-.07, -.04]].map(([x, y]) => new T.Vector2(x, y)));
        k.round('metal', new T.ExtrudeGeometry(head, { depth: .04, bevelEnabled: false }).rotateZ(-1.57), 1, 1, 0xc8c6c2, [1.74, .62, .83], [0, 0, -.62]);
        for (let i = 0; i < 26; i++) k.board([r(.04, .1), .016, r(.1, .24)], AGED_PALE, [1.75 + r(-.8, .6), .06, .9 + r(-.5, .6)], [0, r(0, 6), r(-.1, .1)]);
        stand(k.build({ shadow: true }), SPOTS.woodpile, .04, 1.3);
    }
    /** Deep ribs, a dimple at each end and no two quite alike. */
    const pumpkin = (seed = 0) => {
        const g = new T.SphereGeometry(.4, 40, 18), { position: p } = g.attributes;
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i) / .4, z = p.getZ(i), a = Math.atan2(z, x), around = Math.sqrt(Math.max(0, 1 - y * y));
            const rib = Math.pow(Math.abs(Math.sin(a * 5 + .25 * Math.sin(a * 2 + seed))), .55), f = .82 + .18 * rib * around + .05 * Math.sin(a * 2 + seed) * around;
            p.setXYZ(i, x * f, .4 * (y * .78 - .24 * Math.sign(y) * Math.pow(1 - around, 2)), z * f);
        }
        g.computeVertexNormals();
        return g;
    };
    const stem = (k, x, y, z, size, turn) => {
        const g = new T.TubeGeometry(new T.CatmullRomCurve3([[0, -.03, 0], [.01, .08, 0], [.05, .16, .01], [.13, .2, .02]].map((q) => new T.Vector3(...q))), 8, .032, 7);
        const { position: p } = g.attributes;
        for (let i = 0; i < p.count; i++) if (p.getY(i) < .03) { p.setX(i, p.getX(i) * 1.8); p.setZ(i, p.getZ(i) * 1.8); }
        g.computeVertexNormals();
        k.round('bark', g.scale(size, size, size), .6, .6, [1.05, 1.15, .62], [x, y, z], [0, turn, 0]);
    };
    {
        const k = kit(9, skin), r = k.random, leaves = [];
        for (let i = 0; i < 12; i++) {
            const s = r(.55, 1.3), x = r(-2.4, 2.4), z = r(-1.4, .9);
            k.round('pumpkin', pumpkin(i).scale(s, s, s), 2, 1, i === 4 ? [1.15, 2, 6] : [1.25, 1.15, 1], [x, .27 * s, z], [r(-.16, .16), r(0, 6), r(-.1, .1)], .16);
            stem(k, x, .47 * s, z, s, r(0, 6));
            const vine = new T.CatmullRomCurve3([0, 1, 2, 3].map((q) => new T.Vector3(x + q * r(-.35, .35), q ? .05 : .5 * s, z + q * r(-.3, .3))));
            k.round('bark', new T.TubeGeometry(vine, 14, .012, 4), .2, 3, [.75, 1, .42], [0, 0, 0]);
            for (let q = 0; q < 5; q++) { const at = vine.getPoint(r(.3, 1)); leaves.push(['leaf', r(0, 6), at.x, Math.max(.05, at.y * .4) + r(0, .14), at.z, r(.75, 1.4), r(-.95, -.45)]); }
        }
        // The big one has been carved into a cat. The wall of the shell shows around each cut.
        const spread = 1.7, big = [.2, 0, 1.5];
        k.round('pumpkin', pumpkin(20).scale(spread, spread * 1.05, spread), 2, 1, [1.3, 1.18, 1], [big[0], .52, big[2]], [0, 0, 0], 0);
        stem(k, big[0], .98, big[2], 1.6, 2.2);
        const patch = stand(k.build({ shadow: true }), SPOTS.pumpkins, .04, 1.3);
        const vines = new T.Mesh(plantCards(leaves), foliage());
        vines.castShadow = vines.receiveShadow = true;
        patch.add(vines);
        const carve = (ctx) => {
            ctx.beginPath();
            for (const s of [-1, 1]) { ctx.moveTo(64 + s * 11, 56); ctx.quadraticCurveTo(64 + s * 22, 30, 64 + s * 44, 34); ctx.quadraticCurveTo(64 + s * 42, 58, 64 + s * 11, 56); }
            ctx.moveTo(56, 65); ctx.lineTo(72, 65); ctx.lineTo(64, 74);
            ctx.moveTo(26, 78); ctx.quadraticCurveTo(46, 92, 64, 80); ctx.quadraticCurveTo(82, 92, 102, 78); ctx.lineTo(92, 96); ctx.lineTo(87, 90); ctx.lineTo(80, 104); ctx.lineTo(74, 93); ctx.lineTo(54, 93); ctx.lineTo(48, 104); ctx.lineTo(41, 90); ctx.lineTo(36, 96); ctx.closePath();
            for (const s of [-1, 1]) for (const y of [64, 72]) { ctx.moveTo(64 + s * 32, y); ctx.lineTo(64 + s * 56, y - 4 + (y - 64) * .9); ctx.lineTo(64 + s * 32, y + 2.6); }
        };
        const layer = (draw) => paint(512, 512, (ctx) => { ctx.scale(4, 4); ctx.lineJoin = 'round'; draw(ctx); });
        const flesh = layer((ctx) => { ctx.translate(1.1, 1.3); carve(ctx); ctx.fillStyle = ctx.strokeStyle = '#d99a4e'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fill(); });
        const hole = layer((ctx) => { carve(ctx); ctx.fillStyle = '#fff'; ctx.fill(); });
        const wrapped = () => {
            // Follow the curve of the shell
            const g = new T.PlaneGeometry(1.12, .92, 22, 18), { position: p } = g.attributes;
            for (let i = 0; i < p.count; i++) {
                const x = p.getX(i), y = p.getY(i), y1 = y / (.4 * spread * 1.05 * .78), around = Math.sqrt(Math.max(.04, 1 - y1 * y1)), wide = .4 * spread * around;
                const a = Math.acos(clamp(x / wide, -.98, .98)), rib = Math.pow(Math.abs(Math.sin(a * 5 + .25 * Math.sin(a * 2 + 20))), .55);
                p.setZ(i, wide * Math.sin(a) * (.82 + .18 * rib * around + .05 * Math.sin(a * 2 + 20) * around) + .012);
            }
            g.computeVertexNormals();
            return g.translate(big[0], .52, big[2]);
        };
        const face = wrapped(), offset = { transparent: true, depthWrite: false, polygonOffset: true };
        const rim = new T.Mesh(face, new T.MeshLambertMaterial({ map: flesh, ...offset, polygonOffsetFactor: -4 }));
        const inside = new T.Mesh(face, new T.MeshBasicMaterial({ map: hole, color: 0x1c0a03, ...offset, polygonOffsetFactor: -8 }));
        rim.renderOrder = 1; inside.renderOrder = 2;
        patch.add(rim, inside);
        glow(patch, 0xff9a30, 2.6, big[0], .55, big[2] + .85, (n, t) => n * (.42 + .1 * Math.sin(t * 11) + .06 * Math.sin(t * 23)));
        const dull = new T.Color(0x1c0a03), candle = new T.Color(0xffb43c);
        sways.push((night) => inside.material.color.copy(dull).lerp(candle, night * (.9 + .1 * Math.sin(time * 11))));
    }
    {
        const k = kit(13, skin);
        for (const s of [-1, 1]) {
            k.board([.12, 2.3, .12], AGED, [s * 2.5, 1.1, 0]);
            k.board([.09, .09, .9], AGED, [s * 2.5, 2.1, 0]);
            k.board([.05, .6, .05], AGED, [s * 2.5, 1.86, .2], [.75, 0, 0]);
        }
        k.round('straw', new T.CylinderGeometry(.011, .011, 5, 5).rotateZ(Math.PI / 2), .2, 5, 0xffffff, [0, 2.12, 0]);
        for (const x of [-2.1, -1.2, -.7, 0, .45, .85, 1.1, 2]) k.board([.025, .1, .03], AGED_PALE, [x, 2.13, .012]);
        // Wicker basket with a sheet left in it
        k.round('straw', new T.CylinderGeometry(.42, .32, .36, 20, 1, true), 4, .9, [1.05, .86, .62], [1.1, .2, .8]);
        k.round('straw', new T.CylinderGeometry(.4, .31, .34, 20, 1, true).scale(-1, 1, 1), 4, .9, [.6, .5, .38], [1.1, .2, .8]);
        for (const y of [.04, .38]) k.round('straw', new T.TorusGeometry(y > .2 ? .42 : .325, .025, 6, 24), 8, .3, [1.1, .9, .65], [1.1, y, .8], [Math.PI / 2, 0, 0]);
        const heap = new T.SphereGeometry(.36, 20, 10, 0, 6.3, 0, 1.5), { position: hp } = heap.attributes;
        for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i); hp.setY(i, hp.getY(i) * .45 + .05 * Math.sin(x * 19 + z * 7) + .04 * Math.sin(z * 23 - x * 9)); }
        heap.computeVertexNormals();
        k.round('linen', heap, 1, 1, 0xf6f1e4, [1.1, .26, .8]);
        const line = stand(k.build({ shadow: true }), SPOTS.laundry), wash = kit(14, cloth);
        for (const [x, w, h, color, kind] of [[-1.65, 1.2, 1.35, [1.3, 1.2, 1.24], 'linen'], [-.35, .9, 1.1, [1.5, 1.4, 1.4], 'plaid'], [.65, .55, .7, [1, .42, .32], 'linen'], [1.55, 1.1, 1.3, [1.25, 1.1, .95], 'linen']]) {
            const g = new T.PlaneGeometry(w, h, 18, 12).translate(x, 2.12 - h / 2, 0), { position: p } = g.attributes;
            // Hanging folds between the pegs
            for (let i = 0; i < p.count; i++) { const down = (2.12 - p.getY(i)) / h, u = (p.getX(i) - x) / w; p.setZ(i, .05 * Math.sin(u * 15 + x) * (.3 + down) + .02 * Math.sin(u * 31 + down * 4)); p.setY(i, p.getY(i) - .05 * Math.cos(u * Math.PI) * (1 - down)); }
            g.computeVertexNormals();
            wash.round(kind, g, w / 1.1, h / 1.1, color, [0, 0, 0], undefined, .03);
        }
        const sheets = new T.Mesh(wash.geometry(), skinned({ side: T.DoubleSide, uniforms: { farmClock: clock }, bend: 'float hang = max(0., 2.12 - position.y); transformed.z += hang * (.13*sin(farmClock*2.1+position.x*2.3) + .05*sin(farmClock*5.+position.x*5.+hang*3.) + .06);' }));
        sheets.castShadow = sheets.receiveShadow = true; line.add(sheets);
    }
    {
        const k = kit(15, skin);
        for (const [x, color] of [[-1, 0xe8d8ae], [0, 0x9db5ae], [1, 0xd9ab7e]]) {
            for (const s of [-1, 1]) k.block('stone', [.16, .24, .52], 0xc4beb2, [x + s * .24, .1, 0]);
            for (let i = 0; i < 3; i++) {
                k.board([.68, .27, .6], color, [x, .4 + i * .285, 0], undefined, .06, 'paint');
                // Hand holds cut into every box
                for (const s of [-1, 1]) k.board([.02, .04, .16], 0x3c352c, [x + s * .336, .44 + i * .285, 0], undefined, 0, 'paint');
                k.board([.16, .04, .02], 0x3c352c, [x, .45 + i * .285, .296], undefined, 0, 'paint');
                k.board([.69, .015, .61], 0x4a4236, [x, .262 + i * .285, 0], undefined, 0, 'paint');
            }
            k.block('metal', [.76, .08, .68], 0xe4e4e0, [x, 1.14, 0]);
            k.board([.6, .05, .2], AGED_PALE, [x, .24, .36], [.2, 0, 0]);
            k.board([.4, .035, .03], 0x120d08, [x, .285, .297], undefined, 0, 'paint');
            k.round('stone', new T.DodecahedronGeometry(.13, 1).scale(1.3, .7, 1), .4, .4, 0xd8d2c6, [x + .1, 1.23, .04]);
        }
        stand(k.build({ shadow: true }), SPOTS.hives, .04, 1.3);
    }
    {
        const k = kit(17, skin), RED = [.66, .2, .14];
        for (const s of [-1, 1]) k.block('siding', [.07, 1, 1.3], RED, [s * .55, .54, 0]);
        k.block('siding', [1.1, 1, .07], RED, [0, .54, -.62]);
        // Front wall with an arched way in
        const wall = new T.Shape([[-.585, 0], [-.3, 0], [-.3, .5]].map(([x, y]) => new T.Vector2(x, y)));
        wall.absarc(0, .5, .3, Math.PI, 0, true); wall.lineTo(.3, 0); wall.lineTo(.585, 0); wall.lineTo(.585, 1); wall.lineTo(0, 1.5); wall.lineTo(-.585, 1);
        k.round('siding', new T.ExtrudeGeometry(wall, { depth: .06, bevelEnabled: false, curveSegments: 14 }), 1 / 1.9, 1 / 1.9, RED, [0, .04, .6], undefined, .02);
        k.round('siding', new T.ShapeGeometry(new T.Shape([[-.585, 1], [.585, 1], [0, 1.5]].map(([x, y]) => new T.Vector2(x, y)))), 1 / 1.9, 1 / 1.9, RED, [0, .04, -.66], [0, Math.PI, 0], .02);
        const arch = new T.TorusGeometry(.32, .03, 6, 20, Math.PI);
        k.round('paint', arch, 1, .2, [1.1, .98, 1.02], [0, .54, .665]);
        for (const s of [-1, 1]) { k.board([.055, .5, .05], [1.1, .98, 1.02], [s * .32, .29, .665], undefined, .05, 'paint'); k.block('shingles', [1.66, .07, .9], [.95, .82, .76], [s * .33, 1.29, 0], [.71, s * Math.PI / 2, 0, 'YXZ']); }
        k.block('boards', [1.06, .06, 1.24], [.25, .22, .2], [0, .07, 0]);
        k.board([.5, .17, .035], AGED_PALE, [0, 1.17, .69]);
        k.round('metal', new T.CylinderGeometry(.21, .25, .12, 22, 1, true), 2, .2, 0xd4d8da, [.95, .07, .8]);
        k.round('metal', new T.CircleGeometry(.2, 22), .3, .3, 0x31474c, [.95, .1, .8], [-Math.PI / 2, 0, 0]);
        // A bone, well chewed
        k.round('linen', new T.CylinderGeometry(.028, .028, .24, 8), .3, .3, 0xeadfc6, [-.75, .06, .85], [0, .5, Math.PI / 2]);
        for (const s of [-1, 1]) for (const q of [-1, 1]) k.round('linen', new T.SphereGeometry(.042, 10, 8), .3, .3, 0xeadfc6, [-.75 + s * .12 * Math.cos(.5) + q * .026 * Math.sin(.5), .062, .85 - s * .12 * Math.sin(.5) + q * .026 * Math.cos(.5)]);
        const den = stand(k.build({ shadow: true }), SPOTS.doghouse, .04, 1.3);
        // Somebody blinks inside after dark, and just before coming out.
        for (const s of [-1, 1]) glow(den, 0xffe45a, .13, s * .08, .34, .42, (n, t) => denEyes ?? n * (dogHome && t % 5.3 > .16 ? 1 : 0));
        kennel = den; den.name = 'doghouse';
    }
    {
        // A rolled bale: straw wound around, the roll showing at both ends, and loose stalks everywhere
        const k = kit(21, skin), b = k.random, roll = new T.CylinderGeometry(.72, .72, 1.15, 30, 5, true).rotateZ(Math.PI / 2), { position: p } = roll.attributes;
        for (let i = 0; i < p.count; i++) { const f = 1 + .018 * Math.sin(p.getX(i) * 21 + Math.atan2(p.getZ(i), p.getY(i)) * 5) - .03 * smoothstep(Math.abs(p.getX(i)), .5, .58); p.setY(i, p.getY(i) * f); p.setZ(i, p.getZ(i) * f); }
        roll.computeVertexNormals();
        const { uv } = roll.attributes;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 1.4);
        k.round('straw', roll, 1, 1, [1.3, 1.3, 1.25], [0, 0, 0], undefined, 0);
        for (const s of [-1, 1]) k.round('spiral', new T.CircleGeometry(.705, 30), 1, 1, [1.28, 1.26, 1.2], [s * .574, 0, 0], [0, s * Math.PI / 2, 0], 0);
        for (const x of [-.32, 0, .32]) k.round('sack', new T.TorusGeometry(.725, .007, 4, 30), 6, .1, 0x9d8a64, [x, 0, 0], [0, Math.PI / 2, 0], 0);
        for (let i = 0; i < 90; i++) {
            const a = b(0, 6.28), end = i % 3 === 0, x = end ? (i % 2 ? 1 : -1) * .58 : b(-.56, .56), q = end ? b(.2, .7) : .72;
            k.round('straw', new T.CylinderGeometry(.0035, .005, b(.1, .24), 3, 1, true), .1, .3, [1.9, 1.7, 1.3], [x, Math.cos(a) * q, Math.sin(a) * q], [b(0, 3), b(0, 3), b(0, 3)], .2);
        }
        const r = dice(23), places = [];
        const s = SPOTS.bales, c = Math.cos(s.yaw), q = Math.sin(s.yaw);
        for (const [x, y, z, turn] of [[-.75, .68, 0, .1], [.75, .68, .05, -.06], [0, 1.86, 0, .03]]) places.push({ x: s.x + c * x + q * z, z: s.z - q * x + c * z, y, yaw: s.yaw + turn });
        for (let i = 0; i < 13; i++) { const a = r(-.42, .5) + (i % 2) * .05, d = r(52, 74); places.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: .66, yaw: r(0, 6), size: r(1.1, 1.35) }); }
        const straw = field(k.geometry(), skin, places, .02);
        straw.castShadow = straw.receiveShadow = true;
    }

    // --- sunflowers always face the cat --------------------------------------------------------
    {
        const r = dice(31), places = [];
        const plant = plantCards([['stem', .2], ['stem', 1.8], ['sunflower', 0, 0, 1.38, .06, 1, -.14]]);
        for (let i = 0; i < 46; i++) { const a = lerp(SUNFLOWERS.from, SUNFLOWERS.to, (i + r(0, .8)) / 46), d = SUNFLOWERS.r + r(-.75, .75); places.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, size: r(.85, 1.3), color: new T.Color().setHSL(.12, .15, r(.78, .95)).getHex() }); }
        const row = field(plant, swaying(.014, { follow: true }), places, .03);
        row.receiveShadow = true;
    }

    // --- meadow flowers in the yard ---------------------------------------------------------------
    const meadow = ['daisies', 'coreopsis', 'cornflowers'].map((name) => plantCards([[name, 0], [name, Math.PI / 2]]));
    const meadowMaterial = swaying(.12);
    let meadows = [];
    function plantMeadow(puddles) {
        for (const mesh of meadows) { mesh.removeFromParent(); mesh.dispose(); }
        const places = [[], [], []], spin = () => Math.random() * Math.PI * 2;
        for (let c = 0; c < 46; c++) {
            const a = spin(), d = Math.sqrt(Math.random()) * (PLAY_RADIUS + 3), cx = Math.cos(a) * d, cz = Math.sin(a) * d;
            for (let i = 0; i < 7; i++) {
                const b = spin(), e = Math.random() * 2.2, x = cx + Math.cos(b) * e, z = cz + Math.sin(b) * e;
                if (Math.hypot(x, z) < 45 && isClearOfPuddles(x, z, .3, puddles) && pathAmount(x, z) < .1) places[c % 3].push({ x, z, yaw: spin(), size: .5 + Math.random() * .45 });
            }
        }
        meadows = places.map((spots, i) => field(meadow[i], meadowMaterial, spots, .02, false));
        for (const mesh of meadows) { mesh.name = 'flowers'; mesh.settle(); mesh.receiveShadow = true; }
    }

    // --- power line and crows -------------------------------------------------------------------------
    const poles = [], wires = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x2b2622 }));
    const seats = [];
    {
        for (let i = 0; i < 6; i++) poles.push({ x: 53.5 + .5 * Math.sin(i * 2), z: -62 + i * 25, yaw: 0 });
        const k = kit(43, skin);
        k.round('wood', new T.CylinderGeometry(.1, .16, 8.2, 12), .6, 5, AGED, [0, 4, 0]);
        k.board([2.5, .14, .12], AGED, [0, 7.4, .1]);
        for (const s of [-1, 1]) { k.board([.05, .8, .04], AGED_DARK, [s * .36, 7.08, .12], [0, 0, s * 1.05]); for (const x of [1.05, .55]) k.round('metal', new T.LatheGeometry([[.03, 0], [.05, .03], [.035, .07], [.055, .1], [.03, .16], [0, .17]].map(([a, b]) => new T.Vector2(a, b)), 12), .3, .1, 0x9fb8b0, [s * x, 7.47, .1]); }
        field(k.geometry(), skin, poles, .3);
        const points = new Float32Array(5 * 2 * 10 * 6);
        wires.geometry.setAttribute('position', new T.BufferAttribute(points, 3));
        root.add(wires);
        settlers.push(() => {
            let n = 0; seats.length = 0;
            for (let i = 0; i < 5; i++) for (const s of [-1.05, 1.05]) {
                const a = poles[i], b = poles[i + 1], ya = ground(a.x, a.z) + 7.3, yb = ground(b.x, b.z) + 7.3;
                const along = (u) => [lerp(a.x, b.x, u) + s, lerp(ya, yb, u) - 1.1 * 4 * u * (1 - u), lerp(a.z, b.z, u)];
                for (let j = 0; j < 10; j++) { points.set([...along(j / 10), ...along((j + 1) / 10)], n); n += 6; }
                if (s < 0 && i > 0 && i < 4) for (const u of [.3, .37, .52, .71]) seats.push({ at: along(u), yaw: -Math.PI / 2 + (u * 40 % 1 - .5) });
            }
            // A few more on the fence and one on the scarecrow, who is bad at the job.
            for (const deg of [-85, -83.5, 14, 47, 150, 196, 236]) {
                const step = Math.PI * 2 / 72, a = Math.round(deg * Math.PI / 180 / step) * step;
                const x = Math.cos(a) * FENCE_RADIUS, z = Math.sin(a) * FENCE_RADIUS;
                seats.push({ at: [x, ground(x, z) + 1.03, z], yaw: Math.atan2(-x, -z) + deg % 1.3 });
            }
            const p = scarecrow.position; seats.push({ at: [p.x, p.y + 2.75, p.z + .02], yaw: 1.2, scarecrow: true });
            wires.geometry.attributes.position.needsUpdate = true;
            wires.geometry.computeBoundingSphere();
            crows.forEach((crow, i) => Object.assign(crow, { mode: 'sit', t: 0, at: null, speed: null, seat: seats[i % seats.length] }));
            seatCrows = true;
        });
    }
    let seatCrows = true, sitting = null, flying = null;
    const crows = Array.from({ length: 26 }, (_, i) => ({ mode: 'sit', t: 0, phase: i * 1.7, seat: null, circling: i >= 20 }));

    // --- horizon trees ---------------------------------------------------------------------------------------
    {
        // Pictures of real-looking trees: two crossed cards each, so the whole wood is four draws.
        const r = dice(61), GOLD = new T.Color(.62, .8, .5), ONE = new T.Color(1, 1, 1), woods = { oak: [], ash: [], aspen: [], bush: [] };
        for (let i = 0; i < 150; i++) {
            const a = i / 150 * Math.PI * 2 + r(-.03, .03), pick = r(), name = pick < .48 ? 'oak' : pick < .88 ? 'ash' : 'aspen';
            const tone = r(.62, .86);
            woods[name].push({ x: Math.cos(a) * r(82, 97), z: Math.sin(a) * r(82, 97), size: r(.75, 1.25), yaw: r(0, 6), color: new T.Color(tone * r(.95, 1.2), tone, tone * r(.75, .95)).multiply(name === 'aspen' ? GOLD : ONE).getHex() });
        }
        for (let i = 0; i < 200; i++) { const a = i / 200 * Math.PI * 2 + r(-.03, .03), d = r(79, 90), tone = r(.6, .85); woods.bush.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, size: r(.7, 1.25), yaw: r(0, 6), color: new T.Color(tone * 1.15, tone, tone * .7).getHex() }); }
        const leafy = foliage({ cut: .3 });
        for (const [name, places] of Object.entries(woods)) field(plantCards([[name, 0], [name, Math.PI / 2]]), leafy, places, name === 'bush' ? .5 : .2);
        loadScenery('/models/tree_low_poly_lowpoly.glb', async ({ scene: source }) => {
            // Nobody gets close to these, so a third of the leaves will do.
            // The yard keeps its full trees, so thin out a copy.
            const copy = source.clone();
            copy.traverse((node) => { if (node.isMesh) node.geometry = node.geometry.clone(); });
            const tree = await simplifyModel(copy, { keep: .3, error: .3 });
            const box = new T.Box3().setFromObject(tree), scale = 6.4 / box.getSize(new T.Vector3()).y, pose = new T.Object3D(), spots = [];
            for (let i = 0; i < 400 && spots.length < 22; i++) { const a = r(0, 6.28), d = r(50, 74), p = { x: Math.cos(a) * d, z: Math.sin(a) * d }; if (!isFarmSpot(p.x, p.z, 3.5) && !(p.x > 47 && p.x < 60) && p.z > -36) spots.push(p); }
            const base = tree.clone(); base.position.set(0, 0, 0); base.quaternion.identity(); base.scale.setScalar(1);
            root.add(instanceModel(base, spots.map(({ x, z }) => {
                pose.position.set(x, ground(x, z) - .2, z); pose.rotation.y = r(0, 6); pose.scale.setScalar(scale * r(.8, 1.25)); pose.updateMatrix();
                return pose.matrix.clone();
            }), { castShadow: false }));
        }, (error) => console.warn('Farm trees could not load:', error));
    }

    // --- night: lights in the corn, tower and beacon ------------------------------------------------------------
    const wisps = [0, 1, 2, 3].map((i) => glow(root, i % 2 ? 0x7dffd0 : 0x9fe0ff, 1.5, 0, 0, 0, (n, t) => n * (.5 + .4 * Math.sin(t * 1.7 + i * 2))));
    glow(root, 0xff2a1a, 3.2, TOWER.x, 12, TOWER.z, (n, t) => n * (t % 2.4 < .5 ? 1 : .08));
    const settle = () => { for (const place of settlers) place(); for (const mesh of cornFields) mesh.settle(); };
    plantCorn();
    settle();

    // --- downloaded models --------------------------------------------------------------------------------------------
    let truck = null, rattle = 0, wasNear = false;
    void new ModelLoader().loadAsync('/models/farm.glb').then(({ scene: models }) => {
        const pick = (name) => { const node = models.getObjectByName(name); node.removeFromParent(); return node; };
        const warm = (node, color) => node.traverse((m) => { if (m.isMesh && m.material.map) m.material.color.set(color); });
        const barn = pick('barn'), tower = pick('tower');
        truck = pick('truck');
        warm(truck, 0xfff3e2); warm(barn, 0xffe0b8); warm(tower, 0xffeedd);
        truck.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = !m.material.transparent; });
        stand(truck, { ...SPOTS.truck, yaw: SPOTS.truck.yaw + 1.15 }, .06, 1.4);
        for (const s of [-1, 1]) glow(truck, 0xfff0c0, 1.5, s * .55, .82, 2.2, (n) => (rattle > 0 ? (Math.sin(rattle * 37) > -.2 ? 1 : .1) : 0) * Math.max(n, .35));
        stand(barn, BARN, .5);
        glow(barn, 0xffa040, 3.4, 0, 3.1, 4.4, (n, t) => n * (.7 + .08 * Math.sin(t * 13)));
        stand(tower, TOWER);
        const badge = new T.Mesh(new T.CylinderGeometry(1.76, 1.76, 2.2, 14, 1, true, -.72, 1.44), new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, map: paint(256, 256, (ctx) => {
            ctx.fillStyle = '#efe0bc'; ctx.beginPath(); ctx.moveTo(48, 40); ctx.lineTo(100, 84); ctx.lineTo(156, 84); ctx.lineTo(208, 40); ctx.quadraticCurveTo(224, 130, 200, 176); ctx.quadraticCurveTo(128, 240, 56, 176); ctx.quadraticCurveTo(32, 130, 48, 40); ctx.fill();
            ctx.globalCompositeOperation = 'destination-out';
            for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(128 + s * 38, 132, 16, 20, 0, 0, 7); ctx.fill(); }
            ctx.beginPath(); ctx.moveTo(116, 164); ctx.lineTo(140, 164); ctx.lineTo(128, 178); ctx.fill();
            for (let i = 0; i < 190; i++) { ctx.globalAlpha = .35; ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, Math.random() * 26); }
        }) }));
        badge.position.y = 7.4; badge.rotation.y = Math.atan2(-TOWER.x, -TOWER.z) - TOWER.yaw; tower.add(badge);
        const perch = pick('crow_perch'), fly = pick('crow_fly');
        const flock = (mesh, flap) => {
            const material = mesh.material.clone();
            material.side = T.DoubleSide;
            if (flap) {
                material.onBeforeCompile = (shader) => {
                    shader.uniforms.farmClock = clock;
                    shader.vertexShader = 'uniform float farmClock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
                        float beat = float(gl_InstanceID) * 1.7;
                        float reach = max(0., abs(position.x) - .05);
                        transformed.y += reach * (.25 + .95 * sin(farmClock * 13. + beat) * smoothstep(-.6, .2, sin(farmClock * .9 + beat)));`);
                };
            }
            const copies = new T.InstancedMesh(mesh.geometry, material, crows.length);
            copies.frustumCulled = false;
            root.add(copies);
            return copies;
        };
        sitting = flock(perch, false); flying = flock(fly, true);
        settle();
    }).catch((error) => console.warn('Farm models could not load:', error));

    // --- every frame -----------------------------------------------------------------------------------------------------
    const matrix = new T.Matrix4(), turn = new T.Quaternion(), euler = new T.Euler(0, 0, 0, 'YXZ');
    const size = new T.Vector3(), spot = new T.Vector3(), look = new T.Vector3(), forward = new T.Vector3();
    const aim = new T.Vector3(), flock = new T.Vector3();
    let flicker = 1, circle = null, denEyes = null, dogHome = true;

    let swirl = 0;
    const swirlSpeed = () => .85 + circle.progress * .75;

    /** Crows steer instead of following a rail, so they can change their minds in the air. */
    function flyTo(crow, i, delta, cat) {
        crow.t += delta;
        const at = crow.at ??= new T.Vector3().fromArray(crow.seat.at), speed = crow.speed ??= new T.Vector3();
        let pace = 13, home = false;
        if (crow.mode === 'ritual') {
            // A turning column over the rats that sinks and speeds up with the chant. The angle is added up
            // frame by frame, so a change of speed never makes the whole ring jump.
            const a = i * 2.4 + swirl, wide = 3.4 + i % 5 * .75, spin = swirlSpeed() * wide;
            aim.set(circle.x + Math.cos(a) * wide, circle.y + 3.6 - circle.progress * .9 + i % 6 * .62 + Math.sin(time * 1.4 + i) * .25, circle.z + Math.sin(a) * wide).sub(at);
            const left = aim.length();
            aim.multiplyScalar(Math.min(15, left * 2.6) / (left || 1));
            if (left < 6) { const near = 1 - left / 6; aim.x -= Math.sin(a) * spin * near; aim.z += Math.cos(a) * spin * near; }
            glide(crow, i, at, speed, delta, 7);
            return;
        } else if (crow.mode === 'burst') {
            aim.copy(at).add(look.set(Math.cos(i * 2.4) * 9, 6, Math.sin(i * 2.4) * 9));
            pace = 15;
            if (crow.t > 1.7) { crow.mode = 'fly'; crow.t = 4; }
        } else {
            const a = crow.phase + time * .55, wide = 9 + i % 7;
            if (crow.circling) flock.set(TOWER.x * .9, 0, TOWER.z * .82); else flock.copy(cat);
            aim.set(flock.x + Math.cos(a) * wide, flock.y + 11 + Math.sin(a * 1.7 + i) * 1.3 + i % 4 * .5, flock.z + Math.sin(a) * wide);
            home = !crow.circling && crow.t > 7 && !(crow.seat.scarecrow && strayed());
            if (home) aim.fromArray(crow.seat.at);
        }
        aim.sub(at);
        const left = aim.length();
        if (home && left < .12) { crow.mode = 'sit'; crow.at = crow.speed = null; seatCrows = true; return; }
        aim.multiplyScalar(Math.min(pace, left * 2.4) / (left || 1));
        glide(crow, i, at, speed, delta, home ? 6 : 3.2);
    }
    /** Turn toward `aim`, move, and point the beak where it is going. */
    function glide(crow, i, at, speed, delta, grip) {
        speed.lerp(aim, 1 - Math.exp(-delta * grip));
        at.addScaledVector(speed, delta);
        if (speed.x * speed.x + speed.z * speed.z > .01) crow.yaw = Math.atan2(speed.x, speed.z);
        turn.setFromEuler(euler.set(clamp(-speed.y * .09, -.6, .6), crow.yaw ?? 0, -.25));
        flying.setMatrixAt(i, matrix.compose(at, turn, size.setScalar(1.45)));
    }

    /** The rats' summoning circle calls every crow on the farm. When it breaks, they scatter. */
    function callCrows(ritual, delta) {
        if (ritual && !circle) {
            for (const crow of crows) { crow.mode = 'ritual'; crow.t = 0; }
            gameSfx.caw(ritual, 3);
            seatCrows = true;
        } else if (!ritual && circle) {
            for (const crow of crows) if (crow.mode === 'ritual') { crow.mode = 'burst'; crow.t = 0; }
            gameSfx.caw(circle, 4);
        }
        circle = ritual ? { x: ritual.x, y: ritual.y, z: ritual.z, progress: ritual.progress ?? 0 } : null;
        if (circle) swirl += delta * swirlSpeed();
    }

    // --- the scarecrow gets down -------------------------------------------------------------------------------
    const strayed = () => haunt.state !== 'post' || attic3 > 0;
    const probe = new T.Vector3();
    function inView(x, y, z, camera, edge = 1) {
        probe.set(x, y, z).project(camera);
        return probe.z < 1 && Math.abs(probe.x) < edge && Math.abs(probe.y) < edge + .25;
    }
    function crowSeesHimMove() {
        for (const crow of crows) if (crow.seat?.scarecrow && crow.mode === 'sit') { crow.mode = 'fly'; crow.t = 0; seatCrows = true; }
    }
    function returnToPost() {
        lunge = fall = 0;
        scarecrow.position.set(post.x, ground(post.x, post.z) - .04, post.z);
        scarecrow.rotation.set(0, Math.PI / 2, 0);
    }
    function faceCat(cat) { scarecrow.rotation.set(0, Math.atan2(cat.x - scarecrow.position.x, cat.z - scarecrow.position.z), 0); }
    /** Somewhere near the cat that the camera cannot see. */
    function creepUp(camera, cat, away, world) {
        for (let i = 0; i < 40; i++) {
            const a = Math.random() * Math.PI * 2, x = cat.x + Math.cos(a) * away, z = cat.z + Math.sin(a) * away, y = ground(x, z);
            if (Math.hypot(x, z) > PLAY_RADIUS - 1 || inView(x, y + 1.3, z, camera, 1.25) || Math.hypot(x - camera.position.x, z - camera.position.z) < 2.4) continue;
            if ([...(world?.trees ?? []), ...(world?.bushes ?? []), ...(world?.puddles ?? [])].some((o) => Math.hypot(o.x - x, o.z - z) < (o.trunkRadius ?? o.coverRadius ?? o.radius ?? .5) + .7)) continue;
            scarecrow.position.set(x, y - .04, z);
            faceCat(cat);
            return true;
        }
        return false;
    }
    let nearestStatue = Infinity, warned = false;
    const beacons = Array.from({ length: 6 }, () => {
        const place = new T.Group(), light = { power: 0 };
        root.add(place);
        glow(place, 0xffc85a, 3.2, 0, .5, 0, (n, t) => light.power * (.5 + .14 * Math.sin(t * 3)));
        glow(place, 0xfff0b8, .9, 0, .75, 0, (n, t) => light.power * (.8 + .2 * Math.sin(t * 7)));
        return { place, light };
    });
    /** While he walks, every cat statue in the yard glows. Standing next to one ends it. */
    function lightStatues(statues = [], on, cat) {
        nearestStatue = Infinity;
        beacons.forEach(({ place, light }, i) => {
            const statue = on && statues[i];
            light.power = statue ? 1 : 0;
            if (!statue) return;
            place.position.set(statue.x, ground(statue.x, statue.z), statue.z);
            nearestStatue = Math.min(nearestStatue, Math.hypot(statue.x - cat.x, statue.z - cat.z));
        });
    }
    function updateScarecrow(delta, { camera, cat, dark, playing, calm, world, statues, onCreep, onBanish }) {
        scarecrow.visible = attic3 <= 0;
        // At night he brings a little light of his own, or there would be nothing to see.
        stuffing.color.setScalar(lunge > 0 ? lerp(1, 8, dark) : haunt.state === 'stalk' ? lerp(1, 2.6, dark) : 1);
        if (lunge > 0) {
            lunge += delta;
            const t = Math.min(1, lunge / .17), reach = lerp(4.5, 1.02, t * t) - .1 * smoothstep(lunge, .2, .9), shake = calmMotion ? 0 : .022;
            scarecrow.quaternion.copy(camera.quaternion);
            scarecrow.rotateZ(calmMotion ? .12 : .16 * Math.sin(lunge * 47));
            up.set(0, 1, 0).applyQuaternion(scarecrow.quaternion);
            camera.getWorldDirection(forward);
            scarecrow.position.copy(camera.position).addScaledVector(forward, reach).addScaledVector(up, -2.14)
                .add(look.set(Math.sin(lunge * 91), Math.sin(lunge * 77), 0).multiplyScalar(shake));
        }
        if (fall > 0) {
            // He goes over backwards, stiff as a board, and the ground takes him.
            fall += delta;
            scarecrow.rotation.order = 'YXZ';
            scarecrow.rotation.x = -1.5 * smoothstep(fall, .12, .6);
            scarecrow.rotation.z = calmMotion ? 0 : .1 * Math.sin(fall * 60) * (1 - smoothstep(fall, 0, .4));
            scarecrow.position.y -= delta * 1.6 * smoothstep(fall, .6, .9);
        }
        lightStatues(statues, haunt.state === 'stalk' || haunt.state === 'fall', cat);
        if ((!playing && lunge <= 0 && fall <= 0) || attic3 > 0) return;
        const { x, y, z } = scarecrow.position, gap = Math.hypot(x - cat.x, z - cat.z);
        const seen = inView(x, y + 1.6, z, camera, .94);
        const event = haunt.update(delta, { calm, seen, dark, gap, statue: nearestStatue });
        if (event === 'step') {
            crowSeesHimMove();
            if (haunt.distance === HAUNT_STEPS[1] && !warned) { warned = true; onCreep?.(); }
            if (creepUp(camera, cat, haunt.distance, world)) gameSfx.creak(scarecrow.position); else haunt.retry();
        } else if (event === 'scare') {
            lunge = 1e-3;
            gameSfx.scare();
            for (const crow of crows) if (crow.mode === 'sit' && !crow.circling && Math.hypot(crow.seat.at[0] - cat.x, crow.seat.at[2] - cat.z) < 30) { crow.mode = 'fly'; crow.t = 0; seatCrows = true; }
        } else if (event === 'banish') {
            fall = 1e-3;
            gameSfx.caw(scarecrow.position, 3);
            onBanish?.(scarecrow.position.clone(), haunt.called);
        } else if (event === 'home') { warned = false; returnToPost(); }
        // It never moves while you are looking.
        else if (!seen && lunge <= 0 && fall <= 0) faceCat(cat);
    }

    function updateCrows(delta, { cat, night, playing, ritual }) {
        if (!sitting) return;
        callCrows(ritual, delta);
        let air = 0;
        crows.forEach((crow, i) => {
            if (crow.circling && crow.mode === 'sit') { crow.mode = 'fly'; crow.t = 9; }
            if (playing && crow.mode === 'sit' && Math.hypot(crow.seat.at[0] - cat.x, crow.seat.at[2] - cat.z) < 7.5) {
                crow.mode = 'fly'; crow.t = 0; seatCrows = true;
            }
            const up = crow.mode !== 'sit' && !(crow.circling && crow.mode === 'fly' && night > .6);
            if (up) { flyTo(crow, i, delta, cat); air++; }
            if (!up || crow.mode === 'sit') flying.setMatrixAt(i, matrix.makeScale(0, 0, 0));
        });
        flying.instanceMatrix.needsUpdate = air > 0 || flying.visible;
        flying.visible = air > 0;
        if (!seatCrows) return;
        seatCrows = false;
        crows.forEach((crow, i) => {
            if (crow.mode !== 'sit' || crow.circling) { sitting.setMatrixAt(i, matrix.makeScale(0, 0, 0)); return; }
            turn.setFromEuler(euler.set(0, crow.seat.yaw, 0));
            sitting.setMatrixAt(i, matrix.compose(spot.fromArray(crow.seat.at), turn, size.setScalar(1.45)));
        });
        sitting.instanceMatrix.needsUpdate = true;
    }

    function update(delta, { camera, cat, night = 0, hour = 12, playing = false, calm = false, ritual = null, world, statues, onCreep, onBanish }) {
        time += delta; clock.value = time; catAt.value.copy(cat);
        wheel.rotation.z -= delta * (1.1 + .5 * Math.sin(time * .23));
        const dark = smoothstep(night, .3, .75);

        glass.userData.lamp.value = dark;
        // The attic lamp stutters now and then. At three in the morning the scarecrow's post is empty,
        // and every time the lamp fails, whatever is up there has come closer to the glass.
        const three = playing && haunt.state === 'post' && dark > .9 && hour >= 3 && hour < 4;
        const before = attic3;
        attic3 = three ? attic3 + delta : 0;
        if (three && !before) crowSeesHimMove();
        if (before && !three) { returnToPost(); haunt.hurry(); }
        const act = attic3 < 9 ? 0 : attic3 < 19 ? 1 : 2, since = attic3 - [0, 9, 19][act];
        flicker = Math.sin(time * .37) < .82 || three ? 1 : (Math.sin(time * 41) > .1 ? 1 : .3);
        if (three && since < 1.1) flicker = since < .7 ? 0 : Math.sin(time * 60) > 0 ? .8 : .1;
        attic.userData.lamp.value = dark * flicker * (three ? .8 : 1);
        someone.visible = three && since > .6;
        someone.material.map.offset.x = act / 3;
        someone.material.opacity = act === 0 ? .82 : 1;

        smoke.forEach((puff, i) => {
            const age = (time * .16 + i / smoke.length) % 1;
            puff.position.set(smoke.origin[0] + age * 2.6 + Math.sin(time + i) * .15, smoke.origin[1] + age * 4.4, smoke.origin[2]);
            puff.scale.setScalar(.8 + age * 3);
        });
        smoke[0].material.opacity = .34 * (1 - dark * .8);

        updateScarecrow(delta, { camera, cat, dark, playing, calm, world, statues, onCreep, onBanish });

        const near = playing && Math.hypot(cat.x - SPOTS.truck.x, cat.z - SPOTS.truck.z) < 6;
        if (near && !wasNear) rattle = 1.6;
        wasNear = near; rattle = Math.max(0, rattle - delta);
        if (truck && rattle > 0) truck.children.forEach((part) => { part.rotation.z = Math.sin(rattle * 55) * .008 * rattle; });

        wisps.forEach((light, i) => {
            const a = CORN.from + .25 + (.5 + .5 * Math.sin(time * .05 + i * 1.9)) * .9, r = 53 + 9 * (.5 + .5 * Math.sin(time * .11 + i * 2.6));
            const x = Math.cos(a) * r, z = Math.sin(a) * r;
            if (dark) light.position.set(x, ground(x, z) + 1.7 + Math.sin(time * .8 + i) * .5, z);
        });
        for (const { sprite, power } of glows) {
            const strength = power(dark, time);
            sprite.visible = strength > .01;
            sprite.material.opacity = strength;
        }
        for (const change of sways) change(dark);
        updateCrows(delta, { cat, night, playing, ritual });
    }

    return {
        root, update, scarecrow,
        /** Seconds since the scarecrow jumped at the camera, or 0. */
        get scare() { return lunge; },
        callScarecrow() { haunt.call(); },
        /** He is out there because the rats called him. */
        get called() { return haunt.called; },
        /** A new round has new hills and puddles. */
        layout(puddles = []) { settle(); plantMeadow(puddles); },
        /** A new round starts with everything in its place. */
        reset(mode) { haunt.reset(mode); returnToPost(); warned = false; attic3 = 0; denEyes = null; dogHome = true; },
        /** The doghouse, for the dog's entrance. `stir` rocks it, `eyes` opens two lights inside. */
        den: {
            ...SPOTS.doghouse,
            stir(amount, open) { for (const part of kennel.children) if (part.isMesh) part.rotation.z = Math.sin(time * 48) * .02 * amount; denEyes = open; },
            leave() { this.stir(0, null); dogHome = false; },
            /** The dog itself lies inside, so the painted eyes stay shut. */
            asleep() { dogHome = false; }
        },
        /** The Harvester leaves its winner's portrait in the corn. */
        markVictory() {
            try { localStorage.setItem(CAT_CIRCLE, '1'); } catch { /* Private browsing. */ }
            plantCorn();
        }
    };
}
