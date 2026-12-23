import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX,roadHeight,LAKE_WALK_Z} from '../dist/world.mjs';
import {edgeSection,edgeLimits,chipGeometry,createRoadEdge} from '../dist/road-edge-detail.mjs';
const sample=(x,z)=>roadHeight(z);
test('roadside dressing stays off pavement, is deterministic and avoids the lake access',()=>{
 let total=0,grass=0;
 for(const i of [-66,-23,-18,12,95,150]){
  const a=edgeSection(i,sample),b=edgeSection(i,sample);
  assert.deepEqual(a,b);
  for(const [x,y,z,r,yaw,h,t,d] of a.stones){
   assert.ok(Math.abs(x-roadX(z))>4.18);assert.ok(r<=.20&&h<=.14);
   assert.ok(Math.abs(d)>=4.44&&Math.abs(d)<7.32);
   assert.ok(d<0||Math.abs(z-LAKE_WALK_Z)>41);
   assert.ok(Number.isFinite(y+yaw+t));total++;
  }
  for(const [x,y,z,r,yaw,h,t,d] of a.plants){
   assert.ok(Math.abs(x-roadX(z))>5.71&&Math.abs(d)>=5.95);assert.ok(h<=.84);
   assert.ok(d<0||Math.abs(z-LAKE_WALK_Z)>41);grass++;
  }
 }
 assert.ok(total>50&&grass>20);
 const none=edgeSection(50,sample,()=>false);
 assert.deepEqual(none,{stones:[],plants:[]});
 assert.equal(chipGeometry().attributes.position.count/3,15);
});
test('streamed edge batches obey caps and revisit the same world points',()=>{
 const scene=new T.Scene(),edge=createRoadEdge(scene,sample);
 edge.update(roadX(385),385);const [stone,grass]=scene.children;
 assert.ok(edge.stones>100&&edge.stones<=edgeLimits.stone);
 assert.ok(edge.grass>30&&edge.grass<=edgeLimits.grass);
 const before=[stone,grass].map(o=>Array.from(o.instanceMatrix.array.slice(0,o.count*16)));
 edge.update(roadX(-266),-266);
 edge.update(roadX(385),385);
 assert.deepEqual([stone,grass].map(o=>Array.from(o.instanceMatrix.array.slice(0,o.count*16))),before);
 edge.update(0,1000);assert.equal(edge.stones,0);assert.equal(edge.grass,0);
});
