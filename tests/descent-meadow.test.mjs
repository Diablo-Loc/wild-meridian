import {test} from 'node:test';
import assert from 'node:assert/strict';
import {descentMeadowWeights,gradeDescentMeadow,descentTussocks} from '../dist/descent-meadow.mjs';
import {WATER,roadX,terrain} from '../dist/world.mjs';
import * as T from '../dist/vendor/three.module.min.js';

test('meadow material stays clear of the road and shore, with smooth bounds on both banks',()=>{
 const z=280,road=roadX(z),onBank=(x,dz=z)=>descentMeadowWeights(x,Math.max(WATER+14,terrain(x,dz)),dz,.43);
 for(const off of [-200,-8,0,8,122,150])assert.equal(onBank(road+off),null);
 for(const off of [-36,42])assert.ok(onBank(road+off).strength>.55);
 assert.equal(onBank(roadX(-101)-25,-101),null);
 assert.equal(onBank(roadX(470)-25,470),null);
 assert.equal(descentMeadowWeights(road-40,WATER+3,z,.3),null);
 for(const off of [-197,-9,9,120])assert.ok((onBank(road+off)?.strength??0)<.025);
});

test('runoff and dry patches vary without changing other materials or height',()=>{
 const out={wet:0,dry:0,scree:0,total:0},palette=[0x8d9258,0x596c48,0xc4ae79,0xa59580].map(x=>new T.Color(x)),tmp=new T.Color();
 for(let z=95;z<=429;z+=7)for(let off=-162;off<=104;off+=6){
  const x=roadX(z)+off,y=terrain(x,z),s=Math.hypot(terrain(x+4,z)-y,terrain(x,z+4)-y)/4;
  const base=new T.Color(0x999662),first=base.clone(),w=descentMeadowWeights(x,y,z,s);
  gradeDescentMeadow(base,w,...palette,tmp);
  if(!w){assert.deepEqual(base,first);continue;}
  out.total++;if(w.runoff>.42)out.wet++;if(w.dry>.35)out.dry++;if(w.scree>.023)out.scree++;
  assert.ok([base.r,base.g,base.b,w.runoff,w.dry,w.scree,w.strength].every(c=>Number.isFinite(c)&&c>=0&&c<=1));
 }
 for(const k of ['wet','dry','scree'])assert.ok(out[k]>12,JSON.stringify(out));
 assert.ok(out.total>470&&out.total<2100,JSON.stringify(out));
});

test('descent tussocks cover both shoulders without crowding lane or stones',()=>{
 const stones=[[-468,0,355,3.1],[-494,0,361,4.2]],ground=(x,z)=>terrain(x,z);
 const tufts=descentTussocks(ground,stones);
 assert.deepEqual(tufts,descentTussocks(ground,stones));
 assert.ok(tufts.length>160&&tufts.length<=242);
 const sides=[0,0],groups=new Set();
 for(const [x,y,z,width,,height] of tufts){
  const off=x-roadX(z);sides[off<0?0:1]++;
  assert.ok(Math.abs(off)>=8.4);
  assert.ok(width>=1.3&&height>=1.12);
  assert.ok(z>=257&&z<=381);
  assert.equal(y,ground(x,z)-.035);
  assert.ok(stones.every(([sx,,sz,r])=>Math.hypot(x-sx,z-sz)>=r+.65));
  groups.add(Math.floor(z/10));
 }
 assert.ok(sides.every(n=>n>70)&&groups.size>=8);
});
