// Full integrated v44 forest + continuous soil A/B, compared to exact v43.
// Captures real WebGL2 frames from the actual game; no public image artifacts.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,stat,mkdtemp,rm} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),previous='5ddf1d45a07371dff8ee638a0114d3a99406de6b';
const baselineTree='ef5bf5f59211785c6920cebedb49aecb9c2cf8c0';
let temp,server,browser;
try{
 temp=await mkdtemp(resolve(tmpdir(),'wm-v43-'));
 if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',previous],{timeout:45000,stdio:['ignore','ignore','pipe']});
 assert.equal(execFileSync('git',['rev-parse',previous+'^{tree}'],{encoding:'utf8'}).trim(),baselineTree);
 execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',previous,'dist'],{maxBuffer:20*1024*1024}),timeout:15000});
 const old=resolve(temp,'dist');
 server=createServer(async(req,res)=>{try{
  const u=new URL(req.url,'http://localhost'),baseline=u.pathname.startsWith('/v43/'),p=baseline?u.pathname.slice(4):u.pathname,base=baseline?old:root;
  // New inspection cameras are shared exactly with the old scene.
  const source=p==='/visual-check.mjs'?root:base;
  const f=resolve(source,'.'+(p==='/'?'/index.html':p));if(!f.startsWith(source+sep)||!(await stat(f)).isFile())throw Error('not found');
  let data=await readFile(f);
  if(p==='/game.mjs'){
   const text=String(data);assert.equal(text.split('render.render(scene,cam)').length,2);
   data=text.replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('render.render(scene,cam)',`if(!globalThis.__wmWarm||globalThis.__wmShot){render.render(scene,cam);globalThis.__wmWarm=true;if(globalThis.__wmShot){globalThis.__wmShot=false;globalThis.__wmImage={png:canvas.toDataURL('image/png'),draw:render.info.render.calls,tri:render.info.render.triangles}}}`);
  }
  res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'})[extname(f)]??'application/octet-stream');res.end(data);
 }catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const headless=!!process.env.WM_CHROMIUM;
 browser=headless?await pw.chromium.launch({executablePath:process.env.WM_CHROMIUM,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 const out=process.env.WM_CANOPY_CAPTURES;if(out)await mkdir(out,{recursive:true});
 async function capture(view,kind){
  const p=await browser.newPage({viewport:{width:Number(process.env.WM_CANOPY_WIDTH)||864,height:Math.round((Number(process.env.WM_CANOPY_WIDTH)||864)*9/16)},deviceScaleFactor:1});
  await p.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
  await p.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
  await p.route('**/terrain-specializer.mjs',r=>r.abort());await p.route('**/east-pass-apron.mjs',r=>r.abort());await p.route('**/old-growth.mjs',r=>r.abort());await p.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
  await p.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
  await p.route('**/living-flora.mjs',r=>r.abort());
  // Isolate the historical feature; real source-baked middle LOD is covered
  // separately by the current mature-fir and perf-ground actual-frame gates.
  await p.route(u=>u.searchParams.get('passFirLod')==='1',r=>r.abort());
  await p.route('**/pass-ground-realism.mjs',r=>r.abort());
  await p.route('**/pass-skylight.mjs',r=>r.abort());
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|too many/i.test(m.text()))errors.push(m.text().slice(0,600))});
  if(kind==='blocked'){await p.route('**/descent-canopy.mjs',r=>r.abort());await p.route('**/descent-soil.mjs',r=>r.abort());}
  try{
   const base=kind==='v43'?'/v43/':'/';
   await p.goto(url+base+'?qa=1&view='+view,{timeout:90000,waitUntil:'domcontentloaded'});
   await p.waitForFunction(({view,kind})=>{const d=document.querySelector('#game')?.dataset;
    if(!d||d.drawn!=='webgl'||d.qaMatureSoilState!=='ready'||d.qaShoulderBlend!=='true'||d.qaFarBoughs!=='ready'||d.qaPassDenseBoughs!=='ready'||d.qaWestStandState!=='ready'||d.qaEastState!=='ready'||d.qaAlderState!=='ready'||d.qaRegrowthState!=='ready'||d.qaFringeState!=='ready'||d.qaShoreFloor!=='true'||d.qaBoughs!=='ready')return false;
    if(kind==='full'&&!view.startsWith('pass-')){if(d.qaDescentCanopy!=='ready'||d.qaRealFirState!=='ready'||Number(d.qaDescentCanopyCount)<70)return false;const zone=view==='drive'||view==='till-runnel'?'descent':'bay';if(d.qaTillRegion!==zone)return false;}
    return !view.startsWith('pass-')||Number(d.qaRealFirCount)>5;
   },{view,kind},{timeout:85000});
   await p.waitForFunction(async b=>(await import(b+'road-surface.mjs')).roadPhotoState()==='ready'&&(await import(b+'meadow-floor.mjs')).meadowFloorState()==='ready'&&(await import(b+'headwall-photo.mjs')).headwallPhotoState()==='ready'&&(await import(b+'pass-apron.mjs')).apronPhotoState()==='ready'&&(await import(b+'alpine-rock-detail.mjs')).alpineRockState()==='ready',base,{timeout:25000});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await p.evaluate(()=>{globalThis.__wmShot=true;});await p.waitForFunction(()=>!!globalThis.__wmImage,null,{timeout:45000});
   const frame=await p.evaluate(async()=>{const img=globalThis.__wmImage,d={...document.querySelector('#game').dataset},gl=document.querySelector('#world canvas').getContext('webgl2');const ext=gl.getExtension('WEBGL_debug_renderer_info');const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2';const bmp=await createImageBitmap(await(await fetch(img.png)).blob());const cv=document.createElement('canvas');cv.width=96;cv.height=54;const ctx=cv.getContext('2d');ctx.drawImage(bmp,0,0,96,54);bmp.close();return {...img,d,renderer,pixels:Array.from(ctx.getImageData(0,0,96,54).data)};});
   assert.ok(frame.draw>0&&frame.tri>100000);assert.equal(frame.d.visualView,view);assert.deepEqual(errors,[]);
   if(out){await writeFile(resolve(out,kind+'-'+view+'.png'),Buffer.from(frame.png.split(',')[1],'base64'));const {png,pixels,...meta}=frame;await writeFile(resolve(out,kind+'-'+view+'.json'),JSON.stringify(meta,null,2));}
   return frame;
  }finally{await p.close();}
 }
 const requested=process.argv.slice(2);for(const view of requested.length?requested:['bay-west','drive','till-runnel','bay-footpath','pass-feedback']){
  const before=await capture(view,'v43'),after=await capture(view,'full');
  for(const k of ['qaMode','qaPerspective','qaX','qaZ','qaMist'])assert.equal(after.d[k],before.d[k],k);
  assert.ok(Math.abs(+after.d.qaGround-+before.d.qaGround)<.38,'footing changes must be bounded');
  let cells=0,lower=0,mean=0;
  for(let i=0;i<after.pixels.length;i+=4){const diff=[0,1,2].reduce((s,c)=>s+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0);mean+=diff;if(diff>12){cells++;if(Math.floor(i/4/96)>=27)lower++;}}
  mean/=96*54*3;const draws=after.draw-before.draw,faces=after.tri-before.tri;
  console.log('Integrated descent A/B',view,after.renderer,cells,'cells;',lower,'lower; mean',mean.toFixed(2),';',draws,'draws;',faces,'triangles; canopy',after.d.qaDescentCanopyCount,'full fir',after.d.qaRealFirCount,'soil',after.d.qaTillRegion);
  if(view.startsWith('pass-')){assert.equal(after.png,before.png,'protected user pose byte-identical');assert.equal(draws,0);assert.equal(faces,0);assert.equal(after.d.qaTillRegion,'off');}
  else{
   assert.ok(+after.d.qaDescentCanopyCount>=70&&+after.d.qaDescentCanopyCount<=215);assert.ok(+after.d.qaRealFirCount>=1&&+after.d.qaRealFirCount<=7);
   assert.ok(draws>=-10&&draws<=10&&faces>0&&faces<=310000,'bounded combined draw & geometry delta');
   assert.ok(cells>=350&&mean<40,'combined genuine terrain/canopy improvement must be visible');
   if(['bay-footpath','till-runnel'].includes(view))assert.ok(lower>=150,'foreground must show changed actual ground');
  }
  if(view==='bay-west'||view==='pass-feedback'){
   const blocked=await capture(view,'blocked');assert.equal(blocked.png,before.png,'both optional modules blocked reproduce exact v43');assert.equal(blocked.tri,before.tri);assert.equal(blocked.draw,before.draw);
  }
 }
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true});}
