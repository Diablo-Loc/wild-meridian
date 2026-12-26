// Combined native witness: neither optional feature is intercepted. The
// readonly/snapshot hooks exist only on this loopback test server.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {stagePassFlora,textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
const root=resolve(process.env.WM_COMBINED_DIST??'dist'),out=resolve(process.env.WM_COMBINED_OUT??'combined-witness'),pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
await mkdir(out,{recursive:true});
const hook=`
${textureProfileProbe}
// The worker and player are independent of haze, trees, wheel sampling and
// GPU diagnostics. Poll only cheap readonly state until a transition. Keep
// the separate full terrain/vehicle assertions before and after it.
window.__joinedFast=()=>({active,sward:stats?.swardState,pos:[p.x,p.z]});
window.__joinedState=()=>{
 cmesh?.updateMatrixWorld(true);
 const wheels=[],lod=cmesh?.children.find(o=>o.visible&&o.name.startsWith('Licensed SUV'));
 if(lod)for(const name of ['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']){
  const o=lod.getObjectByName(name);if(!o)continue;const v=o.localToWorld(new T.Vector3(0,-.39,0)),ground=Math.abs(v.x-roadX(v.z))<6.8?terrain(v.x,v.z):walkerGround(v.x,v.z);
  wheels.push({name,gap:v.y-ground});
 }
 return {sward:stats?.swardState,swardCounts:stats?.swardCounts,active,mode,first,speed,near:cam?.near,position:[p.x,p.z],car:{...car},camera:cam?.position.toArray(),terrain:stats?.terrainDiagnostics?.(),ground:stats?.passGroundActive,sky:scene?.userData.passSky,boughs:stats?.boughState,farBoughs:stats?.farBoughState,shoulder:stats?.shoulderBlendActive,foot:walkerGround(p.x,p.z),treeState:stats?.eastApronTreeState,plantState:stats?.eastApronPlantState,trees:stats?.eastApronTrees,herbs:stats?.eastApronHerbs,eastTris:stats?.eastApronTriangles,hero:heroVehicle?.state,heroTris:heroVehicle?.triangles,heroDraws:heroVehicle?.draws,heroSamplers:heroVehicle?.samplers,roll:heroVehicle?.roll,steer:heroVehicle?.steer,wheels,drawn:game.dataset.renderer,data:{...game.dataset}};
};
window.__joinedPose=(bearing,h=6.35,pp=.032)=>{
 p.yaw=freeYaw=bearing*Math.PI/180;pitch=pp;hour=h;cameraInit=true;cam.lookAt(new T.Vector3(cam.position.x+Math.sin(freeYaw)*Math.cos(pitch)*100,cam.position.y+Math.sin(pitch)*100,cam.position.z-Math.cos(freeYaw)*Math.cos(pitch)*100));let fog=basinMist(mist,cam.position.y,smooth(-.15,.14,Math.sin((hour-6)*Math.PI/12)));atmo(14,hour,cam,fog);cam.updateMatrixWorld();
};
window.__joinedShot=()=>{
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();const gl=render.getContext();gl.finish();
 const buf=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);let alpha=255;for(let i=3;i<buf.length;i+=4)alpha=Math.min(alpha,buf[i]);
 return {png:canvas.toDataURL('image/png'),alpha,draws:render.info.render.calls,tris:render.info.render.triangles,state:window.__joinedState()};
};
`;
const workerTest=process.env.WM_SWARD_LIVE||'';let releaseWorker,releaseModule,receivedWorker,heldRequests=0;const afterStart=workerTest==='after-start',holdReal=afterStart||workerTest==='held';const timing={};let walkWitness,notifyWalk;const gotWalk=new Promise(r=>notifyWalk=r);const held=new Promise(r=>releaseWorker=r),moduleGate=new Promise(r=>releaseModule=r),sawWorker=new Promise(r=>receivedWorker=r);
const server=createServer(async(q,r)=>{try{
 const u=new URL(q.url,'http://localhost'),file=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(!file.startsWith(root+sep))throw Error('outside');
 if(file.endsWith('/sward-worker.mjs')&&workerTest==='worker404'){heldRequests++;r.writeHead(404);r.end('Worker not found');return;}
 if(file.endsWith('/alpine-sward.mjs')&&holdReal){console.log('held optional import; old world still live');await moduleGate;console.log('delivering optional import');}
 if(file.endsWith('/sward-worker.mjs')&&holdReal){
  heldRequests++;timing.requested=performance.now();console.log('holding genuine worker script');receivedWorker();
  if(afterStart)await new Promise(done=>setTimeout(done,1200));else await held;
  console.log('delivering genuine worker script');timing.released=performance.now();
 }
 if(u.pathname==='/__wm_worker_request'){await sawWorker;r.setHeader('Cache-Control','no-store');r.end('worker network request is currently held');return;}
 if(u.pathname==='/__wm_walking_witness'&&workerTest==='held'){
  const chunks=[];for await(const c of q)chunks.push(c);const z=JSON.parse(Buffer.concat(chunks).toString());console.log('received walking witness',JSON.stringify(z));assert.ok(heldRequests>0&&z.distance>1&&z.phase==='loading');walkWitness=z;releaseWorker();notifyWalk();r.end('worker released');return;
 }
 let data=await readFile(file);
 if(file.endsWith('/game.mjs'))data=String(data).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(window.__wmPaused){window.__wmStopped=true;return;}requestAnimationFrame(frame);')+hook;
 if(file.endsWith('/game.mjs')&&workerTest==='held'){
  // Observe the real HTTP request and the real locomotion step within the
  // page. Two debugger round-trips per input would waste a 45s production
  // timeout on a software GPU. No game state, clock, position or keys are set
  // here. Upload only a readonly observation before the next GPU draw.
  data=String(data).replace('stats.terrainBefore?.(cam);try{render.render(scene,cam)}',`if(window.__wmWorkerOpen&&active&&!window.__wmWalkSent){
    if(!window.__wmWalkOrigin)window.__wmWalkOrigin=[p.x,p.z];
    const [x,z]=window.__wmWalkOrigin,d=Math.hypot(p.x-x,p.z-z);
    if(d>1){window.__wmWalkSent=true;fetch('/__wm_walking_witness',{method:'POST',body:JSON.stringify({distance:d,from:[x,z],to:[p.x,p.z],phase:stats.swardState})});}
   }stats.terrainBefore?.(cam);try{render.render(scene,cam)}`);
  data+=`
fetch('/__wm_worker_request').then(r=>r.text()).then(()=>window.__wmWorkerOpen=true);
`;
 }
 r.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'})[extname(file)]??'application/octet-stream');r.end(data);
}catch{r.statusCode=404;r.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port,browser=process.env.WM_CHROMIUM?await pw.chromium.launch({headless:true,executablePath:process.env.WM_CHROMIUM,args:['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false}),errors=[];
async function page(w=960){
 const p=await browser.newPage({viewport:{width:w,height:Math.round(w*9/16)},deviceScaleFactor:1});
 await p.bringToFront();
 p.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.message);});p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|too many/i.test(m.text())){errors.push(m.text());console.log('shader error',m.text().slice(0,850));}});
 if(holdReal)await p.addInitScript(()=>{
  // Observe the unmodified dedicated module worker, its real event and the
  // original timeout. Do not resolve or rewrite its message or contents.
  const NativeWorker=Worker;window.Worker=class extends NativeWorker{
   constructor(url,options){super(url,options);if(!String(url).endsWith('/sward-worker.mjs'))return;
    const t=performance.now(),trace=window.__wmHabitatTrace={started:t,status:'loading'};
    this.addEventListener('message',e=>Object.assign(trace,{status:'message',elapsed:performance.now()-t,bytes:e.data?.bytes?.length}));
    this.addEventListener('error',()=>Object.assign(trace,{status:'error',elapsed:performance.now()-t}));
   }
  };
 });
 await p.addInitScript(()=>{const proto=WebGL2RenderingContext.prototype,get=proto.getParameter;proto.getParameter=function(v){const n=get.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return n;}});
 return p;
}
const state=p=>p.evaluate(()=>window.__joinedState()),wait=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:120000});
async function ready(p,pass=true){
 await wait(p,pass=>{const s=window.__joinedState?.(),d=s?.data;return s?.active&&s.drawn==='webgl'&&s.terrain?.mode==='compatible'&&s.terrain?.scan==='ready'&&s.treeState==='ready'&&s.plantState==='ready'&&s.hero==='ready'&&(!pass||s.ground)&&s.sky==='ready'&&s.boughs==='ready'&&s.farBoughs==='ready'&&s.shoulder;},pass);
 const a=await state(p);assert.ok(a.trees>=45&&a.herbs>=900&&a.eastTris<39000&&a.heroTris>10000&&a.heroTris<=45000&&a.heroDraws<=8);assert.equal(a.terrain.fragmentUnits,16);
}
async function shot(p,label){
 const x=await p.evaluate(()=>window.__joinedShot());assert.equal(x.alpha,255);assert.equal(x.state.terrain.mode,'compatible');assert.equal(x.state.terrain.fragmentUnits,16);assert.ok(x.state.terrain.groups&&Object.values(x.state.terrain.groups).every(g=>!g||g.linked&&g.within&&g.samplers<=16));assert.equal(x.state.hero,'ready');assert.equal(x.state.treeState,'ready');
 if(label!=='pass-003')assert.ok(x.state.heroSamplers>0&&x.state.heroSamplers<=16);
 const png=x.png;delete x.png;await writeFile(resolve(out,label+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,label+'.json'),JSON.stringify(x,null,2));
 console.log(label,JSON.stringify({draws:x.draws,tris:x.tris,hero:x.state.hero,heroTris:x.state.heroTris,heroSamplers:x.state.heroSamplers,trees:x.state.trees,herbs:x.state.herbs,terrain:x.state.terrain.groups,mode:x.state.mode,first:x.state.first,wheels:x.state.wheels}));
 return x;
}
try{
 let p;
 if(!process.argv.includes('--literal-only')){
 p=await page();
 try{const settle=await stagePassFlora(p);await p.goto(url+'/?qa=1&view=pass-feedback&graphics=balanced&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:150000});
  console.log('Actual pass flora',await settle());await ready(p);await settleTextureProfile(p);await p.evaluate(()=>{window.__wmPaused=true;});await wait(p,()=>window.__wmStopped);
  for(const heading of [3,114,80]){await p.evaluate(h=>window.__joinedPose(h),heading);await shot(p,'pass-'+String(heading).padStart(3,'0'));}
 }finally{await p.close();}
 p=await page();
 try{await p.goto(url+'/?qa=1&view=bay-car&graphics=balanced&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:150000});await ready(p,false);await settleTextureProfile(p);await p.evaluate(()=>{window.__wmPaused=true;});await wait(p,()=>window.__wmStopped);await shot(p,'bay-car');}
 finally{await p.close();}
 }
 if(!process.argv.includes('--fixed-only')){
  p=await page(holdReal?360:640);
  try{const t=Date.now();await p.goto(url+'/',{waitUntil:'domcontentloaded',timeout:150000});await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:150000,noWaitAfter:afterStart});await wait(p,()=>window.__joinedFast?.()?.active);const started=Date.now()-t;console.log('literal Start is active',started);if(holdReal){
    // This boundary is the already linked OLD terrain, not the last
    // unrelated far-tree/vehicle callback. Verify every ordinary ready()
    // condition separately *after* adoption; do not merge that timeout
    // with the genuine worker's production deadline.
    await wait(p,()=>{const s=window.__joinedState?.(),t=s?.terrain;return s?.active&&s.drawn==='webgl'&&t?.mode==='compatible'&&t.scan==='ready'&&Object.entries(t.groups||{}).some(([name,g])=>name.includes('compatible')&&g?.linked&&g.within&&g.samplers>0&&g.samplers<=16);});
   }else await ready(p);const settled=Date.now()-t;console.log('literal previous world ready',settled);
   if(workerTest==='worker404')await wait(p,()=>window.__joinedState().sward==='fallback');if(holdReal)assert.equal((await state(p)).sward,'loading');
   if(process.env.WM_SWARD_LIVE==='1'){await wait(p,()=>window.__joinedState().sward==='ready');console.log('PASS literal / real sward loaded',JSON.stringify((await state(p)).swardCounts));}
   assert.equal(await p.locator('#quality').inputValue(),'auto');let start=await state(p);assert.equal(start.mode,'walk');if(!holdReal){assert.equal(start.wheels.length,4);assert.ok(start.wheels.every(w=>Math.abs(w.gap)<.12));}
   // A slow software driver can take longer than the real worker timeout to
   // build v59's entire photograph/vehicle scene. Delay the optional module
   // while Start settles, then separately hold the REAL worker response for
   // a WALK on the live route. Do not lengthen the production timeout.
   let walked;
   if(afterStart){
    // Keep the unmodified optional import held until Start is live and the
    // old terrain is known ready. The player remains at the original spawn;
    // the REAL worker HTTP response is then held for 1.2s, independent of
    // debugger round trips/software GPU frame time. No production timeout
    // or player/camera state is touched.
    const before=await state(p);assert.equal(before.sward,'loading');assert.equal(heldRequests,0);timing.started=performance.now();releaseModule();
    await p.waitForFunction(()=>['deferred','ready','fallback'].includes(window.__joinedFast().sward),null,{polling:200,timeout:120000});const after=await state(p);
    const trace=await p.evaluate(()=>window.__wmHabitatTrace);assert.equal(trace?.status,'message');assert.equal(trace.bytes,512*512*5*4);assert.ok(trace.elapsed>=1000&&trace.elapsed<45000,JSON.stringify(trace));const elapsed=performance.now(),evidence={workerTrace:trace,before:before.sward,after:after.sward,positionBefore:before.position,positionAfter:after.position,oldWorld:before.terrain.mode,activeBefore:before.active,activeAfter:after.active,originalWorker:after.swardCounts?.preparation,actualCounts:after.swardCounts,requests:heldRequests,msToRealWorkerRequest:timing.requested-timing.started,realWorkerHeldMs:timing.released-timing.requested,readyObservedMs:elapsed-timing.started};
    await writeFile(resolve(out,'delayed-at-unmodified-spawn.json'),JSON.stringify(evidence,null,2));console.log('Actual delayed worker at original spawn',JSON.stringify(evidence));assert.equal(heldRequests,1);assert.ok(evidence.msToRealWorkerRequest>=0&&evidence.realWorkerHeldMs>=1000&&evidence.realWorkerHeldMs<40000);assert.equal(after.sward,'ready');assert.equal(after.swardCounts?.preparation,'worker');assert.ok(after.swardCounts.rooted>=3000&&after.swardCounts.stone>=110);assert.deepEqual(after.position,before.position);assert.ok(before.active&&after.active);assert.equal(after.terrain.mode,'compatible');
    await ready(p);const complete=await state(p);assert.equal(complete.wheels.length,4);assert.ok(complete.wheels.every(w=>Math.abs(w.gap)<.12));
   }
   if(workerTest==='held'){
    await p.keyboard.down('ShiftLeft');await p.keyboard.down('KeyW');
    try{releaseModule();await Promise.race([gotWalk,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('No genuine walking witness during worker request')),120000);t.unref();})]);}
    finally{await p.keyboard.up('KeyW');await p.keyboard.up('ShiftLeft');}
    walked={...(await state(p)),position:walkWitness.to,sward:walkWitness.phase};start.position=walkWitness.from;
    const interim={heldRequests,...walkWitness,liveAfterInput:(await state(p)).sward,startedMs:started,oldWorldReadyMs:settled};await writeFile(resolve(out,'literal-input-while-pending.json'),JSON.stringify(interim,null,2));
    await p.waitForFunction(()=>['ready','deferred','fallback'].includes(window.__joinedFast().sward),null,{polling:200,timeout:120000});const resolved=await state(p);console.log('actual worker result',resolved.sward,resolved.position,resolved.terrain.mode);assert.notEqual(resolved.sward,'fallback','real available worker timed out or failed');
    if(resolved.sward==='deferred'){await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor();const restore=p.getByRole('button',{name:/Đèo Gió/});await restore.first().click();}
    await wait(p,()=>window.__joinedFast().sward==='ready');
    // Holding a real event while a step occurs must not exclude the normal
    // graphics, car-contact or fully streamed scene checks.
    await ready(p);const complete=await state(p);assert.equal(complete.wheels.length,4);assert.ok(complete.wheels.every(w=>Math.abs(w.gap)<.12));
   }else{
    await p.keyboard.down('KeyW');try{await wait(p,a=>Math.hypot(window.__joinedState().position[0]-a[0],window.__joinedState().position[1]-a[1])>1,start.position);}finally{await p.keyboard.up('KeyW');}walked=await state(p);
   }
   console.log('actual walk reached:',walked.position,'worker:',walked.sward);
   if(workerTest==='worker404')assert.ok(heldRequests>0&&walked.sward==='fallback');
   const startProof={case:workerTest||'ordinary',optionalModuleWhileStarting:holdReal?'loading':'not held',startedMs:started,oldWorldReadyMs:settled,workerPhaseDuringWalk:walked.sward??'v59',distance:Math.hypot(walked.position[0]-start.position[0],walked.position[1]-start.position[1]),workerRequests:heldRequests,live:(await state(p)).sward??'v59',footY:walked.foot,terrain:walked.terrain.mode};
   await writeFile(resolve(out,'literal-start.json'),JSON.stringify(startProof,null,2));console.log('PASS literal Start and actual walking',JSON.stringify(startProof));
   if(!process.argv.includes('--start-only')){
   // A real sprint during the request can legitimately finish outside the
   // car's eight-metre entry radius on a slow renderer. Do not relax the
   // radius or teleport via QA state: return using the ordinary map button.
   if(workerTest==='held'){
    const a=await state(p),gap=Math.hypot(a.position[0]-a.car.x,a.position[1]-a.car.z);
    if(gap>=8){await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor();
      // This short 360px-wide viewport must scroll the map's internal
      // pane. Heavy software GPU frames can starve Playwright's two-RAF
      // stability wait. Use a normal scroll, prove the visible center
      // really hits the enabled button, then deliver an actual mouse click.
      const stop=p.locator('#stops').getByRole('button',{name:'Đèo Gió',exact:true});assert.equal(await stop.count(),1);
      const hit=await stop.evaluate(btn=>{btn.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});const r=btn.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);return{x,y,hit:h===btn||btn.contains(h),name:btn.textContent,disabled:btn.disabled,open:document.getElementById('journal').open};});
      assert.ok(hit.hit&&!hit.disabled&&hit.open&&hit.name==='Đèo Gió',JSON.stringify(hit));console.log('Map button native hit',JSON.stringify(hit));await p.mouse.click(hit.x,hit.y);await p.waitForFunction(()=>!document.getElementById('journal').open);
      const b=await state(p);assert.equal(b.mode,'walk');assert.equal(b.sward,'ready');assert.ok(Math.hypot(b.position[0]-b.car.x,b.position[1]-b.car.z)<8);
      console.log('Real sprint ended',gap,'m from vehicle; returned to Đèo Gió with the normal map.');
    }
   }
   await p.keyboard.press('KeyE');await wait(p,()=>window.__joinedState().mode==='drive');const car=await state(p);
   await p.keyboard.down('KeyW');try{await wait(p,a=>{const s=window.__joinedState();return Math.hypot(s.car.x-a.x,s.car.z-a.z)>4&&Math.abs(s.roll)>.02;},car.car);const moving=await state(p);await p.keyboard.down('KeyD');try{await wait(p,y=>{const s=window.__joinedState();return Math.abs(s.car.yaw-y)>.025&&Math.abs(s.steer)>.07;},moving.car.yaw);await shot(p,'literal-driving');}finally{await p.keyboard.up('KeyD');}}finally{await p.keyboard.up('KeyW');}
   await p.keyboard.down('Space');try{await wait(p,()=>Math.abs(window.__joinedState().speed)<.9);}finally{await p.keyboard.up('Space');}
   const stopped=await state(p);assert.ok(stopped.wheels.every(w=>Math.abs(w.gap)<.2));
   await p.keyboard.press('KeyC');await wait(p,()=>{const s=window.__joinedState();return s.mode==='drive'&&s.first&&s.near===.045;});await shot(p,'literal-cockpit');
   await p.keyboard.press('KeyC');await wait(p,()=>!window.__joinedState().first);await p.keyboard.press('KeyE');await wait(p,()=>window.__joinedState().mode==='walk');
   await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor();assert.equal(await p.locator('#quality').inputValue(),'auto');await p.locator('#quality').selectOption('1');assert.equal(await p.locator('#quality').inputValue(),'1');await p.locator('#close').click();
   const foot=await state(p);await p.keyboard.down('KeyW');try{await wait(p,a=>Math.hypot(window.__joinedState().position[0]-a[0],window.__joinedState().position[1]-a[1])>1,foot.position);}finally{await p.keyboard.up('KeyW');}
   console.log('PASS literal / both real feature assets, Auto → Balanced, walking, physical wheel contacts, enter, accelerating, steer, braking, cockpit, exit, map; car travel',Math.hypot(stopped.car.x-car.car.x,stopped.car.z-car.car.z));
   }
  }finally{await p.close();}
 }
 assert.deepEqual(errors,[]);
}finally{receivedWorker();releaseModule();releaseWorker();await browser.close();await new Promise(r=>server.close(r));}
