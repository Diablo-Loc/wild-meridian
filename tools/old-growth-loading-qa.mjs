// Actual cold-start/load witness. Normal 3D game code, no fixed view, no
// synthetic key handlers. One intentionally held optional module request
// proves gameplay does not wait until new art has downloaded or timed out.
import {createServer} from 'node:http';import {createRequire} from 'node:module';import {resolve,dirname,sep,extname} from 'node:path';import {mkdtemp,readFile,mkdir,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
const pub='2eaa1ac676f01cb8f96a8754071fe240597234bc',temp=await mkdtemp(resolve(tmpdir(),'wm-cold-')),base=resolve(temp,'dist'),root=resolve('dist'),out=process.env.WM_GROWTH_OUT,bin=process.env.WM_CHROMIUM,pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',pub],{timeout:45000});
assert.equal(execFileSync('git',['rev-parse',pub+':dist'],{encoding:'utf8'}).trim(),'c86ee94ed22427563c616008f4f046d802ef5da9');
execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',pub,'dist'],{maxBuffer:80*1024*1024})});
const hook=`
window.__coldState=()=>({at:performance.now(),drawn:game.dataset.renderer,interactive:!document.getElementById('start').disabled,active,mode,x:p.x,z:p.z,stand:stats?.montaneState??'idle',wood:stats?.matureForestState??'legacy',trunks:stats?.montaneCounts?.reduce((a,b)=>a+b,0)??0,frame:render?.info?.render?.frame??-1,draws:render?.info?.render?.calls??0});
window.__coldEvents=[];let key=null;
function coldSample(){const s=window.__coldState(),k=[s.drawn,s.interactive,s.active,s.stand,s.wood,s.trunks>0,s.draws>0].join('|');if(k!==key){key=k;window.__coldEvents.push(s);}}
coldSample();setInterval(coldSample,100);
`;
const faults=new Map();
const server=createServer(async(q,r)=>{try{const [,kind,...parts]=new URL(q.url,'http://localhost').pathname.split('/'),dir=kind==='base'?base:root,n=parts.join('/')||'index.html',file=resolve(dir,n);assert.ok(file.startsWith(dir+sep));const plan=faults.get(kind);if(plan&&n===plan.name){plan.seen++;await plan.held;r.statusCode=404;r.setHeader('Cache-Control','no-store');r.once('finish',()=>{plan.sent++;plan.ack();});r.end('not found');return;}let data=await readFile(file);if(n==='game.mjs')data=String(data)+hook;r.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png'})[extname(file)]||'application/octet-stream');r.setHeader('Cache-Control','no-store');r.end(data);}catch{r.statusCode=404;r.end();}});
let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
 const records=[];
 for(const kind of process.argv.slice(2).length?process.argv.slice(2):['base','candidate','held','held-art']){
  const p=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1}),errors=[];let release,ack,client404=0;const faultFile=kind==='held-art'?'/media/old-growth/fir-bark.webp':'/old-growth.mjs',fault=kind.startsWith('held');
  const held=new Promise(r=>release=r),sent=new Promise(r=>ack=r),plan={name:faultFile.slice(1),seen:0,sent:0,held,ack};if(fault)faults.set(kind,plan);p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.url().endsWith(faultFile)&&r.status()===404)client404++;});
  await p.addInitScript(()=>{const a=WebGL2RenderingContext.prototype,k=a.getParameter;a.getParameter=function(t){const n=k.call(this,t);return t===this.MAX_TEXTURE_IMAGE_UNITS?16:t===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS?32:n;};});
  try{
   const url='http://127.0.0.1:'+server.address().port+'/'+kind+'/';
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:150000});await p.locator('#start').click({timeout:150000});
   const start=await p.evaluate(()=>window.__coldState());assert.ok(start.active&&start.mode==='walk'&&start.drawn==='webgl');
   await p.keyboard.down('KeyW');try{await p.waitForFunction(s=>{const a=window.__coldState();return a.draws>0&&Math.hypot(a.x-s.x,a.z-s.z)>.45;},start,{timeout:90000});}finally{await p.keyboard.up('KeyW');}
   const moved=await p.evaluate(()=>window.__coldState());assert.ok(Math.hypot(moved.x-start.x,moved.z-start.z)>.45);
   if(fault){assert.equal(plan.seen,1);assert.equal(plan.sent,0);assert.notEqual(moved.wood,'ready');if(kind==='held-art')assert.equal(moved.wood,'loading','real movement while the optional texture is still loading');release();let timer;try{await Promise.race([sent,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('no actual HTTP 404 response')),25000))]);}finally{clearTimeout(timer);}}
   await p.waitForFunction(kind=>{const s=window.__coldState();return s.stand==='ready'&&s.trunks>0&&(kind==='candidate'?s.wood==='ready':kind==='held'?s.wood==='disabled':kind==='held-art'?s.wood==='fallback':true);},kind,{timeout:150000});
   const record=await p.evaluate(()=>({events:window.__coldEvents,settled:window.__coldState(),assets:performance.getEntriesByType('resource').filter(o=>/\/old-growth(?:[./])/.test(new URL(o.name).pathname)).map(o=>({file:new URL(o.name).pathname.split('/').at(-1),start:+o.startTime.toFixed(1),end:+o.responseEnd.toFixed(1),bytes:o.encodedBodySize})),nav:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd}));
   assert.deepEqual(errors,[]);if(fault)assert.equal(plan.sent,1);records.push({kind,start,moved,...record,walkDistance:Math.hypot(moved.x-start.x,moved.z-start.z),seen:plan.seen,response404:plan.sent,client404});console.log('actual cold start',JSON.stringify(records.at(-1)));if(out){await mkdir(out,{recursive:true});await writeFile(resolve(out,'cold-'+kind+'.json'),JSON.stringify(records.at(-1),null,2));}
  }finally{release();await p.close();}
 }
 if(out){await mkdir(out,{recursive:true});await writeFile(resolve(out,'cold-start.json'),JSON.stringify(records,null,2));}
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true});}
