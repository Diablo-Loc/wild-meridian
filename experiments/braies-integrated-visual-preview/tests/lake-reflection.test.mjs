import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../vendor/three.module.min.js';
import {loadTerrainData,findSpawn} from '../terrain-data.mjs';
import {createSurveyTerrain} from '../terrain-render.mjs';
import {createCanopy} from '../canopy.mjs';
import {lakeReflectionBudget,encodeShoreDistance,shoreDistanceAt,mirroredLakeCamera,reflectionMotion,createLakeReflectionProxy,lakeFragmentShader} from '../lake-reflection.mjs';
const fetchFn=async u=>{try{return new Response(await readFile(u),{status:200});}catch{return new Response('',{status:404});}},data=await loadTerrainData({fetchFn});
const hash=a=>createHash('sha256').update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
test('Actual official lake polygon edge distance, no bathymetry or water-height modification',()=>{
 const a=encodeShoreDistance(data);
 assert.equal(a.bytes.length,192*192*4);
 let worst=0,n=0;
 for(let z=-98;z<=98;z+=1.9)for(let x=-98;x<=98;x+=1.9){
  const d=data.distanceToLake(x,z);if(d>20)continue;
  worst=Math.max(worst,Math.abs(d-shoreDistanceAt(a,x,z)));n++;
 }
 assert(worst<.76&&n>1000);console.log('SOURCE_DISTANCE_OPTICS',JSON.stringify({samples:n,maxErrorM:worst,atlas:[a.size,a.size],meaning:a.kind}));
 assert.equal(data.survey.provisionalWaterLocalY,0);
});
test('Actual camera mirror follows the unmodified source plane, over-scan and no cached-view discontinuity',()=>{
 const c=new T.PerspectiveCamera(67,16/9,.08,230);
 c.position.set(-35,11,2);c.lookAt(13,5,-22);c.updateMatrixWorld();
 const v=mirroredLakeCamera(c,0),a=c.getWorldDirection(new T.Vector3()),b=v.getWorldDirection(new T.Vector3());
 assert.deepEqual(v.position.toArray(),[-35,-11,2]);
 assert(v.fov>c.fov&&v.aspect===c.aspect&&v.near===c.near&&v.far===c.far);
 assert(a.clone().multiply(new T.Vector3(1,-1,1)).distanceTo(b)<1e-12);
 const point=new T.Vector3(2,0,-13),pa=point.clone().project(c),pb=point.clone().project(v);
 assert(Math.abs(pa.x+pb.x*lakeReflectionBudget.overscan)<1e-12);
 assert(Math.abs(pa.y-pb.y*lakeReflectionBudget.overscan)<1e-12);
 const q=c.quaternion.clone(),p=c.position.clone(),last={position:p,quaternion:q,time:10,revision:2,aspect:16/9};
 const tiny=reflectionMotion(last,p.clone().addScalar(.03),q,10.5,2,16/9);assert(!tiny.refresh&&tiny.stale===1);
 const blocked=reflectionMotion(last,p.clone().add(new T.Vector3(.6,0,0)),q,10.05,2,16/9);assert(!blocked.refresh&&blocked.stale>0&&blocked.stale<1);
 const ready=reflectionMotion(last,p.clone().add(new T.Vector3(.6,0,0)),q,10.2,2,16/9);assert(ready.refresh);
 const turn=reflectionMotion(last,p,q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.2)),10.04,2,16/9);assert(!turn.refresh&&turn.stale===0);
 assert(reflectionMotion(last,p,q,10.9,3,16/9).refresh);
});
test('Reflection-only geometry inventory: actual source ground and all validated crown rows, no collision/geometry edits',async()=>{
 const scene=new T.Scene();scene.add(new T.HemisphereLight(0xc9e0f5,0x534c3a,1.25));const key=new T.DirectionalLight(0xffead2,2.1);key.position.set(-95,130,-70);scene.add(key);
 const terrain=createSurveyTerrain(scene,data,{renderer:null});await terrain.ready;
 const can=createCanopy(scene,data,{fetchFn,loadTexture:async()=>new T.Texture(),shadow:false});assert(await can.ready,can.error);assert.equal(can.collisionBounds.length,778);
 const before=[hash(terrain.ground.geometry.attributes.position.array),hash(terrain.water.geometry.attributes.position.array),hash(terrain.shore.geometry.attributes.position.array),hash(data.dtm),hash(data.waterMask)];
 const spawn=findSpawn(data,can.blocked),root=JSON.stringify(can.collisionBounds);
 const proxy=createLakeReflectionProxy(scene,terrain,can,data.survey.provisionalWaterLocalY);
 const species=can.batches.has('far-fir')&&can.batches.has('far-pine');
 assert.equal(proxy.trees,778);assert.equal(proxy.localFaces,9682+778*(species?24:18));assert.equal(proxy.proxyDraws,species?3:4);assert.equal(proxy.exteriorFaces,0);
 assert(proxy.scene.children.some(m=>m.isMesh&&m.geometry===terrain.ground.geometry));
 const matrix=new T.Matrix4(),pos=new T.Vector3(),quat=new T.Quaternion(),scale=new T.Vector3();
 for(const k of species?['fir','pine']:[0,1,2]){
  const m=proxy.scene.children.find(m=>m.name==='Reflection crown LOD '+k),rs=can.collisionBounds.filter(r=>species?r.kind===k:r.tile===k),source=can.batches.get('far-'+k);
  assert.equal(m.geometry,source.geometry);assert.equal(m.material.map,source.material.map);assert.equal(m.count,rs.length);
  for(let i=0;i<rs.length;i++){m.getMatrixAt(i,matrix);matrix.decompose(pos,quat,scale);const r=rs[i];assert(pos.distanceTo(new T.Vector3(r.x,r.y,r.z))<.00002);assert(Math.abs(scale.y*m.geometry.boundingBox.max.y-r.height)<.00001);}
 }
 const sync=proxy.syncLight();assert(sync.keyDir.distanceTo(key.position.clone().normalize())<1e-12);
 const ext=new T.Mesh(terrain.ground.geometry,new T.MeshBasicMaterial());ext.position.set(340,0,0);proxy.setExterior([ext]);assert.equal(proxy.exteriorFaces,9682);assert.equal(proxy.proxyDraws,species?4:5);
 assert.throws(()=>proxy.setExterior(Array.from({length:5},()=>ext)),/budget/);assert.throws(()=>proxy.setExterior([ext,ext]),/budget/);assert.throws(()=>proxy.setExterior([terrain.ground]),/budget/);
 proxy.setExterior([]);assert.equal(proxy.exteriorFaces,0);
 assert.deepEqual([hash(terrain.ground.geometry.attributes.position.array),hash(terrain.water.geometry.attributes.position.array),hash(terrain.shore.geometry.attributes.position.array),hash(data.dtm),hash(data.waterMask)],before);
 assert.equal(root,JSON.stringify(can.collisionBounds));assert.deepEqual(findSpawn(data,can.blocked),spawn);
 console.log('PROXY_INVENTORY',JSON.stringify({originalWaterFaces:terrain.water.geometry.attributes.position.count/3,landFaces:9682,trees:proxy.trees,proxyFaces:proxy.localFaces,proxyDraws:proxy.proxyDraws}));
 proxy.dispose();can.dispose();
});
test('Water shader contracts: cached reflected actual geometry, shared linear sky hook, no fabricated depth',async()=>{
 const source=lakeFragmentShader('uniform sampler2D braiesSkyMap; vec3 braiesSky(vec3 d,vec2 p){return texture2D(braiesSkyMap,vec2(.5)).rgb;}');
 assert(source.includes('lakeReflectionVP*vec4(warp,1.)')&&source.includes('geometry.rgb-sky*geometry.a')&&source.includes('reflect(-toEye,n)'));
 assert(source.includes('refract(-toEye,n,1./1.333)')&&source.includes('texture(lakeGroundColor')&&source.includes('shorelineDistance'));
 assert(!source.includes('samplerCube')&&!/uniform[^;]*lakeDepth/.test(source)&&!source.includes('screenSpaceColor'));
 assert.equal(lakeReflectionBudget.maxSamplers,4);assert.equal(lakeReflectionBudget.minInterval,.125);
 const p=await readFile(new URL('../pilot.mjs',import.meta.url),'utf8');assert(p.includes("await import('./lake-reflection.mjs')")&&p.includes('lake?.beforeRender(camera,lakeTime,{force:forceLake})'));
});
