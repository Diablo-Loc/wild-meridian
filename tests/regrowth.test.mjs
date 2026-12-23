import {test} from 'node:test';
import assert from 'node:assert/strict';
import {regrowthPlanting,regrowthGeometry} from '../dist/regrowth.mjs';
import {roadX,WATER,LAKE_WALK_Z} from '../dist/world.mjs';

test('young conifers are deterministic, bounded and clear of roads, water and rocks',()=>{
 const ground=()=>WATER+15,a=regrowthPlanting(ground),b=regrowthPlanting(ground);
 assert.deepEqual(a,b);assert.ok(a.length>=100&&a.length<=225);
 for(const [x,y,z,w,,h] of a){
  assert.ok(Math.abs(x-roadX(z))>=10.8&&y>WATER+1&&h>=1.10&&h<=5.15);
  if(x>roadX(z))assert.ok(Math.abs(z-LAKE_WALK_Z)>=53&&z<=532);
  assert.ok(w>h);
 }
 assert.deepEqual(regrowthPlanting(()=>WATER),[]);
 const [x,,z]=a[0];assert.ok(regrowthPlanting(ground,[],[[x,WATER+15,z,3]]).every(t=>Math.hypot(t[0]-x,t[2]-z)>2.55));
});

test('three-dimensional photographic sprays are small, bounded and variant-specific',()=>{
 const a=regrowthGeometry(20823,true),b=regrowthGeometry(22826,false);
 for(const g of [a,b]){
  assert.equal(g.attributes.position.count,g.attributes.uv.count);
  assert.equal(g.attributes.position.count,g.attributes.normal.count);
  assert.ok(g.attributes.position.count/3<=420);
  assert.ok(g.boundingSphere.radius<1);
  assert.ok(Array.from(g.attributes.uv.array).every(n=>n>0&&n<1));
 }
 assert.notDeepEqual(a.attributes.position.array,b.attributes.position.array);
});
