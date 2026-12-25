import * as T from 'three';

const SIZE = 160;
/** Frames in the strip: two resting, four talking, then scared and holding his breath. */
export const FACES = {'':[0,1],talk:[2,3,4,5],scared:[6],hush:[7]};
const POSES = [
    {pose:'stand'},{pose:'stand',turn:.25},
    {pose:'explain',talk:1,at:.4},{pose:'explain',talk:1,at:1.31,turn:.12},{pose:'explain',talk:1,at:2.17,turn:-.12},{pose:'explain',talk:1,at:3.05},
    {pose:'alarm',wide:1},{pose:'hush',held:1}
];

/** Paints Pawl's face once, in a few expressions, and gives the model back. The result is one row of square pictures. */
export function pawlPortrait(rider) {
    const strip = document.createElement('canvas');
    strip.width = SIZE*POSES.length; strip.height = SIZE;
    if (!rider.ready) return strip;
    const {group} = rider, home = group.parent, was = {position:group.position.clone(),rotation:group.rotation.clone(),pose:rider.pose,talk:rider.talk,held:rider.held,wide:rider.wide,step:rider.step};
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(24,1,.01,10), ctx = strip.getContext('2d');
    scene.add(new T.HemisphereLight(0xe8fff4,0x4a5c54,2.3));
    const key = new T.DirectionalLight(0xfff1dc,3.6), rim = new T.DirectionalLight(0x7fffd8,1.6);
    key.position.set(.8,1.4,2); rim.position.set(-1.6,.7,-.8);
    scene.add(key,rim,group);
    const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.setSize(SIZE,SIZE,false);
    renderer.outputColorSpace = T.SRGBColorSpace;
    group.position.set(0,0,0); rider.step = 0; rider.fade(1);
    const head = new T.Vector3();
    POSES.forEach(({pose,talk = 0,held = 0,wide = 0,turn = 0,at = 0},i) => {
        Object.assign(rider,{pose,talk,held,wide});
        group.rotation.set(0,turn,0);
        for (let n=0;n<14;n++) rider.update(1/30,at+n/300,n < 2);
        group.updateMatrixWorld(true);
        rider.bones.head.getWorldPosition(head);
        camera.position.set(head.x+.05,head.y+.05,head.z+.52);
        camera.lookAt(head.x,head.y+.035,head.z);
        renderer.render(scene,camera);
        ctx.drawImage(renderer.domElement,i*SIZE,0,SIZE,SIZE);
    });
    renderer.dispose(); renderer.forceContextLoss();
    Object.assign(rider,{pose:was.pose,talk:was.talk,held:was.held,wide:was.wide,step:was.step});
    group.position.copy(was.position); group.rotation.copy(was.rotation);
    group.removeFromParent(); home?.add(group);
    return strip;
}
