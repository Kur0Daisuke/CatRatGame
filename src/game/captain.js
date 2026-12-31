import * as T from 'three';

// The Captain of the Royal Guard, as he is seen. He stands on two paws while he keeps watch and drops to four when he fights,
// with the spear along his side. The film and the fight both move him through here.

const {damp,smoothstep} = T.MathUtils;
/** Where the spear is and how it is turned, next to his body. It points forward when `rx` is a quarter turn. */
const SPEAR = {
    watch:{p:[-.25,0,.19],r:[0,0,0]},
    ready:{p:[-.2,.4,-.72],r:[1.5,0,0]},
    drawn:{p:[-.2,.46,-1.02],r:[1.46,.05,0]},
    thrust:{p:[-.14,.38,-.34],r:[1.53,-.04,0]},
    sweep:{p:[-.05,.36,-.3],r:[1.53,0,0]},
    raised:{p:[-.2,.62,-.42],r:[.62,0,0]},
    planted:{p:[-.16,.3,.35],r:[2.5,0,0]},
    low:{p:[-.3,.3,-.6],r:[1.74,.12,0]},
    fallen:{p:[-.62,.035,-.5],r:[Math.PI/2,.35,0]}
};
/** Low and heavy, with the whole back moving. Not dizzy, only out of breath. */
function winded(aim,time) { const b = Math.sin(time*5.2); aim('head',.34+.07*b,.05*Math.sin(time*1.7)); aim('body',-.05-.03*b); aim('FL',.16,0,.12); aim('FR',.1,0,-.12); aim('HL',-.1); aim('HR',-.14); aim('tail',-.1,.1*Math.sin(time*1.3)); aim('cape',-.05+.03*b); }
/** One knee on the floor and the head down. */
function kneel(aim,time) { const b = Math.sin(time*3.1); aim('head',.5+.03*b); aim('body',-.12-.02*b); aim('FL',.75); aim('FR',-.2); aim('HL',.35); aim('HR',-.5); aim('tail',.1,.05*b); }
const MOODS = {stalk:'walk',windup:'crouch',shake:'tense',open:winded,stagger:winded,ko:kneel};
const STRIKES = {dash:'charge',combo:'jab',charge:'charge',spin:'walk',slam:'crouch'};

export function createCaptain(size = 1.45) {
    let spear = null, step = 0;
    const now = {p:new T.Vector3(),r:new T.Vector3()}, want = new T.Vector3();
    function hold(name,dt,rate = 16) {
        const to = SPEAR[name], k = dt ? 1-Math.exp(-dt*rate) : 0;
        if (spear === null) { now.p.fromArray(to.p); now.r.fromArray(to.r); } else { now.p.lerp(want.fromArray(to.p),k); now.r.lerp(want.fromArray(to.r),k); }
        spear = name;
    }
    return {
        /** Forgets the last pose, for a cut in the film or a new round. */
        cut() { spear = null; },
        /**
         * `foe` is the opponent from the rules, or {x, z, yaw, state} in the film, where `watch` is standing guard and `prowl` is a walk.
         * `gone` tells how far a strike has come, from 0 to 1.
         */
        draw(actor,foe,floor,dt,time) {
            if (!actor) return;
            // Squires come out of nowhere and go there again.
            if (foe.state === 'gone') { actor.root.visible = false; return; }
            const {root,staff} = actor, {state,move} = foe, gone = state === 'strike' && foe.reach ? 1-foe.travel/foe.reach : 0;
            const watching = state === 'watch' || state === 'enter' || state === 'call';
            root.visible = true; root.scale.setScalar(size); root.position.set(foe.x,floor+(foe.height ?? 0)*.75,foe.z); root.rotation.set(0,foe.yaw,0,'YXZ');
            if (state === 'windup') root.rotation.x = -.1;
            else if (state === 'shake') { root.rotation.x = .09; root.position.x += Math.sin(time*62)*.007; }
            else if (state === 'strike' && move === 'spin') root.rotation.y += Math.PI*2*smoothstep(gone,0,1);
            else if (state === 'strike' && move !== 'slam') root.rotation.x = .1*Math.sin(gone*Math.PI);
            else if (state === 'flung') root.rotation.x = -.85;
            else if (state === 'spawn') root.rotation.x = .3;
            else if (state === 'ko') root.rotation.z = -.16*Math.min(1,foe.t*2);
            step = watching ? 0 : step+dt;
            actor.play(state === 'call' ? 'salute' : watching ? 'guard' : state === 'flung' ? 'fall' : state === 'strike' ? STRIKES[move] ?? 'lunge' : state === 'prowl' ? 'walk' : state === 'set' ? 'crouch' : MOODS[state] ?? 'walk'); if (dt > 0) actor.update(dt,time);
            hold(watching ? 'watch' : state === 'ko' ? 'fallen' : state === 'open' || state === 'stagger' ? 'low'
                : state === 'strike' ? {spin:'sweep',slam:'planted'}[move] ?? 'thrust' : state === 'shake' || state === 'windup' ? move === 'slam' ? 'raised' : 'drawn' : 'ready',dt,state === 'strike' ? 30 : watching ? 9 : 13);
            if (staff) { staff.position.copy(now.p); staff.rotation.set(now.r.x,now.r.y,now.r.z); staff.visible = state !== 'flung'; }
        }
    };
}
