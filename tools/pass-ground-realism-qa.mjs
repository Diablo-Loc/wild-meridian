import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';
import {replyHistoricalPassResource} from './historical-pass-scenery.mjs';
import {stableBeauty,observeWoodlandShade,settleWoodlandShade} from './settled-woodland-shade.mjs';
// Independent close-ground WebGL2 A/B and control check. Captures only the requested
// frames to avoid rendering millions of idle triangles on software WebGL.
// No synthetic material, alternate camera, scene object or pixel editing.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),out=process.env.WM_GROUND_CAPTURES,headless=!!process.env.WM_CHROMIUM;
const browser=headless?await pw.chromium.launch({executablePath:process.env.WM_CHROMIUM,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
const server=createServer(async(req,res)=>{try{
 const p=new URL(req.url,'http://localhost').pathname,f=resolve(root,'.'+(p==='/'?'/index.html':p));
 if(!f.startsWith(root+sep))throw Error();
 // The woody scan mounts only on refined ground. Exclude its separate +1 draw
 // and 9,192 triangles from the original before/after terrain budget. This
 // fixture already disables living flora, so do not also pin crown motion.
 if(replyHistoricalRoadSeat(res,p,'ground-geometry-pair'))return;
 if(replyHistoricalPassResource(res,p.slice(1),{stillCanopy:false}))return;
 // This old geometry-only toggle predates the V64 mineral scan and aerial
 // receiver compositor. Both are independently exercised with genuine 200/
 // 404 in the current release gate. Pin their real unavailable paths here.
 if(p==='/woodland-colonies.mjs'){res.writeHead(404);res.end('Later TIN-seated herbs absent from original terrain-only toggle');return;}
 if(['/verge-ecotone.mjs','/layered-aerial.mjs'].includes(p)){res.writeHead(404,{'Content-Type':'text/plain','Cache-Control':'no-store'});res.once('finish',()=>console.log('Historical ground V64 optional',p,res.statusCode));res.end('Later optional surface unavailable');return;}

 let data=await readFile(f);
 if(p==='/woodland-shade.mjs')data=observeWoodlandShade(String(data));
 if(p==='/game.mjs')data=String(data).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('render.render(scene,cam)',`if(!globalThis.__tillWarm||globalThis.__tillShot){const shot=globalThis.__tillShot;render.render(scene,cam);globalThis.__tillWarm=true;if(shot){globalThis.__tillShot=false;globalThis.__tillImage={png:canvas.toDataURL('image/png'),calls:render.info.render.calls,tri:render.info.render.triangles}}} `);
 // Disabled uses the unmodified original terrain; both captures reuse one
 // page, identical resources and a fixed canonical pose and daylight.
 if(p==='/pass-ground-realism.mjs')data=String(data).replace('if(failed||z<558','if(globalThis.__closeGroundDisabled||failed||z<558');
 const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png'};
 res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(data);
 }catch{res.statusCode=404;res.end();}});
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 if(out)await mkdir(out,{recursive:true});
 const views=process.argv.slice(2);
 for(const view of views.length?views:['pass-ground-feedback','pass-feedback','drive']){
  const page=await browser.newPage({viewport:{width:Number(process.env.WM_GROUND_WIDTH)||864,height:Number(process.env.WM_GROUND_HEIGHT)||486},deviceScaleFactor:1});
  await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
  await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
  await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
  await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
  await page.route('**/living-flora.mjs',r=>r.abort());
  // Isolate the historical feature; real source-baked middle LOD is covered
  // separately by the current mature-fir and perf-ground actual-frame gates.
  await page.route(u=>u.searchParams.get('passFirLod')==='1',r=>r.abort());
  await page.route('**/pass-skylight.mjs',r=>r.abort());
  const errors=[];
  page.on('console',msg=>{if(msg.type()==='error'&&/shader error|context lost|gl_invalid|validate_status|too many/i.test(msg.text()))errors.push(msg.text().slice(0,900));});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{globalThis.__closeGroundDisabled=true;});
  const url='http://127.0.0.1:'+server.address().port+'/?qa=1&view='+view;
  console.log('Loading',view);
  await page.goto(url,{timeout:90000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{const d=document.querySelector('#game').dataset;return d.renderer==='webgl'&&d.qaMatureSoilState==='ready'&&d.qaShoulderBlend==='true'&&d.qaFarBoughs==='ready'&&d.qaPassDenseBoughs==='ready'&&d.qaWestStandState==='ready'&&d.qaEastState==='ready'&&(d.qaAlderState==='ready'||d.qaAlderState==='idle')&&(d.qaFringeState==='ready'||d.qaFringeState==='idle');},null,{timeout:90000}).catch(async e=>{console.log('Scene readiness',await page.locator('#game').evaluate(({dataset})=>({...dataset})));throw e;});
  await page.waitForFunction(async()=> (await import('/meadow-floor.mjs')).meadowFloorState()==='ready'&&(await import('/road-surface.mjs')).roadPhotoState()==='ready'&&(await import('/pass-apron.mjs')).apronPhotoState()==='ready',null,{timeout:35000});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await page.waitForFunction(async()=>{const s=await import('/humus-floor.mjs');return ['ready','fallback','idle'].includes(s.humusState());},null,{timeout:90000});
  await settleWoodlandShade(page);
  async function captureOne(label){
   await page.evaluate(()=>{delete globalThis.__tillImage;globalThis.__tillShot=true;});
   try{await page.waitForFunction(()=>!!globalThis.__tillImage,null,{timeout:110000});}
   catch(e){console.log('Render errors:',errors);throw e;}
   const frame=await page.evaluate(async()=>{
    const image=globalThis.__tillImage,d=document.querySelector('#game').dataset,g=document.querySelector('#world canvas').getContext('webgl2');
    const entry=await createImageBitmap(await(await fetch(image.png)).blob()),cv=document.createElement('canvas');cv.width=96;cv.height=54;let ctx=cv.getContext('2d');ctx.drawImage(entry,0,0,96,54);entry.close();
    return {...image,renderer:g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),d:{...d},small:Array.from(ctx.getImageData(0,0,96,54).data)};
   });
   assert.ok(frame.calls>0&&frame.tri>0);assert.equal(frame.d.visualView,view);assert.deepEqual(errors,[]);
   if(out){await writeFile(resolve(out,label+'-'+view+'.png'),Buffer.from(frame.png.split(',')[1],'base64'));const {png,small,...meta}=frame;await writeFile(resolve(out,label+'-'+view+'.json'),JSON.stringify(meta,null,2));}
   return frame;
  }
  async function capture(label){
   let attempt=0;const frame=await stableBeauty(()=>captureOne(label+'-settle'+(++attempt)),{same:(a,b)=>hash(a.png)===hash(b.png)});
   if(out){await writeFile(resolve(out,label+'-'+view+'.png'),Buffer.from(frame.png.split(',')[1],'base64'));const {png,small,...meta}=frame;await writeFile(resolve(out,label+'-'+view+'.json'),JSON.stringify(meta,null,2));}
   return frame;
  }
  if(view==='drive')await page.waitForFunction(()=>document.querySelector('#game').dataset.qaTillRegion==='descent',null,{timeout:60000});
  console.log('Ready assets at',view);const before=await capture('before');
  await page.evaluate(()=>{globalThis.__closeGroundDisabled=false;});
  const local=view.startsWith('pass-');
  await page.waitForFunction(active=>document.querySelector('#game').dataset.qaPassGroundActive===String(active),local,{timeout:85000});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const after=await capture('after');
  let changed=0;for(let i=0;i<after.small.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(after.small[i+k]-before.small[i+k])))>3)changed++;
  console.log(view,{renderer:after.renderer,changedOf5184:changed,drawChange:after.calls-before.calls,triChange:after.tri-before.tri,pebbles:after.d.qaPassGroundPebbles,ground:[before.d.qaGround,after.d.qaGround],camera:[before.d.qaCameraY,after.d.qaCameraY]});
  for(const k of ['qaMode','qaPerspective','qaX','qaZ'])assert.equal(before.d[k],after.d[k]);
  if(!local){assert.equal(hash(after.png),hash(before.png));assert.equal(after.tri,before.tri);}
  else{
   assert.ok(changed>250,'new terrain must be visible');
   assert.ok(after.tri-before.tri<=65000 && after.calls-before.calls<=1,'local geometry budget');
   assert.ok(+after.d.qaPassGroundPebbles>100);
   assert.ok(Math.abs(+after.d.qaFootY - +after.d.qaGround-.08)<.006);
   // Freeze the same original pose and explicitly verify restoring the
   // original module state and terrain, rather than hiding regressions.
   await page.evaluate(()=>{globalThis.__closeGroundDisabled=true;});
   await page.waitForFunction(()=>document.querySelector('#game').dataset.qaPassGroundActive==='false',null,{timeout:12000});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const restored=await capture('restored');
   assert.equal(restored.tri,before.tri);
   assert.equal(hash(restored.png),hash(before.png),'disabled should restore exact frame');
  }
  if(view==='pass-ground-feedback'){
   await page.evaluate(()=>{globalThis.__closeGroundDisabled=false;});
   await page.waitForFunction(()=>document.querySelector('#game').dataset.qaPassGroundActive==='true');
   const start=[+after.d.qaX,+after.d.qaZ];await page.keyboard.down('KeyW');
   try{await page.waitForFunction(([x,z])=>{const d=document.querySelector('#game').dataset;return d.qaMode==='walk'&&Math.hypot(+d.qaX-x,+d.qaZ-z)>3&&Math.abs(+d.qaFootY- +d.qaGround-.08)<.006},start,{timeout:14000});}finally{await page.keyboard.up('KeyW');}
   await page.keyboard.press('KeyC');await page.locator('#game[data-qa-perspective="third"]').waitFor();console.log('Walking/footing and camera confirmed');
  }
  if(view==='pass-feedback'){
   await page.evaluate(()=>{globalThis.__closeGroundDisabled=false;});
   await page.waitForFunction(()=>document.querySelector('#game').dataset.qaPassGroundActive==='true');
   await page.keyboard.press('KeyE');await page.locator('#game[data-qa-mode="drive"]').waitFor();
   await page.keyboard.down('KeyW');try{await page.waitForFunction(()=>+document.querySelector('#game').dataset.qaSpeed>4,null,{timeout:12000});}finally{await page.keyboard.up('KeyW');}
   await page.keyboard.down('Space');try{await page.waitForFunction(()=>Math.abs(+document.querySelector('#game').dataset.qaSpeed)<.2,null,{timeout:12000});}finally{await page.keyboard.up('Space');}
   await page.keyboard.press('KeyE');await page.locator('#game[data-qa-mode="walk"]').waitFor();console.log('Vehicle entry, acceleration, brake and exit confirmed');
  }
  await page.close();
 }
}finally{await browser.close();server.close();}
