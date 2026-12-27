import * as T from 'three';

/** Gold for an easy one, blue for a scout, red for one that bites back. */
const COLORS={dumb:0xffc93c,scout:0x4fb8ff,pouncer:0xff4a2e,golden:0xfff0a0};
/** The crisp line and the soft light around it: width in pixels at a height of 720, strength and brightness. */
const LAYERS=[[10,.2],[6,.34],[2.6,1]];
const size=new T.Vector2();

/**
 * A glowing outline around a rat or a dog, also through grass and bushes. The animal is first stamped into the stencil without being
 * drawn. Then the same shape is drawn a little fatter wherever there is no stamp, so only the rim is left.
 */
export function createRatGlow(){
    const stamp=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false,transparent:true,side:T.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:T.AlwaysStencilFunc,stencilWriteMask:1,stencilZPass:T.ReplaceStencilOp,stencilZFail:T.ReplaceStencilOp});
    const rims=new Map(),shape=who=>who.ratModel??who.model;
    /** Every layer has a bit of its own in the stencil, so no pixel is lit twice where legs and tail overlap. */
    function rimMaterial(width,layer){
        const bit=2<<layer;
        const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:false,fog:false,side:T.DoubleSide,blending:T.AdditiveBlending,stencilWrite:true,stencilRef:0,stencilFunc:T.EqualStencilFunc,stencilFuncMask:1|bit,stencilWriteMask:bit,stencilZPass:T.InvertStencilOp});
        const uniform={value:new T.Vector2()};
        m.userData.rim=uniform;m.userData.width=width;
        m.onBeforeCompile=shader=>{
            shader.uniforms.rim=uniform;
            shader.vertexShader='uniform vec2 rim;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
                #ifndef USE_SKINNING
                    vec3 objectNormal=normal;
                #endif
                // Fatter by the same number of pixels, near or far.
                vec2 away=(projectionMatrix*vec4(normalMatrix*objectNormal,0.)).xy;
                gl_Position.xy+=normalize(away+vec2(1e-5))*rim*gl_Position.w;`);
        };
        m.customProgramCacheKey=()=>'rat-rim';
        return m;
    }
    /** The extra shapes of one rat, made the first time it glows. */
    function dress(rat){
        const model=shape(rat),parts=[],materials=LAYERS.map(([width],i)=>rimMaterial(width,i)),meshes=[];
        model.traverse(o=>{if(o.isMesh&&!o.userData.glow)meshes.push(o);});
        for(const mesh of meshes)for(const [i,material] of [stamp,...materials].entries()){
            const twin=mesh.isSkinnedMesh?new T.SkinnedMesh(mesh.geometry,material):new T.Mesh(mesh.geometry,material);
            if(mesh.isSkinnedMesh)twin.bind(mesh.skeleton,mesh.bindMatrix);
            twin.morphTargetInfluences=mesh.morphTargetInfluences;twin.morphTargetDictionary=mesh.morphTargetDictionary;
            twin.position.copy(mesh.position);twin.quaternion.copy(mesh.quaternion);twin.scale.copy(mesh.scale);
            // Every stamp comes before every rim, so rats next to each other share one outline.
            twin.renderOrder=i?21+i:20;twin.frustumCulled=false;twin.castShadow=twin.receiveShadow=false;twin.userData.glow=true;twin.raycast=()=>{};
            mesh.parent.add(twin);parts.push(twin);
        }
        const glow={model,parts,materials};
        rims.set(rat,glow);
        return glow;
    }
    function strip(rat){const glow=rims.get(rat);if(!glow)return;for(const p of glow.parts)p.removeFromParent();for(const m of glow.materials)m.dispose();rims.delete(rat);}
    return {
        /** `list` holds [who, strength from 0 to 1, colour]. Rats have colours of their own. Everybody else goes dark. */
        update(list,renderer){
            const shown=new Set();
            renderer.getSize(size);
            const px=2/Math.max(1,size.y)*Math.max(.8,size.y/720),aspect=size.x/Math.max(1,size.y);
            for(const [rat,strength,color] of list){
                if(!shape(rat)||strength<=.02)continue;
                let glow=rims.get(rat);
                if(glow&&glow.model!==shape(rat)){strip(rat);glow=null;}
                glow??=dress(rat);shown.add(rat);
                glow.materials.forEach((m,i)=>{m.color.set(color??COLORS[rat.golden?'golden':rat.kind]??COLORS.dumb);m.opacity=LAYERS[i][1]*strength;m.userData.rim.value.set(LAYERS[i][0]*px/aspect,LAYERS[i][0]*px);});
                for(const p of glow.parts)p.visible=true;
            }
            for(const [rat,glow] of rims)if(!shown.has(rat)){if(rat.isConsumed||!shape(rat))strip(rat);else for(const p of glow.parts)p.visible=false;}
        },
        clear(){for(const rat of [...rims.keys()])strip(rat);}
    };
}
