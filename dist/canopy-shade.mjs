import * as T from './vendor/three.module.min.js';
import {WATER,smooth} from './world.mjs';

export function canopySun(hour){
 const a=(hour-6)*Math.PI/12;
 const v=[-.82*Math.cos(a),Math.sin(a),-.47], l=Math.hypot(...v);
 return v.map(x=>x/l);
}
export function shadeStrength(elevation,mist=0){
 return (.18+.29*smooth(.09,.74,elevation))*smooth(.023,.083,elevation)*(1-.75*mist);
}
export function crownVolume(x,y,z,height,width=1){
 return {at:[x,y+height*.48,z],inverse:[1/(height*.182*width),1/(height*.40),1/(height*.15*width)]};
}
const span=48;
export function shadeAt(point,crowns,sun,mist=0){
 if(point[1]<=WATER+.18)return 0;
 let block=0;
 for(const {at,inverse} of crowns){
  const d=at.map((x,i)=>(x-point[i])*inverse[i]),s=sun.map((x,i)=>x*inverse[i]);
  const dd=d.reduce((v,x,i)=>v+x*s[i],0),ss=s.reduce((v,x)=>v+x*x,0);
  const t=dd/ss;
  if(t<=0||t>=span)continue;
  const r=d.reduce((v,x,i)=>v+(x-t*s[i])**2,0);
  block=Math.max(block,(1-smooth(.14,1.20,r))*smooth(0,1.1,t)*(1-smooth(31,span,t)));
 }
 return block*shadeStrength(sun[1],mist);
}

// Analytic crown silhouettes on the drawn terrain. Only direct sun is
// attenuated; diffuse sky fill and all indirect light stay untouched.
export function applyCanopyShade(material,crowns){
 if(!crowns.length)return ()=>{};
 const n=crowns.length, centers=crowns.map(c=>new T.Vector3(...c.at)),
 inverse=crowns.map(c=>new T.Vector3(...c.inverse)),
 projection=crowns.map(()=>new T.Vector4());
 const bounds=new T.Vector4(
  Math.min(...centers.map(v=>v.x))-span-3,Math.min(...centers.map(v=>v.z))-span-3,
  Math.max(...centers.map(v=>v.x))+span+3,Math.max(...centers.map(v=>v.z))+span+3);
 const strength={value:0};
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  shader.uniforms.wmCanopyStrength=strength;
  shader.uniforms.wmCanopyBounds={value:bounds};
  shader.uniforms.wmCrownCenters={value:centers};
  shader.uniforms.wmCrownScales={value:inverse};
  shader.uniforms.wmCrownSun={value:projection};
  shader.vertexShader='varying vec3 vWmCanopyWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vWmCanopyWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
  shader.fragmentShader=`varying vec3 vWmCanopyWorld;
uniform float wmCanopyStrength;
uniform vec4 wmCanopyBounds;
uniform vec3 wmCrownCenters[${n}];
uniform vec3 wmCrownScales[${n}];
uniform vec4 wmCrownSun[${n}];
`+shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 if(wmCanopyStrength>.0001 && vWmCanopyWorld.y>${WATER+.18} &&
    all(greaterThanEqual(vWmCanopyWorld.xz,wmCanopyBounds.xy)) &&
    all(lessThanEqual(vWmCanopyWorld.xz,wmCanopyBounds.zw))){
  float wmOcclusion=0.;
  for(int i=0;i<${n};i++){
   vec3 delta=(wmCrownCenters[i]-vWmCanopyWorld)*wmCrownScales[i];
   vec4 toward=wmCrownSun[i];
   float t=dot(delta,toward.xyz)*toward.w;
   if(t>0.&&t<48.0){
    vec3 offset=delta-t*toward.xyz;
    float r=dot(offset,offset);
    wmOcclusion=max(wmOcclusion,(1.-smoothstep(.14,1.20,r))*smoothstep(0.,1.1,t)*(1.-smoothstep(31.,48.,t)));
   }
  }
  float wmDirect=1.-wmCanopyStrength*wmOcclusion;
  reflectedLight.directDiffuse*=wmDirect;
  reflectedLight.directSpecular*=wmDirect;
 }`);
 };
 material.customProgramCacheKey=()=>key+':local-canopy-v1:'+n;
 return (sun,mist)=>{
  strength.value=shadeStrength(sun.y,mist);
  if(strength.value<=.0001)return;
  for(let i=0;i<n;i++){
   const scale=inverse[i],x=sun.x*scale.x,y=sun.y*scale.y,z=sun.z*scale.z;
   projection[i].set(x,y,z,1/(x*x+y*y+z*z));
  }
 };
}
