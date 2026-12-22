import {test} from 'node:test';
import assert from 'node:assert/strict';
import {valleyForest,valleyForestCover} from '../dist/valley-forest.mjs';
import {terrain,roadX,WATER} from '../dist/world.mjs';

test('continuous valley stands occupy dry sheltered terrain without closing road or lake',()=>{
 const trees=valleyForest(terrain),repeated=valleyForest(terrain);
 assert.deepEqual(trees,repeated);
 assert.ok(trees.length>1600&&trees.length<3600);
 const regions=[0,0,0];
 for(const [x,y,z,w,,h] of trees){
  assert.ok(Math.abs(y+.045-terrain(x,z))<1e-8);
  assert.ok(y>WATER+3&&y<192);
  assert.ok(Math.abs(roadX(z)-x)>=104&&w>h&&h>=8&&h<=24);
  const s=Math.hypot(terrain(x+4,z)-terrain(x,z),terrain(x,z+4)-terrain(x,z))/4;
  assert.ok(valleyForestCover(x,y+.045,z,s)>=.25);
  assert.ok(s<.87);
  if(x<roadX(z))regions[0]++;
  else if(x<810)regions[1]++;
  else regions[2]++;
 }
 assert.ok(regions.every(n=>n>150),JSON.stringify(regions));
 // Existing rock and stem reserve a physical hole in the planting.
 const t=trees[Math.floor(trees.length/2)],blocked=valleyForest(terrain,[t],[[t[0],t[1],t[2],15]]);
 assert.ok(blocked.every(p=>Math.hypot(p[0]-t[0],p[2]-t[2])>=11.7));
 for(const z of [-930,-85,385,635]){
  assert.equal(valleyForestCover(roadX(z),50,z),0);
  assert.equal(valleyForestCover(325,WATER-1,z),0);
 }
});

test('high limestone cliffs reject isolated stems while valley benches remain plantable',async()=>{
 const {exposedHeadwall}=await import('../dist/valley-forest.mjs');
 assert.ok(exposedHeadwall(1280,320,-420,.2));
 assert.ok(exposedHeadwall(1100,155,-800,1.3));
 assert.equal(exposedHeadwall(1100,80,-800,.5),false);
 assert.equal(exposedHeadwall(-1200,300,-420,1.7),false);
});
