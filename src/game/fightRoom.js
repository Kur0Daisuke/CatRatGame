import {t} from '../i18n/index.js';
import {noticeMap,sheet} from './royalCrest.js';
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {textured} from '../systems/surfaces.js';
import {CatVfx} from '../systems/catVfx.js';
import {cheeseWheel} from './cheese.js';
import {ratTemplate} from './rat.js';
import {arenaRat,loadArenaRats,standing} from './arenaRats.js';
import {ringLight} from './ringLight.js';
import {ARENA,FOES,PERFECT_WINDOW,RADIAL} from './fightRules.js';

const TAU = Math.PI*2;
/** Height of the tunnel floor, level with the back row. */
export const TUNNEL_FLOOR = 1.42;
/** Where the announcer stands, above the north barricade. */
export const PODIUM = {x:0,y:1.28,z:-ARENA-1.25};

/** Freeze the skinned rat in its rest pose so the crowd can share one instanced mesh. */
function bakeRat(template) {
    template.updateMatrixWorld(true);
    let source = null;
    template.traverse(obj => { if (obj.isSkinnedMesh) source ??= obj; });
    const geometry = source.geometry.clone();
    const point = new T.Vector3(), {position} = geometry.attributes;
    for (let i=0;i<position.count;i++) {
        source.getVertexPosition(i,point);
        point.applyMatrix4(source.matrixWorld);
        position.setXYZ(i,point.x,point.y,point.z);
    }
    for (const name of ['skinIndex','skinWeight']) geometry.deleteAttribute(name);
    geometry.computeVertexNormals();
    return new T.Mesh(geometry,source.material);
}

/** Underground arena, crowd, fighters and arena events. All rules live in fightRules.js. */
export function createFightRoom(game) {
    const scene = new T.Scene();
    scene.background = new T.Color(0x0d0807);
    scene.fog = new T.Fog(0x140b08,13,30);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fx = new CatVfx(scene);

    const cube = new T.BoxGeometry(), ball = new T.SphereGeometry(1,16,12), tube = new T.CylinderGeometry(1,1,1,20);
    const rock = new T.DodecahedronGeometry(1);
    const wood = textured('wood',0xc08a58), oak = textured('wood',0x7a5538), pale = textured('wood',0xe2bb86);
    const earth = textured('ground',0xd9b48c,.05), wall = textured('wall',0x9a7c68,.06);
    const iron = new T.MeshStandardMaterial({color:0x5b5a5e,roughness:.4,metalness:.85,envMap:ringLight()});
    const plain = color => new T.MeshStandardMaterial({color,roughness:.75});
    const red = plain(0xc8322b), blue = plain(0x3569c4), black = plain(0x1c1a24), white = plain(0xf1e6d2);
    const gold = new T.MeshStandardMaterial({color:0xffc54a,roughness:.3,metalness:.9,envMap:ringLight()});
    const glow = color => new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide});

    function put(parent, geo, material, x, y, z, sx = 1, sy = sx, sz = sx) {
        const mesh = new T.Mesh(geo,material);
        mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz);
        parent.add(mesh);
        return mesh;
    }
    const flat = mesh => { mesh.rotation.x = -Math.PI/2; return mesh; };

    // --- arena ---------------------------------------------------------
    const ambient = new T.HemisphereLight(0xffdcb4,0x6b4636,1.1);
    const spot = new T.DirectionalLight(0xffe8c4,1.7);
    spot.position.set(2.5,9,3);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024,1024);
    Object.assign(spot.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:18});
    scene.add(ambient,spot);

    const ground = new T.CircleGeometry(ARENA+.3,72);
    for (let i=0, uv=ground.attributes.uv;i<uv.count;i++) uv.setXY(i,uv.getX(i)*4.5,uv.getY(i)*4.5);
    flat(put(scene,ground,earth,0,0,0)).receiveShadow = true;
    const chalk = glow(0xffecc4); chalk.opacity = .32;
    flat(put(scene,new T.RingGeometry(1.45,1.52,56),chalk,0,.012,0));
    flat(put(scene,new T.RingGeometry(ARENA-.42,ARENA-.36,80),chalk,0,.012,0));

    const board = new T.Object3D();
    const planks = 74;
    const fence = new T.InstancedMesh(cube,wood,planks);
    for (let i=0;i<planks;i++) {
        const a = i*TAU/planks;
        board.position.set(Math.sin(a)*(ARENA+.12),.4+.05*Math.sin(i*7.1),Math.cos(a)*(ARENA+.12));
        board.rotation.set(0,a,.03*Math.sin(i*3.7));
        board.scale.set(.43,.94+.16*Math.sin(i*5.3),.09);
        board.updateMatrix();
        fence.setMatrixAt(i,board.matrix);
        fence.setColorAt(i,new T.Color().setScalar(.68+.3*Math.abs(Math.sin(i*2.9))));
    }
    fence.castShadow = fence.receiveShadow = true;
    scene.add(fence);
    for (const y of [.22,.66]) {
        const rail = put(scene,new T.TorusGeometry(ARENA+.03,.045,6,80),oak,0,y,0);
        rail.rotation.x = Math.PI/2;
    }
    // Two wooden tiers for the crowd, then the cave wall.
    const tiers = [[ARENA+.25,ARENA+1.35,.5],[ARENA+1.35,ARENA+2.6,1.05]];
    for (const [inner,outer,y] of tiers) {
        flat(put(scene,new T.RingGeometry(inner,outer,64),oak,0,y,0)).receiveShadow = true;
        put(scene,new T.CylinderGeometry(inner,inner,.55,64,1,true),wall,0,y-.27,0).material.side = T.DoubleSide;
    }
    const cave = put(scene,new T.CylinderGeometry(ARENA+2.7,ARENA+3.6,6.5,48,1,true),wall.clone(),0,3.1,0);
    cave.material.side = T.BackSide;
    for (let i=0, uv=cave.geometry.attributes.uv;i<uv.count;i++) uv.setXY(i,uv.getX(i)*8,uv.getY(i)*1.6);
    const boulders = new T.InstancedMesh(rock,textured('rock',0x8e7663,.05),54);
    for (let i=0;i<54;i++) {
        const a = i*2.4, r = ARENA+2.75;
        board.position.set(Math.sin(a)*r,1.1+(i%5)*.62,Math.cos(a)*r);
        board.rotation.set(i,a,0);
        // Leave the tunnel mouth clear.
        board.scale.setScalar(Math.cos(a) > .93 && i%5 > 0 ? .01 : .3+.34*Math.abs(Math.sin(i*4.1)));
        board.updateMatrix();
        boulders.setMatrixAt(i,board.matrix);
    }
    scene.add(boulders);

    // Tunnel used by the opening shot. It ends high on the south wall.
    const tunnel = new T.Group();
    scene.add(tunnel);
    tunnel.position.set(0,2.1,ARENA+2.4);
    const bore = new T.CylinderGeometry(.95,.95,14,18,1,true);
    for (let i=0, uv=bore.attributes.uv;i<uv.count;i++) uv.setXY(i,uv.getX(i)*3,uv.getY(i)*7);
    const lining = textured('ground',0xa07a5c,.06); lining.side = T.BackSide;
    put(tunnel,bore,lining,0,0,7).rotation.x = Math.PI/2;
    // Trodden earth and a few boards, so the cat has something to walk on.
    const path = new T.PlaneGeometry(1.5,14,1,1);
    for (let i=0, uv=path.attributes.uv;i<uv.count;i++) uv.setXY(i,uv.getX(i)*1.1,uv.getY(i)*9);
    flat(put(tunnel,path,earth,0,TUNNEL_FLOOR-tunnel.position.y,7)).receiveShadow = true;
    for (let i=0;i<14;i++) {
        const plank = put(tunnel,cube,i%2?oak:wood,.05*Math.sin(i*5),TUNNEL_FLOOR-tunnel.position.y+.004,.5+i*.98,1.05+.12*Math.sin(i*3),.02,.17);
        plank.rotation.y = .09*Math.sin(i*7); plank.receiveShadow = true;
    }
    for (let i=0;i<7;i++) {
        const brace = new T.Group();
        tunnel.add(brace); brace.position.z = .2+i*2;
        for (const x of [-.76,.76]) put(brace,cube,oak,x,-.05,0,.13,1.5,.16);
        put(brace,cube,oak,0,.7,0,1.7,.14,.18);
    }
    const lamp = put(tunnel,ball,new T.MeshBasicMaterial({color:0xffc56b}),.55,.42,5.2,.07);
    const lampLight = new T.PointLight(0xffb45e,9,11,1.4);
    lampLight.position.copy(lamp.position); lampLight.position.x = 0;
    tunnel.add(lampLight);

    // Hanging lanterns. Two carry real lights, the rest are bright glass.
    const lanterns = [];
    for (let i=0;i<8;i++) {
        const a = i*TAU/8+.39, group = new T.Group();
        scene.add(group);
        group.position.set(Math.sin(a)*(ARENA+.9),4.3,Math.cos(a)*(ARENA+.9));
        put(group,cube,black,0,-.7,0,.025,1.4,.025);
        const glass = new T.MeshBasicMaterial({color:0xffc56b});
        put(group,tube,glass,0,-1.55,0,.13,.28,.13);
        for (const y of [-1.38,-1.72]) put(group,tube,iron,0,y,0,.17,.05,.17);
        let light = null;
        if (i%4 === 0) {
            light = new T.PointLight(0xffa648,16,12,1.6);
            light.position.y = -1.6; group.add(light);
        }
        lanterns.push({group,glass,light});
    }

    // Two banners of a crowned rat. He is not one of the fighters.
    {
        const banner = noticeMap(t('crest.guard'));
        for (const k of [-1,1]) { const a = Math.PI+k*.5, m = sheet(banner,1.5,2.1); m.position.set(Math.sin(a)*(ARENA+2.05),3,Math.cos(a)*(ARENA+2.05)); m.rotation.y = a+Math.PI; scene.add(m); }
    }

    // Announcer's box.
    const stage = new T.Group();
    scene.add(stage); stage.position.set(PODIUM.x,0,PODIUM.z);
    put(stage,cube,pale,0,.94,0,1.9,.68,1.15);
    put(stage,cube,red,0,.98,.6,1.98,.44,.04);
    for (const x of [-.72,0,.72]) put(stage,ball,gold,x,.98,.63,.07,.07,.03);
    const announcer = new T.Group();
    stage.add(announcer); announcer.position.set(0,PODIUM.y,.05);
    // Rats face -z in their own space. Turn this one toward the ring.
    announcer.rotation.y = Math.PI;
    const microphone = new T.Group();
    stage.add(microphone); microphone.position.set(0,PODIUM.y,.52);
    put(microphone,tube,iron,0,.012,0,.09,.024,.09); put(microphone,tube,iron,0,.13,0,.011,.26,.011);
    // Old ribbon microphone: a slotted grille in a polished yoke.
    const head = new T.Group();
    microphone.add(head); head.position.y = .31; head.rotation.x = -.25;
    put(head,new T.CapsuleGeometry(.036,.052,6,18),black,0,0,0);
    for (let i=-3;i<=3;i++) put(head,new T.TorusGeometry(.037-.0011*i*i,.0035,6,22),iron,0,i*.013,0).rotation.x = Math.PI/2;
    for (const x of [-.043,.043]) put(head,cube,iron,x,-.022,0,.006,.075,.012);
    put(head,cube,iron,0,-.06,0,.09,.008,.014);

    // --- crowd -----------------------------------------------------------
    let crowd = null, cheer = .3;
    const seats = [];
    for (const [count,r,y] of [[30,ARENA+.8,.5],[36,ARENA+1.85,1.05]]) for (let i=0;i<count;i++) {
        const a = (i+.5*(r > ARENA+1))*TAU/count;
        if (Math.cos(a) < -.96 || (y > 1 && Math.cos(a) < -.74) || (Math.cos(a) > .985 && y > 1)) continue;
        seats.push({a,r:r+.12*Math.sin(i*9.7),y,phase:i*2.4,size:.23+.05*Math.abs(Math.sin(i*3.3))});
    }
    const ready = Promise.all(['dumb','scout','pouncer'].map(ratTemplate)).then(([dumb]) => {
        const baked = bakeRat(dumb);
        crowd = new T.InstancedMesh(baked.geometry,baked.material,seats.length);
        crowd.frustumCulled = false;
        seats.forEach((_,i) => crowd.setColorAt(i,new T.Color([0xffffff,0xd9b48a,0xa9a4b8,0xffdcb0][i%4])));
        scene.add(crowd);
    });
    // The contenders watch from the back row, either side of the announcer, until their bout.
    const bench = [['rookie',0,-3],['boxer',1,-2],['ninja',2,-1],['tank',3,1],['twinA',4,2],['twinB',4,3]].map(([name,round,place]) => {
        const kind = name.startsWith('twin') ? 'twin' : name, a = Math.PI+Math.sign(place)*(.16+.15*Math.abs(place));
        return {name,kind,round,a,twin:name === 'twinB' ? 1 : 0,x:Math.sin(a)*(ARENA+1.62),y:1.05,z:Math.cos(a)*(ARENA+1.62),rat:null};
    });
    const seatOf = foe => bench.find(s => s.kind === foe.kind && s.twin === foe.twin);
    /** The heckler in the front row who gets a close-up. */
    const heckler = seats.reduce((best,s) => s.y < 1 && Math.abs(s.a-TAU*.3) < Math.abs(best.a-TAU*.3) ? s : best, seats[0]);

    const spectator = new T.Group();
    scene.add(spectator);
    spectator.position.set(Math.sin(heckler.a)*heckler.r,heckler.y+.66*heckler.size+.13,Math.cos(heckler.a)*heckler.r);
    spectator.rotation.y = heckler.a; spectator.scale.setScalar(heckler.size);
    let host = null, critic = null, library = null, failed = false;
    loadArenaRats().then(rats => {
        library = rats;
        host = arenaRat(library,'announcer'); host.model.scale.setScalar(.34); host.model.position.y = .66*.34;
        announcer.add(host.model);
        for (const s of bench) {
            s.rat = arenaRat(library,s.name);
            const size = FOES[s.kind].size;
            s.rat.model.scale.setScalar(size); s.rat.model.position.set(s.x,s.y+standing(s.kind)*size,s.z);
            s.rat.model.rotation.y = s.a;
            scene.add(s.rat.model);
        }
        critic = arenaRat(library,'rogue');
        spectator.add(critic.model);
    }).catch(error => { failed = true; console.error('Could not load the arena rats',error); });

    // --- fighters ----------------------------------------------------------
    const markCanvas = document.createElement('canvas');
    markCanvas.width = markCanvas.height = 96;
    const ctx = markCanvas.getContext('2d');
    ctx.font = '900 88px Georgia'; ctx.textAlign = 'center';
    ctx.lineWidth = 14; ctx.strokeStyle = '#2a0c06'; ctx.lineJoin = 'round';
    ctx.strokeText('!',48,78); ctx.fillStyle = '#fff'; ctx.fillText('!',48,78);
    const markMap = new T.CanvasTexture(markCanvas); markMap.colorSpace = T.SRGBColorSpace;

    const fighters = [];
    const lane = new T.PlaneGeometry(1,1).translate(0,.5,0);
    const disc = new T.CircleGeometry(1,48), hoop = new T.RingGeometry(.86,1,64);
    // Four-pointed throwing star with a hole through the middle.
    const outline = new T.Shape();
    for (let i=0;i<8;i++) {
        const a = i*Math.PI/4, r = i%2 ? .3 : 1;
        outline[i ? 'lineTo' : 'moveTo'](Math.cos(a)*r,Math.sin(a)*r);
    }
    outline.holes.push(new T.Path().absarc(0,0,.12,0,TAU,true));
    const starShape = new T.ExtrudeGeometry(outline,{depth:.05,bevelSize:.05,bevelThickness:.05,bevelSegments:1}).rotateX(Math.PI/2);
    const starSteel = new T.MeshStandardMaterial({color:0xe6e9f0,emissive:0x6f7c92,roughness:.3,metalness:.9,envMap:ringLight(),envMapIntensity:2});
    function fighterFor(foe) {
        let view = fighters.find(f => f.foe === foe);
        if (view?.rat) return view;
        view ??= fighters.find(f => !f.foe && f.kind === foe.kind && f.twin === foe.twin);
        if (!view) {
            const body = new T.Group();
            scene.add(body);
            const mark = new T.Sprite(new T.SpriteMaterial({map:markMap,depthTest:false,transparent:true}));
            mark.renderOrder = 6; scene.add(mark);
            const halo = flat(put(scene,new T.RingGeometry(.48,.56,36),glow(0x9dff8a),0,.03,0));
            const path = flat(put(scene,lane,glow(0xff5a36),0,.02,0));
            const area = flat(put(scene,disc,glow(0xff5a36),0,.018,0));
            const wave = flat(put(scene,hoop,glow(0xffb03a),0,.05,0));
            const star = put(scene,starShape,starSteel,0,.3,0,.27);
            view = {kind:foe.kind,twin:foe.twin,body,mark,halo,path,area,wave,star,materials:[]};
            fighters.push(view);
        }
        if (!view.rat && library) {
            view.rat = arenaRat(library,foe.kind === 'twin' ? (foe.twin ? 'twinB' : 'twinA') : foe.kind);
            view.materials = view.rat.materials;
            view.body.add(view.rat.model);
        } else if (!view.rat && failed) {
            // Offline without the ring models: send in a plain yard rat.
            view.rat = {pose() {}};
            ratTemplate('dumb').then(template => view.body.add(clone(template)));
        }
        view.foe = foe; view.flash = 0;
        return view;
    }

    // --- arena events ------------------------------------------------------
    const pool = (count,make) => Array.from({length:count},() => { const obj = make(); obj.visible = false; scene.add(obj); return obj; });
    const crates = pool(6,() => {
        const crate = new T.Group();
        put(crate,cube,pale,0,.32,0,.62).castShadow = true;
        for (const s of [-1,1]) { put(crate,cube,oak,s*.29,.32,0,.07,.66,.66); put(crate,cube,oak,0,.32,s*.29,.66,.66,.07); }
        return crate;
    });
    const wheel = cheeseWheel();
    const cheeses = pool(8,() => { const obj = wheel.clone(); obj.scale.setScalar(.45); return obj; });
    const wet = new T.MeshStandardMaterial({color:0x5b8fa8,roughness:.08,metalness:.25,transparent:true,opacity:.72});
    const puddles = pool(4,() => flat(new T.Mesh(new T.CircleGeometry(1,36),wet)));
    const warnings = pool(8,() => flat(new T.Mesh(new T.CircleGeometry(1,32),glow(0xff4a2a))));
    const walls = pool(4,() => {
        const slab = new T.Group();
        for (let i=0;i<5;i++) put(slab,cube,i%2?wood:oak,(i-2)*.42,.95,0,.38,1.9,.1).castShadow = true;
        for (const y of [.4,1.5]) put(slab,cube,oak,0,y,.07,2.1,.13,.07);
        return slab;
    });
    const chips = pool(26,() => new T.Mesh(cube,pale)).map(mesh => ({mesh,life:0,v:new T.Vector3()}));
    let chipAt = 0;
    function burst(at, count, material, power = 1) {
        for (let i=0;i<count;i++) {
            const chip = chips[chipAt++ % chips.length], a = Math.random()*TAU, s = (.8+Math.random()*1.8)*power;
            chip.life = .7; chip.mesh.visible = true; chip.mesh.material = material;
            chip.mesh.position.set(at.x,at.y ?? .3,at.z);
            chip.mesh.scale.set(.05+Math.random()*.1,.03,.05+Math.random()*.06);
            chip.v.set(Math.sin(a)*s,1.4+Math.random()*2*power,Math.cos(a)*s);
        }
    }
    const slash = flat(put(scene,new T.RingGeometry(.42,.86,24,1,-.95,1.9),glow(0xfff3cf),0,.3,0));
    slash.visible = false;
    const flashes = pool(5,() => flat(new T.Mesh(new T.RingGeometry(.72,1,36),glow(0xffffff)))).map(mesh => ({mesh,life:0}));
    let flashAt = 0;
    function ring(at, color, size = 1) {
        const f = flashes[flashAt++ % flashes.length];
        f.life = 1; f.size = size;
        f.mesh.position.set(at.x,.06,at.z); f.mesh.material.color.setHex(color); f.mesh.visible = true;
    }

    let time = 0, shake = 0, slashLife = 0, speaking = false, heckling = false;
    const jolt = amount => { if (!still.matches) shake = Math.max(shake,amount); };
    /** React to one rule event. Sound is handled by the caller. */
    function react(event) {
        const at = {x:event.x,z:event.z,y:.32};
        const view = event.foe && fighters.find(f => f.foe === event.foe);
        switch (event.type) {
            case 'swipe': slash.visible = true; slashLife = 1; slash.rotation.z = event.yaw-Math.PI/2; slash.position.set(at.x,.3,at.z); break;
            case 'hit':
                if (view) view.flash = 1;
                fx.spawnYardSmoke({x:at.x,y:.05,z:at.z}); ring(at,event.strong?0xffd05a:0xfff0d2,event.strong?1.5:.8);
                jolt(event.strong?.16:.06); cheer = Math.min(1,cheer+(event.strong?.5:.15)); break;
            case 'hurt': ring(at,0xff3b28,1.2); jolt(.2); cheer = 1; break;
            case 'perfect': ring(at,0x8be9ff,2); cheer = 1; break;
            case 'block': case 'clang': burst(at,4,iron,.6); break;
            case 'smoke': fx.spawnYardSmoke({x:at.x,y:.1,z:at.z}); fx.spawnYardSmoke({x:at.x,y:.3,z:at.z},true); break;
            case 'crash': burst({x:at.x*1.05,y:.5,z:at.z*1.05},14,wood,1.2); fx.spawnYardSmoke({x:at.x,y:.1,z:at.z},true); jolt(.3); cheer = 1; break;
            case 'crates': burst(at,10,pale); fx.spawnYardSmoke({x:at.x,y:.05,z:at.z}); jolt(.12); break;
            case 'barricade': burst(at,10,oak); fx.spawnYardSmoke({x:at.x,y:.05,z:at.z},true); jolt(.2); break;
            case 'lunge':
                if (event.move === 'slam') { burst({x:at.x,y:.1,z:at.z},8,earth,1.1); fx.spawnYardSmoke({x:at.x,y:.05,z:at.z},true); jolt(.2); }
                break;
            case 'crushed': jolt(.24); cheer = 1; break;
            case 'ko': fx.spawnYardSmoke({x:at.x,y:.1,z:at.z},true); jolt(.26); cheer = 1; break;
            case 'snack': ring(at,0xffd95e,1); break;
        }
    }

    function drawHazard() {
        const {type,items=[]} = game.hazard ?? {};
        for (const list of [crates,cheeses,puddles,walls,warnings]) for (const obj of list) obj.visible = false;
        items.forEach((item,i) => {
            if (type === 'puddles') {
                const obj = puddles[i]; if (!obj) return;
                obj.visible = true; obj.position.set(item.x,.016,item.z); obj.scale.set(item.r,item.r*.93,1);
                return;
            }
            const u = Math.min(1,item.t/item.fall);
            const warn = warnings[i];
            if (warn && u < 1) {
                warn.visible = true;
                warn.position.set(item.x,.025,item.z);
                warn.scale.setScalar((type === 'cheese' ? .42 : type === 'crates' ? .85 : 1.1)*(.55+.45*u));
                warn.material.color.setHex(type === 'cheese' ? 0xffd34f : 0xff4a2a);
                warn.material.opacity = .22+.3*u;
            }
            const obj = {crates,cheese:cheeses,barricade:walls}[type]?.[i];
            if (!obj) return;
            obj.visible = true;
            if (type === 'crates') { obj.position.set(item.x,6*(1-u*u),item.z); obj.rotation.set(0,item.x*3,u < 1 ? (1-u)*.8 : 0); obj.visible = u < 1 || item.t < item.fall+.08; }
            else if (type === 'cheese') {
                const from = {x:Math.sin(item.from)*(ARENA+1),z:Math.cos(item.from)*(ARENA+1)};
                obj.position.set(T.MathUtils.lerp(from.x,item.x,u),.02+(1-u)+2.6*4*u*(1-u)*.5,T.MathUtils.lerp(from.z,item.z,u));
                obj.rotation.set(u < 1 ? u*9 : 0,item.from,0);
            } else {
                // The panel leans, shudders, then drops into the ring.
                const drop = T.MathUtils.smoothstep(u,.82,1), r = ARENA-.02;
                obj.position.set(Math.sin(item.angle)*r,0,Math.cos(item.angle)*r);
                obj.rotation.order = 'YXZ';
                obj.rotation.set(-(.06+u*.12+drop*1.36),item.angle,u < .82 ? .035*Math.sin(time*42) : 0);
                obj.visible = item.t < item.fall+2.6;
            }
        });
    }

    /** When a contender leaves the stand and when it lands in the ring, in seconds. */
    const LEAP = .55, LAND = 1.35;
    function moodOf(foe) {
        if (foe.state === 'strike') return {combo:'jab',charge:'charge',throw:'jab',spin:'walk',slam:'crouch'}[foe.move] ?? 'lunge';
        if (foe.state === 'enter' && seatOf(foe) && foe.t < LAND) return foe.t < LEAP ? 'crouch' : 'lunge';
        if ((foe.state === 'enter' && foe.t > .75) || (foe.state === 'stalk' && foe.boast > 0)) return 'speech';
        return {enter:'fall',windup:'crouch',shake:'tense',open:'dizzy',stagger:'dizzy',ko:'down',stalk:'walk'}[foe.state] ?? 'idle';
    }
    /** Warning circle, expanding ring and thrown star for attacks that leave the rat behind. */
    function drawSpread(view, foe) {
        const {body,area,wave,star} = view, radial = RADIAL[foe.move];
        const gone = foe.reach-foe.travel;
        if (radial && foe.state === 'shake') {
            area.visible = true;
            area.position.set(foe.x,.018,foe.z); area.scale.setScalar(foe.reach);
            area.material.opacity = foe.move === 'slam' ? .16 : .3;
        } else if (foe.state === 'strike' && radial) {
            wave.visible = true;
            wave.position.set(foe.x,.05,foe.z); wave.scale.setScalar(Math.max(.05,gone+.15));
            wave.material.opacity = .9-.5*gone/foe.reach;
            if (foe.move === 'spin') body.rotation.y += TAU*gone/foe.reach;
        } else if (foe.state === 'strike' && foe.move === 'throw') {
            star.visible = gone < ARENA*2;
            star.position.set(foe.x+Math.sin(foe.yaw)*gone,.3,foe.z+Math.cos(foe.yaw)*gone);
            star.rotation.y = time*28;
        }
    }
    function drawFighters(dt) {
        for (const view of fighters) if (view.foe && !game.foes.includes(view.foe)) view.foe = null;
        for (const foe of game.foes) fighterFor(foe);
        const dark = game.darkness;
        for (const view of fighters) {
            const {foe,body,mark,halo,path} = view;
            body.visible = !!foe && !foe.hidden && !(foe.state === 'ko' && foe.t > 2.4);
            mark.visible = halo.visible = path.visible = view.area.visible = view.wave.visible = view.star.visible = false;
            if (!foe) continue;
            const size = FOES[foe.kind].size;
            const lift = foe.state === 'stalk' ? Math.abs(Math.sin(time*13+foe.twin))*.018 : 0;
            body.scale.setScalar(size);
            body.position.set(foe.x,standing(foe.kind)*size+foe.height+lift,foe.z);
            body.rotation.set(0,foe.yaw+Math.PI,0);
            const seat = foe.state === 'enter' && seatOf(foe);
            if (seat) {
                const u = T.MathUtils.clamp((foe.t-LEAP)/(LAND-LEAP),0,1);
                body.position.set(T.MathUtils.lerp(seat.x,foe.x,u),standing(foe.kind)*size+seat.y*(1-u)+1.3*4*u*(1-u)*.8,T.MathUtils.lerp(seat.z,foe.z,u));
                if (u > 0 && u < 1) body.rotation.x = .5-u;
                if (u < 1) view.airborne = true;
                else if (view.airborne) {
                    view.airborne = false;
                    fx.spawnYardSmoke({x:foe.x,y:.05,z:foe.z},foe.kind === 'tank'); jolt(foe.kind === 'tank' ? .3 : .1); cheer = 1;
                }
            }
            view.rat?.pose(moodOf(foe),time+foe.twin*.7,dt,foe.combo%2 ? 1 : -1);
            if (foe.state === 'windup') body.rotation.x = -.16;
            if (foe.state === 'shake') { body.rotation.x = .2; body.position.x += Math.sin(time*70)*.018; }
            if (foe.state === 'open' || foe.state === 'stagger') { body.rotation.z = .16*Math.sin(time*7); body.rotation.y += .22*Math.sin(time*5); }
            if (foe.state === 'ko') {
                const u = Math.min(1,foe.t/.45);
                body.rotation.z = Math.PI*u; body.position.y = (foe.kind === 'tank' ? .95 : .72)*size+Math.sin(u*Math.PI)*.7;
            }
            view.flash = Math.max(0,view.flash-.09);
            for (const material of view.materials) { material.emissive?.setHex(0xff7a4a); material.emissiveIntensity = view.flash; }
            if (foe.state === 'windup' || foe.state === 'shake') {
                // Only the real thing turns red. A bluff shakes in yellow.
                const urgent = foe.state === 'shake' && !foe.bluff;
                mark.visible = true;
                const jitter = urgent ? .05 : 0, s = urgent ? .74 : .58;
                mark.position.set(foe.x+Math.sin(time*83)*jitter,size*2.1+.62+foe.height,foe.z+Math.cos(time*71)*jitter);
                mark.scale.set(s,s,1);
                mark.material.color.setHex(urgent ? 0xff3d26 : 0xffd34f);
            }
            drawSpread(view,foe);
            if (foe.flat > 0 && foe.state !== 'ko') {
                // Pressed flat by the timber, then popping back into shape.
                const press = Math.min(1,foe.flat*2.2);
                body.scale.set(size*(1+.3*press),size*(1-.68*press),size*(1+.3*press));
                body.position.y *= 1-.6*press;
            }
            if (foe.state === 'shake' && !foe.bluff && !RADIAL[foe.move]) {
                path.visible = true;
                path.position.set(foe.x,.022,foe.z);
                path.rotation.set(-Math.PI/2,0,foe.yaw+Math.PI);
                path.scale.set(foe.move === 'throw' ? .34 : .62,foe.reach,1);
                path.material.opacity = .3;
            }
            if (foe.state === 'open') {
                halo.visible = true;
                halo.position.set(foe.x,.03,foe.z);
                halo.scale.setScalar(size*3.3*(1+.08*Math.sin(time*9)));
                halo.material.opacity = .85-.4*dark;
            }
        }
    }

    /** Follows a rat's head. Used to hang speech over the speaker. */
    const above = foe => point => point.set(foe.x,FOES[foe.kind].size*2.1+.95+foe.height,foe.z);
    let yeller = null, yellUntil = 0;
    /** Pick a spectator the camera can see, close to where it happened. */
    function yell(at, yaw) {
        const x = at.x-Math.sin(yaw)*4.5, z = at.z-Math.cos(yaw)*4.5;
        const away = s => Math.hypot(Math.sin(s.a)*s.r-x,Math.cos(s.a)*s.r-z);
        yeller = seats.reduce((best,s) => s.y < 1 && away(s) < away(best) ? s : best,seats[0]);
        yellUntil = time+2.7;
        const s = yeller;
        return point => point.set(Math.sin(s.a)*s.r,s.y,Math.cos(s.a)*s.r);
    }
    /** Film acting. Pass null to send the Champion home or the announcer back to the box. */
    let star = null, hostMark = null;
    function champion(mark, dt) {
        if (!star && mark && library) { star = arenaRat(library,'champion'); star.model.scale.setScalar(FOES.champion.size); scene.add(star.model); }
        if (!star) return;
        star.model.visible = !!mark;
        if (!mark) return;
        star.model.position.set(mark.x,mark.y+standing('champion')*FOES.champion.size,mark.z);
        star.model.rotation.set(mark.tilt ?? 0,mark.yaw+Math.PI,0,'YXZ');
        star.pose(mark.mood,time,dt,1);
    }
    /** Gold confetti over the winner. */
    function confetti(at) { for (let i=0;i<3;i++) burst({x:at.x,y:1+i*.3,z:at.z},8,[gold,red,blue][i],.8); cheer = 1; }
    // The ring closes on the cat and touches it at the moment of the blow.
    const timer = flat(put(scene,new T.RingGeometry(.93,1,64),glow(0xffffff),0,.04,0));
    function drawTimer(cat) {
        const left = game.phase === 'fight' && cat ? game.warning(cat) : Infinity;
        timer.visible = left < .85;
        if (!timer.visible) return;
        const now = left <= PERFECT_WINDOW;
        timer.position.set(cat.x,.04,cat.z);
        timer.scale.setScalar(.45+1.9*left);
        timer.material.color.setHex(now ? 0x7ff0ff : 0xffffff);
        timer.material.opacity = now ? 1 : .25+.6*(1-left/.85);
    }
    const place = new T.Object3D();
    function draw(dt, cat) {
        time += dt;
        cheer = Math.max(.18,cheer-dt*.35);
        if (crowd) {
            seats.forEach((s,i) => {
                const loud = s === yeller && time < yellUntil;
                const hop = still.matches ? 0 : loud ? .3*Math.abs(Math.sin(time*11)) : Math.max(0,Math.sin(time*(5+s.phase%2)+s.phase))*(.05+.24*cheer);
                place.position.set(Math.sin(s.a)*s.r,s.y+.66*s.size+hop,Math.cos(s.a)*s.r);
                place.rotation.set(-.12-.25*cheer*Math.abs(Math.sin(time*4+s.phase)),s.a,0,'YXZ');
                place.scale.setScalar(s === heckler && critic ? 0 : s.size);
                place.updateMatrix();
                crowd.setMatrixAt(i,place.matrix);
            });
            crowd.instanceMatrix.needsUpdate = true;
        }
        announcer.position.y = PODIUM.y+(still.matches ? 0 : .05*Math.abs(Math.sin(time*5))*(.4+cheer));
        if (hostMark) announcer.position.set(hostMark.x-PODIUM.x,hostMark.y,hostMark.z-PODIUM.z);
        else announcer.position.x = 0, announcer.position.z = .05;
        announcer.rotation.y = Math.PI+(hostMark?.yaw ?? 0);
        for (const s of bench) {
            if (!s.rat) continue;
            s.rat.model.visible = game.round < s.round;
            if (s.rat.model.visible) s.rat.pose(cheer > .8 ? 'speech' : 'idle',time+s.a*3,dt,s.twin ? -1 : 1);
        }
        host?.pose(hostMark?.mood ?? (speaking ? 'speech' : 'idle'),time,dt,1); critic?.pose(heckling ? 'speech' : 'idle',time+2,dt,-1);
        const light = 1-game.darkness*.93;
        ambient.intensity = 1.1*light; spot.intensity = 1.7*light;
        lanterns.forEach(({group,glass,light:bulb},i) => {
            group.rotation.z = still.matches ? 0 : .06*Math.sin(time*1.3+i);
            const flicker = still.matches ? 1 : 1+.08*Math.sin(time*9+i*5);
            glass.color.setHex(0xffc56b).multiplyScalar(flicker*Math.max(.08,light));
            if (bulb) bulb.intensity = 16*flicker*light;
        });
        drawHazard();
        drawFighters(dt);
        drawTimer(cat);
        slashLife = Math.max(0,slashLife-dt*6);
        slash.visible = slashLife > 0;
        slash.material.opacity = slashLife*.85; slash.scale.setScalar(1.35-slashLife*.35);
        for (const f of flashes) {
            if (f.life <= 0) { f.mesh.visible = false; continue; }
            f.life -= dt*3.2;
            f.mesh.material.opacity = Math.max(0,f.life)*.8; f.mesh.scale.setScalar(f.size*(1.25-Math.max(0,f.life)));
        }
        for (const chip of chips) {
            if (chip.life <= 0) { chip.mesh.visible = false; continue; }
            chip.life -= dt; chip.v.y -= 9*dt;
            chip.mesh.position.addScaledVector(chip.v,dt);
            chip.mesh.position.y = Math.max(.02,chip.mesh.position.y);
            chip.mesh.rotation.x += dt*9;
        }
        fx.update(dt);
        shake = Math.max(0,shake-dt*.75);
    }
    /** Shake only the rendered view so aiming stays steady. */
    function render(renderer, camera) {
        if (shake > 0) {
            camera.rotateX(shake*.16*Math.sin(time*77));
            camera.rotateY(shake*.13*Math.sin(time*61));
            camera.updateMatrixWorld();
        }
        renderer.render(scene,camera);
    }
    function reset() {
        champion(null); hostMark = null;
        shake = slashLife = yellUntil = 0; cheer = .3;
        for (const view of fighters) view.foe = null;
        for (const chip of chips) chip.life = 0;
        for (const f of flashes) f.life = 0;
        fx.update(9);
    }
    return {scene,ready,above,yell,react,champion,confetti,host(mark) { hostMark = mark; },draw,render,reset,
        get loaded() { return !!library || failed; },
        speaker(who) { speaking = who === 0; heckling = who === 1; },
        excite(v) { cheer = Math.max(cheer,v); },
        heckler:{x:Math.sin(heckler.a)*heckler.r,y:heckler.y,z:Math.cos(heckler.a)*heckler.r,a:heckler.a}};
}
