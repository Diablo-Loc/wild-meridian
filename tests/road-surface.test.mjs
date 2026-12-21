import assert from 'node:assert/strict';
import {test} from 'node:test';
import {roadFinish,roadGrain,makeRoadGrain,treadSize} from '../dist/road-surface.mjs';
import {roadGeometry} from '../dist/road.mjs';

test('original asphalt/paint mask repeats without seams and fits a single mipmapped 256px tile',()=>{
 for(const [x,z] of [[0,0],[.5,28],[117,190],[89,255]]){
  const a=roadGrain(x,z);
  for(const b of [roadGrain(x+treadSize,z),roadGrain(x,z-treadSize)]){
   for(let i=0;i<3;i++)assert.ok(Math.abs(a[i]-b[i])<1e-10);
  }
 }
 const data=makeRoadGrain();
 assert.equal(data.byteLength,262144);
 assert.ok(new Set(data.subarray(0,3000)).size>100);
 const m=roadFinish();
 assert.equal(m.bumpMap.generateMipmaps,true);
 assert.equal(m.bumpMap.image.width,256);
 assert.ok(m.bumpScale>0&&m.bumpScale<.02);
});

test('new surface UVs and paint bands do not add terrain triangles',()=>{
 const g=roadGeometry(),{position,uv,roadSurface}=g.attributes;
 assert.equal(position.count,33120);
 assert.equal(g.index.count/3,16560);
 assert.equal(uv.count,position.count);
 assert.equal(roadSurface.count,position.count);
 const got=new Set();
 for(let i=0;i<roadSurface.count;i+=4){
  const type=roadSurface.getY(i);got.add(type);
  for(let k=1;k<4;k++)assert.equal(roadSurface.getY(i+k),type);
  assert.ok(Math.abs(roadSurface.getX(i))<=5.49);
 }
 assert.deepEqual([...got].sort(),[0,1,2]);
});
