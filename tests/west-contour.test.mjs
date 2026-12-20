import assert from 'node:assert/strict';
import {test} from 'node:test';
import {contourBounds,westContour} from '../dist/west-contour.mjs';
import {columns,rows,samples} from '../dist/west-contour-data.mjs';
import {WATER,lakeWalk,roadX,roadHeight,terrain} from '../dist/world.mjs';

test('reference-shaped terrain has broad positive and negative elevations with a dry floor',()=>{
 assert.equal(samples.length,columns*rows);
 assert.ok(samples.byteLength<2048);
 let low=Infinity,high=-Infinity,minAlongHill=Infinity,n=0;
 for(let x=-1680;x<=-475;x+=11)for(let z=-705;z<=525;z+=11){
  const d=Math.abs(x-roadX(z)),fill=80;
  const a=westContour(x,z,fill,d);
  const b=westContour(x,z,38,d);
  low=Math.min(low,a);high=Math.max(high,a);n+=Math.abs(a)>8;
  minAlongHill=Math.min(minAlongHill,38+b);
 }
 assert.ok(low<-25&&high>25&&low>=-63.0001&&high<=63.0001&&n>800);
 assert.ok(minAlongHill>=30&&30>WATER);
});

test('bounded terrain patch fades out before roads, lakeside and exterior',()=>{
 const {left,right,north,south}=contourBounds;
 for(const [x,z] of [[left,0],[right,0],[-765,north],[-765,south],[1480,0]]){
  assert.equal(westContour(x,z,80,220),0);
 }
 for(let z=-2000;z<=2000;z+=17){
  const rx=roadX(z);
  for(const dx of [-103,-24,0,24,103])assert.equal(westContour(rx+dx,z,100,Math.abs(dx)),0);
  assert.equal(terrain(rx,z),roadHeight(z));
 }
 for(const p of lakeWalk()){
  assert.equal(westContour(p.x,p.z,p.y,250),0);
  assert.equal(p.y,terrain(p.x,p.z));
 }
 for(const t of [1e-9,.1,1]){
  assert.ok(Math.abs(westContour(left+t,-85,90,500))<.01);
  assert.ok(Math.abs(westContour(right-t,-85,90,500))<.01);
 }
});
