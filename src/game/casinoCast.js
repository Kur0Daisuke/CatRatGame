import * as T from 'three';
import {arenaRat,loadArenaRats,standing} from './arenaRats.js';
import {hatModels} from './hatModels.js';
import {BAR,CAGE,guests,route,seatAt,seats,STAGE,tables} from './casinoLayout.js';

const SIZE = .34, {damp} = T.MathUtils;
/** How a rat sits, deals and gives itself away. Every one sets its own goals on the shared skeleton. */
export const manners = {
    sit(aim,time,breath) { aim('body',.62); aim('head',-.52+.03*breath,.16*Math.sin(time*.8)); aim('FL',.2); aim('FR',.2); aim('HL',.3); aim('HR',.3); aim('tail',-.5,.3*Math.sin(time*1.6)); },
    deal(aim,time) { manners.sit(aim,time,0); aim('FR',1.05+.35*Math.sin(time*13),0,.2); aim('FL',.75,0,-.1); aim('head',-.62,.1*Math.sin(time*6)); },
    shuffle(aim,time) { manners.sit(aim,time,0); aim('FL',.95+.3*Math.sin(time*11),0,-.25); aim('FR',.95-.3*Math.sin(time*11),0,.25); aim('head',-.72,.05*Math.sin(time*5)); },
    // Up to something, or scratching an itch. Honest dealers do this too.
    sly(aim,time) { manners.shuffle(aim,time); aim('head',-.55,.22); aim('tail',-.5,.6*Math.sin(time*9)); },
    // Cheating: one paw reaches across while the eyes look elsewhere.
    sneak(aim,time) { manners.sit(aim,time,0); aim('head',-.2,.75); aim('FR',1.25,0,-.5); aim('FL',.9); aim('body',.7,-.12); },
    proud(aim,time,breath) { aim('body',.82); aim('head',-.42,.05*Math.sin(time)); aim('FL',-.05,0,-.35); aim('FR',-.05,0,.35); aim('HL',.35); aim('HR',.35); aim('tail',-.7,.65*Math.sin(time*7)); aim('tail2',-.2,.7*Math.sin(time*7-1)); aim('armor',.02*breath); },
    nervous(aim,time) { aim('body',.42); aim('head',-.62+.05*Math.sin(time*23),.34*Math.sin(time*2.7)); aim('FL',.3); aim('FR',.62+.35*Math.max(0,Math.sin(time*17)),0,.05); aim('HL',.3); aim('HR',.3); aim('tail',.1,.08*Math.sin(time*20)); },
    folded(aim,time,breath) { aim('body',.36); aim('head',-.95+.03*breath,.12); aim('FL',.1); aim('FR',.1); aim('HL',.3); aim('HR',.3); aim('tail',.2); },
    cheer(aim,time) { aim('body',.85+.1*Math.sin(time*12)); aim('head',-.3,.2*Math.sin(time*6)); aim('FL',1.5+.3*Math.sin(time*14),0,-.2); aim('FR',1.5-.3*Math.sin(time*14),0,.2); aim('HL',.4); aim('HR',.4); aim('tail',-.6,.7*Math.sin(time*9)); },
    scared(aim,time) { aim('body',.55,.05*Math.sin(time*40)); aim('head',.12,.06*Math.sin(time*44)); aim('FL',.85,0,.3); aim('FR',.85,0,-.3); aim('HL',.2); aim('HR',.2); aim('tail',-.8,.2*Math.sin(time*30)); },
    // Bipedal lean on the bar or the stage
    stand(aim,time,breath) { aim('body',.95); aim('head',-.75+.04*breath,.22*Math.sin(time*.7)); aim('FL',.45,0,-.1); aim('FR',.45,0,.1); aim('HL',-.7); aim('HR',-.7); aim('tail',-.7,.35*Math.sin(time*1.5)); },
    wipe(aim,time) { manners.stand(aim,time,0); aim('FR',.95,0,.45*Math.sin(time*5)); aim('head',-.85,.12*Math.sin(time*5)); },
    drum(aim,time) { manners.stand(aim,time,0); aim('FL',1.1+.4*Math.sin(time*9)); aim('FR',1.1-.4*Math.sin(time*9)); aim('head',-.6+.12*Math.sin(time*9)); },
    bass(aim,time) { manners.stand(aim,time,0); aim('FL',1.45,0,-.2); aim('FR',.8+.2*Math.sin(time*9),0,.3); aim('head',-.7,.3*Math.sin(time*4.5)); aim('body',.95,.1*Math.sin(time*4.5)); },
    sing(aim,time) { manners.stand(aim,time,0); aim('FL',1.15,0,.35); aim('FR',.7+.5*Math.sin(time*2.2),0,.4); aim('head',-.45+.1*Math.sin(time*4.5),.25*Math.sin(time*2.2)); aim('body',1,.12*Math.sin(time*2.2),.05*Math.sin(time*4.5)); },
    bow(aim) { aim('body',-.2); aim('head',-.5); aim('FL',-.4); aim('FR',.6); }
};

/** Two mugs of milk on a brass tray, balanced on the shoulders. */
function tray() {
    const g = new T.Group(), brass = new T.MeshStandardMaterial({color:0xd0a04c,metalness:.9,roughness:.3}), china = new T.MeshStandardMaterial({color:0xf3ead8,roughness:.4});
    const put = (geo, mat, x, y, z) => { const m = new T.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow = true; g.add(m); };
    put(new T.CylinderGeometry(.19,.17,.018,28),brass,0,0,0);
    for (const [x,z] of [[-.07,.03],[.08,-.04]]) { put(new T.CylinderGeometry(.042,.036,.1,18),china,x,.06,z); put(new T.TorusGeometry(.026,.007,7,14),china,x+.05,.06,z); }
    g.position.set(0,.47,.02);
    return g;
}

/** A fedora over the eyes, worn on the head bone. */
function dressSlick({model,bones}) {
    const hat = hatModels.fedora(), at = new T.Vector3();
    model.updateMatrixWorld(true);
    bones.head.getWorldPosition(at);
    hat.position.set(at.x,at.y+.24,at.z-.3); hat.scale.setScalar(.62); hat.rotation.set(-.12,Math.PI,0); hat.updateMatrixWorld(true);
    model.parent?.updateMatrixWorld(true); bones.head.attach(hat);
}

/** Everybody who works or drinks at the Lucky Whisker. */
function regulars(add) {
    const face = Math.PI;
    for (const t of tables) {
        const north = seatAt(t,0);
        add(t.id+'-dealer',{cups:'rogue',blackjack:'announcer',poker:'twinB',snap:'boxer'}[t.id],north.x,north.z,face,{y:.24,mood:'sit',size:.36,hide:t.id === 'snap' ? ['boxer_glove'] : []});
        seats[t.id].forEach((a,i) => {
            const p = seatAt(t,a), cast = {cups:['twinA','ninja'],blackjack:['boxer','twinA'],poker:['rookie','tank']}[t.id][i];
            add(t.id+'-'+i,cast,p.x,p.z,Math.atan2(-(t.x-p.x),-(t.z-p.z)),{y:.24,mood:'sit',hide:cast === 'boxer' ? ['boxer_glove'] : []});
        });
    }
    for (const g of guests) add(g.id,g.cast,g.x,g.z,g.yaw+Math.PI,{mood:g.id === 'dolly' || g.id === 'bouncer' || g.id === 'guard' ? 'stand' : 'idle',size:g.id === 'vinnie' || g.id === 'bouncer' || g.id === 'guard' ? .4 : SIZE,hide:g.id === 'bouncer' ? ['boxer_glove'] : [],dress:g.id === 'slick' ? dressSlick : null});
    add('bouncer2','tank',-1.45,6.45,Math.PI*.16,{size:.4,mood:'stand'});
    add('barkeep','twinA',-7.45,BAR.z-.6,-Math.PI/2,{y:.5,mood:'wipe'});
    add('drinker','rookie',BAR.x+.86,BAR.z+1.15,Math.PI/2,{y:.38,mood:'sit'});
    add('cashier','announcer',CAGE.x,CAGE.z+.02,0,{y:.4,mood:'stand'});
    add('drums','ninja',1.75,STAGE.z-.25,face,{y:STAGE.h+.03,mood:'drum'});
    add('bass','rogue',-1.8,STAGE.z-.1,face,{y:STAGE.h+.03,mood:'bass'});
    add('singer','twinB',0,STAGE.z+.25,face,{y:STAGE.h+.03,mood:'sing',size:.38});
    add('waiter','twinA',-5.3,.1,0,{dress:(body,holder) => holder.add(tray())});
    add('thief','ninja',7.4,6.6,0).holder.visible = false;
}

/** Every rat in a room. Each has a home, a mood and, when it has to be, legs. `crew` puts them there. */
export function createCast(scene, crew = regulars) {
    const rats = new Map();
    const frustum = new T.Frustum(), view = new T.Matrix4(), ball = new T.Sphere();
    let time = 0, party = 0;
    function add(id, cast, x, z, yaw, {y = 0,size = SIZE,mood = 'idle',hide = [],dress = null} = {}) {
        const holder = new T.Group();
        holder.position.set(x,y,z); holder.rotation.y = yaw;
        scene.add(holder);
        const rat = {id,cast,size,hide,dress,holder,mood,rest:mood,first:mood,yaw,home:{x,z,yaw,y},hold:0,turn:null,path:null,speed:0,seed:rats.size*1.7,model:null,
            /** Where a speech bubble starts. */
            mouth:into => into.set(holder.position.x,holder.position.y+(rat.rest === 'idle' ? .62 : .95)*size/SIZE,holder.position.z)};
        rats.set(id,rat);
        return rat;
    }
    crew(add);

    const ready = loadArenaRats().then(library => {
        for (const rat of rats.values()) {
            const body = arenaRat(library,rat.cast);
            body.model.traverse(o => { if (o.isMesh && rat.hide.some(h => o.name.includes(h))) o.visible = false; });
            rat.dress?.(body,rat.holder);
            rat.body = body; rat.model = body.model; rat.skins = [];
            body.model.traverse(o => { if (o.isMesh && o.castShadow) rat.skins.push(o); });
            rat.model.scale.setScalar(rat.size);
            rat.model.position.y = standing(rat.cast)*rat.size;
            rat.holder.add(rat.model);
            // Where the hind paws touch the ground, kept in the bones so that standing rats never float.
            const down = body.model.position.y;
            rat.holder.updateMatrixWorld(true);
            rat.heels = ['HL','HR'].map(k => { const bone = body.bones[k], p = bone.getWorldPosition(new T.Vector3()); p.y = rat.holder.position.y; return {bone,tip:bone.worldToLocal(p)}; });
            rat.model.position.y = down;
            for (let i=0;i<20;i++) rat.pose(0,i/20);
        }
    });
    const legs = new Set(['stand','wipe','drum','bass','sing']), probe = new T.Vector3();
    const upright = new Set(['sit','deal','shuffle','sly','sneak','proud','nervous','folded','cheer','scared','stand','wipe','drum','bass','sing']);
    for (const rat of rats.values()) rat.pose = (dt,at) => {
        const mood = rat.path ? rat.speed > 2.4 ? 'charge' : 'walk' : rat.hold > 0 ? rat.mood : party > 0 && rat.rest !== 'idle' ? 'cheer' : rat.rest;
        rat.body.pose(manners[mood] ?? mood,at+rat.seed,dt || .05);
        // Sitting up pivots on the hips instead of the belly.
        let lift = upright.has(mood) ? .14 : 0;
        if (legs.has(rat.rest) && upright.has(mood)) {
            rat.model.updateWorldMatrix(true,true);
            lift = rat.holder.position.y-Math.min(...rat.heels.map(({bone,tip}) => bone.localToWorld(probe.copy(tip)).y))+rat.model.position.y-standing(rat.cast)*rat.size;
        }
        rat.model.position.y = damp(rat.model.position.y,standing(rat.cast)*rat.size+(legs.has(rat.rest) ? lift : lift*rat.size),9,dt || .05);
    };
    return {rats,ready,
        get:id => rats.get(id),
        /** Show a mood for a while, then fall back to the usual one. */
        act(id, mood, seconds = 1.6) { const r = rats.get(id); r.mood = mood; r.hold = seconds; },
        rest(id, mood) { rats.get(id).rest = mood; },
        look(id, x = null, z = 0) { const r = rats.get(id); r.turn = x === null ? null : Math.atan2(-(x-r.holder.position.x),-(z-r.holder.position.z)); },
        party(seconds) { party = Math.max(party,seconds); },
        run(id, to, speed) { const r = rats.get(id); r.path = route(r.holder.position,to); r.speed = speed; return r.path.length > 0; },
        stop(id) { rats.get(id).path = null; },
        reset() {
            party = 0;
            for (const r of rats.values()) { r.hold = 0; r.path = null; r.turn = null; r.holder.position.set(r.home.x,r.home.y,r.home.z); r.holder.rotation.y = r.home.yaw; r.holder.visible = r.id !== 'thief'; r.rest = r.first; }
        },
        /** Rats behind the camera neither move nor cost anything. */
        cull(camera, lit) {
            view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); frustum.setFromProjectionMatrix(view);
            for (const r of rats.values()) { ball.center.copy(r.holder.position); ball.center.y += .4; ball.radius = r.size*2.6; if (!r.model) continue; r.model.visible = frustum.intersectsSphere(ball); const shade = Math.hypot(lit.x-r.holder.position.x,lit.z-r.holder.position.z) < 2.7; if (shade !== r.shade) { r.shade = shade; for (const m of r.skins) m.castShadow = shade; } }
        },
        animate(dt) {
            time += dt; party = Math.max(0,party-dt);
            for (const r of rats.values()) {
                if (!r.holder.visible) continue;
                r.hold = Math.max(0,r.hold-dt);
                let want = r.turn ?? r.home.yaw;
                if (r.path) {
                    const p = r.holder.position;
                    let left = r.speed*dt;
                    while (r.path?.length && left > 0) {
                        const q = r.path[0], dx = q.x-p.x, dz = q.z-p.z, d = Math.hypot(dx,dz);
                        if (d > .001) want = Math.atan2(-dx,-dz);
                        if (d <= left) { p.x = q.x; p.z = q.z; left -= d; r.path.shift(); }
                        else { p.x += dx/d*left; p.z += dz/d*left; left = 0; }
                    }
                    if (!r.path.length) r.path = null;
                }
                const off = Math.atan2(Math.sin(want-r.holder.rotation.y),Math.cos(want-r.holder.rotation.y));
                r.holder.rotation.y += off*(1-Math.exp(-dt*(r.path ? 16 : 5)));
                if (r.model?.visible) r.pose(dt,time);
            }
        }};
}
