import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {terrain,roadX,WATER,HALF} from '../dist/world.mjs';
import {focusAxis} from '../dist/ground-grid.mjs';
import {roadGroundGrader} from '../dist/road.mjs';
import {triangleSurface} from '../dist/west-footing.mjs';
import {eastApronZone,lakeViewClear,planEastApron,eastApronField,makeEastApronArt,roadsideDistricts} from '../dist/east-pass-apron.mjs';
import {decodeBoughVolume} from '../dist/bough-volume.mjs';
const n=256,x=Array.from({length:257},(_,i)=>focusAxis(i,n,HALF+120,-275)),z=Array.from({length:257},(_,i)=>focusAxis(i,n,HALF+120,-85)),grade=roadGroundGrader(x,z);
const positions=new Float32Array(257*257*3);
for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)positions.set([x[i],grade(i,j,terrain(x[i],z[j])),z[j]],3*(j*257+i));
const ground=triangleSurface(positions,257),rocks=[[roadX(639)+35,ground(roadX(639)+35,639),639,3]],roots=[[roadX(640)+63,ground(roadX(640)+63,640),640,12,0,12,1]];
const plan=planEastApron(ground,roots,rocks);
test('actual rendered ground, mixed age grove and deliberate lake/road clearance',()=>{
 assert.deepEqual(plan,planEastApron(ground,roots,rocks));
 assert.ok(plan.trees.length>=54&&plan.trees.length<=72,plan.trees.length);
 assert.ok(plan.trees.filter(t=>t[5]>10).length>20);
 assert.ok(plan.trees.filter(t=>t[5]<7.1).length>15);
 for(const [X,Y,Z,w,,h] of plan.trees){
  assert.ok(Math.abs(Y-ground(X,Z)+.025)<.00001);
  assert.ok(Y>WATER+3.9&&X-roadX(Z)>24&&lakeViewClear(X,Z,w*.30));
  assert.ok(Math.hypot(X-rocks[0][0],Z-rocks[0][2])>rocks[0][3]*.84+w*.15);
  assert.ok(Math.hypot(X-roots[0][0],Z-roots[0][2])>roots[0][3]*.105+w*.15);
 }
 assert.ok(plan.herbs.length>=1000&&plan.herbs.length<=1260);
 assert.ok(plan.fringe>60);
 for(const [kind,[X,Y,Z]]of plan.herbs){
  assert.ok(['grass','weed','fern'].includes(kind));
  assert.ok(Math.abs(Y-ground(X,Z)+.024)<.00001&&Y>WATER+2.6&&X-roadX(Z)>=9.4);
  assert.ok(Math.hypot(X-rocks[0][0],Z-rocks[0][2])>rocks[0][3]*.84);
 }
 assert.ok(plan.herbs.filter(t=>t[0]==='fern').length>5);
});
const field=eastApronField(ground,[...roots,...plan.trees],rocks);
test('bounded ecological field has variable real crown, duff and mineral cover; no west, lane or lake',()=>{
 assert.equal(field.rgba.length,160512);
 const ch=k=>field.rgba.filter((v,i)=>i%4===k);
 for(const k of [0,1,2,3])assert.ok(new Set(ch(k)).size>20);
 assert.equal(eastApronZone(roadX(635)-10,635,75,0),0);
 assert.equal(eastApronZone(roadX(635)+3,635,75,0),0);
 assert.equal(eastApronZone(roadX(635)+40,635,WATER,0),0);
 for(let j=0;j<field.height;j++)for(let i=0;i<field.width;i++){
  const [X,Z,w,h]=field.bounds,a=X+(i+.5)*w/field.width,b=Z+(j+.5)*h/field.height;
  if(a-roadX(b)<9.6||ground(a,b)<=WATER+2.5)assert.equal(field.rgba[4*(j*field.width+i)],0);
 }
});
test('full and compact use existing real material channels, one field, opaque and depth-writing',()=>{
 for(const compact of [false,true]){
  const m=new T.MeshStandardMaterial();m.onBeforeCompile=s=>{if(compact)s.uniforms.wmCompatColor={value:{}};else Object.assign(s.uniforms,{wmMeadowColor:{value:{}},wmFirEarthColor:{value:{}}});};
  makeEastApronArt(field).install(m,compact?'compact':'full');
  const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <normal_fragment_begin>\n#include <clearcoat_normal_fragment_begin>'};
  m.onBeforeCompile(s);
  assert.ok(s.uniforms.wmEastApron.value.isDataTexture);
  assert.equal((s.fragmentShader.match(/uniform sampler2D wmEastApron;/g)??[]).length,1);
  assert.ok(s.fragmentShader.includes(compact?'texture(wmCompatColor,vec3(uvT,4.)':'texture2D(wmMeadowColor,uvT)'));
  assert.ok(s.fragmentShader.includes('wmEastTurfMix')&&!s.fragmentShader.includes('float patch'));
  assert.ok(!s.fragmentShader.includes('discard')&&m.depthWrite&&!m.transparent&&m.opacity===1);
 }
});
test('original roadside rows unchanged; proven CC0 fixed bough geometry and triangle budget',()=>{
 const rows=Array.from({length:120},(_,i)=>[0,0,i*89]);const d=roadsideDistricts(rows);
 assert.equal(d.flat().length,rows.length);assert.deepEqual(new Set(d.flat()),new Set(rows));
 const root=new URL('../dist/media/descent-canopy/',import.meta.url),meta=JSON.parse(readFileSync(new URL('provenance.json',root)));
 assert.match(meta.license,/CC0/);
 for(const [name,hash]of Object.entries(meta.outputs))assert.equal(createHash('sha256').update(readFileSync(new URL(name,root))).digest('hex'),hash);
 const b=readFileSync(new URL('bough-volume.bin',root)),g=decodeBoughVolume(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.equal(g.index.count/3,384);
 assert.ok(plan.trees.length*384+plan.herbs.length*8<39000);
});
test('all reused source photographs and botanical inputs match the documented CC0 manifests',()=>{
 const base=new URL('../dist/media/',import.meta.url),hash=(file)=>createHash('sha256').update(readFileSync(file)).digest('hex');
 const meta=(dir)=>JSON.parse(readFileSync(new URL(dir+'/provenance.json',base)));
 for(const dir of ['meadow','materials','mature-fir','humus','woodland-botany'])assert.match(meta(dir).license,/CC0/);
 for(const f of meta('meadow').files)assert.equal(hash(new URL('../'+f.file,import.meta.url)),f.sha256);
 for(const f of meta('materials').files.filter(f=>f.file.includes('forest_ground_04')))assert.equal(hash(new URL('../'+f.file,import.meta.url)),f.sha256);
 for(const name of ['earth-color.webp','earth-normal.webp'])assert.equal(hash(new URL('mature-fir/'+name,base)),meta('mature-fir').outputs[name].sha256);
 for(const asset of meta('humus').assets)for(const [name,f] of Object.entries(asset.outputs))assert.equal(hash(new URL('humus/'+name,base)),f.sha256);
 const b=meta('woodland-botany');
 for(const name of ['clumps.webp','weed0-middle.bin'])assert.equal(hash(new URL('woodland-botany/'+name,base)),b.outputs[name].sha256);
 for(const key of ['dist/media/living-flora-lod/grass2.bin','dist/media/living-flora-lod/fern0.bin'])assert.equal(hash(new URL('../'+key,import.meta.url)),b.derived_from_existing[key]);
});
