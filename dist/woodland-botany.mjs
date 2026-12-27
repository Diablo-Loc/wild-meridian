// Optional, atomic photo-sourced botanical replacement in the pass only.
// Near shrubs retain individual actual leaf positions, UVs and rooted stems;
// laterally projected clumps are reserved for the existing distant batches.
import * as T from './vendor/three.module.min.js';
import {decodeLivingPlant} from './living-flora.mjs';
import {moisture} from './humus-floor.mjs';
import {fb,smooth} from './world.mjs';
const source=new URL('./media/woodland-botany/',import.meta.url),old=new URL('./media/living-flora-lod/',import.meta.url);
let pending,state='idle';
export const botanyState=()=>state;
export async function loadPack({fetchFn=globalThis.fetch,texture=u=>new T.TextureLoader().loadAsync(u.href)}={}){
 const file=(name,root=source,limit=900)=>Promise.resolve().then(()=>fetchFn(new URL(name,root),{mode:'same-origin',signal:AbortSignal.timeout(60000)})).then(r=>{if(!r.ok)throw Error('Woodland botanical source missing');return r.arrayBuffer();}).then(b=>decodeLivingPlant(b,limit));
 // Image requests that never finish must not strand original flora loading.
 const photo=name=>new Promise((resolve,reject)=>{
  let expired=false;const timer=setTimeout(()=>{expired=true;reject(Error('Botanical photo timeout'));},30000);
  Promise.resolve().then(()=>texture(new URL(name,source))).then(t=>{clearTimeout(timer);if(expired)t.dispose();else resolve(t);},e=>{clearTimeout(timer);if(!expired)reject(e);});
 });
 const parts=await Promise.allSettled([
  file('weed0.bin',source,303),file('weed1.bin',source,303),file('weed0-middle.bin',source,8),file('weed1-middle.bin',source,8),
  file('grass2.bin',old,8),file('fern0.bin',old,8),file('fern0.bin',source,784),file('fern1.bin',source,816),file('grass3.bin',source,890),file('grass3-middle.bin',source,8),photo('weed-color.webp'),photo('weed-normal.webp'),photo('clumps.webp')
 ]);
 if(parts.some(r=>r.status!=='fulfilled')){for(const r of parts)if(r.status==='fulfilled')r.value.dispose();throw Error('Woodland botanical pack incomplete');}
 const [weed0,weed1,mid0,mid1,grass,fern,fern0,fern1,mixed,mixedMid,map,normal,clumps]=parts.map(r=>r.value);
 map.colorSpace=clumps.colorSpace=T.SRGBColorSpace;map.anisotropy=4;normal.anisotropy=2;clumps.anisotropy=2;
 return {weed:[weed0,weed1],middle:[mid0,mid1],map,normal,clumps,grass,fern,nearFern:[fern0,fern1],mixed,mixedMid};
}
export function prepare(){
 if(!pending&&typeof document!=='undefined'){state='loading';pending=loadPack().then(p=>{state='ready';return p;},()=>{state='fallback';return null;});}
 return pending??Promise.resolve(null);
}
export function rootedHabitat(t,grass,canopy,clear,d){
 const [x,,z]=t,a=t[4]/(Math.PI*2),wet=smooth(.36,.69,moisture(x,z,grass,canopy));
 const colony=smooth(.28,.65,fb(x*.24+19,z*.28-17)),k=t[7];
 // Moist pockets of taller ferns and small leaf-bearing stems replace grass
 // roots rather than being sprinkled as a second overlaid flora layer.
 if(k<=2&&d>7.55&&wet>.26&&colony>.18&&a<.095+.08*colony){
  const fern=d>9.0&&wet>.57&&a<.042,model=fern?5:(a<.077?3:4);
  const w=fern?1.43+.48*colony:1.47+.42*wet,h=fern?1.76+.49*wet:1.35+.46*colony,rad=(fern?.37:.21)*w;
  if(d>6.9+rad&&clear(x+rad,z)&&clear(x-rad,z)&&clear(x,z+rad)&&clear(x,z-rad)){t[7]=model;t[3]=w;t[5]=h;}
 }
 // The old dense-tussock bank becomes real fern and broadleaf colonies
 // on the damp gravel transition, but dry/interrupted strips retain grasses.
 if(t[7]===7){
  const w=Math.min(t[3],1.78),h=Math.min(t[5],1.86),rad=.37*w;
  if(d<6.9+rad||wet<.15||colony<.08||!clear(x+rad,z)||!clear(x-rad,z)||!clear(x,z+rad)||!clear(x,z-rad))t[7]=2;
  else{t[3]=w;t[5]=h;}
 }
 if(t[7]===3||t[7]===4){t[3]=Math.min(t[3],2.7);t[5]=Math.min(t[5],1.92);}
 if(t[7]===5||t[7]===6){const w=t[3]*1.11,h=t[5]*1.16,rad=.37*w;if(d>7.1+rad&&clear(x+rad,z)&&clear(x-rad,z)&&clear(x,z+rad)&&clear(x,z-rad)){t[3]=w;t[5]=Math.min(2.70,h);}}
 return t;
}
export function installField(mesh,kind,pack){
 if(!pack||mesh.userData.woodlandBotany)return false;
 // Existing pass-only batches keep their root matrices, instance colors,
 // culling, fades, wind hooks and shadow receiver state. Replace, do not add.
 const source=kind==='grass'?pack.grass:kind==='fern'?pack.fern:pack.middle[0];
 const g=source.toNonIndexed(),scale=kind==='grass'?[2.90,2.65,2.90]:kind==='fern'?[1.19,1.42,1.19]:[2.05,1.82,2.05];
 g.scale(...scale);g.computeBoundingBox();g.computeBoundingSphere();
 const old=mesh.geometry,mat=mesh.material,previous=mat.onBeforeCompile,key=mat.customProgramCacheKey.call(mat);
 mesh.geometry=g;mesh.userData.woodlandBotany=kind;if(pack.colonies&&kind==='leaf')mesh.userData.wmColony=true;
 mat.vertexColors=false;mat.map=pack.clumps;mat.alphaTest=.32;mat.alphaToCoverage=true;mat.color.setRGB(1.04,1.06,1.02);
 mat.onBeforeCompile=function(shader,renderer){previous.call(this,shader,renderer);
  // Diffuse photographic leaves, not shiny paper; same lighting sources.
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*.94;
   float wmPlantL=max(.001,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
   float wmPlantG=clamp(dot(outgoingLight,vec3(.2126,.7152,.0722))/wmPlantL,.38,1.6);
   outgoingLight=mix(outgoingLight,diffuseColor.rgb*wmPlantG,.65);
   #include <opaque_fragment>`);
 };mat.customProgramCacheKey=()=>key+':woodland-physical-field:'+kind;mat.needsUpdate=true;old.dispose();return true;
}

// Only the western living-flora and apron batches call this. Other users of
// prepare(), especially the east glade/LOD, retain their original assets.
let west;
export function prepareWest(){
 if(!west)west=prepare().then(async pack=>{
  if(!pack)return {pack,art:null};
  try{const art=await import('./woodland-colonies.mjs'),p=await art.prepare(pack);return {pack:p,art:p.colonies?art:null};}
  catch{return {pack,art:null};}
 });return west;
}
