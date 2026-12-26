// A material, not a mountain impostor. All game geometry and the reflected
// silhouette remain the surveyed surfaces. These maps do not add GPU samplers.
import * as T from './vendor/three.module.min.js';
export {makeSpurSurface} from './massif-spur.mjs';
export {near,far} from './media/massif-stone/horizons.mjs';
const url=n=>new URL('./media/massif-stone/'+n+'.webp',import.meta.url).href;
let pending=null;
export function stoneMaps(){
 if(typeof document==='undefined')return Promise.resolve(null);
 if(!pending){const loader=new T.TextureLoader();pending=Promise.allSettled(['cirque','seekofel'].map(n=>loader.loadAsync(url(n)))).then(v=>{
  if(v.some(q=>q.status!=='fulfilled')){for(const q of v)if(q.status==='fulfilled')q.value.dispose();return null;}
  const [far,near]=v.map(q=>q.value);for(const t of [far,near]){t.colorSpace=T.NoColorSpace;t.premultiplyAlpha=false;t.anisotropy=2;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;}
  return {far,near};
 });}return pending;
}
const farSample=`
 #ifdef USE_MAP
  vec4 wmCliff=texture2D(map,vMapUv);
  if(wmStoneMode>.5){
   // Alpha is a continuous ecological coordinate, NOT framebuffer opacity.
   // Luminosity is encoded as sqrt(linear luminance); no sRGB/gamma confusion.
   float habitat=clamp((wmCliff.a-.08)/.91,0.,1.);
   vec3 mineral=mix(vec3(.27,.37,.235),vec3(.85,.79,.625),smoothstep(.04,.60,habitat));
   mineral=mix(mineral,vec3(1.08,1.04,.983),smoothstep(.54,.96,habitat));
   diffuseColor.rgb*=mineral*wmCliff.r*wmCliff.r;
  }else diffuseColor*=wmCliff;
 #endif`;
const farNormals=`#include <normal_fragment_begin>
 #ifdef USE_MAP
 if(wmStoneMode>.5){
  vec2 oct=wmCliff.gb*2.-1.;
  vec3 surveyed=vec3(oct.x,max(.003,1.-abs(oct.x)-abs(oct.y)),oct.y);
  normal=normalize(normal*.13+(mat3(viewMatrix)*normalize(surveyed))*.87);
 }
 #endif`;
export function configureRidge(mat,mode){
 const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey.call(mat);
 mat.onBeforeCompile=function(s,r){previous.call(this,s,r);s.uniforms.wmStoneMode=mode;s.vertexShader='uniform float wmStoneMode;\n'+s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\n vFogDepth*=mix(1.,.84,wmStoneMode*smoothstep(220.,800.,position.y));\n#endif');s.fragmentShader='uniform float wmStoneMode;\n'+s.fragmentShader.replace('#include <map_fragment>',farSample).replace('#include <normal_fragment_begin>',farNormals);};
 mat.customProgramCacheKey=()=>key+':wm-massif-facies-1';
}
export function configureScarp(shader,mode){
 // Expand the existing one atlas lookup, never add a second sample. Retain
 // the exact v58 shading expression when the pair did not fully decode.
 shader.uniforms.wmStoneMode=mode;
 // The floor stays in the basin inversion. High rock faces traverse a
 // shorter column of mist than their wooded toes (two scales, per vertex).
 shader.vertexShader='uniform float wmStoneMode;\n'+shader.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n#ifdef USE_FOG\n vFogDepth*=mix(1.,.65,wmStoneMode*smoothstep(210.,490.,position.y)*smoothstep(380.,700.,position.x)*(1.-smoothstep(620.,860.,position.z)));\n vFogDepth*=mix(1.,.76,wmStoneMode*smoothstep(208.,365.,position.y)*(1.-smoothstep(.52,1.09,length((position.xz-vec2(820.,-1260.))/vec2(345.,520.)))));\n#endif');
 shader.fragmentShader='uniform float wmStoneMode;\n'+shader.fragmentShader
 .replace('if((wmHeadwallReady>.5||wmSurveyFaceReady>.5)&&vHeadwallPhotoCover>.002&&vHeadwallPoint.x>940.&&vHeadwallPoint.y>85.){',`vec2 wmSp=(vHeadwallPoint.xz-vec2(820.,-1260.))/vec2(345.,520.);
   float wmSpur=0.;
   if(wmStoneMode>.5&&vHeadwallPoint.x>380.&&vHeadwallPoint.x<1260.&&vHeadwallPoint.z> -1920.&&vHeadwallPoint.z< -600.){
    wmSpur=(1.-smoothstep(.66,1.1,length(vec2(wmSp.x,wmSp.y+.21*wmSp.x))))*smoothstep(140.,255.,vHeadwallPoint.y);
   }
   if(wmSpur>.002||((wmHeadwallReady>.5||wmSurveyFaceReady>.5)&&vHeadwallPhotoCover>.002&&vHeadwallPoint.x>940.&&vHeadwallPoint.y>85.)){`)
 .replace('if(wmSurveyFaceReady>.5&&m>.002){','if(wmSurveyFaceReady>.5&&(m>.002||wmSpur>.002)){')
 .replace('vec3 f=texture2D(wmHeadwallPhoto,vec2(uv.x*.5,uv.y)).rgb;',`vec2 sampleUV=vec2(uv.x*.5,uv.y);
    if(wmSpur>.002){vec2 st=(p.xz-vec2(380.,-1920.))/vec2(880.,1320.);sampleUV=vec2((528.+480.*st.x)/1024.,1.-(20.+320.*st.y)/1024.);}
    vec4 wmFacies=texture2D(wmHeadwallPhoto,sampleUV);vec3 f=wmFacies.rgb;`)
 .replace('diffuseColor.rgb=mix(diffuseColor.rgb,rockTone*reflectance,rockWeight*.89);',`if(wmSpur>.002){
   wmSurveyMix=wmSpur;vec3 col=mix(vec3(.105,.136,.085),vec3(.33,.304,.254),smoothstep(.08,.72,wmFacies.a));
   col=mix(col,vec3(.43,.413,.374),smoothstep(.71,.99,wmFacies.a));
   diffuseColor.rgb=mix(diffuseColor.rgb,col*(.11+1.24*f.r),wmSpur);
  }else if(wmStoneMode>.5){
   float mineral=wmFacies.a;
   vec3 facies=mix(vec3(.130,.147,.092),vec3(.288,.252,.190),smoothstep(.06,.52,mineral));
   facies=mix(facies,vec3(.411,.393,.353),smoothstep(.49,.93,mineral));
   diffuseColor.rgb=mix(diffuseColor.rgb,facies*(.35+.94*f.r),rockWeight*.94);
  }else{diffuseColor.rgb=mix(diffuseColor.rgb,rockTone*reflectance,rockWeight*.89);}`);
}
