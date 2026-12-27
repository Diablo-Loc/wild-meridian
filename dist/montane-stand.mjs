// Permanent species and age variation on the original planting coordinates.
import * as T from './vendor/three.module.min.js';
import {roadX,fb,smooth} from './world.mjs';
import {decodeMatureFir} from './mature-fir.mjs';
const clusters=await import('./needle-clusters.mjs').catch(()=>null);
// Speculative import is not on the startup dependency chain. A slow or
// missing optional module must never block Three.js, the Start button or
// the original visible forest. The stand independently chooses its assets.
const pineModule=typeof document==='undefined'?null:import('./specimen-pine.mjs').catch(()=>null);
const boughModule=typeof document==='undefined'?null:import('./mature-bough.mjs').catch(()=>null);
const woodModule=import('./old-growth.mjs').catch(()=>null);
async function optionalWoodModule(){let timer;try{return await Promise.race([woodModule,new Promise(r=>timer=setTimeout(()=>r(null),12000))]);}finally{clearTimeout(timer);}}
const base=new URL('./media/montane-stand/',import.meta.url),old=new URL('../mature-fir/',base);
const MAX=196,kinds=['fir','pine'],levels=['near','mid'];
export const standEligible=t=>{const d=roadX(t[2])-t[0];return d>10&&d<202&&t[2]>467&&t[2]<747&&(t[5]??t[3])>=7.8;};
function hash(x,z){const n=Math.sin(x*43.29+z*23.37)*7234.893;return n-Math.floor(n);}
export function standForm(t){const [x,,z,w,,h=w]=t,d=roadX(z)-x,p=hash(x,z),v=fb(x*.037+70,z*.035-48);// Keep stepped young and intermediate firs in the low crown layer.
 const oldChance=.22+.50*(1-smooth(11,20,h));if(h<12||p<oldChance)return null;
 const pine=p+.44*(v-.5)+.14*smooth(15,26,h)+.075*(1-smooth(16,92,d))>.77;
 return {kind:pine?'pine':'fir',width:(pine?1.09:1.02)+.18*hash(z,x),height:(pine?1.025:.98)+.09*hash(x+4,z),tint:.94+.12*hash(x-4,z)};}
export function standPicks(trees,x,z,prev=new Set()){if(z<465||z>749||Math.abs(x-roadX(z))>194)return [];
 return trees.map(t=>[t,Math.hypot(x-t[0],z-t[2])-(prev.has(t)?7:0)]).filter(p=>p[1]<158).sort((a,b)=>a[1]-b[1]).slice(0,MAX).map(p=>p[0]);}
export function decodeStandMesh(buf){const g=decodeMatureFir(buf),keys=new Uint8Array(g.attributes.position.count),seen=new Uint8Array(keys.length);
 for(const {start,count,materialIndex}of g.groups)for(let j=start;j<start+count;j++){const i=g.index.array[j];if(seen[i]&&keys[i]!==materialIndex){g.dispose();throw Error('mixed bone / needle vertex');}keys[i]=materialIndex;seen[i]=1;}
 g.setAttribute('wmPart',new T.Uint8BufferAttribute(keys,1,false));g.clearGroups();return g;}
function material(bark,trunk,leaves,norm){const mat=new T.MeshStandardMaterial({map:bark,roughness:.98,metalness:0,alphaTest:.29,alphaToCoverage:true,side:T.DoubleSide,...(norm?{normalMap:norm,normalScale:new T.Vector2(.60,.60)}:{})});
 mat.onBeforeCompile=sh=>{sh.uniforms.wmTrunk={value:trunk};sh.uniforms.wmNeedles={value:leaves};
 sh.vertexShader='attribute float wmPart; varying float vWmPart;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWmPart=wmPart;');
 sh.fragmentShader='varying float vWmPart; uniform sampler2D wmTrunk,wmNeedles;\n'+sh.fragmentShader.replace('#include <map_fragment>','diffuseColor *= vWmPart<.5 ? texture2D(map,vMapUv) : vWmPart<1.5 ? texture2D(wmTrunk,vMapUv) : texture2D(wmNeedles,vMapUv)*vec4(.72,1.20,1.04,1.);').replace('#include <normal_fragment_maps>','if(vWmPart>.5 && vWmPart<1.5){\n#include <normal_fragment_maps>\n}').replace('#include <opaque_fragment>','if(vWmPart>1.5){outgoingLight-=.93*(reflectedLight.directSpecular+reflectedLight.indirectSpecular); float l=max(.001,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))); float e=dot(outgoingLight,vec3(.2126,.7152,.0722))/l; outgoingLight=mix(diffuseColor.rgb*min(1.55,e),outgoingLight,.30);}\n#include <opaque_fragment>');};
 mat.customProgramCacheKey=()=>'montane-scan-v1-'+!!norm;return mat;}
// The regular shadow material sees a single bark map. Discard empty needle
// texels using the source atlas exactly as the colour shader does, so fixed
// bough projections never cast opaque cardboard rectangles on the ground.
export function cutoutStandDepth(bark,needles){
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:bark,alphaTest:.29,side:T.DoubleSide});
 depth.onBeforeCompile=sh=>{
  sh.uniforms.wmDepthNeedles={value:needles};
  sh.vertexShader='attribute float wmPart; varying float vWmDepthPart;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWmDepthPart=wmPart;');
  sh.fragmentShader='varying float vWmDepthPart; uniform sampler2D wmDepthNeedles;\n'+sh.fragmentShader.replace('#include <map_fragment>','if(vWmDepthPart>1.5)diffuseColor.a*=texture2D(wmDepthNeedles,vMapUv).a;');
 };depth.customProgramCacheKey=()=>'montane-leaf-cutout-depth-v1';return depth;
}
export function createMontaneStand(scene,trees,{loadTexture,fetchFn=globalThis.fetch,now=()=>performance.now(),baseGround=null,closure=null,enableBough=typeof document!=='undefined',enableGrowth=typeof document!=='undefined',enableSpecimen=typeof document!=='undefined',enableStrata=typeof document!=='undefined'}={}){
 const forms=new Map(trees.filter(standEligible).map(t=>[t,standForm(t)]).filter(p=>p[1])),candidates=[...forms.keys()];
 const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),m=new T.Matrix4(),col=new T.Color(),up=new T.Vector3(0,1,0),leanAxis=new T.Vector3(1,0,0),leanQ=new T.Quaternion(),batches=new Map();
 const strataModule=enableStrata&&enableGrowth&&enableBough?import('./stand-strata.mjs').catch(()=>null):null;
 let strata=null,profiles=null;const lastRows=new Map();
 let boughState=enableBough?'idle':'disabled',pineState=enableSpecimen&&enableGrowth?'idle':'disabled';
 let selected=new Set(),state='idle',attempts=0,retryAt=0,closeTriangles=0,total=0,counts=[0,0,0,0],growth=false,oldGrowth=null,moduleSettled=false;const loader=loadTexture??(u=>new T.TextureLoader().loadAsync(u.href));
 function load(){if(state==='ready'||state==='loading'||attempts>=2||now()<retryAt||(!loadTexture&&typeof document==='undefined')||!candidates.length)return;
  state='loading';attempts++;const crownPromise=enableBough?Promise.resolve(boughModule??import('./mature-bough.mjs')).then(async mod=>mod?{mod,data:await mod.loadBough(fetchFn,loader)}:null).catch(()=>null):null;if(enableBough)boughState='loading';const cancelCrown=()=>{if(crownPromise)crownPromise.then(pack=>pack?.data?.map.dispose());if(enableBough)boughState='fallback';};const assets={};for(const k of kinds)for(const l of levels)assets[k+'-'+l+'Geom']=[k+'-'+l+'.bin',true];
  Object.assign(assets,{firBark:['bark.webp',false,old],firTrunk:['fir-trunk.webp'],firNorm:['fir-normal.webp'],pineBark:['pine-bark.webp'],pineTrunk:['trunk.webp',false,old],pineNorm:['pine-normal.webp'],firNear:['twigs.webp',false,old],firMid:['fir-mid.webp'],pineNear:['pine-near.webp'],pineMid:['pine-mid.webp']});
  const loadOne=async([key,[name,isGeo,dir=base]])=>{const u=new URL(name,dir);if(isGeo){const r=await fetchFn(u,{mode:'same-origin',signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('missing stand mesh');return [key,decodeStandMesh(await r.arrayBuffer())];}
   let timer,expired=false,t;try{t=await Promise.race([Promise.resolve().then(()=>loader(u)).then(tex=>{if(expired){tex.dispose();throw Error('stale texture');}return tex;}),new Promise((_,reject)=>timer=setTimeout(()=>{expired=true;reject(Error('texture timeout'));},60000))]);}finally{clearTimeout(timer);}
   t.colorSpace=key.endsWith('Norm')?T.NoColorSpace:T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;return [key,t];};
  // New wood replaces six original textures. Do not download/decode both
  // sets on the healthy path. Start all common geometry/needle assets now;
  // if optional wood fails, retain the old tier until its originals settle.
  const improve=enableGrowth,entries=Object.entries(assets),deferred=improve?entries.filter(([key])=>/(Bark|Trunk|Norm)$/.test(key)):[],common=improve?entries.filter(([key])=>!/(Bark|Trunk|Norm)$/.test(key)):entries;
  // Healthy loads never download both near-pine atlases. A missing/slow
  // optional pair falls back to the old mesh AND old matching cutout together.
  const pine=enableSpecimen&&improve,spare=pine?common.filter(([key])=>key==='pineNear'||key==='pine-nearGeom'):[],shared=pine?common.filter(e=>!spare.includes(e)):common;
  const pineRows=async()=>{if(!pine)return [];pineState='loading';let timer;
   try{const mod=await Promise.race([pineModule??import('./specimen-pine.mjs'),new Promise(resolve=>timer=setTimeout(()=>resolve(null),12000))]);
    const opt=await mod?.loadSpecimenPine(fetchFn,loader,decodeStandMesh);
    if(opt){pineState='ready';return [['pineNear',opt.map],['pine-nearGeom',opt.geo]].map(value=>({status:'fulfilled',value}));}
   }catch{}finally{clearTimeout(timer);}
   pineState='fallback';return await Promise.allSettled(spare.map(loadOne));
  };
  const rowsPromise=Promise.all([Promise.allSettled(shared.map(loadOne)),pineRows()]).then(([r,p])=>r.concat(p));
  Promise.all([rowsPromise,improve?optionalWoodModule().then(m=>{oldGrowth=m;moduleSettled=true;return m?.loadOldGrowth(fetchFn,loader)??null;}).catch(()=>null):null]).then(async([rows,extra])=>{if(rows.some(r=>r.status==='rejected')){for(const r of rows)if(r.status==='fulfilled')r.value[1].dispose();oldGrowth?.disposeGrowth(extra);cancelCrown();state='fallback';retryAt=now()+1800;return;}
   if(pine&&pineState==='ready'&&!extra){const fallback=await Promise.allSettled(spare.map(loadOne));const keys=new Set(spare.map(([k])=>k));
    for(const r of rows)if(keys.has(r.value[0]))r.value[1].dispose();rows=rows.filter(r=>!keys.has(r.value[0])).concat(fallback);pineState='fallback';
    if(fallback.some(r=>r.status==='rejected')){for(const r of rows)if(r.status==='fulfilled')r.value[1].dispose();cancelCrown();state='fallback';retryAt=now()+1800;return;}
   }
   const a=Object.fromEntries(rows.map(r=>r.value)),prepared=[];
   for(const k of kinds)for(const l of levels){const tag=k+'-'+l,oldGeo=a[tag+'Geom'],cohort=l==='mid'?clusters?.clusterMesh(oldGeo,k):null;prepared.push({k,l,tag,oldGeo,cohort,geo:cohort??oldGeo});}
   // Whole stand remains the previous model when ANY optional map or bole
   // fails. No trunks disappear during connection loss or a partial load.
   if(extra){const replacements=[];try{for(const item of prepared)replacements.push(oldGrowth.shapeMatureCrown(oldGrowth.replaceBole(item.geo,extra[item.tag],item.k),item.k));growth=true;prepared.forEach((item,i)=>{item.geo.dispose();item.geo=replacements[i];});}
    catch{replacements.forEach(g=>g.dispose());oldGrowth.disposeGrowth(extra);extra=null;}}
   if(!growth&&deferred.length){
    const original=await Promise.allSettled(deferred.map(loadOne));
    if(original.some(r=>r.status==='rejected')){
     const dispose=new Set(Object.values(a));for(const item of prepared)dispose.add(item.geo);
     for(const r of original)if(r.status==='fulfilled')dispose.add(r.value[1]);
     for(const v of dispose)v.dispose?.();cancelCrown();state='fallback';retryAt=now()+1800;return;
    }
    Object.assign(a,Object.fromEntries(original.map(r=>r.value)));
   }
   for(const {k,l,tag,oldGeo,cohort,geo} of prepared){const bark=growth?extra[k+'-wood-atlas']:a[k+'Bark'],trunk=growth?extra[k+'-bark']:a[k+'Trunk'],norm=growth?extra[k+'-normal']:a[k+'Norm'];
    const mat=cohort?clusters.clusterMaterial(bark,trunk,a[k+'Mid'],k):material(bark,trunk,a[k+(l==='near'?'Near':'Mid')],l==='near'?norm:null);
    const mesh=new T.InstancedMesh(geo,mat,MAX);if(cohort)oldGeo.dispose();mesh.name='Montane '+tag;if(growth){mesh.userData.wmOldGrowthAnchor=true;mesh.userData.wmBoleFaces=geo.userData.boleFaces;oldGrowth.installGrowthShape(mat,geo,MAX);}
    if(l==='near'){mesh.userData.localShadowCaster=true;mesh.userData.localShadowReceiver=true;mesh.customDepthMaterial=cutoutStandDepth(bark,a[k+'Near']);if(growth)oldGrowth.installGrowthShape(mesh.customDepthMaterial,geo,MAX);}
    mesh.visible=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);batches.set(tag,mesh);}
   state='ready';
   // Both old meshes are playable while the independently fetched crown is pending.
   if(crownPromise)crownPromise.then(pack=>{const data=pack?.data;if(!growth||!data){data?.map.dispose();boughState='fallback';return;}
    const rows=[];try{for(const l of levels){
     const mesh=batches.get('fir-'+l),original=mesh.geometry;
     const geo=pack.mod.graft(original,data[l]),bark=extra['fir-wood-atlas'],trunk=extra['fir-bark'],normal=extra['fir-normal'];
     const mat=l==='mid'?clusters.clusterMaterial(bark,trunk,data.map,'fir'):material(bark,trunk,data.map,normal);oldGrowth.installGrowthShape(mat,geo,MAX);
     const d=l==='near'?cutoutStandDepth(bark,data.map):null;if(d)oldGrowth.installGrowthShape(d,geo,MAX);
     const a=original.getAttribute('wmStemScale'),b=geo.getAttribute('wmStemScale');b.array.set(a.array);b.needsUpdate=true;
     rows.push({mesh,original,geo,mat,d});
    }}catch{rows.forEach(o=>{o.geo.dispose();o.mat.dispose();o.d?.dispose();});data.map.dispose();boughState='fallback';return;}
    for(const {mesh,original,geo,mat,d} of rows){const old=mesh.material,depth=mesh.customDepthMaterial;mesh.geometry=geo;mesh.material=mat;if(d)mesh.customDepthMaterial=d;mesh.computeBoundingSphere();original.dispose();old.dispose();depth?.dispose();}
    boughState='ready';
    // Only upgrade a complete, authentic stand; a missing optional module,
    // Fir B atlas, or old-growth root leaves v62 intact. Never delay the
    // established assets for this import, including on a slow connection.
    if(strataModule)strataModule.then(mod=>{if(!mod)return;
     const measured=mod.measureStand(trees,candidates);
     for(const mesh of batches.values()){mod.prepareStrata(mesh.geometry,MAX);mod.applyStrataMaterial(mesh.material);if(mesh.customDepthMaterial)mod.applyStrataMaterial(mesh.customDepthMaterial);
      mod.writeStrata(mesh,lastRows.get(mesh)??[],measured);mesh.computeBoundingSphere();}
     strata=mod;profiles=measured;
     for(const [tag,mesh] of batches)closure?.register(mesh.material,tag.endsWith('-mid')?'stem-mid':'stem-near');
    });
   });
  });
 }
 function update(x,z,near,detail){
  if(state!=='ready')return false;const next=new Set(standPicks(candidates,x,z,selected)),lists=new Map([...batches.keys()].map(k=>[k,[]]));closeTriangles=0;total=0;
  for(const t of near)if(forms.has(t)&&next.size<MAX)next.add(t);
  for(const t of next){const k=forms.get(t).kind+'-'+(detail.has(t)?'near':'mid');lists.get(k).push(t);const n=batches.get(k).geometry.index.count/3;if(near.has(t))closeTriangles+=n;total+=n;}
  let changed=next.size!==selected.size||[...next].some(t=>!selected.has(t));selected=next;counts=[];
  for(const [key,arr]of lists){const mesh=batches.get(key);counts.push(arr.length);if(mesh.count!==arr.length)changed=true;mesh.count=arr.length;mesh.visible=!!arr.length;
   for(let i=0;i<arr.length;i++){const t=arr[i],[x,y,z,w,a,h=w,tint=1]=t,form=forms.get(t),d=growth?(form.matureDimensions??=oldGrowth.growthDimensions(t,form)):{width:w*form.width,height:h*form.height,lean:0},ground=growth&&baseGround?(form.originalGround??=baseGround(x,z)):y;q.setFromAxisAngle(up,a);if(growth){q.multiply(leanQ.setFromAxisAngle(leanAxis,d.lean));mesh.geometry.getAttribute('wmStemScale').setX(i,d.stem);}mesh.setMatrixAt(i,m.compose(p.set(x,Number.isFinite(ground)?ground-.045:y-.045,z),q,s.set(d.width,d.height,d.width)));const c=tint*form.tint;mesh.setColorAt(i,col.setRGB(c,c,c));}
   if(strataModule)lastRows.set(mesh,arr);if(strata)strata.writeStrata(mesh,arr,profiles);
   if(arr.length){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;if(growth)mesh.geometry.getAttribute('wmStemScale').needsUpdate=true;mesh.computeBoundingSphere();}}
  return changed;}
 return {load,update,get closureReady(){return !!strata&&pineState==='ready';},get pineState(){return pineState},get boughState(){return boughState},get growthState(){return !enableGrowth||moduleSettled&&!oldGrowth?'disabled':state==='ready'?(growth?'ready':'fallback'):state},get selected(){return selected},get state(){return state},get closeTriangles(){return closeTriangles},get triangles(){return total},get counts(){return counts}};}
