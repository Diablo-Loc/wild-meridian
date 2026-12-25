// World-fixed branch footprints. Boles and limbs keep their authored mesh;
// in-plane UV coordinates stay continuous over each trimmed fan.
import * as T from './vendor/three.module.min.js';
import {footprints} from './needle-footprints.mjs';
export function clusterMesh(g,species){
 const data=footprints[species];if(!data)return null;
 const hull=Uint8Array.from(atob(data[0]),c=>c.charCodeAt(0)),solid=Uint8Array.from(atob(data[1]),c=>c.charCodeAt(0));
 const {position,uv,normal,wmPart}=g.attributes,index=g.index.array;let b=0;while(b<index.length&&wmPart.getX(index[b])<2)b++;
 if(b===index.length||(index.length-b)%6||solid.length!==index[b])return null;
 const ps=Array.from(position.array.slice(0,solid.length*3)),ns=Array.from(normal.array.slice(0,solid.length*3)),us=Array.from(uv.array.slice(0,solid.length*2)),parts=Array.from(wmPart.array.slice(0,solid.length)),sky=Array.from(solid),inds=Array.from(index.slice(0,b));
 let off=0;
 for(let j=b;j<index.length;j+=6){
  const a=index[j],s=index[j+1],t=index[j+5],base=ps.length/3,N=hull[off++];
  if(N<3||N>8||off+3*N>hull.length||index[j+3]!==a||index[j+4]!==index[j+2])return null;
  for(let k=0;k<N;k++){const x=hull[off++]/255,y=hull[off++]/255;sky.push(hull[off++]);parts.push(2);
   for(const [src,n,out]of [[position.array,3,ps],[uv.array,2,us]])for(let m=0;m<n;m++)out.push(src[a*n+m]+(src[s*n+m]-src[a*n+m])*x+(src[t*n+m]-src[a*n+m])*y);
   ns.push(...normal.array.subarray(a*3,a*3+3));if(k>1)inds.push(base,base+k-1,base+k);
  }
 }
 if(off!==hull.length)return null;const geo=new T.BufferGeometry();for(const [k,V,attr,sz]of [['position',ps,T.Float32BufferAttribute,3],['normal',ns,T.Float32BufferAttribute,3],['uv',us,T.Float32BufferAttribute,2],['wmPart',parts,T.Uint8BufferAttribute,1]])geo.setAttribute(k,new attr(V,sz));geo.setAttribute('wmOpenSky',new T.Uint8BufferAttribute(sky,1,true));geo.setIndex(inds);geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
}
export function clusterMaterial(bark,trunk,needles,species='fir'){
 const mat=new T.MeshLambertMaterial({name:'Projected needle clusters with sky exposure',map:bark,side:T.DoubleSide,alphaTest:.29,alphaToCoverage:true});
 // Multisample coverage consumes the shader alpha, but the Three.js drawing
 // buffer may itself have an alpha channel even for alpha:false. Replace RGB
 // per covered sample and retain destination alpha, not page transparency.
 mat.blending=T.CustomBlending;mat.blendSrc=T.OneFactor;mat.blendDst=T.ZeroFactor;
 mat.blendSrcAlpha=T.ZeroFactor;mat.blendDstAlpha=T.OneFactor;
 mat.onBeforeCompile=(sh,renderer)=>{
  const msaa=!!renderer?.getContext?.().getContextAttributes()?.antialias;
  sh.uniforms.wmLeafTint={value:new T.Vector3(...(species==='fir'?[.76,1.16,1.10]:[.96,1.16,.89]))};sh.uniforms.wmTrunk={value:trunk};sh.uniforms.wmNeedles={value:needles};
  sh.vertexShader='attribute float wmPart,wmOpenSky;varying float vWmPart;varying vec3 vWmIrradiance;\n'+sh.vertexShader
   .replace('#include <common>','#include <common>\n#include <lights_pars_begin>')
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    vWmPart=wmPart;
    if(wmPart>1.5){
     vec3 envelope=normalize(vec3(position.x,.040+.09*wmOpenSky,position.z));
     objectNormal=normalize(objectNormal*.28+envelope*.72);
    }`)
   .replace('#include <project_vertex>',`#include <project_vertex>
    vec3 n=normalize(transformedNormal);bool leaf=wmPart>1.5;float openSky=wmOpenSky;
    vec3 sky=ambientLightColor;
    #ifdef USE_LIGHT_PROBES
     sky+=max(vec3(0.),getLightProbeIrradiance(lightProbe,n));
    #endif
    #if NUM_HEMI_LIGHTS>0
     sky+=getHemisphereLightIrradiance(hemisphereLights[0],n);
    #endif
    vec3 direct=vec3(0.);
    #if NUM_DIR_LIGHTS>0
     float nl=dot(n,directionalLights[0].direction);
     float forward=pow(clamp(dot(normalize(mvPosition.xyz),directionalLights[0].direction),0.,1.),4.);
     float transmission=forward*mix(.09,1.24,openSky*openSky)*(1.-smoothstep(.05,.86,nl));
     direct=directionalLights[0].color*(leaf?(vec3(max(0.,nl)*.9+.15*max(0.,-nl)+.065)+vec3(1.07,1.18,.65)*transmission):vec3(max(0.,nl)));
    #endif
    vWmIrradiance=(sky*mix(leaf?.66:.78,leaf?1.34:1.09,openSky)+direct*mix(leaf?.52:.68,1.18,openSky))*RECIPROCAL_PI;
   `);
  sh.fragmentShader=(msaa?'#define WM_NEEDLE_COVERAGE\n':'')+`uniform vec3 diffuse;uniform float opacity;uniform vec3 wmLeafTint; uniform sampler2D wmTrunk,wmNeedles;
   varying float vWmPart;varying vec3 vWmIrradiance;
   #include <common>
   #include <color_pars_fragment>
   #include <uv_pars_fragment>
   #include <map_pars_fragment>
   #include <alphatest_pars_fragment>
   #include <fog_pars_fragment>
   #include <logdepthbuf_pars_fragment>
   #include <clipping_planes_pars_fragment>
   void main(){
    #include <clipping_planes_fragment>
    #include <logdepthbuf_fragment>
    vec4 diffuseColor=vec4(diffuse,opacity);
    diffuseColor*=vWmPart<.5?texture2D(map,vMapUv):vWmPart<1.5?texture2D(wmTrunk,vMapUv):texture2D(wmNeedles,vMapUv)*vec4(wmLeafTint,1.);
    // An opaque Three.js surface normally replaces all surviving alpha with
    // 1. Preserve only the needle-edge MSAA sample mask, never blending layers.
    #ifdef WM_NEEDLE_COVERAGE
     if(vWmPart>1.5){
      float edge=clamp(.55*fwidth(diffuseColor.a),.025,.19);
      diffuseColor.a=smoothstep(alphaTest-edge,alphaTest+edge,diffuseColor.a);
      if(diffuseColor.a<.015)discard;
     }else{diffuseColor.a=1.;}
    #else
     #include <alphatest_fragment>
     diffuseColor.a=1.;
    #endif
    #include <color_fragment>
    vec3 outgoingLight=diffuseColor.rgb*vWmIrradiance;
    gl_FragColor=vec4(outgoingLight,diffuseColor.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
   }`;
 };mat.customProgramCacheKey=()=>'wm-needle-cluster-diffuse-1';return mat;
}
