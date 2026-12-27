import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {massifNativeTerrainReady} from '../tools/massif-terrain-ready.mjs';
test('massif native observer rejects missing, fallback, stale budget and independently unlinked road or terrain for both caps',()=>{
 const old=globalThis.wmMeta;try{
  for(const cap of [16,32]){
   const full=cap===32,name=full?'natural:forest_ground_04':'Terrain / compatible real scans';
   const good={api:'WebGL2',fragmentUnits:cap,mode:full?'full':'compatible',scan:full?'full':'ready',groups:{[name]:{linked:true,within:true,samplers:cap-1},Road:{linked:true,within:true,samplers:9}}};
   globalThis.wmMeta=()=>({terrain:good});assert.equal(massifNativeTerrainReady(cap),true);
   for(const mutate of [d=>delete d.groups[name],d=>delete d.groups.Road,d=>{d.scan='loading'},d=>{d.mode='photo-base'},d=>{d.fragmentUnits=64},d=>{d.groups[name].samplers=cap+1},d=>{d.groups[name].within=false},d=>{d.groups.Road.linked=false},d=>{d.groups.Road.samplers=0}]){
    const q=structuredClone(good);mutate(q);globalThis.wmMeta=()=>({terrain:q});assert.equal(massifNativeTerrainReady(cap),false);
   }
  }
 }finally{if(old===undefined)delete globalThis.wmMeta;else globalThis.wmMeta=old;}
});
test('massif fixture keeps actual linked budget, genuine 404 and production readiness before parking; records actual failing frames',()=>{
 const src=readFileSync(new URL('../tools/massif-stone-qa.mjs',import.meta.url),'utf8'),wf=readFileSync(new URL('../.github/workflows/webgl-probe.yml',import.meta.url),'utf8');
 assert.match(src,/waitForFunction\(massifNativeTerrainReady,cap/);assert.match(src,/await waitTerrain\(page,label\+' '\+view\);\s*const progress=await page.evaluate\(\(\)=>\{window.wmParked=true/);
 assert.match(src,/stats.terrainBefore\?\.\(cam\);render.render\(scene,cam\);stats.terrainAfter\?\.\(\)/);
 assert.match(src,/assert.ok\(actual\?\.linked&&actual.samplers>0&&actual.samplers<=f.cap/);
 assert.match(src,/mode==='module404'/);assert.match(src,/mode==='asset404'/);assert.match(src,/linked.json/);assert.match(wf,/native-massif-stone-/);assert.match(wf,/wm-massif-proof/);
});
