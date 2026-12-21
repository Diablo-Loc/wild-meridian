import test from 'node:test';
import assert from 'node:assert/strict';
import {lakeWalk,terrain,roadX,WATER} from '../dist/world.mjs';
import {depositBounds,depositWeights,applyShoreDeposits} from '../dist/shore-deposits.mjs';

test('shore gravel forms separate dry bars and a bounded transition at the water',()=>{
 const b=depositBounds();
 const at=(x,z,h)=>depositWeights(b,b.x+x,h??terrain(b.x+x,b.z+z),b.z+z);
 assert.ok(at(-7,-13).dry>.6&&at(-8.5,12).dry>.6);
 assert.equal(at(-7,1).dry,0);
 assert.ok(at(5,12,WATER+.19).wet>.5);
 assert.equal(at(-7,12,WATER-.1).wet+at(-7,12,WATER-.1).dry,0);
 assert.equal(at(-7,12,WATER+2.5).wet+at(-7,12,WATER+2.5).dry,0);
 for(const p of lakeWalk()){
  const onRoad=depositWeights(b,roadX(p.z),p.y,p.z);
  assert.deepEqual(onRoad,{wet:0,dry:0});
 }
 for(const [x,z] of [[-20,0],[16,0],[-7,-44],[-7,44]])assert.deepEqual(at(x,z),{wet:0,dry:0});
});
test('bank color runs on rendered geometry without an extra texture',()=>{
 const material={customProgramCacheKey:()=> 'ground',onBeforeCompile(s){
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n compositeTrail();');
 }};
 const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
 const b=depositBounds();
 applyShoreDeposits(material,b);
 material.onBeforeCompile(shader);
 assert.deepEqual(shader.uniforms.wmShoreDeposit.value,[b.x,b.z,b.start]);
 assert.match(shader.vertexShader,/modelMatrix\*vec4\(transformed,1.0\)/);
 assert.ok(shader.fragmentShader.indexOf('float dry=')<shader.fragmentShader.indexOf('compositeTrail();'));
 assert.doesNotMatch(shader.fragmentShader,/sampler|texture2D/);
});
