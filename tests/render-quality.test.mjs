import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from '../dist/vendor/three.module.min.js';import {qualityPixelRatio,qualityAnisotropy,chooseQuality,isAdaptiveQuality,createAdaptiveResolution,adaptivePixelRatio,rendererHardware,createRenderQuality,softenLocalShadow} from '../dist/render-quality.mjs';
test('high quality really supersamples native 1× panels; device cap and low mode bounded',()=>{
 assert.equal(qualityPixelRatio(1,1.5),1.5);assert.equal(qualityPixelRatio(1,.75),.75);assert.equal(qualityPixelRatio(2,1.5),2);assert.equal(qualityPixelRatio(1,1),1);assert.equal(qualityAnisotropy(1.5,4),4);assert.equal(qualityAnisotropy(1.5,16),8);
 assert.equal(chooseQuality('hardware',null,false),1);assert.equal(chooseQuality('software',null,false),.67);assert.equal(chooseQuality('hardware',null,true),1);assert.equal(chooseQuality('software','high',true),1.5);assert.equal(chooseQuality('hardware','low'),.75);
});
const mock={shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>16},getContext:()=>({getExtension:()=>({UNMASKED_RENDERER_WEBGL:1}),getParameter:()=>"ANGLE SwiftShader software renderer"})};
test('camera-local actual directional shadow gate preserves sun direction, only marks nearby intended objects, restores low/night fallback',()=>{
 const scene=new T.Scene(),light=new T.DirectionalLight(0xffffff,2);scene.add(light);const dir=new T.Vector3(.73,.4,-.55).normalize();
 const tree=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),1);tree.name='Spruce crown 0';const far=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());far.name='Spruce crown 2';const dirt=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial());dirt.material.name='natural:forest_ground_04';scene.add(tree,far,dirt);
 const quality=createRenderQuality(mock,scene,{quality:1.5});assert.equal(rendererHardware(mock),'software');quality.setSun(dir,0);quality.update(-600,81,635,1);
 assert.equal(light.castShadow,true);assert.equal(mock.shadowMap.enabled,true);assert.ok(tree.castShadow);assert.equal(far.castShadow,false);assert.ok(dirt.receiveShadow);assert.deepEqual(light.shadow.mapSize.toArray(),[2048,2048]);assert.ok(light.position.clone().sub(light.target.position).normalize().distanceTo(dir)<1e-10);
 quality.setProfile(1);quality.update(-600,81,635,2);assert.equal(mock.shadowMap.enabled,false);assert.equal(tree.castShadow,false);assert.equal(dirt.receiveShadow,false);assert.equal(light.target.position.length(),0);
 quality.setProfile(1.5);quality.setSun(new T.Vector3(0,-.5,.8),0);quality.update(-600,81,635,3);assert.equal(mock.shadowMap.enabled,false);quality.dispose();
});

test('real local shadow blends with diffuse woodland shading using Three r160 directional shadow chunk',()=>{const m=new T.MeshStandardMaterial(),u={value:.5};assert.equal(softenLocalShadow(m,u),true);const shader={uniforms:{},fragmentShader:'#include <lights_fragment_begin>'};m.onBeforeCompile(shader);assert.equal(shader.uniforms.wmLocalShadowWeight,u);assert.match(shader.fragmentShader,/mix\(1\.0, getShadow\( directionalShadowMap/);assert.match(shader.fragmentShader,/wmLocalShadowWeight \) : 1\.0/);});

test('adaptive defaults cap native raster, respond to measured slow frames and recover cautiously',()=>{
 assert.equal(isAdaptiveQuality(null),true);assert.equal(isAdaptiveQuality('high'),false);assert.equal(isAdaptiveQuality('low'),false);assert.equal(isAdaptiveQuality('balanced'),false);assert.equal(isAdaptiveQuality(null,true),false);assert.equal(isAdaptiveQuality('auto',true),true);
 assert.equal(adaptivePixelRatio(2,1),1);assert.equal(adaptivePixelRatio(2,.67),.67);assert.equal(adaptivePixelRatio(1,.55),.55);
 const gpu=createAdaptiveResolution('hardware');assert.equal(gpu.scale,1);
 for(let i=0;i<4;i++)assert.equal(gpu.sample(50),false);assert.equal(gpu.sample(50),true);assert.equal(gpu.scale,.8);
 assert.equal(gpu.sample(500),true);assert.equal(gpu.scale,.67);assert.equal(gpu.sample(500),true);assert.equal(gpu.scale,.55);assert.equal(gpu.sample(500),false);
 for(let i=0;i<149;i++)assert.equal(gpu.sample(16),false);assert.equal(gpu.sample(16),true);assert.equal(gpu.scale,.67);
 gpu.reset();for(let i=0;i<149;i++)assert.equal(gpu.sample(16),false);gpu.sample(45);assert.equal(gpu.sample(16),false);assert.equal(gpu.scale,.67);
 const cpu=createAdaptiveResolution('software');assert.equal(cpu.scale,.67);assert.equal(cpu.sample(1000),true);assert.equal(cpu.scale,.55);
});
