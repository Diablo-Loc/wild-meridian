import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {meadowFloorWeight,meadowMedian,meadowMetres,meadowFloorState,applyMeadowFloor} from '../dist/meadow-floor.mjs';
import {applyGroundDetail} from '../dist/ground-detail.mjs';
import {WATER,roadX,terrain} from '../dist/world.mjs';

test('photo meadow follows low dry land, not road, lake or steep rock',()=>{
 const w=(z,dx,y=terrain(roadX(z)-dx,z),s=.10)=>meadowFloorWeight(roadX(z)-dx,y,z,s);
 assert.ok(w(-85,16)>.6&&w(385,30)>.6);
 for(const dx of [-5.7,0,5.7])for(const z of [-85,385])assert.equal(w(z,dx),0);
 assert.equal(w(-85,-30),0);
 assert.equal(w(-85,30,WATER-.1),0);
 assert.equal(w(385,30,70,.9),0);
 assert.equal(w(385,30,220),0);
 assert.equal(w(-1200,30),0);
 assert.equal(w(635,30),0);
 assert.ok(w(-85,7)<w(-85,16));
});

test('photo meadow composes with ground luma, normal mix, exact road cutoff and fallback',()=>{
 const m=new T.MeshStandardMaterial();applyGroundDetail(m);applyMeadowFloor(m);
 const s={...T.ShaderLib.standard,uniforms:{}};m.onBeforeCompile(s);
 assert.equal(meadowFloorState(),'fallback');
 assert.equal(s.uniforms.wmMeadowReady.value,0);
 assert.match(s.vertexShader,/attribute float meadowCover/);
 assert.match(s.fragmentShader,/float wmMeadowMix=0\./);
 assert.match(s.fragmentShader,/smoothstep\(5\.8,8\.6,d\)/);
 assert.match(s.fragmentShader,/diffuseColor.rgb\*=mix\(vec3\(wmGroundFactor\),grassTone,wmMeadowMix\)/);
 assert.match(s.fragmentShader,/mapN=mix\(mapN,meadowN,wmMeadowMix\)/);
});

test('both ground photo maps are local, compressed, sourced and calibrated',async()=>{
 const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto');
 const p=JSON.parse(await readFile('dist/media/meadow/provenance.json','utf8'));
 assert.equal(p.license,'CC0-1.0');assert.equal(p.metres,meadowMetres);
 assert.deepEqual(p.size,[512,512]);assert.equal(p.files.length,2);
 assert.ok(p.files[0].median_linear_rgb.every((v,i)=>Math.abs(v-meadowMedian[i])<.0001));
 let bytes=0;for(const x of p.files){
  const b=await readFile(x.file);assert.equal(b.length,x.bytes);
  assert.equal(createHash('sha256').update(b).digest('hex'),x.sha256);
  assert.equal(b.toString('ascii',8,12),'WEBP');bytes+=b.length;
 }assert.ok(bytes<295000);
});
