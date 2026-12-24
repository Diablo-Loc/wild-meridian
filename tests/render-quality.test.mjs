import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from '../dist/vendor/three.module.min.js';import {qualityPixelRatio,qualityAnisotropy,chooseQuality,rendererHardware,createRenderQuality,softenLocalShadow} from '../dist/render-quality.mjs';
test('high quality really supersamples native 1× panels; device cap and low mode bounded',()=>{
 assert.equal(qualityPixelRatio(1,1.5),1.5);assert.equal(qualityPixelRatio(1,.75),.75);assert.equal(qualityPixelRatio(2,1.5),2);assert.equal(qualityPixelRatio(1,1),1);assert.equal(qualityAnisotropy(1.5,4),4);assert.equal(qualityAnisotropy(1.5,16),8);
 assert.equal(chooseQuality('hardware',null,false),1.5);assert.equal(chooseQuality('software',null,false),.75);assert.equal(chooseQuality('hardware',null,true),1);assert.equal(chooseQuality('software','high',true),1.5);assert.equal(chooseQuality('hardware','low'),.75);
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
