import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../vendor/three.module.min.js';
import {loadTerrainData} from '../terrain-data.mjs';
import {createWaterGeometry,createTerrainGeometry} from '../terrain-render.mjs';
import {loadOuterSurveyData} from '../outer-context-data.mjs';
import {encodeWholeLakeDistance,shoreDistanceAt,createOuterLakeGeometry,createOuterLakeClosure} from '../lake-reflection.mjs';
const fetchFn=async u=>{try{return new Response(await readFile(u),{status:200});}catch{return new Response('',{status:404});}};
const inner=await loadTerrainData({fetchFn}),outer=await loadOuterSurveyData({innerData:inner,fetchFn});
const hash=a=>createHash('sha256').update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
function area(g){const p=g.attributes.position;let n=0;for(let i=0;i<p.count;i+=3)n+=((p.getZ(i+1)-p.getZ(i))*(p.getX(i+2)-p.getX(i))-(p.getX(i+1)-p.getX(i))*(p.getZ(i+2)-p.getZ(i)))*.5;return n;}
function boundaryIntervals(g,edge){const p=g.attributes.position,res={xW:[],xE:[],zN:[],zS:[]};
 for(let i=0;i<p.count;i+=3)for(let j=0;j<3;j++){
  const k=i+j,l=i+(j+1)%3,a=[p.getX(k),p.getZ(k)],b=[p.getX(l),p.getZ(l)];
  for(const [axis,side,key]of [[0,-1,'xW'],[0,1,'xE'],[1,-1,'zN'],[1,1,'zS']])if(a[axis]===edge*side&&b[axis]===edge*side&&a[1-axis]!==b[1-axis])res[key].push([Math.min(a[1-axis],b[1-axis]),Math.max(a[1-axis],b[1-axis])]);
 }
 const merge=a=>{const r=[];for(const x of a.sort((a,b)=>a[0]-b[0])){const p=r.at(-1);if(p&&x[0]<=p[1]+1e-5)p[1]=Math.max(p[1],x[1]);else r.push([...x]);}return r;};
 return Object.fromEntries(Object.entries(res).map(([k,v])=>[k,merge(v)]));
}
test('Exact exterior official water polygons match source area and share all wet inner-edge intervals; zero new inner faces or walking cells',()=>{
 const before=[hash(inner.dtm),hash(inner.waterMask),hash(createWaterGeometry(inner).attributes.position.array),hash(createTerrainGeometry(inner).attributes.position.array)];
 const orig=createWaterGeometry(inner),g=createOuterLakeGeometry(inner,outer),p=g.attributes.position,y=inner.survey.provisionalWaterLocalY,edge=inner.survey.nativeExtent;
 assert.equal(orig.attributes.position.count/3,17);assert.equal(y,0);assert(g.userData.visualOnly&&g.userData.provisional);
 let minArea=Infinity;
 for(let i=0;i<p.count;i+=3){
  const A=[p.getX(i),p.getZ(i)],B=[p.getX(i+1),p.getZ(i+1)],C=[p.getX(i+2),p.getZ(i+2)];
  assert([p.getY(i),p.getY(i+1),p.getY(i+2)].every(v=>v===y));
  const ar=((B[1]-A[1])*(C[0]-A[0])-(B[0]-A[0])*(C[1]-A[1]))*.5;assert(ar>0);minArea=Math.min(minArea,ar);
  for(const [a,b,c] of [[1/3,1/3,1/3],[.8,.1,.1],[.1,.8,.1],[.1,.1,.8],[.49,.49,.02],[.49,.02,.49],[.02,.49,.49]]){
   const x=A[0]*a+B[0]*b+C[0]*c,z=A[1]*a+B[1]*b+C[1]*c;
   assert(outer.lakeContains(x,z));assert(Math.max(Math.abs(x),Math.abs(z))>=edge-1e-6);assert(!inner.walkable(x,z,.35));
  }
 }
 const expected=outer.clips.officialLakeOutsideInnerAreaM2;
 assert(Math.abs(area(g)-expected)<.05);
 const a=boundaryIntervals(orig,edge),b=boundaryIntervals(g,edge);
 for(const k of Object.keys(a)){
  assert.equal(a[k].length,b[k].length,k);for(let i=0;i<a[k].length;i++)for(let j=0;j<2;j++)assert(Math.abs(a[k][i][j]-b[k][i][j])<.00003,k);
 }
 assert.deepEqual([hash(inner.dtm),hash(inner.waterMask),hash(createWaterGeometry(inner).attributes.position.array),hash(createTerrainGeometry(inner).attributes.position.array)],before);
 console.log('OUTER_WATER',JSON.stringify({faces:p.count/3,innerFaces:17,area:area(g),expected,minArea,sharedWetEdges:a,planeY:y}));
});
test('Actual rendered exterior shoreline endpoints produce visual closure only; whole official optical atlas continuous at inner boundary',()=>{
 const closure=createOuterLakeClosure(inner,outer),p=closure.attributes.position,y=inner.survey.provisionalWaterLocalY;
 assert(closure.userData.visualOnly&&closure.userData.provisional);
 let sourceVertices=0,maxErr=0;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),h=p.getY(i);assert(Math.max(Math.abs(x),Math.abs(z))>=inner.survey.nativeExtent-1e-5);if(Math.abs(h-y)>1e-5){
  let best=Infinity;
  for(const e of outer.shoreEdges)for(const q of [e.a,e.b])if(Math.hypot(x-q[0],z-q[2])<.00012)best=Math.min(best,Math.abs(h-q[1]));
  assert(best<.00012);maxErr=Math.max(maxErr,best);sourceVertices++;
 }}
 const t=performance.now(),a=encodeWholeLakeDistance(inner),ms=performance.now()-t;let n=0,worst=0,edgeErr=0;
 for(let z=a.zMin+.8;z<a.zMax;z+=12.37)for(let x=a.xMin+.8;x<a.xMax;x+=9.81){
  const d=outer.distanceToLake(x,z);if(d>22)continue;
  worst=Math.max(worst,Math.abs(d-shoreDistanceAt(a,x,z)));n++;
 }
 for(let s=-97;s<98;s+=1.13)for(const e of [-98.75,98.75])for(const [x,z]of [[s,e],[e,s]]){
  edgeErr=Math.max(edgeErr,Math.abs(shoreDistanceAt(a,x+.0001,z)-shoreDistanceAt(a,x-.0001,z)),Math.abs(shoreDistanceAt(a,x,z+.0001)-shoreDistanceAt(a,x,z-.0001)));
 }
 assert(n>1000&&worst<.76&&edgeErr<.0003);
 console.log('OUTER_OPTICS',JSON.stringify({closureFaces:p.count/3,shoreSegments:outer.shoreEdges.length,sourceVertices,maxSourceHeightErrorM:maxErr,atlas:[a.width,a.height],bytes:a.bytes.length,buildMs:ms,samples:n,maxErrorM:worst,innerBorderContinuityErrorM:edgeErr,notBathymetry:true}));
});
test('Optional extension and material toggles preserve exact original mesh and remove continuation on rollback, no native claim',async()=>{
 const {createSurveyTerrain}=await import('../terrain-render.mjs'),{createBraiesLake}=await import('../lake-reflection.mjs');
 const scene=new T.Scene(),terrain=createSurveyTerrain(scene,inner,{renderer:null});await terrain.ready;
 const old=terrain.water.material,g=terrain.water.geometry,land=terrain.ground.geometry,closure=terrain.shore.geometry,initial=scene.children.length,fetch=globalThis.fetch;
 globalThis.fetch=fetchFn;
 try{
  const water=await createBraiesLake(scene,inner,terrain,{renderer:{capabilities:{isWebGL2:true}},outerData:outer});
  const s=water.diagnostics();assert.equal(s.outerWaterFaces,88);assert.equal(s.outerClosureFaces,1588);assert.deepEqual(s.distanceTextureSize,[554,1252]);
  assert.equal(scene.children.length,initial+2);assert.equal(terrain.water.geometry,g);assert.equal(terrain.ground.geometry,land);assert.equal(terrain.shore.geometry,closure);
  assert(water.exteriorWater.visible&&water.exteriorClosure.visible);assert.equal(water.exteriorWater.material,terrain.water.material);
  water.setEnabled(false,{keepContinuation:true});assert(water.exteriorWater.visible);assert.equal(water.exteriorWater.material,old);assert.equal(terrain.water.material,old);
  water.setEnabled(false);assert(!water.exteriorWater.visible&&!water.exteriorClosure.visible);assert.equal(terrain.water.material,old);
  water.setEnabled(true);assert(water.exteriorWater.visible);assert.equal(water.exteriorWater.material,water.material);
  water.rollback('simulated link failure in CPU test');assert(!water.exteriorWater.visible&&!water.exteriorClosure.visible);assert.equal(terrain.water.material,old);
  water.dispose();assert.equal(scene.children.length,initial);assert.equal(terrain.water.geometry,g);assert.equal(terrain.water.material,old);
 }finally{globalThis.fetch=fetch;}
});
