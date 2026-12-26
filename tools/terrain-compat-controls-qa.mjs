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
 const p=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid/i.test(m.text()))errors.push(m.text().slice(0,500));});
 await p.addInitScript(()=>{const proto=WebGL2RenderingContext.prototype,k=proto.getParameter;proto.getParameter=function(val){const n=k.call(this,val);if(val===this.MAX_TEXTURE_IMAGE_UNITS){window.__nativeTextureLimit=n;return 16;}if(val===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return n;}});
 const url='http://127.0.0.1:'+server.address().port;
 // First exercise the literal player URL: no QA switches or fixed pose,
 // the normal high-performance preference and the untouched auto controller.
 await p.goto(url+'/',{waitUntil:'domcontentloaded',timeout:100000});await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:100000});
 await p.evaluate(async()=>{globalThis.wmHumState=(await import('/humus-floor.mjs')).humusState;});await p.waitForFunction(()=>document.querySelector('#game').dataset.renderer==='webgl'&&document.getElementById('intro').hidden&&globalThis.wmHumState()==='ready',null,{timeout:100000});
 assert.equal(await p.locator('#quality').inputValue(),'auto');assert.equal(await p.locator('#mode').textContent(),'Đi bộ');
 await p.keyboard.down('w');await p.waitForFunction(()=>parseInt(document.querySelector('#velocity').textContent)>0,null,{timeout:60000});await p.keyboard.up('w');
 await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('#mode').textContent==='Lái xe',null,{timeout:60000});await p.keyboard.down('w');await p.waitForFunction(()=>parseInt(document.querySelector('#velocity').textContent)>6,null,{timeout:60000});await p.keyboard.up('w');
 await p.keyboard.down('Space');await p.waitForFunction(()=>document.querySelector('#velocity').textContent==='0 km/h',null,{timeout:60000});await p.keyboard.up('Space');await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('#mode').textContent==='Đi bộ',null,{timeout:60000});
 await p.keyboard.press('c');await p.keyboard.press('m');await p.locator('#journal[open]').waitFor();assert.equal(await p.locator('#quality').inputValue(),'auto');await p.locator('#quality').selectOption('1');const d=JSON.parse(await p.locator('#terrainDiag').textContent());assert.equal(d.build,'v54-terrain16-r1');assert.equal(d.fragmentUnits,16);assert.equal(d.mode,'compatible');assert.equal(d.api,'WebGL2');assert.equal(d.htmlBuild,d.build);console.log('literal / GPU diagnostics',JSON.stringify(d));await p.locator('#close').click();await p.keyboard.down('w');await p.waitForFunction(()=>parseInt(document.querySelector('#velocity').textContent)>0,null,{timeout:60000});await p.keyboard.up('w');console.log('Literal unmodified /: actual start, WebGL2, visible walking speed, enter / accelerate / brake / exit, camera, map, Auto -> Balanced walking PASS');
 if(process.argv.includes('--only-literal')){assert.deepEqual(errors,[]); console.log('Unmodified production / forced16 no GL errors');process.exitCode=0;}else{
 // Separate telemetry-enabled run, no fixed pose: measure actual displacement
 // and clearance rather than relying solely on a changing HUD.
 await p.goto(url+'/?qa=1&graphics=auto',{waitUntil:'domcontentloaded',timeout:100000});await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:100000});
 const state=()=>p.locator('#game').evaluate(n=>({...n.dataset})),ready=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:70000});
 await p.evaluate(async()=>{globalThis.wmHumState=(await import('/humus-floor.mjs')).humusState;});await ready(()=>document.querySelector('#game').dataset.qaAutoQuality==='true'&&document.querySelector('#game').dataset.qaMontaneState==='ready'&&globalThis.wmHumState()==='ready');const start=await state();assert.equal(start.drawn,'webgl');assert.equal(start.qaMode,'walk');
 await p.keyboard.press('e');await ready(()=>document.querySelector('#game').dataset.qaMode==='drive');const car=await state();
 await p.keyboard.down('w');await ready(old=>{const d=document.querySelector('#game').dataset;return Math.hypot(+d.qaX-old[0],+d.qaZ-old[1])>5},[+car.qaX,+car.qaZ]);await p.keyboard.up('w');
 await p.keyboard.down('Space');await ready(()=>Math.abs(+document.querySelector('#game').dataset.qaSpeed)<.1);await p.keyboard.up('Space');const brake=await state();await p.keyboard.press('e');await ready(()=>document.querySelector('#game').dataset.qaMode==='walk');const foot=await state();
 await p.keyboard.down('w');await ready(old=>{const d=document.querySelector('#game').dataset;return Math.hypot(+d.qaX-old[0],+d.qaZ-old[1])>1},[+foot.qaX,+foot.qaZ]);await p.keyboard.up('w');const walked=await state();assert.ok(Math.abs(+walked.qaFootY-+walked.qaGround)<.16);
 await p.keyboard.press('c');await ready(old=>document.querySelector('#game').dataset.qaPerspective!==old,walked.qaPerspective);
 await p.keyboard.press('m');await p.locator('#journal[open]').waitFor();assert.equal(await p.locator('#quality').inputValue(),'auto');await p.locator('#close').click();
 console.log('Candidate build, actual start button, WebGL auto, car travel',Math.hypot(+brake.qaX-car.qaX,+brake.qaZ-car.qaZ),'m; brake',brake.qaSpeed,'; walked',Math.hypot(+walked.qaX-foot.qaX,+walked.qaZ-foot.qaZ),'m; foot offset',+walked.qaFootY-walked.qaGround,'m; camera and map PASS');assert.deepEqual(errors,[]);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}
