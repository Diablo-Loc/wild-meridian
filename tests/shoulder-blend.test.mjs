import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {HALF,roadX} from '../dist/world.mjs';
import {roadFinish} from '../dist/road-surface.mjs';
import {groundColorSampler,makeShoulderStrip,shoulderAxisAt,shoulderWeights,createShoulderBlend} from '../dist/shoulder-blend.mjs';
function mockGround(){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([-2500,0,-2500,2500,0,-2500,-2500,0,2500,2500,0,2500],3));
 geo.setAttribute('color',new T.Float32BufferAttribute([.2,.3,.4,.4,.3,.2,.6,.7,.8,.8,.7,.6],3));return geo;
}
test('road shoulder strip reproduces rendered route centerline and triangle-sampled local color',()=>{
 const sample=groundColorSampler(mockGround());
 const a=sample(0,0);assert.ok(Math.abs(a[0]-.5)<1e-6&&Math.abs(a[1]-.5)<1e-6&&Math.abs(a[2]-.5)<1e-6);
 const data=makeShoulderStrip(sample),n=2*HALF/5+1;
 assert.equal(data.length,n*3*4);
 for(let i=0;i<n-1;i++){
  const z=-HALF+5*i,t=.37,exact=roadX(z)*(1-t)+roadX(z+5)*t;
  assert.ok(Math.abs(shoulderAxisAt(z+5*t,data)-exact)<.007);
  const x=roadX(z),rgb=sample(x-7.2,z);
  for(let c=0;c<3;c++)assert.ok(Math.abs(data[(i+n)*4+c]/255-rgb[c])<.0021);
 }
});
test('shared shoulder is exactly matched across the physical seam, then tapers before meadow and lake trail',()=>{
 for(const z of [-1900,-360,-85,165,385,1430])for(const side of [-1,1]){
  assert.deepEqual(shoulderWeights(side*3.60,z),{road:0,ground:0});
  for(const d of [4.84,5.3,5.45])assert.deepEqual(shoulderWeights(side*d,z),{road:1,ground:1});
  assert.equal(shoulderWeights(side*9,z).ground,0);
 }
 assert.equal(shoulderWeights(6.65,-85).ground,0,'lakeside footpath clear');
 assert.ok(shoulderWeights(-6.65,-85).ground>.40,'west verge remains coherent');
});
test('optional shoulder finish preserves fallback, then shares one texture and strip without dropping center paint',async()=>{
 const ground=new T.MeshStandardMaterial(),road=roadFinish(),key=road.customProgramCacheKey(),geo=mockGround();
 const missing=createShoulderBlend(geo,ground,road,{loadTexture:()=>Promise.reject(Error('offline'))});
 await new Promise(r=>setTimeout(r,0));assert.equal(missing.active,false);assert.equal(road.customProgramCacheKey(),key);
 const loaded=createShoulderBlend(geo,ground,road,{loadTexture:()=>Promise.resolve(new T.Texture())});
 await new Promise(r=>setTimeout(r,0));assert.equal(loaded.active,true);
 const sh=()=>({uniforms:{},vertexShader:'#include <begin_vertex>\n#include <color_pars_vertex>\n#include <color_vertex>',fragmentShader:'#include <color_pars_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <clearcoat_normal_fragment_begin>'});
 const a=sh(),b=sh();ground.onBeforeCompile(a);road.onBeforeCompile(b);
 assert.equal(a.uniforms.wmShoulderStrip.value,b.uniforms.wmShoulderStrip.value);
 assert.equal(a.uniforms.wmShoulderPhoto.value,b.uniforms.wmShoulderPhoto.value);
 assert.ok(!b.fragmentShader.includes(')discard;'),'only legacy coarse outer gravel discard is replaced');
 assert.ok(b.fragmentShader.includes('stone>.5&&offset>4.05')&&b.fragmentShader.includes('float flake='));
 assert.ok(a.fragmentShader.includes('wmShoulderMix=inner*')&&a.fragmentShader.includes('roughnessFactor=mix'));
 assert.ok(a.fragmentShader.includes('abs(wmShoulderP.y-(-85.0))'));assert.ok(!a.fragmentShader.includes('y--'));
});
