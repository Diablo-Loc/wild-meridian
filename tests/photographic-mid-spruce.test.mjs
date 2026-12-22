import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {photographicMidSpruce,photographicMidMaterial,midBoughTexture} from '../dist/photographic-mid-spruce.mjs';
import {photographicBoughMaterial} from '../dist/photographic-spruce.mjs';
import {buildForest,spruceGeometry} from '../dist/forest.mjs';

test('middle photo branch variation preserves the exact previous triangle count',()=>{
 for(const seed of [72,7201,14330]){
  const g=photographicMidSpruce(seed),repeat=photographicMidSpruce(seed);
  const before=spruceGeometry(1,seed).foliage.attributes.position;
  assert.equal(g.attributes.position.count,before.count);
  assert.deepEqual(g.attributes.position.array,repeat.attributes.position.array);
  assert.equal(g.attributes.uv.count,g.attributes.position.count);
  assert.ok(g.attributes.uv.array.every(v=>Number.isFinite(v)&&v>0&&v<1));
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  g.computeBoundingBox();const {min,max}=g.boundingBox;
  assert.ok(min.y>=0&&max.y>=1&&max.y<1.025);
  assert.ok(Math.max(-min.x,-min.z,max.x,max.z)<.33);
 }
 assert.notDeepEqual(photographicMidSpruce(72).attributes.position.array,photographicMidSpruce(7201).attributes.position.array);
});
test('middle material uses the mip-safe texture and keeps the previous dawn shader hook',()=>{
 const near=new T.MeshStandardMaterial({map:new T.Texture(),alphaToCoverage:true,alphaTest:.37,vertexColors:true,side:T.DoubleSide});
 const original=new T.MeshStandardMaterial(),f=()=>{},cache=()=>'dawn';
 original.onBeforeCompile=f;original.customProgramCacheKey=cache;
 const texture=new T.Texture(),mid=photographicMidMaterial(near,original,texture);
 assert.equal(mid.map,texture);assert.notEqual(mid.map,near.map);assert.equal(mid.onBeforeCompile,f);assert.equal(mid.customProgramCacheKey,cache);
 assert.ok(mid.alphaTest<near.alphaTest&&mid.alphaTest>0);assert.equal(mid.alphaToCoverage,true);
 assert.equal(mid.transparent,false);assert.equal(mid.depthWrite,true);
});
test('middle detail reuses visible meshes and falls back at the far tier; near path remains exact',async()=>{
 const positions=[[12,30,20,14,0],[128,32,18,11,0],[310,34,20,16,0]];
 const scene=new T.Scene(),asset=photographicBoughMaterial({loadTexture:async()=>new T.Texture()});
 const middle=midBoughTexture({loadTexture:async()=>new T.Texture()});
 const forest=buildForest(scene,positions,{boughPhotos:asset,midTexture:middle});
 forest.update(0,0);
 const active=()=>scene.children.filter(o=>o.visible);
 const count=active().length,before=active().filter(x=>x.name==='Spruce crown 1').map(x=>({mesh:x,geo:x.geometry,matrix:x.instanceMatrix.array.slice(),radius:x.boundingSphere.radius}));
 assert.equal(forest.midPhotoCount,0);await asset.load();forest.update(0,0);
 assert.equal(forest.midPhotoState,'loading');await middle.load();forest.update(0,0);
 assert.equal(forest.midPhotoCount,2);assert.equal(forest.photoCount,1);assert.equal(active().length,count);
 for(const {mesh,geo,matrix,radius} of before){
  assert.notEqual(mesh.geometry,geo);assert.equal(mesh.geometry.attributes.position.count,geo.attributes.position.count);
  assert.deepEqual(mesh.instanceMatrix.array,matrix);assert.ok(mesh.boundingSphere.radius>=radius);
  assert.equal(mesh.material.map,middle.map);
 }
 forest.update(1100,0);assert.equal(forest.midPhotoCount,0);
 forest.update(0,0);assert.equal(forest.midPhotoCount,2);
 const other=new T.Scene(),control=buildForest(other,positions,{boughPhotos:asset,midBoughs:false});
 control.update(0,0);assert.equal(control.photoCount,1);assert.equal(control.midPhotoCount,0);
 assert.equal(other.children.find(x=>x.visible&&x.name==='Spruce crown 1').material.map,null);
});

test('mip-safe atlas has verified local CC0 source, decoded-size budget and offline fallback',async()=>{
 const dir=new URL('../dist/media/fir/',import.meta.url),meta=JSON.parse(await readFile(new URL('boughs-mid-provenance.json',dir),'utf8'));
 const src=await readFile(new URL('boughs.webp',dir)),out=await readFile(new URL('boughs-mid.png',dir)),sha=b=>createHash('sha256').update(b).digest('hex');
 assert.equal(meta.source_sha256,sha(src));assert.equal(meta.files[0].sha256,sha(out));assert.equal(meta.license,'CC0-1.0');
 assert.ok(out.length<210*1024);assert.equal(out.readUInt32BE(16),512);assert.equal(out.readUInt32BE(20),256);
 let calls=0;const fail=midBoughTexture({loadTexture:async u=>{calls++;assert.ok(u.href.endsWith('boughs-mid.png'));throw Error('offline');}});
 const scene=new T.Scene(),near=photographicBoughMaterial({loadTexture:async()=>new T.Texture()});
 const forest=buildForest(scene,[[12,30,20,14,0],[128,32,18,11,0]],{boughPhotos:near,midTexture:fail});
 forest.update(0,0);await near.load();forest.update(0,0);await Promise.all([fail.load(),fail.load()]);forest.update(0,0);
 assert.equal(calls,1);assert.equal(forest.midPhotoState,'fallback');assert.equal(forest.midPhotoCount,0);assert.equal(forest.photoCount,1);
});
