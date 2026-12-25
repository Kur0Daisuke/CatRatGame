import { findPuddleAtPosition } from '../world/puddles.js';

export class PuddleWaveSystem {
    constructor(scene, puddles, sky, trees) {
        this.scene = scene;
        this.puddles = puddles;
        this.sky = sky;
        this.trees = trees;
        this.time = 0;
        this.tracked = new WeakMap();
    }

    trackEntity(id, pos, moving, strength) {
        const {x,z} = pos;
        const puddle = findPuddleAtPosition(this.puddles,x,z,0);
        if (!puddle) {
            this.tracked.delete(id);
            return;
        }
        const prev = this.tracked.get(id);
        const entering = prev?.puddle !== puddle;
        if (!moving && !entering) return;
        // Measure travel from the last wave, not from the previous frame.
        if (!entering && (this.time-prev.time < .24 || Math.hypot(x-prev.x,z-prev.z)<.13)) return;
        if (moving) {
            const slots = puddle.mesh.material.userData.water.ripples.value;
            const oldest = slots.reduce((a,b)=>a.z<=b.z?a:b);
            oldest.set(x,z,this.time,entering?strength*1.15:strength);
        }
        this.tracked.set(id,{x,z,puddle,time:this.time});
    }

    update(delta, player, rats = []) {
        this.time += delta;
        for (const puddle of this.puddles) {
            const water = puddle.mesh.material.userData.water;
            water.clock.value = this.time;
            water.skyTint.value.copy(this.scene.background);
            water.horizon.value.copy(this.scene.fog.color).lerp(this.scene.background, .55);
            water.sunDir.value.copy(this.sky.sunLight.position).normalize();
            water.sunTint.value.copy(this.sky.sunLight.color).multiplyScalar(this.sky.sunLight.intensity*.32);
            if (puddle.treeCount === this.trees.length) continue;
            puddle.treeCount = this.trees.length;
            const dist = tree => (tree.x-puddle.x)**2 + (tree.z-puddle.z)**2;
            const nearby = this.trees.filter(t=>dist(t)<100).sort((a,b)=>dist(a)-dist(b));
            water.crowns.value.forEach((v,i)=>{
                const tree = nearby[i];
                if(tree) v.set(tree.x,tree.groundY+tree.climbHeight*.75,tree.z,tree.climbHeight*.42);
                else v.set(0,0,0,0);
            });
        }
        if (player?.container && !player.leapActive && !player.isAbducted) {
            this.trackEntity(player, player.container.position, player.isMoving, player.isRunning?1.1:.85);
        } else this.tracked.delete(player);
        for (const rat of rats) {
            if (!rat.ratContainer || rat.isConsumed || rat.isAbducted) {
                this.tracked.delete(rat);
                continue;
            }
            this.trackEntity(rat,rat.ratContainer.position,true,.52);
        }
    }
}
