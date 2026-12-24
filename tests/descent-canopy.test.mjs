import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX,terrain,lakeWalk,spawn,WATER} from '../dist/world.mjs';
import {planDescentCanopy,descentHabitat,createDescentCanopy,decodeBoughVolume,rankDescent,MAX_DESCENT_NEAR,MAX_DESCENT_MID,MAX_INFILL} from '../dist/descent-canopy.mjs';
const media=new URL('../dist/media/descent-canopy/',import.meta.url),raw=await readFile(new URL('bough-volume.bin',media)),buf=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
const fixtures=[-320,-260,-130,-85,-15,65,160,250,325,375,635].flatMap(z=>[20,35,46,66].map((d,i)=>[roadX(z)-d,terrain(roadX(z)-d,z),z,8+i,i,8+i,1]));
const plan=planDescentCanopy(terrain,fixtures),bay=spawn(1),pass=spawn(0);
test('continuous dry inland cohorts use rendered soil, tall stems, spacing and protected clearings',()=>{
 assert.deepEqual(planDescentCanopy(terrain,fixtures),plan);assert.ok(plan.newTrees.length===MAX_INFILL&&plan.pairs.length>20);
 assert.ok(plan.all.every(t=>t[5]>16&&t[5]<35&&Math.abs(t[1]+.03-terrain(t[0],t[2]))<1e-8));
 assert.ok(plan.rim>=3&&plan.rim<=13);const rim=plan.newTrees.filter(t=>t[7]==='descent-rim');assert.equal(rim.length,plan.rim);
 for(const t of rim){const offset=roadX(t[2])-t[0];assert.ok(offset>14&&offset<34&&t[1]>WATER+1.54&&t[2]>-123&&t[2]<-20);}
 assert.ok(plan.all.filter(t=>t[5]>=22).length>100);assert.ok(plan.all.filter(t=>t[2]>-170&&t[2]<0).length>20);assert.ok(plan.all.some(t=>t[2]>340));
 for(const t of plan.all){const [x,y,z,w]=t;assert.ok(y>WATER+1.5);assert.ok(Math.abs(x-roadX(z))-.31*w>=7.49);if(z<175)assert.ok(x<roadX(z));}
 for(let i=0;i<plan.newTrees.length;i++)for(const t of plan.newTrees.slice(i+1)){const a=plan.newTrees[i];assert.ok(Math.hypot(a[0]-t[0],a[2]-t[2])>=.133*(a[3]+t[3])-1e-8);}
 for(const p of lakeWalk())assert.equal(descentHabitat(p.x,p.z),0);assert.equal(descentHabitat(pass.x-40,pass.z),0);assert.ok(fixtures.filter(t=>t[2]===635).every(t=>!plan.pairs.some(([p])=>p===t)));
});
test('geometry physically spans all three dimensions; CC0 derivation and packed files match registered hashes',async()=>{
 const g=decodeBoughVolume(buf),meta=JSON.parse(await readFile(new URL('provenance.json',media)));
 assert.equal(g.index.count/3,384);assert.equal(meta.fixed_bough_projections,120);assert.equal(meta.license,'CC0 1.0 Universal');assert.equal(meta.source,'https://polyhaven.com/a/fir_tree_01');
 assert.ok(g.boundingBox.max.x-g.boundingBox.min.x>.32&&g.boundingBox.max.z-g.boundingBox.min.z>.36&&g.boundingBox.max.y>=1);
 for(const [set,base] of [[meta.outputs,media],[meta.inputs,new URL('../mature-fir/',media)]])for(const [p,h] of Object.entries(set))assert.equal(createHash('sha256').update(await readFile(new URL(p,base))).digest('hex'),h);
 assert.throws(()=>decodeBoughVolume(buf.slice(0,-1)));const invalid=buf.slice();new DataView(invalid).setUint16(invalid.byteLength-2,65535,true);assert.throws(()=>decodeBoughVolume(invalid));
});
test('near and mid sets are stable, exclusive, bounded and disabled at original pass',()=>{
 const active=rankDescent(plan.all,bay.x,bay.z),mid=rankDescent(plan.all,bay.x,bay.z,new Set(),244,MAX_DESCENT_MID,active);
 assert.ok(active.size&&active.size<=MAX_DESCENT_NEAR&&mid.size>20&&mid.size<=MAX_DESCENT_MID);assert.ok([...active].every(t=>!mid.has(t)));assert.deepEqual(rankDescent(plan.all,bay.x+.01,bay.z,active),active);
 assert.equal(rankDescent(plan.all,pass.x,pass.z,active).size,0);
});
test('failed/partial downloads retain exact legacy forest, loaded tiers restore originals on departure',async()=>{
 const wait=async t=>{for(let i=0;i<150&&t.state==='loading';i++)await new Promise(r=>setTimeout(r,2));};
 for(const ok of [false,true]){
  const scene=new T.Scene(),tier=createDescentCanopy(scene,plan,{loadTexture:async()=>new T.Texture(),fetchFn:async()=>new Response(ok?buf:'fail',{status:ok?200:404})});
  const empty=new Set();tier.update(pass.x,pass.z,empty);assert.equal(tier.state,'idle');tier.update(bay.x,bay.z,empty);assert.equal(tier.count,0);assert.equal(tier.hidden.size,0);await wait(tier);assert.equal(tier.state,ok?'ready':'fallback');
  const near=tier.extension.select(bay.x,bay.z,empty);tier.update(bay.x,bay.z,near);
  if(ok){assert.ok(tier.count>0&&tier.hidden.size>0&&near.size<=MAX_DESCENT_NEAR);assert.equal(tier.triangles,tier.count*384);assert.ok(tier.triangles<=MAX_DESCENT_MID*384);assert.ok(scene.children[0].visible);tier.update(pass.x,pass.z,empty);assert.equal(tier.count,0);assert.equal(tier.hidden.size,0);assert.ok(!scene.children[0].visible);}
  else{assert.equal(near.size+tier.count+tier.hidden.size,0);assert.equal(scene.children.length,0);}
 }
});
test('canopy shadow upgrade occurs only after opt-in and refreshes a stationary camera without a duplicate worker',async()=>{
 const {createWoodlandShade}=await import('../dist/woodland-shade.mjs'),old=globalThis.Worker,workers=[];
 globalThis.Worker=class{constructor(){this.messages=[];workers.push(this);}postMessage(a){this.messages.push(a);}terminate(){}};
 try{
  const f=createWoodlandShade([],new Float32Array(3*257**2),[]),sun={x:.6,y:.8,z:0},response={data:{pixels:new Uint8Array(256**2),used:2}};
  f.update(bay.x,bay.z,sun,0);const w=workers[0];assert.equal(w.messages.length,2);assert.ok(!w.messages[0].additionalCasters);
  w.onmessage(response);f.update(bay.x,bay.z,sun,0);assert.equal(w.messages.length,2);
  f.addCasters(plan.all);f.addCasters(plan.all);f.update(bay.x,bay.z,sun,0);
  assert.equal(workers.length,1);assert.equal(w.messages.length,4);assert.equal(w.messages[2].additionalCasters,plan.all);assert.deepEqual(w.messages[3].origin,w.messages[1].origin);assert.equal(w.messages[3].casterRevision,1);f.dispose();
 }finally{if(old===undefined)delete globalThis.Worker;else globalThis.Worker=old;}
});
test('mid canopy uses diffuse-only foliage and never writes a back-face PBR specular lobe',async()=>{
 const scene=new T.Scene(),tier=createDescentCanopy(scene,plan,{loadTexture:async()=>new T.Texture(),fetchFn:async()=>new Response(buf)});
 tier.update(bay.x,bay.z,new Set());for(let n=0;n<150&&tier.state==='loading';n++)await new Promise(r=>setTimeout(r,2));
 const mat=scene.children[0]?.material;assert.ok(mat?.isMeshLambertMaterial);const shader={fragmentShader:'#include <normal_fragment_begin>\n#include <opaque_fragment>'};mat.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/needleIrradiance/);assert.doesNotMatch(shader.fragmentShader,/directSpecular/);
});

test('transient middle canopy asset failure retries once without hiding any original tree until successful',async()=>{
 let now=0,calls=0;const scene=new T.Scene(),tier=createDescentCanopy(scene,plan,{now:()=>now,loadTexture:async()=>new T.Texture(),fetchFn:async()=>new Response(++calls===1?'fail':buf,{status:calls===1?503:200})});const none=new Set();
 const settle=async()=>{for(let i=0;i<150&&tier.state==='loading';i++)await new Promise(r=>setTimeout(r,2));};tier.update(bay.x,bay.z,none);await settle();assert.equal(tier.state,'fallback');assert.equal(tier.hidden.size,0);tier.update(bay.x,bay.z,none);assert.equal(calls,1);now=2000;tier.update(bay.x,bay.z,none);await settle();assert.equal(tier.state,'ready');tier.update(bay.x,bay.z,none);assert.equal(calls,2);assert.ok(tier.count>0);
});
