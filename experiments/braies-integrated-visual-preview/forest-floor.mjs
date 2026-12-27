// Optional standalone Braies inner forest floor: one opaque native ground,
// real registered CC0 scans and physically rooted source plant/wood/stone
// geometry. Never changes the surveyed TIN, water, trees or player collision.
import * as T from './vendor/three.module.min.js';
import {loadGroundScans} from './terrain-render.mjs';
import {FLOOR_FIELD_SIZE,PLANT_KINDS,floorBudget,indexFloorPlan,selectFloorRows,selectStones,mossCells,selectMossCells} from './forest-floor-data.mjs';
import {decodeFloorPlant,plantBounds,decodeFloorRelics,decodeFloorStones,mossGeometry,relicGeometry} from './forest-floor-geometry.mjs';
const BASE=new URL('./media/forest-floor/',import.meta.url),UP=new T.Vector3(0,1,0);
export const floorGroundSamplerBudget=3;
const fp=n=>new URL(n,BASE);
function arrayTexture(bytes,color){
 const q=new T.DataArrayTexture(bytes,512,512,4);q.format=T.RGBAFormat;q.type=T.UnsignedByteType;q.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;q.wrapS=q.wrapT=T.RepeatWrapping;q.minFilter=T.LinearMipmapLinearFilter;q.magFilter=T.LinearFilter;q.generateMipmaps=true;q.anisotropy=2;q.needsUpdate=true;return q;
}
function appendScan(base,extra,color){const a=base.image?.data;if(!(a instanceof Uint8Array)||a.length!==512*512*3*4||extra.length!==512*512*4)throw Error('Incomplete original/extra CC0 source layers');const b=new Uint8Array(a.length+extra.length);b.set(a);b.set(extra,a.length);return arrayTexture(b,color);}
function habitatTexture(bytes){if(bytes.length!==FLOOR_FIELD_SIZE**2*4)throw Error('Incomplete woodland habitat field');const t=new T.DataTexture(bytes,FLOOR_FIELD_SIZE,FLOOR_FIELD_SIZE,T.RGBAFormat,T.UnsignedByteType);t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
export function installFloorScans(mat,textures,extent){
 const old=mat.onBeforeCompile,key=mat.customProgramCacheKey.call(mat);
 mat.onBeforeCompile=function(s,r){old.call(this,s,r);Object.assign(s.uniforms,{braiesFloorColor:{value:textures.color},braiesFloorSurface:{value:textures.surface},braiesFloorHabitat:{value:textures.field},braiesFloorExtent:{value:extent}});
 s.vertexShader='attribute vec3 habitat;varying vec2 vFloorXZ;varying vec3 vFloorBase;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFloorXZ=position.xz;vFloorBase=habitat;');
 s.fragmentShader=`uniform highp sampler2DArray braiesFloorColor;uniform highp sampler2DArray braiesFloorSurface;uniform sampler2D braiesFloorHabitat;uniform float braiesFloorExtent;
 varying vec2 vFloorXZ;varying vec3 vFloorBase;
 vec2 floorRotate(vec2 v,vec2 cs){return vec2(cs.x*v.x-cs.y*v.y,cs.y*v.x+cs.x*v.y);}
 mat3 floorFrame(vec3 p,vec3 n,vec2 uv){
  vec3 a=dFdx(p),b=dFdy(p);vec2 s=dFdx(uv),t=dFdy(uv);vec3 bp=cross(b,n),ap=cross(n,a),x=bp*s.x+ap*t.x,y=bp*s.y+ap*t.y;float d=max(dot(x,x),dot(y,y));float q=d>1.e-10?inversesqrt(d):0.;return mat3(x*q,y*q,n);
 }
 void floorScan(vec2 p,float span,float layer,vec2 cs,float w,inout vec3 col,inout vec4 surf){
  if(w<=.00005)return;vec2 uv=floorRotate(p/span,cs);
  vec4 a=texture(braiesFloorColor,vec3(uv,layer)),b=texture(braiesFloorSurface,vec3(uv,layer));
  // Undo the UV rotation on tangent-space normal XY before physical blend.
  vec2 v=floorRotate(b.rg*2.-1.,vec2(cs.x,-cs.y));
  col+=a.rgb*w;surf+=vec4(v,b.ba)*w;
 }
`+s.fragmentShader;
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec2 fUV=vFloorXZ/(2.*braiesFloorExtent)+.5;
 float fEdge=braiesFloorExtent-max(abs(vFloorXZ.x),abs(vFloorXZ.y)),fBlend=smoothstep(0.,3.,fEdge);
 vec2 fP=vec2(vFloorXZ.x,-vFloorXZ.y);
 vec3 baseW=max(vFloorBase,vec3(0.));baseW/=max(.0001,baseW.x+baseW.y+baseW.z);
 vec3 floorC=vec3(0.);vec4 floorS=vec4(0.);float fContact=1.;
 if(fBlend<=.00001){
  // Exact original scan layer choice, scale and physical surface outside
  // the actual inner extent. No invented habitat on surveyed outer context.
  vec4 oldS=vec4(0.);
  if(baseW.x>.0001){floorC+=texture(braiesFloorColor,vec3(fP/4.5,0.)).rgb*baseW.x;oldS+=texture(braiesFloorSurface,vec3(fP/4.5,0.))*baseW.x;}
  if(baseW.y>.0001){floorC+=texture(braiesFloorColor,vec3(fP/3.5,1.)).rgb*baseW.y;oldS+=texture(braiesFloorSurface,vec3(fP/3.5,1.))*baseW.y;}
  if(baseW.z>.0001){floorC+=texture(braiesFloorColor,vec3(fP/3.001,2.)).rgb*baseW.z;oldS+=texture(braiesFloorSurface,vec3(fP/3.001,2.))*baseW.z;}
  floorS=vec4(oldS.rg*2.-1.,oldS.ba);
 }else{
  vec4 fHab=texture2D(braiesFloorHabitat,clamp(fUV,vec2(0.),vec2(1.)));
  vec4 fW=vec4(max(0.,1.-fHab.r-fHab.g-fHab.b),fHab.b,fHab.r,fHab.g);
  // Continuous sparse simplex: drop the least important layer without
  // sorting or abrupt material boundaries. Retain rare four-way ties.
  float low=min(min(fW.x,fW.y),min(fW.z,fW.w));
  if(low<.22)fW=max(vec4(0.),fW-low-.012);
  fW/=max(.00001,dot(fW,vec4(1.)));
  fW=mix(vec4(baseW,0.),fW,fBlend);
  vec2 fWarp=vec2(fHab.r-fHab.g,fHab.b-fHab.r)*1.15*fBlend;
  // The final 3m at the native inner border blends unobtrusively to the
  // original outer scan. No change to geometry, substrate or survey bounds.
  floorScan(fP+fWarp,4.50,0.,normalize(mix(vec2(1.,0.),vec2(.93969,.34202),fBlend)),fW.x,floorC,floorS);
  floorScan(fP-fWarp*.68,3.50,1.,normalize(mix(vec2(1.,0.),vec2(.81915,-.57358),fBlend)),fW.y,floorC,floorS);
  floorScan(fP+fWarp*.82+vec2(9.3,-13.7)*fBlend,mix(3.001,3.,fBlend),2.,normalize(mix(vec2(1.,0.),vec2(.96593,-.25882),fBlend)),fW.z,floorC,floorS);
  floorScan(fP-fWarp*.96+vec2(-8.1,5.4)*fBlend,2.55,3.,vec2(.76604,.64279),fW.w,floorC,floorS);
  fContact=mix(1.,fHab.a,fBlend);
 }
 diffuseColor.rgb*=floorC;`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=clamp(floorS.b,mix(.55,.57,fBlend),1.);`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 fN=floorS.rg*mix(.68,.84,fBlend);vec3 fDetail=vec3(fN,sqrt(max(.002,1.-dot(fN,fN))));
 normal=normalize(floorFrame(-vViewPosition,normal,fP)*fDetail);`).replace('#include <aomap_fragment>',`#include <aomap_fragment>
 // Only material micro-AO and local physical root contact, not a painted
 // canopy/lighting simulation. Integrated lighting may disable its own duplicate.
 reflectedLight.indirectDiffuse*=mix(mix(.73,.69,fBlend),1.,clamp(floorS.a,0.,1.))*fContact;`);
 };mat.customProgramCacheKey=()=>key+':braies-woodland-four-scan-floor-v1';mat.needsUpdate=true;return mat;
}
// Cheap rooted wave only on near actual botanical geometry. No trig,
// scene copy, leaf draw per object or per-frame instance buffer writes.
function rootWind(material,uniform){
 const old=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(s,r){old.call(this,s,r);s.uniforms.floorWindTime=uniform;
 s.vertexShader='uniform float floorWindTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 #ifdef USE_INSTANCING
 float fPhase=fract(floorWindTime*.41+dot(instanceMatrix[3].xz,vec2(.137,.091)));
 float fWave=abs(2.*fPhase-1.);fWave=2.*fWave*fWave*(3.-2.*fWave)-1.;
 float fRoot=smoothstep(.012,.28,position.y);
 transformed.xz+=vec2(.024,.013)*fWave*fRoot;
 #endif`);
 };material.customProgramCacheKey=()=>key+':braies-floor-rooted-herb-breeze-v1';material.needsUpdate=true;return material;
}
const countTris=g=>g.index.count/3;
export function createForestFloor(scene,data,{terrain,renderer,fetchFn=globalThis.fetch,loadTexture,loadScans=loadGroundScans,enableRootContact=true,receiver=null,detail='full'}={}){
 // Optional balanced tier preserves every eligible near root by assigning
 // it the existing photographic middle geometry, not randomly thinning it.
 const budget=detail==='balanced'?{...floorBudget,nearRadius:9.5,nearTriangles:24500}:floorBudget;
 const state={status:'loading',error:null},meshes=[],materials=[],ownedTextures=new Set(),ownedGeometry=new Set(),groundPeers=new Map(),wind={value:0},verified=new WeakSet();
 let original=null,closed=false,installed=false,suppressed=false,visibleBefore=[],plan=null,index=null,bounds=null,nearB=[],midB=[],stoneB=[],mossB=[],mossPlan=[],relicFaces=0,lastX=Infinity,lastZ=Infinity,groundMaterial=null,stats={near:0,mid:0,stones:0,faces:0,draws:0,staticFaces:0,dropped:0},lastReceiver=receiver;
 const types=new Set([0x8b5e,0x8b60,0x8b5f,0x8b62,0x8dc1,0x8dc4,0x8dc5,0x8dca,0x8dcb,0x8dcc,0x8dcf,0x8dd2,0x8dd3,0x8dd4,0x8dd7]);
 const ownTex=t=>{if(closed){t.dispose();throw Error('Floor canceled');}ownedTextures.add(t);return t;},ownGeo=g=>{if(closed){g.dispose();throw Error('Floor canceled');}ownedGeometry.add(g);return g;},mat=m=>{materials.push(m);return m;};
 const bytes=async n=>{const r=await fetchFn(fp(n),{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Optional woodland asset missing: '+n);return new Uint8Array(await r.arrayBuffer());};
 const json=async n=>{const r=await fetchFn(fp(n),{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Optional woodland plan missing');return r.json();};
 const tex=async(n,col=true)=>{const load=loadTexture??(u=>new T.TextureLoader().loadAsync(u.href));const t=ownTex(await load(fp(n)));t.colorSpace=col?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=2;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;};
 const ab=v=>v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength);
 function add(m){meshes.push(m);return m;}
 function dispose(){closed=true;if(installed&&terrain.ground.material===groundMaterial)terrain.ground.material=original;for(const [m,old]of groundPeers)if(m.material===groundMaterial)m.material=old;groundPeers.clear();for(const m of meshes)scene.remove(m);for(const m of materials)m.dispose();for(const t of ownedTextures)t.dispose();for(const g of ownedGeometry)g.dispose();ownedTextures.clear();ownedGeometry.clear();installed=false;}
 function rollback(reason='Woodland floor unavailable'){if(suppressed&&terrain.ground.material===original)suppressed=false;dispose();stats={near:0,mid:0,stones:0,faces:0,draws:0,staticFaces:0,dropped:0};state.status='fallback';state.error=String(reason).slice(0,200);return false;}
 function surface(name,map,normal=null,alpha=false){return mat(new T.MeshStandardMaterial({name,map,normalMap:normal,normalScale:new T.Vector2(.74,.74),roughness:.96,metalness:0,side:alpha?T.DoubleSide:T.FrontSide,alphaTest:alpha ? .31 : 0,alphaToCoverage:alpha,vertexColors:false}));}
 function batch(name,g,material,n){const m=add(new T.InstancedMesh(g,material,Math.max(1,n)));m.name=name;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.visible=false;return {m,rows:[]};}
 const tmp=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),qY=new T.Quaternion(),n=new T.Vector3(),s=new T.Vector3(),color=new T.Color();
 function fill(b,rows,stone=false){
  if(b.rows.length===rows.length&&b.rows.every((v,i)=>v===rows[i]))return;
  b.rows=rows;const {m}=b;if(rows.length>m.instanceMatrix.count)throw Error('Woodland instance capacity exceeded');
  for(let i=0;i<rows.length;i++){const t=rows[i];q.setFromUnitVectors(UP,n.fromArray(t.normal).normalize()).multiply(qY.setFromAxisAngle(UP,t.a));
   let y=t.y;if(stone){const g=m.geometry,scale=t.radius/g.userData.floorRadius;s.setScalar(scale);y-=g.boundingBox.min.y*scale+.018+t.radius*.11;}
   else s.set(t.sx,t.sy,t.sx);
   m.setMatrixAt(i,tmp.compose(p.set(t.x,y,t.z),q,s));if(!stone)m.setColorAt(i,color.setRGB(t.tint,t.tint,t.tint));
  }
  m.count=rows.length;m.visible=m.count>0;if(m.count){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere();m.boundingSphere.radius+=stone ? .02 : .16;}
 }
 function update(x,z,time=0,force=false){
  if(typeof time==='boolean'){force=time;time=0;}wind.value=Number.isFinite(time)?time:0;
  if(!installed||suppressed||!Number.isFinite(x+z)||(!force&&Math.hypot(x-lastX,z-lastZ)<floorBudget.updateStep))return stats;
  lastX=x;lastZ=z;
  const sel=selectFloorRows(plan,x,z,bounds.map(b=>b.nearTriangles),budget,index),stones=selectStones(plan,x,z);
  // Stable original plant row order even when camera moves within a colony.
  for(let i=0;i<PLANT_KINDS.length;i++){fill(nearB[i],sel.near[i].sort((a,b)=>a.id-b.id));fill(midB[i],sel.mid[i].sort((a,b)=>a.id-b.id));}
  for(let i=0;i<3;i++)fill(stoneB[i],stones[i],true);
  const stoneFaces=stoneB.reduce((n,b)=>n+b.m.count*countTris(b.m.geometry),0),nStones=stoneB.reduce((n,b)=>n+b.m.count,0);
  const chosen=selectMossCells(mossPlan,x,z,budget),ids=new Set(chosen.cells.map(c=>c.key));
  for(const b of mossB)b.m.visible=ids.has(b.cell.key);
  stats={detail,near:sel.nearN,mid:sel.midN,stones:nStones,nearFaces:sel.nearTriangles,midFaces:sel.midN*8,stoneFaces,mossFaces:chosen.faces,mossActive:chosen.count,mossDraws:chosen.cells.length,staticFaces:relicFaces+chosen.faces,faces:relicFaces+chosen.faces+sel.faces+stoneFaces,draws:meshes.reduce((n,m)=>n+Number(m.visible),0),dropped:sel.dropped,mossPatches:plan.moss.length,relics:plan.relics.length};
  return stats;
 }
 function attachReceiver(fn){lastReceiver=fn;if(installed&&fn)for(const m of meshes)fn(m);}
 // An outer survey context may intentionally share the original source-ground
 // material. Keep this optional peer's exact old object for atomic rollback.
 function bindGroundPeer(m){
  if(!installed||!m?.isMesh||!m.geometry?.attributes?.habitat||m.material!==original)return false;
  if(!groundPeers.has(m))groundPeers.set(m,m.material);
  if(!suppressed)m.material=groundMaterial;return true;
 }

 // Used only through the pilot's explicit QA query for an actual same-scene
 // comparison. No geometry/source/camera change and no user-facing toggle.
 function setVisible(on){
  if(!installed)return false;
  if(!on&&!suppressed){visibleBefore=meshes.map(m=>m.visible);for(const m of meshes)m.visible=false;terrain.ground.material=original;for(const [m,old]of groundPeers)m.material=old;suppressed=true;}
  else if(on&&suppressed){meshes.forEach((m,i)=>m.visible=visibleBefore[i]);terrain.ground.material=groundMaterial;for(const m of groundPeers.keys())m.material=groundMaterial;suppressed=false;lastX=Infinity;lastZ=Infinity;}
  return true;
 }

 function verify(r){
  if(!installed||suppressed)return true;const gl=r.getContext(),cap=gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
  for(const m of [groundMaterial,...materials]){const program=r.properties.get(m).currentProgram?.program;if(!program||verified.has(program))continue;
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))return rollback('Optional floor shader link failed');
   let units=0;for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(program,i);if(types.has(u.type))units+=u.size;}
   if(units>cap)return rollback('Optional floor exceeded fragment sampler limit');verified.add(program);
  }return true;
 }
 const ready=(async()=>{
  if(!renderer?.capabilities?.isWebGL2)throw Error('Floor requires WebGL2');await terrain.ready;if(terrain.state!=='ready'||closed)throw Error('Original source PBR unavailable');
  original=terrain.ground.material;
  const [dataPlan,field,duffC,duffS,oldScans,grassC,grassN,bedsC,bedsN,middleC,mossC,relicC,stoneC,stoneN,relicBuf,stoneBuf,models]=await Promise.all([
   json('floor-plan.json'),bytes('floor-field-rgba8.bin'),bytes('duff-color-rgba8.bin'),bytes('duff-surface-rgba8.bin'),loadScans(),tex('grass-color.webp'),tex('grass-normal.webp',false),tex('beds-color.webp'),tex('beds-normal.webp',false),tex('clumps.webp'),tex('moss-mats.webp'),tex('relics.webp'),tex('stones-color.webp'),tex('stones-normal.webp',false),bytes('relics.bin'),bytes('stones.bin'),
   Promise.all(PLANT_KINDS.map(async k=>{const [a,b]=await Promise.all([bytes(k+'-near.bin'),bytes(k+'-mid.bin')]);return [ownGeo(decodeFloorPlant(ab(a))),ownGeo(decodeFloorPlant(ab(b)))];}))
  ]);
  if(closed)throw Error('Floor canceled');
  if(dataPlan.schema!=='wm-braies-floor-plan-v1'||dataPlan.fieldSize!==FLOOR_FIELD_SIZE||!Array.isArray(dataPlan.plants)||!Array.isArray(dataPlan.moss)||!Array.isArray(dataPlan.relics)||!Array.isArray(dataPlan.stones)||dataPlan.plants.length>15000||dataPlan.moss.length>10000||dataPlan.relics.length>100)throw Error('Invalid woodland plan');
  plan=dataPlan;for(const t of [...plan.plants,...plan.moss,...plan.relics,...plan.stones]){
   const y=data.sampleTerrain(t.x,t.z);if(y===null||!Number.isFinite(t.y)||Math.abs(y-t.y)>.045)throw Error('Floor plan diverges from actual source terrain');
  }
  index=indexFloorPlan(plan);bounds=plantBounds(models.map(a=>a[0]),models.map(a=>a[1]));
  if(bounds.some(b=>b.midTriangles!==8||!(b.height>.05)))throw Error('Unverified source botanical LOD');
  const ftex=ownTex(habitatTexture(field));
  if(!enableRootContact){for(let i=3;i<field.length;i+=4)field[i]=255;ftex.needsUpdate=true;}
  const scans={color:ownTex(appendScan(oldScans.color,duffC,true)),surface:ownTex(appendScan(oldScans.surface,duffS,false)),field:ftex};
  groundMaterial=installFloorScans(mat(new T.MeshStandardMaterial({name:'Braies woodland / four registered real CC0 ground scans',roughness:.95,metalness:0})),scans,data.survey.nativeExtent);
  const grassMat=rootWind(surface('Rooted CC0 alpine grass clusters',grassC,grassN,true),wind),bedsMat=rootWind(surface('Rooted CC0 fern / broadleaf / moss colonies',bedsC,bedsN,true),wind),middleMat=surface('Source-photo botanical middle LOD',middleC,null,true);
  for(let i=0;i<PLANT_KINDS.length;i++){
   const n=plan.plants.filter(t=>t.k===i).length;
   nearB.push(batch('Floor herb near / '+PLANT_KINDS[i],models[i][0],i<2?grassMat:bedsMat,Math.min(n,Math.ceil(budget.nearTriangles/bounds[i].nearTriangles))));
   midB.push(batch('Floor herb middle / '+PLANT_KINDS[i],models[i][1],middleMat,Math.min(n,floorBudget.midInstances)));
  }
  // These two original scan packs use native glTF/top-left atlas UVs.
  // Preserve their donor flags; TextureLoader's default flipY=true maps
  // small stone faces to black atlas padding and swaps woody scan tiles.
  for(const t of [relicC,stoneC,stoneN]){t.flipY=false;t.needsUpdate=true;}
  mossPlan=mossCells(plan.moss);
  const rg=ownGeo(relicGeometry(plan.relics,decodeFloorRelics(ab(relicBuf)),data)),mossMat=surface('Actual CC0 Moss01 coalesced relief mats',mossC,null,true),relicMat=surface('Actual CC0 root/stump/fallen twig scan geometry',relicC);
  // Static conformed source TIN tiles; nearest tiles only, no frame-loop
  // geometry rebuild, no per-patch material or matrix copy. Keeps the same
  // former fixed18k moss budget, populated with actual nearby mats.
  for(const cell of mossPlan){const g=ownGeo(mossGeometry(cell.rows,data)),m=add(new T.Mesh(g,mossMat));m.name='Dry source TIN / clustered real moss cushions '+cell.key;m.visible=false;mossB.push({cell,m});}
  const relicMesh=add(new T.Mesh(rg,relicMat));relicMesh.name='Dry source TIN / seated woody debris and roots';
  if(countTris(rg)>floorBudget.relicTriangles)throw Error('Static woodland debris budget exceeded');relicFaces=countTris(rg);stats.staticFaces=relicFaces;
  const stones=decodeFloorStones(ab(stoneBuf));stones.slice(0,3).forEach(g=>g.dispose());const stoneMat=surface('Actual CC0 mossy stone scans',stoneC,stoneN);
  for(let i=0;i<3;i++){const g=ownGeo(stones[3+i]);let r=0;for(let j=0;j<g.attributes.position.count;j++)r=Math.max(r,Math.hypot(g.attributes.position.getX(j),g.attributes.position.getZ(j)));if(!(r>0))throw Error('Invalid stone source radius');g.userData.floorRadius=r;stoneB.push(batch('Floor small mossy stones LOD '+i,g,stoneMat,floorBudget.stoneInstances));}
  // Commit only after every actual required source asset/geometry is ready.
  for(const m of meshes){scene.add(m);if(lastReceiver)lastReceiver(m);}
  terrain.ground.material=groundMaterial;installed=true;state.status='ready';return true;
 })().catch(e=>rollback(e?.message??e));
 return {ready,update,verify,rollback,dispose,attachReceiver,bindGroundPeer,setVisible,meshes,get visible(){return installed&&!suppressed;},get status(){return state.status;},get error(){return state.error;},get stats(){return {...stats};},get groundMaterial(){return groundMaterial;},get sourcePlan(){return plan;}};
}
