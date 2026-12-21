import assert from 'node:assert/strict';
import {test} from 'node:test';
import {northCopse,northCopseCover} from '../dist/north-copse.mjs';
import {terrain,roadX,WATER} from '../dist/world.mjs';

test('north copse grows in local groups with a clearing and dry roadside setback',()=>{
 const trees=northCopse(terrain);
 assert.ok(trees.length>=95&&trees.length<=154);
 assert.deepEqual(trees,northCopse(terrain));
 for(const [i,[x,y,z,w,,h,tint]] of trees.entries()){
  assert.ok(x<roadX(z)-29&&z< -177&&z> -470&&y>WATER+2.24);
  assert.ok(northCopseCover(x,y+.06,z)>=.25&&Math.abs(terrain(x,z)-y-.06)<1e-7);
  assert.ok(h>6&&h<21&&w>h&&tint>=.86&&tint<1.2);
  assert.ok(trees.slice(0,i).every(([tx,,tz])=>Math.hypot(x-tx,z-tz)>=5.2));
 }
 const z=-281,d=59+(-z-250)*.31;
 assert.equal(northCopseCover(roadX(z)-d,WATER+10,z),0);
 assert.ok(northCopseCover(roadX(z)-56,WATER+10,z)>.25);
 const [x,y,z0]=trees[0],blocked=northCopse(terrain,[[x,y,z0]],[[x,y,z0,8]]);
 assert.ok(blocked.every(([tx,,tz])=>Math.hypot(x-tx,z0-tz)>=8*.76));
});
