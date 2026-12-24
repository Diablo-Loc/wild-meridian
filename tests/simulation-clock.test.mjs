import {test} from 'node:test';import assert from 'node:assert/strict';
import {simulationElapsed,advanceSimulation} from '../dist/simulation-clock.mjs';
import {drive} from '../dist/world.mjs';
test('slow renders advance in short bounded simulation steps without jumping after stall',()=>{
 let steps=[];assert.equal(advanceSimulation(10,x=>steps.push(x)),.6);assert.equal(steps.length,7);
 assert.ok(steps.every(x=>x>0&&x<=.09));assert.ok(Math.abs(steps.reduce((a,b)=>a+b,0)-.6)<1e-12);
 for(const n of [0,-1,NaN,Infinity])assert.equal(simulationElapsed(n),0);
 steps=[];advanceSimulation(1/60,x=>steps.push(x));assert.deepEqual(steps,[1/60]);
});
test('slow frame catch-up preserves bounded acceleration, braking and position integration',()=>{
 let v=0,dist=0;const gas=dt=>{v=drive(v,1,false,dt);dist+=v*dt};
 for(let i=0;i<2;i++)advanceSimulation(.6,gas);
 assert.ok(dist>3&&dist<6);assert.ok(Math.abs(v-8.04)<1e-8);
 advanceSimulation(.6,dt=>{v=drive(v,0,true,dt);});assert.equal(v,0);
});
