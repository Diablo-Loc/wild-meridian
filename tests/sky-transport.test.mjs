import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,symlink,rm,cp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as T from '../dist/vendor/three.module.min.js';
import {CAPTURES} from '../dist/media/moving-sky/transport.mjs';
import {measuredSky,waterCloudScatter,horizontalIrradiance} from '../dist/sky-transport.mjs';
import {canopySun} from '../dist/canopy-shade.mjs';
import {installPassSky,skyFactors} from '../dist/pass-skylight.mjs';
const V=a=>new T.Vector3(...a),up=V([0,1,0]),luma=a=>a.dot(V([.2126,.7152,.0722])),E=(sh,n)=>sh.getIrradianceAt(n,new T.Vector3());
test('direct and diffuse sum to one horizontal grey-card exposure at both source elevations',async()=>{
 const {sources}=JSON.parse(await readFile(new URL('../dist/media/moving-sky/sources.json',import.meta.url)));
 for(const [i,c] of Object.values(CAPTURES).entries()){
  assert.equal(c.sourceSHA256,sources[i].sourceSHA256);assert.equal(sources[i].license,'CC0-1.0');
  const direct=V(c.beamRGB).multiplyScalar(Math.sin(c.elevation)),sum=V(c.upwardDiffuseRGB).add(direct);
  assert.ok(Math.abs(luma(sum)-c.horizontalTarget)<1e-5);
  const sh=new T.SphericalHarmonics3();sh.coefficients=c.sh.map(V);
  assert.ok(Math.abs(luma(E(sh,up).add(direct))/c.horizontalTarget-1)<.025,'retained L2 quadrature energy');
  for(let i=0;i<251;i++){const y=(i+.5)*2/251-1,a=i*2.39996323,r=Math.sqrt(1-y*y);assert.ok(Math.min(...E(sh,V([r*Math.cos(a),y,r*Math.sin(a)])).toArray())>.1);}
  assert.ok(c.horizonSunward[0]>c.horizonAntisolar[0]);
 }
 assert.ok(luma(V(CAPTURES.low.beamRGB))<.1);assert.ok(luma(V(CAPTURES.high.beamRGB))>2.5);
});
test('mist isotropizes SH without changing the zenith, nadir or mean flux; world rotation is not faked',()=>{
 for(const c of Object.values(CAPTURES)){
  const original=new T.SphericalHarmonics3();original.coefficients=c.sh.map(V);
  for(const mist of [0,.25,.5,1]){
   const q=original.clone(),a=E(q,up),b=E(q,up.clone().negate()),same=q.coefficients[0].clone();
   waterCloudScatter(q.coefficients,mist);
   assert.ok(E(q,up).distanceTo(a)<1e-7);assert.ok(E(q,up.clone().negate()).distanceTo(b)<1e-7);assert.equal(q.coefficients[0].distanceTo(same),0);
   const facing=V([0,0,1]),back=V([0,0,-1]);
   const old=E(original,facing).distanceTo(E(original,back)),now=E(q,facing).distanceTo(E(q,back));
   assert.ok(Math.abs(now/old-(1-.83*mist))<1e-6);
  }
 }
 const light=measuredSky(),tint=new T.Color();
 for(const stage of [0,.3,.7,1]){
  const d=light.irradianceKey(stage,0,1,tint),rgb=tint.clone().multiplyScalar(d).toArray(),expected=V(CAPTURES.low.beamRGB).lerp(V(CAPTURES.high.beamRGB),stage);
  assert.ok(V(rgb).distanceTo(expected)<1e-7);assert.ok(Math.abs(light.irradianceKey(stage,1,1,tint)/d-.1)<1e-8);
 }
});
test('absence of optional calibration really loads the intact moving plates, not classic or white sky; night is neutral',async t=>{
 const prev=globalThis.document;globalThis.document={};
 const root=fileURLToPath(new URL('../dist/',import.meta.url)),fixture=await mkdtemp(join(tmpdir(),'wm-photometry-'));
 try{
  await symlink(join(root,'vendor'),join(fixture,'vendor'));await symlink(join(root,'media'),join(fixture,'media'));
  await cp(join(root,'moving-sky.mjs'),join(fixture,'moving-sky.mjs'));await cp(join(root,'pass-skylight.mjs'),join(fixture,'pass-skylight.mjs'));
  const legacy=(await import(pathToFileURL(join(fixture,'pass-skylight.mjs')).href)).installPassSky;
  t.mock.method(T.TextureLoader.prototype,'loadAsync',async()=>new T.Texture({width:1536,height:1536}));
  for(const [method,measured] of [[legacy,false],[installPassSky,true]]){
   const mat=new T.ShaderMaterial({fragmentShader:'vec3 sky(vec3 d){return vec3(0.);}'}),scene=new T.Scene();
   scene.fog=new T.FogExp2(0xabcdef,.01);
   const update=await method(scene,[mat],mat.fragmentShader);
   assert.equal(scene.userData.movingSky,'ready');assert.equal(!!scene.userData.measuredSkyAir,measured);
   assert.equal(mat.uniforms.lowSky.value.image.width,1536);assert.equal(scene.children.length,1);
   const sun=new T.DirectionalLight(0x533c63,.03),hemi=new T.HemisphereLight(0xaa22bb,0x100031,.35);
   update({t:14,sy:-1,dir:V([0,-1,0]),mist:.3,sun,hemi});
   assert.equal(sun.intensity,.03);assert.equal(hemi.intensity,.35);assert.equal(scene.fog.density,.01);assert.equal(scene.fog.color.getHex(),0xabcdef);assert.equal(scene.children[0].intensity,0);assert.equal(mat.uniforms.skyPhase.value.x,0);
  }
 }finally{if(prev===undefined)delete globalThis.document;else globalThis.document=prev;await rm(fixture,{recursive:true,force:true});}
});

test('one mixed-reference adaptation preserves source energy, dawn tint and horizontal daylight neutrality',()=>{
 const m=measuredSky(),tint=new T.Color();
 const states=[[6+26/60,0],[7,0],[8,0],[8,.52],[9,0],[11.5,0],[11.5,.7],[17.5,0]];
 for(const [hour,mist] of states){
  const sy=Math.sin((hour-6)*Math.PI/12),{stage,strength}=skyFactors(sy,mist),elevation=canopySun(hour)[1];
  const k=Math.max(0,Math.min(1,(sy+.055)/.145)),sunUp=k*k*(3-2*k);
  const sh=m.low.sh.map((v,i)=>V(v).lerp(V(m.high.sh[i]),stage).multiplyScalar(1+.52*stage*mist));
  waterCloudScatter(sh,mist);
  const raw=sh.map(v=>v.clone()),sky=horizontalIrradiance(sh).multiplyScalar(strength);
  const rawBeam=V(m.low.beamRGB).lerp(V(m.high.beamRGB),stage).multiplyScalar(sunUp*(1-.90*mist));
  const card=sky.clone().addScaledVector(rawBeam,elevation);
  const gains=m.adapt(stage,mist,sunUp,elevation,strength,sh);
  const key=m.irradianceKey(stage,mist,sunUp,tint,true),beam=V(tint.toArray()).multiplyScalar(key),adaptedSky=horizontalIrradiance(sh).multiplyScalar(strength);
  const adaptedCard=adaptedSky.clone().addScaledVector(beam,elevation),y=luma(card);
  assert.ok(Math.abs(luma(adaptedCard)/y-1)<1e-8,'combined photometry exact');
  assert.ok(Math.abs(luma(beam)/luma(rawBeam)-1)<.025,'direct relative luminance stable');
  assert.ok(Math.abs(luma(adaptedSky)/luma(sky)-1)<.025,'diffuse relative luminance stable');
  assert.ok(adaptedCard.distanceTo(card.clone().lerp(V([y,y,y]),stage))<1e-8);
  assert.ok(beam.distanceTo(rawBeam.clone().multiply(gains))<1e-8);
  for(let i=0;i<9;i++)assert.ok(sh[i].distanceTo(raw[i].multiply(gains))<1e-8,'same transform throughout all diffuse harmonics');
  if(stage===0){assert.deepEqual(gains.toArray(),[1,1,1]);assert.ok(tint.r>tint.g&&tint.g>tint.b);}
  if(stage===1){assert.ok(Math.abs(adaptedCard.x-adaptedCard.z)<1e-8);assert.ok(tint.r>tint.b&&adaptedSky.z>adaptedSky.x,'retain warm direct, cool shadow rather than monochrome lights');}
 }
});
test('after a real illuminated frame the dormant photographic probe contains no stale daylight at night',async t=>{
 const doc=globalThis.document;globalThis.document={};let now=0;
 const timing=Object.getOwnPropertyDescriptor(performance,'now');Object.defineProperty(performance,'now',{value:()=>now,configurable:true});
 t.mock.method(T.TextureLoader.prototype,'loadAsync',async()=>new T.Texture({width:1536,height:1536}));
 try{
  const classic='vec3 sky(vec3 d){return d;}',mat=new T.ShaderMaterial({fragmentShader:classic}),scene=new T.Scene();
  scene.fog=new T.FogExp2(0x8899aa,.008);
  const apply=await installPassSky(scene,[mat],classic);now=2000;
  const sun=new T.DirectionalLight(0xffffff,2.0),hemi=new T.HemisphereLight(0xffffff,0,.8);
  apply({t:14,sy:1,dir:V([0,.9,.4]).normalize(),mist:0,sun,hemi});
  const probe=scene.children[0];assert.ok(probe.intensity>0&&probe.sh.coefficients.some(x=>x.length()>0));
  sun.intensity=.12;sun.color.set(0xabbded);hemi.intensity=.35;scene.fog.color.set(0x29364d);scene.fog.density=.0004;
  apply({t:14,sy:-.95,dir:V([0,-.9,-.4]).normalize(),mist:0,sun,hemi});
  assert.equal(probe.intensity,0);assert.ok(probe.sh.coefficients.every(v=>v.lengthSq()===0));
  assert.equal(mat.uniforms.photographedHorizon.value.getHex(),0);assert.equal(mat.uniforms.skyPhase.value.x,0);
  assert.equal(sun.intensity,.12);assert.equal(sun.color.getHex(),0xabbded);assert.equal(hemi.intensity,.35);assert.equal(scene.fog.color.getHex(),0x29364d);assert.equal(scene.fog.density,.0004);
  apply({t:14,sy:1,dir:V([0,.9,.4]).normalize(),mist:0,sun,hemi});
  assert.ok(probe.intensity>0&&probe.sh.coefficients.some(x=>x.length()>0),'next dawn/day reconstructs probe, including same cached bearing');
 }finally{if(timing)Object.defineProperty(performance,'now',timing);else delete performance.now;if(doc===undefined)delete globalThis.document;else globalThis.document=doc;}
});
