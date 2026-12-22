import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {photographicSpruce,photographicBoughMaterial} from '../dist/photographic-spruce.mjs';
import {photographicSpruce as fullSpruce,photographicBoughMaterial as fullMaterial} from '../dist/near-photographic-spruce.mjs';
import {buildForest} from '../dist/forest.mjs';

test('curved photographed boughs have stable variants, bounded detail and valid UVs',()=>{
 for(const m of [false,true])for(const seed of [72,7201,14330,7261,8073,5137]){
  const g=photographicSpruce(seed,m),repeat=photographicSpruce(seed,m),p=g.attributes.position;
  assert.deepEqual(p.array,repeat.attributes.position.array);
  assert.equal(p.count/3,m?1878:1326);
  assert.equal(g.userData.boughCards*6,p.count/3);
  assert.equal(g.attributes.uv.count,p.count);
  assert.ok(g.attributes.uv.array.every(n=>Number.isFinite(n)&&n>0&&n<1));
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  assert.ok(min.y>0&&max.y>=1&&max.y<1.025);
  assert.ok(Math.max(-min.x,-min.z,max.x,max.z)<.33);
 }
 assert.notDeepEqual(photographicSpruce(72).attributes.position.array,photographicSpruce(7201).attributes.position.array);
});

test('CC0 bough atlas is a bounded local derivative with exact source and output digests',async()=>{
 const dir=new URL('../dist/media/fir/',import.meta.url);
 const meta=JSON.parse(await readFile(new URL('boughs-provenance.json',dir),'utf8'));
 const original=await readFile(new URL('needles.webp',dir)),boughs=await readFile(new URL('boughs.webp',dir));
 const sha=b=>createHash('sha256').update(b).digest('hex');
 assert.equal(meta.license,'CC0-1.0');assert.equal(meta.source_sha256,sha(original));
 assert.equal(meta.files[0].sha256,sha(boughs));
 assert.equal(meta.files[0].size,boughs.length);assert.ok(boughs.length<320*1024);
 assert.equal(boughs.subarray(0,4).toString(),'RIFF');
 assert.equal(boughs.subarray(8,12).toString(),'WEBP');
});

test('asset readiness swaps the existing near meshes without changing trees, bark or draw count',async()=>{
 let requests=0;
 const material=photographicBoughMaterial({loadTexture:async url=>{requests++;assert.ok(url.href.endsWith('/fir/boughs.webp'));return new T.Texture();}});
 const scene=new T.Scene(),forest=buildForest(scene,[[12,30,20,14,0],[128,32,18,11,0],[310,34,20,16,0]],{boughPhotos:material});
 forest.update(0,0);
 const active=()=>scene.children.filter(o=>o.visible);
 const draw=active().length,near=active().find(m=>m.name==='Spruce crown 0');
 const bark=active().find(m=>m.name==='Spruce bark 0');
 const g=near.geometry,wood=bark.geometry,mat=near.instanceMatrix.array.slice(),bound=near.boundingSphere.radius;
 assert.equal(material.state,'loading');assert.equal(forest.photoCount,0);
 await Promise.all([material.load(),material.load()]);assert.equal(requests,1);
 forest.update(0,0);assert.equal(material.state,'ready');assert.equal(forest.photoCount,1);
 assert.notEqual(near.geometry,g);assert.equal(near.material,material.material);
 assert.equal(bark.geometry,wood);assert.deepEqual(near.instanceMatrix.array,mat);
 assert.equal(active().length,draw);assert.ok(near.boundingSphere.radius>=bound);
 forest.update(65,0);assert.equal(forest.photoCount,2);
 forest.update(1100,0);assert.equal(forest.photoCount,0);
 forest.update(0,0);assert.equal(forest.photoCount,1);
});
test('failed branch atlas leaves existing solid spruce fallback in place',async()=>{
 const photo=photographicBoughMaterial({loadTexture:async()=>{throw Error('offline')}});
 const scene=new T.Scene(),forest=buildForest(scene,[[12,30,20,14,0]],{boughPhotos:photo});
 forest.update(0,0);const near=scene.children.find(x=>x.visible&&x.name==='Spruce crown 0'),before=near.geometry;
 assert.equal(await photo.load(),false);forest.update(0,0);
 assert.equal(photo.state,'fallback');assert.equal(forest.photoCount,0);assert.equal(near.geometry,before);
});

test('near-only fuller spruce boughs retain the v22 topology and UVs, and increase card coverage within old bounds',()=>{
 const area=g=>{
  let sum=0;const p=g.attributes.position.array;
  for(let i=0;i<p.length;i+=9){
   const u=[p[i+3]-p[i],p[i+4]-p[i+1],p[i+5]-p[i+2]],v=[p[i+6]-p[i],p[i+7]-p[i+1],p[i+8]-p[i+2]];
   sum+=.5*Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
  }
  return sum;
 };
 for(const mature of [false,true])for(const seed of [72,7201,14330,7261,8073,5137]){
  const old=photographicSpruce(seed,mature),g=fullSpruce(seed,mature),repeat=fullSpruce(seed,mature);
  assert.deepEqual(g.attributes.position.array,repeat.attributes.position.array);
  assert.equal(g.attributes.position.count,old.attributes.position.count);
  assert.deepEqual(g.attributes.uv.array,old.attributes.uv.array);
  assert.deepEqual(g.attributes.color.array,old.attributes.color.array);
  g.computeBoundingBox();const {min,max}=g.boundingBox;
  assert.ok(min.y>0&&max.y>=1&&max.y<1.025);
  assert.ok(Math.max(-min.x,-min.z,max.x,max.z)<.33);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  const ratio=area(g)/area(old);assert.ok(ratio>(mature?1.35:1.55)&&ratio<1.70);
 }
 assert.equal(fullMaterial().material.alphaTest,.29);
 assert.equal(photographicBoughMaterial().material.alphaTest,.37);
});
