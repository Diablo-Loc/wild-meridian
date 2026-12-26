// High-quality actual Three.js renderer path. Preserve the older lightweight
// renderer when the hardware or player opts out. Local directional shadows
// are independent from the large-scale woodland receiver field.
import * as T from './vendor/three.module.min.js';
export function qualityPixelRatio(dpr,quality){return Math.max(.55,Math.min(2,(Number.isFinite(dpr)&&dpr>0?dpr:1)*(Number.isFinite(quality)&&quality>0?quality:1)));}
export function rendererHardware(renderer){
 try{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');if(!ext)return 'unknown';const name=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));return /swiftshader|llvmpipe|softpipe|software|mesa offscreen/i.test(name)?'software':'hardware';}catch{return 'unknown';}
}
export function qualityAnisotropy(quality,maximum){return Math.max(1,Math.min(maximum,quality>=1.4?8:quality>=1?4:1));}
export function chooseQuality(hardware,query,qa=false){
 if(query==='high')return 1.5;if(query==='low')return .75;if(query==='balanced'||qa)return 1;
 // Native-resolution adaptive rendering is the default: never launch a
 // 1920px laptop at 2880px + extra shadow passes unless expressly selected.
 return hardware==='software'?.67:1;
}
const autoScales=Object.freeze([.55,.67,.8,1]);
export function isAdaptiveQuality(query,qa=false){return query==='auto'||(!qa&&!['high','balanced','low'].includes(query));}
export function createAdaptiveResolution(hardware){
 let level=hardware==='software'?1:3,slow=0,fast=0,count=0,total=0,probe=0,required=150;
 function clear(){slow=fast=count=total=0;}
 return {get scale(){return autoScales[level]},reset(){clear();probe=0;},sample(ms){
  if(!Number.isFinite(ms)||ms<=0)return false;
  // Accepted-frame wall time includes the renderer, browser and display
  // scheduling. It is a delivery signal, not a GPU timer. Per-frame fast
  // thresholds starve recovery at e.g. 75 Hz (13.3/26.7 ms quantization).
  slow=ms>43?slow+1:Math.max(0,slow-1);
  if(level>0&&(ms>350||slow>=5)){
   if(probe)required=Math.min(2400,required*2);
   level--;clear();probe=0;return true;
  }
  if(probe&&!--probe)required=150;
  if(level===3||ms>=35){fast=count=total=0;return false;}
  total+=ms;if(++count<15)return false;
  fast=total<23*count?fast+count:0;total=count=0;
  if(fast>=required){level++;clear();probe=90;return true;}
  return false;
 }};
}
export function adaptivePixelRatio(dpr,quality){return qualityPixelRatio(Math.min(1,Number.isFinite(dpr)&&dpr>0?dpr:1),quality);}

const isNearCaster=o=>/^(Spruce (crown|bark) 0|Authored CC0 mature fir|Stratified rock weathered pass|Near mature foliage|Mature forest mineral grains|Mature forest twig litter|Grounded mountain road gravel grains)/.test(o.name)||o.userData?.localShadowCaster===true;
const isReceiver=o=>/^(Mountain road|Stratified rock|Continuous till terraces|Mature forest |Roadside grass|Pass apron |Near mature |Spruce bark|Grounded mountain road gravel grains)/.test(o.name)||o.userData?.localShadowReceiver===true||(Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.name==='natural:forest_ground_04'||m?.name==='Eroded till, peat and compacted walking earth');
// Only the nearby opaque/cutout meshes participate in the real shadow pass.
// The terrain's existing landscape-scale soft shadow field remains for distant
// mountains. Directional target and light are translated together, so this
// cannot silently change the solar angle or affect gameplay.

// The old large-scale woodland map already accounts for diffuse occlusion.
// Blend the actual close shadow's direct-light occlusion rather than applying
// a second completely black multiplier, especially at low dawn incidence.
const directLine=T.ShaderChunk.lights_fragment_begin.split('\n').find(l=>l.includes('getShadow( directionalShadowMap'))?.trim();
const softenedLine=directLine?.replace('? getShadow(', '? mix(1.0, getShadow(').replace('vDirectionalShadowCoord[ i ] ) : 1.0;', 'vDirectionalShadowCoord[ i ] ), wmLocalShadowWeight ) : 1.0;');
export function softenLocalShadow(material,weight){
 if(!directLine||!softenedLine||softenedLine===directLine)return false;
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  if(shader.uniforms.wmLocalShadowWeight)return;
  const src=shader.fragmentShader,marker='#include <lights_fragment_begin>';
  const next=src.includes(marker)?src.replace(marker,T.ShaderChunk.lights_fragment_begin.replace(directLine,softenedLine)):src.replace(directLine,softenedLine);
  if(next!==src){shader.uniforms.wmLocalShadowWeight=weight;shader.fragmentShader='uniform float wmLocalShadowWeight;\n'+next;}
 };
 material.customProgramCacheKey=()=>key+':local-real-shadow-weight-v1';material.needsUpdate=true;return true;
}
export function createRenderQuality(renderer,scene,{quality=1,enabled=true,shadows=true}={}){
 let profile=quality,lastSample=-Infinity,lastShadow=-Infinity,lastX=Infinity,lastZ=Infinity,currentSun=null,currentMist=0,shadowActive=false,shadowController=null;
 const state={hardware:rendererHardware(renderer),shadow:false,profile};
 const weight={value:.55},softened=new WeakSet(),seenTextures=new WeakMap(),casterSet=new Map(),receiverSet=new Map();
 const direction=new T.Vector3(0,.5,-.86),lastDirection=new T.Vector3(),position=new T.Vector3(),target=new T.Vector3();
 function updateTextures(){
  const max=renderer.capabilities.getMaxAnisotropy(),a=qualityAnisotropy(profile,max);
  scene.traverse(o=>{if(!o.isMesh||!o.material)return;
   for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const key of ['map','normalMap','roughnessMap','aoMap','alphaMap','bumpMap']){
    const t=m[key];if(!t?.isTexture||t.isDataTexture||t.isRenderTargetTexture||t.isVideoTexture||seenTextures.get(t)===a)continue;
    seenTextures.set(t,a);if(t.anisotropy!==a){t.anisotropy=a;t.needsUpdate=true;}
   }
  });
 }
 function setProfile(q){profile=q;state.profile=q;lastSample=-Infinity;lastShadow=-Infinity;}
 function setSun(dir,mist){if(dir?.isVector3){direction.copy(dir).normalize();currentSun=scene.children.find(o=>o.isDirectionalLight)??null;currentMist=mist??0;}}
 function deactivate(){
  if(!shadowActive)return;shadowActive=false;state.shadow=false;
  if(shadowController){shadowController.castShadow=false;shadowController.target.position.set(0,0,0);shadowController.position.copy(direction).multiplyScalar(280);shadowController.target.updateMatrixWorld();}
  for(const [o,old] of casterSet)o.castShadow=old;for(const [o,old] of receiverSet)o.receiveShadow=old;casterSet.clear();receiverSet.clear();renderer.shadowMap.enabled=false;
 }
 function select(){
  scene.traverse(o=>{if(!o.isMesh)return;if(isNearCaster(o)&&!casterSet.has(o)){casterSet.set(o,o.castShadow);o.castShadow=true;}if(isReceiver(o)&&(!receiverSet.has(o)||o.userData?.compatTerrain===true)){if(!receiverSet.has(o)){receiverSet.set(o,o.receiveShadow);o.receiveShadow=true;}for(const m of (Array.isArray(o.material)?o.material:[o.material]))if((m?.isMeshStandardMaterial||m?.isMeshLambertMaterial)&&!softened.has(m)){softened.add(m);softenLocalShadow(m,weight);}}});
 }
 function update(x,y,z,t){
  if(!enabled)return;
  if(t-lastSample>.9){updateTextures();lastSample=t;}
  const active=shadows&&profile>=1.4&&direction.y>.08&&currentMist<.82&&!!currentSun;
  if(!active){deactivate();return;}
  weight.value=.49+.23*T.MathUtils.smoothstep(direction.y,.20,.75);
  if(!shadowActive||shadowController!==currentSun){
   shadowActive=true;shadowController=currentSun;state.shadow=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   const sh=currentSun.shadow;sh.mapSize.set(2048,2048);sh.camera.left=-44;sh.camera.right=44;sh.camera.top=44;sh.camera.bottom=-44;sh.camera.near=1;sh.camera.far=245;sh.camera.updateProjectionMatrix();sh.radius=3;sh.bias=-.0003;sh.normalBias=.06;sh.autoUpdate=false;currentSun.castShadow=true;
   if(!currentSun.target.parent)scene.add(currentSun.target);lastShadow=-Infinity;select();
  }
  // Every frame reapply the same direction after atmosphere resets position.
  // Snap center to 0.5m grid so small camera noise doesn't shimmer the map.
  target.set(Math.round(x*2)/2,Math.round((y+5)*2)/2,Math.round(z*2)/2);
  currentSun.target.position.copy(target);currentSun.position.copy(position.copy(target).addScaledVector(direction,118));currentSun.target.updateMatrixWorld();
  if(t-lastShadow>.28||Math.hypot(x-lastX,z-lastZ)>1.4||lastDirection.distanceTo(direction)>.012){select();currentSun.shadow.needsUpdate=true;lastShadow=t;lastX=x;lastZ=z;lastDirection.copy(direction);}
 }
 return {state,setProfile,setSun,update,dispose:deactivate};
}
