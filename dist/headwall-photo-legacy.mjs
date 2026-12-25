import * as T from './vendor/three.module.min.js';
import {dolomiteColorWeight,smooth} from './world.mjs';

// Only exposed eastern headwall facets. No footprint can cross the lake
// or road. The authored limestone albedo stays underneath this variation.
export function headwallPhotoWeight(x,y,z,slope,exposure=dolomiteColorWeight(x,y,z,slope)){
 return smooth(.055,.58,exposure)*smooth(95,180,y)*(.34+.66*smooth(.26,1.18,slope));
}
export const headwallPhotoScales=Object.freeze({strata:[132,91],fracture:[51,54],fine:[1.8,1.8]});
const neutral=new T.DataTexture(new Uint8Array([128,128,128,128]),1,1,T.RGBAFormat);
neutral.needsUpdate=true;
const packed={value:neutral},ready={value:0};
let state=typeof document==='undefined'?'fallback':'idle';
export const headwallPhotoState=()=>state;
function load(){
 if(state!=='idle')return;
 state='loading';
 new T.TextureLoader().load(new URL('./media/headwall/cliff-photo.png',import.meta.url).href,tex=>{
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;
  packed.value=tex;ready.value=1;state='ready';
 },undefined,()=>{state='fallback';});
}
export function photoFactor(a,b,c){
 return Math.max(.52,Math.min(1.45,1+1.8*(a-.5)+.82*(b-.5)+.22*(c-.5)));
}
export function applyHeadwallPhoto(material){
 load();
 const before=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.uniforms.wmHeadwallPhoto=packed;shader.uniforms.wmHeadwallReady=ready;
  shader.vertexShader='attribute float headwallPhotoCover;\nvarying float vHeadwallPhotoCover;\nvarying vec3 vHeadwallPoint;\nvarying vec3 vHeadwallNormal;\n'+
   shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHeadwallPhotoCover=headwallPhotoCover;vHeadwallPoint=position;vHeadwallNormal=normal;');
  shader.fragmentShader='uniform sampler2D wmHeadwallPhoto;\nuniform float wmHeadwallReady;\nvarying float vHeadwallPhotoCover;\nvarying vec3 vHeadwallPoint;\nvarying vec3 vHeadwallNormal;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float wmRockMix=0.;
   vec2 wmRockNormal=vec2(0.);
   vec3 wmRockSurface=normalize(vHeadwallNormal);
   if(wmHeadwallReady>.5&&vHeadwallPhotoCover>.002&&vHeadwallPoint.x>940.&&vHeadwallPoint.y>85.){
    // Following tilted beds rather than horizontally flattening the wall.
    vec3 p=vHeadwallPoint;
    float bed=p.y+.085*p.z-.092*p.x+14.*sin(p.z*.009+p.x*.003)+9.*sin(p.z*.018+p.y*.007);
    float warp=22.*sin(p.z*.013+p.y*.011)+11.*sin(p.z*.031-p.x*.017);
    vec2 broadUV=vec2(p.z+warp,bed+4.*sin(p.z/72.))/vec2(132.,91.);
    vec2 fractureUV=vec2(p.z*.94+p.x*.26+warp*.18,bed+warp*.42)/vec2(51.,54.)+vec2(.27,.13);
    vec4 broad=texture2D(wmHeadwallPhoto,broadUV);
    float fracture=texture2D(wmHeadwallPhoto,fractureUV).g;
    vec4 fineRock=texture2D(wmHeadwallPhoto,vec2(p.z,bed)/1.8);
    float factor=clamp(1.+1.8*(broad.r-.5)+.82*(fracture-.5)+.22*(fineRock.r-.5),.52,1.45);
    wmRockMix=clamp(vHeadwallPhotoCover,0.,1.)*smoothstep(.10,.58,abs(wmRockSurface.x))*.94;
    diffuseColor.rgb*=mix(1.,factor,wmRockMix);
    wmRockNormal=(broad.ba*2.-1.)*.24+(fineRock.ba*2.-1.)*.17;
   }`);
  // Project actual photo-derived GL normals onto the local cliff frame.
  // Preserve the original terrain normal and existing material hooks.
  shader.fragmentShader=shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmRockMix>.002){
    vec3 tr=normalize(vec3(0.,0.,1.)-wmRockSurface*wmRockSurface.z);
    vec3 bi=normalize(cross(wmRockSurface,tr));
    normal=normalize(normal+wmRockMix*(mat3(viewMatrix)*(tr*wmRockNormal.x+bi*wmRockNormal.y)));
   }
   #include <clearcoat_normal_fragment_begin>`);
 };
 material.customProgramCacheKey=()=>key+':headwall-photo-v1';
 return material;
}
