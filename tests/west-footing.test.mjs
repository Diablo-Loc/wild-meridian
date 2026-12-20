import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from '../dist/vendor/three.module.min.js';
import {createLand} from '../dist/landscape.mjs';
import {triangleSurface,westFootWeight} from '../dist/west-footing.mjs';
import {terrain,roadX,lakeWalk} from '../dist/world.mjs';

test('sample uses the same diagonal as the ground mesh, not bilinear height',()=>{
 const sample=triangleSurface(new Float32Array([0,0,0, 2,2,0, 0,4,4, 2,12,4]),2);
 assert.equal(sample(.5,1),1.5);
 assert.equal(sample(1.5,3),7.5);
 assert.equal(sample(2,4),12);
 assert.equal(sample(-1,4),undefined);
});

test('off-road footsteps match independent ray hits on the actual drawn triangles',()=>{
 const scene=new T.Scene(),{groundSurface}=createLand(scene);
 const mesh=scene.children.find(x=>x.geometry?.attributes?.position?.count===66049);
 assert.ok(mesh);
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
 for(let x=-1400;x>=-1416;x-=2){
  const z=-250+(x+1400)*.1;
  ray.set(new T.Vector3(x,1200,z),down);
  const hit=ray.intersectObject(mesh)[0];
  assert.ok(hit&&Math.abs(hit.point.y-groundSurface(x,z))<2e-5);
  assert.equal(westFootWeight(x,z),1);
 }
 assert.ok(groundSurface(-1400,-250)-terrain(-1400,-250)>2);
 for(const p of lakeWalk())assert.equal(westFootWeight(p.x,p.z),0);
 for(let z=-850;z<=750;z+=15)assert.equal(westFootWeight(roadX(z),z),0);
 assert.equal(westFootWeight(1300,0),0);
});
