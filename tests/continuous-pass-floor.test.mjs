import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX,WATER} from '../dist/world.mjs';
import {continuousFloorWeight,installContinuousPassFloor} from '../dist/continuous-pass-floor.mjs';
test('the wide matte forest floor covers the old gray boundary but not roads, bay floor, snow, scree or other regions',()=>{
 for(const z of [520,580,635,700,735]){
  for(const d of [9.5,14,45,100,160,220,300,405])assert.ok(continuousFloorWeight(roadX(z)-d,80,z)>.99);
  for(const d of [-20,0,4.8,5.5,6.2,540])assert.equal(continuousFloorWeight(roadX(z)-d,80,z),0);
  assert.equal(continuousFloorWeight(roadX(z)-80,276,z),0);assert.equal(continuousFloorWeight(roadX(z)-80,WATER+.5,z),0);
  assert.equal(continuousFloorWeight(roadX(z)-80,80,z,1.45),0);
 }
 for(const z of [-85,385,-900,900,1200])assert.equal(continuousFloorWeight(roadX(z)-42,80,z),0);
});
test('the shader reuses existing maps, skips redundant legacy samples at full coverage, and has a disable switch',()=>{
 const m=new T.MeshStandardMaterial();m.onBeforeCompile=s=>{s.uniforms.wmFirEarthColor={value:0};s.uniforms.wmPassBiome={value:0};s.uniforms.wmMeadowColor={value:0};s.uniforms.wmPassApronLitter={value:0};};
 const sys=installContinuousPassFloor(m),shader={uniforms:{},vertexShader:'',fragmentShader:`#include <metalnessmap_fragment>
 wmPassMask=m.r;
 if(wmFirSoilReady>.5&&all(greaterThan(wmFirUV,vec2(0.))))wmFirSoilAmount=soil.r*soil.g;
 #include <normal_fragment_begin>
 #include <clearcoat_normal_fragment_begin>
 #include <lights_physical_fragment>`};
 m.onBeforeCompile(shader);assert.deepEqual(Object.keys(shader.uniforms).sort(),['wmFirEarthColor','wmMeadowColor','wmPassApronLitter','wmPassBiome','wmWideFloorEnabled']);
 assert.match(shader.fragmentShader,/wmPassMask=m.r\*\(1.-wmWideFloor\)/);assert.match(shader.fragmentShader,/if\(wmWideFloor<.998&&wmFirSoilReady/);
 assert.match(shader.fragmentShader,/wmFirNeedleColor,nuv/);assert.match(shader.fragmentShader,/wmMeadowNormal,pWide\/2\./);
 assert.match(shader.fragmentShader,/material.specularColor\*=mix\(1.,.035,wmWideFloor\)/);assert.ok(!shader.fragmentShader.includes('uniform sampler2D'));
 sys.setEnabled(false);assert.equal(shader.uniforms.wmWideFloorEnabled.value,0);sys.setEnabled(true);assert.equal(shader.uniforms.wmWideFloorEnabled.value,1);
});
