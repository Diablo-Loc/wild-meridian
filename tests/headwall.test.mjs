import test from 'node:test';
import assert from 'node:assert/strict';
import {terrain,WATER,dolomiteColorWeight} from '../dist/world.mjs';

test('east ridge is a long crest with defined saddles and a talus apron',()=>{
 const crest=(z)=>Math.max(...Array.from({length:41},(_,i)=>terrain(1320+i*8,z)));
 const shelf=[-1040,-960,-880,-800].map(crest);
 assert.ok(Math.min(...shelf)>WATER+560);
 assert.ok(Math.max(...shelf)-Math.min(...shelf)<65);
 assert.ok(crest(-650)<Math.min(...shelf)-90);
 assert.ok(crest(-397)>crest(-650)+65);
 for(const z of [-1040,-800,-484]){
  assert.ok(terrain(1400,z)>terrain(1250,z)+130);
  assert.ok(terrain(1250,z)>terrain(1150,z)+95);
 }
});

test('the ridge leaves the bank fixed and is continuous at its authored bounds',()=>{
 for(const [x,z,height] of [
  [920,-800,31.05765439743324],[930,250,19.672459402856585],
  [900,-490,100.05148581116629],[900,300,17.763098571805617],
  [385,-40,7.954288631976624],[835,-310,35.0596441949436],
 ]) assert.ok(Math.abs(terrain(x,z)-height)<1e-8);
 for(const z of [-1480,-1040,-650,-311,0,655]){
  assert.ok(Math.abs(terrain(940.01,z)-terrain(939.99,z))<.08);
  assert.ok(Math.abs(terrain(1075.01,z)-terrain(1074.99,z))<.08);
 }
 for(const x of [965,1130,1400,1700])for(const z of [-1500,680])
  assert.ok(Math.abs(terrain(x,z+.01)-terrain(x,z-.01))<.08);
 assert.equal(dolomiteColorWeight(935,300,-900,2),0);
 assert.equal(dolomiteColorWeight(1350,WATER,-900,2),0);
 assert.ok(dolomiteColorWeight(1350,350,-900,1.9)>.4);
});
