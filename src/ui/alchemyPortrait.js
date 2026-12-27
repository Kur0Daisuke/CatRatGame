import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {applyEquippedHat} from '../game/catHats.js';
import {animateAlchemy} from '../game/alchemist.js';

/** Independent of the arena camera and the cat's currently equipped costume. */
export async function alchemyPortrait(canvas,model,wear='alchemist') {
    const cat=clone(model);
    cat.visible=true;
    cat.position.set(0,0,0);cat.rotation.set(0,0,0);
    cat.getObjectByName('cat-hat')?.removeFromParent();
    const box=new T.Box3().setFromObject(cat,true);
    const h=box.max.y-box.min.y;
    const pivot=new T.Group();
    pivot.add(cat);
    cat.position.set(-(box.min.x+box.max.x)/2,-box.min.y-h*.5,-box.max.z+h*.36);
    pivot.scale.setScalar(.8/h);
    await applyEquippedHat(cat,{wear,roll:false});
    const kit=cat.getObjectByName('cat-hat');
    if(!kit)throw Error('Missing Alchemist kit');
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-.66,.66,.66,-.66,.01,20);
    camera.position.set(0,.75,4);camera.lookAt(0,.1,0);
    const key=new T.DirectionalLight(0xffedd2,2.25),rim=new T.DirectionalLight(0xffb454,3);
    key.position.set(-2,4,4);rim.position.set(2,1,-2);
    scene.add(pivot,key,rim,new T.HemisphereLight(0xfffaff,0xe0b9a6,1.65));
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    renderer.setSize(512,512,false);
    return {
        draw(time,reveal=1){
            pivot.rotation.y=.35+.105*Math.sin(time*1.6);
            pivot.position.x=.09;
            kit.visible=reveal>0;

            animateAlchemy(cat,time);
            renderer.render(scene,camera);
        },
        dispose(){
            renderer.dispose();
            renderer.forceContextLoss();
        }
    };
}
