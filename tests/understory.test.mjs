import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tuftGeometry,shoreTufts} from '../dist/understory.mjs';
import {coastalStones} from '../dist/stone.mjs';
import {lakeWalk,roadX,terrain,WATER} from '../dist/world.mjs';

test('curved blades stay narrow and low without increasing the road triangle budget',()=>{
 const near=tuftGeometry(2),far=tuftGeometry(0,true);
 assert.equal(near.attributes.position.count,65*3);
 assert.equal(far.attributes.position.count,21*3);
 near.computeBoundingBox();
 assert.ok(near.boundingBox.max.y<.45);
 for(const g of [near,far])for(const a of [g.attributes.position,g.attributes.color,g.attributes.normal]){
  assert.ok([...a.array].every(Number.isFinite));
 }
 assert.notDeepEqual(tuftGeometry(0).attributes.position.array,near.attributes.position.array);
});

test('lakeside undergrowth is repeatable, follows dry terrain and preserves clear trail',()=>{
 const p=lakeWalk(), r=coastalStones(p),tufts=shoreTufts(p,r);
 assert.deepEqual(tufts,shoreTufts(p,r));
 assert.ok(tufts.length>100&&tufts.length<=351);
 for(const [x,y,z,sx,,sy] of tufts){
  assert.equal(y,terrain(x,z)-.04);
  assert.ok(y>WATER+.1&&sx<1.3&&sy<1.11);
  assert.ok(Math.abs(x-roadX(z))>=6.6);
  assert.ok(p.every(path=>Math.hypot(x-path.x,z-path.z)>=1.27));
 }
});
