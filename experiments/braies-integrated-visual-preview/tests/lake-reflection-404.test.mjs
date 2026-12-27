// Source-stage actual HTTP 404 from the one existing shared photo prerequisite.
// No browser link/capture claim: native verification has a separate route.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../vendor/three.module.min.js';
import {loadTerrainData} from '../terrain-data.mjs';
import {createSurveyTerrain} from '../terrain-render.mjs';
import {createBraiesLake} from '../lake-reflection.mjs';
const f=async u=>{try{return new Response(await readFile(u),{status:200});}catch{return new Response('',{status:404});}},data=await loadTerrainData({fetchFn:f});
const hash=a=>createHash('sha256').update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
test('Actual shared ground-photo HTTP404 leaves exact opaque original water/terrain and geometry, no exterior or proxy scene mutation',async()=>{
 const surface=await readFile(new URL('../media/pilot-ground/ground-surface-rgba8.bin',import.meta.url)),receipts=[];
 let resolveReceipts;const allReceipts=new Promise(r=>{resolveReceipts=r;});
 const srv=createServer((q,r)=>{const name=new URL(q.url,'http://127.0.0.1').pathname;const code=name.endsWith('/ground-surface-rgba8.bin')?200:404;r.writeHead(code,{'Content-Type':'application/octet-stream'});r.end(code===200?surface:'exact missing shared optical photo');receipts.push({name,code});if(receipts.length===2)resolveReceipts();});
 const oldFetch=globalThis.fetch;
 try{
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  globalThis.fetch=(url,options)=>oldFetch(new URL('/'+new URL(url).pathname.split('/').at(-1),'http://127.0.0.1:'+srv.address().port),options);
  const scene=new T.Scene(),renderer={capabilities:{isWebGL2:true}},terrain=createSurveyTerrain(scene,data,{renderer});
  assert.equal(await terrain.ready,false);assert.equal(terrain.state,'fallback');
  const oldMaterial=terrain.water.material,ground=terrain.ground.material,children=[...scene.children],before=[terrain.ground,terrain.water,terrain.shore].map(m=>({geometry:m.geometry,sha:hash(m.geometry.attributes.position.array)}));
  await assert.rejects(createBraiesLake(scene,data,terrain,{renderer}),/Missing local CC0 scan array/);
  assert.deepEqual(scene.children,children);assert.equal(terrain.water.material,oldMaterial);assert.equal(terrain.ground.material,ground);
  for(const [i,m]of [terrain.ground,terrain.water,terrain.shore].entries()){assert.equal(m.geometry,before[i].geometry);assert.equal(hash(m.geometry.attributes.position.array),before[i].sha);}
  // Promise.all may reject immediately before the parallel successful HTTP
  // request actually arrives. Observe both real response receipts separately.
  let timer;try{await Promise.race([allReceipts,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Second actual request did not arrive')),10000);})]);}finally{clearTimeout(timer);}
  assert.deepEqual(receipts.sort((a,b)=>a.name.localeCompare(b.name)),[{name:'/ground-color-rgba8.bin',code:404},{name:'/ground-surface-rgba8.bin',code:200}]);
  console.log('REAL_SHARED_OPTICS_404',JSON.stringify(receipts));
 }finally{globalThis.fetch=oldFetch;await new Promise(r=>srv.close(r));}
});
