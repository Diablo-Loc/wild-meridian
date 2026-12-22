import {test} from 'node:test';import assert from 'node:assert/strict';
import {understoryFirAnchors,fullerFirCrown} from '../dist/fir-branch-fill.mjs';

test('supplemental fir crowns taper naturally and use small anchored photo meshes',()=>{
 const seeds=[43692,85411,127130];
 for(const seed of seeds){
  const a=understoryFirAnchors(seed),b=understoryFirAnchors(seed);
  assert.deepEqual(a,b);
  assert.ok(a.length>=450&&a.length<=600);
  assert.ok(a.every(v=>Math.hypot(v.base[0],v.base[2])<.26&&v.end[1]>.075));
  const g=fullerFirCrown(seed,1),p=g.attributes.position;
  assert.ok(p.count/3>=1000&&p.count/3<=1450);
  assert.equal(g.attributes.uv.count,p.count);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  const {min,max}=g.boundingBox;
  assert.ok(min.y>.035&&max.y<1);
  assert.ok(Math.max(-min.x,-min.z,max.x,max.z)<.37);
  const h=fullerFirCrown(seed,5.7);assert.ok(Math.abs(h.boundingBox.max.y-5.7*max.y)<1e-6);
 }
 assert.notDeepEqual(fullerFirCrown(seeds[0],1).attributes.position.array,fullerFirCrown(seeds[1],1).attributes.position.array);
});
