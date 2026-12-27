// One integration gate, not a replacement for the immutable historical
// shards. No capture uploads or FPS claims. The literal / request is never
// instrumented. In fixed scenes, hooks observe real assets and invoke the
// existing native terrain pixel/depth oracle.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname,dirname} from 'node:path';
import {stagePassFlora,textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
import {failurePaths,integratedRunMode,buildGateBridge,instrumentFixedSource,verifyPose,verifyPaired,verifyRequests} from './integrated-v62-gate.mjs';
const bin=process.env.WM_CHROMIUM;const {smoke}=integratedRunMode(process.argv.slice(2),process.env.GITHUB_ACTIONS==='true',!!bin);
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),root=resolve('dist');
const bridge=buildGateBridge(await readFile(new URL('./terrain-compatibility-qa.mjs',import.meta.url),'utf8'),textureProfileProbe);
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
let mode='literal',ledger=[],serverProblems=[];
const server=createServer(async(req,res)=>{const phase=mode,records=ledger;try{
 const u=new URL(req.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(!f.startsWith(root+sep))throw Error('path outside dist');
 if(phase==='fallback'&&failurePaths.includes(u.pathname)){records.push({path:u.pathname,status:404});res.writeHead(404);return res.end('Intentionally unavailable optional resource');}
 let body=await readFile(f);
 if(phase!=='literal')body=instrumentFixedSource(u.pathname,body,bridge);
 res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});records.push({path:u.pathname,status:200});res.end(body);
 }catch(e){if(e.code!=='ENOENT')serverProblems.push(String(e));res.writeHead(404);res.end();}
});
let browser;
const watch=(p,errors)=>{
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|invalid_operation|too many/i.test(m.text()))errors.push(m.text().slice(0,800));});
};
const wait=(p,fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:120000});
async function capability(p,cap){
 await p.addInitScript(cap=>{
  const proto=WebGL2RenderingContext.prototype,get=proto.getParameter;
  proto.getParameter=function(q){const n=get.call(this,q);
   if(q===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=n;return cap===16?Math.min(n,16):n;}
   if(cap===16&&q===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(n,32);return n;};
 },cap);
}
const hash=data=>createHash('sha256').update(data).digest('hex');
const poseMap={ground249:[-609.1,635,249,6+20/60,-.72],forest293:[-609.1,635,293,6.5,-.23],east114:[-606,635,114,6.35,.032],road003:[-606,635,3,6.35,.032]};
async function fixed(url,cap,fallback){
 mode=fallback?'fallback':'healthy';ledger=[];
 const p=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1}),errors=[];watch(p,errors);await capability(p,cap);
 try{
  // Same verified near → middle transition used by the original paired gates.
  const settle=await stagePassFlora(p);
  await p.goto(url+'/?qa=1&graphics=balanced&view=pass-ground-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});
  await settle();
  await wait(p,({cap,fallback})=>{const s=window.__wmJoinReady?.();return s?.renderer==='webgl'&&s.drawn==='webgl'&&s.ground&&s.humus==='ready'&&s.tree==='ready'&&s.plant==='ready'&&s.sward==='ready'&&s.sky==='ready'&&s.growth==='ready'&&s.bough==='ready'&&s.near==='ready'&&s.middle==='ready'&&s.hero==='ready'&&s.shoulder&&s.pines>0
   &&s.stand?.pine===(fallback?'fallback':'ready')&&s.d?.mode===(cap===16?'compatible':'full')&&s.d?.scan===(cap===16?'ready':'full')&&s.native>=32;},{cap,fallback});
  await settleTextureProfile(p);
  console.log('integrated assets genuinely ready',cap,mode,JSON.stringify(await p.evaluate(()=>window.__wmJoinReady())));
  await p.evaluate(()=>window.__wmFreeze());await wait(p,()=>window.__wmStopped===true);
  const warm=await p.evaluate(()=>window.__wmJoinWarmPine());
  assert.ok(warm.linked,'native near-pine program is linked in a real close-up');
  assert.ok(warm.needleURL?.endsWith(fallback?'/media/montane-stand/pine-near.webp':'/media/specimen-pine/shoots.webp'),'real material atlas');
  const results={};
  for(const label of fallback||smoke?['ground249','east114']:Object.keys(poseMap)){
   await p.evaluate(v=>window.__wmJoinPose(v),poseMap[label]);
   const row=await p.evaluate(()=>window.__wmJoinShot());row.hash=hash(Buffer.from(row.png.split(',')[1],'base64'));delete row.png;
   verifyPose(row,cap,fallback);
   if(label==='east114')assert.ok(row.visibleEast>0,'native east-facing draw contains actual R3 or fallback fir instances');
   results[label]=row;console.log('integrated native',cap,mode,label,JSON.stringify({depth:row.depth,mode:row.diag.mode,stand:row.stand.pine,trees:row.trees.length,herbs:row.herbs.length,draws:row.draws,tris:row.tris}));
  }
  verifyRequests(ledger,fallback);assert.deepEqual(errors,[]);assert.deepEqual(serverProblems,[]);return results;
 }finally{await p.close();}
}
async function literal(url){
 mode='literal';ledger=[];
 const p=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1}),errors=[];watch(p,errors);await capability(p,16);
 try{
  await p.goto(url+'/',{waitUntil:'domcontentloaded',timeout:120000});
  assert.equal(new URL(p.url()).search,'');
  await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:120000});
  await p.evaluate(async()=>{globalThis.wmHumState=(await import('/humus-floor.mjs')).humusState;});
  await wait(p,()=>document.querySelector('#game').dataset.renderer==='webgl'&&document.getElementById('intro').hidden&&globalThis.wmHumState()==='ready');
  const diag=async()=>{
   await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor();
   const d=JSON.parse(await p.locator('#terrainDiag').textContent());await p.locator('#close').click();
   assert.equal(d.api,'WebGL2');assert.equal(d.mode,'compatible');assert.equal(d.fragmentUnits,16);
   const html=await p.evaluate(()=>({build:document.documentElement.dataset.build,scene:document.documentElement.dataset.sceneBuild}));assert.equal(d.htmlBuild,html.build);assert.equal(d.sceneBuild,html.scene);
   assert.equal(d.scan,'ready');assert.ok(d.groups&&Object.values(d.groups).every(g=>!g||g.linked&&g.within&&g.samplers<=16));return d;
  };
  // The map diagnostics are an ordinary user-facing route, not a test flag.
  // Wait for the real compact scan instead of trying to force readiness.
  await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor();
  assert.equal(await p.locator('#quality').inputValue(),'auto');await p.locator('#quality').selectOption('1');
  await p.locator('#close').click();
  let d0;for(let i=0;i<12;i++){
   await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor();
   const q=JSON.parse(await p.locator('#terrainDiag').textContent());await p.locator('#close').click();
   if(q.api==='WebGL2'&&q.mode==='compatible'&&q.scan==='ready'){d0=q;break;}await p.waitForTimeout(750);
  }assert.ok(d0,'real terrain scan never became ready');
  assert.equal(await p.locator('#mode').textContent(),'Đi bộ');
  const distance=(a,b)=>Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z);
  const step=async(limit,delay=0)=>{
   await p.keyboard.down('KeyW');try{await wait(p,n=>parseInt(document.querySelector('#velocity').textContent)>n,limit);if(delay)await p.waitForTimeout(delay);}finally{await p.keyboard.up('KeyW');}
  };
  let foot=d0;for(let i=0;i<4&&distance(d0,foot)<1;i++){await step(0,400);foot=await diag();}
  assert.ok(distance(d0,foot)>=1,'literal W changed real walking coordinates');
  await p.keyboard.press('KeyE');await wait(p,()=>document.querySelector('#mode').textContent==='Lái xe');
  const initialCar=await diag();
  await step(6,850);
  await p.keyboard.down('Space');try{await wait(p,()=>document.querySelector('#velocity').textContent==='0 km/h');}finally{await p.keyboard.up('Space');}
  const stopped=await diag();assert.ok(distance(initialCar,stopped)>1,'literal vehicle travelled with W and stopped by Space');
  await p.keyboard.press('KeyC');await p.waitForFunction(()=>document.querySelector('#status').textContent==='Góc nhìn thứ nhất');
  await p.keyboard.press('KeyC');await p.waitForFunction(()=>document.querySelector('#status').textContent==='Góc nhìn thứ ba');
  await p.keyboard.press('KeyE');await wait(p,()=>document.querySelector('#mode').textContent==='Đi bộ');
  await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor();await p.locator('#close').click();
  assert.equal(await p.evaluate(()=>typeof window.__wmStand==='undefined'&&typeof window.__wmJoinShot==='undefined'),true,'literal / has no QA source hooks');
  assert.deepEqual(errors,[]);assert.deepEqual(serverProblems,[]);
  console.log('literal / verified real controls, map, motion',distance(d0,foot),distance(initialCar,stopped));
 }finally{await p.close();}
}
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 for(const cap of [16,32]){
  const candidate=await fixed(url,cap,false);if(smoke)continue;const fallback=await fixed(url,cap,true);
  for(const label of ['ground249','east114'])verifyPaired(candidate[label],fallback[label]);
 }
 if(smoke)console.log('SMOKE ONLY: two healthy 16/32 contexts and four native depth witnesses; no full gate result');
 else{await literal(url);
 console.log('PASS integrated v62 native cap16+cap32, actual optional fallbacks, literal controls');}
}finally{await browser?.close();await new Promise(r=>server.close(r));}
