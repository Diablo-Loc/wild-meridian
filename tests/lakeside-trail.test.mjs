import test from 'node:test';
import assert from 'node:assert/strict';
import {lakeWalk,roadX,terrain,WATER} from '../dist/world.mjs';
import {trailBounds,trailCoverage,applyLakesideTrail} from '../dist/lakeside-trail.mjs';

test('compacted gravel follows the authored dry walking line and feathers only at the edges',()=>{
 const path=lakeWalk(),bounds=trailBounds(path);
 for(const p of path.slice(1,-1)){
  assert.equal(trailCoverage(bounds,p.x,p.z),1);
  assert.ok(terrain(p.x,p.z)>WATER);
  assert.equal(trailCoverage(bounds,p.x,p.z+1.4),0);
  assert.equal(trailCoverage(bounds,roadX(p.z),p.z),0);
 }
 for(const p of [path[0],path.at(-1)])assert.ok(trailCoverage(bounds,p.x,p.z)>0&&trailCoverage(bounds,p.x,p.z)<.48);
 const p=path[7];
 assert.ok(trailCoverage(bounds,p.x,p.z+.68,.95)>trailCoverage(bounds,p.x,p.z+.68,.05));
 assert.ok(trailCoverage(bounds,p.x,p.z+.80)<trailCoverage(bounds,p.x,p.z+.57));
 assert.equal(trailCoverage(bounds,path[0].x-.61,path[0].z),0);
 assert.equal(trailCoverage(bounds,path.at(-1).x+.61,path.at(-1).z),0);
});

test('trail composition preserves ground shading and adds no samplers',()=>{
 const m={customProgramCacheKey:()=> 'base',onBeforeCompile(s){
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\n diffuseColor.rgb *= contact;');
 }};
 const s={uniforms:{},fragmentShader:'#include <color_fragment>'};
 applyLakesideTrail(m,{x:1,z:2,length:3});
 m.onBeforeCompile(s);
 assert.deepEqual(s.uniforms.wmTrailBounds.value,[1,2,3]);
 assert.ok(s.fragmentShader.indexOf('diffuseColor.rgb=mix')<s.fragmentShader.indexOf('diffuseColor.rgb *= contact'));
 assert.doesNotMatch(s.fragmentShader,/sampler|texture2D/);
 assert.equal(m.customProgramCacheKey(),'base:lakeside-trail-v1');
});
