import {test} from 'node:test';
import assert from 'node:assert/strict';
import {descentWoodland,woodlandCover} from '../dist/descent-woodland.mjs';
import {lakeWalk,roadX,terrain,WATER} from '../dist/world.mjs';

test('canopy stands close the valley flanks while retaining the clearing and road',()=>{
 const trees=descentWoodland(terrain),walk=lakeWalk();
 assert.ok(trees.length>=220&&trees.length<=466,trees.length);
 assert.deepEqual(descentWoodland(terrain),trees);
 for(const [i,t] of trees.entries()){
  const [x,y,z,w,,h]=t;
  assert.ok(y>WATER+3.14&&Math.abs(y+.055-terrain(x,z))<=1e-8);
  assert.ok(Math.abs(x-roadX(z))>=20);
  assert.ok(w>=h&&h>=5.3&&h<23&&woodlandCover(x,y+.055,z)>=.23);
  assert.ok(walk.every(p=>Math.hypot(x-p.x,z-p.z)>10));
  for(const [X,,Z,W] of trees.slice(0,i))
   assert.ok(Math.hypot(x-X,z-Z)+1e-7>=Math.max(1.8,w*.145)+Math.max(1.8,W*.145));
 }
 const sides=Object.groupBy(trees,([x,,z])=>x<roadX(z)?'west':'east');
 assert.ok(sides.west.length>=140&&sides.east.length>=50);
 const tree=trees[0];
 const rocks=[[tree[0],tree[1],tree[2],8]];
 assert.ok(descentWoodland(terrain,[tree],rocks).every(([x,,z])=>Math.hypot(x-tree[0],z-tree[2])>8));
});
