import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../vendor/three.module.min.js';
import {loadTerrainData} from '../terrain-data.mjs';
import {createTerrainGeometry} from '../terrain-render.mjs';
import {loadOuterSurveyData} from '../outer-context-data.mjs';
import {createOuterGeometry,createOuterSurveyContext} from '../outer-context-render.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const file=n=>readFile(new URL('../'+n,import.meta.url));
const fetchFn=async u=>{try{const b=await readFile(u);return {ok:true,json:()=>JSON.parse(b),arrayBuffer:()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}}catch{return {ok:false}}};
const inner=await loadTerrainData({fetchFn}),outer=await loadOuterSurveyData({fetchFn,innerData:inner});
const ig=createTerrainGeometry(inner);
const bufSha=a=>sha(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
const hashGeo=g=>({index:bufSha(g.index),...Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,bufSha(a)]))});
const before=hashGeo(ig),og=createOuterGeometry(outer,ig);
test('actual official source files, same-affine 6400 overlapping DTM/DSM/lake cells and exact derived hashes',async()=>{
 const r=JSON.parse(await file('source/outer-source-public-manifest.json'));
 for(const [n,v] of Object.entries(r.actualFiles)){const b=await file('source/'+n);assert.equal(sha(b),v.sha256);assert.equal(b.length,v.bytes);}
 for(const [n,h]of Object.entries(outer.meta.assetHashes))assert.equal(sha(await file('media/outer-survey/'+n)),h);
 assert.equal(outer.dtm.length,307200);assert.equal(outer.dsm.length,307200);assert.equal(outer.meta.waterCellCount,53539);
 for(let j=0;j<80;j++)for(let i=0;i<80;i++){
  const a=j*80+i,b=(j+100)*480+i+200;assert.equal(inner.dtm[a],outer.dtm[b]);assert.equal(inner.dsm[a],outer.dsm[b]);assert.equal(inner.waterMask[a],outer.lakeMask[b]);
 }
 for(let j=0;j<17;j++)for(let i=0;i<17;i++){const x=-98.75+i*(197.5/16),z=-98.75+j*(197.5/16);assert(Math.abs(inner.sampleTerrain(x,z)-outer.sampleTerrain(x,z))<1e-9);}
 assert.equal(outer.sampleTerrain(-599,0),null);assert.equal(outer.sampleVisualTerrain(0,0),null);
});
test('actual outer-only triangulated land has exact source projected area and no triangles over inner square/lake',()=>{
 const p=og.attributes.position,index=og.index.array,w=og.userData.triangleWitness;
 assert.equal(index.length/3,30193);assert.equal(og.attributes.position.count,17681);assert.equal(w.length,index.length/3);assert(og.userData.visualOnly);
 let area=0,maxPlaneError=0,minDoubleArea=Infinity;
 for(let t=0;t<w.length;t++){
  const [a,b,c]=[index[t*3],index[t*3+1],index[t*3+2]],x=[p.getX(a),p.getX(b),p.getX(c)],z=[p.getZ(a),p.getZ(b),p.getZ(c)],cross=(x[1]-x[0])*(z[2]-z[0])-(z[1]-z[0])*(x[2]-x[0]);
  assert(cross<0,'degenerate/inverted outer triangle '+t);minDoubleArea=Math.min(minDoubleArea,-cross);area-=cross/2;
  const cx=(x[0]+x[1]+x[2])/3,cz=(z[0]+z[1]+z[2])/3;
  assert(!outer.insideInner(cx,cz),'outer overlaps inner');assert(!outer.lakeContains(cx,cz),'outer overlaps actual lake');
  for(const j of [a,b,c])maxPlaneError=Math.max(maxPlaneError,Math.abs(p.getY(j)-outer.faceHeight(w[t],p.getX(j),p.getZ(j))));
 }
 const e=Math.abs(area-outer.clips.outerLandAreaM2);
 assert(e<.05,'projected land area error '+e);assert(maxPlaneError<.001,'actual coarse face vertex error '+maxPlaneError);
 console.log('ACTUAL_OUTER_LAND',JSON.stringify({faces:w.length,vertices:p.count,uncompactedVertices:og.userData.uncompactedVertices,areaM2:area,sourceAreaErrorM2:e,maxSampledPlaneVertexErrorM:maxPlaneError,minDoubleArea}));
});
test('all actual inner dry boundary vertex data byte-identical in outer mesh, no inner mutations',()=>{
 const innerSet=new Map(),key=(x,z)=>Math.round(x*10000)+':'+Math.round(z*10000),isBoundary=(x,z)=>Math.abs(x)<98.7501&&Math.abs(z)<98.7501&&(Math.abs(Math.abs(x)-98.75)<.0001||Math.abs(Math.abs(z)-98.75)<.0001);
 const data=(g,i)=>['position','normal','habitat','color'].flatMap(n=>{const a=g.attributes[n];return [a.getX(i),a.getY(i),a.getZ(i)];});
 for(const i of new Set(ig.index.array)){const [x,,z]=data(ig,i);if(isBoundary(x,z)&&!innerSet.has(key(x,z)))innerSet.set(key(x,z),data(ig,i));}
 const seen=new Set();for(const i of og.userData.seamVertexIds){const v=data(og,i),k=key(v[0],v[2]);assert.deepEqual(v,innerSet.get(k));seen.add(k);}
 assert.equal(seen.size,247);assert.equal(innerSet.size,247);assert.equal(og.userData.seamVertexIds.length,253);
 assert.deepEqual(hashGeo(ig),before);assert.equal(ig.index.count/3,9682);
 console.log('EXACT_SEAM',JSON.stringify({unique:seen.size,outerRefs:og.userData.seamVertexIds.length,preCopyMaxYError:og.userData.maxPreCopyHeightError,oldInnerUnmodified:true}));
});
test('actual Three.js ray against decimated exterior matches visual height, independent from native collision',()=>{
 const mesh=new T.Mesh(og,new T.MeshBasicMaterial());mesh.updateMatrixWorld(true);let checked=0,maxErr=0;const ray=new T.Raycaster();
 for(let z=-330;z<1240;z+=123.7)for(let x=-580;x<590;x+=139.3){
  const y=outer.sampleVisualTerrain(x,z);if(y===null||outer.distanceToLake(x,z)<.03)continue;
  ray.set(new T.Vector3(x,1000,z),new T.Vector3(0,-1,0));const q=ray.intersectObject(mesh,false)[0];assert(q,'missing actual outer geometry ray '+x+','+z);
  maxErr=Math.max(maxErr,Math.abs(q.point.y-y));checked++;
 }
 assert(checked>=70);assert(maxErr<.002,'measured ray vs actual visual plane '+maxErr);
 console.log('OUTER_ACTUAL_RAYS',JSON.stringify({checked,maxVisualPlaneErrorM:maxErr,notWalkingCollision:true}));
 mesh.material.dispose();
});
test('whole official lake polygons are complementary, actual 794 clipped outer land edges, no water height added',()=>{
 const ringArea=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1];},0)/2;
 const polyArea=ps=>ps.reduce((s,p)=>s+Math.abs(ringArea(p[0]))-p.slice(1).reduce((u,r)=>u+Math.abs(ringArea(r)),0),0);
 const a=polyArea(outer.lakeOutsideInnerPolygons),b=polyArea(inner.shoreClips.waterPolygons),l=Math.abs(ringArea(outer.meta.lakeRings[0]));
 assert(Math.abs(a-outer.clips.officialLakeOutsideInnerAreaM2)<1e-7);assert(Math.abs(a+b-l)<1e-7);
 assert.equal(outer.shoreEdges.length,794);
 for(const s of outer.shoreEdges)for(const q of [s.a,s.b]){assert(outer.distanceToLake(q[0],q[2])<1e-6);assert(Math.abs(q[1]-outer.faceHeight(s.triangle,q[0],q[2]))<1e-8);}
 assert.equal(outer.meta.h0,inner.survey.h0);assert(!('waterLevel'in outer.meta));
 console.log('OFFICIAL_LAKE_COMPLEMENT',JSON.stringify({wholeLakePolygonM2:l,innerPolygonM2:b,outerPolygonM2:a,exteriorRings:outer.lakeOutsideInnerPolygons.map(p=>p[0].length),outerShoreEdges:outer.shoreEdges.length,levelAdded:false}));
});
test('one optional visual-only mesh shares existing material, reflection geometry stable, genuine missing outer source and disposal do not mutate inner',async()=>{
 const scene=new T.Scene(),a=new T.MeshBasicMaterial({color:0x444444}),b=new T.MeshBasicMaterial({color:0x555555}),ground=new T.Mesh(ig,a);scene.add(ground);
 let disposedMaterial=0;a.addEventListener('dispose',()=>disposedMaterial++);b.addEventListener('dispose',()=>disposedMaterial++);
 const t={ground,ready:Promise.resolve(true)},c=createOuterSurveyContext(scene,t,{innerData:inner,data:outer});
 assert(await c.ready);assert.equal(c.status,'ready');assert.equal(scene.children.length,2);assert.equal(c.mesh.material,a);assert.equal(c.reflectionMeshes.length,1);assert.equal(c.mesh.userData.visualOnly,true);assert.equal(c.mesh.geometry.index.count/3,30193);
 ground.material=b;c.syncMaterial();assert.equal(c.mesh.material,b);assert.deepEqual(hashGeo(ig),before);
 c.dispose();assert.equal(c.status,'disposed');assert.equal(scene.children.length,1);assert.equal(disposedMaterial,0);assert.deepEqual(hashGeo(ig),before);
 const miss=createOuterSurveyContext(scene,t,{innerData:inner,fetchFn:async()=>({ok:false})});assert.equal(await miss.ready,false);assert.equal(miss.status,'unavailable');assert.equal(scene.children.length,1);assert.match(miss.error,/Missing optional outer survey/);assert.deepEqual(hashGeo(ig),before);
 a.dispose();b.dispose();
});
test('actual near-seam and official shoreline cutoff ray witnesses remain opaque on dry land, no outer land on official water',()=>{
 const im=new T.Mesh(ig,new T.MeshBasicMaterial()),om=new T.Mesh(og,new T.MeshBasicMaterial());
 im.updateMatrixWorld(true);om.updateMatrixWorld(true);const r=new T.Raycaster();
 const hit=(mesh,x,z)=>{r.set(new T.Vector3(x,1000,z),new T.Vector3(0,-1,0));return r.intersectObject(mesh,false)[0]??null;};
 let seam=0,pairs=0,maxErr=0;
 for(const axis of [0,1])for(const sign of [-1,1])for(let t=-95;t<=95;t+=7.5){
  const a=axis===0?[sign*(98.75-.05),t]:[t,sign*(98.75-.05)],b=axis===0?[sign*(98.75+.05),t]:[t,sign*(98.75+.05)];
  if(inner.lakeContains(...a)||outer.lakeContains(...b)||outer.distanceToLake(...b)<.15)continue;
  const u=hit(im,...a),v=hit(om,...b);assert(u&&v,'dry seam near edge gap');assert.equal(hit(om,...a),null,'outer TIN overlaps inner land');assert.equal(hit(im,...b),null,'inner TIN unexpectedly extends');
  maxErr=Math.max(maxErr,Math.abs(u.point.y-inner.sampleTerrain(...a)),Math.abs(v.point.y-outer.sampleVisualTerrain(...b)));seam++;
 }
 for(let i=0;i<outer.shoreEdges.length&&pairs<48;i+=13){
  const {a,b}=outer.shoreEdges[i],dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz);if(d<.2)continue;const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,nx=-dz/d*.12,nz=dx/d*.12,p=[x+nx,z+nz],q=[x-nx,z-nz];
  if(outer.insideInner(...p)||outer.insideInner(...q)||!outer.inBounds(...p)||!outer.inBounds(...q)||outer.lakeContains(...p)===outer.lakeContains(...q))continue;
  const [land,water]=outer.lakeContains(...p)?[q,p]:[p,q];const y=outer.sampleVisualTerrain(...land),l=hit(om,...land);assert(l&&y!==null,'dry shore gap');assert.equal(hit(om,...water),null,'outer geometry covers official lake interior');maxErr=Math.max(maxErr,Math.abs(l.point.y-y));pairs++;
 }
 assert(seam>=48);assert(pairs>=36);assert(maxErr<.002);
 console.log('REAL_BOUNDARY_RAY_PAIRS',JSON.stringify({nearInnerSeamPairs:seam,officialOuterShoreLandWaterPairs:pairs,maxHeightErrorM:maxErr,landPresentWaterExcluded:true}));
 im.material.dispose();om.material.dispose();
});
