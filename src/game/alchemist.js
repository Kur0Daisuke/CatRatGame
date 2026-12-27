import * as T from 'three';
import {ringLight} from './ringLight.js';
import {follow,worn} from './catFollow.js';
import {mergeParts} from '../core/mergeParts.js';

// A travelling still: copper pot, swan neck, a flask that never settles, and thirteen vials, one for every synergy.
const TAU = Math.PI*2, FLASK = [.5,38.4,-13.2], VENT = [.5,45.8,-1.4];
const metal = (color,roughness) => new T.MeshStandardMaterial({color,roughness,metalness:.86,envMap:ringLight(),envMapIntensity:1.6});
let parts = null;

function build() {
    const copper = metal(0xc8703a,.3), brass = metal(0xe0a848,.28), hide = new T.MeshStandardMaterial({color:0x4a2818,roughness:.8}), wood = new T.MeshStandardMaterial({color:0x7b4a28,roughness:.7}), lens = new T.MeshStandardMaterial({color:0x2fbf9b,emissive:0x0c5a48,roughness:.1,metalness:.4,envMap:ringLight(),envMapIntensity:1.2});
    const glass = new T.MeshStandardMaterial({color:0xd8fff2,transparent:true,opacity:.26,roughness:.06,envMap:ringLight(),envMapIntensity:1.6,depthWrite:false});
    const add = (parent,shape,material,x = 0,y = 0,z = 0) => { const m = new T.Mesh(shape,material); m.position.set(x,y,z); m.castShadow = material !== glass; if (material === glass) m.userData.keepGlass = true; parent.add(m); return m; };
    const lathe = (points,sides = 26) => new T.LatheGeometry(points.map(([r,y]) => new T.Vector2(r,y)),sides), tube = (points,r,steps = 24) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))),steps,r,9);

    // Drawn at a comfortable size, then settled into the dip of the back.
    const whole = new T.Group(), pack = new T.Group(); whole.add(pack); pack.scale.setScalar(.86); pack.position.set(0,2,-1.2);
    // A saddle for the pot and the flask, with rolled leather along both edges.
    const saddle = add(pack,new T.CylinderGeometry(11.9,11.9,17,26,1,true,-.72,1.44).rotateX(Math.PI/2),hide,.3,21.6,-6); saddle.material = hide.clone(); saddle.material.side = T.DoubleSide;
    add(pack,new T.CapsuleGeometry(1.1,14,4,10).rotateX(Math.PI/2),wood,-3.4,33.6,-6); add(pack,new T.CapsuleGeometry(1.1,14,4,10).rotateX(Math.PI/2),wood,4.2,33.6,-6);
    const pot = add(pack,lathe([[0,-5],[3.2,-4.6],[4.9,-2.8],[5.3,-.4],[4.7,2],[3,3.6],[2.2,4.2],[2.2,5],[2.7,5.4],[2.7,5.8],[2,6.3],[1.1,7.3],[.9,8]]),copper,.5,38.4,-1.4); pot.name = 'pot';
    for (const [r,y] of [[5.35,-.4],[2.45,4.6]]) add(pack,new T.TorusGeometry(r,.32,7,30).rotateX(Math.PI/2),brass,.5,38.4+y,-1.4);
    for (let i=0;i<10;i++) { const a = i/10*TAU; add(pack,new T.SphereGeometry(.36,8,6),brass,.5+Math.cos(a)*5.05,39.8,-1.4+Math.sin(a)*5.05); }
    const dial = add(pack,new T.CylinderGeometry(1.5,1.5,.5,20).rotateX(Math.PI/2),brass,.5,38.7,3.8); dial.rotation.x = -.1; add(pack,new T.CircleGeometry(1.15,20),new T.MeshStandardMaterial({color:0xfdf2d4,roughness:.6}),.5,38.72,4.09);
    const needle = add(pack,new T.BoxGeometry(.2,1,.1).translate(0,.4,0),new T.MeshStandardMaterial({color:0xc0272d}),.5,38.7,4.18); needle.name = 'needle';
    // The neck curls once on its way to the flask.
    const neck = [[.5,45.4,-1.4],[.5,48.2,-3],[.5,48.9,-6]]; for (let i=0;i<=10;i++) { const a = i/10*TAU; neck.push([.5+1.5*Math.sin(a),48.9-1.6+1.6*Math.cos(a),-6.5-i*.35]); } neck.push([.5,48.2,-11.8],[.5,45.8,-13.2],[.5,43.8,-13.2]); add(pack,tube(neck,.62,64),copper);
    const flask = lathe([[0,-4.3],[2.3,-4],[4,-2.2],[4.3,0],[3.7,2.1],[2,3.7],[1.25,4.6],[1.25,6]]); add(pack,flask,glass,...FLASK); add(pack,new T.TorusGeometry(1.35,.35,7,20).rotateX(Math.PI/2),brass,FLASK[0],FLASK[1]+5.9,FLASK[2]);
    const juice = new T.MeshStandardMaterial({color:0x46f0a8,emissive:0x1fd98c,emissiveIntensity:.9,roughness:.2}); add(pack,lathe([[0,-3.9],[2.1,-3.6],[3.6,-2],[3.9,-.1],[3.7,.9],[0,.9]]),juice,...FLASK).name = 'juice';
    const bubbles = new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xe6fff2}),14); bubbles.name = 'bubbles'; bubbles.frustumCulled = false; pack.add(bubbles);
    const steam = new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false}),26); steam.name = 'steam'; steam.frustumCulled = false; steam.count = 0; steam.setColorAt(0,new T.Color(1,1,1)); pack.add(steam);
    // Seven vials down one flank and six down the other, a rainbow from nose to tail.
    const vial = new T.CapsuleGeometry(.72,2.6,4,10), brew = new T.MeshStandardMaterial({vertexColors:true,roughness:.15,envMap:ringLight()}), cork = new T.CylinderGeometry(.6,.5,.8,8), corks = new T.MeshStandardMaterial({color:0xcfa06a,roughness:.9});
    for (const s of [-1,1]) { const belt = add(pack,new T.BoxGeometry(.5,1.5,15.5),hide,s*12.9+.3,28.6,-6); belt.rotation.z = s*.42; for (let i=0,n=s > 0 ? 7 : 6;i<n;i++) { const color = new T.Color().setHSL((s > 0 ? i : 7+i)/13,.95,.42), g = new T.Group(); g.position.set(s*13.5+.3,28.3,-12.4+i*2.15+(7-n)*1.07); g.rotation.z = s*.42; pack.add(g); const drop = vial.clone(); drop.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:drop.attributes.position.count},() => color.toArray()).flat(),3)); add(g,drop,brew); add(g,cork,corks,0,2.3,0); } }

    // Goggles pushed up between the ears.
    const goggles = new T.Group(), H = 38.7; goggles.scale.setScalar(.94); goggles.position.set(1.1,37.1,26.6);
    for (const side of [-1,1]) {
        const eye = new T.Group(); eye.position.set(side*.088*H,-.142*H,-.05*H); eye.rotation.set(-.58,side*.22,0); eye.scale.setScalar(H); goggles.add(eye);
        add(eye,new T.CylinderGeometry(.081,.086,.055,30).rotateX(Math.PI/2),hide); add(eye,new T.TorusGeometry(.068,.014,8,30),brass,0,0,.027); add(eye,new T.SphereGeometry(.063,22,14),lens,0,0,.022).scale.z = .36;
        const shine = add(eye,new T.TorusGeometry(.044,.005,5,14,1.1),new T.MeshBasicMaterial({color:0xeafff8}),0,0,.047); shine.rotation.z = 1; for (let i=0;i<6;i++) { const a = i/6*TAU; add(eye,new T.SphereGeometry(.007,6,5),brass,Math.cos(a)*.077,Math.sin(a)*.077,.03); }
        const path = [[.15,-.145,-.065],[.207,-.186,-.133],[.209,-.184,-.253],[.137,-.164,-.354],[0,-.158,-.399]].map(([x,y,z]) => [x*side*H,y*H,z*H]); add(goggles,tube(path,.62),hide);
    }
    add(goggles,tube([[-.026*H,-.13*H,-.033*H],[0,-.119*H,-.028*H],[.026*H,-.13*H,-.033*H]],.42,10),brass);
    // The cat wears this all day, so every material is one draw.
    for (const group of [pack,goggles]) { mergeParts(group); for (const m of group.children) if (m.isMesh && !m.isInstancedMesh) m.castShadow = m.material !== glass; }
    return {pack:whole,goggles};
}

/** A girth cut to the belly, so the saddle has something to hold on to. */
function girth(mesh,z) {
    const reach = new Float32Array(48), p = mesh.geometry.attributes.position, v = new T.Vector3(), at = [.3,19]; for (let i=0;i<p.count;i++) { v.fromBufferAttribute(p,i); if (Math.abs(v.z-z) > 1.8 || v.y < 6) continue; const x = v.x-at[0], y = v.y-at[1], k = Math.round((Math.atan2(y,x)/TAU+1)*48)%48; reach[k] = Math.max(reach[k],Math.hypot(x,y)); }
    const far = Array.from(reach,(r,i) => { let k = 0; while (!r && k < 12) { k++; r = Math.max(reach[(i+k)%48],reach[(i-k+48)%48]); } return r; }), ring = far.map((r,i) => { const a = i/48*TAU, q = (far[(i+47)%48]+r+far[(i+1)%48])/3+.45; return new T.Vector3(at[0]+Math.cos(a)*q,at[1]+Math.sin(a)*q,z); });
    const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ring,true),96,.55,6,true),new T.MeshStandardMaterial({color:0x4a2818,roughness:.8})); m.castShadow = true; return m;
}

export function alchemistKit(mesh) {
    parts ??= build(); const pack = parts.pack.clone(); pack.name = 'alchemist-kit'; pack.add(girth(mesh,-1),girth(mesh,-9));
    // Each cat boils its own brew.
    pack.traverse(o => { if (o.name === 'juice') o.material = o.material.clone(); });
    return worn(follow(mesh,pack,new T.Box3(new T.Vector3(-9,24,-15),new T.Vector3(9,40,3))),follow(mesh,parts.goggles.clone(),new T.Box3(new T.Vector3(-7,22,14),new T.Vector3(9,40,29))));
}

const pose = new T.Object3D(), tint = new T.Color();
/** Bubbles, steam and a slow change of colour. `inspect` counts the seconds since somebody asked to see it. */
export function animateAlchemy(model,time,inspect = -1) {
    const pack = model?.getObjectByName('alchemist-kit'); if (!pack) return;
    const [juice,bubbles,steam,needle] = ['juice','bubbles','steam','needle'].map(n => pack.getObjectByName(n)), boil = inspect < 0 ? 0 : T.MathUtils.smoothstep(inspect,.3,1.5)*(1-T.MathUtils.smoothstep(inspect,2.4,3.2)), blast = inspect-1.55;
    const hue = (.36+time*.045+boil*.6)%1; juice.material.color.setHSL(hue,.95,.4); juice.material.emissive.setHSL(hue,1,.36); juice.material.emissiveIntensity = .32+.12*Math.sin(time*3)+boil*.5; needle.rotation.z = -.9*Math.sin(time*.8)*.6-boil*1.6+.05*Math.sin(time*31);
    for (let i=0;i<bubbles.count;i++) { const u = (time*(.35+boil*.9)+i*.618)%1, a = i*2.4; pose.position.set(FLASK[0]+Math.cos(a)*2*(1-u*.6),FLASK[1]-3.2+u*(4.6+i%3*2.4),FLASK[2]+Math.sin(a)*2*(1-u*.6)); pose.scale.setScalar((.22+.12*(i%3))*Math.sin(u*Math.PI)); pose.rotation.set(0,0,0); pose.updateMatrix(); bubbles.setMatrixAt(i,pose.matrix); }
    bubbles.instanceMatrix.needsUpdate = true;
    // Small puffs from the vent, and one big coloured cough when it boils over.
    steam.count = 0; const put = (x,y,z,s,h) => { pose.position.set(x,y,z); pose.scale.setScalar(s); pose.rotation.set(time+s,s*3,0); pose.updateMatrix(); steam.setMatrixAt(steam.count,pose.matrix); steam.setColorAt(steam.count++,tint.setHSL(h%1,.75,.72)); };
    for (let i=0;i<5;i++) { const u = (time*.42+i*.2)%1; put(VENT[0]+Math.sin(time*1.3+i*2)*1.6*u,VENT[1]+1+u*9,VENT[2]-u*2.5,(.35+1.25*u)*Math.sin(Math.min(1,(1-u)*1.6)*Math.PI/2)*Math.min(1,u*8),hue+.08*i); }
    if (blast >= 0 && blast < .95) for (let i=0;i<20;i++) { const u = blast/.95, a = i*2.4, r = 13*(1-(1-u)**3)*(.6+.4*(i%3)/2); put(VENT[0]+Math.cos(a)*r,VENT[1]+3+Math.sin(i*1.7)*r*.5+u*7,VENT[2]+Math.sin(a)*r,2.3*(1-u)*(.6+.4*Math.sin(i*5)),i/20); }
    steam.instanceMatrix.needsUpdate = true; steam.instanceColor.needsUpdate = true;
}
