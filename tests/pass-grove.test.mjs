import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roadX} from '../dist/world.mjs';
import {plantPassGrove,passGroveCover} from '../dist/pass-grove.mjs';

test('deterministic pass stands retain scenic road corridor, dry footing and separated crowns',()=>{
 const ground=()=>78,existing=[[roadX(615)-52,78,615,15,0,15]],rocks=[[roadX(555)-70,78,555,6]];
 const a=plantPassGrove(ground,existing,rocks),b=plantPassGrove(ground,existing,rocks);
 assert.deepEqual(a,b);assert.ok(a.length>=70&&a.length<=98);
 const left=a.filter(p=>p[0]<roadX(p[2])),right=a.filter(p=>p[0]>roadX(p[2]));
 assert.ok(left.length>55&&right.length>10&&right.length<=18);
 for(const [x,y,z,w,r,h] of a){
  const d=x-roadX(z);assert.ok(d<=-24||d>=145);
  assert.ok(z>=448&&z<=666&&Math.abs(y-77.96)<1e-8);
  assert.ok(h>=5.8&&h<=18.6&&w>=h&&r>=0&&r<2*Math.PI);
  assert.ok(passGroveCover(x,78,z)>.25);
  assert.ok(Math.hypot(x-existing[0][0],z-existing[0][2])>=Math.max(1.55,15*.16)+Math.max(1.65,w*.16)-1e-7);
  assert.ok(Math.hypot(x-rocks[0][0],z-rocks[0][2])>=6*.92+Math.max(1.65,w*.16)-1e-7);
 }
 for(let i=0;i<a.length;i++)for(let j=0;j<i;j++){
  const p=a[i],q=a[j];
  assert.ok(Math.hypot(p[0]-q[0],p[2]-q[2])>=Math.max(1.65,p[3]*.16)+Math.max(1.65,q[3]*.16)-1e-7);
 }
 for(let z=450;z<=670;z+=5)for(let d=-19;d<143;d+=3)assert.equal(passGroveCover(roadX(z)+d,78,z),0);
 assert.equal(plantPassGrove(()=>19.4).length,0);
});
