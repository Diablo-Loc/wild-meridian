// Compare the live game loop with the exact v49 release. All instrumentation
// is served from this ephemeral loopback-only fixture, never shipped in dist.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,extname,resolve,sep} from 'node:path';
import {summarize} from './frame-pacing-replay.mjs';
const pub='0eb8ca160aaf25ceb40c4ea9f9708ca10bdbd6dd',tree='6145d400200490ac235991fd9a2360e0fa8868c7';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE||'playwright'),exe=process.env.WM_CHROMIUM,out=process.env.WM_PACING_OUT;
const arg=process.argv[2]||'all',root=resolve('dist'),shots={};
let server,url,tmp,browser;
const type={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp'};
async function save(n,b){if(out)await writeFile(resolve(out,n),b);}
async function page(k,mode,view){
 const context=await browser.newContext({viewport:view?{width:960,height:540}:{width:480,height:270},deviceScaleFactor:1}),p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|context lost|gl_invalid/i.test(m.text()))errors.push(m.text());});
 // Suppress only automatic game callbacks for explicit timestamp playback.
 // The real simulation, menu handlers, pacing and Auto controller still run.
 if(mode==='replay')await p.addInitScript(()=>{
  const original=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='frame'?(window.__tick=fn,1):original(fn);
 });
 await p.goto(url+'/'+mode+'/'+k+'/'+(view?'?qa=1&graphics=balanced&view='+view+'&worldTime=14&floraTime=14':''),{waitUntil:'domcontentloaded',timeout:120000});
 await p.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#game').dataset.renderer==='webgl',null,{timeout:120000});
 console.log('WebGL ready',mode,k,view??'/');return {p,errors};
}
async function still(k,view){
 const {p,errors}=await page(k,'still',view);try{
  await p.waitForFunction(()=>{const d=document.querySelector('#game').dataset;return d.drawn==='webgl'&&d.qaPassSky==='ready'&&d.qaFarBoughs==='ready'&&d.qaShoulderBlend==='true'&&d.qaMontaneState==='ready'&&d.qaLivingFlora==='ready'&&d.qaLivingFloraMiddleState==='ready'&&d.qaRealFirMiddleState==='ready'&&d.qaPassGroundActive==='true'&&globalThis.__settled>=8;},null,{timeout:150000});
  await p.evaluate(async()=>{const [r,h]=await Promise.all([import('./road-surface.mjs'),import('./humus-floor.mjs')]);window.__ready=()=>r.roadPhotoState()==='ready'&&h.humusState()==='ready';});await p.waitForFunction(()=>__ready(),null,{timeout:60000});await p.waitForTimeout(1200);
  // Close vegetation has real retained LOD/hysteresis state. Cold texture
  // arrivals can select different tiers even in v49 vs v49. Replay one
  // identical approach *after* streaming, with unmodified placement, LOD,
  // materials and native camera update. Do not change render order or mesh.
  await p.evaluate(()=>window.__tour=1);await p.waitForFunction(()=>window.__tour===4,null,{timeout:90000});
  const result=await p.evaluate(()=>globalThis.__compareFrames()),metas={};
  for(const [kind,f]of Object.entries(result)){
   const png=Buffer.from(f.png.split(',')[1],'base64');delete f.png;const bytes=Buffer.from(f.rgba,'base64');delete f.rgba;
   const detail=f.detail;delete f.detail;await save(kind+'-'+view+'-objects.json',JSON.stringify(detail));f.sha256=createHash('sha256').update(bytes).digest('hex');f.alphaMin=255;for(let i=3;i<bytes.length;i+=4)f.alphaMin=Math.min(f.alphaMin,bytes[i]);
   assert.equal(f.alphaMin,255);assert.equal(bytes.length,960*540*4);assert.ok(f.draws>0&&f.tris>100000);
   await save(kind+'-'+view+'.png',png);console.log('Paired native frame',kind,view,f.sha256,f.draws,f.tris);metas[kind]=f;
  }
  assert.deepEqual(metas.new,metas.base,'same initialized scene, exact old and candidate app frame, full RGBA '+view);assert.deepEqual(errors,[]);return metas;
 }finally{await p.context().close();}
}
async function live(k){
 const {p,errors}=await page(k,'live');try{
  await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:120000});console.log('Player started',k);
  await p.waitForFunction(()=>document.querySelector('#intro').hidden&&window.__state?.draws>0,null,{timeout:90000});
  await p.evaluate(life=>{window.__raw=[];window.__accepted=[];window.__lifeCheck=life;},false);console.log('Started true rAF/draw trace',k);await p.waitForFunction(()=>window.__accepted.length>=8,null,{timeout:300000});
  const f=await p.evaluate(()=>{const f={raw:__raw.slice(),accepted:__accepted.slice(),renderer:__state.renderer,scale:__state.quality,clock:__state.clock,skyDriftX:__state.skyDriftX};if(!globalThis.__lifeCheck)globalThis.__park=true;return f;});
  assert.ok(f.raw.length>=f.accepted.length&&f.accepted.every(t=>f.raw.includes(t)));assert.ok(f.clock>0);assert.deepEqual(errors,[]);
  const result={method:'Actual foreground Chromium/Firefox callback timestamps with normal Auto scene rendering on this runner. Not hardware FPS. Short non-comparative observation.',...f,rawStats:summarize(f.raw),acceptedStats:summarize(f.accepted)};
  await save(k+'-native-trace.json',JSON.stringify(result,null,2));console.log('Native raw / accepted',k,result.rawStats,result.acceptedStats,'scale',f.scale,f.renderer);

 }finally{await p.context().close();}
}
// Firefox's Playwright Browser.newPage makes separate browser windows
// (see upstream v1.58.2 TargetRegistry._newPageInternal); a focused window
// does not hide a selected tab in another window. Use the user's browser
// family for the actual same-document lifecycle test and retain all Firefox
// render, raw callback, pacing, and controlled event checks above.
async function nativeTabLifecycle(){
 const {p,errors}=await page('new','live');let cdp,pageCDP,other;
 try{
  await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:120000});
  await p.waitForFunction(()=>document.querySelector('#intro').hidden&&window.__state?.draws>0,null,{timeout:90000});
  await p.evaluate(()=>{
   if(document.hidden)throw Error('game must begin visible');
   window.__lifeDocument=crypto.randomUUID();window.__lifeDraws=[];window.__life=[];
   document.addEventListener('visibilitychange',()=>__life.push({state:document.visibilityState,ts:performance.now(),clock:__state.clock,draws:__lifeDraws.length}));
  });
  const marker=await p.evaluate(()=>__lifeDocument);
  pageCDP=await p.context().newCDPSession(p);cdp=await browser.newBrowserCDPSession();
  const {targetInfo}=await pageCDP.send('Target.getTargetInfo');
  const game=targetInfo.targetId,context=targetInfo.browserContextId;
  assert.ok(context,'must use the game browser context');
  const result=await cdp.send('Target.createTarget',{url:url+'/blank',browserContextId:context,newWindow:false,background:false});
  other=result.targetId;
  const [g,o]=await Promise.all([game,other].map(targetId=>cdp.send('Browser.getWindowForTarget',{targetId})));
  assert.equal(g.windowId,o.windowId,'lifecycle needs two real tabs in one browser window, not independent windows');
  await cdp.send('Target.activateTarget',{targetId:other});
  await p.waitForFunction(()=>document.hidden&&__life.some(e=>e.state==='hidden'),null,{polling:100,timeout:30000});
  const frozen=await p.evaluate(()=>({clock:__state.clock,draws:__lifeDraws.length,life:__life.slice()}));
  await new Promise(r=>setTimeout(r,1100));
  assert.deepEqual(await p.evaluate(()=>({clock:__state.clock,draws:__lifeDraws.length})),{clock:frozen.clock,draws:frozen.draws},'hidden game must neither draw nor move');
  await cdp.send('Target.activateTarget',{targetId:game});
  await p.waitForFunction(()=>!document.hidden&&__life.some(e=>e.state==='visible'),null,{polling:100,timeout:30000});
  await p.waitForFunction(n=>__lifeDraws.length>=n+2,frozen.draws,{polling:100,timeout:90000});
  const resume=await p.evaluate(n=>({marker:__lifeDocument,life:__life.slice(),draws:__lifeDraws.slice(n,n+2)}),frozen.draws);
  assert.equal(resume.marker,marker,'must resume the same document without reload');
  assert.deepEqual(resume.life.map(e=>e.state),['hidden','visible']);const [hide,wake]=resume.life;
  assert.ok(wake.ts-hide.ts>=1000,'must spend a full second hidden');
  assert.equal(wake.draws,hide.draws);assert.equal(wake.clock,frozen.clock);
  assert.equal(resume.draws[0].clock,frozen.clock,'first visible draw must not accrue hidden time');
  assert.ok(resume.draws[1].clock>frozen.clock&&resume.draws[1].clock-frozen.clock<=.6000001,'next visible draw advances normally');
  assert.deepEqual(errors,[]);
  console.log('Actual native Chromium same-window, same-document switch',resume.life,resume.draws);
  await save('visibility.json',JSON.stringify({kind:'same-document native tab selection',nativeWindow:g.windowId,frozen,resume}));
 }finally{
  // Park the loop after collecting evidence, before closing the software
  // renderer/context. No park or fake visibility during the tested period.
  await p.evaluate(()=>window.__park=true).catch(()=>{});
  if(other)await cdp?.send('Target.closeTarget',{targetId:other}).catch(()=>{});
  await pageCDP?.detach().catch(()=>{});await cdp?.detach().catch(()=>{});await p.context().close();
 }
}
async function replay(k){
 const {p,errors}=await page(k,'replay');try{
  await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:60000});
  await p.waitForFunction(()=>window.__tick,null,{timeout:60000});
  await p.evaluate(()=>__tick(1));
  await p.waitForFunction(()=>{__tick(1);return globalThis.__skyAvailable?.()===true;},null,{timeout:90000});
  const f=await p.evaluate(()=>{
   // Controlled callbacks at the real entry point. Skip raster work, never
   // report this as GPU measurement. The live phase above is separate.
   const events=[],tick=t=>window.__tick(t),choose=v=>{const q=document.querySelector('#quality');q.value=v;q.dispatchEvent(new Event('change'));},s=()=>({...__state});
   let t=100;tick(t);for(let i=0;i<4;i++)tick(t+=500);const initial=s(),low=initial.quality;
   const sample=(hz,n,cap,label)=>{window.__raw=[];window.__accepted=[];const a=s();for(let i=0;i<n;i++)tick(t+=1000/hz);const b=s();events.push({label,hz,cap,raw:__raw.slice(),accepted:__accepted.slice(),before:a,after:b});};
   sample(75,750,60,'auto-75');
   const costly=[];for(let i=0;i<40;i++){tick(t+=50);costly.push(s().quality);}
   const mid=s().quality;for(let i=0;i<220;i++)tick(t+=30);const sustained=s().quality;
   choose('.75');sample(144,720,30,'low-144');choose('1');sample(165,825,60,'balanced-165');
   // Hidden/restore listeners through the DOM. Chromium live phase also tests
   // the actual browser lifecycle; here exact synthetic elapsed is known.
   Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));const pre=s();tick(t+=1800);const hidden=s();
   Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));tick(t+=7000);const restored=s();delete document.hidden;
   const preHitch=s();tick(t+=1100);const hitch=s();window.__accepted=[];tick(t+=1);tick(t+=2);const catchup=__accepted.length;
   tick(t+=1000);const beforeWalk=s();window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));for(let i=0;i<450;i++)tick(t+=1000/75);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}));const afterWalk=s();
   return {low,costly,mid,sustained,events,pre,hidden,restored,preHitch,hitch,catchup,beforeWalk,afterWalk};
  });
  assert.equal(f.low,.55);assert.equal(f.mid,.55);assert.equal(f.sustained,.55);assert.ok(f.costly.every((x,i,a)=>!i||x<=a[i-1]));for(const e of f.events){assert.ok(e.after.clock>e.before.clock&&e.after.skyDriftX!==e.before.skyDriftX);assert.equal(e.after.x,e.before.x);assert.equal(e.after.z,e.before.z);}
  const target=k==='new'?[600,150,300]:[375,144,275];for(let i=0;i<3;i++)assert.ok(Math.abs(f.events[i].accepted.length-target[i])<=1,[k,i,f.events[i].accepted.length]);
  assert.equal(f.events[0].after.quality,k==='new'?1:.55);assert.deepEqual(f.events[0].after.buffer,k==='new'?[480,270]:[264,148]);assert.equal(f.hidden.clock,f.pre.clock);assert.equal(f.restored.clock,f.pre.clock);assert.ok(Math.abs(f.hitch.clock-f.preHitch.clock-.6)<1e-8);assert.equal(f.catchup,0);assert.ok(Math.abs(f.afterWalk.clock-f.beforeWalk.clock-6)<1e-6);assert.ok(Math.hypot(f.afterWalk.x-f.beforeWalk.x,f.afterWalk.z-f.beforeWalk.z)>10);assert.deepEqual(errors,[]);
  const report={...f,method:'Controlled timestamp replay inside the real WebGL game loop; native Three.js scene/simulation; raster bypassed only during replay. Not measured FPS.'};
  await save(k+'-entry-replay.json',JSON.stringify(report));console.log('Entry replay',k,f.events.map(e=>[e.label,e.raw.length,e.accepted.length,e.after.quality]));return [f.afterWalk.x,f.afterWalk.z];
 }finally{await p.context().close();}
}
try{
 if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',pub],{timeout:60000});
 assert.equal(execFileSync('git',['rev-parse',pub+'^{tree}'],{encoding:'utf8'}).trim(),tree);
 tmp=await mkdtemp(resolve(tmpdir(),'wm-pacing-'));execFileSync('tar',['-xf','-','-C',tmp],{input:execFileSync('git',['archive',pub,'dist'],{maxBuffer:32*1024*1024})});
 server=createServer(async(q,r)=>{try{
  const pathname=new URL(q.url,'http://localhost').pathname;if(pathname==='/blank'){r.setHeader('Content-Type','text/html');r.end('<title>Lifecycle control</title>');return;}
  const [,mode,k,...parts]=pathname.split('/');assert.ok(['still','live','replay'].includes(mode)&&['base','new'].includes(k));
  const name=parts.join('/')||'index.html',dir=k==='base'?resolve(tmp,'dist'):root,path=resolve(dir,name);assert.ok(path.startsWith(dir+sep));let b=await readFile(path);
  if(name==='game.mjs'){
   let s=String(b);assert.equal(s.split('render.render(scene,cam)').length,2);assert.ok(s.includes('function frame(ts){requestAnimationFrame(frame);'));
   if(mode!=='still')s=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(globalThis.__park)return;requestAnimationFrame(frame);globalThis.__raw?.push(ts);');
   if(mode==='still'){
    assert.equal(k,'new');const v49=await readFile(resolve(tmp,'dist/game.mjs'),'utf8'),start=v49.indexOf('function frame(ts){'),end=v49.indexOf('\nsetup();',start);
    assert.ok(start>=0&&end>start);
    // Share all resident GPU resources, real camera and retained LOD state.
    // Only the scheduled frame body is switched, extracted from the exact
    // v49 source. Independent cold starts aren't a valid exact pixel oracle:
    // async loading order alone can pick different retained plant LODs.
    const old=v49.slice(start,end).replace('function frame(ts){requestAnimationFrame(frame);','function __v49(ts){').replace(/\bnextFrame\b/g,'__v49Due').replace(/\blast\b/g,'__v49Last').replace('render.render(scene,cam)',"__drawStill('base')");
    assert.ok(old.includes('__v49Due=ts+1000/cap-1.1;')&&old.includes("__drawStill('base')"));
    s=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(globalThis.__paired&&!globalThis.__inPair)return;if(!globalThis.__inPair)requestAnimationFrame(frame);')
     .replace('if(dirty)size();',`
      if(globalThis.__tour===1){globalThis.__origin=[p.x,p.z];p.z+=72;p.x=roadX(p.z)-8;cameraInit=true;globalThis.__leg=0;globalThis.__tour=2;}
      else if(globalThis.__tour===2&&++globalThis.__leg>=12){[p.x,p.z]=globalThis.__origin;cameraInit=true;globalThis.__leg=0;globalThis.__tour=3;}
      else if(globalThis.__tour===3&&++globalThis.__leg>=16)globalThis.__tour=4;
      if(dirty)size();`)
     .replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('render.render(scene,cam)',"__drawStill('new')");
    s+=`
     let __v49Due=0,__v49Last=0;
     `+old+`
     function __drawStill(kind){
      globalThis.__settled=stats.passGroundActive&&scene.userData.passSky==='ready'?(globalThis.__settled??0)+1:0;
      if(globalThis.__warm&&!globalThis.__inPair)return;
      render.render(scene,cam);globalThis.__warm=true;if(!globalThis.__inPair)return;
      const gl=render.getContext(),b=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,b);
      let raw='';for(let i=0;i<b.length;i+=16384)raw+=String.fromCharCode(...b.subarray(i,i+16384));
      globalThis.__two[kind]={rgba:btoa(raw),png:canvas.toDataURL(),detail:{qa:{...game.dataset},meshes:scene.children.filter(o=>o.isMesh&&o.visible).map(o=>[o.name||o.type,o.count??1,o.geometry.index?.count??o.geometry.attributes.position?.count,o.material?.map?.anisotropy])},draws:render.info.render.calls,tris:render.info.render.triangles,cam:cam.position.toArray(),rot:cam.quaternion.toArray(),hour};
     }
     globalThis.__compareFrames=()=>{
      if(globalThis.__tour!==4||!fixedView||autoQuality||quality!==1)throw Error('Comparison requires settled, frozen Balanced view');
      globalThis.__paired=true;globalThis.__inPair=true;globalThis.__two={};const ts=performance.now()+1000;
      pacer.reset();__v49Due=__v49Last=0;__v49(ts);frame(ts);globalThis.__inPair=false;return globalThis.__two;
     };`;
   }
   else s=s.replace('render.render(scene,cam)',(mode==='live'?'render.render(scene,cam);':'')+`globalThis.__skyAvailable=()=>scene.userData.passSky==='ready';globalThis.__accepted?.push(ts);globalThis.__lifeDraws?.push({ts,clock});globalThis.__dome??=scene.children.find(o=>o.material?.uniforms?.sunDir&&o.material?.uniforms?.clock);globalThis.__state={clock,skyDriftX:globalThis.__dome?.material?.uniforms?.skyDrift?.value.x,x:p.x,z:p.z,quality,buffer:[canvas.width,canvas.height],draws:render.info.render.calls,renderer:qualityControl?.state.hardware}`);
   b=s;
  }
  r.setHeader('Content-Type',type[extname(path)]||'application/octet-stream');r.end(b);
 }catch{r.statusCode=404;r.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;
 browser=exe?await pw.chromium.launch({executablePath:exe,env:{...process.env,LD_LIBRARY_PATH:dirname(exe)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage','--renderer-process-limit=1','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
 if(arg==='all'||arg==='replay'){const a=await replay('base'),b=await replay('new');assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.01,'equal user input/wall time must travel the same distance');}
 if(arg==='all'||arg==='still')for(const v of ['pass-293','pass-feedback']){shots[v]=await still('new',v);await save('static.json',JSON.stringify(shots,null,2));}
 if(arg==='all'||arg==='live')for(const k of process.env.WM_PACING_SIDE?[process.env.WM_PACING_SIDE]:['base','new'])await live(k);
 if(arg==='all'||arg==='tab-lifecycle'){
  await browser.close();browser=null;
  // The local optional Chromium headless-shell executable cannot change
  // native tab selection. A stock Chromium with Xvfb is required here.
  browser=await pw.chromium.launch({headless:false,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  await nativeTabLifecycle();
 }
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));if(tmp)await rm(tmp,{recursive:true,force:true});}
