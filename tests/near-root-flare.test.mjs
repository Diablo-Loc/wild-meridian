import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearRootFlare} from '../dist/near-root-flare.mjs';
import {spruceGeometry} from '../dist/forest.mjs';

test('rounded integrated collar is continuous, buried, tapered and deterministic',()=>{
 for(const seed of [72,7201,14330,7261])for(const mature of [false,true]){
  const g=nearRootFlare(seed,mature);
  assert.deepEqual(g,nearRootFlare(seed,mature));
  assert.equal(g.position.length/9,168);
  assert.equal(g.position.length,g.normal.length);
  assert.equal(g.uv.length*3,g.position.length*2);
  const byY=new Map();
  for(let i=0;i<g.position.length;i+=3){
   const [x,y,z]=g.position.slice(i,i+3),n=g.normal.slice(i,i+3);
   assert.ok(Number.isFinite(x+y+z)&&Math.abs(Math.hypot(...n)-1)<1e-6);
   assert.ok(Math.hypot(x,z)<.065,'exposed root spike');
   if(!byY.has(y))byY.set(y,[]);
   byY.get(y).push(Math.hypot(x,z));
  }
  assert.equal(byY.size,8);
  assert.ok(Math.min(...byY.keys())<=-.07);
  assert.ok(Math.max(...byY.keys())>=1);
  assert.ok(Math.max(...byY.get(.003))>Math.max(...byY.get(.105))*1.25);
  assert.ok(Math.max(...byY.get(1.01))<.008);
  // All faces point outward and share the smooth normal convention.
  for(let i=0;i<g.position.length;i+=9){
   const a=g.position.slice(i,i+3),b=g.position.slice(i+3,i+6),c=g.position.slice(i+6,i+9);
   const u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
   const f=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   assert.ok(f.reduce((sum,x,j)=>sum+x*g.normal[i+j],0)>0);
  }
  const bark=spruceGeometry(0,seed,mature).bark;
  assert.ok(bark.attributes.position.count/3<=168+174);
  assert.ok(bark.attributes.normal.array.slice(0,g.normal.length).every((n,i)=>Math.abs(n-g.normal[i])<1e-6));
 }
 assert.notDeepEqual(nearRootFlare(72),nearRootFlare(7201));
});
