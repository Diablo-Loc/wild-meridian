import {test} from 'node:test';import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {hangingSpruce} from '../dist/spruce-boughs.mjs';
import {needleSprays,spruceNeedleMaterial,spruceNeedlesNear} from '../dist/spruce-needles.mjs';

test('needles sit on authored boughs and stay within two specimen budgets',()=>{
 for(const seed of [7261,5137]){
  const keys=[],a=hangingSpruce(seed,keys),b=hangingSpruce(seed);
  assert.deepEqual(a.attributes.position.array,b.attributes.position.array);
  assert.ok(keys.length>220&&keys.length<400);
  const g=needleSprays(keys,seed),repeat=needleSprays(keys,seed);
  assert.deepEqual(g.attributes.position.array,repeat.attributes.position.array);
  assert.ok(g.attributes.position.count/3<1000);
  assert.equal(g.attributes.uv.count,g.attributes.position.count);
  assert.ok(g.attributes.uv.array.every(v=>Number.isFinite(v)&&v>0&&v<1));
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.y>.07&&g.boundingBox.max.y<.91);
  assert.ok(Math.max(Math.abs(g.boundingBox.min.x),Math.abs(g.boundingBox.min.z),g.boundingBox.max.x,g.boundingBox.max.z)<.30);
 }
});
test('near needles load only on demand, use the existing atlas and keep solid fallback',async()=>{
 let requests=0;const tex=new T.Texture();
 const s=spruceNeedleMaterial({loadTexture:async url=>{
  requests++;assert.ok(url.href.endsWith('/media/fir/needles.webp'));return tex;
 }});
 assert.equal(s.state,'idle');assert.equal(requests,0);
 await Promise.all([s.load(),s.load()]);assert.equal(requests,1);
 assert.equal(s.state,'ready');assert.equal(s.material.map,tex);
 assert.equal(s.material.alphaTest,.46);assert.equal(tex.colorSpace,T.SRGBColorSpace);
 const no=spruceNeedleMaterial({loadTexture:async()=>{throw Error('offline')}});
 assert.equal(await no.load(),false);assert.equal(no.state,'fallback');assert.equal(no.material.map,null);
 assert.equal(spruceNeedlesNear(51),true);assert.equal(spruceNeedlesNear(60),false);
 assert.equal(spruceNeedlesNear(60,true),true);assert.equal(spruceNeedlesNear(68,true),false);
});
