import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,readFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as T from '../dist/vendor/three.module.min.js';
import {createValleyAir} from '../dist/valley-air.mjs';
import {installPassSky} from '../dist/pass-skylight.mjs';

const expected=JSON.parse(await readFile(new URL('./reference/valley-air-program-signatures.json',import.meta.url)));
const sha=s=>createHash('sha256').update(s).digest('hex');
const dir=new T.Vector3(.4,.13,-.9).normalize();
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const dawn=6.35,night=22,noon=11.5;
function material(kind){
 const m=kind==='standard'?new T.MeshStandardMaterial():new T.MeshLambertMaterial();
 if(kind==='lambert')m.userData.surveyDiffuse=true;
 // Exercise composition with another shader hook and key, not empty callbacks.
 m.onBeforeCompile=function(s){s.vertexShader='// prior vertex hook\n'+s.vertexShader;s.fragmentShader='// prior fragment hook\n'+s.fragmentShader;s.uniforms.wmPrior={value:12};};
 m.customProgramCacheKey=()=>kind+':prior-material';
 return m;
}
function compiled(m,kind){
 const l=T.ShaderLib[kind],shader={vertexShader:l.vertexShader,fragmentShader:l.fragmentShader,uniforms:{}};
 m.onBeforeCompile(shader,null);
 return {shader,signature:{vertex:sha(shader.vertexShader),fragment:sha(shader.fragmentShader),key:m.customProgramCacheKey(),uniforms:Object.keys(shader.uniforms).sort()}};
}
function same(m,kind,mode){const c=compiled(m,kind);assert.deepEqual(c.signature,expected[mode][kind]);return c.shader;}
function harness(){
 const scene=new T.Scene(),air=createValleyAir(),meshes=['standard','lambert'].map(kind=>({kind,m:material(kind)}));
 for(const {m} of meshes)scene.add(new T.Mesh(new T.BoxGeometry(),m));
 air.install(scene);
 return {scene,air,meshes};
}
const classic='vec3 sky(vec3 d){return vec3(0.);}';
const photoMaterial=()=>new T.ShaderMaterial({fragmentShader:classic});
test('startup and genuine absent optional photo/photometry imports retain exact pinned v61 shader signatures',async t=>{
 const doc=globalThis.document;globalThis.document={};
 t.mock.method(T.TextureLoader.prototype,'loadAsync',async url=>{
  const moving=url.includes('/moving-sky/');
  return new T.Texture({width:moving?1536:3072,height:moving?1536:768});
 });
 try{
  for(const missing of ['moving-sky.mjs','sky-transport.mjs']){
   const {scene,air,meshes}=harness(),fixture=await mkdtemp(join(tmpdir(),'wm-sky-provider-'));
   try{
    for(const n of ['vendor','media'])await symlink(join(root,n),join(fixture,n));
    await cp(join(root,'pass-skylight.mjs'),join(fixture,'pass-skylight.mjs'));
    if(missing==='sky-transport.mjs')await cp(join(root,'moving-sky.mjs'),join(fixture,'moving-sky.mjs'));
    // The omitted source module does not exist: this real ESM import fails,
    // rather than a fake "disabled" flag or substituted shader.
    const loading=(await import(pathToFileURL(join(fixture,'pass-skylight.mjs')).href)).installPassSky(scene,[photoMaterial()],classic);
    air.update(dir,0,dawn);for(const {kind,m}of meshes)same(m,kind,'legacy');
    await loading;assert.equal(scene.userData.passSky,'ready');assert.equal(scene.userData.movingSky,missing==='moving-sky.mjs'?'v51':'ready');
    assert.equal(scene.userData.measuredSkyAir,undefined);
    for(const hour of [dawn,noon,night,dawn]){air.update(dir,0,hour);for(const {kind,m}of meshes){same(m,kind,'legacy');assert.equal(m.version,0,'no fallback relink');}}
   }finally{await rm(fixture,{recursive:true,force:true});}
  }
 }finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc;}
});
test('healthy source is adopted once when haze is visible; shader bytes, prior hook, uniforms and delayed materials match pinned v62',async t=>{
 const doc=globalThis.document;globalThis.document={};
 t.mock.method(T.TextureLoader.prototype,'loadAsync',async()=>new T.Texture({width:1536,height:1536}));
 try{
  const {scene,air,meshes}=harness();const detached=material('standard');air.installMaterial(detached);
  const disabledLambert=new T.MeshLambertMaterial(),oldKey=disabledLambert.customProgramCacheKey();air.installMaterial(disabledLambert);assert.equal(disabledLambert.customProgramCacheKey(),oldKey);
  for(const {kind,m}of meshes)same(m,kind,'legacy');
  await installPassSky(scene,[photoMaterial()],classic);assert.ok(scene.userData.measuredSkyAir);const provider=scene.userData.measuredSkyAir;
  // Night and clear noon before first haze do not compile measured variants.
  for(const hour of [night,noon]){air.update(dir,0,hour);for(const {kind,m}of meshes){same(m,kind,'legacy');assert.equal(m.version,0);}}
  air.update(dir,0,dawn);
  for(const {kind,m}of meshes){const s=same(m,kind,'matched');assert.equal(m.version,1);assert.ok(s.uniforms.wmMorningAir.value>0);assert.deepEqual(s.uniforms.wmAirBack.value.toArray(),provider.cool.toArray());assert.deepEqual(s.uniforms.wmAirFront.value.toArray(),provider.warm.toArray());}
  same(detached,'standard','matched');assert.equal(detached.version,1);
  const late=material('standard');air.installMaterial(late);same(late,'standard','matched');assert.equal(late.version,0);
  for(let i=0;i<3;i++)for(const hour of [dawn,noon,night,dawn]){air.update(dir,0,hour);for(const {kind,m}of meshes){const s=same(m,kind,'matched');assert.equal(m.version,1,'no daily relink loop');if(hour!==dawn)assert.equal(s.uniforms.wmMorningAir.value,0);}}
  // Genuine retirement must not be retained by the transition set. The
  // still-mounted material can be re-used after dispose and gets a new key.
  late.dispose();const reused=meshes[0].m;reused.dispose();
  delete scene.userData.measuredSkyAir;air.update(dir,0,dawn);
  for(const {kind,m}of meshes){same(m,kind,'legacy');assert.equal(m.version,2);}
  assert.equal(late.version,0);same(detached,'standard','legacy');assert.equal(detached.version,2);
 }finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc;}
});
