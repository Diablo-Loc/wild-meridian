import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deadwoodPlanting,deadwoodMeshes} from '../dist/deadwood.mjs';
import {roadX,WATER} from '../dist/world.mjs';
const ground=()=>WATER+12;
const trees=Array.from({length:45},(_,i)=>{const z=160+i*10;return [roadX(z)-24,WATER+12,z,15];});
test('deterministic windthrow fits route exclusion and terrain',()=>{
 const a=deadwoodPlanting(ground,trees,[],30);
 assert.ok(a.length>10&&a.length<=30);assert.deepEqual(a,deadwoodPlanting(ground,trees,[],30));
 for(const p of a)for(const [x,y,z] of p.samples){
  assert.ok(Math.abs(x-roadX(z))>=10.8);
  assert.equal(y,ground(x,z));
  assert.ok(trees.every(([X,,Z,w])=>Math.hypot(x-X,z-Z)>=Math.max(.45,w*.077)+p.r+.5-1e-7));
 }
 assert.equal(deadwoodPlanting(()=>WATER,trees,[]).length,0);
});
test('bark and end-grain meshes have finite matching geometry and bounded size',()=>{
 const a=deadwoodPlanting(ground,trees,[],30),g=deadwoodMeshes(a);
 let triangles=0;
 for(const m of Object.values(g)){
  assert.ok(m.attributes.position.count>0);
  assert.equal(m.attributes.position.count,m.attributes.color.count);
  assert.equal(m.attributes.position.count,m.attributes.uv.count);
  assert.ok([...m.attributes.position.array,...m.attributes.normal.array].every(Number.isFinite));
  triangles+=m.attributes.position.count/3;
 }
 assert.ok(triangles/a.length<430);
});
import {fringePlanting,scrubGeometry} from '../dist/woodland-fringe.mjs';
test('low broadleaf scrub respects actual roadside and has full 3D volume',()=>{
 const a=fringePlanting(ground,trees,[]),g=scrubGeometry();
 assert.ok(a.length>70&&a.length<=180);
 assert.deepEqual(a,fringePlanting(ground,trees,[]));
 for(const [x,y,z,w,,h] of a){
  assert.ok(Math.abs(x-roadX(z))>=8.6+w*.39);
  assert.ok(h/w>=.34&&h/w<=.51);
 }
 assert.ok(g.boundingSphere.radius>.5);
 assert.ok(g.attributes.position.count/3<=350);
 assert.ok(g.attributes.uv.array.every(x=>x>=0&&x<=1));
});
import {fringeTufts} from '../dist/woodland-fringe.mjs';
test('tussocks join scrub fringes without entering road corridor',()=>{
 const shrubs=fringePlanting(ground,trees,[]),tufts=fringeTufts(ground,shrubs,[]);
 assert.ok(tufts.length>shrubs.length&&tufts.length<=shrubs.length*5);
 assert.deepEqual(tufts,fringeTufts(ground,shrubs,[]));
 for(const [x,y,z] of tufts){assert.ok(Math.abs(x-roadX(z))>=8.8);assert.equal(y,ground(x,z)-.025);}
});
