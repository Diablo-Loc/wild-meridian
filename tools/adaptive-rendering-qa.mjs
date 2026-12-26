// Actual unmodified WebGL runtime and user-facing quality menu, not FPS
// claims from a CPU renderer. Same default adaptive controller as live.
import {createRequire} from 'node:module';import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';import {resolve,sep,extname,dirname} from 'node:path';import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),root=resolve('dist');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.bin':'application/octet-stream'};
const server=createServer(async(q,r)=>{try{const u=new URL(q.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+sep)||!(await stat(f)).isFile())throw Error('not found');if(f.endsWith('/vehicle-hero.mjs')){r.statusCode=404;r.end();return;}r.setHeader('Content-Type',types[extname(f)]??'application/octet-stream');r.end(await readFile(f));}catch{r.statusCode=404;r.end()}});
let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const bin=process.env.WM_CHROMIUM;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 const p=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid/i.test(m.text()))errors.push(m.text().slice(0,500));});
 const url='http://127.0.0.1:'+server.address().port;
 await p.goto(url+'/?qa=1&graphics=auto&view=pass-293',{waitUntil:'domcontentloaded',timeout:90000});
 await p.locator('#game[data-drawn="webgl"][data-qa-auto-quality="true"]').waitFor({timeout:120000});
 const snap=()=>p.evaluate(()=>{const d=document.querySelector('#game').dataset,c=document.querySelector('#world canvas'),gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return {drawn:d.drawn,draws:+d.drawCalls,tri:+d.drawTriangles,profile:d.qaGraphics,auto:d.qaAutoQuality,scale:+d.qaRenderScale,shadow:d.qaLocalShadow,canvas:[c.width,c.height],renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',menu:document.querySelector('#quality').value};});
 function checkAuto(a){assert.equal(a.drawn,'webgl');assert.ok(a.draws>0&&a.tri>100000);assert.equal(a.shadow,'false');assert.equal(a.profile,'1');assert.equal(a.auto,'true');assert.equal(a.menu,'auto');assert.ok([.55,.67,.8,1].includes(a.scale));assert.ok(Math.abs(a.canvas[0]-640*a.scale)<=1);assert.ok(Math.abs(a.canvas[1]-360*a.scale)<=1);}
 const first=await snap();checkAuto(first);console.log('Auto active',first);
 // Real menu override, followed by return to adaptive. No animation or
 // renderer monkeypatch; these checks exercise the user-visible controls.
 async function select(v){await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor({timeout:60000});await p.locator('#quality').selectOption(v);await p.locator('#close').click();}
 await select('1');await p.locator('#game[data-qa-auto-quality="false"][data-qa-graphics="1"]').waitFor({timeout:120000});const manual=await snap();assert.deepEqual(manual.canvas,[640,360]);assert.equal(manual.shadow,'false');assert.equal(manual.menu,'1');console.log('Manual balanced',manual);
 await select('auto');await p.locator('#game[data-qa-auto-quality="true"]').waitFor({timeout:120000});const restored=await snap();checkAuto(restored);console.log('Auto restored',restored);assert.deepEqual(errors,[]);
}finally{await browser?.close();await new Promise(r=>server.close(r));}
