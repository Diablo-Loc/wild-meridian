// Actual unmodified WebGL runtime and user-facing quality menu, not FPS
// claims from a CPU renderer. Same default adaptive controller as live.
import {createRequire} from 'node:module';import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';import {resolve,sep,extname,dirname} from 'node:path';import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),root=resolve('dist');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.bin':'application/octet-stream'};
const server=createServer(async(q,r)=>{try{const u=new URL(q.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+sep)||!(await stat(f)).isFile())throw Error('not found');r.setHeader('Content-Type',types[extname(f)]??'application/octet-stream');r.end(await readFile(f));}catch{r.statusCode=404;r.end()}});
let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const bin=process.env.WM_CHROMIUM;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 const url='http://127.0.0.1:'+server.address().port;
 // The optional inner-bedrock decision is awaited before a player can
 // enter the world. Delay the real dependency, then simulate a missing
 // module; the same literal player URL must remain usable with v50 terrain.
 // Also release a delayed successful request: v51 must never initialize
 // with an old heightfield then change it under the player.
 for(const missing of [false,true]){
  const p=await browser.newPage({viewport:{width:480,height:270}}),errors=[];let seen,release;
  p.on('pageerror',e=>errors.push(e.message));
  const requested=new Promise(r=>seen=r),held=new Promise(r=>release=r);
  await p.route('**/headwall-survey.mjs',async r=>{seen();await held;if(missing)await r.abort();else await r.continue();});
  try{
   await p.goto(url+'/',{waitUntil:'commit',timeout:120000});
   const b=p.locator('#start');await b.waitFor({timeout:120000});await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('Missing headwall request was not observed')),120000).unref())]);
   assert.equal(await b.isDisabled(),true);assert.equal(await b.getAttribute('aria-busy'),'true');
   release();
   const start=p.getByRole('button',{name:'Bắt đầu khám phá'});
   await start.waitFor({timeout:150000});assert.equal(await start.isDisabled(),false);
   assert.equal(await p.evaluate(async()=> (await import('/headwall-feature.mjs')).headwallSurveyEnabled),!missing);
   await start.click({timeout:120000});
   assert.equal(await p.locator('#intro').isHidden(),true);
   await p.keyboard.down('w');await p.waitForFunction(()=>parseInt(document.getElementById('velocity').textContent)>0,undefined,{timeout:120000});await p.keyboard.up('w');
   assert.deepEqual(errors,[]);
   console.log('Delayed optional headwall',missing?'missing':'available','-> Start stays disabled until decision, actual literal / walking PASS');
  }finally{release();await p.close();}
 }
 // An entry file fetch failure is visible and recoverable via a real reload.
 {const p=await browser.newPage();let attempts=0;await p.route('**/game.mjs',r=>++attempts===1?r.abort():r.continue());await p.goto(url+'/',{waitUntil:'domcontentloaded'});
  const retry=p.getByRole('button',{name:'Tải lại trò chơi'});await retry.waitFor({timeout:30000});assert.equal(await retry.isDisabled(),false);await retry.click();await p.getByRole('button',{name:'Bắt đầu khám phá'}).waitFor({timeout:90000});assert.ok(attempts>=2);await p.close();console.log('Failed module fetch -> visible retry -> recovered real start PASS');}
 for(const available2d of [true,false]){
  const page=await browser.newPage({viewport:{width:480,height:270}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let release;const held=new Promise(r=>{release=r;});
  await page.route('**/game.mjs',async r=>{await held;await r.continue();});await page.addInitScript(can2d=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(t.toLowerCase().includes('webgl')||!can2d&&t==='2d')return null;return orig.call(this,t,...args);};},available2d);
  await page.goto(url+'/',{waitUntil:'commit'});const b=page.locator('#start');await b.waitFor();assert.equal(await b.isDisabled(),true);assert.match(await b.textContent(),/Đang tải/);release();
  if(available2d){
   await page.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:90000});await page.waitForFunction(()=>document.getElementById('game').dataset.renderer==='canvas'&&document.getElementById('intro').hidden);assert.match(await page.locator('#renderInfo').textContent(),/Canvas/);
   await page.keyboard.down('w');await page.waitForFunction(()=>parseInt(document.getElementById('velocity').textContent)>0);await page.keyboard.up('w');console.log('WebGL unavailable -> playable Canvas2D; enabled start, visible walking speed PASS');
  }else{await page.getByRole('button',{name:'Không có bộ dựng hình'}).waitFor({timeout:90000});assert.equal(await b.isDisabled(),true);assert.equal(await b.getAttribute('aria-busy'),null);assert.match(await page.locator('#intro p').textContent(),/Canvas 2D/);for(const key of ['w','e','c','m','h'])await page.keyboard.press(key);assert.equal(await page.locator('#intro').isVisible(),true);assert.equal(await page.locator('#live').isVisible(),false);assert.equal(await page.locator('#journal').evaluate(d=>d.open),false);assert.equal(await page.locator('#menuBtn').isDisabled(),true);console.log('No graphics API -> explicit unsupported message retained after W/E/C/M/H; no blank play, hidden error or map exception PASS');}
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
