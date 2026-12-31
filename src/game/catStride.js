import {MathUtils} from 'three';

// The cat model has no leg bones. Vertices below the belly swing from the hip instead. Units are mesh centimeters.
const HIP = 13;

/** Walk cycle for close-ups. Call `step(phase, amount)` each frame and `rest()` when done. */
export function catStride(model) {
    let mesh = null;
    model?.traverse(child => { if (child.isMesh && child.geometry.attributes.position.count > 5000) mesh ??= child; });
    if (!mesh) return null;
    const {position} = mesh.geometry.attributes, legs = [];
    for (let i=0;i<position.count;i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        const front = z > 9 && z < 24, hind = z < -10 && z > -24;
        if (y > HIP || !(front || hind)) continue;
        // Keep the belly still between the legs.
        const hold = MathUtils.smoothstep(Math.abs(x),.6,2.4)*MathUtils.smoothstep(HIP-y,0,7);
        if (hold > .01) legs.push({i,x,y,z,hold,front,right:x > 0,drop:HIP-y,kicks:hind && x > 0,beat:(x > 0) === front ? 0 : Math.PI});
    }
    return {
        step(phase, amount = 1) {
            for (const {i,y,z,hold,drop,beat} of legs) {
                const swing = Math.sin(phase+beat)*.38*amount*hold;
                position.setY(i,y+drop*(1-Math.cos(swing))+Math.max(0,Math.cos(phase+beat))*1.7*amount*hold);
                position.setZ(i,z+drop*Math.sin(swing));
            }
            position.needsUpdate = true;
        },
        /** Stretches one hind leg straight back, from 0 to 1. The other three stay where they are. */
        kick(amount) {
            const swing = -1.45*amount, reach = 1+.45*amount;
            for (const {i,y,z,hold,drop,kicks} of legs) {
                const a = kicks ? swing*hold : 0;
                position.setY(i,y+drop*(1-Math.cos(a))); position.setZ(i,z+drop*Math.sin(a)*reach);
            }
            position.needsUpdate = true;
        },
        /** Strikes with a front paw. `side` 1 is its right one and 0 is both, `up` lifts it and `over` carries it across the chest, both from -1 to 1. */
        swipe(side, up, over) {
            for (const {i,x,y,z,hold,drop,front,right} of legs) {
                const mine = front && (!side || right === side > 0) ? hold : 0, a = 1.7*up*mine, long = 1+.35*Math.max(0,up)*mine;
                position.setX(i,x+over*drop*.95*mine*(side || (right ? 1 : -1))*-1);
                position.setY(i,y+drop*(1-Math.cos(a)*long)+(long-1)*drop*.2); position.setZ(i,z+drop*Math.sin(a)*long);
            }
            position.needsUpdate = true;
        },
        rest() {
            for (const {i,x,y,z} of legs) { position.setX(i,x); position.setY(i,y); position.setZ(i,z); }
            position.needsUpdate = true;
        }
    };
}
