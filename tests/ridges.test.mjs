import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {addRidges,ridgeGeometry,ridgeBudget as b} from '../dist/ridges.mjs';

test('ridge folds are continuous, indexed, capped at one small mesh, and start below the map',()=>{
 const g=ridgeGeometry(),p=g.attributes.position,n=g.attributes.normal,ind=g.index.array;
 const stride=b.segments*(b.steps+1);
 assert.equal(p.count,stride*b.bands);
 assert.equal(ind.length,b.triangles*3);
 assert.ok(b.triangles<42000);
 assert.ok(ind instanceof Uint16Array);
 assert.ok(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite));
 for(let k=0;k<b.bands;k++){
  let o=k*stride;
  for(let a=0;a<b.segments;a++)assert.ok(p.getY(o+a)<-170);
  for(let j=0;j<b.steps;j++){
   const first=o+j*b.segments,last=first+b.segments-1;
   const end=((k*b.steps+j+1)*b.segments)*6;
   assert.deepEqual(Array.from(ind.slice(end-6,end)),[last,first,last+b.segments,first,first+b.segments,last+b.segments]);
   const aligned=n.getX(first)*n.getX(last)+n.getY(first)*n.getY(last)+n.getZ(first)*n.getZ(last);
   assert.ok(aligned>.85,'lighting normal jumps at the wrap');
  }
 }
});

test('the main silhouettes have broad low and high shoulders, and a physical back slope',()=>{
 const scene=new T.Scene(),m=addRidges(scene),p=m.geometry.attributes.position;
 assert.equal(scene.children.length,1);
 assert.equal(m.material.flatShading,false);
 assert.equal(m.material.vertexColors,true);
 const heights=(row,layer=0)=>Array.from({length:b.segments},(_,a)=>p.getY((layer*(b.steps+1)+row)*b.segments+a));
 const line=heights(22);
 assert.ok(Math.max(...line)-Math.min(...line)>350);
 const peak=Math.max(...line);
 assert.ok(peak>650&&peak<1400);
 assert.ok(Math.max(...heights(b.steps))<peak-400);
 const c=m.geometry.attributes.color.array;
 assert.ok(c.every(x=>x>0&&x<1));
});
