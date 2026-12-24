import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {SKY_RADIANCE as R} from '../dist/media/pass-sky/radiance.mjs';
import {rotateProbe,skyFactors,drift,installPassSky,dawnBounce,addDawnBounce} from '../dist/pass-skylight.mjs';
const base=new URL('../dist/media/pass-sky/',import.meta.url);

test('photographic upper hemispheres match the source manifest and stay under the runtime budget',async()=>{
 const {sources}=JSON.parse(await readFile(new URL('sources.json',base)));
 assert.equal(sources.length,2);let bytes=0;
 for(const s of sources){
  const buf=await readFile(new URL(s.product,base));bytes+=buf.length;
  assert.equal(s.license,'CC0-1.0');assert.match(s.source,/^https:\/\/dl\.polyhaven\.org\/file\/ph-assets\/HDRIs\/hdr\/4k\//);
  assert.equal(s.productSHA256,createHash('sha256').update(buf).digest('hex'));assert.equal(buf.toString('ascii',8,12),'WEBP');
  assert.equal(s.productBytes,buf.length);assert.deepEqual(s.resolution,[3072,768]);assert.equal(s.sourceSHA256.length,64);
 }
 assert.ok(bytes<230000);
});
test('rotated L2 radiance gives the same irradiance as inverse-rotating a world normal',()=>{
 for(const data of Object.values(R)){
  const source=new T.SphericalHarmonics3();source.coefficients=data.sh.map(v=>new T.Vector3(...v));
  for(const angle of [-2.1,-.68,0,1.86,2.97]){
   const probe=new T.SphericalHarmonics3(),axis=new T.Vector3(0,1,0);
   rotateProbe(source.coefficients,Math.sin(angle),Math.cos(angle),probe.coefficients);
   for(const xyz of [[1,.2,0],[-.14,.86,.7],[.4,-.5,-.63],[0,1,0],[0,-1,0]]){
    const n=new T.Vector3(...xyz).normalize();
    const a=source.getIrradianceAt(n.clone().applyAxisAngle(axis,-angle),new T.Vector3());
    const b=probe.getIrradianceAt(n,new T.Vector3());
    assert.ok(a.distanceTo(b)<.00001,'complete L2 rotation');assert.ok(Math.min(...b.toArray())>=0,'nonnegative diffuse irradiance');
   }
  }
 }
});
test('night is exactly inactive, daytime/horizon transition smooth, mist attenuates key but retains fill',()=>{
 assert.equal(skyFactors(-1).w,0);assert.equal(skyFactors(1).w,1);
 let prev=skyFactors(-1);for(let i=1;i<=10000;i++){const q=skyFactors(-1+i/5000);assert.ok(Math.abs(q.w-prev.w)<.003);assert.ok(Math.abs(q.stage-prev.stage)<.003);prev=q;}
 const dawn=skyFactors(Math.sin(Math.PI/12/3)),noon=skyFactors(1),fog=skyFactors(1,1);
 assert.equal(dawn.w,1);assert.equal(dawn.stage,0);assert.equal(noon.stage,1);assert.ok(fog.direct<noon.direct*.3);assert.ok(fog.strength>=noon.strength);
});
test('stationary cloud phase is repeatable, perceptibly changes with time, and never runs away',()=>{
 assert.deepEqual(drift(14),drift(14));assert.ok(Math.hypot(...drift(14).map((a,i)=>a-drift(34)[i]))>.02);
 for(let i=0;i<8e5;i+=77.3)assert.ok(Math.hypot(...drift(i))<.5);
});
test('failed or truncated plates leave old shaders and scene light untouched',async t=>{
 let disposed=false;
 t.mock.method(T.TextureLoader.prototype,'loadAsync',async url=>{
  const tex=new T.Texture({width:url.includes('low.webp')?3072:16,height:768});
  tex.addEventListener('dispose',()=>{disposed=true;});return tex;
 });
 const scene=new T.Scene(),m=new T.ShaderMaterial({fragmentShader:'old'});
 await assert.rejects(installPassSky(scene,[m],'old'));assert.equal(m.fragmentShader,'old');assert.deepEqual(m.uniforms,{});assert.equal(scene.children.length,0);assert.ok(disposed);
});

test('low-angle diffuse transport preserves upward ground energy, raises dark needle backs and leaves noon/night untouched',()=>{
 const s=new T.SphericalHarmonics3(),base=new T.SphericalHarmonics3();base.coefficients=R.low.sh.map(a=>new T.Vector3(...a));s.copy(base);
 const b=dawnBounce(Math.sin(Math.PI/24));
 assert.ok(b>.22&&b<=.24);
 assert.equal(dawnBounce(-1),0);assert.equal(dawnBounce(1),0);assert.equal(dawnBounce(.42),0);
 assert.ok(dawnBounce(.13,1)<b*.35);
 addDawnBounce(s.coefficients,b);
 const get=(sh,normal)=>sh.getIrradianceAt(normal,new T.Vector3());
 const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0),side=new T.Vector3(1,0,0);
 assert.ok(get(s,up).distanceTo(get(base,up))<1e-6);
 const luminance=v=>v.dot(new T.Vector3(.2126,.7152,.0722));
 const delta=n=>get(s,n).sub(get(base,n));
 assert.ok(luminance(delta(down))>.42);
 assert.ok(Math.abs(luminance(delta(down))-2*luminance(delta(side)))<1e-6);
 for(const y of [-1,-.8,-.4,0,.4,.8,1]){
  const n=new T.Vector3(Math.sqrt(1-y*y),y,0);
  assert.ok(Math.min(...delta(n).toArray())>=-1e-6);
 }
 for(let i=0,prev=0;i<=10000;i++){
  const v=dawnBounce(-1+2*i/10000);
  assert.ok(Math.abs(v-prev)<.001);prev=v;
 }
});
