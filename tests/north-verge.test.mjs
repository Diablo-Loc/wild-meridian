import assert from 'node:assert/strict';
import {test} from 'node:test';
import {WATER,roadX,terrain} from '../dist/world.mjs';
import {northVergeWeight,northVerge,fernGeometry} from '../dist/north-verge.mjs';

test('north verge is local, dry, and leaves the travel lane and crossing open',()=>{
 for(const z of [-280,-234,-205,-166,-121,-97,-89,-85,-42]){
  const x=roadX(z);
  for(const d of [-100,-6,0,6,100])assert.equal(northVergeWeight(x+d,WATER+2,z),0);
  assert.equal(northVergeWeight(x-30,WATER,z),0);
 }
 assert.equal(northVergeWeight(roadX(-85)-25,WATER+2,-85),0);
 assert.ok(northVergeWeight(roadX(-150)-25,WATER+2,-150)>.9);
});

test('verge clusters repeat, follow the ground and fit the geometry budget',()=>{
 const a=northVerge(terrain), g=fernGeometry();
 assert.deepEqual(a,northVerge(terrain));
 assert.ok(a.grass.length>270&&a.ferns.length>=25&&a.ferns.length<=48);
 assert.ok(a.grass.length*21+a.ferns.length*g.attributes.position.count/3<18000);
 for(const [x,y,z] of [...a.grass,...a.ferns]){
  assert.ok(Math.abs(x-roadX(z))>=7.4);
  assert.ok(z<-89&&z>-234&&y>WATER+.42&&Math.abs(terrain(x,z)-y-.022)<1e-7);
 }
 const [x,,z]=a.grass[0],blocked=northVerge(terrain,[[x,0,z,2]],[[x,0,z]]);
 assert.ok(blocked.grass.every(([px,,pz])=>Math.hypot(px-x,pz-z)>2.25));
});
