import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WATER} from '../dist/world.mjs';
import {valleyAirStrength,valleyAirSample} from '../dist/valley-air.mjs';

test('dawn-only perspective preserves near light, night, noon and sunset',()=>{
 assert.ok(valleyAirStrength(6.35)>.98);
 for(const h of [0,4.5,11.5,17.6,22])assert.equal(valleyAirStrength(h),0);
 assert.ok(valleyAirStrength(6.35,1)<.31);
 assert.equal(valleyAirSample(125,WATER,1,1).amount,0);
 assert.equal(valleyAirSample(2800,WATER,1,0).amount,0);
 const a=[150,400,800,1300,2000].map(d=>valleyAirSample(d,WATER,0,1).amount);
 assert.ok(a.every((v,i)=>!i||v>a[i-1]));
 assert.ok(a.at(-1)<=.18);
});
test('dawn air is thinner above the valley and gently warmer towards the sun',()=>{
 const base=valleyAirSample(1350,50,0,1);
 const peak=valleyAirSample(1350,700,0,1),sun=valleyAirSample(1350,50,1,1);
 assert.ok(peak.amount<base.amount*.55);
 assert.ok(valleyAirSample(1350,WATER,0,1).amount<base.amount*.84);
 assert.equal(base.amount,sun.amount);
 assert.ok(sun.color[0]>base.color[0]&&sun.color[2]<base.color[2]);
});
