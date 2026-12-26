import {headwallSurveyEnabled} from './headwall-feature.mjs';
const stone=await import('./massif-stone.mjs').catch(()=>null),stoneMode={value:0};
const legacy=headwallSurveyEnabled?null:await import('./headwall-photo-legacy.mjs');
import * as T from './vendor/three.module.min.js';
import {dolomiteColorWeight,smooth} from './world.mjs';

// Only exposed eastern headwall facets. No footprint can cross the lake
// or road. The authored limestone albedo stays underneath this variation.
export function headwallPhotoWeight(x,y,z,slope,exposure=dolomiteColorWeight(x,y,z,slope)){
 if(!headwallSurveyEnabled)return legacy.headwallPhotoWeight(x,y,z,slope,exposure);
 return smooth(.055,.58,exposure)*smooth(95,180,y)*(.34+.66*smooth(.26,1.18,slope));
}
export const headwallPhotoScales=headwallSurveyEnabled?Object.freeze({fracture:[42,37]}):legacy.headwallPhotoScales;
const neutral=headwallSurveyEnabled?new T.DataTexture(new Uint8Array([128,128,128,128]),1,1,T.RGBAFormat):null;
if(neutral)neutral.needsUpdate=true;
const packed={value:neutral},ready={value:0},surveyReady={value:0};
let state=typeof document==='undefined'?'fallback':'idle';
export const headwallPhotoState=()=>headwallSurveyEnabled?state:legacy.headwallPhotoState();
let surveyState=typeof document==='undefined'?'fallback':'idle';
export const headwallSurveyState=()=>headwallSurveyEnabled?surveyState:'fallback';
function loadSurvey(){
 if(surveyState!=='idle')return;surveyState='loading';
 new T.TextureLoader().load(new URL('./media/headwall-survey/facets.webp',import.meta.url).href,tex=>{
  tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.colorSpace=T.NoColorSpace;tex.anisotropy=2;tex.needsUpdate=true;packed.value=tex;surveyReady.value=1;surveyState='ready';
  stone?.stoneMaps().then(pair=>{if(pair){packed.value=pair.near;stoneMode.value=1;}});
 },undefined,()=>{surveyState='fallback';});
}
function load(){
 if(state!=='idle')return;
 state='loading';
 new T.TextureLoader().load(new URL('./media/headwall/cliff-photo.png',import.meta.url).href,tex=>{
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;
  if(!surveyReady.value)packed.value=tex;ready.value=1;state='ready';
 },undefined,()=>{state='fallback';});
}
export function photoFactor(a,b,c){
 if(!headwallSurveyEnabled)return legacy.photoFactor(a,b,c);
 return Math.max(.67,Math.min(1.32,1+.56*(a-.5)+.92*(b-.5)));
}
export function applyHeadwallPhoto(material){
 if(!headwallSurveyEnabled)return legacy.applyHeadwallPhoto(material);
 load();loadSurvey();
 const before=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.uniforms.wmHeadwallPhoto=packed;shader.uniforms.wmHeadwallReady=ready;shader.uniforms.wmSurveyFaceReady=surveyReady;
  shader.vertexShader='attribute float headwallPhotoCover;\nvarying float vHeadwallPhotoCover;\nvarying vec3 vHeadwallPoint;\nvarying vec3 vHeadwallNormal;\n'+
   shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHeadwallPhotoCover=headwallPhotoCover;vHeadwallPoint=position;vHeadwallNormal=normal;');
  shader.fragmentShader='uniform sampler2D wmHeadwallPhoto;\nuniform float wmHeadwallReady;\nuniform float wmSurveyFaceReady;\nvarying float vHeadwallPhotoCover;\nvarying vec3 vHeadwallPoint;\nvarying vec3 vHeadwallNormal;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float wmRockMix=0.,wmSurveyMix=0.;
   vec2 wmRockNormal=vec2(0.);
   vec3 wmRockSurface=normalize(vHeadwallNormal),wmSurveyNormal=wmRockSurface;
   if((wmHeadwallReady>.5||wmSurveyFaceReady>.5)&&vHeadwallPhotoCover>.002&&vHeadwallPoint.x>940.&&vHeadwallPoint.y>85.){
    vec3 p=vHeadwallPoint;
    // A single mineral palette over the entire exposed rock and talus,
    // including the old shoulder. The DEM texture changes reflectance and
    // normals, not the underlying rock hue at its transition.
    float face=smoothstep(.19,.68,1.-abs(wmRockSurface.y));
    vec3 rockTone=mix(vec3(.303,.286,.250),vec3(.411,.385,.345),face);
    float rockWeight=clamp(vHeadwallPhotoCover*1.42,0.,1.)*smoothstep(105.,190.,p.y);
    // Real non-repeating headwall facets, in surveyed world coordinates.
    float m=smoothstep(1200.,1360.,p.x)*(1.-smoothstep(1840.,2100.,p.x))
     *smoothstep(-1360.,-1100.,p.z)*(1.-smoothstep(350.,610.,p.z))
     *smoothstep(166.,265.,p.y);
    if(wmSurveyFaceReady>.5&&m>.002){
     vec2 uv=vec2((p.x-1160.)/990.,1.-(p.z+1410.)/2070.);
     vec3 f=texture2D(wmHeadwallPhoto,vec2(uv.x*.5,uv.y)).rgb;
     vec2 oct=f.gb*2.-1.;
     wmSurveyNormal=normalize(vec3(oct.x,max(.002,1.-abs(oct.x)-abs(oct.y)),oct.y));
     wmSurveyMix=m*clamp(.37+.8*vHeadwallPhotoCover,0.,1.);
     float reflectance=mix(1.,.48+.98*f.r,smoothstep(.01,.36,m));
     diffuseColor.rgb=mix(diffuseColor.rgb,rockTone*reflectance,rockWeight*.89);
    }else if(wmHeadwallReady>.5){
     // Existing Poly Haven fallback, also used by the unaltered periphery.
     // Exactly one texture sample per active path.
     float bed=p.y+.069*p.z-.083*p.x;
     float warp=5.*sin(p.z*.033+p.y*.024)+2.5*sin(p.z*.072-p.x*.038);
     vec2 uv=vec2(p.z+.21*p.x+warp,bed+.38*warp)/vec2(42.,37.);
     if(wmSurveyFaceReady>.5)uv=vec2(.625,.375)+fract(uv)*.25;
     vec4 rockDetail=texture2D(wmHeadwallPhoto,uv);
     float factor=clamp(1.+.56*(rockDetail.r-.5)+.92*(rockDetail.g-.5),.67,1.32);
     wmRockMix=clamp(vHeadwallPhotoCover,0.,1.)*smoothstep(.10,.58,abs(wmRockSurface.x))*.92;
     diffuseColor.rgb=mix(diffuseColor.rgb,rockTone*mix(1.,factor,.64),rockWeight*.89);
     wmRockNormal=(rockDetail.ba*2.-1.)*.13;
    }
   }`);
  // Project actual photo-derived GL normals onto the local cliff frame.
  // Preserve the original terrain normal and existing material hooks.
  shader.fragmentShader=shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmSurveyMix>.002){
    // Survey gradients are stored in world space, not painted highlights.
    normal=normalize(mix(normal,mat3(viewMatrix)*wmSurveyNormal,wmSurveyMix*.68));
   }else if(wmRockMix>.002){
    vec3 tr=normalize(vec3(0.,0.,1.)-wmRockSurface*wmRockSurface.z);
    vec3 bi=normalize(cross(wmRockSurface,tr));
    normal=normalize(normal+wmRockMix*(mat3(viewMatrix)*(tr*wmRockNormal.x+bi*wmRockNormal.y)));
   }
   #include <clearcoat_normal_fragment_begin>`);
  stone?.configureScarp(shader,stoneMode);
 };
 material.customProgramCacheKey=()=>key+(stone?':massif-facies':'')+':headwall-photo-v3';
 return material;
}
