import * as T from 'three';
import {hatModels} from './hatModels.js';
import {cube,materials,masonry,orb} from './kingdomKit.js';

// Reginald the First with the blade out of his cane. He carries it between his teeth and fights on four paws, so every slash
// is a turn of his whole body. The film and the duel both move him through here.

const {smoothstep,lerp} = T.MathUtils;
/** Where the blade points, seen from his teeth: `ry` 0 is straight ahead, a quarter turn is to his side. */
const BLADE = {
    ready:[.06,1.05,0],
    drawn:[-.05,2.1,0],
    aimed:[0,.12,0],
    thrust:[.02,0,0],
    raised:[-.18,Math.PI/2,.05],
    high:[-1.35,.1,0],
    down:[.5,0,0],
    low:[.32,.85,.1]
};
function winded(aim,time) { const b = Math.sin(time*5.6); aim('head',.3+.06*b,.06*Math.sin(time*1.9)); aim('body',-.04-.03*b); aim('FL',.18,0,.1); aim('FR',.08,0,-.1); aim('HL',-.12); aim('HR',-.1); aim('tail',-.1,.1*Math.sin(time*1.5)); }
/** Beaten, but not on his knees. */
function spent(aim,time) { const b = Math.sin(time*2.8); aim('head',.42+.03*b); aim('body',-.1-.02*b); aim('FL',.3); aim('FR',.22); aim('HL',.2); aim('HR',.16); aim('tail',.15,.04*b); }
/** The stumble that is none: head down, but the paws are set. */
function feign(aim,time) { winded(aim,time); aim('FL',-.3); aim('FR',-.3); aim('HL',.34); aim('HR',.34); }
const MOODS = {stalk:'walk',windup:'crouch',shake:'tense',open:winded,stagger:winded,ko:spent,lure:feign,stance:'crouch',set:'crouch',prowl:'walk',call:'speech'};

/** The sword, grip in the middle of the group and the blade along +z. */
export function royalBlade() {
    const g = new T.Group(), m = masonry(g), M = materials(), steel = M.tin.clone(); steel.color.set(0xe9eef6); steel.emissive.set(0x5b6b88); steel.emissiveIntensity = .35;
    m.add(cube,steel,0,0,.5,.045,.014,.82); m.add(new T.ConeGeometry(.5,1,4).rotateX(Math.PI/2),steel,0,0,.98,.045,.014,.14); m.add(cube,M.gold,0,0,.08,.2,.035,.035); m.add(cube,M.beam,0,0,0,.035,.035,.14); m.add(orb,M.gold,0,0,-.09,.055); m.finish();
    g.userData.steel = steel; return g;
}

export function createRegent(scene,size = 1.3) {
    const blade = royalBlade(), thrown = hatModels.crown(), now = new T.Vector3(), want = new T.Vector3(), mouth = new T.Vector3(), turned = new T.Quaternion(), facing = new T.Quaternion(); let held = null;
    thrown.scale.setScalar(.52); thrown.visible = false; scene.add(thrown); blade.visible = false;
    function hold(name,dt,rate,turn = 0) {
        const to = BLADE[name], k = dt ? 1-Math.exp(-dt*rate) : 0;
        if (held === null) now.fromArray(to); else now.lerp(want.fromArray(to),k);
        held = name; blade.rotation.set(now.x,now.y+turn,now.z,'YXZ');
    }
    /** The grip stays between his teeth, wherever the head goes. The crown shows where that is. */
    function bite({root,crown}) {
        if (!crown) { blade.position.set(0,.4,.5); return; }
        root.updateMatrixWorld(true); crown.getWorldPosition(mouth); root.worldToLocal(mouth); root.getWorldQuaternion(facing).invert(); crown.getWorldQuaternion(turned).premultiply(facing);
        blade.position.copy(mouth).add(want.set(0,-.13,.19).applyQuaternion(turned));
    }
    return {
        blade,thrown,
        /** Forgets the last pose, for a cut in the film or a new round. */
        cut() { held = null; },
        /** At court: the cane and the cape are back, and the blade is out of sight. */
        dress(actor,on = true) { if (!actor) return; if (actor.staff) actor.staff.visible = on; if (actor.cape) actor.cape.visible = on; if (actor.crown) actor.crown.visible = true; blade.visible = !on; thrown.visible = false; actor.root.rotation.set(0,actor.root.rotation.y,0,'YXZ'); },
        /** `foe` is the opponent from the rules, or {x, z, yaw, state} in the film. `at` is where the crown flies, or null. */
        draw(actor,foe,floor,dt,time,at = null) {
            if (!actor) return; const {root} = actor, {state,move} = foe, gone = state === 'strike' && foe.reach ? 1-foe.travel/foe.reach : 0, left = (foe.combo ?? 0)%2 === 1;
            if (blade.parent !== root) root.add(blade); blade.visible = foe.armed !== false; if (actor.staff) actor.staff.visible = false; if (actor.cape) actor.cape.visible = false;
            root.visible = true; root.scale.setScalar(size); root.position.set(foe.x,floor+(foe.height ?? 0)*.9,foe.z); root.rotation.set(0,foe.yaw,0,'YXZ');
            const slash = state === 'strike' && move === 'combo', swing = slash ? lerp(1.15,-1.15,smoothstep(gone,.15,.95))*(left ? -1 : 1) : 0; root.rotation.y += swing*.6;
            if (state === 'windup') root.rotation.x = -.08; else if (state === 'shake') { root.rotation.x = .1; root.position.x += Math.sin(time*66)*.006; } else if (state === 'strike' && move === 'dash') root.rotation.x = .06;
            else if (state === 'strike' && move === 'slam') root.rotation.x = .22*Math.sin(gone*Math.PI);
            actor.play(state === 'strike' ? {combo:'jab',dash:'charge',slam:'crouch',crown:'tense'}[move] ?? 'lunge' : MOODS[state] ?? 'walk'); if (dt > 0) actor.update(dt,time);
            const ready = state === 'windup' || state === 'shake';
            hold(state === 'stance' ? 'raised' : state === 'strike' ? {combo:'aimed',dash:'thrust',slam:'down'}[move] ?? 'ready' : ready ? move === 'slam' ? 'high' : move === 'combo' ? 'drawn' : move === 'dash' ? 'aimed' : 'ready' : ['open','stagger','lure','ko'].includes(state) ? 'low' : 'ready',dt,state === 'strike' ? 26 : 12,slash ? swing : 0);
            bite(actor);
            // A raised blade catches the light. That is the only warning.
            blade.userData.steel.emissive.set(state === 'stance' ? 0x7fb8ff : 0x5b6b88); blade.userData.steel.emissiveIntensity = state === 'stance' ? 1.6+.4*Math.sin(time*9) : .35;
            thrown.visible = !!at; if (actor.crown) actor.crown.visible = !at && foe.crowned !== false; if (at) { thrown.position.set(at.x,at.y,at.z); thrown.rotation.set(.12,time*17,0); }
        }
    };
}
