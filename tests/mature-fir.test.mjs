import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {MAX_FIRS,MAX_FIR_FACES,decodeMatureFir,selectMatureFirs,createMatureFirTier,maturePassPlanting,forestSoilMask,makeMatureForestSoil} from '../dist/mature-fir.mjs';
import {roadX,spawn,terrain} from '../dist/world.mjs';import * as T from '../dist/vendor/three.module.min.js';
const base=new URL('../dist/media/mature-fir/',import.meta.url);
const mesh=async()=>{const b=await readFile(new URL('tree.bin',base));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
const p=spawn(0),trees=Array.from({length:60},(_,i)=>{const z=p.z+((i%10)-5)*6;return [roadX(z)-14-Math.floor(i/10)*7,90,z,18,i*.3,18,1]});
test('real fir mesh retains authored foliage with bounded solid mesh, validated UV and positions',async()=>{
 const buf=await mesh(),g=decodeMatureFir(buf);assert.equal(g.index.count/3,24219);assert.ok(g.index.count/3<MAX_FIR_FACES);assert.equal(g.groups.length,3);assert.equal(g.groups[2].count/3,17920);assert.equal(g.boundingBox.max.y,1);
 assert.ok(g.attributes.position.array.every(Number.isFinite)&&g.attributes.uv.array.every(Number.isFinite));
 assert.throws(()=>decodeMatureFir(buf.slice(0,-1)));const invalid=buf.slice(0);new DataView(invalid).setUint16(invalid.byteLength-2,65535,true);assert.throws(()=>decodeMatureFir(invalid));
});
test('bounded hysteretic selection, original planting identities, independent other zones',()=>{
 const sel=selectMatureFirs(trees,p.x,p.z);assert.ok(sel.size>10&&sel.size<=MAX_FIRS);assert.ok([...sel].every(t=>trees.includes(t)));
 assert.deepEqual(selectMatureFirs(trees,p.x+.1,p.z,sel),sel);assert.equal(selectMatureFirs(trees,spawn(1).x,spawn(1).z,sel).size,0);
 assert.equal(selectMatureFirs([[roadX(p.z)+30,90,p.z,12,0,12]],p.x,p.z).size,0);
});
test('loads all assets atomically and retains old plants on any failure',async()=>{
 const scene=new T.Scene(),b=await mesh();const tier=createMatureFirTier(scene,trees,{loadTexture:async()=>new T.Texture(),fetchFn:async()=>new Response(b)});tier.update(p.x,p.z);assert.equal(tier.count,0);for(let n=0;n<30&&tier.state==='loading';n++)await new Promise(r=>setTimeout(r,2));assert.equal(tier.state,'ready');assert.equal(tier.update(p.x,p.z),true);assert.ok(tier.count>10&&tier.triangles<=MAX_FIRS*MAX_FIR_FACES);assert.equal(scene.children.length,1);assert.equal(tier.update(spawn(1).x,spawn(1).z),true);assert.equal(tier.count,0);assert.equal(scene.children[0].visible,false);
 const bad=createMatureFirTier(new T.Scene(),trees,{loadTexture:async()=>{throw Error('asset error')},fetchFn:async()=>new Response(b)});bad.update(p.x,p.z);for(let n=0;n<30&&bad.state==='loading';n++)await new Promise(r=>setTimeout(r,2));assert.equal(bad.state,'fallback');assert.equal(bad.count,0);
});
test('CC0 model and photos have verified local packed integrity',async()=>{
 const info=JSON.parse(await readFile(new URL('provenance.json',base)));assert.equal(info.license,'CC0 1.0 Universal');assert.equal(info.source,'https://polyhaven.com/a/fir_tree_01');let total=0;for(const [path,meta] of Object.entries(info.outputs)){const b=await readFile(new URL(path,base));total+=b.length;assert.equal(b.length,meta.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),meta.sha256);}assert.ok(total<3000000);
});

test('mature stand adds taller stems with natural spacing off the road and preserves non-pass trees',()=>{
 const outside=[roadX(-80)-20,45,-80,10,0,10,1],existing=[...trees,outside],result=maturePassPlanting(terrain,existing);
 assert.equal(result.trees[existing.length-1],outside);assert.ok(result.mature>40&&result.added.length>=65&&result.added.length<=110&&result.max>=20&&result.max<=28);
 assert.deepEqual(maturePassPlanting(terrain,existing),result);
 for(const t of result.added){assert.ok(roadX(t[2])-t[0]>=15);assert.ok(Math.abs(t[1]+.035-terrain(t[0],t[2]))<1e-7);}
});
test('brown soil mask preserves paved lane and uses actual canopy/soil patch fields',()=>{
 const z=p.z;assert.deepEqual(forestSoilMask(roadX(z)-3,z,76,.2,[1,.3,.7]),[0,0,0,0]);assert.deepEqual(forestSoilMask(roadX(-80)-33,-80,76,.2,[1,.3,.7]),[0,0,0,0]);
 const a=forestSoilMask(roadX(z)-22,z,76,.2,[1,.6,.1]),b=forestSoilMask(roadX(z)-22,z,76,.2,[1,.1,.9]);assert.ok(a[0]>.9&&b[1]>a[1]&&b[2]>a[2]);
 const field=makeMatureForestSoil(terrain,{coverAt:()=>[1,.4,.6]});assert.equal(field.length,355*250*4);let n=0;for(let i=0;i<field.length;i+=4)if(field[i]>200&&field[i+1]>160)n++;assert.ok(n>10000);
});

test('transient model timeout keeps fallback visible, then retries once and replaces atomically',async()=>{
 const scene=new T.Scene(),buf=await mesh();let now=0,calls=0;
 const tier=createMatureFirTier(scene,trees,{now:()=>now,fetchFn:async()=>{if(++calls===1)throw Error('transient');return new Response(buf);},loadTexture:async()=>new T.Texture()});
 const settle=async()=>{for(let i=0;i<150&&tier.state==='loading';i++)await new Promise(r=>setTimeout(r,2));};
 tier.update(p.x,p.z);await settle();assert.equal(tier.state,'fallback');assert.equal(tier.count,0);tier.update(p.x,p.z);assert.equal(calls,1);now=2000;tier.update(p.x,p.z);await settle();assert.equal(tier.state,'ready');tier.update(p.x,p.z);assert.equal(calls,2);assert.ok(tier.count>0&&scene.children.length===1);
});
test('middle-distance real fir volumes avoid 9 full meshes while preserving each selected tree and transform',async()=>{
 const nearBase=new URL('../dist/media/mature-fir/',import.meta.url),midBase=new URL('../dist/media/descent-canopy/',import.meta.url),s=new T.Scene();
 const tier=createMatureFirTier(s,trees,{loadMiddle:true,loadTexture:async()=>new T.Texture(),fetchFn:async u=>new Response(await readFile(u))});
 tier.update(p.x,p.z);for(let i=0;i<200&&(!s.getObjectByName('Mature fir intermediate: fixed branch clusters'));i++)await new Promise(r=>setTimeout(r,2));
 assert.equal(tier.state,'ready');tier.update(p.x,p.z);assert.equal(tier.count,15);assert.equal(tier.detailCount,6);assert.equal(tier.middleCount,9);assert.equal(tier.triangles,6*24219+9*384);
 assert.deepEqual(tier.selected,selectMatureFirs(trees,p.x,p.z));tier.update(spawn(1).x,spawn(1).z);assert.equal(tier.count,0);assert.equal(tier.triangles,0);
});
test('blocked optional pass middle assets preserve exact legacy full-fir matrices and all triangles',async()=>{
 async function run(mid){const scene=new T.Scene(),p0=createMatureFirTier(scene,trees,{loadMiddle:mid,loadTexture:async()=>new T.Texture(),fetchFn:async u=>u.searchParams.has('passFirLod')?new Response('',{status:404}):new Response(await readFile(u))});p0.update(p.x,p.z);for(let i=0;i<100&&p0.state==='loading';i++)await new Promise(r=>setTimeout(r,2));await new Promise(r=>setTimeout(r,15));p0.update(p.x,p.z);return {tri:p0.triangles,count:p0.count,meshes:scene.children.length,matrix:scene.children[0].instanceMatrix.array.slice()};}
 assert.deepEqual(await run(true),await run(false));
});
test('transient optional fir LOD retains full original then retries atomically',async()=>{
 let now=0,fail=true,calls=0;const scene=new T.Scene(),tier=createMatureFirTier(scene,trees,{loadMiddle:true,now:()=>now,loadTexture:async()=>new T.Texture(),fetchFn:async u=>{if(u.searchParams.has('passFirLod')){calls++;if(fail)return new Response('',{status:503});}return new Response(await readFile(u));}});
 const settle=async()=>{for(let i=0;i<200&&(tier.state==='loading'||tier.middleState==='loading');i++)await new Promise(r=>setTimeout(r,2));};
 tier.update(p.x,p.z);await settle();tier.update(p.x,p.z);assert.equal(tier.middleState,'fallback');assert.equal(tier.count,15);assert.equal(tier.triangles,15*24219);assert.equal(calls,1);
 now=1000;tier.update(p.x,p.z);assert.equal(calls,1);now=2000;fail=false;tier.update(p.x,p.z);await settle();tier.update(p.x,p.z);assert.equal(tier.middleState,'ready');assert.equal(tier.count,15);assert.equal(tier.detailCount,6);assert.equal(tier.triangles,6*24219+9*384);assert.equal(calls,2);
});
