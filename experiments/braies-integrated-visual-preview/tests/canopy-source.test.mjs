import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import * as T from '../vendor/three.module.min.js';
import {loadTerrainData,findSpawn} from '../terrain-data.mjs';
import {planPilotWitnesses} from '../qa-poses.mjs';
import {createCanopy,decodeCanopyMesh,decodeFarSource,validateCanopyRows,canopyBudget} from '../canopy.mjs';
const root=new URL('../media/canopy/',import.meta.url),read=n=>readFile(new URL(n,root)),json=async n=>JSON.parse(await read(n));
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),sha=b=>createHash('sha256').update(b).digest('hex');
async function fetchFn(url){try{const b=await readFile(url);return {ok:true,json:async()=>JSON.parse(b),arrayBuffer:async()=>ab(b)};}catch{return {ok:false};}}
const loadTexture=async u=>{await readFile(u);return new T.Texture();};
const terrain=await loadTerrainData({fetchFn}),manifest=await json('asset-manifest.json'),placements=await json('placements.json');
const geos=Object.fromEntries(await Promise.all(['fir-near','fir-mid','pine-near','pine-mid'].map(async k=>[k,decodeCanopyMesh(ab(await read(k==='fir-near'?'fir-near-fallback.brc':k+'.brc')))])));
test('exact CC0 atlas hashes and source model triangle counts',async()=>{
 for(const [file,expected]of Object.entries(manifest.files))assert.equal(sha(await read(file==='fir-near.brc'?'fir-near-fallback.brc':file)),expected,file);
 const relief=await json('relief-manifest.json');for(const [file,entry]of Object.entries(relief.files)){const b=await read(file);assert.equal(b.length,entry.bytes);assert.equal(sha(b),entry.sha256,file);}assert.equal(sha(await read('placements.json')),relief.placementsSHA256);
 for(const [k,g]of Object.entries(geos))assert.equal(g.index.count/3,manifest.models[k].faces,k);
 assert.throws(()=>decodeCanopyMesh(new ArrayBuffer(16)),/BRC1/);
});
test('20m-cell source placement constraints on actual triangle terrain',()=>{
 const {rows}=validateCanopyRows(placements,terrain,manifest);
 assert.equal(rows.length,placements.stats.placedCount);assert.equal(placements.stats.eligibleCanopyCells,2806);
 assert(rows.length>500&&rows.length<900);let max=0;
 for(const t of rows){assert.equal(t.y,terrain.sampleTerrain(t.x,t.z));max=Math.max(max,t.height);assert(terrain.walkable(t.x,t.z,t.collisionRadius+.349));assert(!terrain.lakeContains(t.x,t.z));assert(terrain.distanceToLake(t.x,t.z)>=5+t.collisionRadius+.349);assert.equal(Math.floor(t.sourceIJ[1]/8),t.cell[0]);}
 assert(max>25);
 const bad=structuredClone(placements);bad.trees[0].x=10;bad.trees[0].z=30;assert.throws(()=>validateCanopyRows(bad,terrain,manifest),/location|lake|grid|reservation/);
});
test('actual source root meshes intersect identical rendered TIN at every near and mid stem',()=>{
 const {rows}=validateCanopyRows(placements,terrain,manifest);let checked=0,maxRootDistance=0,largestYError=0,minCrossings=Infinity,minBottomDepth=Infinity,maxSlope=0;
 for(const t of rows){
  const nearTop=manifest.models[t.kind+'-near'].bounds[1][1],sx=t.height/nearTop*t.width,co=Math.cos(t.rotation),si=Math.sin(t.rotation);
  for(const l of ['near','mid']){
   const g=geos[t.kind+'-'+l],p=g.attributes.position,stem=g.attributes.wmBoleMask,sy=t.height/g.boundingBox.max.y,d=new Float64Array(p.count).fill(NaN);let minGround=Infinity,maxR=0;
   for(let i=0;i<p.count;i++)if(stem.getX(i)&&p.getY(i)<=.18){
    const a=p.getX(i)*sx,b=p.getZ(i)*sx,x=t.x+co*a+si*b,z=t.z-si*a+co*b,h=terrain.sampleTerrain(x,z);
    assert(Number.isFinite(h),`root outside source ${t.id} ${l}`);d[i]=t.y+p.getY(i)*sy-h;minGround=Math.min(minGround,d[i]);
    if(l==='near'&&p.getY(i)<.1)maxR=Math.max(maxR,Math.hypot(a,b));
   }
   let cross=0;const ix=g.index.array;
   for(let j=0;j<ix.length;j+=3){const a=d[ix[j]],b=d[ix[j+1]],c=d[ix[j+2]];if([a,b,c].every(Number.isFinite)&&Math.min(a,b,c)<=0&&Math.max(a,b,c)>=0)cross++;}
   assert(cross>0,`floating root ${t.id} ${l} crosses ${cross} min ${minGround}`);minCrossings=Math.min(minCrossings,cross);
   assert(maxR<=t.collisionRadius+.00001,'actual near root exceeds conservative collision radius');
   for(let i=0;i<p.count;i++)if(stem.getX(i)&&p.getY(i)*sy>=-.25&&p.getY(i)*sy<=2.1)assert(Math.hypot(p.getX(i)*sx,p.getZ(i)*sx)<=t.collisionRadius+.001,`actual walk-height bole exceeds collision radius ${t.id} ${l}`);minBottomDepth=Math.min(minBottomDepth,-minGround);maxRootDistance=Math.max(maxRootDistance,maxR);checked++;
  }
  maxSlope=Math.max(maxSlope,terrain.slopeAt(t.x,t.z));largestYError=Math.max(largestYError,Math.abs(t.y-terrain.sampleTerrain(t.x,t.z)));
 }
 console.log('ROOT_ALIGNMENT',JSON.stringify({checkedRootModels:checked,stemCount:rows.length,minCrossingTriangles:minCrossings,minimumGroundPenetrationM:minBottomDepth,maxTrunkRootEnvelopeM:maxRootDistance,largestCenterYErrorM:largestYError,maxTINslope:maxSlope}));
});
test('bounded actual geometry/draw allocation, stable collisions and fake-load source matrix checks',async()=>{
 const scene=new T.Scene(),req=[],canopy=createCanopy(scene,terrain,{fetchFn:async u=>{req.push(u.pathname);return fetchFn(u);},loadTexture:async u=>{req.push(u.pathname);return loadTexture(u);}});assert.equal(await canopy.ready,true,canopy.error);assert(req.some(u=>u.endsWith('/fir-near-physical.webp')));assert(!req.some(u=>u.endsWith('/fir-mid-full.brc')||u.endsWith('/fir-mid-full.webp')||u.endsWith('/fir-near-relief.webp')));assert.equal(canopy.status,'ready');
 const rows=canopy.collisionBounds,world=new T.Vector3(),matrix=new T.Matrix4(),seen=new Map(),max={faces:0,nearFaces:0,midFaces:0,nearTrees:0,draws:0,shadowDraws:0,reliefNearTrees:0,fullMidTrees:0};let views=0;
 for(let z=-90;z<=90;z+=10)for(let x=-90;x<=90;x+=10){if(!terrain.walkable(x,z))continue;canopy.update(x,z,true);const st=canopy.stats;
  assert.equal(st.nearTrees+st.midTrees+st.farTrees,rows.length);assert(st.nearTrees<=canopyBudget.maxNearTrees&&st.nearFaces<=canopyBudget.nearFaces&&st.midFaces<=canopyBudget.midFaces&&st.draws<=canopyBudget.maxDraws&&st.shadowDraws<=canopyBudget.maxShadowDraws);assert(st.reliefNearTrees<=1&&st.fullMidTrees===0&&st.nearestFarDistanceM>=20&&st.faces<=128004);
  let actualFaces=0;seen.clear();for(const b of canopy.batches.values())for(let i=0;i<b.count;i++){
   actualFaces+=(b.geometry.index?.count??b.geometry.attributes.position.count)/3;b.getMatrixAt(i,matrix);world.setFromMatrixPosition(matrix);
   // Float32 instance matrix tolerance, exact shared input double center height.
   assert(Math.abs(world.y-terrain.sampleTerrain(world.x,world.z))<.00003);
   if(b.name.includes('far-'))assert(Math.hypot(world.x-x,world.z-z)>=20-.00001,'far source close to player');
   const key=world.x.toFixed(4)+':'+world.z.toFixed(4);assert(!seen.has(key),'LOD duplicate instance');seen.set(key,true);
  }
  assert.equal(actualFaces,st.faces);assert.equal(seen.size,rows.length);
  for(const k of Object.keys(max))max[k]=Math.max(max[k],st[k]);views++;
 }
 for(const t of rows){assert(canopy.blocked(t.x,t.z));assert.equal(t.y,terrain.sampleTerrain(t.x,t.z));}
 const anchor=rows[0];canopy.update(anchor.x,anchor.z,true);const a=canopy.stats;canopy.update(anchor.x+.01,anchor.z+.01);assert.deepEqual(canopy.stats,a);assert.equal(canopy.collisionBounds,rows);
 console.log('LOD_BUDGET',JSON.stringify({views,treeCount:rows.length,max,mode:'CPU instance allocations only, not real WebGL timings or hardware'}));canopy.dispose();assert.equal(scene.children.length,0);
});
test('genuine optional fir-near 404 retains independent true 3D base and same source collision',async()=>{
 const scene=new T.Scene(),requests=[],bad=async url=>{requests.push(url.pathname);return url.pathname.endsWith('/fir-near.brc')?{ok:false}:fetchFn(url);},canopy=createCanopy(scene,terrain,{fetchFn:bad,loadTexture});assert.equal(await canopy.ready,false);assert.equal(canopy.status,'lod-fallback');assert.match(canopy.error,/fir-near.brc/);
 const p=findSpawn(terrain,canopy.blocked);canopy.update(p.x,p.z,true);const f=canopy.stats;
 assert(requests.some(u=>u.endsWith('/fir-near.brc'))&&requests.some(u=>u.endsWith('/fir-near-fallback.brc')));assert.equal(f.nearTrees+f.midTrees+f.farTrees,placements.trees.length);assert(f.nearTrees>0&&f.midTrees>0&&f.nearestFarDistanceM>=20);assert.equal(f.reliefNearTrees+f.fullMidTrees,0);assert(canopy.collisionBounds.every(t=>canopy.blocked(t.x,t.z)));assert.equal(scene.children.length,6);assert.equal(canopy.blocked(p.x,p.z,.48),false);assert(terrain.walkable(p.x,p.z,.5));
 const control=new T.Scene(),offRequests=[],off=createCanopy(control,terrain,{fetchFn:async u=>{offRequests.push(u.pathname);return fetchFn(u);},loadTexture,relief:false});assert.equal(await off.ready,true);assert.equal(off.status,'ready');off.update(p.x,p.z,true);
 assert(!offRequests.some(u=>u.endsWith('/fir-near.brc')||u.endsWith('/fir-mid-full.brc')));for(const k of ['nearTrees','midTrees','farTrees','faces','draws','nearestFarDistanceM'])assert.equal(f[k],off.stats[k],k);assert.deepEqual(canopy.collisionBounds,off.collisionBounds);
 for(const [tag,b] of canopy.batches){const c=off.batches.get(tag);assert(c);assert.equal(b.count,c.count);assert.deepEqual(b.instanceMatrix.array,c.instanceMatrix.array);}
 console.log('FALLBACK',JSON.stringify({spawn:p,counts:f,sameBaseMatrices:true,genuine404:'fir-near.brc'}));canopy.dispose();off.dispose();
});
test('source relief preserves actual woody/root positions, winding and UV byte records; full mids retain actual roots',async()=>{
 const meta=await json('relief-manifest.json'),far=await json('far-source-geometry.json');for(const k of ['fir','pine']){const g=decodeFarSource(far[k]);assert.equal(g.index.count/3,24);g.dispose();}
 const brc=b=>{const n=b.readUInt32LE(4),i=b.readUInt32LE(8),bytes=[];for(let j=0;j<n;j++)bytes.push(b.subarray(16+j*39,16+(j+1)*39));const ix=[];for(let j=0;j<i;j++)ix.push(b.readUInt16LE(16+n*39+j*2));return {bytes,ix};};
 for(const [oldFile,newFile,rootOnly,solidFaces] of [['fir-near-fallback.brc','fir-near.brc',false,6316],['fir-mid.brc','fir-mid-full.brc',true,112]]){
  const a=brc(await read(oldFile)),b=brc(await read(newFile)),keep=a.bytes.map(v=>rootOnly?v[37]===1:v[32]<2),ids=new Map(),retained=[];
  a.bytes.forEach((v,i)=>{if(keep[i]){ids.set(i,retained.length);retained.push(v);}});
  for(let i=0;i<retained.length;i++)assert.deepEqual(b.bytes[i],retained[i]);const indices=[];
  for(let j=0;j<a.ix.length;j+=3)if(keep[a.ix[j]]){assert(keep[a.ix[j+1]]&&keep[a.ix[j+2]]);indices.push(ids.get(a.ix[j]),ids.get(a.ix[j+1]),ids.get(a.ix[j+2]));}
  assert.equal(indices.length/3,solidFaces);assert.deepEqual(b.ix.slice(0,indices.length),indices);
 }
 assert.equal(meta.models['fir-near-relief'].faces,15130);assert.equal(meta.models['fir-mid-full'].faces,268);assert.equal(meta.physicalSourceTrial.newPhysicalLeaves,8814);assert.equal(meta.physicalSourceTrial.originalSolidFaces,6316);assert.equal(meta.physicalSourceTrial.sourceUVIslands,2335);assert.equal(meta.physicalSourceTrial.optionalFullMidEnabled,false);assert.equal(sha(await read('fir-near-physical.webp')),'1983e0fe5641aa1dd5e30a82c4678113e1de0f5e3fe7e55840602052ccae1be2');
});
test('continuous-player clearance: exact source-cell radius inflation reserves every tree within 20m as source 3D',()=>{
 const {rows}=validateCanopyRows(placements,terrain,manifest),r=canopyBudget.farMinM+Math.SQRT2*1.25+1e-5;let max=0,nmax=0;
 // Every continuous point in the native source bounds is within sqrt(2)*1.25m
 // of a native sample center; count a conservative enlarged disk at all 6400.
 for(let i=0;i<terrain.dtm.length;i++){const p=terrain.nativePosition(i);let faces=0,n=0;for(const a of rows){if((a.x-p.x)**2+(a.z-p.z)**2<=r*r){faces+=manifest.models[a.kind+'-mid'].faces;n++;}}max=Math.max(max,faces);nmax=Math.max(nmax,n);}
 const premiumExtra=canopyBudget.maxFullMidTrees*(268-manifest.models['fir-mid'].faces);assert(max+premiumExtra<canopyBudget.midFaces);
 console.log('CONTINUOUS_FAR_SAFETY',JSON.stringify({nativeCenters:terrain.dtm.length,clearance:canopyBudget.farMinM,maxTreeCount:nmax,maxBaseMidFaces:max,optionalExtra:premiumExtra,midBudget:canopyBudget.midFaces}));
});

test('physical twig and two nearest existing pine reservations at exact R2 source witness, no angle-selected LOD',async()=>{
 const scene=new T.Scene(),c=createCanopy(scene,terrain,{fetchFn,loadTexture,shadow:false});assert.equal(await c.ready,true,c.error);
 const spawn=findSpawn(terrain,c.blocked);c.update(spawn.x,spawn.z);const plan=planPilotWitnesses(terrain,c.blocked,c.collisionBounds,spawn);
 for(const p of [...plan.views,...[249,293,311].map(deg=>({...plan.views[0],yaw:deg*Math.PI/180})),plan.canopyWitness])c.update(p.x,p.z,true);
 const t=c.stats,identify=b=>Array.from({length:b.count},(_,i)=>{const a=b.instanceMatrix.array.slice(i*16,i*16+16);return c.collisionBounds.find(r=>Math.hypot(r.x-a[12],r.z-a[14])<.001).id;});
 assert.equal(t.reliefTreeId,365);assert.equal(t.nearFaces,68558);assert.equal(t.draws,7);assert.equal(t.fullMidTrees,0);assert(t.faces<=128004&&t.nearestFarDistanceM>=20);
 assert.deepEqual(identify(c.batches.get('pine-near')).sort((a,b)=>a-b),[175,579]);assert.deepEqual(identify(c.batches.get('fir-near-relief')),[365]);
 assert(!c.batches.has('fir-mid-full'));assert.equal(c.blocked(spawn.x,spawn.z,.48),false);
 // Same position/head-turn cannot change selection; force after hysteresis
 // reached fixed point, then sub-step should keep exact same source matrices.
 const before=JSON.stringify([...c.batches].map(([k,b])=>[k,b.count,Array.from(b.instanceMatrix.array.slice(0,b.count*16))]));
 c.update(spawn.x,spawn.z,true);c.update(spawn.x+.01,spawn.z+.01);
 assert.equal(JSON.stringify([...c.batches].map(([k,b])=>[k,b.count,Array.from(b.instanceMatrix.array.slice(0,b.count*16))])),before);
 c.dispose();
});
