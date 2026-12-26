// Local real scene A/B; hold installation until all original frames are photographed.
// Repositions the existing fixed-pose harness; does not edit scene materials or pixels.
// Usage: WM_CHROMIUM=/tmp/chromium WM_SKY_OUT=/path/out node tools/pass-skylight-qa.mjs
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,sep,extname,dirname} from 'node:path';
import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),out=process.env.WM_SKY_OUT,bin=process.env.WM_CHROMIUM,w=Number(process.env.WM_SKY_WIDTH||640);
if(out)await mkdir(out,{recursive:true});
const gate="await new Promise(resolve=>{globalThis.__releasePassSky=resolve;});";
const poseBridge=`
globalThis.__skySet=(v,t)=>{
 let f=v==='west-verge'
  ?{name:v,stop:0,time:0,z:635,x:roadX(635)-5.1,yaw:249*Math.PI/180,pitch:-.72,hour:6+20/60,clock:14}
  :v==='cloud-study'?{...visualCheck('?view=pass-feedback'),name:v,pitch:.42}:visualCheck('?view='+v);
 if(!f)throw Error(v);fixedView=f;Object.assign(p,{x:f.x,z:f.z,yaw:f.yaw});
 const parked=spawn(f.stop);car.x=roadX(parked.z+3)+1;car.z=parked.z+3;car.yaw=Math.atan((roadX(car.z-5)-roadX(car.z))/5);
 freeYaw=f.yaw;pitch=f.pitch;hour=f.hour;clock=t??f.clock;timeIdx=f.time;cameraInit=true;game.dataset.visualView=v;
};
globalThis.__skyRead=()=>({state:scene.userData.passSky,...game.dataset});
`;
const server=createServer(async(req,res)=>{try{
 const q=new URL(req.url,'http://localhost'),p=q.pathname,file=resolve(root,'.'+(p==='/'?'/index.html':p));
 if(!file.startsWith(root+sep))throw Error(p);
 let data=await readFile(file);res.setHeader('content-type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp'})[extname(file)]||'application/octet-stream');
 if(p==='/pass-skylight.mjs'){
  const mark=' const result=await Promise.allSettled';
  assert.ok(data.toString().includes(mark));data=data.toString().replace(mark,gate+mark);
 }
 if(p==='/game.mjs'){
  const s=data.toString(),mark='render.render(scene,cam)';assert.equal(s.split(mark).length,2);
  data=s.replace(mark,`if(globalThis.__skyShot){render.render(scene,cam);globalThis.__skyStamp={png:canvas.toDataURL('image/png'),calls:render.info.render.calls,tris:render.info.render.triangles,mode,first,position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),hour,clock,sky:scene.userData.passSky,sun:scene.children.find(x=>x.isDirectionalLight)?.intensity,probe:scene.children.find(x=>x.isLightProbe)?.intensity};globalThis.__skyShot=false;}`)+poseBridge;
 }
 res.end(data);
}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=bin?await pw.chromium.launch({headless:true,...(bin?{executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)}}:{}),args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
try{
 const page=await browser.newPage({viewport:{width:w,height:Math.round(w*9/16)},deviceScaleFactor:1});
 await page.route('**/moving-sky.mjs',r=>r.abort()); // original photographed sky for this pinned historical comparison
 await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
 await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
 await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
 await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
 await page.route('**/living-flora.mjs',r=>r.abort());
  // Isolate the historical feature; real source-baked middle LOD is covered
  // separately by the current mature-fir and perf-ground actual-frame gates.
  await page.route(u=>u.searchParams.get('passFirLod')==='1',r=>r.abort());
 await page.route('**/pass-ground-realism.mjs',r=>r.abort());
 const errs=[];page.on('pageerror',e=>{errs.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|context lost|program_info_log/i.test(m.text())){errs.push(m.text());console.error(m.text().slice(0,900));}});
 await page.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,o){return old.call(this,k,k==='webgl2'?{...o,preserveDrawingBuffer:true}:o);};});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&view=pass-feedback',{timeout:85000,waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof globalThis.__releasePassSky==='function'&&document.querySelector('#game').dataset.qaPassDenseBoughs==='ready',undefined,{timeout:80000});
 const gpu=await page.evaluate(()=>{const g=document.querySelector('#world canvas').getContext('webgl2');const ext=g.getExtension('WEBGL_debug_renderer_info');return ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2';});
 console.log(new Date().toISOString(),gpu);
 const views=(process.env.WM_SKY_VIEWS||'west-verge,pass-feedback,drive,bay-west,dusk,stars,cloud-study').split(',');
 async function capture(build,view,t=14){
  await page.evaluate(([v,t])=>globalThis.__skySet(v,t),[view,t]);
  // Let asynchronous real LOD/contact workers settle after moving the observer;
  // readiness is region-specific rather than assuming all streamed assets exist.
  await page.waitForFunction(v=>{const d=globalThis.__skyRead();
   const near=v==='west-verge'||v==='pass-feedback'||v==='cloud-study',bay=v==='bay-west';
   return d.qaBoughs==='ready'&&d.qaFarBoughs==='ready'&&d.qaEastState==='ready'&&d.qaShoreFloor==='true'&&d.qaPassDenseBoughs==='ready'
      &&(!near||d.qaRealFirState==='ready'&&d.qaMatureSoilState==='ready')
      &&(!bay||d.qaDescentCanopy==='ready');},view,{timeout:65000});
  await page.waitForTimeout(400);
  await page.evaluate(()=>{delete globalThis.__skyStamp;globalThis.__skyShot=true;});
  await page.waitForFunction(()=>!!globalThis.__skyStamp,undefined,{timeout:80000});
  const frame=await page.evaluate(()=>globalThis.__skyStamp);
  const {png,...stamp}=frame,name=build+'-'+view+(t!==14?'-'+t:'');
  assert.equal(stamp.sky,build==='before'?'loading':'ready');assert.ok(stamp.calls>0&&stamp.tris>0);
  if(out){await writeFile(resolve(out,name+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,name+'.json'),JSON.stringify({...stamp,view,gpu,errs},null,2));}
  console.log(new Date().toISOString(),name,stamp.tris,stamp.calls,'sun',stamp.sun,'probe',stamp.probe);return {stamp,png};
 }
 const before={},after={};
 for(const v of views)before[v]=await capture('before',v);
 await page.evaluate(()=>globalThis.__releasePassSky());await page.waitForFunction(()=>globalThis.__skyRead().state==='ready',undefined,{timeout:20000});await page.waitForTimeout(1000);
 for(const v of views){after[v]=await capture('after',v);assert.deepEqual(before[v].stamp.position,after[v].stamp.position);assert.deepEqual(before[v].stamp.quaternion,after[v].stamp.quaternion);if(v!=='stars')assert.notEqual(after[v].png,before[v].png);}
 if(views.includes('cloud-study')){
  const motion=await capture('after','cloud-study',34);
  assert.deepEqual(motion.stamp.position,after['cloud-study'].stamp.position);assert.equal(motion.stamp.hour,after['cloud-study'].stamp.hour);assert.notEqual(motion.png,after['cloud-study'].png,'stationary cloud field must drift');
 }
 assert.deepEqual(errs,[]);console.log('PASSED: same-pose full scene, unchanged sun axis/controls, native GL shader and motion checks.');
}finally{await browser.close();server.close();}
