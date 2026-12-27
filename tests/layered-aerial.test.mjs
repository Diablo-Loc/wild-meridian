import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,symlink,copyFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as T from '../dist/vendor/three.module.min.js';
import {WATER} from '../dist/world-core.mjs';
import {canopySun} from '../dist/canopy-shade.mjs';
import {AERIAL,aerialCoefficients,triangularMean,sampleAerial,createLayeredAerial} from '../dist/layered-aerial.mjs';
import {measuredSky} from '../dist/sky-transport.mjs';
import {createValleyAir} from '../dist/valley-air.mjs';
import {installPassSky} from '../dist/pass-skylight.mjs';

test('the analytic sightline density equals quadrature, including a ray leaving the valley layer',()=>{
 for(const height of [AERIAL.lowHeight,AERIAL.baseHeight]){
  for(const [a,b] of [[0,0],[80,80],[0,145],[0,380],[85,1450],[200,850],[16000,500],[390,400],[490,9801],[-9,17],[-60,-1]]){
   let l=Math.max(0,a),r=Math.max(0,b),n=16384,q=0;
   for(let i=0;i<n;i++)q+=Math.max(0,1-(l+(r-l)*(i+.5)/n)/height)/n;
   assert.ok(Math.abs(triangularMean(a,b,height)-q)<1e-6);
   assert.equal(triangularMean(a,b,height),triangularMean(b,a,height));
  }
 }
});

test('distance compression is limited to daylight and low valleys without a near-ground veil',()=>{
 for(const stage of [0,.38,1]){
  for(const mist of [0,.8]){
   const s=(r,y,f=0,w=1)=>sampleAerial(r,WATER+59,WATER+y,f,stage,mist,w);
   assert.equal(s(18,60).opacity,0);
   assert.equal(s(155,60).opacity,0);
   assert.equal(s(4300,90,1,0).opacity,0);
   assert.ok(s(220,60).opacity>0&&s(220,60).opacity<s(340,60).opacity);
   assert.ok(s(1200,60).opacity<s(2300,60).opacity);
   assert.ok(s(2300,945).opacity<s(2300,60).opacity*.66);
   assert.equal(s(2300,945,1).opacity,s(2300,945,-1).opacity);
   assert.ok(s(2300,945,1).solarMix>.8&&s(2300,945,-1).solarMix<.1);
   assert.ok(s(3900,1600).opacity<.56,'retain a legible high distant ridge even in mist');
  }
 }
 assert.ok(sampleAerial(850,65,65,0,0,1).opacity>sampleAerial(850,65,65,0,0,0).opacity*2);
 assert.deepEqual(aerialCoefficients(-1,-1,-1),aerialCoefficients(0,0,0));
});

function compile(material){
 const kind=material.isMeshLambertMaterial?'lambert':'standard';
 const shader={uniforms:{},fragmentShader:T.ShaderLib[kind].fragmentShader,vertexShader:T.ShaderLib[kind].vertexShader};
 material.onBeforeCompile(shader,null);
 return shader;
}
test('late opt-in uses one uniform and original world varying for both actual Standard and survey Lambert',()=>{
 const air=createValleyAir(),scene=new T.Scene(),stone=new T.MeshLambertMaterial(),land=new T.MeshStandardMaterial();
 stone.userData.surveyDiffuse=true;
 const baseCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n// existing surveyed normal/height marker');};
 stone.onBeforeCompile=baseCompile;
 scene.add(new T.Mesh(new T.PlaneGeometry(),stone),new T.InstancedMesh(new T.PlaneGeometry(),land,1));
 air.install(scene);scene.userData.measuredSkyAir=measuredSky();
 air.update(new T.Vector3(...canopySun(6.35)),0,6.35);
 const prior=[land,stone].map(compile),keys=[land,stone].map(m=>m.customProgramCacheKey()),versions=[land.version,stone.version];
 assert.ok(keys.every(k=>k.endsWith(':valley-air-matched-v2')));
 scene.userData.layeredAerial=createLayeredAerial();
 air.update(new T.Vector3(...canopySun(6.35)),0,6.35);
 const layered=[land,stone].map(compile);
 for(let i=0;i<2;i++){
  const m=[land,stone][i],a=prior[i],b=layered[i];
  assert.equal(m.version,versions[i]+1);
  assert.match(m.customProgramCacheKey(),/:valley-air-layered-v1$/);
  assert.equal(b.vertexShader,a.vertexShader,'no added attribute, position change, extra vertex ALU or varying');
  assert.deepEqual(Object.keys(b.uniforms).filter(k=>!(k in a.uniforms)),['wmAerialCoefficients']);
  assert.deepEqual(b.fragmentShader.match(/uniform\s+\S*sampler\w*\s+\w+/g),a.fragmentShader.match(/uniform\s+\S*sampler\w*\s+\w+/g));
  assert.ok(b.fragmentShader.indexOf('wmOptical=')<b.fragmentShader.indexOf('#include <opaque_fragment>'));
  assert.match(b.fragmentShader,/if\(wmAerialMix==0\.\)\{\s*#include <fog_fragment>/);
 }
 assert.match(layered[1].vertexShader,/existing surveyed normal\/height marker/);
 assert.equal(layered[0].uniforms.wmAerialCoefficients,layered[1].uniforms.wmAerialCoefficients);
 const v=[land.version,stone.version],uniform=layered[0].uniforms.wmAerialCoefficients.value;
 for(const [hour,stage,mist] of [[6.35,.01,0],[11.5,1,0],[17.45,.11,.34],[23,0,.2],[11.5,1,0]]){
  const daylight=hour===23?0:1;
  air.update(new T.Vector3(...canopySun(hour)),mist,hour);
  scene.userData.layeredAerial.update(daylight,stage,mist);
  assert.deepEqual(uniform.toArray(),aerialCoefficients(stage,mist,daylight));
  assert.deepEqual([land.version,stone.version],v,'no lighting/weather/day-night relink');
 }
});

test('missing optional layer keeps the measured sky and fog uniforms exactly on their prior paths',async t=>{
 const originalDoc=globalThis.document,oldNow=Object.getOwnPropertyDescriptor(performance,'now');let now=0;
 globalThis.document={};Object.defineProperty(performance,'now',{value:()=>now,configurable:true});
 t.mock.method(T.TextureLoader.prototype,'loadAsync',async()=>new T.Texture({width:1536,height:1536}));
 const root=fileURLToPath(new URL('../dist/',import.meta.url)),offline=await mkdtemp(join(tmpdir(),'wm-layered-air-missing-'));
 try{
  for(const tag of ['vendor','media'])await symlink(join(root,tag),join(offline,tag));
  for(const tag of ['pass-skylight.mjs','moving-sky.mjs','sky-transport.mjs'])await copyFile(join(root,tag),join(offline,tag));
  const missing=(await import(pathToFileURL(join(offline,'pass-skylight.mjs')).href)).installPassSky;
  const states=[];
  for(const [fn,feature] of [[installPassSky,true],[missing,false]]){
   const scene=new T.Scene();scene.userData.nativeWebGL2=true;scene.fog=new T.FogExp2(0xa5b9bf,.00032);
   const base='vec3 sky(vec3 d){return d;}',mat=new T.ShaderMaterial({fragmentShader:base}),sun=new T.DirectionalLight(),hemi=new T.HemisphereLight();
   now=0;
   const frame=await fn(scene,[mat],base);
   assert.equal(!!scene.userData.measuredSkyAir,true);assert.equal(!!scene.userData.layeredAerial,feature);
   now=1800;
   const photos=[];
   for(const [hour,mist] of [[6.35,0],[11.5,.4],[17.45,0],[23,0]]){
    scene.fog.color.set(0xa5b9bf);scene.fog.density=.00032;sun.color.set(0xffe5bd);sun.intensity=2;hemi.intensity=2;
    const dir=new T.Vector3(...canopySun(hour)),sy=Math.sin((hour-6)*Math.PI/12);
    frame({t:14,sy,dir,mist,sun,hemi});
    photos.push({phase:mat.uniforms.skyPhase.value.toArray(),drift:mat.uniforms.skyDrift.value.toArray(),
     horizon:mat.uniforms.photographedHorizon.value.toArray(),fog:scene.fog.color.toArray(),density:scene.fog.density,
     key:[sun.intensity,sun.color.toArray()],fill:hemi.intensity,probe:scene.children[0].sh.coefficients.map(v=>v.toArray()),source:mat.fragmentShader});
   }
   states.push(photos);
  }
  assert.deepEqual(states[0],states[1],'sky/cloud plate, probe, native fog and night source unaffected');
 }finally{if(oldNow)Object.defineProperty(performance,'now',oldNow);else delete performance.now;if(originalDoc===undefined)delete globalThis.document;else globalThis.document=originalDoc;await rm(offline,{recursive:true,force:true});}
});
