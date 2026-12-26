import test from 'node:test';import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {makeSwardSubmission} from '../dist/sward-submission.mjs';
const state=m=>Array.from({length:m.count},(_,j)=>Array.from(m.instanceMatrix.array.subarray(j*16,j*16+16)).join(','));
test('cell compaction keeps all potentially visible geometry, boundary-crossing shapes, order and original refined/root tier',()=>{
 const groups=Array.from({length:10},(_,k)=>{const g=new T.BoxGeometry(k<4?.2:1.9,k<4?.37:1.8,k<4?.27:2);g.translate(.18,.17,.11);g.computeBoundingBox();return new T.InstancedMesh(g,new T.MeshBasicMaterial(),k===3?24:2000);});
 const plan={rows:[],rocks:[]};for(let i=0;i<1700;i++){
  const x=-660+(i*253%11900)/100,z=570+(i*197%14700)/100,y=70+Math.sin(i*.23)*3,row=[x,y,z,1+(i%9)*.4,i*.297,1.2+(i%5)*.3,.76+(i%6)*.03,['sedge','broad','heath'][i%3],.30+(i%4)*.11,y+.3];
  plan.rows.push(row);if(i%14===0){const rock=row.slice();rock[3]=.21+i%9;plan.rocks.push(rock);}
 }
 const sub=makeSwardSubmission(groups,plan),cam=new T.PerspectiveCamera(67,1,.12,6000),fr=new T.Frustum(),mvp=new T.Matrix4(),pt=new T.Vector3(),mt=new T.Matrix4(),sp=new T.Sphere(),box=new T.Box3();
 let savings=0,cases=0;
 for(const refined of [false,true])for(const x of [-606,-595]){sub.activate(x,635,refined);
  for(const [aspect,yaw,pitch] of [[.66,114,.02],[16/9,114,.02],[2.3,0,-.08],[16/9,290,-.19],[16/9,80,-.30],[16/9,117,.024],[.74,20,.35]]){
   cam.aspect=aspect;cam.updateProjectionMatrix();cam.position.set(x,72,635);const a=yaw*Math.PI/180;cam.lookAt(cam.position.clone().add(new T.Vector3(Math.sin(a)*Math.cos(pitch),Math.sin(pitch),-Math.cos(a)*Math.cos(pitch))));
   cam.updateWorldMatrix(true,false);fr.setFromProjectionMatrix(mvp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   sub.select(cam,true);const originals=groups.map(state);sub.select(cam,false);const trimmed=groups.map(state);
   for(let k=0;k<groups.length;k++){const g=groups[k].geometry,kept=new Set(trimmed[k]);let last=-1;
    for(const tag of trimmed[k]){const orig=originals[k].indexOf(tag,last+1);assert.ok(orig>last,'instance order must remain stable');last=orig;}
    for(const key of originals[k]){mt.fromArray(key.split(',').map(Number));box.copy(g.boundingBox).applyMatrix4(mt);
     if(!kept.has(key)){assert.equal(fr.intersectsBox(box),false,'removed transformed box crosses a view plane');savings++;}
     else{const sphere=groups[k].boundingSphere;for(let n=0;n<g.attributes.position.count;n++)assert.ok(sphere.distanceToPoint(pt.fromBufferAttribute(g.attributes.position,n).applyMatrix4(mt))<.001);}
    }
   }
   const work=sub.metrics;sub.select(cam);assert.equal(sub.metrics.scanned,work.scanned);assert.equal(sub.metrics.repacked,work.repacked);cases++;
  }
 }
 assert.equal(cases,28);assert.ok(savings>12000);
});

test('settled v57 east vegetation compaction restores every original byte, sphere and tint on shader rollback',async()=>{
 const {indexEstablishedApron}=await import('../dist/sward-submission.mjs');
 const scene=new T.Scene(),g=new T.ConeGeometry(2,7,8).translate(0,2.5,0);g.computeBoundingBox();const material=new T.MeshLambertMaterial();
 const m=new T.InstancedMesh(g,material,420),q=new T.Matrix4(),qtn=new T.Quaternion(),scale=new T.Vector3(),pos=new T.Vector3(),axis=new T.Vector3(0,1,0);scene.add(m);
 for(let i=0;i<420;i++){pos.set(Math.cos(i*1.133)*(15+i%65),Math.sin(i*.73)*2,Math.sin(i*1.133)*(15+i%65));scale.set(1+i%2,.6+i%3,1.5);m.setMatrixAt(i,q.compose(pos,qtn.setFromAxisAngle(axis,.392*i),scale));m.setColorAt(i,new T.Color(.5+(i%10)*.03,.7,.45));}
 m.computeBoundingSphere();const original=state(m),colors=m.instanceColor.array.slice(),sphere=m.boundingSphere.clone(),skip=m.clone();skip.castShadow=true;scene.add(skip);
 const scope=indexEstablishedApron([m,skip]),cam=new T.PerspectiveCamera(67,1.8,.12,6000);assert.equal(scope.metrics.groups,1);
 for(const y of [0,.159,1.22,2.92,3.12,5.97]){cam.rotation.y=y;scope.select(cam);assert.ok(m.count>15&&m.count<410);assert.equal(skip.count,420);const ord=state(m).map(v=>original.indexOf(v));for(let i=0;i<ord.length;i++){assert.ok(ord[i]>=0&&(i===0||ord[i]>ord[i-1]));assert.deepEqual(m.instanceColor.array.slice(3*i,3*i+3),colors.slice(3*ord[i],3*ord[i]+3));}assert.ok(m.boundingSphere.equals(sphere));}
 m.castShadow=true;scope.select(cam);assert.deepEqual(state(m),original);
 scope.reset();assert.deepEqual(state(m),original);assert.deepEqual(m.instanceColor.array,colors);assert.ok(m.visible);assert.ok(m.boundingSphere.equals(sphere));
});
