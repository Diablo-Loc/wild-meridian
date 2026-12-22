import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {makeCar,wheelbase,curvedPane} from '../dist/vehicle.mjs';
import {visualCheck} from '../dist/visual-check.mjs';
import {roadX,spawn,terrain,WATER} from '../dist/world.mjs';
test('original wagon is compact, grouped by finish, and within its legacy chassis footprint',()=>{
 const scene=new T.Scene(),car=makeCar(scene),bounds=new T.Box3().setFromObject(car);
 assert.deepEqual(wheelbase,[-1.27,1.32]);
 assert.ok(bounds.min.y>-.03&&bounds.max.y>1.9&&bounds.max.y<2.3);
 assert.ok(bounds.min.z> -2.23&&bounds.max.z<2.28&&bounds.max.x<1.2);
 assert.equal(scene.children[0],car);
 assert.ok(car.children.length<=12);
 assert.ok(car.userData.parts.includes('Raked windshield'));
 assert.equal(car.userData.parts.filter(x=>x.startsWith('Rounded tyre ')).length,4);
 assert.ok(car.children.reduce((n,m)=>n+m.geometry.index.count/3,0)<6500);
 const g=car.children[0].geometry,{position,normal}=g.attributes;
 let side=0,shoulder=0;
 for(let i=0;i<position.count;i++){
  if(Math.abs(position.getZ(i))<.15&&position.getX(i)>.96)side+=normal.getX(i);
  if(Math.abs(position.getZ(i))<.15&&Math.abs(position.getX(i))<.1&&position.getY(i)>1.1)shoulder+=normal.getY(i);
 }
 assert.ok(side>1&&shoulder>1,'shell normals face away from the car');
});

test('parked view reproduces the bay spawn and is on dry walkable ground',()=>{
 const p=visualCheck('?view=bay-car'),s=spawn(p.stop),z=s.z+3,x=roadX(z)+1;
 assert.ok(terrain(p.x,p.z)>WATER+.4);
 assert.ok(Math.abs(Math.hypot(x-p.x,z-p.z)-5.48)<.1);
 assert.ok(Math.abs(p.yaw-Math.atan2(x-p.x,p.z-z))<.000001);
});

test('bowed side glass keeps its seal endpoints and shifts the center outward',()=>{
 for(const side of [-1,1]){
  const corners=[[side*.914,1.31,-.68],[side*.914,1.31,.4],[side*.795,1.888,.43],[side*.795,1.888,0]];
  const g=curvedPane(corners,.023),p=g.attributes.position;
  assert.equal(g.index.count/3,48);
  for(const [index,corner] of [[0,0],[6,1],[34,2],[28,3]]){
   const v=new T.Vector3().fromBufferAttribute(p,index);
   assert.ok(v.distanceTo(new T.Vector3(...corners[corner]))<.00001);
  }
  assert.ok(side*p.getX(17)>.871&&side*p.getX(17)<.883);
 }
 const old=makeCar(new T.Scene(),{shapedGlass:false}),now=makeCar(new T.Scene());
 const tris=o=>o.children.reduce((n,m)=>n+m.geometry.index.count/3,0);
 assert.equal(old.children.length,now.children.length);
 assert.equal(tris(now)-tris(old),368);
 assert.deepEqual(new T.Box3().setFromObject(old),new T.Box3().setFromObject(now));
});

test('panel finish preserves chassis positions, render batches and material topology',()=>{
 const base=makeCar(new T.Scene(),{panelFinish:false}),updated=makeCar(new T.Scene());
 assert.equal(base.children.length,updated.children.length);
 for(let i=0;i<base.children.length;i++){
  assert.deepEqual(base.children[i].geometry.attributes.position.array,updated.children[i].geometry.attributes.position.array);
  assert.deepEqual(base.children[i].geometry.index.array,updated.children[i].geometry.index.array);
 }
 assert.notEqual(base.children[0].material.customProgramCacheKey(),updated.children[0].material.customProgramCacheKey());
});

test('crafted wagon has readable hollow rim parts and remains below old geometry cost',async()=>{
 const {alloyLip,wheelSpokes,hubLugs,beveledBox}=await import('../dist/vehicle-detail.mjs');
 for(const side of [-1,1])for(const fn of [alloyLip,wheelSpokes,hubLugs]){
  const g=fn(side,.442,-1.27),n=g.attributes.normal,p=g.attributes.position;
  assert.ok(n.array.every(Number.isFinite));
  let outward=0;
  for(let i=0;i<n.count;i++){outward+=side*n.getX(i);assert.ok(side*p.getX(i)>1&&side*p.getX(i)<1.12);}
  assert.ok(outward/n.count>.45,'visible alloy detail has inward faces');
 }
 const lens=beveledBox(.286,.138,.035,.016);
 lens.computeBoundingBox(); assert.ok(Math.abs(lens.boundingBox.max.z-.0175)<.0001);
 const bounds=o=>new T.Box3().setFromObject(o),tris=o=>o.children.reduce((n,m)=>n+m.geometry.index.count/3,0);
 const old=makeCar(new T.Scene(),{craftedDetails:false}),now=makeCar(new T.Scene());
 assert.ok(tris(now)<=tris(old),'crafted wagon added to old triangle budget');
 assert.equal(now.children.length,old.children.length);
 for(const s of [old,now]){
  assert.ok(s.userData.parts.filter(name=>name.startsWith('Rounded tyre')).length===4);
  assert.ok(Math.abs(bounds(s).min.y+.015)<.0001);
 }
 assert.ok(now.userData.parts.filter(name=>name.startsWith('Recessed alloy rim')).length===4);
 assert.ok(now.userData.parts.includes('Headlamp recess'));
});
