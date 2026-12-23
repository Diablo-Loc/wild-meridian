import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {ridgeGeometry,ridgeBudget} from '../dist/ridges.mjs';
import {roadX} from '../dist/world.mjs';
import {alpineRockCover,alpineSlopeCover,alpineRockFactor,sculptAlpineRidges,applyAlpineRock,alpineRockState} from '../dist/alpine-rock-detail.mjs';

test('mountain detail is limited to elevated exposed terrain, not the east wall or route',()=>{
 assert.equal(alpineRockCover(1200,360,-650,.3),0);
 assert.equal(alpineRockCover(-1000,55,-250,.3),0);
 assert.equal(alpineRockCover(roadX(635),200,635,.2),0);
 assert.equal(alpineRockCover(-1250,220,-400,1),0);
 assert.ok(alpineRockCover(-1250,220,-400,.45)>.6);
 assert.equal(alpineSlopeCover(roadX(385),100,385,.65),0);
 assert.equal(alpineSlopeCover(-1200,29,50,.45),0);
 assert.equal(alpineSlopeCover(1200,110,50,.45),0);
 assert.ok(alpineSlopeCover(-600,115,0,.85)>.5);
 for(const a of [0,.5,1])for(const b of [0,.5,1])for(const c of [0,.5,1]){
  const f=alpineRockFactor(a,b,c);assert.ok(f>=.46&&f<=1.57);
 }
 assert.equal(alpineRockFactor(.5,.5,.5),1);
});
test('ridge rock cover preserves every original vertex, index, color and face',()=>{
 const g=ridgeGeometry(),m=new T.MeshStandardMaterial({vertexColors:true}),P=g.attributes.position.array.slice(),C=g.attributes.color.array.slice(),I=g.index.array.slice();
 const cover=applyAlpineRock(g,m,true);
 assert.deepEqual(g.attributes.position.array,P);assert.deepEqual(g.attributes.color.array,C);assert.deepEqual(g.index.array,I);
 assert.equal(cover.length,g.attributes.position.count);
 assert.ok(cover.some(x=>x>.5)&&cover.some(x=>x===0));
 assert.equal(alpineRockState(),'fallback');
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 m.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/wmAlpineReady/);assert.equal(shader.uniforms.wmAlpineReady.value,0);
 assert.match(shader.vertexShader,/alpineRockCover/);
});

test('scenic ridge relief is bounded and does not move the base, horizon radius or face budget',()=>{
 const g=ridgeGeometry(),p=g.attributes.position.array.slice(),indices=g.index.array.slice();
 assert.equal(sculptAlpineRidges(g),true);
 const v=g.attributes.position.array,{bands,steps,segments}=ridgeBudget;
 let changed=0;for(let i=0;i<p.length;i+=3){
  assert.equal(p[i],v[i]);assert.equal(p[i+2],v[i+2]);
  const d=Math.abs(p[i+1]-v[i+1]);assert.ok(d<90);
  if(d>1)changed++;
  const row=Math.floor((i/3)%((steps+1)*segments)/segments);
  if(row===0||row===steps)assert.equal(d,0);
 }
 assert.ok(changed>1000);assert.deepEqual(g.index.array,indices);
});
