import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';import {roadX,START_Z} from '../dist/world-core.mjs';
import {decodeRelics,planRelics,relicGeometry,fetchRelics,mountRelics} from '../dist/forest-relics.mjs';
const dir=new URL('../dist/media/forest-relics/',import.meta.url),b=await readFile(new URL('floor.bin',dir)),buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length),lib=decodeRelics(buf),z=START_Z,grade=(x,z)=>78+(x+605)*.13+(z-635)*.085;
const trees=Array.from({length:39},(_,i)=>{const zz=z-35+(i%13)*5.2;return [roadX(zz)-13-(i%3)*4,77,zz,15+(i%5),.5];}),rocks=[[roadX(z)-8,78,z+1,1.4]],plan=planRelics(trees,rocks,grade);
test('six genuine source surfaces retain silhouettes, metric sizes and photo atlas registration',async()=>{
 assert.equal(lib.length,6);let total=0;
 for(const [k,s]of lib.entries()){assert.equal(s.idx.length%3,0);assert.ok(s.idx.length>=225);total+=s.idx.length/3;const a=s.pos.filter((_,i)=>i%3===1),span=Math.max(...a)-Math.min(...a);assert.ok(span>.1&&span<.62,'meter-scale survey');const tile=Math.min(k,3);for(let i=0;i<s.uv.length;i+=2){assert.equal(Math.floor(s.uv[i]*2),tile%2);assert.equal(Math.floor(s.uv[i+1]*2),tile>>1);}}
 assert.equal(total,1946);const m=JSON.parse(await readFile(new URL('provenance.json',dir)));assert.equal(m.license,'CC0 1.0 Universal');assert.ok(m.surfaces.every(s=>s.simplifier_error<.020));
 for(const [name,r]of Object.entries(m.outputs)){const f=await readFile(new URL(name,dir));assert.equal(r.bytes,f.length);assert.equal(r.sha256,createHash('sha256').update(f).digest('hex'));}
 assert.throws(()=>decodeRelics(buf.slice(0,-1)));const bad=buf.slice(0);new DataView(bad).setUint16(buf.byteLength-2,65535,true);assert.throws(()=>decodeRelics(bad));
});
test('bounded west planting preserves road footprint and existing planted arrays',()=>{
 const a=JSON.stringify([trees,rocks]);assert.deepEqual(planRelics(trees,rocks,grade),plan);assert.equal(JSON.stringify([trees,rocks]),a);assert.ok(plan.length>=17&&plan.length<=33);
 assert.ok(plan.some(t=>t.k===2)&&plan.some(t=>t.k===1)&&plan.some(t=>t.k>=3));for(const t of plan){assert.ok(roadX(t.z)-t.x-t.r>=7.25);for(const [x,,z,w]of rocks)assert.ok(Math.hypot(t.x-x,t.z-z)>=t.r+.1+w*.94);}
 assert.deepEqual(planRelics(trees,rocks,()=>NaN),[]);
});
test('all solid scanned props touch actual sloping terrain; normals, budget and separation checked',()=>{
 const C=t=>t.idx.length/3,tri=plan.reduce((n,t)=>n+C(lib[t.k]),0);assert.ok(tri<=9400);const g=relicGeometry(plan,lib,grade);assert.equal(g.index.count/3,tri);
 const p=g.attributes.position.array;let v=0;for(const t of plan){let low=Infinity,high=-Infinity;for(let j=0;j<lib[t.k].pos.length/3;j++,v++){const y=p[3*v+1]-grade(p[v*3],p[v*3+2]);low=Math.min(low,y);high=Math.max(high,y);assert.ok(roadX(p[v*3+2])-p[v*3]>6.9);}
 assert.ok(low<=-.001,'no floating geometry k='+t.k);assert.ok(high>.061,'not buried k='+t.k);}
 assert.ok(g.attributes.normal.array.every(Number.isFinite));assert.ok(!g.attributes.color,'source material photograph, not vertex-colour placeholder');
});
test('actual missing plane or model leaves scene unchanged, all-or-nothing cleanup',async()=>{
 const bitmap=()=>({width:1024,height:1024,closed:false,close(){this.closed=true;}});const scene=new T.Scene(),material=new T.MeshLambertMaterial();
 for(const fail of ['floor.bin','floor.webp']){const bitmap0=bitmap();const l=await fetchRelics(async u=>new Response(u.href.endsWith('floor.bin')?buf:'img',{status:u.href.endsWith(fail)?404:200}),async()=>bitmap0);assert.equal(l,null);assert.equal(await mountRelics(scene,material,l,trees,rocks,grade),null);assert.equal(scene.children.length,0);assert.equal(material.map,null);if(fail==='floor.bin')assert.equal(bitmap0.closed,true);}
 const l=await fetchRelics(async u=>new Response(u.href.endsWith('floor.bin')?buf:'img'),async()=>bitmap());const mesh=await mountRelics(scene,material,l,trees,rocks,grade);assert.equal(scene.children.length,1);assert.equal(mesh.userData.relicCount,plan.length);assert.equal(material.transparent,false);assert.equal(material.map.flipY,false);assert.equal(material.normalMap,null);
});
