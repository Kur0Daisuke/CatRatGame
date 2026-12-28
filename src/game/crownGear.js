import * as T from 'three';
import { t } from '../i18n/index.js';
import { mergeParts } from '../core/mergeParts.js';
import { canvasMap, crown, words, worn } from './royalCrest.js';

// What the Crown sends into the yard: the uniform of its guards and the posters they put up.

const STEEL = new T.MeshStandardMaterial({ color: 0xb9c2cc, metalness: .75, roughness: .32 }), GOLD = new T.MeshStandardMaterial({ color: 0xe6b445, metalness: .7, roughness: .3 });
const RED = new T.MeshStandardMaterial({ color: 0xa81f2d, roughness: .85, side: T.DoubleSide }), WOOD = new T.MeshStandardMaterial({ color: 0x6b4527, roughness: .9 }), DARK = new T.MeshStandardMaterial({ color: 0x4b2e19, roughness: .95 });

const FLAME = new T.MeshBasicMaterial({ color: 0xffd27a });
/** The helmet on its own, `r` wide, with its rim on y = 0 and the face along +z. */
export function guardHelmet(r) {
    const g = new T.Group(), put = (geometry, material, x, y, z) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    put(new T.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5), STEEL, 0, 0, 0).scale.set(1, .92, 1.1);
    const brim = put(new T.TorusGeometry(r * 1.02, r * .09, 8, 28), GOLD, 0, 0, 0); brim.rotation.x = Math.PI / 2; brim.scale.y = 1.1;
    put(new T.BoxGeometry(r * .16, r * .5, r * .1), STEEL, 0, -r * .12, r * 1.1);
    for (let i = 0; i < 7; i++) { const a = -.75 + i * .33, m = put(new T.SphereGeometry(r * .23, 10, 8), RED, 0, Math.cos(a) * r * 1.06, -Math.sin(a) * r * 1.12); m.scale.set(.55, 1.25, 1); m.rotation.x = -a; }
    return mergeParts(g);
}
let cloth = null;
const crest = () => cloth ??= new T.MeshStandardMaterial({ roughness: .85, side: T.DoubleSide, map: canvasMap(256, 256, (c, w, h) => { c.fillStyle = '#a81f2d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e6b445'; c.lineWidth = 14; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#e6b445'; crown(c, 128, 126, 140); }) });

/** A bent sheet: `curve(u, v)` gives the point for 0..1 along and across. */
function sheetOf(nu, nv, curve) {
    const g = new T.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...curve(uv.getX(i), 1 - uv.getY(i)));
    g.computeVertexNormals();
    return g;
}

/**
 * Helmet with a plume and a cape with the crown, in metres around the rat's paws, looking along +z. The captain also carries
 * the banner, so that a patrol can be seen from the other end of the yard. `fit` is measured on the yard rat.
 */
/** Everything in the uniform is measured on the rat that wears it. */
export function measureGuard(rat) {
    const { ratModel: model, ratContainer: box } = rat, home = box.position.clone(), turn = box.quaternion.clone();
    box.position.set(0, 0, 0); box.quaternion.identity(); box.updateMatrixWorld(true);
    const all = new T.Box3(), p = new T.Vector3(), points = [];
    model.traverse(o => { if (!o.isMesh || /accessor/i.test(o.name + (o.parent?.name ?? ''))) return; const at = o.geometry.attributes.position, step = Math.max(1, Math.floor(at.count / 4000)); for (let i = 0; i < at.count; i += step) { p.fromBufferAttribute(at, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, p); points.push(p.applyMatrix4(o.matrixWorld).clone()); all.expandByPoint(p); } });
    const long = all.max.z - all.min.z, slice = (a, b) => { const s = new T.Box3(); for (const q of points) if (q.z > all.max.z - long * b && q.z < all.max.z - long * a) s.expandByPoint(q); return s; };
    box.position.copy(home); box.quaternion.copy(turn);
    const skull=slice(.08,.3),body=slice(.36,.62);
    return { head: { y: skull.max.y - (skull.max.y - skull.min.y) * .22, z: all.max.z - long * .2, r: Math.max(.07, (skull.max.x - skull.min.x) * .36) }, back: { y: body.max.y, w: Math.min((body.max.x - body.min.x) / 2, long * .16), front: all.max.z - long * .33, length: long * .34 } };
}

export function guardUniform(captain, fit) {
    const g = new T.Group(), add = (geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const { head, back } = fit, r = head.r;
    const helmet = new T.Group(); helmet.position.set(0, head.y, head.z); helmet.rotation.x = .16; g.add(helmet);
    const put = (geometry, material, x, y, z) => { const m = add(geometry, material, x, y, z); helmet.add(m); return m; };
    put(new T.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5), STEEL, 0, 0, 0).scale.set(1, .92, 1.1);
    const brim = put(new T.TorusGeometry(r * 1.02, r * .09, 8, 28), GOLD, 0, 0, 0); brim.rotation.x = Math.PI / 2; brim.scale.y = 1.1;
    put(new T.BoxGeometry(r * .16, r * .5, r * .1), STEEL, 0, -r * .12, r * 1.1);
    for (let i = 0; i < 7; i++) { const a = -.75 + i * .33, m = put(new T.SphereGeometry(r * .23, 10, 8), RED, 0, Math.cos(a) * r * 1.06, -Math.sin(a) * r * 1.12); m.scale.set(.55, 1.25, 1); m.rotation.x = -a; }
    // The cape lies over the back and hangs down on both sides.
    add(sheetOf(12, 10, (u, v) => {
        const a = (u - .5) * 2.9, wide = back.w * (1.06 + .1 * v), z = back.front - v * back.length;
        return [Math.sin(a) * wide, back.y - (1 - Math.cos(a)) * back.w * .95 + .012 + .012 * Math.sin(v * 9 + u * 5), z];
    }), crest());
    add(new T.SphereGeometry(.022, 12, 10), GOLD, 0, back.y + .01, back.front + .004);
    if (captain) {
        add(new T.CylinderGeometry(.013, .016, 1.05, 8), WOOD, 0, back.y + .5, back.front - back.length * .45);
        add(new T.SphereGeometry(.034, 12, 10), GOLD, 0, back.y + 1.04, back.front - back.length * .45);
        add(sheetOf(12, 3, (u, v) => [.02 * Math.sin(u * 7), back.y + 1 - v * .4, back.front - back.length * .45 - .015 - u * .46]), crest());
    }
    if (captain) {
        // A lantern in front of the pole. crownHunt.js keeps the light with it.
        const y = back.y + .46, z = back.front - back.length * .45 + .07;
        add(new T.SphereGeometry(.034, 12, 10), FLAME, 0, y, z);
        for (const m of [-1, 1]) add(new T.CylinderGeometry(.036, .036, .012, 12), GOLD, 0, y + m * .042, z);
        g.userData.lantern = new T.Vector3(0, y, z);
    }
    mergeParts(g);
    return g;
}

/** A picture of the player's own cat, in the coat and the hat it is wearing right now. */
export function catPhoto(renderer, model, size = 640) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    if (!model) return canvas;
    const target = new T.WebGLRenderTarget(size, size, { samples: 4 }), studio = new T.Scene(), eye = new T.PerspectiveCamera(24, 1, .01, 20), cat = model.clone(true);
    cat.position.set(0, 0, 0); cat.rotation.set(0, 0, 0); cat.scale.copy(model.scale); cat.visible = true; cat.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(cat), middle = box.getCenter(new T.Vector3()), span = box.getSize(new T.Vector3());
    cat.position.sub(middle); studio.add(cat, new T.HemisphereLight(0xffffff, 0xa08a70, 2.4));
    const sun = new T.DirectionalLight(0xffffff, 2.2); sun.position.set(1, 2, 3); studio.add(sun);
    // Head and shoulders, a little from the side, like every bad passport picture.
    const high = Math.max(span.y, .2); eye.position.set(span.x * .5, high * .3, span.z / 2 + high * 1.9); eye.lookAt(0, high * .16, span.z * .22);
    const old = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), color = renderer.getClearColor(new T.Color()), pixels = new Uint8Array(size * size * 4);
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(studio, eye);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    renderer.setRenderTarget(old); renderer.setClearColor(color, alpha); target.dispose();
    const c = canvas.getContext('2d'), image = c.createImageData(size, size);
    // The card counts rows from the bottom and light without the curve of a screen.
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const from = ((size - 1 - y) * size + x) * 4, to = (y * size + x) * 4;
        for (let k = 0; k < 3; k++) image.data[to + k] = 255 * Math.pow(pixels[from + k] / 255, 1 / 2.2);
        image.data[to + 3] = pixels[from + 3];
    }
    c.putImageData(image, 0, 0);
    // Cut out the head and shoulders, wherever they ended up.
    let l = size, r = 0, top = size, low = 0;
    for (let y = 0; y < size; y += 2) for (let x = 0; x < size; x += 2) if (image.data[(y * size + x) * 4 + 3] > 90) { l = Math.min(l, x); r = Math.max(r, x); top = Math.min(top, y); low = Math.max(low, y); }
    if (r <= l) return canvas;
    const side = Math.max((r - l) * .92, (low - top) * .66), cut = document.createElement('canvas'); cut.width = cut.height = 300;
    cut.getContext('2d').drawImage(canvas, (l + r) / 2 - side / 2, top - side * .1, side, side, 0, 0, 300, 300);
    return cut;
}

/** `crime` is what the cat did, `reward` the price on its head. */
export const wantedMap = (photo, crime, reward) => canvasMap(512, 720, (c, w, h) => {
    worn(c, w, h, '#e3cc97', 420);
    c.strokeStyle = c.fillStyle = '#35200f'; c.lineWidth = 9; c.strokeRect(18, 18, w - 36, h - 36); c.lineWidth = 2; c.strokeRect(32, 32, w - 64, h - 64);
    words(c, t('wanted.title'), w / 2, 92, w - 96, 104); c.fillRect(56, 150, w - 112, 4);
    c.save(); c.fillStyle = '#c9a868'; c.fillRect(106, 170, 300, 300); c.beginPath(); c.rect(106, 170, 300, 300); c.clip();
    c.filter = 'sepia(.55) contrast(1.12)'; c.drawImage(photo, 106, 170, 300, 300); c.filter = 'none'; c.restore(); c.lineWidth = 6; c.strokeRect(106, 170, 300, 300);
    words(c, crime, w / 2, 512, w - 90, 38); c.fillStyle = '#a3281f'; words(c, t('wanted.reward', { n: reward.toLocaleString() }), w / 2, 580, w - 90, 52);
    c.fillStyle = '#35200f'; words(c, t('wanted.order'), w / 2 + 34, 652, w - 200, 28); c.fillStyle = '#a3281f'; crown(c, 88, 648, 58);
});

/** A post with a roofed board. `paper` is the sheet that comes off. */
export function noticePost(map) {
    const g = new T.Group(), add = (geometry, material, x, y, z) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    add(new T.BoxGeometry(.09, 1.5, .08), DARK, 0, .7, -.05);
    for (let i = 0; i < 4; i++) add(new T.BoxGeometry(.8, .235, .035), i % 2 ? WOOD : DARK, .008 * (i % 2 ? 1 : -1), .56 + i * .245, 0);
    for (const m of [-1, 1]) add(new T.BoxGeometry(.52, .035, .2), WOOD, m * .225, 1.5, 0).rotation.z = -m * .3;
    mergeParts(g);
    const paper = new T.Mesh(new T.PlaneGeometry(.62, .872), new T.MeshStandardMaterial({ map, roughness: .9 }));
    paper.position.set(0, .93, .024); paper.rotation.z = .018; paper.receiveShadow = true; g.add(paper);
    for (const [x, y] of [[-.27, 1.33], [.27, 1.34]]) { const nail = new T.Mesh(new T.SphereGeometry(.014, 8, 6), GOLD); nail.position.set(x, y, .03); g.add(nail); }
    return { group: g, paper };
}
/** What the guard in the film puts the poster up with. */
export function hammer() {
    const g = new T.Group(), stick = new T.Mesh(new T.CylinderGeometry(.012, .014, .3, 8), WOOD), top = new T.Mesh(new T.BoxGeometry(.13, .06, .06), STEEL);
    stick.position.y = .15; top.position.y = .3; stick.castShadow = top.castShadow = true; g.add(stick, top);
    return g;
}
