import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../tools/verge-ecotone-qa.mjs',import.meta.url),'utf8');
test('native pinned order scope adds only actual isolated-cap16 east114 baseline + true404; all existing scopes otherwise identical',()=>{
 const predicate=source.match(/const witness=([^\n;]+);/);assert.ok(predicate);
 const evalScope=new Function('full','cap','kind','name','return '+predicate[1]);
 const poses=['ridgeDawn','ridgeNoon','ridgeDusk','ridgeNight','ground249','forest293','forest311','east114','anyOtherPose'];
 const changed=[];
 for(const full of [true,false])for(const cap of [16,32])for(const kind of ['baseline','candidate','asset404','literal','other'])for(const name of poses){
  const original=full&&cap===16&&(kind==='baseline'||kind==='asset404');
  const extra=!full&&cap===16&&name==='east114'&&(kind==='baseline'||kind==='asset404');
  const actual=evalScope(full,cap,kind,name);assert.equal(actual,original||extra);
  if(actual!==original)changed.push([full,cap,kind,name]);
 }
 assert.deepEqual(changed,[[false,16,'baseline','east114'],[false,16,'asset404','east114']]);
 for(const literal of ['nativeOrderReplayAllowed(prior.orderDetails,detail)','verifyPinnedNativeReplay(prior.orderDetails,replayDetails)','assert.ok(replayRGBA.equals(prior.raw)','true scan404 renders original image','natural-draws.json.gz','pinned-native-order.rgba.gz','orderWitness.naturalComparison','matched real visible meadow plant matrices'])assert.ok(source.includes(literal));
});
test('legacy fixture proves actual V65 colony module HTTP404; uninstrumented literal game remains independent',()=>{
 assert.match(source,/later='\/woodland-colonies.mjs'/);
 assert.match(source,/mode!=='literal'&&p===later\)\{record\(404\);res.writeHead\(404\);/);
 assert.match(source,/assert\.deepEqual\(receipts\(later\),kind==='baseline'\?\[\]:\[404\]/);
 assert.match(source,/report\.receipts\[kind\]=events\.filter\(x=>\[asset,mod,later,\.\.\.upgrade\]/);
 assert.match(source,/mode==='literal'\?actual/);
});
