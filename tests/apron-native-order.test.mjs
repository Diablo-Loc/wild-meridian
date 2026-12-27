import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {holdOriginalRefinement,createApronSchedule,verifyApronSchedule} from '../tools/apron-native-order.mjs';
const receipts=['/sward-worker.mjs','/media/alpine-sward/prato.webp','/media/alpine-sward/sward-scans.webp','/media/alpine-sward/erratics.bin','/media/alpine-sward/stone-color.webp','/media/alpine-sward/stone-normal.webp'].map(p=>[p,200]);
test('published reference source receives only temporary actual refine-activation delay, no modified geometry or anchor',()=>{
 const source=readFileSync('dist/pass-ground-realism.mjs','utf8'),staged=holdOriginalRefinement(source);
 assert.equal(staged.replace('globalThis.__wmApronDeferRefine===true||',''),source);
 const merged=readFileSync('tools/verge-ecotone-qa.mjs','utf8');
 assert.ok(merged.includes("mode==='literal'?actual"));assert.match(merged,/report.anchorOrder\[kind\]=verifyApronSchedule\(anchorOrder,events\)/);
 assert.match(merged,/await stageApronOrder\(page,anchorOrder\);await settle\(\)/);
 assert.match(merged,/assert.equal\(c.row.raw,a.row.raw/);
 assert.match(merged,/matched real visible meadow plant matrices/);
});
test('old valid order serves real worker before refine and adverse new modes hold worker until real ground state; receipts/order mandatory',async()=>{
 let time=0;
 for(const kind of ['baseline','candidate','asset404']){
  const s=createApronSchedule(kind,()=>++time);let delivered=false;
  const ready=s.requestWorker().then(()=>delivered=true);await s.waitWorker(20);await Promise.resolve();
  if(kind==='baseline'){assert.ok(delivered);s.note('old-native-index-before-refinement');s.note('release-original-refine');}
  else{assert.equal(delivered,false);s.note('refined-before-native-index');s.releaseWorker();}
  await ready;s.note('native-index-and-refinement-ready');const v=verifyApronSchedule(s,receipts);
  assert.deepEqual(v.receipts,receipts);assert.ok(v.events.every((e,i)=>i===0||e.at>v.events[i-1].at));assert.throws(()=>verifyApronSchedule(s,receipts.slice(1)),/real ready habitat receipt/);
 }
});
