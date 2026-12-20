import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {groundTextureMedian,groundDetailFactor,applyGroundDetail} from '../dist/ground-detail.mjs';
import {applyGroundContact,contactRegion,makeContactAtlas} from '../dist/ground-contact.mjs';

test('linear albedo detail is neutral at the measured median and bounded at both extremes',()=>{
 const sample=l=>groundDetailFactor(l,l,l);
 assert.ok(Math.abs(sample(groundTextureMedian)-1)<1e-9);
 assert.equal(sample(0),.55);
 assert.equal(sample(1),1.28);
 assert.ok(sample(.052)>.70&&sample(.052)<.77);
 assert.ok(sample(.1402)>1.18&&sample(.1402)<1.23);
 assert.ok(sample(.052)<sample(.079)&&sample(.079)<sample(.1402));
});

test('ground detail composes with contact damping without replacing normals or the vertex palette',()=>{
 const material=new T.MeshStandardMaterial({vertexColors:true});
 applyGroundContact(material,makeContactAtlas(contactRegion(),[]));
 applyGroundDetail(material);
 const shader={...T.ShaderLib.standard,uniforms:{}};
 material.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/float wmGroundLuma = dot\(texture2D\(map,vMapUv\)/);
 assert.doesNotMatch(shader.fragmentShader,/#include <map_fragment>/);
 assert.match(shader.fragmentShader,/#include <normal_fragment_maps>/);
 assert.match(shader.fragmentShader,/#include <color_fragment>[\s\S]+diffuseColor\.rgb \*= 1\.0 - texture2D/);
 assert.match(shader.vertexShader,/vMeridianGround = /);
 assert.equal(material.customProgramCacheKey(),'meridian-ground-contact-v1:ground-detail-v1');
 material.dispose();
});
