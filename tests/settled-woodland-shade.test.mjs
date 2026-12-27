import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {observeWoodlandShade,settleWoodlandShade,stableBeauty} from '../tools/settled-woodland-shade.mjs';

test('observation-only woodland gate registers the genuine applied asynchronous field and never changes material or worker results',async()=>{
 const source=readFileSync('dist/woodland-shade.mjs','utf8'),obs=observeWoodlandShade(source),start=obs.indexOf(' window.__wmShadeWitness='),end=obs.indexOf(' function install(){');
 assert.equal(obs.slice(0,start)+obs.slice(end),source);assert.match(obs.slice(start,end),/installed,failed,updates,pending:!!inFlight/);
 assert.throws(()=>observeWoodlandShade(source+' function install(){'),/Expected|strictly equal|1 \!== 2/);
 let calls=0,opts;const state={failed:false,pending:false,settled:true,installed:true,updates:3};
 const page={waitForFunction:async(fn,expect,o)=>{assert.equal(expect,true);opts=o;calls++;},evaluate:async()=>state};
 assert.deepEqual(await settleWoodlandShade(page,{installed:true}),state);assert.equal(calls,1);assert.equal(opts.timeout,90000);
 state.pending=true;await assert.rejects(settleWoodlandShade(page,{installed:true}));
});
test('native frame stabilization requires three consecutive exact draws, never a previous best match',async()=>{
 let calls=0,frames=['old','new','old','new','new','new'];
 assert.equal(await stableBeauty(async()=>frames[calls++],{same:(a,b)=>a===b}), 'new');assert.equal(calls,6);
 calls=0;await assert.rejects(stableBeauty(async()=>String(calls++),{same:(a,b)=>a===b,attempts:5}),/did not settle/);assert.equal(calls,5);
});
test('current V64 gate keeps original exact rollback, exact east and per-group sampler checks while legacy toggle keeps exact original image',()=>{
 const read=n=>readFileSync('tools/'+n+'.mjs','utf8');const v=read('verge-ecotone-qa'),g=read('pass-ground-realism-qa'),s=read('sward-qa');
 assert.match(v,/settleWoodlandShade\(page,\{installed:true\}\)/);assert.match(v,/assert.equal\(c.row.raw,a.row.raw/);assert.match(v,/assert.deepEqual\(f.row.programs,a.row.programs/);assert.match(v,/assert.equal\(report.comparisons.east114.changed,0/);
 assert.match(g,/assert.equal\(hash\(restored.png\),hash\(before.png\)/);assert.match(g,/\['\/verge-ecotone.mjs','\/layered-aerial.mjs'\].includes\(p\)/);
 assert.match(s,/s.compiled===false/);assert.match(s,/s.log.includes\('wmDriverFailureWitness'\)/);assert.match(s,/const v=actual.call\(this,program,what\)/);
});
