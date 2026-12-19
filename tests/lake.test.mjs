import {test} from 'node:test';
import assert from 'node:assert/strict';
import {basinAtlas,shoreAtlas,encodeLakeDepth,decodeLakeDepth,makeLakeAtlas,sampleLakeAtlas,lakeUniforms} from '../dist/lake.mjs';
import {lakeWalk,WATER,terrain} from '../dist/world.mjs';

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
