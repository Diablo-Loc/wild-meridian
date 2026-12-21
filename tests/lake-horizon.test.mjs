import assert from 'node:assert/strict';
import {test} from 'node:test';
import {lakeHorizonGrid,horizonRay,makeLakeHorizon,loadLakeHorizon,sampleLakeHorizon} from '../dist/lake-horizon.mjs';
import {lakeUniforms} from '../dist/lake.mjs';

test('small skyline map produces different ridge profiles at different water patches',()=>{
 const b=loadLakeHorizon(),m=lakeHorizonGrid;
 assert.equal(b.byteLength,m.angles*m.nx*m.nz*4);
 assert.ok(b.byteLength<24000);
 let count=0,curve=[];
 for(let i=0;i<m.angles;i++){
  const a=i*Math.PI*2/m.angles;
  const p=sampleLakeHorizon(b,128,-100,a)[0],q=sampleLakeHorizon(b,440,100,a)[0];
  if(Math.abs(p-q)>.022)count++;
  curve.push(p);
 }
 assert.ok(count>20);
 assert.ok(Math.max(...curve)-Math.min(...curve)>.15);
});

test('horizon stays continuous at azimuth wrap and origin-lattice edges',()=>{
 const b=loadLakeHorizon(),m=lakeHorizonGrid;
 for(const [x,z] of [[-190,-85],[360,85],[540,408]]){
  const low=sampleLakeHorizon(b,x,z,-.00002)[0], high=sampleLakeHorizon(b,x,z,Math.PI*2+.00002)[0];
  assert.ok(Math.abs(high-low)<.0004);
 }
 const x=m.x+m.w*2/(m.nx-1),z=m.z+m.h*3/(m.nz-1),theta=Math.PI/2;
 const exact=horizonRay(x,z,theta)[0];
 assert.ok(Math.abs(exact-sampleLakeHorizon(b,x,z,theta)[0])<.004);
 assert.ok(Math.abs(sampleLakeHorizon(b,x-.01,z,theta)[0]-sampleLakeHorizon(b,x+.01,z,theta)[0])<.001);
 const reflection=lakeUniforms().lakeSkyline.value;
 assert.equal(reflection.image.width,m.angles);
 assert.equal(reflection.image.height,m.nx*m.nz);
});

test('baked lake skyline is byte-identical to the canonical terrain rays',()=>{
 assert.deepEqual(loadLakeHorizon(),makeLakeHorizon(),'Run node tools/bake-lake-horizon.mjs after changing terrain or the lake horizon grid');
});
