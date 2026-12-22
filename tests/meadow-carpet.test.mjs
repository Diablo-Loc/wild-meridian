import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {WATER,roadX,terrain} from '../dist/world.mjs';
import {meadowFloorWeight} from '../dist/meadow-floor.mjs';
import {carpetLimit,carpetTile,carpetSpacing,carpetFade,carpetObstacles,carpetTilePlants,carpetGeometry,createMeadowCarpet} from '../dist/meadow-carpet.mjs';

test('stable world grid yields meadow grass only on dry safe ground',()=>{
 const tx=Math.floor((roadX(-85)-16)/carpetTile),tz=Math.floor(-85/carpetTile);
 const a=carpetTilePlants(tx,tz,terrain),b=carpetTilePlants(tx,tz,terrain);
 assert.ok(a.length>20);assert.deepEqual(a,b);
 const adjacent=carpetTilePlants(tx+1,tz,terrain);
 const ids=new Set(a.map(p=>p[0]+':'+p[2]));
 assert.ok(adjacent.every(p=>!ids.has(p[0]+':'+p[2])));
 for(const [x,y,z,sx] of a){
  assert.ok(Math.abs(x-roadX(z))>=6.45+.20*sx);
  assert.ok(y+.025>WATER+.43);
  assert.ok(Math.abs(terrain(x,z)-y-.025)<1e-8);
  const s=Math.hypot(terrain(x+.7,z)-terrain(x,z),terrain(x,z+.7)-terrain(x,z))/.7;
  assert.ok(s<=.55&&meadowFloorWeight(x,y+.025,z,s)>=.2);
 }
 const [x,y,z]=a[0],clear=carpetObstacles([[x,y,z,2]],[],[]);
 assert.equal(clear(x,z),false);
 assert.ok(carpetTilePlants(tx,tz,terrain,clear).every(p=>Math.hypot(p[0]-x,p[2]-z)>=1.97));
 assert.equal(carpetTilePlants(tx,tz,()=>WATER)[0],undefined);
 assert.equal(carpetTilePlants(0,120,terrain).length,0);
});

test('carpet uses a bounded shared mesh and never reapplies matrices for tiny movement',()=>{
 const s=new T.Scene(),carpet=createMeadowCarpet(s,terrain);
 assert.equal(s.children.length,1);
 assert.equal(carpetGeometry().attributes.position.count/3,24);
 assert.equal(carpetFade(13),1);assert.equal(carpetFade(20),0);
 assert.ok(carpetFade(16)>.1&&carpetFade(16)<.9);
 carpet.update(-308,-85);
 assert.ok(carpet.count>=400&&carpet.count<=carpetLimit);
 const count=carpet.count,rev=carpet.updates,matrices=carpet.mesh.instanceMatrix.array.slice(0,count*16);
 carpet.update(-307,-84);
 assert.equal(carpet.updates,rev);assert.equal(carpet.count,count);
 assert.deepEqual(carpet.mesh.instanceMatrix.array.slice(0,count*16),matrices);
 carpet.update(-1400,-250);
 assert.equal(carpet.count,0);assert.equal(carpet.mesh.visible,false);
 carpet.update(-308,-85);
 assert.equal(carpet.count,count);assert.deepEqual(carpet.mesh.instanceMatrix.array.slice(0,count*16),matrices);
 assert.equal(carpet.mesh.geometry.attributes.position.count/3*carpetLimit,64800);
});
