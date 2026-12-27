import test from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {once} from 'node:events';import {readFileSync} from 'node:fs';
import {replyOldGrowthV64Module} from '../tools/old-growth-v64-isolation.mjs';
test('the real HTTP V57 historical witness cannot load unrelated V64 enhancements, but the old-growth engine and its input assets remain available',async()=>{
 const receipts=[],server=createServer((q,r)=>{const [,kind,...parts]=new URL(q.url,'http://localhost').pathname.split('/');if(replyOldGrowthV64Module(r,parts.join('/'),(name,status)=>receipts.push({kind,name,status})))return;r.writeHead(200);r.end('fixture resource');});
 try{
  server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
  const names=['verge-ecotone.mjs','vehicle-coachwork.mjs','layered-aerial.mjs'];
  for(const kind of ['base','new','fallback'])for(const name of [...names,'old-growth.mjs','pedon-floor.mjs','sky-transport.mjs','pass-ground-realism.mjs','vehicle-hero.mjs','media/old-growth/fir-bark.webp','other/verge-ecotone.mjs']){
   const r=await fetch(base+'/'+kind+'/'+name);assert.equal(r.status,names.includes(name)?404:200);await r.arrayBuffer();
  }
  assert.deepEqual(receipts,['base','new','fallback'].flatMap(kind=>names.map(name=>({kind,name,status:404}))));
 }finally{await new Promise(r=>server.close(r));}
});
test('only old-growth comparison fixture isolates independent V64 arrivals, retaining the exact preceding native assertions',()=>{
 const read=n=>readFileSync(new URL('../tools/'+n+'.mjs',import.meta.url),'utf8'),s=read('old-growth-qa');
 assert.match(s,/if\(replyOldGrowthV64Module\(/);
 assert.match(s,/assert.ok\(A.equals\(B\),'real 404 must reproduce exact v57 RGBA'\)/);
 assert.match(s,/assert.deepEqual\(f.plan,frames.base.plan/);
 assert.match(s,/old-growth\/fir-bark\.webp/);
 assert.match(s,/view==='pass-293'\|\|view==='pass-bole-pine'/);
 for(const n of ['verge-ecotone-qa','vehicle-coachwork-qa','layered-aerial-rig','integrated-v63-qa','integrated-v62-qa'])assert.doesNotMatch(read(n),/replyOldGrowthV64Module|old-growth-v64-isolation/);
});
