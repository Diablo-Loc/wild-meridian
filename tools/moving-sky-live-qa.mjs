// Actual live main game, default Auto graph configuration. Only a read-only
// test-server telemetry hook is appended after the real renderer call.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve,dirname,sep,extname} from 'node:path';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),bin=process.env.WM_CHROMIUM;
const server=createServer(async(req,res)=>{try{
 const p=new URL(req.url,'http://localhost').pathname,f=resolve(root,'.'+(p==='/'?'/index.html':p));if(!f.startsWith(root+sep))throw Error('outside');
 let data=await readFile(f);
 if(p==='/game.mjs'){
  const s=String(data),mark='render.render(scene,cam)';assert.equal(s.split(mark).length,2);
  data=s.replace(mark,mark+`;{const dome=scene.children.find(o=>o.renderOrder===-20&&o.material?.uniforms?.skyDrift),g=render.getContext();window.__liveMovingSky={state:scene.userData.movingSky,clock,hour,mode,first,active,speed,floor:stats.passGroundActive,flora:stats.livingFloraState,trees:stats.montaneState,player:[p.x,p.z],car:[car.x,car.z],view:cam.quaternion.toArray(),camera:cam.position.toArray(),drift:dome?.material.uniforms.skyDrift.value.toArray(),draw:render.info.render.calls,tris:render.info.render.triangles,webgl:!!g&&!g.isContextLost()};}`);
 }
 res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.bin':'application/octet-stream'})[extname(f)]||'application/octet-stream');res.end(data);
}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage','--renderer-process-limit=1','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
try{
 const page=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid/i.test(m.text()))errors.push(m.text().slice(0,1000));});
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:100000,waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:100000});
 const read=()=>page.evaluate(()=>({...window.__liveMovingSky}));
 const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:100000});
 await wait(()=>{const s=window.__liveMovingSky;return s?.state==='ready'&&s.active&&s.webgl&&s.draw>0&&s.tris>0&&s.floor&&s.flora==='ready'&&s.trees==='ready';});
 const start=await read();assert.equal(await page.locator('#quality').inputValue(),'auto');
 await wait(s=>window.__liveMovingSky.clock>s.clock+2.5,start);
 const still=await read();assert.deepEqual(start.player,still.player);assert.deepEqual(start.camera,still.camera);assert.deepEqual(start.view,still.view);assert.ok(Math.hypot(...start.drift.map((x,i)=>x-still.drift[i]))>.005);
 console.log('Live stationary Auto WebGL: clock',start.clock,'→',still.clock,'player',still.player,'cloud drift',start.drift,'→',still.drift);
 await page.keyboard.press('e');await wait(()=>window.__liveMovingSky.mode==='drive');const car=await read();
 await page.keyboard.down('w');try{await wait(car=>Math.hypot(...window.__liveMovingSky.car.map((x,i)=>x-car[i]))>3,car.car);}finally{await page.keyboard.up('w');}
 await page.keyboard.down('Space');try{await wait(()=>Math.abs(window.__liveMovingSky.speed)<.1);}finally{await page.keyboard.up('Space');}
 const brake=await read();await page.keyboard.press('e');await wait(()=>window.__liveMovingSky.mode==='walk');const p0=await read();
 await page.keyboard.down('w');try{await wait(p0=>Math.hypot(...window.__liveMovingSky.player.map((x,i)=>x-p0[i]))>1,p0.player);}finally{await page.keyboard.up('w');}
 const p1=await read();await page.keyboard.press('c');await wait(before=>window.__liveMovingSky.first!==before,p1.first);
 await page.keyboard.press('m');await page.locator('#journal[open]').waitFor();await page.locator('#skySelect').selectOption('3');await page.locator('#close').click();
 await wait(()=>window.__liveMovingSky.hour>22&&window.__liveMovingSky.webgl);
 await page.keyboard.press('m');await page.locator('#journal[open]').waitFor();await page.locator('#skySelect').selectOption('0');await page.locator('#close').click();await wait(()=>window.__liveMovingSky.hour<8&&window.__liveMovingSky.webgl);
 const restored=await read();assert.equal(restored.state,'ready');assert.deepEqual(errors,[]);
 console.log('Live controls: drive',Math.hypot(...car.car.map((x,i)=>x-brake.car[i])),'m, brake',brake.speed,'walk',Math.hypot(...p0.player.map((x,i)=>x-p1.player[i])),'m; camera, journal and night/dawn selector PASS.');
}finally{await browser.close();server.close();}
