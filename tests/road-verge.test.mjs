import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roadX,LAKE_WALK_Z} from '../dist/world.mjs';
import {bakeVergeAxis,vergeAxisAt,vergeSunStrength,vergeWeights} from '../dist/road-verge.mjs';

test('verge material follows the drawn centerline accurately and ends before the lake path',()=>{
 const data=bakeVergeAxis();
 assert.ok(data.byteLength<1000);
 assert.deepEqual(data,bakeVergeAxis());
 for(let z=-425;z<=635;z+=.25){
  const start=Math.floor(z/5)*5,t=(z-start)/5;
  const axis=roadX(start)*(1-t)+roadX(start+5)*t;
  assert.ok(Math.abs(vergeAxisAt(z,data)-axis)<.0031);
 }
 for(const z of [0,285,410]){
  assert.deepEqual(vergeWeights(4.5,z),{core:0,spill:0});
  assert.deepEqual(vergeWeights(-10.25,z),{core:0,spill:0});
  assert.ok(vergeWeights(-5.8,z).core>.92);
  assert.ok(vergeWeights(7.1,z).spill>.7);
 }
 assert.equal(vergeWeights(6,LAKE_WALK_Z).core,0);
 assert.ok(vergeWeights(-6,LAKE_WALK_Z).core>.85);
 assert.equal(vergeWeights(6,635).core,0);
 assert.equal(vergeWeights(-6,-425).spill,0);
});

test('the gravel blend preserves the original dawn ground palette',()=>{
 assert.equal(vergeSunStrength(.096),0);
 assert.equal(vergeSunStrength(.151),0);
 assert.ok(vergeSunStrength(.28)>.32&&vergeSunStrength(.28)<.6);
 assert.equal(vergeSunStrength(.90),1);
});
