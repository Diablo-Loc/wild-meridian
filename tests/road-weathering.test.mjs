import assert from 'node:assert/strict';
import {test} from 'node:test';
import {roadFinish} from '../dist/road-surface.mjs';
import {installRoadWeathering} from '../dist/road-weathering.mjs';

test('road weathering augments the original material, using its existing photographic uniforms',()=>{
 const material=roadFinish(),key=material.customProgramCacheKey(),bump=material.bumpMap;
 assert.equal(installRoadWeathering(material),material);
 assert.equal(material.bumpMap,bump);
 assert.notEqual(material.customProgramCacheKey(),key);
 const shader={uniforms:{},vertexShader:'#include <color_pars_vertex>\n#include <color_vertex>',
  fragmentShader:'#include <color_pars_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>'};
 material.onBeforeCompile(shader);
 assert.deepEqual(Object.keys(shader.uniforms).sort(),['wmRoadBroad','wmRoadFine','wmRoadGrain','wmRoadPhotoReady']);
 assert.match(shader.fragmentShader,/offset>3\.54 && offset<4\.73/);
 assert.match(shader.fragmentShader,/stone<\.5 && marking<\.5/);
 assert.match(shader.fragmentShader,/1\.-smoothstep\(4\.16,4\.70,offset\)/);
 assert.match(shader.fragmentShader,/fwidth\(wA-wLine\)/);
 assert.equal((shader.fragmentShader.match(/#include <metalnessmap_fragment>/g)||[]).length,1);
});
