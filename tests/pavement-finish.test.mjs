import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roadGeometry,roadSkinHeight} from '../dist/road.mjs';
import {roadX,roadHeight,WATER,HALF,terrain} from '../dist/world.mjs';
import {jointProfile,gravelPoint,drainSections,drainageGeometry} from '../dist/pavement-finish.mjs';
test('sealed joints are local and staggered',()=>{
 assert.ok(jointProfile(378.4,0)<.001);
 assert.ok(jointProfile(378.4,2)>.03);
 assert.ok(jointProfile(400,0)>10);
});
test('shoulder drainage stays on exact road triangles',()=>{
 const positions=roadGeometry().attributes.position;
 for(const z of [330,332.1,379.7,451.9])for(const d of [-5.36,-5.15,-5.04]){
  const seg=Math.floor((z+HALF)/5),t=(z+HALF)/5-seg,s=(d+5.48)/1.44,i=seg*36;
  const A=Array.from({length:3},(_,k)=>positions.array[(i)*3+k]),B=Array.from({length:3},(_,k)=>positions.array[(i+1)*3+k]),C=Array.from({length:3},(_,k)=>positions.array[(i+2)*3+k]),D=Array.from({length:3},(_,k)=>positions.array[(i+3)*3+k]);
  const expected=A.map((_,k)=>s+t<=1?A[k]+s*(B[k]-A[k])+t*(C[k]-A[k]):D[k]+(1-s)*(C[k]-D[k])+(1-t)*(B[k]-D[k]));
  const actual=gravelPoint(z,d);
  for(let k=0;k<3;k++)assert.ok(Math.abs(actual[k]-expected[k])<.00012);
  assert.ok(Math.abs(actual[0]-roadX(z))>4.8);
 }
});
test('stone gutter geometry is bounded and avoids shoreline',()=>{
 const sections=drainSections(terrain),geo=drainageGeometry(sections);
 assert.ok(sections.length>=2&&sections.length<=4);
 assert.equal(drainSections(()=>WATER).length,0);
 assert.ok(geo.attributes.position.count>0);
 assert.ok(geo.attributes.position.count/3<6500);
 assert.ok(geo.attributes.position.array.every(Number.isFinite));
 assert.equal(geo.attributes.position.count,geo.attributes.color.count);
});
