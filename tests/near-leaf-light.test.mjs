import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {leafTransmission,installNearLeafLight} from '../dist/near-leaf-light.mjs';
import {photographicBoughMaterial} from '../dist/near-photographic-spruce.mjs';

test('needle transmission is bounded, backlit and not emissive',()=>{
 for(let n=-100;n<=100;n++){
  const a=leafTransmission(n/100);assert.ok(a>=0&&a<=.27+1e-12);
 }
 assert.equal(leafTransmission(-1),.27);
 assert.equal(leafTransmission(1),0);
 assert.equal(leafTransmission(0),.055);
 const m=new T.MeshStandardMaterial({alphaTest:.29,side:T.DoubleSide});
 assert.equal(installNearLeafLight(m),true);
 const shader={fragmentShader:'#include <lights_fragment_begin>'};
 m.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/wmLeafScatter/);
 assert.match(shader.fragmentShader,/directLight.color \* BRDF_Lambert/);
 assert.doesNotMatch(shader.fragmentShader,/emissive/);
 assert.equal(m.alphaTest,.29);
 assert.equal(m.side,T.DoubleSide);
 assert.equal(m.emissive.getHex(),0);
 assert.equal(photographicBoughMaterial().material.customProgramCacheKey(),'wm-near-leaf-light-v1');
});
