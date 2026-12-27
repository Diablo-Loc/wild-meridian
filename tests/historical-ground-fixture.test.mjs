import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historicalGroundOptional,isolateHistoricalGround} from '../tools/historical-ground-fixture.mjs';
test('only the two later optional material and lighting resources are rejected with genuine HTTP 404 in matching historical tests',async()=>{
 assert.deepEqual(historicalGroundOptional,['pedon-floor.mjs','sky-transport.mjs']);
 const rows=[];await isolateHistoricalGround({route:async(predicate,fulfill)=>{rows.push({predicate,fulfill});}});
 assert.equal(rows.length,2);
 for(const [i,{predicate,fulfill}] of rows.entries()){
  for(const mode of ['base','new','fallback','fallback-asset','']){const u=new URL('http://localhost/'+(mode?mode+'/':'')+historicalGroundOptional[i]);assert.equal(predicate(u),true);}
  for(const unrelated of ['humus-floor.mjs','pass-skylight.mjs','woodland-botany.mjs','terrain-specializer.mjs','terrain-compatibility.mjs','old-growth.mjs','media/humus/moss-albedo.webp','game.mjs'])assert.equal(predicate(new URL('http://localhost/'+unrelated)),false);
  let reply;await fulfill({fulfill:async r=>{reply=r;}});assert.equal(reply.status,404);
 }
 const read=n=>readFileSync(new URL('../tools/'+n+'.mjs',import.meta.url),'utf8');
 assert.match(read('terrain-compatibility-qa'),/if\(kind==='full'\)await isolateHistoricalGround\(p\)/);
 assert.match(read('terrain-specializer-qa'),/await isolateHistoricalGround\(p\)/);
 assert.match(read('woodland-botany-qa'),/await isolateHistoricalGround\(p\)/);
 assert.doesNotMatch(read('integrated-v62-qa'),/historical-ground-fixture|isolateHistoricalGround/);
});
