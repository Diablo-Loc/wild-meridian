import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {replyHistoricalPassResource} from '../tools/historical-pass-scenery.mjs';

test('legacy fixture serves genuine 404 for only the independent v63 scenery, on both comparison sides', async () => {
  const server=createServer((req,res)=>{
    const [,side,...parts]=new URL(req.url,'http://localhost').pathname.split('/');
    if(replyHistoricalPassResource(res,parts.join('/'),{stillCanopy:side!=='ground-toggle'}))return;
    res.writeHead(200);res.end('original-resource');
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  try{
    const base='http://127.0.0.1:'+server.address().port;
    for(const side of ['base','new','fallback','fallback-asset','ground-toggle']){
      for(const name of ['forest-relics.mjs','crown-breeze.mjs','stand-strata.mjs','pass-ground-realism.mjs','woodland-botany.mjs','terrain-specializer.mjs','needle-clusters.mjs','media/forest-relics/floor.webp','unrelated/forest-relics.mjs']){
        const blocked=name==='forest-relics.mjs'||name==='crown-breeze.mjs'&&side!=='ground-toggle';
        const r=await fetch(base+'/'+side+'/'+name);assert.equal(r.status,blocked?404:200,side+'/'+name);await r.arrayBuffer();
      }
    }
  }finally{await new Promise(r=>server.close(r));}
});

test('fixture is scoped to four historical whole-scene oracles, never the integrated or current feature paths',()=>{
  const script=n=>readFileSync(new URL('../tools/'+n+'-qa.mjs',import.meta.url),'utf8');
  for(const n of ['terrain-specializer','woodland-botany','needle-clusters','pass-ground-realism'])assert.match(script(n),/if\(replyHistoricalPassResource\(/);
  for(const n of ['integrated-v63','forest-relics','crown-breeze','stand-strata-visual','static-land-native','integrated-v62','terrain-compat-controls'])assert.doesNotMatch(script(n),/historical-pass-scenery|replyHistoricalPassResource/);
});
