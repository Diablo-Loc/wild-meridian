import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {WATER,roadX,LAKE_WALK_Z,terrain} from '../dist/world.mjs';
import {driftLimits,driftFade,driftGeometry,driftField,meadowDriftField,meadowDriftTile,createMeadowDrifts} from '../dist/meadow-drift.mjs';

test('middle distance meadow drifts are deterministic, legal and grounded',()=>{
 const sample=terrain,points=[];
 for(let tz=26;tz<44;tz++)for(let tx=-40;tx<-18;tx++){
  const a=meadowDriftTile(tx,tz,sample);
  assert.deepEqual(a,meadowDriftTile(tx,tz,sample));
  points.push(...a);
  assert.deepEqual(meadowDriftTile(tx,tz,sample,()=>false),[]);
 }
 assert.ok(points.length>300);
 const cells=new Set();
 for(const [x,y,z,w,a,h,t] of points){
  const key=Math.floor(x/driftLimits.spacing)+':'+Math.floor(z/driftLimits.spacing);
  assert.ok(!cells.has(key));cells.add(key);
  assert.ok(Math.abs(x-roadX(z))>=8.3&&y>WATER+1.24);
  assert.ok(x<roadX(z)||Math.abs(z-LAKE_WALK_Z)>=48);
  assert.ok(Math.abs(y-sample(x,z)+.026)<1e-8);
  assert.ok(w<2.0&&h<1.7&&a>=0&&a<Math.PI*2&&t>0);
 }
});
test('meadow drifts preserve a bounded, stable instance batch and gradual LOD',()=>{
 const scene=new T.Scene(),drifts=createMeadowDrifts(scene,terrain);
 assert.equal(driftGeometry().attributes.position.count/3,18);
 assert.equal(driftFade(15),0);assert.equal(driftFade(23),1);assert.equal(driftFade(62),1);assert.equal(driftFade(76),0);
 assert.ok(driftFade(20)>0&&driftFade(20)<1&&driftFade(70)>0&&driftFade(70)<1);
 drifts.update(roadX(385),385);
 assert.ok(drifts.count>300&&drifts.count<=driftLimits.count);
 const before=Array.from(drifts.mesh.instanceMatrix.array.slice(0,drifts.count*16));
 drifts.update(roadX(-200),-200);drifts.update(roadX(385),385);
 assert.deepEqual(Array.from(drifts.mesh.instanceMatrix.array.slice(0,drifts.count*16)),before);
 drifts.update(0,1000);assert.equal(drifts.count,0);assert.equal(drifts.mesh.visible,false);
});

test('ground swath field is bounded and keeps road clear',()=>{
 const bytes=meadowDriftField(terrain),{nx,nz,x,z,w,h}=driftField;
 assert.equal(bytes.length,nx*nz*2);
 let covered=0;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const px=x+(i+.5)*w/nx,pz=z+(j+.5)*h/nz,d=px-roadX(pz),value=bytes[(j*nx+i)*2];
  if(Math.abs(d)<11||terrain(px,pz)<WATER+1.4)assert.equal(value,0);
  if(value>30)covered++;
 }
 assert.ok(covered>2000);
});
