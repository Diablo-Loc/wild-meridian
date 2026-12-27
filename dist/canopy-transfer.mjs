// V66 experimental: diffuse sky visibility through the actual pass stand.
// No direct light, UV/albedo correction, new light, shadow draw or postpass.
import * as T from './vendor/three.module.min.js';
export const field=Object.freeze({x:-790,z:530,w:210,h:194,bytes:162960,checksum:3282460970});
export function acceptBytes(b){if(!(b instanceof Uint8Array)||b.length!==field.bytes)return false;let h=2166136261;for(const v of b)h=Math.imul(h^v,16777619);return (h>>>0)===field.checksum;}
export function skyDay(y){const x=Math.min(1,Math.max(0,(y+.045)/.12));return x*x*(3-2*x);}
export function reduceAmbient(block,day){return 1-.54*Math.min(1,Math.max(0,block))*day;}
// Four-neighbour interpolation interpolates optical measurements, not coverage
// on arbitrary cards. RGB are 0.25,7,17m strata. No measured occlusion above
// 32m in this stand; alpha holds the actual ground-height reference.
const vis=`uniform sampler2D wmCanopyClosure;
uniform float wmCanopyDay;
float wmSkyAccess(vec3 p){
 if(wmCanopyDay <= 0. || p.x<=-790. || p.x>=-580. || p.z<=530. || p.z>=724.)return 1.;
 vec4 s=texture2D(wmCanopyClosure,(p.xz-vec2(-790.,530.))/vec2(210.,194.));
 float y=max(0.,p.y-(35.+150.*s.a));
 float block=y<7.?mix(s.r,s.g,clamp((y-.25)/6.75,0.,1.)):y<17.?mix(s.g,s.b,(y-7.)*.1):s.b*(1.-clamp((y-17.)/15.,0.,1.));
 return 1.-.54*wmCanopyDay*block;
}`;
const vertexWorld=`vec4 wmClosureWorld=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wmClosureWorld=instanceMatrix*wmClosureWorld;
#endif
 wmClosureWorld=modelMatrix*wmClosureWorld;
`;
export function applyClosure(shader,kind,map,day){
 const V=shader.vertexShader,F=shader.fragmentShader,proj='#include <project_vertex>',ao='#include <aomap_fragment>';
 if(!V.includes(proj)||(!F.includes(ao)&&kind!=='stem-mid'))return false;
 let v,f=F;
 if(kind==='terrain'){
  // Both production terrain profiles already carry actual world position.
  // Reuse it; no additional varying vector on 16-unit Intel or full generic.
  const wp=F.includes('varying vec3 vWmCompatWorld;')?'vWmCompatWorld':F.includes('varying vec3 vPassBiomeWorld;')?'vPassBiomeWorld':null;
  if(!wp)return false;
  v=V;f=vis+'\n'+F.replace(ao,ao+'\nreflectedLight.indirectDiffuse*=wmSkyAccess('+wp+');');
 }else if(kind==='stem-mid'){
  // Existing fast mid-LOD irradiance is already evaluated in the vertex stage.
  // Attenuate its separate sky summand. The measured directional sun is intact.
  const key='vWmIrradiance=(sky*mix';
  if(!V.includes(key)||!V.includes('bool leaf=wmPart>1.5'))return false;
  v=vis+'\n'+V.replace(proj,vertexWorld+proj).replace(key,'if(!leaf)sky*=wmSkyAccess(wmClosureWorld.xyz);\n'+key);
 }else{
  if(kind==='stem-near'&&!V.includes('wmPart'))return false;
  if(kind==='stem-near'||kind==='understory'){
   const evalAccess=kind==='stem-near'?'wmPart<1.5?wmSkyAccess(wmClosureWorld.xyz):1.':'wmSkyAccess(wmClosureWorld.xyz)';
   v=vis+'\nvarying float vWmSkyOpen;\n'+V.replace(proj,vertexWorld+'vWmSkyOpen='+evalAccess+';\n'+proj);
   f='varying float vWmSkyOpen;\n'+F.replace(ao,ao+'\nreflectedLight.indirectDiffuse*=vWmSkyOpen;');
  }else return false;
 }
 shader.vertexShader=v;shader.fragmentShader=f;shader.uniforms.wmCanopyClosure=map;shader.uniforms.wmCanopyDay=day;return true;
}
// Observe the *real* program associated with the current material version. No
// hardware/Intel heuristics and no speculative high shadow sampler arithmetic.
export function createCanopyTransfer(get=fetch,renderer=null,inspect=null){
 let map=null,closed=false,status='loading',weight=0,healthy=false,shadow=renderer?.shadowMap?.enabled??false;
 const rows=new Map(),native=new WeakMap(),day={value:0},receipts=[];
 // This shipped Three revision caches a program per material/key, yet its
 // renderer keeps only one current uniform dictionary. A cached program
 // re-selection does NOT restore the dictionary from its earlier compile.
 // Reattach these same two owned references before the native draw. No
 // direct GL uniform calls, extra texture units, new light or shader stage.
 function syncUniformRefs(m,on){
  const p=renderer?.properties?.get(m),u=p?.uniforms;if(!u)return;
  let dirty=false;
  if(on&&map&&!closed){if(u.wmCanopyClosure!==map){u.wmCanopyClosure=map;dirty=true;}if(u.wmCanopyDay!==day){u.wmCanopyDay=day;dirty=true;}}
  else{if(map&&u.wmCanopyClosure===map){delete u.wmCanopyClosure;dirty=true;}if(u.wmCanopyDay===day){delete u.wmCanopyDay;dirty=true;}}
  // Three rebuilds the upload list against the selected real program.
  if(dirty)p.uniformsList=null;
 }
 // Full-cover groups delegate onBeforeCompile to the original terrain
 // source. A High shadow transition can change that source AFTER the
 // existing frame's split.sync(). Match the actual attached groups with the
 // source flag *before* issuing any draw, so the program cache cannot store
 // a no-transfer source under an enabled define (or the inverse).
 function syncDerived(source,attached){
  const r=rows.get(source);if(!r||!map||!Array.isArray(attached))return;
  const on=r.on&&!closed;
  for(const m of attached){if(!m||m===source)continue;
   if(!!m.defines?.WM_LOCAL_CROWN_TRANSFER!==on){const defs={...m.defines};if(on)defs.WM_LOCAL_CROWN_TRANSFER=1;else delete defs.WM_LOCAL_CROWN_TRANSFER;m.defines=defs;m.needsUpdate=true;}
   syncUniformRefs(m,on);
  }
 }
 function toggle(m,r,on){
  if(r.on===on)return;r.on=on;
  // Even if a later legacy hook has captured a cache key, an actual Three
  // define differentiates the choices. Removal restores historical defines.
  const defs={...m.defines};if(on)defs.WM_LOCAL_CROWN_TRANSFER=1;else delete defs.WM_LOCAL_CROWN_TRANSFER;m.defines=defs;
  if(!r.hooked&&on){r.hooked=true;const prev=m.onBeforeCompile,key=m.customProgramCacheKey.call(m);
   m.onBeforeCompile=function(s,gl){prev.call(this,s,gl);if(r.on&&!closed)applyClosure(s,r.k,map,day);};
   m.customProgramCacheKey=()=>r.on&&!closed?key+':wm-crown-transfer-v66:'+r.k:key;
  }
  syncUniformRefs(m,on);r.seen=null;m.needsUpdate=true;
 }
 function decline(reason){if(closed)return false;closed=true;status='fallback';day.value=0;
  for(const [m,r] of rows)toggle(m,r,false);map?.value.dispose();if(reason)receipts.push({decision:'retain-original',reason});return true;
 }
 function before(){
  if(!renderer||!map||closed)return;const enabled=renderer.shadowMap?.enabled??false;
  if(enabled!==shadow){shadow=enabled;for(const [m,r]of rows){toggle(m,r,false);r.seen=null;}}
  // A later existing material hook may have rebuilt its uniform dictionary.
  // The identity check is cheap and does nothing while references are live.
  for(const [m,r]of rows)if(r.on)syncUniformRefs(m,true);
 }
 function after(){
  if(!renderer||!inspect||!map||closed||!healthy)return false;
  const gl=renderer.getContext(),cap=renderer.capabilities.maxTextures;
  for(const [m,r]of rows){
   // A culled or just-dirtied material can still point at the prior native
   // program. Wait for an actual draw at this version and shadow mode.
   const p=renderer.properties.get(m),prog=p.currentProgram?.program;
   if(!prog||p.__version!==m.version||r.seen===prog)continue;
   r.seen=prog;if(!native.has(prog))native.set(prog,inspect(gl,prog,cap));const n=native.get(prog);
   if(receipts.length<300)receipts.push({name:m.name,kind:r.k,shadow,mode:r.on?'transfer':'original',linked:n?.linked??false,units:n?.samplers??null,cap});
   if(!n?.within)return decline('driver-rejected-program');
   if(!r.on&&n.samplers>=cap)return decline('no-measured-sampler-headroom');
   if(!r.on)toggle(m,r,true);
  }return false;
 }
 const ready=(async()=>{try{const r=await get(new URL('./media/canopy-transfer/field.rgba',import.meta.url),{mode:'same-origin',signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw Error('transfer unavailable');const b=new Uint8Array(await r.arrayBuffer());if(!acceptBytes(b))throw Error('transfer checksum');if(closed)return false;
  const tex=new T.DataTexture(b,field.w,field.h,T.RGBAFormat,T.UnsignedByteType);tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;map={value:tex};status='ready';return true;
 }catch{status='fallback';rows.clear();return false;}})();
 return {ready,get status(){return status;},get receipts(){return receipts;},register(m,k){if(!m||closed||status==='fallback'||rows.has(m))return;rows.set(m,{k,on:false,hooked:false,seen:null});},
  before,after,syncDerived,sun(y){weight=skyDay(y);day.value=healthy?weight:0;},stand(active){healthy=!!active;day.value=healthy?weight:0;},
  rollback(){return [...rows.values()].some(r=>r.on)&&decline('restore-original-before-terrain-recovery');}};
}
