import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {terrain,roadX,WATER} from '../dist/world.mjs';
import {headwallPhotoWeight,headwallPhotoScales,photoFactor,headwallPhotoState,applyHeadwallPhoto} from '../dist/headwall-photo.mjs';
import {applyGroundDetail} from '../dist/ground-detail.mjs';
import {applyMeadowFloor} from '../dist/meadow-floor.mjs';

test('photo mask is deterministic, confined to the high eastern headwall and never reaches road or water',()=>{
 let strong=0;
 for(let x=900;x<=1800;x+=40)for(let z=-1520;z<=720;z+=40){
  const y=terrain(x,z),s=Math.hypot(terrain(x+4,z)-y,terrain(x,z+4)-y)/4;
  const amount=headwallPhotoWeight(x,y,z,s);
  assert.ok(amount>=0&&amount<=1);
  assert.equal(amount,headwallPhotoWeight(x,y,z,s));
  if(amount>.45)strong++;
  if(x<=940||z<=-1500||z>=680||y<95)assert.equal(amount,0);
 }
 assert.ok(strong>200,'photo weight should actually cover exposed stone');
 for(let z=-2300;z<=2300;z+=20){
  const x=roadX(z);
  assert.equal(headwallPhotoWeight(x,terrain(x,z),z,1.3),0);
  assert.equal(headwallPhotoWeight(1300,WATER,z,1.7),0);
  assert.equal(headwallPhotoWeight(-1400,250,z,1),0);
 }
});
test('neutral photo brightness leaves existing albedo and calibrated extremes bounded',()=>{
 assert.equal(photoFactor(.5,.5),1);
 assert.equal(photoFactor(0,0),.67);
 assert.equal(photoFactor(1,1),1.32);
 assert.ok(photoFactor(.6,.6)>photoFactor(.4,.4));
 assert.deepEqual(headwallPhotoScales.fracture,[42,37]);
});
test('packed raw CC0 data is local, byte-verified and bounded',async()=>{
 const dir=new URL('../dist/media/headwall/',import.meta.url);
 const meta=JSON.parse(await readFile(new URL('provenance.json',dir),'utf8'));
 const bytes=await readFile(new URL('cliff-photo.png',dir)),sha=createHash('sha256').update(bytes).digest('hex');
 assert.equal(meta.files[0].sha256,sha);assert.equal(meta.files[0].size,bytes.length);
 assert.equal(meta.license,'CC0-1.0');assert.equal(meta.sources.length,3);
 assert.ok(bytes.length<230*1024);assert.equal(bytes.readUInt32BE(16),256);assert.equal(bytes.readUInt32BE(20),256);
});
test('photo shader retains the ground/meadow hooks and neutral offline fallback',()=>{
 const m=new T.MeshStandardMaterial();
 applyGroundDetail(m);applyMeadowFloor(m);applyHeadwallPhoto(m);
 const s={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 m.onBeforeCompile(s);
 assert.equal(headwallPhotoState(),'fallback');
 assert.equal(s.uniforms.wmHeadwallReady.value,0);
 assert.ok(s.fragmentShader.includes('wmGroundFactor')&&s.fragmentShader.includes('wmMeadowMix'));
 assert.ok(s.fragmentShader.includes('wmRockMix')&&s.fragmentShader.includes('wmRockNormal'));
 assert.ok(s.vertexShader.includes('headwallPhotoCover'));
 assert.equal((s.fragmentShader.match(/texture2D\(wmHeadwallPhoto,/g)??[]).length,2,'the two mutually exclusive paths share one texture');
 assert.equal((s.fragmentShader.match(/uniform sampler2D wmHeadwallPhoto/g)??[]).length,1);
 assert.ok(!s.fragmentShader.includes('uniform sampler2D wmSurveyFace'));
 assert.match(s.fragmentShader,/else if\(wmHeadwallReady/,'mutually exclusive paths, one sample on the rock');
 assert.equal(s.uniforms.wmSurveyFaceReady.value,0);
 assert.ok(m.customProgramCacheKey().endsWith(':headwall-photo-v3'));
});
