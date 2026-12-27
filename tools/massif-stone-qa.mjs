// Compare actual game frames in one stationary, warmed browser scene. Normal
// material/texture bindings are retained by the loopback-only witness so the
// exact old scans can be selected without rebooting two asynchronous forests.
import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
import {massifNativeTerrainReady} from './massif-terrain-ready.mjs';
import{createRequire}from'node:module';import{createServer}from'node:http';import{dirname,resolve,extname,sep}from'node:path';
import{readFile,writeFile,mkdir}from'node:fs/promises';import{performance}from'node:perf_hooks';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),bin=process.env.WM_CHROMIUM;
const out=resolve(process.env.WM_STONE_OUT??'massif-proof'),cap=+(process.env.WM_STONE_CAP||16),W=+(process.env.WM_STONE_WIDTH||720),H=Math.round(W*9/16),mode=process.env.WM_STONE_MODE||'candidate';
const root=resolve('dist'),rev='328f69951a4abe255301674a3d79eed06128e9e8';
const marker='if(fixedView){\n const {name,stop,time,x,z,yaw,pitch:cameraPitch,hour:fixedHour,clock:fixedClock}=fixedView;';
const views=['user003','user114','user080','bay-north','bay-east','bay-west','east-foot','far-valley','shore','pass-293','pass-ground-feedback','stars'];
const width=W,height=H;
const server=createServer(async(q,r)=>{try{const requested=new URL(q.url,'http://localhost').pathname.slice(1),baseline=requested.startsWith('release/'),n=(baseline?requested.slice(8):requested)||'index.html',p=resolve(root,n);if(!p.startsWith(root+sep))throw Error('not found');
 let data=await readFile(p);if((mode==='base'||baseline)&&['landscape.mjs','world.mjs','lake-horizon.mjs','survey-massif.mjs','headwall-photo.mjs','stone.mjs','game.mjs'].includes(n))data=execFileSync('git',['show',rev+':dist/'+n]);
 if(n==='visual-check.mjs'){let s=String(data);s=s.replace('const names=[',"const names=['user003','user080','user114',").replace("if(name==='drive'){","if(name.startsWith('user')){stop=0;time=0;({x,z}=spawn(stop));yaw=Number(name.slice(4))*Math.PI/180;pitch=name==='user114'?.02:.026;hour=name==='user003'?6+22/60:6+21/60;}else if(name==='drive'){");data=s;}
 if(n==='game.mjs'){let s=String(data);assert.ok(s.includes(marker));s=s.replace(marker,`window.wmView=(id)=>{fixedView=visualCheck('?view='+id);const {x,z,yaw,pitch:pt,hour:h,clock:c,stop,time}=fixedView;Object.assign(p,{x,z,yaw});const parked=spawn(stop);car.x=roadX(parked.z+3)+1;car.z=parked.z+3;car.yaw=Math.atan((roadX(car.z-5)-roadX(car.z))/5);freeYaw=yaw;pitch=pt;hour=h;clock=c;timeIdx=time;game.dataset.visualView=id;};\n`+marker);
 const bridge=`if(!window.wmHasFrame||window.wmShots===true){render.render(scene,cam);window.wmHasFrame=true;}window.wmTick=(window.wmTick||0)+1;
 window.wmDepth=()=>{
  const ground=scene.children.find(o=>o.isMesh&&o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count>30000),mesh=[ground,...scene.children.filter(o=>o.name.startsWith('Continuous till terraces:')&&o.visible)],gl=render.getContext();
  if(!ground)throw Error('no actual terrain');const visible=scene.children.map(o=>o.visible),background=scene.background;
  const read=()=>{let a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
  const probe=(mat,bg)=>{const s=new T.Scene();s.background=bg;for(const obj of mesh){const q=new T.Mesh(obj.geometry,mat);q.matrixAutoUpdate=false;q.matrix.copy(obj.matrixWorld);s.add(q);}return s;};
  const magenta=new T.Color(0xff00ff),mat=new T.MeshBasicMaterial({color:0xffffff,fog:false}),rear=new T.MeshBasicMaterial({color:0x00ffff,fog:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:16,depthWrite:false});
  const clear=render.autoClear;try{
   for(const o of scene.children){let l=o.isLight;o.traverse(k=>{if(k.isLight)l=true;});if(!mesh.includes(o)&&!l)o.visible=false;}scene.background=magenta;
   render.render(scene,cam);const actual=read();
   render.autoClear=false;render.render(probe(rear,null),cam);const depth=read();
   render.autoClear=true;render.render(probe(mat,magenta),cam);const oracle=read();
   let covered=0,holes=0,leaks=0;for(let i=0;i<oracle.length;i+=4){if(oracle[i+1]<245)continue;covered++;if(actual[i]>245&&actual[i+1]<12&&actual[i+2]>245)holes++;if(depth[i]<12&&depth[i+1]>245&&depth[i+2]>245)leaks++;}
   return {covered,holes,leaks};
  }finally{scene.children.forEach((o,i)=>o.visible=visible[i]);scene.background=background;render.autoClear=clear;mat.dispose();rear.dispose();}
 };
 window.wmMeta=()=>({terrain:stats.terrainDiagnostics?.(),hero:heroVehicle?.state,apron:[stats.eastApronTreeState,stats.eastApronPlantState],forest:stats.matureForestState,
  survey:scene.getObjectByName('Alpine ridges')?.userData,cam:cam.position.toArray(),rot:cam.quaternion.toArray(),hour,clock:worldClock(),fov:cam.fov});
 window.wmRead=(opt='meta')=>{
  const gl=render.getContext(),t=performance.now();stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();const pixel=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  const ms=performance.now()-t;if(opt==='time')return ms;const meta=wmMeta();const list=[];
  scene.traverse(o=>{if(!o.isMesh)return;const ms=Array.isArray(o.material)?o.material:[o.material];
   for(const m of ms)if((m?.name||'').includes('Terrain /')||o.name==='Alpine ridges'){const p=render.properties.get(m).currentProgram?.program;if(!p||list.some(v=>v.name===(m.name||o.name)))continue;let units=0;for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);if([gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW].includes(u.type))units+=u.size;}list.push({name:m.name||o.name,linked:gl.getProgramParameter(p,gl.LINK_STATUS),units});}});
  const bytes=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  let alpha=255;for(let i=3;i<bytes.length;i+=4)alpha=Math.min(alpha,bytes[i]);return {meta,draws:render.info.render.calls,tris:render.info.render.triangles,alpha,list,cap:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),ms,size:[canvas.width,canvas.height],img:canvas.toDataURL(),gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)};
 };`;
 data=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){requestAnimationFrame(frame);if(window.wmParked)return;').replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('render.render(scene,cam)',bridge);}
 if(n==='survey-massif.mjs')data=String(data).replace("mat.map=pair.far;mode.value=1;","globalThis.wmRidgeMode=(on)=>{mat.map=on?pair.far:map;mode.value=on?1:0;};mat.map=pair.far;mode.value=1;");
 if(n==='headwall-photo.mjs')data=String(data).replace("packed.value=pair.near;stoneMode.value=1;","globalThis.wmScarpMode=on=>{packed.value=on?pair.near:tex;stoneMode.value=on?1:0;};packed.value=pair.near;stoneMode.value=1;");
 r.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png'})[extname(p)]||'application/octet-stream');r.end(data);
 }catch{r.writeHead(404);r.end();}});
let browser;
try{await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 if(mode==='base')assert.equal(execFileSync('git',['rev-parse',rev+':dist'],{encoding:'utf8'}).trim(),'84c99e1c8b2651d245740406ad13698a47e6aed6');
 browser=bin?await pw.chromium.launch({executablePath:bin,headless:true,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage','--renderer-process-limit=1','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}):await pw.firefox.launch({headless:false});
 const errors=[],missing=[];
 async function waitTerrain(page,label){
  try{await page.waitForFunction(massifNativeTerrainReady,cap,{polling:100,timeout:150000});}
  catch(error){const d=await page.evaluate(()=>window.wmMeta?.()?.terrain);await writeFile(resolve(out,label.replace(/[^a-z0-9-]+/gi,'-')+'-terrain-not-ready.json'),JSON.stringify({label,cap,diagnostics:d,errors},null,2));throw new Error(label+' terrain/road did not link: '+JSON.stringify(d),{cause:error});}
 }
 async function start(source='',localMode=mode){const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 await p.bringToFront();
 await p.route('**/alpine-sward.mjs',r=>r.fulfill({status:404,body:'not found'})); // isolate v59 vs v58; live sward/controls tested separately
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|invalid_operation|too many|context lost/i.test(m.text()))errors.push(m.text().slice(0,2800));});
 if(cap===16)await p.addInitScript(()=>{let old=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(n){if(n===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(n===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return old.call(this,n);};});
 if(localMode==='module404'||localMode==='asset404')await p.route(localMode==='module404'?'**/massif-stone.mjs':'**/massif-stone/seekofel.webp',r=>{missing.push(r.request().url().split('/').at(-1));return r.fulfill({status:404,body:'resource not found'});});
 await p.goto('http://127.0.0.1:'+server.address().port+'/'+source+'?qa=1&graphics=balanced&view=user003&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:150000});
 console.log('Loaded native page',cap,localMode);const debug=setInterval(()=>p.evaluate(()=>({d:document.querySelector('#game')?.dataset?.qaLivingFloraMiddleState,m:window.wmMeta?.(),tick:window.wmTick})).then(q=>console.log('settling',q.d,q.m?.forest,q.m?.survey,q.m?.hero,q.tick,'errors:',errors)).catch(()=>{}),30000);debug.unref();
 await p.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset,m=window.wmMeta?.();return m?.survey?.survey==='ready'&&m?.hero==='ready'&&m.forest==='ready'&&m.apron.every(x=>x==='ready')&&d?.qaPassSky==='ready'&&d.qaPassGroundActive==='true'&&d.qaBoughs==='ready'&&d.qaLivingFloraMiddleState==='ready'&&d.qaShoulderBlend==='true';},null,{timeout:180000});
 // A ready procedural pass is not a native compact scan. RAF remains live
 // until named production terrain and road programs actually link.
 await waitTerrain(p,localMode+' initial real terrain');
 clearInterval(debug);console.log('Native game assets ready',localMode,cap);if(localMode==='candidate')await p.waitForFunction(()=>window.wmScarpMode&&window.wmRidgeMode,null,{timeout:90000});
 return p;}
 // Stock headed Firefox may hide the first page when the second window is
 // opened/used. The real game's frame() deliberately returns when hidden.
 // Foreground each page before requesting real simulation ticks, and
 // explicitly park both only *after* that page has reached its requested
 // pose. Never mask document.hidden or bypass the player's frame pacer.
 async function selectView(page,view,label){
  await page.bringToFront();
  await page.waitForFunction(()=>document.visibilityState==='visible',null,{polling:100,timeout:15000});
  const first=await page.evaluate(n=>{const s=wmTick;wmView(n);window.wmParked=false;return s;},view);
  try{
   await page.waitForFunction(n=>window.wmTick>=n+4,first,{polling:100,timeout:90000});
  }catch(error){
   const state=await page.evaluate(()=>({visibility:document.visibilityState,tick:window.wmTick,parked:window.wmParked,view:document.querySelector('#game')?.dataset.visualView}));
   throw new Error(label+' '+view+' did not advance native scene: '+JSON.stringify({first,...state}),{cause:error});
  }
  await waitTerrain(page,label+' '+view);
  const progress=await page.evaluate(()=>{window.wmParked=true;return {tick:wmTick,visibility:document.visibilityState};});
  assert.ok(progress.tick>=first+4&&progress.visibility==='visible',label+' must render while foregrounded');
  console.log('Native view ready',label,view,first,'→',progress.tick,progress.visibility);
 }
 const selected=process.argv.slice(2).length?process.argv.slice(2):views;
 const paired=process.env.WM_STONE_PAIRED==='1',timing=process.env.WM_STONE_TIMING==='1';
 const pinnedFrames=new Map();
 // The visual CI has no interleaved timing requirement. Use one page at
 // a time, retaining genuine native PNGs/metadata from the exact same poses.
 // This removes background-window scheduling from the historical A/B gate
 // instead of waiting longer for a hidden requestAnimationFrame to run.
 if(paired&&!timing){
  const prior=await start('release/','base');
  try{
   for(const view of selected){
    await selectView(prior,view,'base');
    pinnedFrames.set(view,await prior.evaluate(()=>wmRead('shot')));
   }
   assert.deepEqual(errors,[]);
  }finally{await prior.close();}
  console.log('Exact baseline pages closed before candidate startup',pinnedFrames.size);
 }
 const p=await start(),basePage=paired&&timing?await start('release/','base'):null;
 if(basePage)await basePage.evaluate(()=>window.wmParked=true);
 for(const view of selected){
  await selectView(p,view,mode);
  let frames={},blocks=[],roi=null;for(const state of mode==='candidate'?(process.env.WM_STONE_ABLATE==='1'?['old','new']:['new']):[mode]){
   const f=await p.evaluate(k=>{if(k==='old'||k==='new'){wmRidgeMode(k==='new');wmScarpMode(k==='new');}return wmRead('shot');},state);
   // Keep failed native evidence as well as successful images.
   const {img,...meta}=f;await writeFile(resolve(out,[cap,view,state].join('-')+'.png'),Buffer.from(img.split(',')[1],'base64'));await writeFile(resolve(out,[cap,view,state].join('-')+'-linked.json'),JSON.stringify(meta,null,2));
   assert.equal(f.alpha,255);assert.ok(f.list.length>=1);const group=cap===16?'Terrain / compatible real scans':'natural:forest_ground_04';for(const id of [group,'Road']){const actual=f.meta.terrain.groups[id];assert.ok(actual?.linked&&actual.samplers>0&&actual.samplers<=f.cap,group+' real linked terrain/road');}assert.ok(f.list.every(o=>o.linked&&o.units<=f.cap));if(cap===16)assert.equal(f.meta.terrain.mode,'compatible');if(mode==='module404')assert.ok(!f.meta.survey.massifStone);if(mode==='asset404')assert.equal(f.meta.survey.massifStone,'survey');if(mode==='candidate')assert.equal(f.meta.survey.massifStone,'ready');
   frames[state]=meta;
  }
  if(mode==='candidate'&&frames.old){assert.deepEqual(frames.old.meta.cam,frames.new.meta.cam);assert.deepEqual(frames.old.meta.rot,frames.new.meta.rot);assert.equal(frames.old.draws,frames.new.draws);assert.equal(frames.old.tris,frames.new.tris);
   if(process.env.WM_STONE_TIMING==='1'&&['user003','user114','user080'].includes(view)){
    for(let k=0;k<4;k++){const order=k%2?[1,0,0,1]:[0,1,1,0];const block=[];for(const on of order){await p.bringToFront();const ms=await p.evaluate(o=>{wmRidgeMode(o);wmScarpMode(o);return wmRead('time');},on);block.push({on,ms});}blocks.push(block);}
   }
  }
  if(basePage||pinnedFrames.has(view)){
   if(basePage)await selectView(basePage,view,'base');
   const bf=basePage?await basePage.evaluate(()=>wmRead('shot')):pinnedFrames.get(view);const {img,...rest}=bf;frames.release=rest;
   await writeFile(resolve(out,[cap,view,'release'].join('-')+'.png'),Buffer.from(img.split(',')[1],'base64'));
   assert.deepEqual(bf.meta.cam,frames.new.meta.cam);assert.deepEqual(bf.meta.rot,frames.new.meta.rot);assert.equal(bf.meta.hour,frames.new.meta.hour);assert.equal(bf.alpha,255);assert.ok(bf.list.every(o=>o.linked&&o.units<=bf.cap));assert.ok(!bf.meta.survey.massifStone);
   if(view.startsWith('user')){
    const candidate=await readFile(resolve(out,[cap,view,'new'].join('-')+'.png'));
    roi=await p.evaluate(async([a,b,tag])=>{
     const get=async data=>{const bm=await createImageBitmap(await (await fetch(data)).blob()),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(bm,0,0);bm.close();return [c.width,c.height,g.getImageData(0,0,c.width,c.height).data];};
     const [w,h,A]=await get(a),[,,B]=await get(b);let count=0,gt5=0,sum=0;
     for(let y=Math.floor(h*.24);y<h*.57;y++)for(let x=Math.floor(w*(tag==='user003'?.48:.02));x<w*(tag==='user003'?.998:.87);x++){
      const i=4*(y*w+x),d=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]));
      gt5+=d>5;sum+=d;count++;}return {pixels:count,changedOver5:gt5,meanMaxChannel:sum/count};},[img,'data:image/png;base64,'+candidate.toString('base64'),view]);
    assert.ok(roi.changedOver5>Math.max(140,W*H*.0012),'material/crest must actually appear in the native mountain-region pixels');
   }
   if(basePage&&timing){
    // Both independently booted renderers are parked; only the measured
    // render/readPixels executes; startup and hidden-tab throttling excluded.
    for(let k=0;k<+(process.env.WM_STONE_BLOCKS||3);k++){const order=k%2?[1,0,0,1]:[0,1,1,0],block=[];for(const on of order){const page=on?p:basePage;await page.bringToFront();block.push({on,ms:await page.evaluate(()=>wmRead('time'))});}blocks.push(block);}
   }
  }
  let depth=null;if(process.env.WM_STONE_DEPTH==='1'&&['user003','user114','user080','pass-ground-feedback'].includes(view)){await p.bringToFront();depth=await p.evaluate(()=>wmDepth());assert.ok(depth.covered>5000);assert.equal(depth.holes,0);assert.equal(depth.leaks,0);}
  assert.deepEqual(errors,[]);await writeFile(resolve(out,[cap,view,mode].join('-')+'.json'),JSON.stringify({frames,blocks,roi,depth,errors,missing},null,2));console.log('PASS',cap,mode,view,Object.values(frames).map(x=>[x.draws,x.tris,x.ms]));
 }
 if(mode.endsWith('404'))assert.ok(missing.length>0);await browser.close();browser=null;
}finally{await browser?.close();await new Promise(r=>server.close(r));}
