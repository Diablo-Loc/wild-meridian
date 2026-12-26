// Full native WebGL, same-camera same-hour A/B of the dawn probe only. Optional
// WM_ENERGY_FLOOR_DIST tests the new probe on a separate reviewed floor build.
// The alternate source is read-only. All test hooks exist on this local server.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const own=resolve('dist'),root=resolve(process.env.WM_ENERGY_FLOOR_DIST??own);
const out=process.env.WM_ENERGY_OUT,bin=process.env.WM_CHROMIUM,w=Number(process.env.WM_ENERGY_WIDTH)||640;
const server=createServer(async(req,res)=>{try{
 const p=new URL(req.url,'http://localhost').pathname,f=resolve(root,'.'+(p==='/'?'/index.html':p));
 if(!f.startsWith(root+sep))throw Error('outside');
 let data=await readFile(p==='/pass-skylight.mjs'?resolve(own,'pass-skylight.mjs'):f);
 if(p==='/pass-skylight.mjs')data=String(data).replace('bounce=dawnBounce(sy,mist)','bounce=globalThis.__wmBounce?dawnBounce(sy,mist):0');
 if(p==='/game.mjs'){
  const s=String(data);assert.equal(s.split('render.render(scene,cam)').length,2);
  data=s.replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false')
   .replace('render.render(scene,cam)',`if(!globalThis.__wmWarm||globalThis.__wmShot){render.render(scene,cam);globalThis.__wmWarm=true;if(globalThis.__wmShot){globalThis.__wmShot=false;globalThis.__wmImage={png:canvas.toDataURL('image/png'),calls:render.info.render.calls,tri:render.info.render.triangles,position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),hour,clock};}}`);
 }
 const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
 res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(data);
}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(bin?{executablePath:bin}:{}),args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']});
try{
 const page=await browser.newPage({viewport:{width:w,height:Math.round(w*9/16)},deviceScaleFactor:1}),errors=[];
 await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
 await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
 await page.route('**/woodland-botany.mjs',r=>r.abort()); // isolate the later optional botanical replacement
 await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
 await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid/i.test(m.text()))errors.push(m.text().slice(0,900));});
 const view=process.env.WM_ENERGY_VIEW??(root===own?'pass-feedback':'pass-293');
 await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&view='+view+'&graphics=balanced&worldTime=14',{timeout:90000,waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>{
  const d=document.querySelector('#game')?.dataset;
  return d?.qaPassSky==='ready'&&d.qaLivingFlora==='ready'&&d.qaRealFirState==='ready'&&d.qaFarBoughs==='ready'&&d.qaMidBoughs==='ready'&&d.qaFringeState==='ready'&&d.qaMatureSoilState==='ready'&&d.qaBoughs==='ready';
 },undefined,{timeout:100000});
 await page.waitForTimeout(1100);
 const cap=async(tag,enabled)=>{
  await page.evaluate(enabled=>{globalThis.__wmBounce=enabled;delete globalThis.__wmImage;globalThis.__wmShot=true;},enabled);
  await page.waitForFunction(()=>!!globalThis.__wmImage,undefined,{timeout:90000});
  const frame=await page.evaluate(()=>({...globalThis.__wmImage,d:{...document.querySelector('#game').dataset}}));
  const {png,...meta}=frame;console.log(tag,meta.calls,meta.tri,meta.hour,meta.clock);
  if(out){await writeFile(resolve(out,tag+'-'+view+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,tag+'-'+view+'.json'),JSON.stringify(meta,null,2));}
  return frame;
 };
 let before,after;
 for(let i=0;i<3;i++){before=await cap('before',false);after=await cap('after',true);if(before.calls===after.calls&&before.tri===after.tri)break;}
 assert.equal(before.calls,after.calls);assert.equal(before.tri,after.tri);assert.deepEqual(before.position,after.position);assert.deepEqual(before.quaternion,after.quaternion);assert.equal(before.hour,after.hour);assert.equal(before.clock,after.clock);assert.notEqual(before.png,after.png);assert.deepEqual(errors,[]);
 console.log('Passed same pose hour, draw calls, triangles; dawn probe produces a visible change.');
}finally{await browser.close();server.close();}
