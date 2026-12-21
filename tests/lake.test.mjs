import {test} from 'node:test';
import assert from 'node:assert/strict';
import {basinAtlas,shoreAtlas,encodeLakeDepth,decodeLakeDepth,makeLakeAtlas,sampleLakeAtlas,lakeUniforms} from '../dist/lake.mjs';
import {lakeWalk,WATER,terrain,smooth} from '../dist/world.mjs';
import * as T from '../dist/vendor/three.module.min.js';
import {createLand} from '../dist/landscape.mjs';

test('lake-depth encoding preserves centimeters and filters across byte boundaries',()=>{
 for(let d=-8;d<=40;d+=.07){
  const [a,b]=encodeLakeDepth(d);assert.ok(Math.abs(decodeLakeDepth(a,b)-d)<.00037);
 }
 const step=48/65535,a=encodeLakeDepth(-8+255*step),b=encodeLakeDepth(-8+256*step);
 assert.ok(Math.abs(decodeLakeDepth((a[0]+b[0])/2,(a[1]+b[1])/2)-(-8+255.5*step))<1e-12);
 assert.equal(decodeLakeDepth(...encodeLakeDepth(-50)),-8);
 assert.equal(decodeLakeDepth(...encodeLakeDepth(99)),40);
});

test('bathymetry follows actual terrain from dry deck through shallows to open water',()=>{
 const atlas=makeLakeAtlas(shoreAtlas), basin=makeLakeAtlas(basinAtlas);
 assert.ok(atlas.bytes.length+basin.bytes.length<=655360);
 const end=lakeWalk().at(-1);
 const samples=[0,10,30,60,90,120].map(d=>{
  const x=end.x+d,z=end.z, exact=WATER-terrain(x,z);
  const depth=sampleLakeAtlas(atlas,x,z);
  assert.ok(Math.abs(exact-depth)<.025);
  assert.ok(Math.abs(exact-sampleLakeAtlas(basin,x,z))<.16);
  return depth;
 });
 assert.ok(samples[0]<-.8 && samples[1]>0 && samples[1]<.25 && samples.at(-1)>12);
 for(let i=1;i<samples.length;i++)assert.ok(samples[i]>samples[i-1]);
 const {basinDepth,coastDepth}=lakeUniforms();
 for(const ref of [basinDepth,coastDepth]){
  assert.equal(ref.value.image.width**2*4,ref.value.image.data.length);
  assert.equal(ref.value.generateMipmaps,false);
  ref.value.dispose();
 }
});

test('far basin depth follows the rendered shore without enlarging either texture',()=>{
 const scene=new T.Scene(), {groundSurface}=createLand(scene);
 const analytic=makeLakeAtlas(basinAtlas), fine=makeLakeAtlas(shoreAtlas);
 const {basinDepth,coastDepth}=lakeUniforms(groundSurface);
 const drawn={box:basinAtlas,bytes:basinDepth.value.image.data};
 assert.equal(drawn.bytes.byteLength,analytic.bytes.byteLength);
 assert.deepEqual(coastDepth.value.image.data,fine.bytes,'fine shoreline atlas must remain identical');
 // Deterministic survey straddling the actual mesh-water intersection.
 // Test the same normalized edge blend as the lake shader.
 let count=0,errors=[0,0],losses=[0,0],sign=[0,0];
 for(let x=-1500;x<1500;x+=3)for(let z=-1450;z<1450;z+=3){
  const real=WATER-groundSurface(x,z);
  if(Math.abs(real)>1.2)continue;
  const u=(x-shoreAtlas.x)/shoreAtlas.spanX,v=(z-shoreAtlas.z)/shoreAtlas.spanZ;
  const w=smooth(0,.094,Math.min(u,v,1-u,1-v));
  const near=sampleLakeAtlas(fine,x,z);
  count++;
  for(const [i,atlas] of [analytic,drawn].entries()){
   const depth=sampleLakeAtlas(atlas,x,z)*(1-w)+near*w;
   errors[i]+=Math.abs(depth-real);
   if(Math.sign(real)!==Math.sign(depth))sign[i]++;
   if(real>.15&&depth<0)losses[i]++;
  }
 }
 assert.ok(count>9500);
 assert.ok(errors[1]/count<.065&&errors[1]<errors[0]*.2);
 assert.ok(sign[1]<240&&sign[1]<sign[0]*.2);
 assert.ok(losses[1]<30&&losses[1]<losses[0]*.15);
 basinDepth.value.dispose();coastDepth.value.dispose();
});
