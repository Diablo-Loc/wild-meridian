import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hangingSpruce,foregroundSpruceDetail} from '../dist/spruce-boughs.mjs';

test('irregular near crowns are stable, bounded, and keep open trunk space',()=>{
 for(const seed of [7261,5137]){
  const a=hangingSpruce(seed),b=hangingSpruce(seed),p=a.attributes.position;
  assert.deepEqual(p.array,b.attributes.position.array);
  assert.ok(p.count/3>5500&&p.count/3<8200);
  a.computeBoundingBox();
  const {min,max}=a.boundingBox;
  assert.ok(min.y>.10&&max.y>=.999&&max.y<=1.021);
  assert.ok(Math.max(Math.abs(min.x),Math.abs(min.z),max.x,max.z)<.30);
  assert.ok(a.attributes.normal.array.every(Number.isFinite));
  assert.ok(a.attributes.color.array.every(c=>Number.isFinite(c)&&c>=0&&c<1));
 }
 assert.notDeepEqual(hangingSpruce(7261).attributes.position.array,hangingSpruce(5137).attributes.position.array);
});
test('foreground spruce distance hysteresis leaves the same distant crown',()=>{
 assert.equal(foregroundSpruceDetail(107),true);
 assert.equal(foregroundSpruceDetail(120),false);
 assert.equal(foregroundSpruceDetail(120,true),true);
 assert.equal(foregroundSpruceDetail(138,true),false);
});
