import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {settleStaticLandTransforms} from '../dist/static-land-transforms.mjs';

test('initial static transforms are exact, with no recurring local or world update',()=>{
 const scene=new T.Scene(),group=new T.Group(),mesh=new T.Mesh();
 group.position.set(-607,80,634);group.rotation.set(.04,.7,-.08);group.scale.set(1.2,.97,1.1);
 mesh.position.set(1,2,3);mesh.rotation.set(0,1,0);group.add(mesh);scene.add(group);
 scene.updateMatrixWorld();
 const before=[scene,group,mesh].map(o=>o.matrixWorld.toArray());
 settleStaticLandTransforms(scene);
 assert.deepEqual([scene,group,mesh].map(o=>o.matrixWorld.toArray()),before);
 for(const o of [scene,group,mesh]){
  assert.equal(o.matrixAutoUpdate,false);
  assert.equal(o.matrixWorldAutoUpdate,true);
  o.updateMatrix=()=>assert.fail('static local composition after setup');
  o.matrixWorld.copy=o.matrixWorld.multiplyMatrices=()=>assert.fail('static world calculation after setup');
 }
 for(let i=0;i<12;i++)scene.updateMatrixWorld();
});

test('animated subtrees and later streaming descendants still compute full world transforms',()=>{
 const make=optimized=>{
  const scene=new T.Scene(),placed=new T.Group(),rig=new T.Group(),arm=new T.Group();
  placed.position.set(10,20,30);placed.rotation.y=.9;placed.add(rig);scene.add(placed);
  rig.userData.dynamicTransform=true;rig.add(arm);
  if(optimized)settleStaticLandTransforms(scene);
  // The marker is for preexisting animated transforms only. Newly streamed
  // children and game actors have the usual Three.js auto-update behavior.
  const asset=new T.Mesh(),wagon=new T.Group(),wheel=new T.Group();
  placed.add(asset);scene.add(wagon);wagon.add(wheel);
  return {scene,placed,rig,arm,asset,wagon,wheel};
 };
 const a=make(false),b=make(true);
 for(let i=0;i<36;i++){
  for(const {scene,rig,arm,asset,wagon,wheel} of [a,b]){
   rig.rotation.y=i*.07;arm.position.z=i*.03;asset.position.set(i,-i*.5,i*.25);
   wagon.position.set(600-i*.09,i*.01,-700+i*.12);wheel.rotation.x=i*.2;
   scene.updateMatrixWorld();
  }
  for(const k of ['scene','placed','rig','arm','asset','wagon','wheel'])
   assert.deepEqual(b[k].matrixWorld.toArray(),a[k].matrixWorld.toArray(),k);
 }
 for(const k of ['rig','arm','asset','wagon','wheel'])assert.equal(b[k].matrixAutoUpdate,true);
});
