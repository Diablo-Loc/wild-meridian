import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {addShoreFir,decodeFir,firPlant,shoreGrove} from '../dist/fir.mjs';
import {lakeWalk,roadX,terrain,WATER} from '../dist/world.mjs';

const url=(f)=>new URL('../dist/media/fir/'+f,import.meta.url);
const data=()=>new Uint8Array(readFileSync(url('tree.bin'))).buffer;
test('packed fir matches provenance, byte budget, bounds and materials',()=>{
 const p=JSON.parse(readFileSync(url('provenance.json'),'utf8'));
 let total=0;
 for(const f of p.files){
  const bytes=readFileSync(url(f.name)); total+=bytes.length;
  assert.equal(bytes.length,f.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
 }
 assert.equal(p.license,'CC0-1.0');assert.ok(total<=320*1024);
 const g=decodeFir(data());
 assert.equal(g.index.count/3,8393);assert.deepEqual(g.groups.map(x=>x.materialIndex),[0,1]);
 assert.ok(g.boundingBox.min.y<0&&g.boundingBox.max.y>5.7);
 assert.ok(g.attributes.normal.array.every(Number.isFinite));
 assert.ok(terrain(firPlant.x,firPlant.z)>WATER+1);
 assert.ok(Math.min(...lakeWalk().map(p=>Math.hypot(p.x-firPlant.x,p.z-firPlant.z)))>6);
 assert.ok(Math.abs(firPlant.x-roadX(firPlant.z))>12);
 const broken=data(),v=new DataView(broken);v.setUint16(v.byteLength-2,65535,true);
 assert.throws(()=>decodeFir(broken),/index/);
 assert.throws(()=>decodeFir(data().slice(0,-1)),/header/);
});
test('only requests the fir nearby and preserves fallback on failure',async()=>{
 const scene=new T.Scene(),requests=[], textureURLs=[];
 const fetchFn=async u=>{requests.push(u);return new Response(data());};
 const loadTexture=async u=>{textureURLs.push(u);return new T.Texture();};
 const sample=addShoreFir(scene,{fetchFn,loadTexture});
 assert.equal(sample.update(0,0),undefined);assert.equal(requests.length,0);
 assert.equal(await sample.update(firPlant.x,firPlant.z),true);
 assert.equal(requests.length,1);assert.equal(textureURLs.length,2);
 const [backup,detail]=sample.plant.children;
 assert.ok(detail.isMesh&&detail.visible&&!backup.visible);
 assert.equal(detail.material[1].alphaTest,.46);
 assert.equal(sample.visibleDetail,4);
 assert.equal(sample.visibleFill,3);
 assert.equal(sample.plant.children[1].children.length,0,'retain sparse sapling');
 for(const group of sample.plants.slice(1)){
  const fill=group.children[1].children[0];
  assert.ok(fill.visible&&fill.geometry.attributes.position.count/3<1450);
  assert.equal(fill.material.map,detail.material[1].map);
 }
 assert.equal(sample.plants.length,4);
 for(const g of sample.plants){
  assert.equal(g.children[1].geometry,detail.geometry,'mesh data must be shared');
  assert.equal(g.children[1].material[1].map,detail.material[1].map,'foliage maps must be shared');
 }
 assert.equal(shoreGrove.length,3);
 for(const p of shoreGrove){
  assert.ok(terrain(p.x,p.z)>WATER+1);
  assert.ok(Math.abs(p.x-roadX(p.z))>10);
  assert.ok(Math.min(...lakeWalk().map(q=>Math.hypot(p.x-q.x,p.z-q.z)))>5);
 }
 assert.ok(4*detail.geometry.index.count/3<34000);
 sample.update(0,0);assert.ok(!detail.visible&&backup.visible);
 assert.equal(sample.visibleFill,0);
 assert.equal(await sample.update(firPlant.x,firPlant.z),true);assert.equal(requests.length,1);
 assert.equal(sample.visibleFill,3);
 const broken=addShoreFir(scene,{fetchFn:async()=>new Response('',{status:404}),loadTexture});
 assert.equal(await broken.update(firPlant.x,firPlant.z),false);
 assert.equal(broken.plant.children[0].children.length,2);
 assert.equal(broken.visibleDetail,0);assert.ok(broken.plants.every(p=>p.children[0].visible));
});

test('shore fir recovers one temporary HTTP failure without hiding the fallback',async()=>{
 let now=0,calls=0;const scene=new T.Scene();const bytes=readFileSync(new URL('../dist/media/fir/tree.bin',import.meta.url));const sample=addShoreFir(scene,{now:()=>now,fetchFn:async()=>++calls===1?new Response('',{status:503}):new Response(bytes),loadTexture:async()=>new T.Texture()});
 assert.equal(await sample.update(firPlant.x,firPlant.z),false);assert.equal(sample.readiness,'fallback');assert.equal(sample.visibleDetail,0);assert.equal(sample.plant.children[0].visible,true);sample.update(firPlant.x,firPlant.z);assert.equal(calls,1);now=2000;assert.equal(await sample.update(firPlant.x,firPlant.z),true);assert.equal(calls,2);assert.equal(sample.visibleDetail,4);
});
