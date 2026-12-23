import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alderPlanting,alderGeometry} from '../dist/alder-groves.mjs';
import {terrain,roadX,WATER,LAKE_WALK_Z} from '../dist/world.mjs';

test('alder groups are deterministic, grounded and clear of road and access',()=>{
 const trees=alderPlanting(terrain);
 assert.deepEqual(trees,alderPlanting(terrain));
 assert.ok(trees.length>=40&&trees.length<=88);
 for(let i=0;i<trees.length;i++){
  const [x,y,z,w, ,h]=trees[i];const d=x-roadX(z);
  assert.ok(Math.abs(d)>=13&&y>WATER+1.10&&h>=2.25&&h<=7.9);
  assert.ok(d<0||Math.abs(z-LAKE_WALK_Z)>=55);
  assert.ok(Math.abs(terrain(x,z)-y-.04)<1e-8);
  for(const [X,,Z,W] of trees.slice(0,i))assert.ok(Math.hypot(X-x,Z-z)>=(w+W)*.29);
 }
 const avoid=trees.map(([x,y,z])=>[x,y,z,8]);
 for(const [x,,z,w] of alderPlanting(terrain,avoid,[]))for(const [X,,Z] of avoid)
  assert.ok(Math.hypot(X-x,Z-z)>=Math.max(1.4,8*.16)+w*.29);
});
test('original leaf sprays and tapering branch mesh are bounded and finite',()=>{
 for(const seed of [7281,9280]){
  const {leaf,bark}=alderGeometry(seed);
  for(const g of [leaf,bark]){
   assert.ok(g.attributes.position.array.every(Number.isFinite));
   assert.ok(g.attributes.normal.array.every(Number.isFinite));
   assert.ok(g.attributes.color.array.every(Number.isFinite));
   assert.ok(g.attributes.position.count/3<700);
  }
  assert.equal(leaf.attributes.uv.count,leaf.attributes.position.count);
  assert.ok(leaf.attributes.uv.array.every(x=>x>=0&&x<=1));
  assert.ok(leaf.boundingSphere.radius<1&&bark.boundingSphere.radius<1);
 }
 const texture=readFileSync(new URL('../dist/media/alder/leaves.webp',import.meta.url));
 assert.equal(texture.subarray(0,4).toString(),'RIFF');assert.equal(texture.subarray(8,12).toString(),'WEBP');
 assert.ok(texture.length<100000);
});
