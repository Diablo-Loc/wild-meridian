import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX,roadHeight,terrain,WATER,lakeWalk} from '../dist/world.mjs';
import {roadDelineators,scenicSignPlacements} from '../dist/road-furniture.mjs';
import {laybyAxis,laybyWeights,laybySignPlacement,createLayby} from '../dist/layby.mjs';
test('bay follows road and has open 4m parallel parking core, tapered ends and no lane overlap',()=>{
 for(let z=-86;z<=-47;z+=.25){
  assert.ok(Math.abs(laybyAxis(z)-roadX(z))<.001);
  for(let d=-8;d<=4.65;d+=.25)assert.equal(laybyWeights(roadX(z)+d,z).surface,0);
  for(let d=11.2;d<20;d+=.5)assert.equal(laybyWeights(roadX(z)+d,z).surface,0);
 }
 for(let z=-72;z<=-58;z++)for(let d=5.6;d<=9.9;d+=.1){
  const x=roadX(z)+d;assert.ok(laybyWeights(x,z).parking>.9);
  assert.ok(terrain(x,z)>WATER+1.9);assert.ok(Math.abs(terrain(x,z)-roadHeight(z))<.06);
 }
 assert.equal(laybyWeights(roadX(-88)+7,-88).surface,0);
 assert.equal(laybyWeights(roadX(-47)+7,-47).surface,0);
 assert.ok(laybyWeights(lakeWalk()[0].x,lakeWalk()[0].z).connector>0);
 const sign=laybySignPlacement(terrain);assert.ok(sign&&laybyWeights(sign.x,sign.z).surface===0);
 assert.ok(roadDelineators(terrain).every(p=>laybyWeights(p.x,p.z).parking<.12));
 assert.ok(scenicSignPlacements(terrain).every(p=>laybyWeights(p.x,p.z).parking===0));
});
test('photo source metadata and packed local artwork are exact and bounded',()=>{
 const root=new URL('../dist/media/layby/',import.meta.url);
 const meta=JSON.parse(readFileSync(new URL('provenance.json',root),'utf8'));
 assert.equal(meta.license,'CC0-1.0');assert.equal(meta.asset.width_m,3);
 for(const f of meta.files){
  const b=readFileSync(new URL(f.name,root));
  assert.equal(b.length,f.size);assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);
 }
 assert.ok(meta.files.reduce((n,f)=>n+f.size,0)<150000);
});
test('atomic optional art preserves exact fallback, clears only apron plants, and grounds one marker',async()=>{
 const scene=new T.Scene(),ground=new T.MeshStandardMaterial(),grass=new T.MeshStandardMaterial(),key=ground.customProgramCacheKey();
 const rejected=createLayby(scene,terrain,ground,[grass],{loadTexture:()=>Promise.reject(Error('offline'))});
 await new Promise(r=>setTimeout(r,0));assert.equal(rejected.active,false);assert.equal(scene.children.length,0);
 assert.equal(ground.customProgramCacheKey(),key);
 let resolvePhoto,resolveSign;
 const ready=createLayby(scene,terrain,ground,[grass,grass],{loadTexture:u=>new Promise(r=>{if(u.href.endsWith('gravel-photo.png'))resolvePhoto=r;else resolveSign=r;})});
 resolvePhoto(new T.Texture());await Promise.resolve();
 assert.equal(ready.active,false);assert.equal(scene.children.length,0);
 resolveSign(new T.Texture());await new Promise(r=>setTimeout(r,0));
 assert.equal(ready.active,true);assert.equal(scene.children.length,1);assert.equal(scene.children[0].children.length,3);
 const g=scene.children[0];assert.ok(Math.abs(g.position.y-(terrain(g.position.x,g.position.z)-.04))<1e-7);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <roughnessmap_fragment>\n#include <clearcoat_normal_fragment_begin>'};
 ground.onBeforeCompile(shader);assert.ok(shader.uniforms.wmLaybyPhoto&&shader.fragmentShader.includes('wmApron'));
 const sh={vertexShader:'#include <begin_vertex>',fragmentShader:'',uniforms:{}};grass.onBeforeCompile(sh);assert.ok(sh.vertexShader.includes('instanceMatrix[3]'));
 assert.equal((grass.customProgramCacheKey().match(/layby-plant-clearance-v1/g)||[]).length,1);
});
