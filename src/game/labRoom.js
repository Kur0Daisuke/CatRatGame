import {shadowRes} from '../core/graphics.js';
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {textured} from '../systems/surfaces.js';
import {ModelLoader} from '../core/modelLoader.js';
import {cheeseWheel} from './cheese.js';
import {crate,ladder} from './heistProps.js';
import {entry,rayRange,dist} from './heistRules.js';
import {ratTemplate} from './rat.js';
import {ARM_LENGTH,HOLD_SECONDS,TRACTOR_RADIUS,WORK_SECONDS,labLayout} from './labRules.js';
import {COLORS,MARKS,breaker,chamber,controlDesk,deck,folder,glow,jarRack,labGear,labWall,laser,machine,partition,
    pressurePlate,reactor,reactorGate,scope,securityCamera,trestles,turbine} from './labProps.js';
import {t} from '../i18n/index.js';
import {SPEECH_RENDER_ORDER,markSpeech} from '../ui/speechBubble.js';
import {ratChatColors,paintSpeechTexture,rememberSpeechTexture,speechCacheKey} from '../ui/speechCache.js';

const KINDS = ['scout','pouncer','dumb'];
const {smoothstep,lerp} = T.MathUtils;

/** Everything the player sees in the UFO lab. The rules live in labRules.js. */
export function createLabRoom(game) {
    const scene = new T.Scene();
    scene.background = new T.Color(0x0b1214);
    scene.fog = new T.Fog(0x081012,16,29);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let elapsed = 0;

    const mesh = (parent,geometry,material,x = 0,y = 0,z = 0) => {
        const obj = new T.Mesh(geometry,material);
        obj.position.set(x,y,z); parent.add(obj);
        return obj;
    };
    const flat = (geometry,material,y,order = 2) => {
        const obj = mesh(scene,geometry.rotateX(-Math.PI/2),material,0,y,0);
        obj.renderOrder = order;
        return obj;
    };
    const ring = (r,width,material,y = .055) => flat(new T.RingGeometry(r-width,r,48),material,y);

    // Lights
    const ambient = new T.HemisphereLight(0xaecbd0,0x2b3236,1.05), key = new T.DirectionalLight(0xdcefff,.95);
    key.position.set(-4.5,11,3.5); key.castShadow = true;
    key.shadow.mapSize.setScalar(shadowRes(2048));
    key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 3;
    Object.assign(key.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:2,far:22});
    scene.add(ambient,key);
    const lit = (x,z,color,power,y = 2.2,range = 8) => {
        const light = new T.PointLight(color,power,range,1.75);
        light.position.set(x,y,z); scene.add(light);
        return light;
    };
    const coreLight = lit(0,-5.8,COLORS.teal,13), saucerLight = lit(0,.2,0x7dffe0,9,2.6);
    const wallLights = [lit(-7.6,-5.2,0xffb565,10),lit(7.6,-5.2,0xffb565,10),lit(-7.4,4,0x8fd4ff,10),lit(7.4,4,0x8fd4ff,10)];
    lit(0,entry.z,0x6fe9ec,8);
    const near = lit(0,entry.z,0xffe6cc,4,1.7,3.4);

    // Floor, soil around the dug-out room, and the walls
    {
        const floor = new T.PlaneGeometry(19,17,38,34).rotateX(-Math.PI/2), {position,uv} = floor.attributes, tone = new Float32Array(position.count*3);
        for (let i=0;i<position.count;i++) {
            const x = position.getX(i), z = position.getZ(i);
            uv.setXY(i,x*.36,z*.36);
            tone.fill(.5+.5*smoothstep(Math.min(9.1-Math.abs(x),8.1-Math.abs(z)),-.1,1.5),i*3,i*3+3);
        }
        floor.setAttribute('color',new T.BufferAttribute(tone,3));
        mesh(scene,floor,deck()).receiveShadow = true;
        const soil = textured('ground',0x4f4640,.06);
        for (const [x,z,w,d] of [[0,-12.4,34,8],[0,12.4,34,8],[-13.4,0,8,17],[13.4,0,8,17]]) {
            const bank = new T.PlaneGeometry(w,d,16,8), p = bank.attributes.position;
            for (let i=0;i<p.count;i++) {
                bank.attributes.uv.setXY(i,(p.getX(i)+x)*.3,(p.getY(i)+z)*.3);
                p.setZ(i,.1*Math.sin(i*7.3+x));
            }
            bank.computeVertexNormals();
            mesh(scene,bank,soil,x,1.66,z).rotation.x = -Math.PI/2;
        }
    }
    const strip = glow(COLORS.teal), screen = scope();
    const pump = [machine('generator',201),machine('generator',202)], valves = [machine('valve',211),machine('valve',212)];
    const heart = reactor(), blades = turbine(ARM_LENGTH), cabinet = breaker(), tube = chamber();
    const fixtures = labLayout(1).map((b,i) => {
        const w = b.hx*2, d = b.hz*2;
        let obj;
        if (b.type === 'wall') obj = labWall(w,d,i+1);
        else if (b.type === 'panel') obj = partition(w,d,i+1,strip);
        else if (b.type === 'rack') obj = jarRack(w,d,i+1);
        else if (b.type === 'console') obj = controlDesk(w,d,i+1,screen.material);
        else if (b.type === 'crate') obj = crate(i+1);
        else if (b.type === 'gate') obj = reactorGate(w,strip);
        else if (b.type === 'core') obj = heart.group;
        else if (b.type === 'turbine') obj = blades.group;
        else if (b.type === 'switch') obj = cabinet.group;
        else if (b.type === 'chamber') obj = tube.group;
        else obj = new T.Group();
        scene.add(obj);
        return obj;
    });
    const machineSlots = fixtures.filter((_,i) => labLayout(1)[i].type === 'machine');
    machineSlots.forEach((slot,i) => slot.add(pump[i].group,valves[i].group));
    const steps = ladder(); steps.position.set(0,0,7.72); scene.add(steps);

    // The saucer under construction
    const dock = trestles(), saucer = new T.Group();
    scene.add(dock,saucer);
    saucer.position.y = .95;
    new ModelLoader().loadAsync('/models/ufov2.glb').then(({scene:model}) => {
        const box = new T.Box3();
        model.traverse(child => {
            if (!child.isMesh) return;
            if (/lightbeam/i.test(child.name+' '+(child.material?.name || ''))) { child.visible = false; return; }
            child.castShadow = true;
        });
        model.updateMatrixWorld(true);
        model.traverse(child => { if (child.isMesh && child.visible) box.expandByObject(child); });
        const size = box.getSize(new T.Vector3()), scale = 2.9/Math.max(size.x,size.z), middle = box.getCenter(new T.Vector3());
        const holder = new T.Group();
        model.position.sub(middle);
        holder.add(model); holder.scale.setScalar(scale);
        saucer.add(holder);
    }).catch(error => console.error('Lab saucer failed to load',error));

    // Ring under the hatch
    const teal = new T.MeshBasicMaterial({color:0x78fff4});
    ring(1.16,.055,teal).position.z = entry.z;
    const pool = flat(new T.CircleGeometry(1.1,40),glow(COLORS.teal,.16),.05);
    pool.position.z = entry.z;

    // Hazards
    const barriers = [0,1,2,3].map(i => {
        const sizes = [[.85,0],[.85,0],[1.55,3.45],[1.05,2.55]][i], b = laser(...sizes);
        scene.add(b.group); if (b.track) scene.add(b.track);
        return b;
    });
    const fan = (opacity) => {
        const cone = mesh(scene,new T.CircleGeometry(1,32),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity,depthWrite:false}),0,.05,0);
        cone.frustumCulled = false;
        return cone;
    };
    function sweep(cone,g,range) {
        const a = cone.geometry.attributes.position;
        for (let j=0;j<=32;j++) {
            const angle = g.yaw+g.width*(j/16-1), x = Math.sin(angle), z = Math.cos(angle), reach = rayRange(g,x,z,range,game.boxes);
            a.setXYZ(j+1,x*reach,0,z*reach);
        }
        a.needsUpdate = true;
        cone.position.set(g.x,.046,g.z);
    }
    const eyes = [0,1,2].map(() => {
        const c = securityCamera(); c.group.position.y = 1.62; scene.add(c.group);
        return {...c,cone:fan(.2)};
    });
    const beamColor = new T.Color(COLORS.teal), hot = new T.Color(COLORS.red);
    const column = mesh(scene,new T.CylinderGeometry(.35,TRACTOR_RADIUS,4.6,40,1,true),glow(COLORS.teal,.15),0,2.3,0);
    const spot = flat(new T.CircleGeometry(TRACTOR_RADIUS,48),glow(COLORS.teal,.26),.06);
    const rim = ring(TRACTOR_RADIUS,.06,glow(COLORS.teal,.95),.065), grip = ring(1,.07,glow(0xffffff,.9),.07);
    const plates = [0,1].map(() => { const p = pressurePlate(); scene.add(p.group); return p; });

    // Loot, lures and markers
    const papers = [0,1,2].map(() => {
        const obj = folder(), halo = ring(.62,.05,glow(COLORS.amber),.05);
        scene.add(obj);
        return {obj,halo};
    });
    const carried = [0,1,2].map(() => { const obj = folder(); obj.scale.setScalar(.55); scene.add(obj); return obj; });
    const wheel = cheeseWheel(), baits = [0,1,2,3].map(() => { const obj = wheel.clone(); scene.add(obj); return obj; });
    const signs = new Map();
    function sign(text,color) {
        if (!signs.has(text+color)) {
            const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#0d1a1cee'; ctx.strokeStyle = color; ctx.lineWidth = 7;
            ctx.beginPath(); ctx.arc(64,64,54,0,Math.PI*2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = color; ctx.font = 'bold 66px Georgia,"Segoe UI Symbol",sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text,64,68);
            const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
            signs.set(text+color,map);
        }
        return signs.get(text+color);
    }
    const sprite = (size,order = 5) => {
        const s = new T.Sprite(new T.SpriteMaterial({depthTest:false,transparent:true}));
        s.scale.set(size,size,1); s.renderOrder = order; scene.add(s);
        return s;
    };
    const stationSigns = [0,1,2].map(() => sprite(.72));
    // Progress ring over whatever the cat, or the mechanic, is working on.
    const dial = [0,1].map(() => {
        const obj = mesh(scene,new T.BufferGeometry(),new T.MeshBasicMaterial({depthTest:false,transparent:true,side:T.DoubleSide}));
        obj.renderOrder = 6; obj.visible = false;
        return {obj,shown:-1};
    });
    const arcs = Array.from({length:25},(_,i) => new T.RingGeometry(.4,.52,40,1,Math.PI/2,-Math.PI*2*Math.max(.01,i/24)));
    function meter(d,value,x,z,color,view) {
        d.obj.visible = value > 0;
        if (value <= 0) return;
        const n = Math.min(24,Math.round(value*24));
        if (n !== d.shown) { d.shown = n; d.obj.geometry = arcs[n]; }
        d.obj.position.set(x,1.35,z);
        if (view) d.obj.quaternion.copy(view.quaternion);
        d.obj.material.color.setHex(color);
    }
    const echo = ring(1,.045,new T.MeshBasicMaterial({color:0xffdc94,transparent:true,depthWrite:false}),.063);

    // Rats
    const rats = [0,1,2].map(i => {
        const body = new T.Group(); body.scale.setScalar(.21); scene.add(body);
        ratTemplate(KINDS[i]).then(template => {
            const model = clone(template);
            model.traverse(child => { if (child.isMesh) child.castShadow = true; });
            const old = model.getObjectByName('dumb_accessories');
            if (old) {
                // The mechanic swaps the wizard hat for a hard hat.
                model.updateMatrixWorld(true);
                const box = new T.Box3().setFromObject(old), hat = labGear();
                box.getCenter(hat.position).setY(box.min.y+.05);
                hat.scale.setScalar((box.max.x-box.min.x)/1.24);
                old.visible = false;
                body.add(hat);
            }
            body.add(model);
        });
        return {body,cone:fan(.27),tag:sprite(.61),line:null,until:0};
    });
    const speech = new Map();
    /** Give one rat something to shout. */
    function shout(index,key,seconds = 2.4) {
        const r = rats[index];
        if (r) { r.line = key; r.until = elapsed+seconds; }
    }

    let view = null;
    function draw(p) {
        near.position.x = p.x; near.position.z = p.z;
        const dark = game.mission === 'power' && game.done, red = game.meltdown, still = reduced.matches;
        const pulse = still ? .7 : .5+.5*Math.sin(elapsed*6);
        ambient.color.setHex(red ? 0xff8a78 : 0xaecbd0); ambient.intensity = dark ? .5 : 1.05;
        key.intensity = dark ? .35 : .95; key.color.setHex(red ? 0xffa892 : dark ? 0x86a8ff : 0xdcefff);
        wallLights.forEach((light,i) => {
            light.color.setHex(red ? 0xff2a14 : i < 2 ? 0xffb565 : 0x8fd4ff);
            light.intensity = dark ? 0 : red ? 9+15*pulse : 10*(still ? 1 : 1+.05*Math.sin(elapsed*9+i*5));
        });
        coreLight.color.setHex(red ? COLORS.red : COLORS.teal); coreLight.intensity = dark ? 1.5 : red ? 20+20*pulse : 13+2*Math.sin(elapsed*3);
        saucerLight.intensity = dark ? 0 : 9;
        strip.color.setHex(red ? 0xff4a30 : dark ? 0x16302e : COLORS.teal);
        screen.draw(elapsed,dark ? 'off' : red ? 'red' : 'on');

        game.boxes.forEach((b,i) => {
            const obj = fixtures[i];
            if (b.type === 'gate') obj.position.y = lerp(obj.position.y,b.open ? -1.45 : 0,.2);
        });
        saucer.position.y = .95+(dark ? -.12 : still ? 0 : .035*Math.sin(elapsed*1.7));
        saucer.rotation.y += dark || still ? 0 : .0025;
        saucer.rotation.z = dark ? .09 : 0;

        // Machines
        const spin = dark ? 0 : red ? .5 : .16;
        game.stations.forEach((s,i) => {
            const slot = [0,1].find(j => Math.abs(machineSlots[j].position.x-s.x) < .1), model = slot === undefined ? null : (s.kind === 'valve' ? valves : pump)[slot];
            if (model) {
                model.lamp.color.setHex(s.on ? COLORS.green : COLORS.red);
                if (s.kind === 'valve') model.spinner.rotation.y = lerp(model.spinner.rotation.y,s.on ? 0 : 4.6,.09);
                else if (s.on) model.spinner.rotation.y += spin;
            }
            const badge = stationSigns[i], mark = MARKS[s.mark];
            badge.visible = !red && !dark;
            badge.position.set(s.x,(s.x === 0 ? 1.95 : 1.5)+.04*Math.sin(elapsed*2+i),s.z);
            badge.material.map = s.on ? s.kind === 'generator' ? sign(mark.symbol,mark.color) : s.kind === 'valve' ? sign('❄','#8fe3ff') : sign('☢','#c9ff63') : sign('✕','#ff6a55');
            badge.material.opacity = s.kind === 'reactor' && game.goal !== s ? .38 : 1;
        });
        for (let i=game.stations.length;i<3;i++) stationSigns[i].visible = false;
        cabinet.lever.rotation.x = lerp(cabinet.lever.rotation.x,game.panel.on ? -.5 : .75,.18);
        cabinet.lamp.color.setHex(game.panel.on ? COLORS.green : COLORS.red);
        heart.heart.color.setHex(red ? 0xff5533 : dark ? 0x0c2420 : COLORS.teal);
        heart.plasma.scale.setScalar(red ? 1.15+.35*pulse : 1+.06*Math.sin(elapsed*4));
        heart.halo.visible = !dark; heart.halo.material.color.copy(heart.heart.color); heart.halo.scale.setScalar(red ? 1.4+.5*pulse : 1);
        blades.rotor.rotation.y = game.arm;
        blades.spark.visible = blades.sheet.visible = !dark;
        blades.spark.opacity = .45+.4*Math.abs(Math.sin(elapsed*31));

        // Barriers, cameras and the beam
        barriers.forEach((b,i) => {
            const l = game.lasers[i];
            b.group.visible = !!l; if (b.track) b.track.visible = !!l;
            if (!l) return;
            b.group.position.set((l.a.x+l.b.x)/2,0,l.z);
            if (b.track) b.track.position.set(l.x,0,l.z);
            // A doorway barrier flickers just before it comes back on.
            const soon = l.on && !l.live && game.powered && !dark && (elapsedIn(l) > l.on+l.off-.4);
            b.beams.visible = l.live || !!soon && Math.sin(elapsed*50) > .2;
            b.beams.scale.y = l.live ? 1 : .35;
        });
        eyes.forEach((e,i) => {
            const c = game.cameras[i], on = !!c && game.powered && !dark;
            e.group.visible = !!c; e.cone.visible = on;
            if (!c) return;
            e.group.position.x = c.x; e.group.position.z = c.z;
            e.group.rotation.set(on ? .45 : .8,c.yaw,0,'YXZ');
            const hotness = c.locked > 0 ? 1 : c.suspicion;
            e.lamp.color.setHex(on ? hotness > .3 ? COLORS.red : COLORS.teal : 0x1c2a2a);
            if (!on) return;
            e.cone.material.color.setHex(0x54e6ff).lerp(hot,hotness);
            e.cone.material.opacity = .2+.25*hotness;
            sweep(e.cone,c,c.range);
        });
        const beam = game.tractor, shown = beam.live !== false && beam.rest <= 0 && !game.held;
        column.visible = spot.visible = rim.visible = shown;
        for (const obj of [column,spot,rim]) { obj.position.x = beam.x; obj.position.z = beam.z; }
        const danger = beam.hold > 0 || beam.hunt > 0 ? 1 : 0;
        for (const obj of [column,spot,rim]) obj.material.color.copy(beamColor).lerp(hot,danger*.85);
        column.material.opacity = .13+.1*danger+.03*Math.sin(elapsed*9);
        grip.visible = shown && beam.hold > 0;
        if (grip.visible) { grip.position.x = beam.x; grip.position.z = beam.z; grip.scale.setScalar(Math.max(.1,TRACTOR_RADIUS*(1-beam.hold/HOLD_SECONDS))); }
        plates.forEach((plate,i) => {
            const q = game.plates[i];
            plate.group.position.set(q.x,0,q.z);
            plate.pad.position.y = lerp(plate.pad.position.y,q.down ? -.035 : 0,.3);
            const open = game.gate.open;
            plate.rim.color.setHex(open ? COLORS.green : COLORS.amber);
            if (open && !red && game.gateLeft < 3 && Math.sin(elapsed*14) > 0) plate.rim.color.setHex(COLORS.amber);
        });

        papers.forEach(({obj,halo},i) => {
            const q = game.papers[i];
            obj.visible = halo.visible = !!q && !q.taken;
            if (!q) return;
            obj.position.set(q.x,.05+(still ? 0 : .04+.04*Math.sin(elapsed*2.4+i)),q.z); obj.rotation.y = i*.7;
            halo.position.set(q.x,.05,q.z);
        });
        carried.forEach((obj,i) => {
            obj.visible = i < game.carry && !game.held;
            obj.position.set(p.x,.62+i*.055+(p.y || 0),p.z); obj.rotation.y = i*.3;
        });
        baits.forEach((obj,i) => {
            const b = game.baits[i];
            obj.visible = !!b;
            if (b) { obj.position.set(b.x,.03,b.z); obj.scale.setScalar(.62*(1-b.eaten/6)); }
        });
        tube.light.material.color.setHex(game.held ? COLORS.red : COLORS.green);
        tube.top.position.y = lerp(tube.top.position.y,game.held ? 1.5 : 1.62,.2);
        tube.group.rotation.z = game.held && game.held.wait > 0 && game.held.time > 1.1 && !still ? .035*Math.sin(elapsed*70) : 0;

        echo.visible = !!game.sound;
        if (game.sound) {
            const {x,z,life,radius} = game.sound;
            echo.position.set(x,.063,z); echo.scale.setScalar(.25+radius*(1-life/.72)); echo.material.opacity = life*.52;
        }
        // The cat's own work shows amber, a repair shows green.
        meter(dial[0],game.work ? game.work.time/WORK_SECONDS : 0,game.work?.item.x,game.work?.item.z,COLORS.amber,view);
        const fixing = game.rats.find(r => r.working && r.repairing);
        meter(dial[1],fixing ? fixing.repairing.fix/game.repairTime : 0,fixing?.repairing.x,fixing?.repairing.z,COLORS.green,view);
        rats.forEach((r,i) => drawRat(r,game.rats[i],i));
    }
    const elapsedIn = l => (game.elapsed+l.shift)%(l.on+l.off);

    function drawRat(r,g,i) {
        // The mechanic is always the last rat, and the last model.
        const {body,cone,tag} = r;
        body.visible = !!g; cone.visible = false; tag.visible = false;
        if (!g) return;
        const hop = game.meltdown ? .07*Math.abs(Math.sin(elapsed*13+i)) : g.eating > 0 ? .015*Math.sin(elapsed*22) : .02*Math.sin(elapsed*13+i);
        body.position.set(g.x,.14+hop,g.z);
        body.rotation.y = g.yaw+Math.PI;
        body.rotation.x = g.working || g.eating > 0 ? -.12+.06*Math.sin(elapsed*16) : 0;
        if (!game.meltdown && !(g.eating > 0) && !game.held) {
            cone.visible = true;
            sweep(cone,g,g.working ? 1.1 : g.range);
            cone.material.color.setHex(g.suspicion > .2 ? 0xff3020 : g.mechanic ? 0xffce54 : 0xff8040);
            cone.material.opacity = .24+.36*g.suspicion;
        }
        if (r.line && elapsed < r.until) {
            const text = t(r.line), color = ratChatColors[[3,5,6][i]], id = speechCacheKey(text,color);
            tag.material.map = speech.get(id) || rememberSpeechTexture(speech,id,paintSpeechTexture(text,color,{compact:true}));
            tag.scale.set(1.95,.975,1); tag.renderOrder = SPEECH_RENDER_ORDER; tag.onBeforeRender = markSpeech;
            tag.position.set(g.x,1.02,g.z); tag.visible = true;
            return;
        }
        const mark = g.eating > 0 ? '♥' : g.suspicion > .45 ? '!' : g.suspicion > 0 || g.search > 0 ? '?' : g.repairing ? '⚙' : '';
        if (!mark || game.meltdown) return;
        tag.material.map = sign(mark,mark === '!' ? '#ff7651' : mark === '⚙' ? '#7dff72' : '#ffdc88');
        tag.scale.set(.61,.61,1); tag.renderOrder = 5;
        tag.position.set(g.x,1.03,g.z); tag.visible = true;
    }

    // With two rats on Easy, the second one is the mechanic, so models are matched to roles here.
    function cast() {
        const roles = game.rats.length === 3 ? [0,1,2] : [0,2,1];
        const set = roles.map(i => rats[i]);
        rats.splice(0,3,...set);
    }
    let order = [...rats];
    function reset() {
        rats.splice(0,3,...order); cast();
        rats.forEach(r => { r.line = null; r.cone.visible = r.tag.visible = r.body.visible = false; });
        game.boxes.forEach((b,i) => {
            const obj = fixtures[i];
            obj.position.set(b.x,b.open ? -1.45 : 0,b.z);
            obj.visible = true;
            if (b.type === 'switch') obj.rotation.y = b.x > 0 ? Math.PI : 0;
        });
        const valve = game.mission === 'meltdown';
        pump.forEach(m => { m.group.visible = !valve; }); valves.forEach(m => { m.group.visible = valve; m.spinner.rotation.y = 0; });
        for (const m of pump) m.lamp.color.setHex(COLORS.green);
        saucer.rotation.z = 0;
        draw(entry);
    }
    function tick(dt,p,camera) { elapsed += dt; view = camera; draw(p); }
    /** Hide whatever stands between a low film camera and its subject. */
    function film(eye,aim) {
        rats.forEach(({tag,cone,line,until}) => { if (!(line && elapsed < until)) tag.visible = false; cone.visible = false; });
        eyes.forEach(e => { e.cone.visible = false; });
        fixtures.forEach((obj,i) => { obj.visible = dist(aim,game.boxes[i]) < .3 || rayRange(aim,eye.x-aim.x,eye.z-aim.z,1,[game.boxes[i]],.18) >= 1; });
    }
    function unfilm() { fixtures.forEach(obj => { obj.visible = true; }); }
    return {scene,reset,tick,film,unfilm,shout,get time() { return elapsed; },
        nearestRat(p) { return game.rats.map((r,i) => [dist(r,p),i]).sort((a,b) => a[0]-b[0])[0]?.[1] ?? 0; }};
}
