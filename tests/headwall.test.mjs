import * as T from '../dist/vendor/three.module.min.js';
import {applyHeadwallAlbedo,limestoneBands,gullySurface} from '../dist/headwall-material.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {terrain,WATER,dolomiteColorWeight,headwallGully,eastScarpRelief} from '../dist/world.mjs';

test('surveyed high ridge has fractured relief, real saddles, and a low wooded apron',()=>{
 const crest=z=>Math.max(...Array.from({length:121},(_,i)=>terrain(1270+i*5,z)));
 const northern=[-1290,-1160,-1060,-960,-860,-710].map(crest),central=[-760,-660,-560,-460,-360,-260,-160,-60,40,140,240].map(crest);
 assert.ok(Math.min(...northern)>350&&Math.max(...central)>650);
 assert.ok(Math.max(...northern)-Math.min(...northern)>115,'replaces the previous artificial flat shelf');
 assert.ok(Math.max(...central)-Math.min(...central)>160,'new measured slope and summit variations');
 for(const z of [-1040,-800,-484,0]){
  assert.ok(crest(z)>terrain(1110,z)+260);
  assert.ok(terrain(1110,z)<150,'keep the low woodland and bank');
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

test('tilted cliff bands create distinct highlights and seams without tinting unexposed ground',()=>{
 const a=new T.Color(0x888477),b=a.clone();
 applyHeadwallAlbedo(b,890,135,-310,1.4,0);
 assert.deepEqual(a.toArray(),b.toArray());
 const samples=Array.from({length:180},(_,i)=>{
  const y=160+i*2.4,w=dolomiteColorWeight(1310,y,-440,1.7),v=limestoneBands(1310,y,-440,1.7);
  return {v,color:applyHeadwallAlbedo(a.clone(),1310,y,-440,1.7,w).r};
 });
 assert.ok(samples.some(x=>x.v.cap>.9)&&samples.some(x=>x.v.shale>.9));
 const range=Math.max(...samples.map(x=>x.color))-Math.min(...samples.map(x=>x.color));
 assert.ok(range>.15&&range<.65);
 assert.ok(samples.every(({v,color},i)=>i===0||Math.abs(color-samples[i-1].color)<.075));
});

test('gully shading follows rendered headwall incisions without crossing the apron or ridge',()=>{
 for(const [x,z] of [[900,-700],[1730,-620],[1210,700]])assert.equal(headwallGully(x,z),0);
 assert.deepEqual(gullySurface(1260,65,-730,1.3),{slot:0,rim:0});
 let slots=0,rims=0,bare=0;
 for(let z=-1175;z<=415;z+=13)for(let x=1120;x<=1590;x+=13){
  const y=terrain(x,z),slope=Math.hypot(terrain(x+4,z)-y,terrain(x,z+4)-y)/4;
  const d=headwallGully(x,z),{slot,rim}=gullySurface(x,y,z,slope);
  assert.ok(d>=0&&d<=1&&slot>=0&&slot<=1&&rim>=0&&rim<=1);
  if(d<.001){bare++;assert.equal(slot+rim,0);}
  if(slot>.35){slots++;assert.ok(d>.29);}
  if(rim>.55){rims++;assert.ok(d>0&&d<.51);}
 }
 assert.ok(slots>90&&rims>90&&bare>800,JSON.stringify({slots,rims,bare}));
});

test('twin chutes leave crest, toe, and broad intervening benches intact',()=>{
 for(const z of [-1130,-943,-784,-608,-443,-260,-77,128,305])
  for(const u of [0,.15,.17,.982,1,1.25])assert.equal(eastScarpRelief(u,z),0);
 for(const z of [-1550,-1300,450,700])assert.equal(eastScarpRelief(.6,z),0);
 const main=eastScarpRelief(.6,-905);
 const tributary=eastScarpRelief(.6,-730);
 assert.ok(main < -46 && main > -60);
 assert.ok(tributary < -40 && tributary > main);
 assert.ok(eastScarpRelief(.6,-970)>19);
 assert.ok(eastScarpRelief(.6,-829)>5);
 for(const z of [-660,-610,-110,20,100,145])assert.equal(eastScarpRelief(.6,z),0);
 assert.ok(eastScarpRelief(.32,-835)>2); // low fan fades before the apron
 let grooves=0,flanks=0;
 for(let z=-1260;z<445;z+=4)for(let u=.16;u<=.984;u+=.019){
  const d=eastScarpRelief(u,z);
  assert.ok(d>-61&&d<32);
  assert.ok(Math.abs(eastScarpRelief(u,z+.005)-d)<.04);
  if(d<-25)grooves++;if(d>9)flanks++;
 }
 assert.ok(grooves>700&&flanks>700);
});
