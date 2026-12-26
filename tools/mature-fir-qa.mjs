// Independent gate for the authored mature pass fir specimen LOD.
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
const root=resolve('dist'),published='3870ee70fd907e7e62ac2cc1ae9bce79cb4d895d';
let temp,baseline,browser,server;
try{
 if(process.env.GITHUB_ACTIONS==='true'){
  temp=await mkdtemp(resolve(tmpdir(),'wm-v42-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',published],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',published+'^{tree}'],{encoding:'utf8'}).trim(),
    'dbdf881dfbde8ec9859a0d783de313652ab6ae44','unexpected v42 baseline tree');
  execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',published,'dist'],{maxBuffer:16*1024*1024}),timeout:15000});
  baseline=resolve(temp,'dist');
 }
 const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
 server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname,old=path.startsWith('/v42/');
   const base=old?baseline:root,local=old?path.slice(4):path;
   if(!base)throw Error('not found');
   const cameraOnly=old&&local==='/visual-check.mjs';
   const fileBase=cameraOnly?root:base;
   const filename=resolve(fileBase,'.'+(local==='/'?'/index.html':local));
   if(!filename.startsWith(fileBase+sep)||!(await stat(filename)).isFile())throw Error('not found');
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
 async function capture(view,route='/',enabled=false){
  await page.goto(url+route+'?qa=1&view='+view);
  const game=page.locator('#game[data-drawn="webgl"]');await game.waitFor({timeout:20000});
  if(view.startsWith('bay-')||view==='roots')await page.locator('#game[data-fir="ready"][data-qa-firs="4"]').waitFor({timeout:15000});
  await page.locator('#game[data-qa-boughs="ready"][data-qa-mid-boughs="ready"][data-qa-road-furniture="true"][data-qa-layby="true"]').waitFor({timeout:20000});
  await page.waitForFunction(async path=>(await import(path+'road-surface.mjs')).roadPhotoState()==='ready'&&
   (await import(path+'meadow-floor.mjs')).meadowFloorState()==='ready'&&
   (await import(path+'headwall-photo.mjs')).headwallPhotoState()==='ready',route,{timeout:15000});
  await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/forest_ground_04-color.webp')&&r.responseEnd>0));
  await page.locator('#game[data-qa-shoulder-blend="true"]').waitFor({timeout:18000});
  if(!view.startsWith('bay-')&&!['pass-feedback','pass-floor-close','shore','shore-detail'].includes(view))await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWoodlandShade)>0,undefined,{timeout:15000});
  {
   await page.locator('#game[data-qa-far-boughs="ready"]').waitFor({timeout:18000});
   await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaFarBoughCount)>1000,undefined,{timeout:15000});
  }
  assert.ok(Number(await game.getAttribute('data-qa-pass-grove'))>0);
  await page.waitForFunction(async p=>(await import(p)).alpineRockState()==='ready',route+'alpine-rock-detail.mjs',{timeout:18000});
  await page.locator('#game[data-qa-alder-state="ready"]').waitFor({timeout:18000});
  await page.locator('#game[data-qa-regrowth-state="ready"]').waitFor({timeout:18000});
  await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/mossy_rock-color.webp')&&r.responseEnd>0));
  await page.locator('#game[data-qa-fringe-state="ready"]').waitFor({timeout:18000});
  await page.locator('#game[data-qa-pass-dense-boughs="ready"]').waitFor({timeout:18000});
  await page.locator('#game[data-qa-west-stand-state="ready"]').waitFor({timeout:18000});
  await page.locator('#game[data-qa-east-state="ready"]').waitFor({timeout:18000});
  await page.locator('#game[data-qa-shore-floor="true"]').waitFor({timeout:18000});
  await page.locator('#game[data-qa-weathered-boulders="27"]').waitFor({timeout:18000});
  await page.locator('#game[data-qa-pass-apron="true"]').waitFor({timeout:18000});await page.waitForFunction(async p=>(await import(p)).apronPhotoState()==='ready',route+'pass-apron.mjs',{timeout:18000});
  if(enabled&&view.startsWith('pass-')){await page.locator('#game[data-qa-real-fir-state="ready"][data-qa-mature-soil-state="ready"]').waitFor({timeout:25000});await page.waitForFunction(()=>{const d=document.querySelector('#game').dataset;return +d.qaRealFirCount>0&&d.qaRealFirMiddleState==='ready'&&+d.qaRealFirMiddleCount>0&&+d.qaRealFirDetailCount+ +d.qaRealFirMiddleCount===+d.qaRealFirCount;},null,{timeout:130000});}
  if(view==='west-foot')await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWestShadeCandidates)>100,undefined,{timeout:18000});
  if(['shore','shore-detail'].includes(view))await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWoodlandShade)>0,undefined,{timeout:18000});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const png=await page.locator('#world canvas').screenshot({timeout:20000,style:'#status.toast {visibility:hidden!important}'});
  const pixels=await page.evaluate(async b64=>{
   const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
   const cv=document.createElement('canvas');cv.width=96;cv.height=54;
   const ctx=cv.getContext('2d');ctx.drawImage(bitmap,0,0,96,54);bitmap.close();
   return Array.from(ctx.getImageData(0,0,96,54).data);
  },png.toString('base64'));
  const state=await game.evaluate(({dataset:d})=>[d.qaX,d.qaZ,d.qaMode,d.qaPerspective,d.qaGround,d.qaMist,d.qaFirs]);
  const budget=await game.evaluate(({dataset:d})=>[+d.drawCalls,+d.drawTriangles,+d.qaFarBoughCount||0]);
  const floor=Number(await game.getAttribute('data-qa-pass-understory'))||0;
  const edge=await game.evaluate(({dataset:d})=>[+d.qaRoadEdgeStones||0,+d.qaRoadEdgeGrass||0]);
  const alder=Number(await game.getAttribute('data-qa-alder-count'))||0;
  const regrowth=Number(await game.getAttribute('data-qa-regrowth-count'))||0;
  const limestone=Number(await game.getAttribute('data-qa-limestone-count'))||0;
  const large=Number(await game.getAttribute('data-qa-limestone-large'))||0;
  const wood=Number(await game.getAttribute('data-qa-deadwood-count'))||0;
  const scrub=Number(await game.getAttribute('data-qa-fringe-count'))||0;
  const tufts=Number(await game.getAttribute('data-qa-fringe-tufts'))||0;
  const pavement=await game.getAttribute('data-qa-pavement-finish')==='true';
  const drains=Number(await game.getAttribute('data-qa-drainage-sections'))||0;
  const drainFaces=Number(await game.getAttribute('data-qa-drainage-triangles'))||0;
  const passTrees=Number(await game.getAttribute('data-qa-pass-biome-trees'))||0;
  const nearGrass=Number(await game.getAttribute('data-qa-pass-grass-near'))||0;
  const farGrass=Number(await game.getAttribute('data-qa-pass-grass-far'))||0;
  const west=await game.evaluate(({dataset:d})=>[+d.qaWestStandCount||0,+d.qaWestStandTriangles||0,+d.qaWestStandLocal||0]);
  const westFloor=await game.evaluate(({dataset:d})=>[d.qaWestPhotoFloor==='true',+d.qaWestGrassNear||0,+d.qaWestGrassFar||0,+d.qaWestFerns||0,+d.qaWestShadeCandidates||0,+d.qaWoodlandShadeCount||0]);
  const east=await game.evaluate(({dataset:d})=>[+d.qaEastCount||0,+d.qaEastTriangles||0,+d.qaEastLocal||0]);
  const mineral=await game.evaluate(({dataset:d})=>[d.qaShoreFloor==='true',+d.qaShorePebbles||0,+d.qaShorePebbleTriangles||0]);
  const boulders=Number(await game.getAttribute('data-qa-weathered-boulders'))||0;
  const apron=await game.evaluate(({dataset:d})=>[d.qaPassApron==='true',+d.qaPassApronCount||0,+d.qaPassApronTriangles||0]);
  const realFir=await game.evaluate(({dataset:d})=>[+d.qaRealFirCount||0,+d.qaRealFirTriangles||0,+d.qaRealFirDetailCount||0,+d.qaRealFirMiddleCount||0]);
  const grove=await game.evaluate(({dataset:d})=>[+d.qaPassMatureTrees||0,+d.qaPassNewTrees||0,+d.qaPassHighestTree||0,+d.qaMatureLitterCount||0,+d.qaMatureLitterTriangles||0]);
  return {grove,realFir,apron,boulders,mineral,east,pixels,state,budget,floor,edge,alder,regrowth,limestone,large,wood,scrub,tufts,pavement,drains,drainFaces,passTrees,nearGrass,farGrass,west,westFloor};
 }
 const newCamera=await import(pathToFileURL(resolve(root,'visual-check.mjs')).href),oldCamera=baseline?await import(pathToFileURL(resolve(baseline,'visual-check.mjs')).href):null;
 const block=route=>route.abort();
 // Compare the original v43 feature against v42, without later forest tiers.
 await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
 await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
 await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
 await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
 await page.route('**/montane-stand.mjs',block);
 await page.route('**/descent-canopy.mjs',block);
 await page.route('**/descent-soil.mjs',block);
 await page.route('**/living-flora.mjs',block);
 await page.route('**/pass-ground-realism.mjs',block);
 await page.route('**/pass-skylight.mjs',block);
 for(const view of ['pass-feedback','pass-floor-close','pass-forest','drive','bay-east']){
  if(oldCamera&&oldCamera.visualChecks.includes(view))assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),oldCamera.visualCheck(new URLSearchParams({view})));
  const after=await capture(view,'/',true);
  await page.route('**/mature-fir.mjs',block);
  const before=await capture(view);
  await page.unroute('**/mature-fir.mjs',block);
  assert.deepEqual(after.state,before.state,'must preserve camera, terrain, controls');
  for(const key of ['floor','edge','alder','regrowth','limestone','large','wood','scrub','tufts','pavement','drains','drainFaces','passTrees','west','east','mineral','boulders'])assert.deepEqual(after[key],before[key],key);
  assert.deepEqual(before.realFir,[0,0,0,0]);
  assert.deepEqual(before.grove,[0,0,0,0,0]);
  const local=view.startsWith('pass-');
  assert.ok(after.grove[0]>=150&&after.grove[1]>=100&&after.grove[1]<=110&&after.grove[2]>=23&&after.grove[2]<=28);
  if(local){assert.ok(after.realFir[0]>=8&&after.realFir[0]<=15);assert.equal(after.realFir[2]+after.realFir[3],after.realFir[0]);assert.ok(after.realFir[2]>0&&after.realFir[3]>0);assert.equal(after.realFir[1],after.realFir[2]*24219+after.realFir[3]*384);assert.ok(after.grove[3]>=500&&after.grove[3]<=1550&&after.grove[4]>20000&&after.grove[4]<=65000);assert.ok(after.apron[1]>700&&after.apron[2]<120000);assert.ok(after.nearGrass>1500&&after.farGrass>1000);}
  else {assert.deepEqual(after.realFir,[0,0,0,0]);assert.deepEqual(after.grove.slice(3),[0,0]);assert.deepEqual(after.apron,before.apron);assert.equal(after.nearGrass,before.nearGrass);assert.equal(after.farGrass,before.farGrass);assert.deepEqual(after.westFloor,before.westFloor);}
  if(baseline){
   const release=await capture(view,'/v42/');
   assert.deepEqual(before.state,release.state);
   assert.deepEqual(before.pixels,release.pixels,'optional failure reproduces v42 exactly');
   assert.deepEqual(before.budget,release.budget);
  }
  let cells=0,total=0,lower=0;
  for(let i=0;i<after.pixels.length;i+=4){
   const d=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0);
   if(d>12){cells++;if(Math.floor(i/4/96)>=27)lower++;} total+=d;
  }
  const mean=total/(96*54*3),draws=after.budget[0]-before.budget[0],faces=after.budget[1]-before.budget[1];
  console.log('Mature fir A/B',view,cells,'cells lower',lower,'mean RGB',mean.toFixed(2),';',after.realFir,after.grove,';',draws,'draws;',faces,'triangles');
  if(local){assert.ok(draws>=-8&&draws<=7);assert.ok(faces>100000&&faces<=510000);assert.ok(cells>=1400&&lower>=300&&mean<40,'mature forest scale and visible earthy foreground must change substantially');}
  else {assert.equal(draws,0);assert.equal(faces,0);assert.ok(mean<1,'unrelated area must not change');}

 }
 assert.deepEqual(errors,[],'no WebGL errors');
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true});}
