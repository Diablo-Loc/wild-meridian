import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from '../dist/vendor/three.module.min.js';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {roadX,terrain,WATER} from '../dist/world.mjs';import {localFloraTile,selectLivingPlants,decodeLivingPlant,windDisplacement,plantDetail,replacementCoverage,installFloraWind,createLivingFlora,floraBudget} from '../dist/living-flora.mjs';
const base=new URL('../dist/media/living-flora/',import.meta.url),field={coverAt:()=>[.9,.6,.35]},x=roadX(635)-5.1,z=635;
const bin=async name=>{const b=await readFile(new URL(name,base));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
test('all eight authored LOD meshes retain finite real UVs, 3-dimensional foliage and bounded faces; provenance hashes match',async()=>{
 const meta=JSON.parse(await readFile(new URL('provenance.json',base)));assert.equal(meta.license,'CC0 1.0 Universal');assert.equal(meta.assets.length,3);assert.equal(Object.keys(meta.sources).length,12);
 let n=0;
 for(const [name,info] of Object.entries(meta.outputs)){const bytes=await readFile(new URL(name,base));assert.equal(bytes.length,info.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),info.sha256);
  if(name.endsWith('.bin')){let b=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),g=decodeLivingPlant(b);assert.ok(g.index.count/3>100&&g.index.count/3<=900);assert.ok(g.boundingBox.max.y>.04&&g.boundingBox.min.y<0);assert.ok(g.attributes.normal.array.every(Number.isFinite));assert.throws(()=>decodeLivingPlant(b.slice(0,-1)));n++;}
 }
 assert.equal(n,8);
});
test('rooted irregular patch communities keep road seams dry, respect obstacles and preserve plant identity',()=>{
 const plants=[];for(let i=Math.floor((x-20)/6);i<=Math.floor((x+20)/6);i++)for(let j=Math.floor((z-20)/6);j<=Math.floor((z+20)/6);j++){
 const tile=localFloraTile(i,j,terrain,field,()=>true);assert.deepEqual(tile,localFloraTile(i,j,terrain,field,()=>true));plants.push(...tile);}
 const selected=selectLivingPlants(plants,x,z);assert.ok(selected.length>1000&&selected.length<=1755);assert.ok(selected.some(t=>t[7]>4));assert.ok(selected.some(t=>t[7]===3));assert.ok(selected.some(t=>t[7]===7));assert.ok(selected.filter(t=>t[7]===7).length<=floraBudget.dense);
 for(const t of selected){assert.ok(Math.abs(t[1]+.013-terrain(t[0],t[2]))<1e-8);assert.ok(roadX(t[2])-t[0]>6.73&&t[1]>WATER);}
 assert.equal(localFloraTile(Math.floor(x/6),Math.floor(z/6),terrain,field,()=>false).length,0);
});
test('wind is world-periodic, spatially phase-varied, stationary roots and bounded tips with reduced motion',()=>{
 for(const t of [0,1,14,15.5,1000]){assert.deepEqual(windDisplacement(x,z,t,0,.2),[0,0]);const p=windDisplacement(x,z,t,.2,.2);assert.ok(Math.hypot(...p)<.09);}
 assert.notDeepEqual(windDisplacement(x,z,14,.2,.2),windDisplacement(x,z,15,.2,.2));assert.notDeepEqual(windDisplacement(x,z,14,.2,.2),windDisplacement(x+2,z,14,.2,.2));
 let u={time:{value:14},live:{value:0},wind:{value:0}};const mat=new T.MeshStandardMaterial();installFloraWind(mat,u,{mask:true});let sh={vertexShader:'#include <begin_vertex>',uniforms:{}};mat.onBeforeCompile(sh);
 assert.match(sh.vertexShader,/wmRoot/);assert.match(sh.vertexShader,/wmFloraCover-2.1/);assert.equal(sh.uniforms.wmFloraTime,u.time);assert.equal(sh.uniforms.wmFloraWind.value,0);
});
test('loading is atomic, bounded and exact fallback on missing mesh',async()=>{
 for(const fail of [true,false]){
  const scene=new T.Scene(),layer=createLivingFlora(scene,terrain,field,[],[],[],{fetchFn:async u=>fail?new Response('',{status:404}):new Response(await bin(u.pathname.split('/').pop())),loadTexture:async()=>new T.Texture()});
  layer.update(x,z);assert.equal(layer.count,0);for(let i=0;i<200&&layer.state==='loading';i++)await new Promise(r=>setTimeout(r,2));assert.equal(layer.state,fail?'fallback':'ready');
  layer.update(x,z,14);if(fail){assert.equal(layer.count,0);assert.equal(scene.children.length,0);}else{
   assert.ok(layer.count>1000&&layer.triangles<=floraBudget.triangles&&layer.types.every(n=>n>0));const a=layer.count;layer.update(x,z,15);assert.equal(layer.count,a);assert.equal(layer.windTime,15);
   layer.update(x,z,15,1,1);assert.equal(layer.count,a);
   layer.update(roadX(-85),-85);assert.equal(layer.count,0);layer.update(x,z);assert.equal(layer.count,a);}
 }
});

test('temporary slow/failed geometry does not strand the player in low-quality fallback',async()=>{
 const scene=new T.Scene();let now=0,fail=true,calls=0;
 const layer=createLivingFlora(scene,terrain,field,[],[],[],{now:()=>now,fetchFn:async u=>{calls++;return fail?new Response('',{status:503}):new Response(await bin(u.pathname.split('/').pop()));},loadTexture:async()=>new T.Texture()});
 const settle=async()=>{for(let i=0;i<200&&layer.state==='loading';i++)await new Promise(r=>setTimeout(r,2));};
 layer.update(x,z);await settle();assert.equal(layer.state,'fallback');assert.equal(scene.children.length,0);const first=calls;layer.update(x,z);assert.equal(calls,first);now=2000;fail=false;layer.update(x,z);await settle();assert.equal(layer.state,'ready');layer.update(x,z);assert.ok(layer.count>1000);assert.equal(calls,first*2);
});
test('photographic middle tiers maintain all rooted plant identities while reducing submitted geometry',async()=>{
 const baseLod=new URL('../dist/media/living-flora-lod/',import.meta.url);
 const info=JSON.parse(await readFile(new URL('provenance.json',baseLod)));assert.equal(info.license,'CC0 1.0 Universal');
 for(const [name,h] of Object.entries(info.outputs)){const b=await readFile(new URL(name,baseLod));assert.equal(createHash('sha256').update(b).digest('hex'),h);if(name.endsWith('.bin'))assert.equal(decodeLivingPlant(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),8).index.count/3,8);}
 const a=[x+7,79,z,1,0,1,1,0];assert.equal(plantDetail(a,x,z),false);assert.equal(plantDetail(a,x,z,true),true);assert.equal(replacementCoverage([],x,z),0);
 async function run(lod){
  const s=new T.Scene(),layer=createLivingFlora(s,terrain,field,[],[],[],{loadLod:lod,loadTexture:async()=>new T.Texture(),fetchFn:async u=>new Response(await readFile(u))});
  layer.update(x,z);for(let i=0;i<200&&layer.state==='loading';i++)await new Promise(r=>setTimeout(r,2));assert.equal(layer.state,'ready');if(lod){for(let i=0;i<200&&layer.middleState==='loading';i++)await new Promise(r=>setTimeout(r,2));assert.equal(layer.middleState,'ready');}layer.update(x,z);
  const roots=[];const m=new T.Matrix4(),v=new T.Vector3();for(const mesh of s.children){if(!mesh.isInstancedMesh)continue;for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);v.setFromMatrixPosition(m);roots.push(v.toArray().join('/'));}}
  const r={count:layer.count,tri:layer.triangles,mid:layer.middleCount,roots:roots.sort()};assert.ok(layer.coverage>8&&layer.coverage<=floraBudget.oldRadius);return r;
 }
 const [full,mid]=await Promise.all([run(false),run(true)]);assert.deepEqual(mid.roots,full.roots);assert.equal(mid.count,full.count);assert.ok(mid.mid>500);assert.ok(full.tri-mid.tri>230000,JSON.stringify([full.tri,mid.tri]));console.log('Flora LOD authored roots and submitted faces:',full.count,full.tri,mid.tri,mid.mid);
});
test('transient optional flora LOD failure preserves all old high plants and retries once',async()=>{
 let now=0,fail=true,calls=0;const s=new T.Scene();
 const layer=createLivingFlora(s,terrain,field,[],[],[],{loadLod:true,now:()=>now,loadTexture:async()=>new T.Texture(),fetchFn:async u=>{if(u.pathname.includes('/living-flora-lod/')){calls++;if(fail)return new Response('',{status:503});}return new Response(await readFile(u));}});
 const settle=async()=>{for(let i=0;i<200&&(layer.state==='loading'||layer.middleState==='loading');i++)await new Promise(r=>setTimeout(r,2));};
 layer.update(x,z);await settle();layer.update(x,z);assert.equal(layer.state,'ready');assert.equal(layer.middleState,'fallback');assert.ok(layer.count>1000&&layer.middleCount===0);const count=layer.count,faces=layer.triangles;assert.equal(calls,8);
 now=1000;layer.update(x,z);assert.equal(calls,8);now=2000;fail=false;layer.update(x,z);await settle();layer.update(x,z);assert.equal(calls,16);assert.equal(layer.middleState,'ready');assert.equal(layer.count,count);assert.ok(layer.triangles<faces-230000);
});
// The screenshot oracle must match the loading history, not just the final
// ready labels. Temporary all-near residents seed the existing hysteresis;
// the same stored roots can legitimately occupy different LOD tiers when
// the middle models become ready before the first populated near frame.
test('ready labels alone do not identify the settled botanical LOD cohort',async()=>{
 const snapshot=async nearFirst=>{
  const scene=new T.Scene();let release;const hold=new Promise(r=>release=r);
  const layer=createLivingFlora(scene,terrain,field,[],[],[],{loadLod:true,loadTexture:async()=>new T.Texture(),fetchFn:async u=>{if(u.pathname.endsWith('/living-flora-lod/grass0.bin'))await hold;return new Response(await readFile(u));}});
  const wait=async pred=>{for(let i=0;i<500&&!pred();i++)await new Promise(r=>setTimeout(r,2));assert.ok(pred());};
  layer.update(x,z);await wait(()=>layer.state==='ready'&&layer.middleState==='loading');
  if(nearFirst){layer.update(x,z);assert.ok(layer.count>1000&&layer.middleCount===0);}
  release();await wait(()=>layer.middleState==='ready');layer.update(x,z);
  const roots=[],m=new T.Matrix4(),v=new T.Vector3();for(const o of scene.children)for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);roots.push(v.setFromMatrixPosition(m).toArray().join('/'));}
  return {roots:roots.sort(),count:layer.count,middle:layer.middleCount,tris:layer.triangles,state:layer.state,midState:layer.middleState};
 };
 const fast=await snapshot(false),near=await snapshot(true);
 assert.deepEqual(fast.roots,near.roots,'same actual rooted plant transforms');
 assert.equal(fast.state,near.state);assert.equal(fast.midState,near.midState);
 assert.ok(near.tris>fast.tris&&near.middle<fast.middle,'near-first history retains the boundary cohort, even though both are ready');
 console.log('Botanical LOD loading history:',{count:fast.count,middleFirst:[fast.middle,fast.tris],nearFirst:[near.middle,near.tris]});
});
