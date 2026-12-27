import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {forestEdgeHttpEpisode} from '../tools/forest-edge-http-witness.mjs';

const target='/forest-edge-ecology.mjs',source='export const realFeature = true;';

async function withServer(mode,run,{missing=false}={}){
 const witness=forestEdgeHttpEpisode(mode);let reads=0;
 const server=createServer(async(req,res)=>{
  try{
   const handled=await witness.respond(new URL(req.url,'http://localhost').pathname,res,()=>{reads++;
    if(missing)throw Object.assign(Error('not found'),{code:'ENOENT'});
    return Buffer.from(source);
   });
   if(!handled)res.writeHead(200).end('unrelated');
  }catch(e){res.writeHead(500).end(String(e));}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const fetchPath=async path=>{const r=await fetch('http://127.0.0.1:'+server.address().port+path);
  return {status:r.status,body:await r.text(),cache:r.headers.get('cache-control')};
 };
 try{await run({witness,fetchPath,reads:()=>reads});}
 finally{await new Promise(resolve=>server.close(resolve));}
}
test('a genuine module HTTP 404 in the legacy episode; healthy serves exactly the source bytes',async()=>{
 await withServer('base',async({witness,fetchPath,reads})=>{
  const r=await fetchPath(target);assert.equal(r.status,404);assert.equal(r.cache,'no-store');assert.equal(reads(),0);
  witness.assertResult();
 });
 await withServer('new',async({witness,fetchPath,reads})=>{
  const r=await fetchPath(target);assert.equal(r.status,200);assert.equal(r.body,source);assert.equal(r.cache,'no-store');assert.equal(reads(),1);
  witness.assertResult();
 });
});
test('absence, unrelated HTTP request, duplicate HTTP 404 and missing healthy source cannot pass the proof',async()=>{
 await withServer('base',async({witness,fetchPath,reads})=>{
  assert.throws(()=>witness.assertResult(),/one genuine R3/);
  assert.equal((await fetchPath('/other.mjs')).status,200);
  assert.throws(()=>witness.assertResult(),/one genuine R3/);
  assert.equal((await fetchPath(target)).status,404);witness.assertResult();
  assert.equal((await fetchPath(target)).status,404);
  assert.throws(()=>witness.assertResult(),/one genuine R3/);assert.equal(reads(),0);
 });
 await withServer('new',async({witness,fetchPath})=>{
  assert.equal((await fetchPath(target)).status,404);
  assert.throws(()=>witness.assertResult(),/one genuine R3/);
 },{missing:true});
 assert.throws(()=>forestEdgeHttpEpisode('unknown'),/unknown R3/);
});
