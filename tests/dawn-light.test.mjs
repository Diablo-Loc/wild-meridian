import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dawnSkyFill} from '../dist/dawn-light.mjs';

test('morning fill lifts the bay but leaves noon, sunset and stars unchanged',()=>{
 const at=(hour,mist=0)=>{
  const phase=(hour-6)*Math.PI/12;
  return dawnSkyFill(Math.sin(phase),Math.cos(phase),mist);
 };
 assert.ok(at(6.35)>.6);
 for(const hour of [0,4.5,5.9,8,12,17.65,18,23]) assert.equal(at(hour),0);
 assert.ok(at(6.35,1)>0&&at(6.35,1)<at(6.35)*.6);
 let peak=0,delta=0,last=0;
 for(let min=0;min<1440;min++){
  const gain=at(min/60);
  peak=Math.max(peak,gain);delta=Math.max(delta,Math.abs(gain-last));last=gain;
 }
 assert.ok(peak>=.65&&peak<=.68,'bounded brightness');
 assert.ok(delta<.06,'no hard time thresholds');
});
