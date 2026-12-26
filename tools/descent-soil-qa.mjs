// Local/hosted, real full-scene WebGL2 A/B. Captures only the requested
// frames to avoid rendering millions of idle triangles on software WebGL.
// No synthetic material, alternate camera, scene object or pixel editing.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),out=process.env.WM_SOIL_CAPTURES,headless=!!process.env.WM_CHROMIUM;
const browser=headless?await pw.chromium.launch({executablePath:process.env.WM_CHROMIUM,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
const server=createServer(async(req,res)=>{try{
 const p=new URL(req.url,'http://localhost').pathname,f=resolve(root,'.'+(p==='/'?'/index.html':p));
 if(!f.startsWith(root+sep))throw Error();let data=await readFile(f);
 if(p==='/game.mjs')data=String(data).replace('render.render(scene,cam)',`if(globalThis.__tillShot){globalThis.__tillShot=false;render.render(scene,cam);globalThis.__tillImage={png:canvas.toDataURL('image/png'),calls:render.info.render.calls,tri:render.info.render.triangles}} `);
 // Disabled uses the unmodified original terrain; both captures reuse one
 // page, identical resources and a fixed canonical pose and daylight.
 if(p==='/descent-soil.mjs')data=String(data).replace('if(failed||!ready())','if(globalThis.__tillDisabled||failed||!ready())');
 const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png'};
 res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(data);
 }catch{res.statusCode=404;res.end();}});
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 if(out)await mkdir(out,{recursive:true});
 const views=process.argv.slice(2);
 for(const view of views.length?views:['bay-footpath','till-runnel','pass-feedback']){
  const page=await browser.newPage({viewport:{width:Number(process.env.WM_SOIL_WIDTH)||864,height:Number(process.env.WM_SOIL_HEIGHT)||486},deviceScaleFactor:1});
  await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
  await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
  await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
  await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
  await page.route('**/montane-stand.mjs',r=>r.abort());
  await page.route('**/descent-canopy.mjs',r=>r.abort());
  await page.route('**/living-flora.mjs',r=>r.abort());
  await page.route('**/pass-ground-realism.mjs',r=>r.abort());
  await page.route('**/pass-skylight.mjs',r=>r.abort());
  const errors=[];
  page.on('console',msg=>{if(msg.type()==='error'&&/shader error|context lost|gl_invalid|validate_status|too many/i.test(msg.text()))errors.push(msg.text().slice(0,900));});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{globalThis.__tillDisabled=true;});
  const url='http://127.0.0.1:'+server.address().port+'/?qa=1&view='+view;
  console.log('Loading',view);
  await page.goto(url,{timeout:90000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{const d=document.querySelector('#game').dataset;return d.renderer==='webgl'&&d.qaMatureSoilState==='ready'&&d.qaShoulderBlend==='true'&&d.qaFarBoughs==='ready'&&d.qaPassDenseBoughs==='ready'&&d.qaWestStandState==='ready'&&d.qaEastState==='ready'&&(d.qaAlderState==='ready'||d.qaAlderState==='idle')&&(d.qaFringeState==='ready'||d.qaFringeState==='idle');},null,{timeout:85000});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  async function capture(label){
   await page.evaluate(()=>{delete globalThis.__tillImage;globalThis.__tillShot=true;});
   try{await page.waitForFunction(()=>!!globalThis.__tillImage,null,{timeout:45000});}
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
  const before=await capture('before');
  await page.evaluate(()=>{globalThis.__tillDisabled=false;});
  const region=view.startsWith('pass-')?'off':view==='till-runnel'||view==='road-edge'||view==='drive'?'descent':'bay';
  await page.waitForFunction(r=>document.querySelector('#game').dataset.qaTillRegion===r,region,{timeout:85000});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const after=await capture('after');
  let changed=0;for(let i=0;i<after.small.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(after.small[i+k]-before.small[i+k])))>3)changed++;
  console.log(view,{renderer:after.renderer,changedOf5184:changed,drawChange:after.calls-before.calls,triChange:after.tri-before.tri,region:after.d.qaTillRegion});
  for(const k of ['qaMode','qaPerspective','qaX','qaZ'])assert.equal(before.d[k],after.d[k]);
  if(region==='off'){assert.equal(after.png,before.png);assert.equal(after.tri,before.tri);}
  else {assert.ok(changed>(['bay-footpath','till-runnel'].includes(view)?160:4));assert.ok(after.tri-before.tri<42000);assert.ok(after.calls-before.calls<=2);}
  // Exercise ordinary input after leaving the fixed photo pose.
  if(view==='bay-footpath'){
   const start=[+after.d.qaX,+after.d.qaZ];await page.keyboard.down('KeyW');
   try{await page.waitForFunction(([x,z])=>{const d=document.querySelector('#game').dataset;return d.qaMode==='walk'&&Math.hypot(+d.qaX-x,+d.qaZ-z)>3&&Math.abs(+d.qaFootY- +d.qaGround-.08)<.006},start,{timeout:12000});}finally{await page.keyboard.up('KeyW');}
   await page.keyboard.press('KeyC');await page.locator('#game[data-qa-perspective="third"]').waitFor();
   console.log('Walking/footing and camera confirmed');
  }
  if(view==='pass-feedback'){
   await page.keyboard.press('KeyE');await page.locator('#game[data-qa-mode="drive"]').waitFor();
   await page.keyboard.down('KeyW');try{await page.waitForFunction(()=>+document.querySelector('#game').dataset.qaSpeed>4,null,{timeout:12000});}finally{await page.keyboard.up('KeyW');}
   await page.keyboard.down('Space');try{await page.waitForFunction(()=>Math.abs(+document.querySelector('#game').dataset.qaSpeed)<.2,null,{timeout:12000});}finally{await page.keyboard.up('Space');}
   await page.keyboard.press('KeyE');await page.locator('#game[data-qa-mode="walk"]').waitFor();console.log('Vehicle entry, acceleration, brake and exit confirmed');
  }
  await page.close();
 }
}finally{await browser.close();server.close();}
