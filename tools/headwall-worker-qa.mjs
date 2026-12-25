// Real module worker startup. The shadow worker receives immutable ground
// from the main scene, and must never depend on asynchronous optional rock
// data. Before the synchronous core split, delaying that import lost both
// immediately posted messages until they were re-sent.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,dirname,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),root=resolve('dist');
let surveyRequests=0,browser;
const server=createServer(async(q,r)=>{try{
 const name=new URL(q.url,'http://localhost').pathname.slice(1);
 if(!name){r.setHeader('Content-Type','text/html');r.end('<html lang="vi"></html>');return;}
 if(name==='headwall-survey.mjs'){surveyRequests++;await new Promise(r=>setTimeout(r,800));r.statusCode=404;r.end();return;}
 const p=resolve(root,name);assert.ok(p.startsWith(root+sep));
 r.setHeader('Content-Type',extname(p)==='.mjs'?'text/javascript':'application/octet-stream');r.end(await readFile(p));
}catch{r.statusCode=404;r.end();}});
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const exe=process.env.WM_CHROMIUM;
 browser=exe?await pw.chromium.launch({executablePath:exe,env:{...process.env,LD_LIBRARY_PATH:dirname(exe)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage']}):await pw.firefox.launch({headless:false});
 const p=await browser.newPage();await p.goto('http://127.0.0.1:'+server.address().port+'/');
 const result=await p.evaluate(()=>new Promise((resolve,reject)=>{
  const worker=new Worker('/woodland-shadow-worker.mjs',{type:'module'});
  const stop=setTimeout(()=>{worker.terminate();reject(Error('worker dropped its first init/raster message'));},120000);
  worker.onerror=e=>{clearTimeout(stop);worker.terminate();reject(Error(e.message));};
  worker.onmessage=({data})=>{clearTimeout(stop);worker.terminate();resolve({length:data.pixels.length,nonzero:data.pixels.some(x=>x!==0),used:data.used});};
  const ground=new Float32Array(257*257*3);
  for(let j=0;j<257;j++)for(let i=0;i<257;i++)ground.set([-2420+i*4840/256,30,-2420+j*4840/256],(j*257+i)*3);
  // Post once, immediately, exactly as production createWoodlandShade.
  worker.postMessage({ground,trees:[],westernTrees:[]},[ground.buffer]);
  worker.postMessage({origin:[-80,-80],sun:[.2,.8,.2],casterRevision:0});
 }));
 assert.equal(surveyRequests,0,'shadow worker must not fetch optional inner rock');
 assert.deepEqual(result,{length:65536,nonzero:false,used:0});
 console.log('Real worker receives first init+raster exactly once; optional dependency not fetched, 65,536 receiver texels PASS');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
