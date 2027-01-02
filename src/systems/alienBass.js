// What makes everything from up there sound large. A sound goes through a shelf that lifts the low end, through a soft clipper
// that gives it overtones, so that a small speaker can hear it too, and through a limiter that keeps it from cracking.

/** A soft edge instead of a hard one. Quiet sounds pass almost unchanged. */
export function softClip(drive,n = 1025) { const curve = new Float32Array(n),top = Math.tanh(drive); for (let i = 0;i < n;i++) curve[i] = Math.tanh(drive*(i/(n-1)*2-1))/top; return curve; }

/**
 * Answers the node to play into. `lift` is how many decibels the low end gets, `below` where it begins, `drive` how hard it is
 * pushed, `cut` how far the muddy middle is taken back and `level` what comes out.
 */
export function bassRoom(ctx,out,{lift = 12,below = 120,drive = 2.2,cut = -3,level = .8} = {}) {
    const input = ctx.createGain(),shelf = ctx.createBiquadFilter(),punch = ctx.createBiquadFilter(),mud = ctx.createBiquadFilter(),clip = ctx.createWaveShaper(),limit = ctx.createDynamicsCompressor(),end = ctx.createGain();
    shelf.type = 'lowshelf'; shelf.frequency.value = below; shelf.gain.value = lift; punch.type = 'peaking'; punch.frequency.value = 62; punch.Q.value = .9; punch.gain.value = lift*.35; mud.type = 'peaking'; mud.frequency.value = 420; mud.Q.value = .8; mud.gain.value = cut;
    input.gain.value = .6; clip.curve = softClip(drive); clip.oversample = '2x'; limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 12; limit.attack.value = .004; limit.release.value = .16; end.gain.value = level;
    input.connect(shelf).connect(punch).connect(mud).connect(clip).connect(limit).connect(end).connect(out); return input;
}

/** The drop under a large sound: a tone that falls out of the range of the ears, and a dull thud where it begins. */
export function subDrop(ctx,out,{from = 110,to = 30,length = .9,level = .7,delay = 0} = {}) {
    const start = ctx.currentTime+delay,osc = ctx.createOscillator(),gain = ctx.createGain(); osc.type = 'sine'; osc.frequency.setValueAtTime(from,start); osc.frequency.exponentialRampToValueAtTime(to,start+length*.7); gain.gain.setValueAtTime(.0001,start); gain.gain.linearRampToValueAtTime(level,start+.012); gain.gain.exponentialRampToValueAtTime(.0001,start+length); osc.connect(gain).connect(out); osc.start(start); osc.stop(start+length+.02);
}
