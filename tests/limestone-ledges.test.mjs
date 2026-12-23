import {test} from 'node:test';
import assert from 'node:assert/strict';
import {limestonePlanting,ledgeGeometry,screeField} from '../dist/limestone-ledges.mjs';
import {roadX,WATER,LAKE_WALK_Z} from '../dist/world.mjs';
test('limestone beds are deterministic, vary in size and leave road/water/shore clear',()=>{
 const ground=()=>WATER+20,a=limestonePlanting(ground),b=limestonePlanting(ground);
 assert.deepEqual(a,b);assert.ok(a.length>60&&a.length<=294);
 assert.ok(a.filter(t=>t[7]<2).length>20);
 assert.deepEqual(limestonePlanting(()=>WATER),[]);
 for(const [x,y,z,w,,h,,k] of a){
  assert.ok(y>WATER&&Math.abs(x-roadX(z))>=10+w*1.35);
  if(x>roadX(z))assert.ok(z<=525&&Math.abs(z-LAKE_WALK_Z)>=50);
  assert.ok(h>0&&k>=0&&k<=2);
 }
 const [x,y,z]=a[0];assert.ok(limestonePlanting(ground,[[x,y,z,18]]).every(t=>Math.hypot(t[0]-x,t[2]-z)>=3.06));
});
test('broken ledge geometry includes buried heels and exterior face normals',()=>{
 for(let k=0;k<3;k++){
  const g=ledgeGeometry(906,k),p=g.attributes.position,n=g.attributes.normal;
  assert.equal(p.count,n.count);assert.equal(g.attributes.uv.count,p.count);
  assert.ok(p.count/3<=100);g.computeBoundingBox();assert.ok(g.boundingBox.min.y<-.55);
  assert.ok(g.boundingBox.max.y>.55);
  let outward=0,side=0;
  for(let i=0;i<p.count;i+=3){if(Math.abs(n.getY(i))>.8)continue;side++;if(p.getX(i)*n.getX(i)+p.getZ(i)*n.getZ(i)>0)outward++;}
  assert.ok(outward/side>.70);
 }
});

test('scree mask only surrounds the planted ledges, excluding pavement and water',()=>{
 const z=600,x=roadX(z)-25,y=WATER+20,plants=[[x,y,z,4,0,2,1,0]];
 const f=screeField(()=>y,plants,64);assert.ok(f.mask.some(v=>v>100));
 assert.ok(f.mask.some(v=>v===0));assert.equal(screeField(()=>WATER,plants,64).mask.some(v=>v>0),false);
 assert.equal(screeField(()=>y,[],64),null);
 const [left,bottom,w,d]=f.bounds;
 for(let j=0;j<64;j++)for(let i=0;i<64;i++)if(Math.abs(left+(i+.5)*w/64-roadX(bottom+(j+.5)*d/64))<10)assert.equal(f.mask[j*64+i],0);
});
