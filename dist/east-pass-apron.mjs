// Mixed-age woodland edge and genuine scanned alpine meadow at Đèo Gió.
// No changed terrain geometry, collision, route, texture download or update loop.
import * as T from './vendor/three.module.min.js';
import {registerApronAnchorRows} from './apron-anchor-rows.mjs';
import {roadX,WATER,fb,smooth,seedRand,stops} from './world.mjs';
import {decodeBoughVolume} from './bough-volume.mjs';
import {spruceGeometry} from './forest.mjs';
import {tuftGeometry,meadowLeafGeometry} from './understory.mjs';
import {fernGeometry} from './north-verge.mjs';
const forestEdge=await import('./forest-edge-ecology.mjs').then(m=>m.arrangeForestEdge).catch(()=>null);

export const eastApronBounds=Object.freeze([-720,480,475,365]),W=228,H=176;
const TAU=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),fade=(a,b,x)=>1-smooth(a,b,x);
const mix=(a,b,x)=>a+(b-a)*x;
export function eastApronZone(x,z,y,slope=0){
 const d=x-roadX(z);
 return smooth(9.6,18,d)*fade(230,282,d)*smooth(495,530,z)*fade(792,824,z)*
   smooth(WATER+2.5,WATER+7,y)*fade(.62,1.12,slope);
}
// Keep the central lake overlook open, including crown width at its edge.
export function lakeViewClear(x,z,r=0){
 const dx=x-(roadX(stops[0].z)-2),dz=stops[0].z-z,d=Math.hypot(dx,dz);
 const a=Math.atan2(dx,dz)*180/Math.PI,margin=Math.asin(Math.min(.99,r/Math.max(.1,d)))*180/Math.PI;
 return a+margin<33||a-margin>69;
}
function index(roots=[],rocks=[]){
 let journal=null;
 const unit=12,bins=new Map(),get=(i,j)=>bins.get(i+':'+j)??[],put=(x,z,r,c=0)=>{
  const k=Math.floor(x/unit)+':'+Math.floor(z/unit);
  if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,r,c]);if(journal)journal.push(k);};
 for(const [x,,z,w] of roots)put(x,z,Math.max(.8,w*.105),Math.max(3,w*.30));
 for(const [x,,z,w] of rocks)put(x,z,Math.max(.25,w*.84),-1);
 function nearby(x,z,r,fn){
  const i=Math.floor(x/unit),j=Math.floor(z/unit),n=Math.ceil((r+13)/unit);
  for(let b=-n;b<=n;b++)for(let a=-n;a<=n;a++)for(const p of get(i+a,j+b))fn(p,Math.hypot(x-p[0],z-p[1]));
 }
 // Transactions record only newly planted stems, never copy thousands of pre-existing roots.
 return {put,begin(){journal=[];},commit(){journal=null;},rewind(){if(!journal)return;
  for(let i=journal.length-1;i>=0;i--){const k=journal[i],list=bins.get(k);list.pop();if(!list.length)bins.delete(k);}journal=null;
 },clear(x,z,r){let ok=true;nearby(x,z,r,(p,d)=>{if(d<p[2]+r)ok=false;});return ok;},
  habitat(x,z){let crown=0,stone=0;nearby(x,z,12,(p,d)=>{
   if(p[3]>0)crown=1-(1-crown)*(1-.86*fade(.23,1,d/p[3]));
   else stone=Math.max(stone,fade(.7,2.1,d/p[2]));
  });return [crown,stone];}};
}
const slopeAt=(ground,x,z)=>Math.hypot(ground(x+2,z)-ground(x-2,z),ground(x,z+2)-ground(x,z-2))/4;
export function eastApronHabitat(x,z,y,slope,crown=0,stone=0){
 const zone=eastApronZone(x,z,y,slope);
 const coarse=fb(x*.105+8,z*.124-17),fine=fb(x*.36-15,z*.31+8);
 const turf=smooth(.25,.66,.60*coarse+.40*fine)*(1-.65*crown)*(1-.47*stone);
 const mineral=clamp(.69*smooth(.46,.86,slope)+.46*stone+.27*smooth(.59,.80,1-coarse)*(1-crown));
 return [zone,turf,mineral,crown];
}
export function planEastApron(ground,roots=[],rocks=[],arrange=forestEdge){
 const rnd=seedRand(759313),trees=[],herbs=[];const occupied=index(roots,rocks);if(arrange)occupied.begin();
 // Broad uneven clumps on the near shoulder and south/east slopes, not a
 // uniformly spattered forest. The gap points toward the real lake.
 const stands=[[64,641,28,35,17],[37,706,21,25,10],[110,717,35,36,12],[177,758,40,28,10],[195,588,42,35,11],[80,558,27,23,8],[243,696,30,32,9]];
 for(const [offset,zc,rx,rz,limit] of stands){
  let n=0;
  for(let k=0;k<400&&n<limit&&trees.length<72;k++){
   const a=rnd()*TAU,r=Math.sqrt(rnd()),z=zc+Math.sin(a)*rz*r,d=offset+Math.cos(a)*rx*r,x=roadX(z)+d;
   const y=ground(x,z),s=slopeAt(ground,x,z),mature=rnd()<.65,age=rnd();
   const h=mature?11.0+9.5*age:2.35+4.7*age,w=h*(1.13+.27*rnd()),rad=Math.max(1.45,w*.15);
   if(!Number.isFinite(y+s)||y<WATER+4||s>.66||d<24+rad||eastApronZone(x,z,y,s)<.60||!lakeViewClear(x,z,w*.30)||!occupied.clear(x,z,rad))continue;
   occupied.put(x,z,rad,w*.32);trees.push([x,y-.025,z,w,rnd()*TAU,h,.86+.17*rnd()]);n++;
  }
 }
 // Denser meadow at the actual near road margin and softer vegetation in
 // the tree-clump fingers; compact heaths deliberately retain bare soil.
 const candidates=[],counts={grass:0,weed:0,fern:0};
 function offer(x,z,group){
  const near=group===0;
  const y=ground(x,z),s=slopeAt(ground,x,z),d=x-roadX(z),[crown,stone]=occupied.habitat(x,z);
  const [zone,turf,mineral]=eastApronHabitat(x,z,y,s,crown,stone);
  if(!Number.isFinite(y+s)||y<WATER+2.7||d<9.4||s>.72||zone<(near?.02:.44)||!occupied.clear(x,z,.49))return;
  const colony=smooth(.31,.64,fb(x*.31+31,z*.27-9)),chance=clamp((near?.15:.10)+.40*turf+.60*colony-.48*mineral);
  if(rnd()>chance)return;
  const wet=smooth(.36,.76,fb(x*.18+6,z*.13-19))*.62+.38*crown,sp=rnd();
  const kind=wet>.48&&sp<.19?'fern':sp<.30?'weed':'grass';
  // Camera-near photographed clumps have real blade/leaf scale, not a
  // sprinkling of tiny dark dots at fifty metres.
  const scale=(kind==='fern'?1.55:kind==='weed'?1.4:1.72)*(.80+.76*rnd())*(near?1.12:.95),sy=scale*(.76+.43*rnd());
  if(!occupied.clear(x,z,scale*(kind==='fern'?.36:kind==='weed'?.27:.26)))return;
  candidates.push([group,rnd(),kind,[x,y-.024,z,scale,rnd()*TAU,sy,.82+.20*rnd()]]);
 }
 // Three distinct habitat scales. Concentrate real grass/fern patches
 // mostly within walking distance of the initial overlook; far vegetation
 // uses the actual photographed terrain instead of tiny scattered sprites.
 for(let z=552;z<730;z+=1.15)for(let d=9.7;d<29;d+=1.25){
  const Z=z+rnd()*1.15;offer(roadX(Z)+d+rnd()*1.25,Z,0);
 }
 for(let z=525;z<790;z+=2.5)for(let d=29;d<91;d+=2.5){
  const Z=z+rnd()*2.5;offer(roadX(Z)+d+rnd()*2.5,Z,1);
 }
 for(let z=520;z<814;z+=5.5)for(let d=91;d<265;d+=5.5){
  const Z=z+rnd()*5.5;offer(roadX(Z)+d+rnd()*5.5,Z,2);
 }
 let fringe=0,mid=0,far=0;
 for(const [group,,kind,row] of candidates.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
  if(group===0&&fringe>=620||group===1&&mid>=415||group===2&&far>=225)continue;
  if(herbs.length>=1260||counts[kind]>={grass:970,weed:180,fern:110}[kind])continue;
  herbs.push([kind,row]);counts[kind]++;if(!group)fringe++;else if(group===1)mid++;else far++;
 }
 // Replay the established vertical/horizontal placement constraints on real survey clusters.
 // Failed module import or insufficient free positions leaves the v61 plan fully intact.
 if(arrange){
  occupied.rewind();occupied.begin();const next=occupied,arranged=arrange(trees,(d,z,w,h,rot,tint,absoluteX)=>{
   const x=absoluteX??(roadX(z)+d),y=ground(x,z),s=slopeAt(ground,x,z),rad=Math.max(1.45,w*.15);
   if(!Number.isFinite(y+s)||y<WATER+4||s>.66||x-roadX(z)<24+rad||eastApronZone(x,z,y,s)<.60||!lakeViewClear(x,z,w*.30)||!next.clear(x,z,rad))return null;
   next.put(x,z,rad,w*.32);return [x,y-.025,z,w,rot,h,tint];
  });
  if(arranged){occupied.commit();return {trees:arranged,herbs,fringe,meadowHistory:trees};}
  else{occupied.rewind();for(const [x,,z,w] of trees)occupied.put(x,z,Math.max(1.45,w*.15),w*.32);}
 }
 return {trees,herbs,fringe};
}
export function eastApronField(ground,roots,rocks){
 const spatial=index(roots,rocks),[X,Z,w,h]=eastApronBounds,rgba=new Uint8Array(W*H*4);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=X+(i+.5)*w/W,z=Z+(j+.5)*h/H,y=ground(x,z),s=slopeAt(ground,x,z);
  const [c,r]=spatial.habitat(x,z);
  rgba.set(eastApronHabitat(x,z,y,s,c,r).map(a=>Math.round(255*clamp(a))),4*(j*W+i));
 }
 return {rgba,width:W,height:H,bounds:eastApronBounds};
}
// Reuse the already resident CC0 material scans. Exactly one new bounded
// field sampler, no extra material textures or render pass. Real compact
// arrays use their existing image slices; full materials use shared maps.
export function makeEastApronArt(field){
 const tex=new T.DataTexture(field.rgba,W,H,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 const b={value:new T.Vector4(...field.bounds)},fieldUniform={value:tex},targets=new Set();let swardShader='',revert=null;
 function tag(m){
  // Subsequent older compositors may capture the current custom cache-key
  // string. Material defines also participate in Three's real program key.
  // Never let a sampler2D program survive a switch to sampler2DArray.
  if(swardShader){m.defines??={};m.defines.WM_EAST_SWARD_ARRAY=1;}
  else if(m.defines)delete m.defines.WM_EAST_SWARD_ARRAY;
 }
 function upgrade(v,code,notice){
  fieldUniform.value=v;swardShader=code;revert=notice;for(const m of targets){tag(m);m.needsUpdate=true;}
 }
 function rollback(){if(!swardShader)return false;
  const failed=fieldUniform.value;fieldUniform.value=tex;swardShader='';for(const m of targets){tag(m);m.needsUpdate=true;}
  revert?.();revert=null;failed.dispose();return true;
 }
 function install(mat,mode='full'){
  targets.add(mat);tag(mat);
  const old=mat.onBeforeCompile,key=mat.customProgramCacheKey.call(mat);
  mat.onBeforeCompile=function(s,r){
   old.call(this,s,r);s.uniforms.wmEastApron=fieldUniform;s.uniforms.wmEastApronBounds=b;
   s.vertexShader='varying vec2 vWmEastApron;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWmEastApron=position.xz;');
   const compact=!!s.uniforms.wmCompatColor,full=!!s.uniforms.wmMeadowColor&&!!s.uniforms.wmFirEarthColor;
   let colors=compact?`
    grassRGB=texture(wmCompatColor,vec3(uvT,4.)).rgb*vec3(.63,.88,.51);
    soilRGB=mix(texture(wmCompatColor,vec3(uvD,1.)).rgb,texture(wmCompatColor,vec3(uvD,2.)).rgb,.36)*vec3(1.12,1.03,.87);
    if(wmEastNear){grassN=texture(wmCompatSurface,vec3(uvT,4.)).xy*2.-1.;soilN=texture(wmCompatSurface,vec3(uvD,2.)).xy*2.-1.;}`:
    full?`
    if(wmMeadowReady>.1){grassRGB=texture2D(wmMeadowColor,uvT).rgb*vec3(.63,.88,.51);if(wmEastNear)grassN=texture2D(wmMeadowNormal,uvT).xy*2.-1.;}
    if(wmFirSoilReady>.5){soilRGB=texture2D(wmFirEarthColor,uvD).rgb*vec3(1.04,.96,.78);if(wmEastNear)soilN=texture2D(wmFirEarthNormal,uvD).xy*2.-1.;}`:'';
   const body=swardShader||`
    vec2 ep=vWmEastApron,eu=(ep-wmEastApronBounds.xy)/wmEastApronBounds.zw;
    float wmEastMix=0.;vec2 wmEastN=vec2(0.);
    if(all(greaterThan(eu,vec2(0.)))&&all(lessThan(eu,vec2(1.)))){
     vec4 ef=texture2D(wmEastApron,eu);
     wmEastMix=ef.r*.97;
     if(wmEastMix>.001){
      vec2 wobble=.52*vec2(sin(ep.y*.36+ep.x*.14),sin(ep.x*.19-ep.y*.28));
      vec2 uvT=(ep+wobble)/2.,uvD=vec2(.79*ep.x+.61*ep.y,-.61*ep.x+.79*ep.y)/1.65;
      bool wmEastNear=length(ep-cameraPosition.xz)<100.;
      vec3 aggregate=vec3(.12,.094,.065),grassRGB=vec3(.13,.18,.065),soilRGB=vec3(.092,.065,.041);
      vec2 baseN=vec2(0.),grassN=vec2(0.),soilN=vec2(0.);
      #ifdef USE_MAP
       aggregate=texture2D(map,(ep-.46*wobble)/3.1).rgb;
       aggregate=mix(aggregate,vec3(.12,.094,.065),step(.94,min(aggregate.r,min(aggregate.g,aggregate.b))));
       grassRGB=aggregate*vec3(.78,1.17,.51);soilRGB=aggregate*vec3(.85,.76,.62);
       #ifdef USE_NORMALMAP
        if(wmEastNear){baseN=texture2D(normalMap,ep/3.1).xy*2.-1.;grassN=soilN=baseN;}
       #endif
      #endif
      ${colors}
      float wmEastTurfMix=ef.g*(1.-.69*ef.b),rubble=ef.b;
      vec3 organic=mix(soilRGB,grassRGB,wmEastTurfMix);
      vec3 stone=aggregate*vec3(1.27,1.15,1.02);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(organic,stone,rubble)*mix(1.,.72,ef.a),wmEastMix);
      roughnessFactor=mix(roughnessFactor,.98,wmEastMix);
      wmEastN=mix(mix(soilN,grassN,wmEastTurfMix),baseN,rubble);
     }
    }
   `;
   // Generic terrain only: the specialized western and close gravel
   // programs remove this entire insertion, retaining their old shaders.
   const target=!compact&&s.fragmentShader.includes('vec2 wmWideMicro=vec2(0.);')?'vec2 wmWideMicro=vec2(0.);':'#include <normal_fragment_begin>';
   s.fragmentShader=(swardShader?'uniform highp sampler2DArray wmEastApron;':'uniform sampler2D wmEastApron;')+'uniform vec4 wmEastApronBounds;varying vec2 vWmEastApron;\n'+s.fragmentShader.replace(target,body+(swardShader?'\n':'')+target)
    .replace('#include <clearcoat_normal_fragment_begin>','if(wmEastMix>.001)normal=normalize(mix(normal,normalize(nonPerturbedNormal+mat3(viewMatrix)*vec3(wmEastN.x,0.,-wmEastN.y)*.76),wmEastMix));\n#include <clearcoat_normal_fragment_begin>');
  };
  mat.customProgramCacheKey=()=>key+':east-apron-cc0-v1:'+mode+(swardShader?':surveyed-sward-v1':'');mat.needsUpdate=true;
 }
 return {install,field,upgrade,rollback};
}
export function roadsideDistricts(rows,size=384){
 const groups=new Map();
 for(const t of rows){const k=Math.floor(t[2]/size);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t);}
 return [...groups.values()];
}
export function createEastApronPlanting(scene,plan,addInst,botany){
 // Branch and solid trunk geometry from existing CC0 fir source.
 const treeBuckets=new Map();
 for(const row of plan.trees){const k=Math.floor(row[0]/112)+':'+Math.floor(row[2]/112);if(!treeBuckets.has(k))treeBuckets.set(k,[]);treeBuckets.get(k).push(row);}
 const fallback=spruceGeometry(2,77511),foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 foliage.userData.surveyDiffuse=true;
 const trunk=new T.CylinderGeometry(.013,.035,1,6).translate(0,.48,0),bark=new T.MeshLambertMaterial({color:0x493b29});
 const treeMeshes=[],trunks=[];
 for(const rows of treeBuckets.values()){
  const m=addInst(scene,fallback.foliage,foliage,rows,0xffffff),t=addInst(scene,trunk,bark,rows,0xffffff);
  m.name='East apron fir / source boughs';t.name='East apron fir / fallback stem';treeMeshes.push(m);trunks.push(t);
 }
 let treeState='loading',plantState=botany?'loading':'fallback';
 const root=new URL('./media/descent-canopy/',import.meta.url);
 const mapLoad=new Promise((resolve,reject)=>{
  let expired=false;const timer=setTimeout(()=>{expired=true;reject(Error('East bough image timeout'));},30000);
  new T.TextureLoader().loadAsync(new URL('bough-volume.webp',root).href).then(t=>{clearTimeout(timer);if(expired)t.dispose();else resolve(t);},e=>{clearTimeout(timer);if(!expired)reject(e);});
 });
 Promise.allSettled([fetch(new URL('bough-volume.bin',root),{signal:AbortSignal.timeout(30000)}).then(r=>{if(!r.ok)throw Error('Missing bough geometry');return r.arrayBuffer();}).then(decodeBoughVolume),mapLoad]).then(results=>{
  if(results.some(r=>r.status!=='fulfilled')){for(const r of results)if(r.status==='fulfilled')r.value.dispose();treeState='fallback';return;}
  const [g,map]=results.map(r=>r.value);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
  foliage.map=map;foliage.vertexColors=false;foliage.alphaTest=.31;foliage.alphaToCoverage=true;foliage.needsUpdate=true;
  for(const mesh of treeMeshes){mesh.geometry=g;mesh.computeBoundingSphere();}
  trunks.forEach(t=>{t.visible=false;});treeState='ready';
 });
 const buckets=new Map(),plantMeshes=[];
 for(const [kind,row] of plan.herbs){
  const k=kind+':'+(row[2]<635?'north':'south');
  if(!buckets.has(k))buckets.set(k,{kind,rows:[]});buckets.get(k).rows.push(row);
 }
 const originals={grass:tuftGeometry(1,true),weed:meadowLeafGeometry(),fern:fernGeometry()};
 for(const {kind,rows} of buckets.values()){
  const m=addInst(scene,originals[kind].clone(),new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}),rows,0xffffff);
  m.name='East apron herb '+kind;registerApronAnchorRows(m);plantMeshes.push([kind,m]);
 }
 botany?.prepare().then(pack=>{
  if(!pack){plantState='fallback';return;}
  for(const kind of ['grass','weed','fern']){
   const same=plantMeshes.filter(([k])=>k===kind).map(([,m])=>m);
   if(!same.length)continue;const first=same[0];
   if(botany.installField(first,kind,pack)){
    first.computeBoundingSphere();
    for(const m of same.slice(1)){m.geometry.dispose();m.material.dispose();m.geometry=first.geometry;m.material=first.material;m.computeBoundingSphere();}
   }
  }
  plantState='ready';
 });
 const meshes=[...treeMeshes,...trunks,...plantMeshes.map(([,m])=>m)];
 return {get settledMeshes(){return treeState==='ready'&&plantState==='ready'?meshes:null;},get treeState(){return treeState;},get plantState(){return plantState;},get triangles(){return meshes.filter(m=>m.visible).reduce((n,m)=>n+m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);}};
}
