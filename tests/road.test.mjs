import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {createLand} from '../dist/landscape.mjs';
import {HALF,roadHeight,roadX} from '../dist/world.mjs';
import {roadGeometry,roadPainted,roadSkinHeight} from '../dist/road.mjs';

test('road bands meet without overlapping and paint has a repeatable dash pattern',()=>{
 const g=roadGeometry(),p=g.attributes.position;
 const segmentCount=920,bandCount=9;
 assert.equal(g.index.count/3,segmentCount*bandCount*2);
 assert.equal(roadPainted(0),true);assert.equal(roadPainted(3),false);assert.equal(roadPainted(7),true);
 for(let s=0;s<segmentCount;s++){
  const k=s*bandCount*4,z=-HALF+s*5;
  assert.ok(Math.abs(p.getY(k+16)-roadHeight(z)-.112)<.0001);
  for(let b=0;b<bandCount-1;b++)for(let row=0;row<2;row++){
   const left=k+b*4+row*2+1,right=left+3;
   assert.equal(p.getX(left),p.getX(right));
   assert.equal(p.getY(left),p.getY(right));
   assert.equal(p.getZ(left),p.getZ(right));
  }
 }
});

test('coarse terrain stays below the driving surface across the whole route',()=>{
 const scene=new T.Scene();createLand(scene);
 const p=scene.children[0].geometry.attributes.position,n=257;
 const xs=Array.from({length:n},(_,i)=>p.getX(i)),zs=Array.from({length:n},(_,i)=>p.getZ(i*n));
 const segment=(axis,value)=>{
  let lo=0,hi=axis.length-1;
  while(hi-lo>1){const middle=(lo+hi)>>1;if(axis[middle]<=value)lo=middle;else hi=middle;}
  return lo;
 };
 for(let za=-HALF+.5;za<HALF;za+=1){
  const j=segment(zs,za),v=(za-zs[j])/(zs[j+1]-zs[j]);
  const z0=Math.floor((za+HALF)/5)*5-HALF,t=(za-z0)/5;
  const center=roadX(z0)*(1-t)+roadX(z0+5)*t;
  for(const offset of [-5.05,-4,-2,0,2,4,5.05]){
   const road=roadSkinHeight(z0,offset)*(1-t)+roadSkinHeight(z0+5,offset)*t;
   const x=center+offset,i=segment(xs,x),k=j*n+i;
   const u=(x-xs[i])/(xs[i+1]-xs[i]);
   const a=p.getY(k),b=p.getY(k+1),c=p.getY(k+n),d=p.getY(k+n+1);
   const terrain=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
   assert.ok(road-terrain>.026,`terrain interrupts road at ${x}, ${za}`);
  }
 }
});


test('crossfall is bounded and all sampled bands realize it without changing the crown',()=>{
 const g=roadGeometry(),p=g.attributes.position,role=g.attributes.roadSurface;
 for(let k=0;k<p.count;k++){
  const d=role.getX(k),z=p.getZ(k),y=p.getY(k);
  assert.ok(Math.abs(y-roadSkinHeight(z,d))<.00008);
 }
 for(const z of [-170,0,390]){
  const crown=roadSkinHeight(z,0);
  assert.ok(Math.abs(crown-roadHeight(z)-.112)<1e-12);
  assert.ok(crown-roadSkinHeight(z,1.3)<.019);
  assert.ok(crown-roadSkinHeight(z,-3.55)>.04);
  assert.ok(crown-roadSkinHeight(z,5.48)<.083);
 }
});
