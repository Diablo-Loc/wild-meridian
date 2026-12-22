import * as T from './vendor/three.module.min.js';

export const treadSize=256;
const wrap=(v,n)=>(v%n+n)%n;
const lerp=(a,b,t)=>a+(b-a)*t;
const grain=(x,y)=>{
 let q=Math.imul(x+11,374761393)^Math.imul(y+79,668265263);
 q=Math.imul(q^(q>>>13),1274126177);
 return ((q^(q>>>16))>>>0)/4294967295;
};
function tileNoise(x,y,period){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
 const at=(a,b)=>grain(wrap(a,period),wrap(b,period));
 return lerp(lerp(at(i,j),at(i+1,j),u*u*(3-2*u)),
  lerp(at(i,j+1),at(i+1,j+1),u*u*(3-2*u)),v*v*(3-2*v));
}
export function roadGrain(x,y){
 const px=x/treadSize,py=y/treadSize;
 const salt=tileNoise(px*87,py*87,87);
 const chips=tileNoise(px*39,py*39,39)*.5+tileNoise(px*48,py*48,48)*.5;
 const gravel=tileNoise(px*24,py*24,24);
 const wear=tileNoise(px*11,py*11,11)*.44+tileNoise(px*32,py*32,32)*.56;
 return [.15+.46*salt+.25*chips,.15+.70*gravel+.12*chips,.20+.79*wear];
}
export function makeRoadGrain(){
 const p=new Uint8Array(treadSize*treadSize*4);
 for(let y=0;y<treadSize;y++)for(let x=0;x<treadSize;x++){
  const i=(x+y*treadSize)*4,[a,b,c]=roadGrain(x,y);
  p[i]=Math.round(255*a);p[i+1]=Math.round(255*b);p[i+2]=Math.round(255*c);p[i+3]=255;
 }
 return p;
}
const cache=new T.DataTexture(makeRoadGrain(),treadSize,treadSize,T.RGBAFormat);
cache.name='Original asphalt aggregate and shoulder wear';
cache.wrapS=cache.wrapT=T.RepeatWrapping;
cache.minFilter=T.LinearMipmapLinearFilter;
cache.magFilter=T.LinearFilter;
cache.generateMipmaps=true;
cache.anisotropy=4;
cache.needsUpdate=true;

// Two independent photographic luminance scales are packed into two small grayscale textures.
// A neutral fallback retains the old procedural asphalt if image loading fails.
const neutral=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1,T.RGBAFormat);
neutral.needsUpdate=true;
const photoFine={value:neutral},photoMacro={value:neutral},photoReady={value:0};
let photoState=typeof document==='undefined'?'fallback':'idle';
export const roadPhotoState=()=>photoState;
export const roadPhotoScale=Object.freeze({fine:2.1,macro:30});
const photoStrength=1;
function ensureRoadPhoto(){
 if(photoState!=='idle')return;
 photoState='loading';
 let loaded=0;
 const load=(file,target)=>{
  new T.TextureLoader().load(new URL('./media/road/'+file,import.meta.url).href,
   tex=>{
    tex.name='CC0 photographic asphalt / '+file;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
    tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;
    target.value=tex;
    if(++loaded===2&&photoState==='loading'){photoReady.value=photoStrength;photoState='ready';}
   },undefined,()=>{photoState='fallback';});
 };
 load('asphalt-fine.webp',photoFine);load('asphalt-macro.webp',photoMacro);
}
export function roadFinish(){
 ensureRoadPhoto();
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,bumpMap:cache,bumpScale:.014});
 m.customProgramCacheKey=()=>'wm-road-finish-4';
 m.onBeforeCompile=shader=>{
  shader.uniforms.wmRoadGrain={value:cache};
  shader.uniforms.wmRoadFine=photoFine;shader.uniforms.wmRoadBroad=photoMacro;shader.uniforms.wmRoadPhotoReady=photoReady;
  shader.vertexShader=shader.vertexShader.replace('#include <color_pars_vertex>',`#include <color_pars_vertex>
    attribute vec2 roadSurface;
    varying vec2 vRoadSurface;
    varying vec2 vRoadGrain;
    varying float vRoadStation;`).replace('#include <color_vertex>',`#include <color_vertex>
    vRoadSurface=roadSurface;
    vRoadGrain=uv;
    vRoadStation=position.z;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_pars_fragment>',`#include <color_pars_fragment>
    uniform sampler2D wmRoadGrain;
    uniform sampler2D wmRoadFine;
    uniform sampler2D wmRoadBroad;
    uniform float wmRoadPhotoReady;
    varying vec2 vRoadSurface;
    varying vec2 vRoadGrain;
    varying float vRoadStation;`).replace('#include <color_fragment>',`#include <color_fragment>
    vec3 grains=texture2D(wmRoadGrain,vRoadGrain).rgb;
    float stone=step(0.5,vRoadSurface.y)*(1.0-step(1.5,vRoadSurface.y));
    float marking=step(1.5,vRoadSurface.y);
    float offset=abs(vRoadSurface.x);
    float tracks=exp(-pow(abs(offset-1.16)/0.32,2.0))+0.72*exp(-pow(abs(offset-2.61)/0.37,2.0));
    float age=0.76+0.12*sin(vRoadStation*0.11+offset*1.7)+0.08*sin(vRoadStation*0.041);
    float oldGrain=0.78+0.56*grains.r;
    float pavement=(1.-stone)*(1.-marking)*wmRoadPhotoReady;
    vec2 metres=vRoadGrain*3.1;
    float detail=clamp(texture2D(wmRoadFine,metres/2.1).r*2.,.69,1.43);
    vec2 broadUV=mat2(.932,-.362,.362,.932)*metres/30.;
    float broad=clamp(texture2D(wmRoadBroad,broadUV).r*2.,.58,1.52);
    // Blend, don't multiply two full albedos: the packed fields are ratios.
    // Coarse photo contrast reads from driving height; fine aggregate reads
    // close up. Off-white paint and unpaved shoulders keep their own finish.
    float asphalt=mix(oldGrain,detail,pavement*.88)*(0.96+0.11*age)-tracks*age*.104;
    asphalt*=mix(1.,1.35*mix(1.,broad,.72),pavement);
    // Local, uneven resurfacing joins with staggered tapered ends. No
    // overlay mesh, and no repeated asphalt damage across the whole map.
    float z=vRoadStation, signedLane=vRoadSurface.x;
    float patchA=(smoothstep(302.,307.,z)*(1.-smoothstep(327.,332.,z)))
      *smoothstep(.28,.49,signedLane+grains.b*.12)*(1.-smoothstep(2.99,3.18,signedLane));
    float patchB=(smoothstep(362.,365.,z)*(1.-smoothstep(376.,381.,z)))
      *smoothstep(.40,.63,-signedLane)*(1.-smoothstep(3.1,3.42,-signedLane+grains.r*.26));
    float patchC=(smoothstep(-114.,-111.,z)*(1.-smoothstep(-100.,-96.,z)))
      *smoothstep(.67,.87,signedLane)*(1.-smoothstep(2.85,3.14,signedLane+grains.b*.26));
    float repairMask=max(patchA,max(patchB,patchC));
    float dust=smoothstep(2.86,3.60,offset+grains.g*.24)*(.46+.40*grains.g);
    asphalt=mix(asphalt,asphalt*.73+.082*grains.r,repairMask*(1.-marking));
    float side=sign(vRoadSurface.x);
    float spill=0.18*sin(vRoadStation*.091+side*2.1)+0.10*sin(vRoadStation*.219-side);
    float edgeBreak=offset+spill+(grains.g-.50)*.41;
    // The last gravel breaks up into the ground instead of ending in a stripe.
    if(stone>.5 && edgeBreak>5.20+(grains.r-.5)*.38)discard;
    float shoulder=(0.77+0.57*grains.g)*(0.80+0.20*age);
    float wash=smoothstep(3.9,4.42,offset+spill);
    vec3 gravel=vec3(0.104,0.090,0.066)*(0.88+0.29*grains.g);
    diffuseColor.rgb*=mix(asphalt,shoulder,stone);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.10,.080),dust*.40*(1.-stone)*(1.-marking));
    diffuseColor.rgb=mix(diffuseColor.rgb,gravel,wash*stone*.40);
    float flake=smoothstep(0.61,0.79,grains.b+(age-0.76)*0.33)*0.76*marking;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.082,0.078,0.070),flake);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-0.06*tracks*(1.0-stone)+0.055*(grains.r-0.5),0.79,0.99);`);
 };
 return m;
}
