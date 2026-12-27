import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import * as T from '../vendor/three.module.min.js';
import {loadTerrainData} from '../terrain-data.mjs';
import {createCanopy,decodeCanopyMesh,validateCanopyRows,canopyBudget} from '../canopy.mjs';
const root=new URL('../media/canopy/',import.meta.url),read=n=>readFile(new URL(n,root)),json=async n=>JSON.parse(await read(n));
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),sha=b=>createHash('sha256').update(b).digest('hex');
async function fetchFn(url){try{const b=await readFile(url);return {ok:true,json:async()=>JSON.parse(b),arrayBuffer:async()=>ab(b)};}catch{return {ok:false};}}
const loadTexture=async u=>{await readFile(u);return new T.Texture();};
const terrain=await loadTerrainData({fetchFn}),manifest=await json('asset-manifest.json'),placements=await json('placements.json');
const geos=Object.fromEntries(await Promise.all(['fir-near','fir-mid','pine-near','pine-mid'].map(async k=>[k,decodeCanopyMesh(ab(await read(k+'.brc')))])));
test('exact CC0 atlas hashes and source model triangle counts',async()=>{
 for(const [file,expected]of Object.entries(manifest.files))assert.equal(sha(await read(file)),expected,file);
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
 const scene=new T.Scene(),canopy=createCanopy(scene,terrain,{fetchFn,loadTexture});assert.equal(await canopy.ready,true,canopy.error);assert.equal(canopy.status,'ready');
 const rows=canopy.collisionBounds,world=new T.Vector3(),matrix=new T.Matrix4(),seen=new Map(),max={faces:0,nearFaces:0,midFaces:0,nearTrees:0,draws:0,shadowDraws:0};let views=0;
 for(let z=-90;z<=90;z+=10)for(let x=-90;x<=90;x+=10){if(!terrain.walkable(x,z))continue;canopy.update(x,z,true);const st=canopy.stats;
  assert.equal(st.nearTrees+st.midTrees+st.farTrees,rows.length);assert(st.nearTrees<=canopyBudget.maxNearTrees&&st.nearFaces<=canopyBudget.nearFaces&&st.midFaces<=canopyBudget.midFaces&&st.draws<=canopyBudget.maxDraws&&st.shadowDraws<=canopyBudget.maxShadowDraws);
  let actualFaces=0;seen.clear();for(const b of canopy.batches.values())for(let i=0;i<b.count;i++){
   actualFaces+=(b.geometry.index?.count??b.geometry.attributes.position.count)/3;b.getMatrixAt(i,matrix);world.setFromMatrixPosition(matrix);
   // Float32 instance matrix tolerance, exact shared input double center height.
   assert(Math.abs(world.y-terrain.sampleTerrain(world.x,world.z))<.00003);
   const key=world.x.toFixed(4)+':'+world.z.toFixed(4);assert(!seen.has(key),'LOD duplicate instance');seen.set(key,true);
  }
  assert.equal(actualFaces,st.faces);assert.equal(seen.size,rows.length);
  for(const k of Object.keys(max))max[k]=Math.max(max[k],st[k]);views++;
 }
 for(const t of rows){assert(canopy.blocked(t.x,t.z));assert.equal(t.y,terrain.sampleTerrain(t.x,t.z));}
 const anchor=rows[0];canopy.update(anchor.x,anchor.z,true);const a=canopy.stats;canopy.update(anchor.x+.01,anchor.z+.01);assert.deepEqual(canopy.stats,a);assert.equal(canopy.collisionBounds,rows);
 console.log('LOD_BUDGET',JSON.stringify({views,treeCount:rows.length,max,mode:'CPU instance allocations only, not real WebGL timings or hardware'}));canopy.dispose();assert.equal(scene.children.length,0);
});
test('optional detail 404 keeps real photo fallback and all trunk collisions',async()=>{
 const scene=new T.Scene(),bad=async url=>url.pathname.endsWith('/fir-near.brc')?{ok:false}:fetchFn(url),canopy=createCanopy(scene,terrain,{fetchFn:bad,loadTexture});assert.equal(await canopy.ready,false);assert.equal(canopy.status,'far-fallback');assert.match(canopy.error,/fir-near.brc/);canopy.update(0,0,true);
 assert.equal(canopy.stats.farTrees,placements.trees.length);assert.equal(canopy.stats.faces,placements.trees.length*18);assert.equal(canopy.stats.nearTrees+canopy.stats.midTrees,0);assert(canopy.collisionBounds.every(t=>canopy.blocked(t.x,t.z)));assert.equal(scene.children.length,3);canopy.dispose();
});
