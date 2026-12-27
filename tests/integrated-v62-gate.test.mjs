import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {textureProfileProbe} from '../tools/settled-pass-flora.mjs';
import {failurePaths,healthyPaths,legacyPinePaths,verifyPose,verifyBayPose,verifyPaired,verifyRequests,integratedRunMode,buildGateBridge,instrumentFixedSource} from '../tools/integrated-v62-gate.mjs';
test('integration observer transforms the exact shipped source with unique markers and preserves JS syntax',async()=>{
 const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
 const oracle=await read('tools/terrain-compatibility-qa.mjs'),bridge=buildGateBridge(oracle,textureProfileProbe);
 for(const p of ['game.mjs','montane-stand.mjs','east-pass-apron.mjs']){
  const s=await read('dist/'+p),transformed=instrumentFixedSource('/'+p,s,bridge);
  assert.notEqual(s,transformed);
  const parse=spawnSync(process.execPath,['--input-type=module','--check'],{input:transformed,encoding:'utf8'});
  assert.equal(parse.status,0,parse.stderr);
 }
 const terrain=await read('dist/terrain-compatibility.mjs');
 assert.equal(instrumentFixedSource('/terrain-compatibility.mjs',terrain,bridge),terrain);
 const game=await read('dist/game.mjs');
 assert.throws(()=>instrumentFixedSource('/game.mjs',game.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){'),bridge),/marker/);
 assert.throws(()=>buildGateBridge(oracle.replace('const hook=`','const changed=`'),textureProfileProbe),/original oracle/);
 const wf=await read('.github/workflows/webgl-probe.yml');assert.match(wf,/phase: \[[^\]]*, integrated-v62\]/);assert.match(wf,/elif \[ "\$WM_BROWSER_PHASE" = integrated-v62 \]; then\n\s+xvfb-run -a node tools\/integrated-v62-qa\.mjs/);
});
function result(cap=16,fallback=false){
 const p={linked:true,samplers:11,name:'terrain'};
 return {diag:{api:'WebGL2',fragmentUnits:cap,mode:cap===16?'compatible':'full',scan:cap===16?'ready':'full'},
  native:32,depth:{missing:0,depthLeaks:0,alphaMin:255,oracleCovered:2500},programs:[[p],[p]],materials:[{linked:true,feature:!fallback,registered:!fallback}],
  stand:{pine:fallback?'fallback':'ready',state:'ready',growth:'ready',bough:'ready',count:3,faces:fallback?500:400,instances:[1,2,3],wood:true,linked:true,needleURL:fallback?'/media/montane-stand/pine-near.webp':'/media/specimen-pine/shoots.webp'},
  trees:Array.from({length:69},(_,i)=>i+(fallback?0:2)),herbs:Array(1230).fill(4),draws:4,tris:100000,fullAlpha:255,fullColors:40,camera:[1,2,3,4],geometry:{vertices:100},hash:fallback?'offline':'healthy'};
}
test('integrated assertion gates reject missing assets, fabricated readiness, coverage leaks & unmatched pairs',()=>{
 for(const cap of [16,32]){
  const a=result(cap),b=result(cap,true);verifyPose(a,cap,false);verifyPose(b,cap,true);verifyPaired(a,b);
  for(const mutate of [r=>r.fullAlpha=0,r=>r.fullColors=1,r=>r.depth.missing=1,r=>r.depth.depthLeaks=1,r=>r.depth.alphaMin=254,r=>r.depth.oracleCovered=1,r=>r.programs[0][0].linked=false,r=>r.programs[0][0].samplers=cap+1,r=>r.native=15,r=>r.diag.mode='photo-base',r=>r.materials[0].feature=false,r=>r.stand.needleURL='/another.webp',r=>r.stand.pine='fallback',r=>r.stand.linked=false,r=>r.stand.count=0]){
   const bad=structuredClone(a);mutate(bad);assert.throws(()=>verifyPose(bad,cap,false));
  }
  for(const mutate of [r=>r.camera[0]=0,r=>r.geometry.vertices=1,r=>r.stand.instances=[0],r=>r.stand.faces=399,r=>r.trees=a.trees,r=>r.herbs[3]=5,r=>r.hash=a.hash]){
   const bad=structuredClone(b);mutate(bad);assert.throws(()=>verifyPaired(a,bad));
  }
 }
 const http=(path,status)=>({path,status});const healthy=healthyPaths.map(x=>http(x,200)),failed=[...failurePaths.map(x=>http(x,404)),...legacyPinePaths.map(x=>http(x,200))];
 verifyRequests(healthy,false);verifyRequests(failed,true);
 assert.throws(()=>verifyRequests(healthy.slice(1),false));assert.throws(()=>verifyRequests(failed.slice(1),true));assert.throws(()=>verifyRequests([...failed,http(failurePaths[0],200)],true));assert.throws(()=>verifyRequests([...healthy,http(legacyPinePaths[0],200)],false));
});

test('local smoke / alternate browser cannot be used for a hosted pass',()=>{
 assert.deepEqual(integratedRunMode([],true,false),{smoke:false,localChromium:false});
 assert.deepEqual(integratedRunMode(['--smoke'],false,true),{smoke:true,localChromium:true});
 assert.throws(()=>integratedRunMode(['--smoke'],true,false));assert.throws(()=>integratedRunMode([],true,true));assert.throws(()=>integratedRunMode(['--skip-fallback'],false,false));
});

test('bay-east is one exact far pose with native empty pass cohorts; every other scene/depth/material check remains live',()=>{
 const a=result(),c=[-308,80,-85,0,0,0,1,6.35,78];
 Object.assign(a,{camera:c});Object.assign(a.stand,{count:0,instances:[]});
 const inv=['fir-mid','fir-near','pine-mid','pine-near'].map(n=>({name:'Montane '+n,count:0,visible:false,faces:99}));
 const sward={visible:[0,0,0]},east=[['Alpine sward / actual layer',false,9,'']];
 verifyBayPose(a,16,inv,sward,east);
 assert.throws(()=>verifyPose(a,16,false),/actual near-pine instance/);
 for(const mutate of [r=>r.camera[0]=-606,r=>r.camera[2]=635,r=>r.stand.count=1,r=>r.stand.instances=[1],r=>r.stand.faces=0,r=>r.stand.wood=false,r=>r.stand.linked=false,r=>r.stand.needleURL='/bad.webp',r=>r.depth.missing=1,r=>r.depth.depthLeaks=1,r=>r.fullAlpha=254,r=>r.programs[0][0].samplers=17,r=>r.trees=[],r=>r.herbs=[]]){
  const b=structuredClone(a);mutate(b);assert.throws(()=>verifyBayPose(b,16,inv,sward,east));
 }
 for(const mutate of [rows=>rows.pop(),rows=>rows[0].count=1,rows=>rows[1].visible=true,rows=>rows[2].faces=0]){
  const bad=structuredClone(inv);mutate(bad);assert.throws(()=>verifyBayPose(a,16,bad,sward,east));
 }
 assert.throws(()=>verifyBayPose(a,16,inv,{visible:[1]},east));
 assert.throws(()=>verifyBayPose(a,16,inv,{visible:[]},east));
 assert.throws(()=>verifyBayPose(a,16,inv,sward,[['Alpine sward / actual layer',true,9,'']]));
});
