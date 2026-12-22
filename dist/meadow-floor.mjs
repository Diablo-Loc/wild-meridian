import * as T from './vendor/three.module.min.js';
import {WATER,roadX,smooth,fb} from './world.mjs';
import {bakeVergeAxis} from './road-verge.mjs';

// Lower valley type: damp western meadows and the dry, low-angle
// descent shoulders, stopping well before the exposed slopes or gravel.
export function meadowFloorWeight(x,y,z,slope){
 const dx=roadX(z)-x,d=Math.abs(dx);
 if(z<-425||z>635||d<5.9||y<WATER+.35)return 0;
 const bay=smooth(-420,-330,z)*(1-smooth(45,105,z))*
  smooth(6.0,8.8,dx)*(1-smooth(112,175,dx))*
  smooth(WATER+.55,WATER+1.30,y)*(1-smooth(47,85,y));
 const descent=smooth(105,165,z)*(1-smooth(515,620,z))*
  smooth(6.3,11.5,d)*(1-smooth(90,145,d))*
  smooth(WATER+2.8,WATER+7,y)*(1-smooth(137,180,y));
 return Math.max(bay,descent)*(1-smooth(.28,.72,slope))*(.78+.22*fb(x/13+3,z/17));
}
export const meadowMedian=Object.freeze([.3050,.2270,.0976]);
export const meadowMetres=2;
const strength=.91;
const neutralColor=new T.DataTexture(new Uint8Array([156,136,88,255]),1,1,T.RGBAFormat);
const neutralNormal=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1,T.RGBAFormat);
neutralColor.colorSpace=T.SRGBColorSpace;neutralColor.needsUpdate=true;neutralNormal.needsUpdate=true;
const color={value:neutralColor},normal={value:neutralNormal},ready={value:0};
let state=typeof document==='undefined'?'fallback':'idle',axis;
export const meadowFloorState=()=>state;
function load(){
 if(state!=='idle')return;
 state='loading';let loaded=0;
 for(const [file,target,srgb] of [['leafy-grass-color.webp',color,true],['leafy-grass-normal.webp',normal,false]]){
  new T.TextureLoader().load(new URL('./media/meadow/'+file,import.meta.url).href,tex=>{
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;tex.needsUpdate=true;target.value=tex;
   if(++loaded===2&&state==='loading'){state='ready';ready.value=strength;}
  },undefined,()=>{state='fallback';});
 }
}
export function applyMeadowFloor(material){
 load();
 if(!axis){
  const data=bakeVergeAxis();
  axis=new T.DataTexture(data,data.length/4,1,T.RGBAFormat);
  axis.minFilter=axis.magFilter=T.LinearFilter;axis.generateMipmaps=false;axis.needsUpdate=true;
 }
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmMeadowColor=color;shader.uniforms.wmMeadowNormal=normal;
  shader.uniforms.wmMeadowReady=ready;shader.uniforms.wmMeadowAxis={value:axis};
  shader.vertexShader='attribute float meadowCover;\nvarying float vMeadowCover;\nvarying vec3 vMeadowPoint;\n'+
   shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMeadowCover=meadowCover;vMeadowPoint=position;');
  shader.fragmentShader='uniform sampler2D wmMeadowColor;\nuniform sampler2D wmMeadowNormal;\nuniform sampler2D wmMeadowAxis;\nuniform float wmMeadowReady;\nvarying float vMeadowCover;\nvarying vec3 vMeadowPoint;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#ifdef USE_MAP\n    float wmGroundLuma', 'float wmMeadowMix=0.;\n   #ifdef USE_MAP\n    float wmGroundLuma')
   .replace('diffuseColor.rgb *= wmGroundFactor;',`
    if(wmMeadowReady>0.&&vMeadowCover>.001&&vMeadowPoint.z>-425.&&vMeadowPoint.z<635.){
     // Exact road centre reconstruction on the drawn surface; coarse vertex
     // cover cannot spill across the paved or compacted gravel shoulder.
     float axisRow=(vMeadowPoint.z+425.)/5.;
     vec2 code=texture2D(wmMeadowAxis,vec2((axisRow+.5)/213.,.5)).rg;
     float center=-640.+dot(code,vec2(256.,1.))*(255.*400./65535.);
     float d=abs(vMeadowPoint.x-center);
     wmMeadowMix=wmMeadowReady*clamp(vMeadowCover,0.,1.)*
       smoothstep(5.8,8.6,d)*smoothstep(${(WATER+.42).toFixed(2)},${(WATER+1.20).toFixed(2)},vMeadowPoint.y);
    }
    // Real foliage and litter are calibrated per channel, not multiplied
    // as another full albedo. Meadow chroma is temperate, not fluorescent.
    vec3 turf=texture2D(wmMeadowColor,vMeadowPoint.xz/2.).rgb;
    vec3 turfRatio=clamp(turf/vec3(${meadowMedian.join(',')}),vec3(.50),vec3(1.65));
    vec3 grassTone=turfRatio*vec3(.87,1.16,.65);
    diffuseColor.rgb*=mix(vec3(wmGroundFactor),grassTone,wmMeadowMix);
   `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;',`
   mapN.xy*=normalScale;
   vec3 meadowN=texture2D(wmMeadowNormal,vMeadowPoint.xz/2.).xyz*2.-1.;
   meadowN.xy*=.53;
   mapN=mix(mapN,meadowN,wmMeadowMix);`));
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.96,wmMeadowMix);`);
 };
 material.customProgramCacheKey=()=>key+':meadow-photo-v1';return material;
}
