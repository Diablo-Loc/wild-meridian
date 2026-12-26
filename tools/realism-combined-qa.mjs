// Actual whole-scene quality gate, including the new 249° downward complaint.
// Prior v44 was verified but intentionally held. Compare against that stronger
// baseline at identical camera and raster size; no synthetic image processing.
import {createRequire} from 'node:module';import {createServer} from 'node:http';import {readFile,writeFile,mkdir,stat,mkdtemp,rm} from 'node:fs/promises';import {resolve,sep,extname} from 'node:path';import {execFileSync} from 'node:child_process';import {tmpdir} from 'node:os';import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const perf=process.env.WM_PERF_QA==='1';
// The older historical realism gate remains pinned. The new performance gate
// compares against the exact published v44 which the player reported laggy.
const root=resolve('dist'),previous=perf?'3d3929375612669aa3d81f14ef74978c9665e30a':'a5def37b79c40a8354cafc2f6701a3f3eef131b9',tree=perf?'6efd2de70703ca91746e35a71797c3ccce2ad5aa':'7bb748d65351488669c6c7661e126bb54e447bc7';
let temp,server,browser;
try{
 temp=await mkdtemp(resolve(tmpdir(),'wm-v44-'));
 // Local integration can use the identical local v44 commit instead of the
 // server-created commit, whose source tree is independently pinned.
 const rev=process.env.WM_BASELINE_COMMIT??previous;
 if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',previous],{timeout:45000,stdio:['ignore','ignore','pipe']});
 assert.equal(execFileSync('git',['rev-parse',rev+'^{tree}'],{encoding:'utf8'}).trim(),tree);
 execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',rev,'dist'],{maxBuffer:22*1024*1024}),timeout:15000});const old=resolve(temp,'dist');
 server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),baseline=u.pathname.startsWith('/v44/'),p=baseline?u.pathname.slice(4):u.pathname,base=baseline?old:root;const source=p==='/visual-check.mjs'?root:base;const f=resolve(source,'.'+(p==='/'?'/index.html':p));if(!f.startsWith(source+sep)||!(await stat(f)).isFile())throw Error('not found');let data=await readFile(f);
 // Cold software-renderer compilation may outlive v44's historic 6/20s
 // I/O timeout. Only permit the *same* old mesh bytes to finish loading;
 // do not change old geometry, materials, camera or raster evidence.
 if(baseline&&['/fir.mjs','/mature-fir.mjs','/descent-canopy.mjs'].includes(p))data=String(data).replace(/AbortSignal\.timeout\((6000|20000)\)/g,'AbortSignal.timeout(120000)');
 if(p==='/game.mjs'){let text=String(data);assert.equal(text.split('render.render(scene,cam)').length,2);if(baseline){text=text.replace('Math.min(devicePixelRatio||1,quality,1.65)',"Math.min(2,(devicePixelRatio||1)*(new URLSearchParams(location.search).get('graphics')==='high'?1.5:1))").replace('clock=fixedClock','clock=14');}data=text.replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('render.render(scene,cam)',`if(!globalThis.__wmWarm||globalThis.__wmShot){render.render(scene,cam);globalThis.__wmWarm=true;if(globalThis.__wmShot){globalThis.__wmShot=false;globalThis.__wmImage={png:canvas.toDataURL('image/png'),draw:render.info.render.calls,tri:render.info.render.triangles}}}`);}
 res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,headless=!!process.env.WM_CHROMIUM;
 browser=headless?await pw.chromium.launch({executablePath:process.env.WM_CHROMIUM,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 const out=process.env.WM_REALISM_CAPTURES;if(out)await mkdir(out,{recursive:true});
 const w=Number(process.env.WM_REALISM_WIDTH)||640;
 const high=v=>['pass-ground-feedback','pass-feedback'].includes(v);
 const pass=v=>['pass-ground-feedback','pass-feedback','cloud-study','pass-forest','pass-293'].includes(v);
 async function capture(view,kind,t=14){
  console.log('Loading real scene',view,kind,t);const p=await browser.newPage({viewport:{width:w,height:Math.round(w*9/16)},deviceScaleFactor:1}),errors=[];
  // Reproduce the v45 rendering/performance milestone. New mixed species are
  // checked against exact v45 at all forest poses in montane-stand-qa.
  await p.route('**/moving-sky.mjs',r=>r.abort()); // original photographed sky for this pinned historical comparison
  await p.route('**/woodland-botany.mjs',r=>r.abort()); // isolate the later optional botanical replacement
  await p.route('**/terrain-specializer.mjs',r=>r.abort());await p.route('**/east-pass-apron.mjs',r=>r.abort());await p.route('**/old-growth.mjs',r=>r.abort());await p.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
  await p.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
  await p.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
  await p.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
  await p.route('**/humus-floor.mjs',r=>r.abort());
  await p.route('**/montane-stand.mjs',route=>route.abort());
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|too many/i.test(m.text()))errors.push(m.text().slice(0,1400));});
  try{
   const base=kind==='v44'?'/v44/':'/';await p.goto(url+base+'?qa=1&view='+view+'&graphics='+(high(view)?'high':'balanced')+'&worldTime='+t,{timeout:90000,waitUntil:'domcontentloaded'});
   await p.waitForFunction(({view,kind,perf})=>{const d=document.querySelector('#game')?.dataset;
    if(!d||d.drawn!=='webgl'||d.qaMatureSoilState!=='ready'||d.qaShoulderBlend!=='true'||d.qaFarBoughs!=='ready'||d.qaPassDenseBoughs!=='ready'||d.qaWestStandState!=='ready'||d.qaEastState!=='ready'||d.qaAlderState!=='ready'||d.qaRegrowthState!=='ready'||d.qaFringeState!=='ready'||d.qaShoreFloor!=='true'||d.qaBoughs!=='ready')return false;
    if(['drive','bay-west'].includes(view)&&d.qaDescentCanopy!=='ready')return false;
    const pass=['pass-ground-feedback','pass-feedback','cloud-study','pass-forest','pass-293'].includes(view);
    if(pass&&Number(d.qaRealFirCount)<10)return false;
    if(kind!=='v44'||perf){const high=['pass-ground-feedback','pass-feedback'].includes(view);if(d.qaPassSky!=='ready'||d.qaGraphics!==(high?'1.5':'1'))return false;if(pass&&(d.qaPassGroundActive!=='true'||d.qaLivingFlora!=='ready'||Number(d.qaLivingFloraCount)<700))return false;if(d.qaLocalShadow!==String(high))return false;if(kind!=='v44'&&pass&&(d.qaRealFirMiddleState!=='ready'||d.qaLivingFloraMiddleState!=='ready'||+d.qaRealFirMiddleCount<1||+d.qaLivingFloraMiddleCount<1||+d.qaRealFirDetailCount+ +d.qaRealFirMiddleCount!==+d.qaRealFirCount))return false;}
    return true;
   },{view,kind,perf},{timeout:160000});
   await p.waitForFunction(async b=>(await import(b+'road-surface.mjs')).roadPhotoState()==='ready'&&(await import(b+'meadow-floor.mjs')).meadowFloorState()==='ready'&&(await import(b+'headwall-photo.mjs')).headwallPhotoState()==='ready'&&(await import(b+'pass-apron.mjs')).apronPhotoState()==='ready'&&(await import(b+'alpine-rock-detail.mjs')).alpineRockState()==='ready',base,{timeout:25000});
   await p.waitForTimeout(700);await p.evaluate(()=>{globalThis.__wmShot=true;});await p.waitForFunction(()=>!!globalThis.__wmImage,null,{timeout:80000});
   const frame=await p.evaluate(async()=>{const img=globalThis.__wmImage,d={...document.querySelector('#game').dataset},g=document.querySelector('#world canvas'),gl=g.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2';const bmp=await createImageBitmap(await(await fetch(img.png)).blob());const cv=document.createElement('canvas');cv.width=96;cv.height=54;const c=cv.getContext('2d');c.drawImage(bmp,0,0,96,54);bmp.close();return {...img,d,renderer,size:[g.width,g.height],pixels:Array.from(c.getImageData(0,0,96,54).data)};});
   assert.ok(frame.draw>0&&frame.tri>100000);assert.equal(frame.d.visualView,view);assert.deepEqual(errors,[]);assert.equal(frame.size[0],Math.round(w*(high(view)?1.5:1)));
   if(out){const label=`${kind}-${view}-${t}`;await writeFile(resolve(out,label+'.png'),Buffer.from(frame.png.split(',')[1],'base64'));const {png,pixels,...meta}=frame;await writeFile(resolve(out,label+'.json'),JSON.stringify(meta,null,2));}
   return frame;
  }catch(e){console.log('Errors:',errors);try{console.log('State:',await Promise.race([p.locator('#game').evaluate(el=>({...el.dataset})),new Promise(r=>setTimeout(()=>r('unavailable'),4000))]));}catch{}throw e;}finally{await p.close();}
 }
 function diff(a,b){let cells=0,lower=0,mean=0;for(let i=0;i<a.pixels.length;i+=4){const v=[0,1,2].reduce((s,j)=>s+Math.abs(a.pixels[i+j]-b.pixels[i+j]),0);mean+=v;if(v>12){cells++;if(Math.floor(i/4/96)>=27)lower++;}}return {cells,lower,mean:mean/(96*54*3)};}
 const requested=process.argv.slice(2);for(const view of requested.length?requested:perf?['pass-293']:['pass-ground-feedback','pass-feedback','cloud-study','pass-forest','drive','bay-west','stars']){
  const before=await capture(view,'v44'),after=await capture(view,'full');
  for(const k of ['qaMode','qaPerspective','qaX','qaZ','qaMist'])assert.equal(after.d[k],before.d[k],k);
  assert.deepEqual(after.size,before.size);assert.ok(Math.abs(+after.d.qaGround-+before.d.qaGround)<.40,'footing correction bounded');
  const d=diff(before,after),draw=after.draw-before.draw,tri=after.tri-before.tri;console.log('Integrated realism A/B',view,after.renderer,d,draw,'draws',tri,'main triangles; flora',after.d.qaLivingFloraTypes,'soil',after.d.qaPassGroundActive,'sky',after.d.qaPassSky);
  if(perf){
   // Same camera, exact same balanced raster, fully loaded assets. This
   // measures submitted work, independent of contention on CPU-only CI.
   assert.ok(tri<=-250000&&after.tri<=before.tri*.88,'lag fix must substantially lower submitted geometry versus published v44');
   assert.ok(draw<=16,'bounded tiered batches');assert.ok(d.lower>=500&&d.mean<65,'visible ground change at reported 293-degree view');
   console.log('Published-v44 geometry reduction',(-tri).toFixed(0),'faces',((1-after.tri/before.tri)*100).toFixed(1)+'%');
   continue;
  }
  if(pass(view)){assert.ok(tri<=650000&&draw<=21&&draw>=-30,'bounded close flora and physical terrain');assert.ok(d.cells>=800&&d.mean<65,'new soil / atmosphere / vegetation should be visible');if(view==='pass-ground-feedback'){assert.ok(d.lower>=500);assert.ok(Math.abs(+after.d.qaGround-+after.d.qaCloseGround)<.065,'walking surface matches visible geometry');assert.ok(Math.abs(+after.d.qaFootY-+after.d.qaGround-.08)<.008);}}
  else{assert.ok(Math.abs(tri)<100000&&Math.abs(draw)<6,'pass-only geometry cannot spill into unrelated viewpoints');if(view!=='stars')assert.ok(d.cells>=350);}
  if(view==='pass-ground-feedback'||view==='cloud-study'){const moved=await capture(view,'full',view==='cloud-study'?34:18.25);for(const k of ['qaX','qaZ','qaMode','qaPerspective'])assert.equal(moved.d[k],after.d[k]);const motion=diff(after,moved);console.log('Stationary ambient motion',view,motion);assert.ok(motion.cells>30||motion.mean>.12,'must see movement at same camera and daylight');assert.equal(moved.tri,after.tri);}
 }
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true});}
