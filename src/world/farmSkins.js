import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Order of the 512 pixel squares in `public/farm/skins.jpg`, and how many metres each one covers. */
const SKINS = {
    wood: 1.3, siding: 1.9, boards: 2.4, shingles: 2, bark: .9, rings: 1, straw: .8, spiral: 1, sack: .45,
    plaid: .7, denim: .7, linen: 1.3, pumpkin: 1, brick: 1.3, stone: 2.2, metal: 1.7, paint: 1.4, earth: 3.4
};
const LAYERS = Object.keys(SKINS), SIZE = 512;

/** Old timber that has lost its varnish to the weather. */
export const AGED = [.82, 1.02, 1.3], AGED_DARK = [.5, .6, .74], AGED_PALE = [1.15, 1.4, 1.75];

/** All surfaces live in one layered texture, so a whole house is drawn with one material. */
function layered(data, size, depth) {
    const texture = new T.DataArrayTexture(data, size, size, depth);
    texture.format = T.RGBAFormat;
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.magFilter = T.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
}
export const skins = { value: layered(new Uint8Array(LAYERS.length * 4).fill(150), 1, LAYERS.length) };
let photo = null;
const waiting = [];

/** Calls back with `draw(ctx, name, x, y, size)`, which paints one of the surfaces on a canvas. */
export function withSkins(callback) {
    waiting.push(callback);
    if (photo) return void (photo.complete && callback(stamp));
    photo = new T.ImageLoader().load('/farm/skins.jpg', (image) => {
        photo = image;
        const canvas = document.createElement('canvas');
        canvas.width = SIZE; canvas.height = SIZE;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const data = new Uint8Array(SIZE * SIZE * 4 * LAYERS.length);
        ctx.scale(1, -1);
        for (let i = 0; i < LAYERS.length; i++) {
            ctx.drawImage(image, 0, i * SIZE, SIZE, SIZE, 0, -SIZE, SIZE, SIZE);
            data.set(ctx.getImageData(0, 0, SIZE, SIZE).data, i * SIZE * SIZE * 4);
        }
        skins.value.dispose();
        skins.value = layered(data, SIZE, LAYERS.length);
        for (const ready of waiting) ready(stamp);
    }, undefined, (error) => console.warn('Farm surfaces could not load:', error));
}
function stamp(ctx, name, x, y, size) {
    ctx.drawImage(photo, 0, LAYERS.indexOf(name) * SIZE, SIZE, SIZE, x, y, size, size);
}

/** `bend` is extra vertex code, for things that move in the wind. */
export function skinned({ bend = '', uniforms = {}, relief = .014, ...options } = {}) {
    const material = new T.MeshStandardMaterial({ roughness: .92, vertexColors: true, ...options });
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, { farmSkins: skins }, uniforms);
        const names = Object.keys(uniforms).map((name) => `uniform float ${name};\n`).join('');
        shader.vertexShader = 'attribute float skin;varying float vSkin;varying vec2 vSkinUv;\n' + names + shader.vertexShader
            .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSkin = skin; vSkinUv = uv;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + bend);
        shader.fragmentShader = 'uniform highp sampler2DArray farmSkins;varying float vSkin;varying vec2 vSkinUv;\n' + shader.fragmentShader
            .replace('#include <map_fragment>', `
                float skinLayer = floor(vSkin + .5);
                vec3 skinTexel = texture(farmSkins, vec3(vSkinUv, skinLayer)).rgb;
                diffuseColor.rgb *= skinTexel;`)
            // Bright parts of the photo stand out, dark gaps sink in.
            .replace('#include <normal_fragment_maps>', `
                vec3 skinWeight = vec3(.3, .5, .2);
                vec2 skinDx = dFdx(vSkinUv), skinDy = dFdy(vSkinUv);
                float skinHere = dot(skinTexel, skinWeight);
                float riseX = dot(texture(farmSkins, vec3(vSkinUv + skinDx, skinLayer)).rgb, skinWeight) - skinHere;
                float riseY = dot(texture(farmSkins, vec3(vSkinUv + skinDy, skinLayer)).rgb, skinWeight) - skinHere;
                vec3 alongX = dFdx(-vViewPosition), alongY = dFdy(-vViewPosition);
                vec3 crossX = cross(alongY, normal), crossY = cross(normal, alongX);
                float skinDet = dot(alongX, crossX) * (gl_FrontFacing ? 1. : -1.);
                vec3 skinSlope = sign(skinDet) * (riseX * crossX + riseY * crossY) * ${relief.toFixed(4)};
                normal = normalize(abs(skinDet) * normal - skinSlope);`);
    };
    material.customProgramCacheKey = () => 'skin' + bend + relief;
    return material;
}

/** Collects textured parts and joins them into a single mesh. */
export function kit(seed, material) {
    const parts = [], tint = new T.Color(), pose = new T.Object3D();
    const random = (low = 0, high = 1) => { seed = seed * 16807 % 2147483647; return low + (high - low) * seed / 2147483647; };
    function add(skin, geometry, color, position, rotation = [0, 0, 0], shade = .1) {
        const part = geometry.index ? geometry.toNonIndexed() : geometry;
        const n = part.attributes.position.count, colors = new Float32Array(n * 3);
        if (Array.isArray(color)) tint.setRGB(...color); else tint.set(color);
        tint.multiplyScalar(random(1 - shade, 1 + shade));
        for (let i = 0; i < n; i++) tint.toArray(colors, i * 3);
        part.setAttribute('color', new T.BufferAttribute(colors, 3));
        part.setAttribute('skin', new T.BufferAttribute(new Float32Array(n).fill(LAYERS.indexOf(skin)), 1));
        pose.position.set(...position); pose.rotation.set(...rotation); pose.updateMatrix();
        parts.push(part.applyMatrix4(pose.matrix));
    }
    return {
        random, add,
        /** A single board or beam, with the grain along its longest side. */
        board(size, color, position, rotation, shade = .14, skin = 'wood') {
            const box = new T.BoxGeometry(...size).toNonIndexed(), { position: p, normal, uv } = box.attributes;
            const long = size.indexOf(Math.max(...size)), shift = random(0, 5), slide = random(0, 5), scale = 1 / SKINS[skin];
            for (let i = 0; i < p.count; i++) {
                const across = [0, 1, 2].find((axis) => axis !== long && Math.abs(normal.getComponent(i, axis)) < .5) ?? 0;
                uv.setXY(i, p.getComponent(i, across) * scale + shift, p.getComponent(i, long) * scale + slide);
            }
            add(skin, box, color, position, rotation, shade);
        },
        /** A wall or slab covered in siding, brick, shingles and so on. Rows run level and +z on top is downhill. */
        block(skin, size, color, position, rotation, shade = .04) {
            const box = new T.BoxGeometry(...size).toNonIndexed(), { position: p, normal, uv } = box.attributes, scale = 1 / SKINS[skin];
            for (let i = 0; i < p.count; i++) {
                const top = Math.abs(normal.getY(i)) > .5, side = Math.abs(normal.getX(i)) > .5;
                uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) * scale, (top ? -p.getZ(i) : p.getY(i) + position[1]) * scale);
            }
            add(skin, box, color, position, rotation, shade);
        },
        /** Any round or odd shape. `u` and `v` say how often the surface repeats over it. */
        round(skin, geometry, u, v, color, position, rotation, shade) {
            const { uv } = geometry.attributes, slide = u % 1 || v % 1 ? random() : 0;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u + slide, uv.getY(i) * v + slide);
            add(skin, geometry, color, position, rotation, shade);
        },
        geometry() { return mergeGeometries(parts); },
        build({ shadow = false } = {}) {
            const group = new T.Group(), mesh = new T.Mesh(mergeGeometries(parts), material);
            mesh.castShadow = mesh.receiveShadow = shadow;
            group.add(mesh);
            return group;
        }
    };
}

/** Where each plant sits in `public/farm/foliage.webp`, in pixels, and its real height. */
const SHEET = 2048;
export const PLANTS = {
    oak: [0, 0, 512, 704, 12], ash: [512, 0, 512, 704, 13], aspen: [1024, 0, 512, 704, 11], bush: [1536, 192, 512, 512, 5],
    cornA: [0, 704, 384, 768, 2.3], cornB: [384, 704, 384, 768, 2.3], cornC: [768, 704, 384, 768, 2.3],
    sunflower: [1152, 704, 512, 512, .66], stem: [1664, 704, 384, 768, 1.8], leaf: [1152, 1216, 256, 256, .4],
    daisies: [0, 1472, 384, 576, .48], coreopsis: [384, 1472, 384, 576, .46], cornflowers: [768, 1472, 384, 576, .5]
};
let sheet = null;
export function foliage({ bend = '', uniforms = {}, cut = .42 } = {}) {
    if (!sheet) {
        sheet = new T.TextureLoader().load('/farm/foliage.webp', undefined, undefined, (error) => console.warn('Farm plants could not load:', error));
        sheet.colorSpace = T.SRGBColorSpace;
        sheet.anisotropy = 4;
    }
    const material = new T.MeshLambertMaterial({ map: sheet, alphaTest: cut, side: T.DoubleSide });
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        const names = Object.entries(uniforms).map(([name, { value }]) => `uniform ${value?.isVector3 ? 'vec3' : 'float'} ${name};\n`).join('');
        shader.vertexShader = names + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + bend);
        // Light is already painted into the plants, so both sides of a leaf get the same.
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    };
    material.customProgramCacheKey = () => 'plants' + bend;
    return material;
}
/** Flat pictures of plants, joined into one shape: `[name, yaw, x, y, z, scale, pitch]`. */
export function plantCards(cards) {
    const parts = cards.map(([name, yaw = 0, x = 0, y = 0, z = 0, scale = 1, pitch = 0]) => {
        const [px, py, w, h, tall] = PLANTS[name], card = new T.PlaneGeometry(tall * w / h, tall).translate(0, tall / 2, 0), { uv, normal } = card.attributes;
        for (let i = 0; i < 4; i++) {
            uv.setXY(i, (px + 1.5 + uv.getX(i) * (w - 3)) / SHEET, 1 - (py + 1.5 + (1 - uv.getY(i)) * (h - 3)) / SHEET);
            normal.setXYZ(i, 0, 1, 0);
        }
        const matrix = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')), new T.Vector3(scale, scale, scale));
        const normals = normal.clone();
        card.applyMatrix4(matrix);
        card.setAttribute('normal', normals);
        return card;
    });
    return mergeGeometries(parts);
}
