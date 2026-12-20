import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {makeCar,wheelbase} from '../dist/vehicle.mjs';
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
