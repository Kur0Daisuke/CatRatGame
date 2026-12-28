import {t} from '../i18n/index.js';
import {noticeMap,sheet} from './royalCrest.js';
import {shadowRes} from '../core/graphics.js';
import * as T from 'three';
import {CatVfx} from '../systems/catVfx.js';
import {COLORS,chamber,deck,glow,scope} from './labProps.js';
import {dangerGlow,stains} from './xenoMarks.js';
import {pawl,xenorat} from './xenoCast.js';
import {WALL_HEIGHT,can,cardboardBox,ceilingHatch,lift,locker,terminal,vent,wallPanel} from './xenoProps.js';
import {COLS,ROWS,TILE,center,dist} from './xenoRules.js';

const {lerp,clamp} = T.MathUtils;
const WIDTH = COLS*TILE, DEPTH = ROWS*TILE;

/** Draws the maze under the lab. The rules live in xenoRules.js. */
export function createXenoRoom(game) {
    const scene = new T.Scene();
    scene.background = new T.Color(0x020505);
    scene.fog = new T.Fog(0x030808,2.5,17);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fx = new CatVfx(scene), screen = scope(), alien = xenorat(), rider = pawl();
    let notice = null, elapsed = 0, flash = 0, set = new T.Group(), props = null, blood = null;

    const ambient = new T.HemisphereLight(0x5f8b93,0x0a1212,.55);
    // Pawl's fingertip lights the way.
    const torch = new T.SpotLight(0xcfeee0,34,15,.62,.75,1.6), halo = new T.PointLight(0xffb27a,1.8,3.6,1.6);
    torch.castShadow = true;
    torch.shadow.mapSize.setScalar(shadowRes(1024));
    torch.shadow.bias = -.002; torch.shadow.normalBias = .03;
    Object.assign(torch.shadow.camera,{near:.3,far:15});
    const danger = dangerGlow();
    scene.add(ambient,torch,torch.target,halo,danger);
    const warm = new T.Color(0xffb27a), blooded = new T.Color(0xff2415);
    const lamps = [0,1,2].map(() => { const l = new T.PointLight(COLORS.red,5,6,1.6); scene.add(l); return l; });
    const exitLight = new T.PointLight(COLORS.amber,5,7,1.6), breathLight = new T.PointLight(0x9dffcf,0,4,1.5);
    // Its own light: cold when it wanders, a red pool on the floor ahead of it when it hunts.
    const stain = new T.SpotLight(0xff2410,0,6,.55,.8,1.2), key = new T.PointLight(0xffd9b8,0,5,1.4);
    scene.add(exitLight,breathLight,stain,stain.target,key,alien.group);

    // The floor and ceiling never change. Only the walls and furniture do.
    {
        const floor = new T.PlaneGeometry(WIDTH,DEPTH).rotateX(-Math.PI/2), {position,uv} = floor.attributes;
        for (let i=0;i<position.count;i++) uv.setXY(i,position.getX(i)*.36,position.getZ(i)*.36);
        floor.setAttribute('color',new T.Float32BufferAttribute(new Array(position.count*3).fill(.62),3));
        const ground = new T.Mesh(floor,deck()); ground.receiveShadow = true;
        const roof = new T.Mesh(new T.PlaneGeometry(WIDTH,DEPTH).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:0x141b1c,roughness:.9}));
        roof.position.y = WALL_HEIGHT;
        scene.add(ground,roof);
    }
    const panels = [0,1,2].map(wallPanel), matrix = new T.Matrix4(), turn = new T.Quaternion(), up = new T.Vector3(0,1,0), one = new T.Vector3(1,1,1);

    function walls() {
        const spots = [[],[],[]];
        for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
            if (!game.maze.at(c,r)) continue;
            const p = center(c,r);
            for (const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]) if (!game.maze.at(c+x,r+z)) spots[[0,1,0,2,1,0,1][(c*5+r*3+x*2+z*4+42)%7]].push([p.x+x*TILE/2,p.z+z*TILE/2,Math.atan2(-x,-z)]);
        }
        spots.forEach((list,kind) => panels[kind].children.forEach(source => {
            const mesh = new T.InstancedMesh(source.geometry,source.material,list.length);
            list.forEach(([x,z,face],i) => mesh.setMatrixAt(i,matrix.compose(new T.Vector3(x,0,z),turn.setFromAxisAngle(up,face),one)));
            mesh.castShadow = source.castShadow; mesh.receiveShadow = true;
            mesh.computeBoundingSphere();
            set.add(mesh);
        }));
        return spots.flat();
    }
    const put = (obj,p,face = p.face ?? 0) => { obj.position.set(p.x,0,p.z); obj.rotation.y = face; set.add(obj); return obj; };

    function reset() {
        // Shared kit geometry and textures are cached elsewhere, so only the per-run instances are thrown away.
        set.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
        scene.remove(set);
        set = new T.Group(); scene.add(set);
        blood?.geometry.dispose();
        const sides = walls(), order = notice ??= sheet(noticeMap(t('crest.lab'),{paper:'#c9cdb4',ink:'#1c2320',glow:'#5f8f4e'}),.78,1.1);
        blood = stains(game,sides); set.add(blood);
        // Whoever pays for all this has signed for it, on the nearest free wall.
        const busy = [...game.hides,...game.consoles,game.exit,game.pod,...game.vents], from = p => Math.hypot(p[0]-game.start.x,p[1]-game.start.z);
        const spot = sides.filter(([x,z]) => busy.every(o => Math.hypot(o.x-x,o.z-z) > 1.35)).sort((a,b) => from(a)-from(b))[0];
        if (spot) { const [x,z,face] = spot; order.position.set(x+Math.sin(face)*.13,1.45,z+Math.cos(face)*.13); order.rotation.y = face; set.add(order); }
        props = {
            hides:game.hides.map((h,i) => { const made = h.kind === 'locker' ? locker(i%3) : cardboardBox(i); put(made.group,h,h.kind === 'box' ? Math.atan2(h.front.x-h.x,h.front.z-h.z) : h.face); return made; }),
            consoles:game.consoles.map((o,i) => { const made = terminal(i,screen.material); put(made.group,o); return made; }),
            lift:lift(),pod:chamber(),hatch:ceilingHatch(),cans:game.loot.map(o => put(can(),o,o.x*9)),
            nests:game.vents.map(v => put(vent(),v))
        };
        put(props.lift.group,game.exit);
        put(props.hatch.group,game.start).position.y = WALL_HEIGHT;
        hatch(1);
        put(props.pod.group,game.pod).scale.setScalar(.7);
        props.pod.glass.visible = false; props.pod.top.rotation.z = .5; props.pod.top.position.set(.5,.5,.2);
        game.consoles.forEach((o,i) => lamps[i].position.set(o.x,1.5,o.z+(o.face ? -.5 : .5)));
        exitLight.position.set(game.exit.x,1.9,game.exit.z);
        flying.visible = false; ring.visible = false;
    }
    const flying = can(), ring = new T.Mesh(new T.RingGeometry(.95,1,48).rotateX(-Math.PI/2),glow(0xffdc94,.5));
    ring.position.y = .06; scene.add(flying,ring);
    // The amber circle that marks the cheese in the heist: one for each console, the last for the lift.
    const marks = [0,1,2,3].map(i => { const mark = new T.Mesh(new T.RingGeometry(i < 3 ? .665 : 1.0,i < 3 ? .72 : 1.055,48).rotateX(-Math.PI/2),glow(i < 3 ? 0xffcf61 : 0x78fff4,.85)); scene.add(mark); return mark; });

    /** 0 is shut, 1 hangs open. `shake` rattles it. */
    function hatch(open,shake = 0) {
        const {grate} = props.hatch;
        grate.rotation.z = -1.62*open; grate.position.y = -.07+shake*.02*Math.sin(elapsed*70);
    }

    let aside = 0;
    function drawXeno(dt) {
        const x = game.xeno, {group} = alien, caught = game.held > 0;
        group.visible = alien.ready && (x.state !== 'vent' || caught);
        const chase = x.state === 'chase' || x.state === 'lunge', fx = Math.sin(x.yaw), fz = Math.cos(x.yaw);
        // Brighter while hidden, or there is nothing to see through the slats.
        breathLight.intensity = !group.visible ? 0 : caught ? 3 : game.hidden ? 2.6 : 1.3;
        stain.intensity = lerp(stain.intensity,!group.visible || caught ? 0 : chase ? 26 : 7,Math.min(1,dt*5));
        if (!group.visible) return;
        // It crouches before a leap and comes down on all fours.
        group.position.set(x.x,x.state !== 'lunge' ? 0 : x.windup > 0 ? -.1 : Math.sin((x.leap ?? 0)*Math.PI)*.42,x.z);
        group.rotation.y = x.yaw;
        breathLight.position.set(x.x+fx*1.5,1.35,x.z+fz*1.5);
        stain.position.set(x.x+fx*.4,1.3,x.z+fz*.4); stain.target.position.set(x.x+fx*2.1,0,x.z+fz*2.1);
        alien.update(dt,elapsed,x.speed ?? 0,caught ? 'catch' : chase ? 'chase' : x.state === 'search' || x.state === 'open' ? 'search' : '',x.yaw,reduced.matches);
        const nest = game.hidden?.spot;
        aside = nest && !caught ? aside : 0;
        if (!nest || caught) return;
        // Its skull is longer than its step: keep the snout outside the hiding place it sniffs at.
        const len = Math.hypot(nest.front.x-nest.x,nest.front.z-nest.z) || 1, ox = (nest.front.x-nest.x)/len, oz = (nest.front.z-nest.z)/len;
        const rx = x.x-nest.x, rz = x.z-nest.z, across = Math.abs(rx*oz-rz*ox), near = across < 1.3 && Math.hypot(rx,rz) < 2.6 && -(fx*ox+fz*oz) > .4;
        aside = clamp(aside+(near ? dt : -dt)*2.5,0,1);
        if (!aside) return;
        const reach = (dx,dz) => game.reach(nest.front,{x:nest.front.x+dx*3,z:nest.front.z+dz*3}), room = len+reach(ox,oz), k = aside*aside*(3-2*aside);
        if (room > 3) {
            // Enough floor to stand back and stare straight in.
            let push = Math.max(0,2.25-(rx*ox+rz*oz))*k;
            while (push > 0 && game.blocked({x:x.x+ox*push,z:x.z+oz*push},.4)) push -= .1;
            push = Math.max(0,push);
            group.position.x += ox*push; group.position.z += oz*push;
        } else {
            // In a corridor it stands along the wall and drags its head past the slats.
            const s = reach(oz,-ox) > reach(-oz,ox) ? -1 : 1, tx = oz*s, tz = -ox*s, off = clamp(room-.75,.9,1.3), back = .4+.22*Math.sin(elapsed*.9);
            group.position.x = lerp(x.x,nest.x+ox*off-tx*back,k); group.position.z = lerp(x.z,nest.z+oz*off-tz*back,k);
            const yaw = Math.atan2(tx-ox*.18,tz-oz*.18);
            breathLight.position.set(nest.x+ox*.5+tx*.9,1.5,nest.z+oz*.5+tz*.9);
            group.rotation.y = x.yaw+Math.atan2(Math.sin(yaw-x.yaw),Math.cos(yaw-x.yaw))*k;
        }
    }

    /** `look` is the camera yaw, so the light follows the player's eyes. */
    function tick(dt,cat,yaw) {
        elapsed += dt;
        const flick = reduced.matches ? 1 : 1-.13*Math.max(0,Math.sin(elapsed*23)*Math.sin(elapsed*3.1));
        const inside = !!game.hidden, x = -Math.sin(yaw), z = -Math.cos(yaw);
        // Up close to a wall the light steps back, or it burns one small white dot.
        const free = game.reach(cat,{x:cat.x+x*4,z:cat.z+z*4}), step = lerp(-.75,.3,clamp(free/2,0,1));
        torch.position.set(cat.x+x*step,lerp(1.05,.85,clamp(free/2,0,1)),cat.z+z*step);
        torch.target.position.set(cat.x+x*6,.25,cat.z+z*6);
        // Hiding or holding his breath, Pawl keeps the finger down.
        torch.intensity = lerp(torch.intensity,inside || film.dark || game.held > 0 ? 0 : (game.cloaked ? 5 : 34)*clamp(free/4,.1,1),Math.min(1,dt*(game.held > 0 ? 30 : 8)));
        // The glow on her fur turns from lamplight to heart red as the Xenorat comes closer.
        const dread = film.tidy ? 0 : game.fear, thump = reduced.matches ? .8 : .62+.38*Math.max(0,Math.sin(elapsed*(4+9*dread)));
        halo.position.set(cat.x,lerp(.75,.42,dread),cat.z); halo.color.copy(warm).lerp(blooded,Math.min(1,dread*1.5));
        halo.intensity = inside ? 0 : (game.cloaked ? .5 : 1.8)*flick*(1-dread*.6)+.4*dread*thump;
        const chase = game.xeno.state === 'chase', alarm = game.lift && !game.lift.open;
        const pulse = reduced.matches ? .7 : .5+.5*Math.sin(elapsed*(alarm ? 7 : 2.6));
        ambient.color.setHex(chase || alarm ? 0xa06a62 : 0x5f8b93);
        game.consoles.forEach((o,i) => {
            const color = o.on ? COLORS.green : game.work === o ? COLORS.amber : COLORS.red;
            props.consoles[i].lamp.color.setHex(color); lamps[i].color.setHex(color);
            lamps[i].intensity = (o.on ? 4 : game.work === o ? 9*pulse+3 : 3+6*pulse)+(game.work === o ? flash*70 : 0);
        });
        flash = Math.max(0,flash-dt*3.5);
        screen.draw(elapsed,'on');
        const open = !!game.lift?.open;
        props.lift.beam.visible = props.lift.pad.visible = open;
        props.lift.lamp.color.setHex(open ? COLORS.teal : game.finished ? COLORS.amber : 0x3a2c14);
        exitLight.color.setHex(open ? COLORS.teal : COLORS.amber);
        exitLight.intensity = open ? 16 : alarm ? 4+14*pulse : game.finished ? 4+4*pulse : .8;
        props.hides.forEach((made,i) => {
            const h = game.hides[i], fresh = game.elapsed-(h.opened ?? -9) < 1.6 ? 1 : 0, want = fresh || game.hidden?.spot === h && game.hidden.time < .25 ? 1 : 0;
            if (h.kind === 'locker') {
                if (made.door) {
                    made.door.rotation.y = lerp(made.door.rotation.y,want || film.door === h ? -1.9 : made.ajar,Math.min(1,dt*10));
                    // From inside, the slats on screen stand in for a shut door.
                    made.door.visible = game.hidden?.spot !== h || made.door.rotation.y < -.6;
                }
            } else made.lid.position.y = lerp(made.lid.position.y,want ? .3 : 0,Math.min(1,dt*10));
            const rattled = game.xeno.state === 'open' && game.xeno.checking === h && game.xeno.opening < .9;
            made.group.position.x = h.x+(rattled ? .02*Math.sin(elapsed*60) : 0);
        });
        props.cans.forEach((obj,i) => { const o = game.loot[i]; obj.visible = !o.taken && !(film.tidy && Math.hypot(o.x-game.start.x,o.z-game.start.z) < 3); });
        flying.visible = !!game.flying;
        if (game.flying) {
            const {from,to,time,length} = game.flying, u = Math.min(1,time/length);
            flying.position.set(lerp(from.x,to.x,u),.5+Math.sin(u*Math.PI)*.8-.45*u,lerp(from.z,to.z,u));
            flying.rotation.set(time*14,0,time*9);
        }
        // Only loud, deliberate noise gets a ring. Footsteps stay for the ears.
        const loud = game.noise && !['step','run'].includes(game.noise.kind) ? game.noise : null;
        ring.visible = !!loud;
        if (loud) { ring.position.x = loud.x; ring.position.z = loud.z; ring.scale.setScalar(.3+(1-loud.life/.8)*3); ring.material.opacity = loud.life*.6; }
        drawXeno(dt);
        // A red glow at the cat's paws leans toward the Xenorat. On Nightmare there is only the heart.
        const playing = !film.tidy && !game.held, fear = playing && game.level < 2 && !inside ? game.fear : 0;
        danger.visible = fear > 0;
        if (fear) {
            danger.position.set(cat.x,.035,cat.z);
            danger.rotation.y = Math.atan2(game.xeno.x-cat.x,game.xeno.z-cat.z);
            danger.material.opacity = (.25+.6*fear)*(reduced.matches ? 1 : .8+.2*Math.sin(elapsed*(4+8*fear)));
        }
        marks.forEach((mark,i) => {
            const o = game.consoles[i];
            mark.visible = o ? !o.on && !film.tidy : game.finished && !film.tidy;
            if (mark.visible) mark.position.set((o ?? game.exit).x,.05,(o ?? game.exit).z);
        });
        fx.update(dt);
    }

    /** Pawl rides between the cat's shoulders. */
    function ride(dt,moving,talking) {
        const held = game.cloaked;
        rider.group.position.set(0,.268+(moving ? Math.sin(elapsed*11)*.012 : Math.sin(elapsed*2)*.004),.05);
        rider.group.rotation.set(0,0,0);
        rider.pose = game.work ? 'hack' : held || game.hidden ? 'hush' : 'ride';
        rider.held = held ? (game.breath < .35 ? 1.6 : .3) : 0;
        rider.talk = talking ? 1 : 0; rider.step = 0;
        rider.wide = ['chase','lunge'].includes(game.xeno.state) ? 1 : game.fear > .5 ? .6 : 0;
        rider.tip.material.color.setHex(game.work ? 0x9fffe6 : held ? 0x3a2a1e : 0xffa65c);
        rider.fade(held ? .35 : 1);
        rider.update(dt,elapsed);
    }
    /** The opening film borrows the room: a lamp on the actors and one locker door. */
    const film = {hatch,key(p,power,color = 0xffd9b8) { key.intensity = power; key.color.setHex(color); if (p) key.position.set(p.x,p.y,p.z); },door:null,dark:false,tidy:false};
    /** A missed check: Pawl's temper goes through the wiring. */
    function sparks(p) { fx.spawnYardSmoke({x:p.x,y:.9,z:p.z}); flash = 1; }
    return {scene,fx,rider,film,reset,tick,ride,sparks,
        face(out) { return alien.ready ? alien.head.getWorldPosition(out) : out.set(game.xeno.x,.9,game.xeno.z); },
        get props() { return props; }, get time() { return elapsed; }};
}
