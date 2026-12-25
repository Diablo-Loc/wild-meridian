import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {installPassSky,photoSource} from '../dist/pass-skylight.mjs';
import {cloudAdvection,hemisphereUV,prepareMovingSky,movingPhotoSource} from '../dist/moving-sky.mjs';
test('optional photographed cloud maps are CC0, hashed, and preserve two-plate GPU budget',async()=>{
 const dir=new URL('../dist/media/moving-sky/',import.meta.url);
 const {sources}=JSON.parse(await readFile(new URL('sources.json',dir)));
 assert.equal(sources.length,2);
 let pixels=0,bytes=0;
 for(const p of sources){
  const a=await readFile(new URL(p.product,dir));
  assert.equal(p.license,'CC0-1.0');assert.equal(p.sourceSHA256.length,64);
  assert.equal(a.toString('ascii',8,12),'WEBP');assert.equal(a.length,p.productBytes);assert.equal(createHash('sha256').update(a).digest('hex'),p.productSHA256);
  assert.deepEqual(p.resolution,[1536,1536]);pixels+=p.resolution.reduce((a,b)=>a*b);bytes+=a.length;
 }
 assert.equal(pixels,2*3072*768);assert.ok(bytes<250000);
});
test('upper-hemisphere octahedral mapping has no longitude seam and no horizon fold',()=>{
 for(let e=0;e<=90;e+=3)for(let az=0;az<360;az+=7){
  const theta=e*Math.PI/180,a=az*Math.PI/180,x=Math.sin(a)*Math.cos(theta),y=Math.sin(theta),z=Math.cos(a)*Math.cos(theta);
  const [u,v]=hemisphereUV(x,y,z);
  assert.ok(u>=0&&u<=1&&v>=0&&v<=1);
  const X=u+v-1,Z=u-v,Y=1-Math.abs(X)-Math.abs(Z),l=Math.hypot(X,Y,Z);
  assert.ok(Math.hypot(x-X/l,y-Y/l,z-Z/l)<1e-8);
  if(e===0)assert.ok(Math.min(u,v,1-u,1-v)<1e-12);
 }
 assert.deepEqual(hemisphereUV(0,1,0),[.5,.5]);
 assert.ok(Math.hypot(...hemisphereUV(-.000001,.8,-.6).map((k,i)=>k-hemisphereUV(.000001,.8,-.6)[i]))<.000003);
 assert.ok(!/\b(?:atan|asin|acos|textureGrad)\s*\(/.test(movingPhotoSource));
});
test('stationary cloud wind has bounded physically plausible speed and smooth deterministic motion',()=>{
 const speed=t=>Math.hypot(...cloudAdvection(t+.1).map((a,i)=>(a-cloudAdvection(t)[i])*26000));
 assert.ok(speed(14)>8&&speed(14)<15);
 assert.ok(Math.hypot(...cloudAdvection(24).map((a,i)=>(a-cloudAdvection(14)[i])*2600))>80);
 for(let i=0;i<100000;i+=61){assert.ok(speed(i)<16);assert.ok(Math.hypot(...cloudAdvection(i))<1.1);}
 assert.deepEqual(cloudAdvection(22),cloudAdvection(22));
});
test('failed/malformed optional photo pair leaves no retained partially-filled GPU textures',async()=>{
 let disposed=0;
 const load=async url=>{
  const t=new T.Texture({width:url.href.endsWith('dawn.webp')?1536:4,height:1536});
  t.addEventListener('dispose',()=>disposed++);return t;
 };
 await assert.rejects(prepareMovingSky(load));assert.equal(disposed,2);
 const ok=await prepareMovingSky(async()=>new T.Texture({width:1536,height:1536}));
 assert.equal(ok.textures.length,2);assert.equal(ok.source,movingPhotoSource);assert.equal(ok.drift,cloudAdvection);
});

test('optional sky installs only one pair and preserves the entire v51 shader on partial failure',async t=>{
 const oldDocument=globalThis.document;
 globalThis.document={};let fail=true,dispose=0;const fetched=[];
 t.mock.method(T.TextureLoader.prototype,'loadAsync',async path=>{
  const advanced=path.includes('/moving-sky/');fetched.push(advanced?'moving':'v51');
  const w=advanced?(fail&&path.includes('day.webp')?16:1536):3072,h=advanced?1536:768;
  const tex=new T.Texture({width:w,height:h});tex.addEventListener('dispose',()=>dispose++);return tex;
 });
 try{
  const classic='vec3 sky(vec3 d){return vec3(0.);}',make=()=>new T.ShaderMaterial({fragmentShader:classic+'\nvoid main(){}'});
  let scene=new T.Scene(),mat=make();await installPassSky(scene,[mat],classic);
  assert.equal(scene.userData.movingSky,'v51');assert.deepEqual(fetched,['moving','moving','v51','v51']);assert.equal(dispose,2);assert.equal(scene.children.length,1);assert.equal(mat.uniforms.lowSky.value.image.width,3072);
  assert.equal(mat.fragmentShader,classic.replace('vec3 sky(vec3 d)','vec3 classicSky(vec3 d)')+photoSource+'\nvoid main(){}');
  fetched.length=0;fail=false;scene=new T.Scene();mat=make();await installPassSky(scene,[mat],classic);
  assert.equal(scene.userData.movingSky,'ready');assert.deepEqual(fetched,['moving','moving']);assert.equal(scene.children.length,1);assert.equal(mat.uniforms.lowSky.value.image.width,1536);assert.ok(mat.fragmentShader.includes(movingPhotoSource));
 }finally{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;}
});
