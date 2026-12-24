import * as T from './vendor/three.module.min.js';

import {fieldSize,fieldTexels,fieldOrigin,woodlandStrength} from './woodland-shadow-raster.mjs';
export {fieldSize,fieldTexels,cell,shift,fieldOrigin,woodlandStrength,receivingHeight,crownRay,sampleHeights,rasterShade} from './woodland-shadow-raster.mjs';

export function createWoodlandShade(trees,positions,materials,{westernTrees=[]}={}){
 const pixels=new Uint8Array(fieldTexels*fieldTexels),map=new T.DataTexture(pixels,fieldTexels,fieldTexels,T.RedFormat,T.UnsignedByteType);
 map.minFilter=map.magFilter=T.LinearFilter;map.generateMipmaps=false;map.needsUpdate=true;
 const bounds={value:new T.Vector4(0,0,fieldSize,fieldSize)},strength={value:0};
 let casterRevision=0,additionalCasters=null;
 let updates=0,lastCount=0,westernCandidates=0,desired=null,applied=null,inFlight=null,failed=false,worker=null,installed=false;
 if(typeof Worker==='undefined')return null;
 const close=()=>{failed=true;strength.value=0;worker?.terminate();worker=null;};
 function start(){
  try{
   worker=new Worker(new URL('./woodland-shadow-worker.mjs',import.meta.url),{type:'module'});
   worker.onerror=close;worker.onmessageerror=close;worker.onmessage=receive;
   const ground=positions.slice();worker.postMessage({trees,ground,...(additionalCasters?{additionalCasters}:{}),...(westernTrees.length?{westernTrees}:{})},[ground.buffer]);
  }catch{close();}
 }
 function different(a,b){
  return !a||a.casterRevision!==b.casterRevision||a.origin[0]!==b.origin[0]||a.origin[1]!==b.origin[1]||
   Math.hypot(...a.sun.map((v,i)=>v-b.sun[i]))>=.025;
 }
 function request(){
  if(!failed&&!inFlight&&desired&&different(applied,desired)){
   if(!worker)start();
   if(worker){inFlight=desired;worker.postMessage(inFlight);}
  }
 }
 function receive({data}){
  if(!inFlight||!(data.pixels instanceof Uint8Array)||data.pixels.length!==pixels.length){close();return;}
  applied=inFlight;inFlight=null;
  pixels.set(data.pixels);bounds.value.set(...applied.origin,fieldSize,fieldSize);
  map.needsUpdate=true;updates++;lastCount=data.used;westernCandidates=data.westernCandidates??0;
  if(!installed){install();installed=true;}request();
 }
 function install(){
 for(const material of new Set(materials)){
  const prev=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
  material.onBeforeCompile=function(shader,renderer){
   prev.call(this,shader,renderer);
   Object.assign(shader.uniforms,{wmWoodlandMap:{value:map},wmWoodlandBounds:bounds,wmWoodlandStrength:strength});
   shader.vertexShader='varying vec2 vWmWoodland;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 wmTreeReceiver=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     wmTreeReceiver=instanceMatrix*wmTreeReceiver;
    #endif
    vWmWoodland=(modelMatrix*wmTreeReceiver).xz;`);
   shader.fragmentShader='varying vec2 vWmWoodland;\nuniform sampler2D wmWoodlandMap;\nuniform vec4 wmWoodlandBounds;\nuniform float wmWoodlandStrength;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    if(wmWoodlandStrength>.0001){
     vec2 wmShadeUV=(vWmWoodland-wmWoodlandBounds.xy)/wmWoodlandBounds.zw;
     if(all(greaterThan(wmShadeUV,vec2(0.)))&&all(lessThan(wmShadeUV,vec2(1.)))){
      vec2 wmEdge=min(wmShadeUV,1.-wmShadeUV);
      float wmDirectWoodland=1.-texture2D(wmWoodlandMap,wmShadeUV).r*wmWoodlandStrength*smoothstep(.01,.12,min(wmEdge.x,wmEdge.y));
      reflectedLight.directDiffuse*=wmDirectWoodland;
      reflectedLight.directSpecular*=wmDirectWoodland;
     }
    }`);
  };
  material.customProgramCacheKey=()=>key+':woodland-receiver-v1';
  material.needsUpdate=true;
 }
 }
 return {addCasters(extra){if(additionalCasters||!extra?.length)return;additionalCasters=extra;casterRevision++;if(worker)worker.postMessage({additionalCasters});},get updates(){return updates},get count(){return lastCount},get westernCandidates(){return westernCandidates},get origin(){return applied?.origin??[]},dispose:close,
  update(x,z,dir,mist){
   const s=woodlandStrength(dir.y,mist);
   if(failed||s<.0001){strength.value=0;desired=null;return;}
   const next={casterRevision,origin:fieldOrigin(x,z),sun:[dir.x,dir.y,dir.z]};
   desired=next;request();
   // Hide old distant/incorrectly directed fields during an abrupt teleport
   // or time jump. Nearby streamed fields use the same world texel grid.
   const stale=!applied||Math.hypot(...applied.sun.map((v,i)=>v-next.sun[i]))>.15||
    Math.abs(x-applied.origin[0]-fieldSize/2)>fieldSize*.40||
    Math.abs(z-applied.origin[1]-fieldSize/2)>fieldSize*.40;
   strength.value=stale?0:s;
  }};
}
