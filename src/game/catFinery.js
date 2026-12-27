import * as THREE from 'three';
import {ringLight} from './ringLight.js';

// Coats with a pattern. `vCoat` runs over the standing cat: x left to right, y paws to ears, z tail to nose.
const PATTERN = {
    tuxedo:`float bib=smoothstep(.60,.70,vCoat.z+wob*.05)*(1.-smoothstep(.50,.62,vCoat.y+wob*.03))*(1.-smoothstep(.17,.27,abs(vCoat.x-.5)));
        float socks=1.-smoothstep(.09,.13,vCoat.y+wob*.02);
        float muzzle=smoothstep(.90,.95,vCoat.z)*(1.-smoothstep(.70,.77,vCoat.y));
        diffuseColor.rgb=mix(vec3(.007,.006,.01)+fur*.022,vec3(.82,.79,.74)*(.72+fur*.75),clamp(bib+socks+muzzle,0.,1.));
        diffuseColor.rgb=mix(diffuseColor.rgb,skin*mix(vec3(.55),vec3(2.6,2.5,2.4),muzzle),face);`,
    tiger:`float belly=(1.-smoothstep(.22,.36,vCoat.y))*(1.-smoothstep(.12,.3,abs(vCoat.x-.5)));
        float wave=sin(vCoat.z*62.+sin(vCoat.y*13.)*1.3+abs(vCoat.x-.5)*9.+wob*1.5);
        float stripes=smoothstep(.38,.62,wave)*smoothstep(.12,.3,vCoat.y);
        vec3 coat=mix(vec3(.83,.29,.045)*(.55+fur*1.5),vec3(.85,.78,.66)*(.7+fur*.8),belly);
        diffuseColor.rgb=mix(coat,vec3(.022,.014,.011),stripes*(1.-belly*.7));
        diffuseColor.rgb=mix(diffuseColor.rgb,skin*vec3(3.4,1.65,.62),face);`,
    camo:`vec3 q=vCoat*vec3(7.,8.,13.);
        float blot=sin(q.x+sin(q.z*.9)*1.6)+sin(q.y*1.1+q.z*.8+1.7)+sin(q.z*1.3-q.x*.7)+wob*.22;
        float spots=sin(q.x*1.3-q.y*.8+4.)+sin(q.z*1.1+q.y*1.2)+sin(q.x*.6+q.z*.7+2.)+wob*.22;
        vec3 cloth=vec3(.235,.225,.085);
        cloth=mix(cloth,vec3(.065,.095,.03),smoothstep(.42,.5,blot));
        cloth=mix(cloth,vec3(.38,.27,.125),smoothstep(.78,.86,spots));
        cloth=mix(cloth,vec3(.022,.024,.014),smoothstep(1.3,1.38,blot-spots));
        diffuseColor.rgb=mix(cloth*(.62+fur*1.1),skin*vec3(1.7,1.5,1.),face);`,
    checkered:`vec3 q=floor(vCoat*vec3(4.,5.,10.)+.001);
        float check=mod(q.x+q.y+q.z,2.);
        vec3 cloth=mix(vec3(.018,.017,.02),vec3(.84,.81,.75),check);
        float belt=smoothstep(.47,.49,vCoat.z)*(1.-smoothstep(.55,.57,vCoat.z));
        cloth=mix(cloth,vec3(.72,.07,.04),belt);
        diffuseColor.rgb=mix(cloth*(.6+fur*1.1),skin*vec3(1.7,1.6,1.5),face);`,
    moonstone:`float veil=.5+.5*sin(vCoat.z*9.+vCoat.y*6.+wob*.5);
        float pale=(1.-smoothstep(.2,.42,vCoat.y))*(1.-smoothstep(.12,.32,abs(vCoat.x-.5)));
        diffuseColor.rgb=mix(mix(vec3(.42,.52,.68),vec3(.66,.70,.80),veil),vec3(.86,.89,.95),pale)*(.46+fur*2.1);
        diffuseColor.rgb=mix(diffuseColor.rgb,skin*vec3(2.1,2.5,3.1),face*.8);`,
    gold:`diffuseColor.rgb=vec3(1.,.63,.16)*(.72+fur*.9);`
};

/** How dark the yard is. Moonstone gives back a little of the moon it has collected. */
export const moonGlow={value:0};

/** Dresses a freshly loaded cat in one of Slick's coats. */
export function wearFinery(scene, id) {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3(), p = new THREE.Vector3(), meshes = [];
    scene.traverse(o => { if (o.isMesh) meshes.push(o); });
    const each = (mesh, act) => { const {position} = mesh.geometry.attributes; for (let i=0;i<position.count;i++) act(p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld),i); };
    for (const mesh of meshes) each(mesh,v => box.expandByPoint(v));
    const size = box.getSize(new THREE.Vector3());
    for (const mesh of meshes) {
        const data = new Float32Array(mesh.geometry.attributes.position.count*3);
        each(mesh,(v,i) => { v.sub(box.min).divide(size).toArray(data,i*3); });
        mesh.geometry.setAttribute('coat',new THREE.BufferAttribute(data,3));
        const dress = material => {
            const m = material.clone();
            if (id === 'gold') Object.assign(m,{metalness:.86,roughness:.3,metalnessMap:null,roughnessMap:null,envMap:ringLight(),envMapIntensity:1.9});
            m.onBeforeCompile = shader => {
                shader.vertexShader = 'attribute vec3 coat;varying vec3 vCoat;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCoat=coat;');
                shader.fragmentShader = 'varying vec3 vCoat;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float fur=dot(diffuseColor.rgb,vec3(.3,.5,.2));
        float wob=sin(vCoat.x*41.+vCoat.y*23.)*.5+sin(vCoat.z*57.-vCoat.y*31.)*.5;
        // The face keeps the cat's own eyes and markings.
        vec3 skin=diffuseColor.rgb;
        float face=smoothstep(.85,.91,vCoat.z)*smoothstep(.52,.6,vCoat.y);
        ${PATTERN[id]}`);
                if (id !== 'moonstone') return;
                shader.uniforms.moonGlow = moonGlow;
                shader.fragmentShader = 'uniform float moonGlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float edge=1.-saturate(dot(normalize(vViewPosition),normal));
        totalEmissiveRadiance+=vec3(.22,.46,1.)*(edge*edge*(.16+.75*moonGlow)+.035*moonGlow);`);
            };
            m.customProgramCacheKey = () => 'finery-'+id;
            return m;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(dress) : dress(mesh.material);
    }
}
