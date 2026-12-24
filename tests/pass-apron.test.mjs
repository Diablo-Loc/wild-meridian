import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apronBounds,apronCover,apronTile,makeApronField,apronLimits,photoFernGeometry} from '../dist/pass-apron.mjs';
import {roadX,spawn,terrain} from '../dist/world.mjs';
import {createLand} from '../dist/landscape.mjs';
import * as T from '../dist/vendor/three.module.min.js';
const source={coverAt:()=>[1,.68,.31]};
test('apron soil mask does not spill across road, opposite shoulder or distant terrain',()=>{
 for(const z of [540,600,635,675]){
  for(const d of [-30,-6,0,4,5.5,5.85,159,240])assert.deepEqual(apronCover(roadX(z)-d,z,90,.1,source),[0,0,0,0]);
  assert.ok(apronCover(roadX(z)-15,z,90,.1,source)[0]>.9);
 }
 for(const z of [455,485,731,790,-85])assert.deepEqual(apronCover(roadX(z)-25,z,90,.1,source),[0,0,0,0]);
 assert.equal(apronCover(roadX(635)-35,635,90,1,source)[0],0);
 assert.equal(apronCover(roadX(635)-35,635,19,.1,source)[0],0);
 const field=makeApronField(terrain,source);
 assert.deepEqual(field.bounds,apronBounds);assert.equal(field.rgba.length,310*270*4);
 let active=0,lo=255,hi=0;
 for(let i=0;i<field.rgba.length;i+=4)if(field.rgba[i]>180){active++;lo=Math.min(lo,field.rgba[i+1]);hi=Math.max(hi,field.rgba[i+1]);}
 assert.ok(active>6000&&hi-lo>100,'visible ecological patch field must be varied');
});
test('plants are deterministic, seated, excluded from actual shoulder and obstacles',()=>{
 const p=spawn(0);let n=0,counts={leaf:0,fern:0,verge:0};
 for(let tz=Math.floor((p.z-24)/8);tz<=Math.floor((p.z+24)/8);tz++)for(let tx=Math.floor((p.x-45)/8);tx<=Math.floor((p.x+2)/8);tx++){
  const plants=apronTile(tx,tz,terrain,source);
  assert.deepEqual(plants,apronTile(tx,tz,terrain,source));
  const blocked=apronTile(tx,tz,terrain,source,()=>false);
  assert.deepEqual(blocked,{leaf:[],fern:[],verge:[]});
  for(const [kind,arr] of Object.entries(plants))for(const [x,y,z,s,r,h] of arr){
   n++;counts[kind]++;assert.ok(roadX(z)-x>=6.5&&roadX(z)-x>=5.88+s*.62);
   assert.ok(Math.abs(y+.014-terrain(x,z))<1e-7);
   assert.ok(s>0&&r>=0&&h>0);
  }
 }
 assert.ok(n>200&&Object.values(counts).every(v=>v>20));
});
test('actual landscape gives bounded local vegetation, updates and clears when leaving pass',()=>{
 const scene=new T.Scene(),land=createLand(scene),p=spawn(0);
 assert.equal(land.passApronActive,true);
 land.updateForest(p.x,p.z);
 assert.ok(land.passApronCount>800&&land.passApronCount<=apronLimits.leaf+apronLimits.fern+apronLimits.verge);
 assert.ok(land.passApronTriangles>50000&&land.passApronTriangles<120000);
 const n=land.passApronCount,faces=land.passApronTriangles;
 land.updateForest(p.x+.2,p.z);assert.equal(n,land.passApronCount);assert.equal(faces,land.passApronTriangles);
 const bay=spawn(1);land.updateForest(bay.x,bay.z);assert.equal(land.passApronCount,0);assert.equal(land.passApronTriangles,0);
 land.updateForest(p.x,p.z);assert.equal(n,land.passApronCount);assert.equal(faces,land.passApronTriangles);
 assert.equal(scene.children.filter(o=>o.name.startsWith('Pass apron ')).length,3);
 // The newer photo layer must be applied after older pass albedo, not
 // inserted before it and overwritten by Three's chained shader hooks.
 const ground=scene.children.find(o=>o.isMesh&&o.material?.name==='natural:forest_ground_04');
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 ground.material.onBeforeCompile(shader);
 const text=shader.fragmentShader,old=text.indexOf('float wmPassMask='),photo=text.indexOf('float wmPassApronMask=');
 assert.ok(old>=0&&photo>old&&text.indexOf('#include <normal_fragment_begin>')>photo);

});

test('real fern frond atlas meshes retain the 180-face budget and valid UV bounds',()=>{
 const g=photoFernGeometry(),{position,uv,normal,color}=g.attributes;
 assert.equal(position.count,540);
 assert.equal(position.count,uv.count);
 assert.equal(position.count,normal.count);
 assert.equal(position.count,color.count);
 assert.ok([...position.array,...normal.array,...color.array].every(Number.isFinite));
 assert.ok([...uv.array].every(v=>v>0&&v<1));
 assert.deepEqual(position.array,photoFernGeometry().attributes.position.array);
});

test('both CC0 source credits and exact packed photo assets are bundled',async()=>{
 const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto');
 const base=new URL('../dist/media/pass-apron/',import.meta.url);
 const meta=JSON.parse(await readFile(new URL('provenance.json',base),'utf8'));
 assert.equal(meta.license,'CC0 1.0 Universal');
 assert.deepEqual(meta.assets.map(a=>a.source),['https://polyhaven.com/a/fern_02','https://polyhaven.com/a/forrest_ground_01']);
 let total=0;
 for(const [name,info] of Object.entries(meta.outputs)){
  const data=await readFile(new URL(name,base));total+=data.length;
  assert.equal(data.length,info.bytes);
  assert.equal(createHash('sha256').update(data).digest('hex'),info.sha256);
 }
 assert.ok(total<650000&&Object.keys(meta.outputs).length===3);
});
