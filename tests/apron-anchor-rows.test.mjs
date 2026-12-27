import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../dist/vendor/three.module.min.js';
import {roadX} from '../dist/world.mjs';
import {groundAnchorSync,roadSection,passWeight} from '../dist/pass-ground-realism.mjs';
import {indexEstablishedApron} from '../dist/sward-submission.mjs';
import {registerApronAnchorRows,apronAnchorRows} from '../dist/apron-anchor-rows.mjs';
const ground=(x,z)=>78+.003*(x+600)+.002*(z-635),delta=(x,z)=>.13+.021*Math.sin(x*.71)+.009*Math.sin(z*.37),surface=(x,z,y)=>y+delta(x,z);
const camera=(yaw,x=-606,z=635)=>{const c=new T.PerspectiveCamera(67,16/9,.12,10500),a=yaw*Math.PI/180;c.position.set(x,80,z);c.lookAt(x+Math.sin(a)*90,77,z-Math.cos(a)*90);c.updateMatrixWorld(true);return c;};
function input(){
 const scene=new T.Scene(),g=new T.BoxGeometry(.48,.55,.37).translate(0,.27,0);g.computeBoundingBox();
 const m=new T.InstancedMesh(g,new T.MeshStandardMaterial(),240),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),mt=new T.Matrix4(),axis=new T.Vector3(0,1,0);
 m.name='East apron herb grass';
 for(let i=0;i<m.count;i++){const z=575+(i*71%12000)/100,x=roadX(z)+9.7+(i*29%680)/100,y=ground(x,z)-.024;p.set(x,y,z);q.setFromAxisAngle(axis,i*.97);s.set(1.2+i%4*.31,1.1+i%3*.27,1.2+i%4*.31);m.setMatrixAt(i,mt.compose(p,q,s));m.setColorAt(i,new T.Color(.60+i%7*.034,.74,.38));}
 scene.add(m);m.computeBoundingSphere();
 const matrix=m.instanceMatrix.array.slice(),colour=m.instanceColor.array.slice(),sphere=m.boundingSphere.clone();registerApronAnchorRows(m);
 return {m,matrix,colour,sphere,anchor:groundAnchorSync(scene,ground,surface)};
}
function inspect(f,active){
 const {m,matrix,colour}=f,state=apronAnchorRows(m),seen=new Set();
 for(let j=0;j<m.count;j++){
  const i=state.order[j];assert.ok(!seen.has(i));seen.add(i);
  const a=Array.from(matrix.subarray(i*16,i*16+16)),x=a[12],y=a[13],z=a[14];
  if(active&&passWeight(x,z)>=.001&&roadSection(x,z).ad>=5.7)a[13]=Math.fround(y+delta(x,z));
  assert.deepEqual(Array.from(m.instanceMatrix.array.subarray(j*16,j*16+16)),a,'canonical root Y exactly once; every other matrix element unchanged');
  assert.deepEqual(m.instanceColor.array.subarray(j*3,j*3+3),colour.subarray(i*3,i*3+3),'same original tint and order');
 }
 return m.instanceMatrix.array.slice(0,m.count*16);
}
test('late sward mount before OR after refined ground never double-seats a root or restores obsolete Y',()=>{
 const results=[];
 for(const afterAnchor of [false,true]){
  const f=input();if(afterAnchor)f.anchor(true);const scope=indexEstablishedApron([f.m]);f.anchor(true);
  const views=[249,293,311,114,80,114,0,114].map(y=>camera(y));let trimmed=false;
  for(const cam of views){
   scope.select(cam);const before=inspect(f,true),v=f.m.instanceMatrix.version;
   f.anchor(true);assert.equal(f.m.instanceMatrix.version,v,'already seated compact prefix does not upload again');assert.deepEqual(inspect(f,true),before);
   if(f.m.count<240)trimmed=true;
  }
  assert.ok(trimmed);const saved=inspect(f,true);const stableIds=apronAnchorRows(f.m).order.slice(0,f.m.count);
  f.anchor(false);inspect(f,false);scope.select(views.at(-1));inspect(f,false);f.anchor(true);scope.select(views.at(-1));
  assert.deepEqual(inspect(f,true),saved,'terrain toggle preserves exact compact canonical matrices');assert.deepEqual(apronAnchorRows(f.m).order.slice(0,f.m.count),stableIds);
  scope.reset();assert.equal(f.m.count,240);inspect(f,true);f.anchor(false);assert.deepEqual(inspect(f,false),f.matrix,'rollback to base ground restores every original authored matrix byte');assert.deepEqual(f.m.instanceColor.array,f.colour);assert.deepEqual(f.m.boundingSphere,f.sphere);
  f.anchor(true);for(const cam of views)scope.select(cam);results.push(inspect(f,true));
 }
 assert.deepEqual(results[0],results[1],'both asynchronous mount orders submit identical actual roots');
});
test('canonical state is private, immutable and registered once',()=>{
 const f=input();const state=apronAnchorRows(f.m);assert.equal(registerApronAnchorRows(f.m),state);assert.equal(Object.keys(f.m.userData).length,0);
 f.anchor(true);const actual=inspect(f,true);f.anchor(true);assert.deepEqual(inspect(f,true),actual);assert.deepEqual(state.base,f.matrix);
});
