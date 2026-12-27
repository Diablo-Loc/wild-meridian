import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createServer} from 'node:http';import {spawnSync} from 'node:child_process';
import {visualCheck} from '../dist/visual-check.mjs';import {roadX,spawn} from '../dist/world.mjs';import {canopySun} from '../dist/canopy-shade.mjs';import {woodlandStrength} from '../dist/woodland-shadow-raster.mjs';
import {replyHistoricalRoadSeat} from '../tools/historical-roadseat-isolation.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),prior='fa89f1f50788fa4ec671c62df5f7cacd6f10207c',get=p=>spawnSync('git',['show',prior+':'+p],{encoding:'utf8'});
test('genuine existing bay presets park the exact same SUV; fixed dawn correctly cannot satisfy positive woodland update, noon can',()=>{
 const actual=view=>{const p=visualCheck('?view='+view),parked=spawn(p.stop),z=parked.z+3,x=roadX(z)+1,yaw=Math.atan((roadX(z-5)-roadX(z))/5);return {hour:p.hour,car:[x,z,yaw],sun:canopySun(p.hour),strength:woodlandStrength(canopySun(p.hour)[1],0)};};
 const dawn=actual('bay-car'),noon=actual('bay-sign');assert.deepEqual(dawn.car,noon.car);assert.equal(dawn.hour,6.35);assert.equal(noon.hour,11.5);assert.ok(dawn.sun[1]<.12);assert.equal(dawn.strength,0);assert.ok(noon.strength>.0001);
 const woodland=read('dist/woodland-shade.mjs'),game=read('dist/game.mjs');assert.match(woodland,/if\(failed\|\|s<\.0001\)\{strength.value=0;desired=null;return;\}/);assert.match(game,/if\(active&&!dlg.open&&!fixedView\)\{advanceSimulation/);
 const qa=read('tools/road-tyre-seat-native.mjs'),fixture=read('tools/road-tyre-seat-fixture.mjs');
 for(const x of ['?qa=1&view=bay-sign&graphics=','s.woodland>0','first.observed.hour,11.5','worker.length>0&&worker.every(r=>r.code===200)','[[11.5,\'side\'],[6.35,\'oblique\']]','readiness.push','Actual V67 native readiness/capture failure','s.transfer===undefined','verifyLiteralRoute','const s=await stableBeauty'])assert.ok(qa.includes(x),x);
 for(const x of ['window.__wmSeatReadiness','window.__wmShadeWitness','window.__wmTextureProfile','dataset:{...game.dataset}'])assert.ok(fixture.includes(x),x);
 const earlier=get('tools/road-tyre-seat-native.mjs');if(earlier.status===0){
  const predicate=s=>s.slice(s.indexOf('await page.waitForFunction(({cap,profile,mode})'),s.indexOf('{timeout:240000});')+19);
  assert.equal(predicate(qa),predicate(earlier.stdout),'whole native readiness predicate and timeout are unchanged');
 }
});
test('actual headwall historical shared-context 404 does not alter legacy exact program or pixel assertions',async()=>{
 const done=[],server=createServer((q,r)=>{const [,k,...parts]=new URL(q.url,'http://localhost').pathname.split('/'),name=parts.join('/');if(k==='feature-context'&&replyHistoricalRoadSeat(r,name,'headwall-v50-exact',x=>done.push(x)))return;r.writeHead(200);r.end(q.url);});
 try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
  for(const [path,status] of [['/feature-context/road-tyre-seat.mjs',404],['/feature-context/game.mjs',200],['/new/road-tyre-seat.mjs',200],['/fallback/road-tyre-seat.mjs',200]]){const r=await fetch(url+path);assert.equal(r.status,status);await r.text();}
  assert.deepEqual(done,[{fixture:'headwall-v50-exact',path:'road-tyre-seat.mjs',status:404}]);
 }finally{await new Promise(r=>server.close(r));}
 const q=read('tools/headwall-survey-qa.mjs');assert.match(q,/if\(k==='feature-context'&&replyHistoricalRoadSeat/);assert.match(q,/headwallRoadSeatReceipts\.slice\(seatReceiptStart\)/);assert.match(q,/assert\.deepEqual\(signatures\(trial\)\.sort\(\),signatures\(reference\)\.sort\(\)/);assert.match(q,/assert\.deepEqual\(Buffer\.from\(trial\.raw/);
 const earlier=get('tools/headwall-survey-qa.mjs');if(earlier.status===0){const old=q.replace("import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';\n",'').replace('const headwallRoadSeatReceipts=[];\n','').replace(' const seatReceiptStart=headwallRoadSeatReceipts.length;\n','').replace(" assert.deepEqual(headwallRoadSeatReceipts.slice(seatReceiptStart),[{fixture:'headwall-v50-exact',path:'road-tyre-seat.mjs',status:404}],'actual optional later road-seat module HTTP 404 in the exact shared program comparison');\n",'').replace(/  if\(k==='feature-context'&&replyHistoricalRoadSeat\([\s\S]*?\}\)\)return;\n/,'');assert.equal(old,earlier.stdout);}
});
test('historical actual failure diagnostics preserve three flora predicates, waits, original request counters and strict colony pixel comparisons',()=>{
 const s=read('tools/settled-pass-flora.mjs'),c=read('tools/woodland-colonies-native-qa.mjs'),prev=get('tools/settled-pass-flora.mjs');
 if(prev.status===0){const predicates=x=>x.match(/await page\.waitForFunction\([^\n]+\);/g);assert.deepEqual(predicates(s),predicates(prev.stdout));}
 for(const x of ['statuses.push(r.status())','Actual pass flora readiness failure','requests:stages.map','finally{near.release();middle.release();}','assert.deepEqual(stages.map(s=>[s.held,s.ok]),[[1,1],[1,1]]'])assert.ok(s.includes(x),x);
 for(const x of ["if(!literal&&replyHistoricalRoadSeat","actual later road-seat source rollback receipt","literal game loads actual road-seat module","assert.ok(f.pix.equals(a.pix),m+' real 404 must return exact V64 '+n)"])assert.ok(c.includes(x),x);
 const runtime=spawnSync('git',['rev-parse','HEAD:dist'],{encoding:'utf8'});assert.equal(runtime.status,0);assert.equal(runtime.stdout.trim(),'7f7a8a3c0ba54b7d7e46303d658843bc75448e2a','QA-only R2 leaves production dist identical');
});
