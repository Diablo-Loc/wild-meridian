import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';
import * as T from'../dist/vendor/three.module.min.js';
import {applyGroundDetail} from'../dist/ground-detail.mjs';
import * as pureShoulder from'../dist/shoulder-strip.mjs';
import * as optionalShoulder from'../dist/shoulder-blend.mjs';
import{terrainBuild,minimumFullSamplers,chooseTerrainProfile,inspectProgram,installCompactMaterial}from'../dist/terrain-compatibility.mjs';
test('only real WebGL2 adapters with at least the complete v54 sampler budget choose full terrain',()=>{
 assert.equal(minimumFullSamplers,32);assert.match(terrainBuild,/^v54-terrain16-/);
 for(const cap of [0,8,16,24,28,30,31])assert.equal(chooseTerrainProfile({isWebGL2:true,maxTextures:cap}),'compatible');
 for(const cap of [32,48,64])assert.equal(chooseTerrainProfile({isWebGL2:true,maxTextures:cap}),'full');
 assert.equal(chooseTerrainProfile({isWebGL2:false,maxTextures:32}),'compatible');
});
test('real native link status and active sampler arrays checked, non-sampler uniforms excluded',()=>{
 const LINK_STATUS=1,ACTIVE_UNIFORMS=2,program={};
 const uniforms=[{type:0x8B5E,size:1},{type:0x8DC1,size:2},{type:0x8B60,size:1},{type:0x8B52,size:32},{type:0x8B5E,size:8}];
 let linked=true;
 const gl={LINK_STATUS,ACTIVE_UNIFORMS,getProgramParameter:(p,k)=>{assert.equal(p,program);return k===LINK_STATUS?linked:uniforms.length;},getActiveUniform:(p,i)=>uniforms[i],getProgramInfoLog:()=>'native link error'};
 assert.deepEqual(inspectProgram(gl,program,16),{linked:true,samplers:12,within:true,error:''});
 assert.deepEqual(inspectProgram(gl,program,8),{linked:true,samplers:12,within:false,error:''});
 linked=false;assert.deepEqual(inspectProgram(gl,program,16),{linked:false,samplers:0,within:false,error:'native link error'});
 assert.equal(inspectProgram(gl,null,16),null);
});
test('compact terrain still uses opaque standard PBR geometry, packed real scan layers, and separate till shader',()=>{
 const u={wmCompatCloseOn:{value:1}},base=applyGroundDetail(new T.MeshStandardMaterial({vertexColors:true,map:new T.Texture(),normalMap:new T.Texture(),roughnessMap:new T.Texture()}));
 const before=base.customProgramCacheKey(),ground=installCompactMaterial(base,u,false);
 assert.equal(ground.transparent,false);assert.equal(ground.depthWrite,true);assert.equal(ground.depthTest,true);assert.equal(ground.side,T.FrontSide);
 assert.ok(ground.map&&ground.normalMap&&ground.roughnessMap);assert.notEqual(ground.customProgramCacheKey(),before);
 const st=T.ShaderLib.standard,s={uniforms:T.UniformsUtils.clone(st.uniforms),vertexShader:st.vertexShader,fragmentShader:st.fragmentShader};
 ground.onBeforeCompile(s,null);
 assert.equal(s.uniforms.wmCompatCloseOn,u.wmCompatCloseOn);assert.match(s.fragmentShader,/sampler2DArray wmCompatColor,wmCompatSurface/);
 assert.match(s.fragmentShader,/float wmGroundFactor/);assert.match(s.fragmentShader,/wmCompatGravel/);assert.match(s.fragmentShader,/roughnessFactor=mix/);
 assert.match(s.fragmentShader,/nonPerturbedNormal/);assert.match(s.fragmentShader,/#include <opaque_fragment>/);assert.doesNotMatch(s.fragmentShader,/\bdiscard\s*;/);assert.doesNotMatch(s.vertexShader,/attribute vec3 tillBlend/);
 const till=installCompactMaterial(applyGroundDetail(new T.MeshStandardMaterial()),u,true),s2={uniforms:{},vertexShader:st.vertexShader,fragmentShader:st.fragmentShader};
 till.onBeforeCompile(s2,null);assert.match(s2.vertexShader,/attribute vec3 tillBlend/);assert.match(s2.fragmentShader,/vec3 tilled=/);assert.notEqual(till.customProgramCacheKey(),ground.customProgramCacheKey());
});

test('all compatible photographic scan inputs already exist locally and exactly match their CC0 provenance',()=>{
 const root=new URL('../dist/media/',import.meta.url);
 for(const [folder,files]of Object.entries({humus:['moss-albedo.webp','moss-surface.webp','duff-albedo.webp','duff-surface.webp'],'mature-fir':['earth-color.webp','earth-normal.webp','needle-color.webp','needle-normal.webp'],meadow:['leafy-grass-color.webp','leafy-grass-normal.webp'],materials:['forest_ground_04-color.webp','forest_ground_04-normal.webp','forest_ground_04-rough.webp'],layby:['gravel-photo.png']})){
  const source=readFileSync(new URL(folder+'/provenance.json',root),'utf8');assert.match(source,/CC0/i);
  for(const file of files){const b=readFileSync(new URL(folder+'/'+file,root)),hex=createHash('sha256').update(b).digest('hex');assert.ok(source.includes(hex),folder+'/'+file+' matches declared source asset');}
 }
});

test('the pure packed road/terrain sampler is independent of the optional shoulder material',()=>{
 for(const name of ['groundColorSampler','makeShoulderStrip','shoulderAxisAt'])assert.equal(pureShoulder[name],optionalShoulder[name],name+' is the exact same pure implementation');
 assert.equal(pureShoulder.columns,921);assert.equal(pureShoulder.step,5);
 const compat=readFileSync(new URL('../dist/terrain-compatibility.mjs',import.meta.url),'utf8');
 assert.match(compat,/from '\.\/shoulder-strip\.mjs'/);
 assert.doesNotMatch(compat,/from '\.\/shoulder-blend\.mjs'/);
 const pure=readFileSync(new URL('../dist/shoulder-strip.mjs',import.meta.url),'utf8');assert.doesNotMatch(pure,/shoulder-blend\.mjs'|TextureLoader|fetch\(/);
});
