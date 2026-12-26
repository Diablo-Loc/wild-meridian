// Independent hosted rendering gate for the distant photographic tree crowns.
// The lengthy historic visual suite remains untouched and runs in parallel.
import {readFile,stat,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {extname,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';

const {firefox}=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),published='b203eb297eba64fe38bb088f7b8a4532badc3745';
let temp,baseline,browser,server;
try{
 if(process.env.GITHUB_ACTIONS==='true'){
  temp=await mkdtemp(resolve(tmpdir(),'wm-v21-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',published],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',published+'^{tree}'],{encoding:'utf8'}).trim(),
    'e4a20c1dd7622fb04e4097b841dfc8737b2ccff5','unexpected v21 baseline tree');
  execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',published,'dist'],{maxBuffer:16*1024*1024}),timeout:15000});
  baseline=resolve(temp,'dist');
 }
 const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
 server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname,old=path.startsWith('/v21/');
   const base=old?baseline:root,local=old?path.slice(4):path;
   if(!base)throw Error('not found');
   const filename=resolve(base,'.'+(local==='/'?'/index.html':local));
   if(!filename.startsWith(base+sep)||!(await stat(filename)).isFile())throw Error('not found');
   res.setHeader('Content-Type',types[extname(filename)]??'application/octet-stream');res.end(await readFile(filename));
  }catch{res.statusCode=404;res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 browser=await firefox.launch({headless:false});
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status/i.test(m.text()))errors.push(m.text().slice(0,500))});
 await page.goto('about:blank');
 const capability=await page.evaluate(()=>{
  const gl=document.createElement('canvas').getContext('webgl2');if(!gl)return null;
  const info=gl.getExtension('WEBGL_debug_renderer_info'),r=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
  return /llvmpipe|softpipe|swiftshader|software/i.test(r)?'software':'available';
 });
 assert.ok(capability,'actual WebGL2 is mandatory');console.log('WebGL2 available:',capability);
 async function capture(view,route='/',active=false,grove=false){
  await page.goto(url+route+'?qa=1&view='+view);
  const game=page.locator('#game[data-drawn="webgl"]');await game.waitFor({timeout:20000});
  if(view.startsWith('bay-'))await page.locator('#game[data-fir="ready"][data-qa-firs="4"]').waitFor({timeout:15000});
  await page.locator('#game[data-qa-boughs="ready"][data-qa-mid-boughs="ready"][data-qa-road-furniture="true"][data-qa-layby="true"]').waitFor({timeout:20000});
  await page.waitForFunction(async path=>(await import(path+'road-surface.mjs')).roadPhotoState()==='ready'&&
   (await import(path+'meadow-floor.mjs')).meadowFloorState()==='ready'&&
   (await import(path+'headwall-photo.mjs')).headwallPhotoState()==='ready',route,{timeout:15000});
  await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/forest_ground_04-color.webp')&&r.responseEnd>0));
  await page.locator('#game[data-qa-shoulder-blend="true"]').waitFor({timeout:18000});
  if(view!=='bay-north')await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWoodlandShade)>0,undefined,{timeout:15000});
  if(route==='/'&&active){
   await page.locator('#game[data-qa-far-boughs="ready"]').waitFor({timeout:18000});
   await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaFarBoughCount)>1000,undefined,{timeout:15000});
  }else if(route==='/')assert.equal(Number(await game.getAttribute('data-qa-far-bough-count')),0);
  if(route==='/')assert.equal(Number(await game.getAttribute('data-qa-pass-grove'))>0,grove);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const png=await page.locator('#world canvas').screenshot({timeout:20000,style:'#status.toast {visibility:hidden!important}'});
  const pixels=await page.evaluate(async b64=>{
   const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
   const cv=document.createElement('canvas');cv.width=96;cv.height=54;
   const ctx=cv.getContext('2d');ctx.drawImage(bitmap,0,0,96,54);bitmap.close();
   return Array.from(ctx.getImageData(0,0,96,54).data);
  },png.toString('base64'));
  const state=await game.evaluate(({dataset:d})=>[d.qaX,d.qaZ,d.qaMode,d.qaPerspective,d.qaGround,d.qaMist,d.qaFirs,d.qaBoughCount,d.qaMidBoughCount]);
  const budget=await game.evaluate(({dataset:d})=>[+d.drawCalls,+d.drawTriangles,+d.qaFarBoughCount||0]);
  return {pixels,state,budget};
 }
 const newCamera=await import(pathToFileURL(resolve(root,'visual-check.mjs')).href),oldCamera=baseline?await import(pathToFileURL(resolve(baseline,'visual-check.mjs')).href):null;
 const block=route=>route.abort();
 await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
 await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
 await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
 await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
 await page.route('**/pass-understory.mjs',block);
 await page.route('**/near-root-flare.mjs',block);
 await page.route('**/near-leaf-light.mjs',block);
 await page.route('**/road-edge-detail.mjs',block);
 await page.route('**/alpine-rock-detail.mjs',block);
 await page.route('**/meadow-drift.mjs',block);
 await page.route('**/alder-groves.mjs',block);
 await page.route('**/road-weathering.mjs',block);
 await page.route('**/regrowth.mjs',block);
 await page.route('**/limestone-ledges.mjs',block);
 await page.route('**/woodland-fringe.mjs',block);
 await page.route('**/pavement-finish.mjs',block);
 await page.route('**/western-floor.mjs',block);
 await page.route('**/eastern-woodland.mjs',block);
 await page.route('**/shore-floor.mjs',block);
 await page.route('**/weathered-boulders.mjs',block);
 await page.route('**/pass-apron.mjs',block);
 await page.route('**/mature-fir.mjs',block);
 await page.route('**/living-flora.mjs',block);
 await page.route('**/pass-ground-realism.mjs',block);
 await page.route('**/pass-skylight.mjs',block);
 await page.route('**/descent-canopy.mjs',block);
 await page.route('**/descent-soil.mjs',block);
 await page.route('**/western-woodland.mjs',block);
 await page.route('**/pass-biome.mjs',block);
 await page.route('**/near-crown-shape.mjs',block);
 await page.route('**/pass-grove.mjs',block);
 for(const view of ['far-valley','drive','bay-north']){
  if(oldCamera&&view!=='far-valley')assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),oldCamera.visualCheck(new URLSearchParams({view})));
  const after=await capture(view,'/',true);
  await page.route('**/photographic-far-spruce.mjs',block);
  const before=await capture(view);
  await page.unroute('**/photographic-far-spruce.mjs',block);
  assert.deepEqual(after.state,before.state,'distant crown mesh changed player or near/middle trees');
  if(baseline&&view!=='far-valley'){
   const release=await capture(view,'/v21/');
   assert.deepEqual(before.state,release.state);assert.deepEqual(before.pixels,release.pixels,'optional far crown failure must be exact v21');
   assert.deepEqual(before.budget,release.budget);
  }
  const [draws,faces]=after.budget.slice(0,2).map((v,i)=>v-before.budget[i]);
  assert.ok(draws>=-2&&draws<=3,'far crown changed draw count beyond frustum bound');
  assert.ok(faces<=-10000,'far crown did not reduce rendered triangles');
  assert.ok(after.budget[2]>1000&&after.budget[2]<10000,'far crown instance count invalid');
  assert.deepEqual(after.pixels.slice(0,96*5*4),before.pixels.slice(0,96*5*4),'far crowns changed upper sky');
  if(view==='drive')for(let y=45;y<54;y++)for(let x=40;x<64;x++){
   const i=(y*96+x)*4;assert.deepEqual(after.pixels.slice(i,i+4),before.pixels.slice(i,i+4),'distant crown changed paved road');
  }
  let cells=0,total=0;
  for(let i=0;i<after.pixels.length;i+=4){
   const d=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0);
   if(d>12)cells++;total+=d;
  }
  const mean=total/(96*54*3);
  assert.ok(cells>=16,'distant crowns do not read from '+view);
  assert.ok(cells<96*54*.42&&mean<8,'distant crowns replaced too much of the landscape');
  console.log('Distant photographic crown A/B',view,cells,'changed cells; mean RGB',mean.toFixed(2),';',after.budget[2],'far trees;',draws,'draws;',faces,'triangles');
 }
 await page.unroute('**/pass-grove.mjs',block);
 // The actual pass is a distinct addition, isolated from the distant crown
 // optimization. Keep the older planted trees, player and road geography.
 for(const view of ['far-valley','pass-forest']){
  const after=await capture(view,'/',true,true);
  await page.route('**/pass-grove.mjs',block);
  const before=await capture(view,'/',true,false);
  await page.unroute('**/pass-grove.mjs',block);
  assert.deepEqual(after.state.slice(0,7),before.state.slice(0,7),'pass grove moved player or changed near fir specimens');
  const newNear=Number(after.state[7])+Number(after.state[8])-Number(before.state[7])-Number(before.state[8]);
  const [draws,faces]=after.budget.slice(0,2).map((v,i)=>v-before.budget[i]);
  assert.ok(newNear>=40&&newNear<=98,'unexpected number of new near or middle pass trees');
  assert.ok(draws>=-4&&draws<=24&&faces>=0&&faces<=230000,'pass grove exceeded visual geometry budget');
  let cells=0,sum=0;
  for(let i=0;i<after.pixels.length;i+=4){
   const d=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0);
   if(d>15)cells++;sum+=d;
  }
  assert.ok(cells>=70&&cells<96*54*.58,'pass grove not visibly natural/bounded');
  console.log('Pass grove A/B',view,cells,'changed cells;',newNear,'new near/middle trees;',draws,'draws;',faces,'triangles');
 }
 assert.deepEqual(errors,[]);console.log('PASS tapered distant crowns, exact v21 fallback and new pass woodland with unchanged controls');
}finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true});
}
