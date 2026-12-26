// Actual native WebGL A/B; same complete game scene, fixed camera and time.
// Toggle only the new uniform. No alternate scene, angle, geometry, or image effects.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),out=process.env.WM_FLOOR_CAPTURES,w=Number(process.env.WM_FLOOR_WIDTH)||640;
const browser=process.env.WM_CHROMIUM?await pw.chromium.launch({executablePath:process.env.WM_CHROMIUM,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
const server=createServer(async(req,res)=>{try{
 const p=new URL(req.url,'http://localhost').pathname,f=resolve(root,'.'+(p==='/'?'/index.html':p));if(!f.startsWith(root+sep))throw Error();let data=await readFile(f);
 if(p==='/game.mjs')data=String(data).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('render.render(scene,cam)',`if(!globalThis.__wideWarm||globalThis.__wideShot){const shot=globalThis.__wideShot;render.render(scene,cam);globalThis.__wideWarm=true;if(shot){globalThis.__wideShot=false;globalThis.__wideImage={png:canvas.toDataURL('image/png'),calls:render.info.render.calls,tri:render.info.render.triangles}}}`);
 if(p==='/continuous-pass-floor.mjs')data=String(data).replace('enabled={value:1};','enabled={value:0};globalThis.__wideUniform=enabled;');
 const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(data);
 }catch{res.statusCode=404;res.end();}});
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));if(out)await mkdir(out,{recursive:true});
 for(const view of process.argv.slice(2).length?process.argv.slice(2):['pass-293','pass-ground-feedback','pass-feedback','drive']){
  console.log('Loading',view);const page=await browser.newPage({viewport:{width:w,height:Math.round(w*9/16)},deviceScaleFactor:1}),errors=[];
  await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
  await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
  await page.route('**/woodland-botany.mjs',r=>r.abort()); // isolate the later optional botanical replacement
  await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
  await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|too many/i.test(m.text()))errors.push(m.text().slice(0,900));});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&view='+view+'&graphics='+(process.env.WM_FLOOR_PROFILE??'balanced')+'&worldTime=14',{timeout:90000,waitUntil:'domcontentloaded'});
  const pass=view.startsWith('pass-');
  try{
   await page.waitForFunction(pass=>{
    const d=document.querySelector('#game')?.dataset;
    if(!d||!globalThis.__wideUniform||d.drawn!=='webgl'||d.qaMatureSoilState!=='ready'||d.qaBoughs!=='ready'||d.qaShoulderBlend!=='true'||d.qaFarBoughs!=='ready'||d.qaAlderState!=='ready'||d.qaFringeState!=='ready')return false;
    return pass?d.qaPassGroundActive==='true'&&d.qaLivingFlora==='ready'&&d.qaPassSky==='ready':d.qaTillRegion==='descent'&&d.qaDescentCanopy==='ready';
   },pass,{timeout:100000});
   await page.waitForFunction(async()=> (await import('/meadow-floor.mjs')).meadowFloorState()==='ready'&&(await import('/road-surface.mjs')).roadPhotoState()==='ready'&&(await import('/pass-apron.mjs')).apronPhotoState()==='ready',null,{timeout:35000});
   const cap=async(label,enabled)=>{
    await page.evaluate(enabled=>{globalThis.__wideUniform.value=Number(enabled);delete globalThis.__wideImage;globalThis.__wideShot=true;},enabled);
    await page.waitForFunction(()=>!!globalThis.__wideImage,null,{timeout:100000});
    const frame=await page.evaluate(async()=>{const img=globalThis.__wideImage,d={...document.querySelector('#game').dataset},gl=document.querySelector('#world canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');const bmp=await createImageBitmap(await(await fetch(img.png)).blob()),c=document.createElement('canvas');c.width=96;c.height=54;const x=c.getContext('2d');x.drawImage(bmp,0,0,96,54);bmp.close();return {...img,d,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2',pixels:Array.from(x.getImageData(0,0,96,54).data)};});
    assert.deepEqual(errors,[]);assert.ok(frame.calls>0&&frame.tri>100000);assert.equal(frame.d.visualView,view);
    if(out){await writeFile(resolve(out,label+'-'+view+'.png'),Buffer.from(frame.png.split(',')[1],'base64'));const {png,pixels,...meta}=frame;await writeFile(resolve(out,label+'-'+view+'.json'),JSON.stringify(meta,null,2));}
    return frame;
   };
   const before=await cap('before',false),after=await cap('after',true);
   for(const k of ['qaMode','qaPerspective','qaX','qaZ','qaGround','qaCameraY'])assert.equal(before.d[k],after.d[k]);
   assert.equal(after.calls,before.calls,'material-only: no draws');assert.equal(after.tri,before.tri,'material-only: no triangles');
   let cells=0,lower=0;for(let i=0;i<after.pixels.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(before.pixels[i+k]-after.pixels[i+k])))>3){cells++;if(Math.floor(i/4/96)>=27)lower++;}
   console.log(view,{cells,lower,calls:after.calls,tri:after.tri,renderer:after.renderer});
   if(!pass)assert.equal(createHash('sha256').update(before.png).digest('hex'),createHash('sha256').update(after.png).digest('hex'));
   else if(view==='pass-293'||view==='pass-feedback')assert.ok(cells>400,'wide understory must be visibly changed');
  }catch(e){console.log('Errors:',errors);try{console.log('State:',await page.locator('#game').evaluate(el=>({...el.dataset})));}catch{}throw e;}
  finally{await page.close();}
 }
}finally{await browser.close();server.close();}
