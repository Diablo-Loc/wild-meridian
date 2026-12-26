// Independent hosted gate for the photographed western soil and local canopy field.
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
const root=resolve('dist'),published='daadb7d37bd8129cfec2f507d0e2a99482f2e9a0';
let temp,baseline,browser,server;
try{
 if(process.env.GITHUB_ACTIONS==='true'){
  temp=await mkdtemp(resolve(tmpdir(),'wm-v37-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',published],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',published+'^{tree}'],{encoding:'utf8'}).trim(),
    '96c9c42aad3d914eade6f823d84a1d999c41ec03','unexpected v37 baseline tree');
  execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',published,'dist'],{maxBuffer:16*1024*1024}),timeout:15000});
  baseline=resolve(temp,'dist');
 }
 const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
 server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname,old=path.startsWith('/v37/');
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
  if(!view.startsWith('bay-')&&!['pass-feedback','pass-floor-close'].includes(view))await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWoodlandShade)>0,undefined,{timeout:15000});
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
  if(enabled){
   await page.locator('#game[data-qa-west-photo-floor="true"]').waitFor({timeout:18000});
   if(view==='west-foot'||view==='west-soil')await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWestShadeCandidates)>100,undefined,{timeout:18000});
  }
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
  return {pixels,state,budget,floor,edge,alder,regrowth,limestone,large,wood,scrub,tufts,pavement,drains,drainFaces,passTrees,nearGrass,farGrass,west,westFloor};
 }
 const newCamera=await import(pathToFileURL(resolve(root,'visual-check.mjs')).href),oldCamera=baseline?await import(pathToFileURL(resolve(baseline,'visual-check.mjs')).href):null;
 const block=route=>route.abort();
 await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
 await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
 await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
 await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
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
 for(const view of ['west-foot','west-soil','pass-feedback','bay-west','bay-east']){
  if(oldCamera&&oldCamera.visualChecks.includes(view))assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),oldCamera.visualCheck(new URLSearchParams({view})));
  const after=await capture(view,'/',true);
  await page.route('**/western-floor.mjs',block);
  const before=await capture(view);
  await page.unroute('**/western-floor.mjs',block);
  assert.deepEqual(after.state,before.state,'forest floor must not alter movement, camera or terrain');
  for(const key of ['floor','edge','alder','regrowth','limestone','large','wood','scrub','tufts','pavement','drains','drainFaces','passTrees','nearGrass','farGrass','west'])assert.deepEqual(after[key],before[key],key);
  assert.deepEqual(before.westFloor.slice(0,5),[false,0,0,0,0]);
  assert.equal(after.westFloor[0],true);
  const local=view==='west-foot'||view==='west-soil';
  if(local){
   assert.ok(after.westFloor[1]>800&&after.westFloor[1]<=4300);
   assert.ok(after.westFloor[2]>300&&after.westFloor[2]<=2500);
   assert.ok(after.westFloor[3]>10&&after.westFloor[3]<=160);
   assert.ok(after.westFloor[4]>100&&after.westFloor[4]<1400);
   assert.ok(after.westFloor[5]>before.westFloor[5],'additional nearby crowns must cast shade');
  }else assert.deepEqual(after.westFloor.slice(1,4),[0,0,0],'understory must cull away from western forest');
  const draws=after.budget[0]-before.budget[0],faces=after.budget[1]-before.budget[1];
  assert.ok(draws<=3&&draws>=-3,'three instanced understory batches at most');
  assert.ok(faces>=-5000&&faces<=240000,'understory triangle budget');
  if(baseline){
   const release=await capture(view,'/v37/');
   assert.deepEqual(before.state,release.state);
   assert.deepEqual(before.pixels,release.pixels,'optional western floor failure must be exact v37');
   assert.deepEqual(before.budget,release.budget);
  }
  let cells=0,total=0,soilCells=0;
  for(let i=0;i<after.pixels.length;i+=4){
   const d=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0);
   if(d>12){cells++;if(Math.floor(i/4/96)>=27)soilCells++;}total+=d;
  }
  const mean=total/(96*54*3);
  console.log('West floor A/B',view,cells,'changed cells, lower half',soilCells,'mean RGB',mean.toFixed(2),';',after.westFloor,'floor/grass/fern/casters;',draws,'draws;',faces,'triangles');
  if(local)assert.ok(cells>=250&&soilCells>=100&&mean<35,'foreground ground and shade must actually change');
  else assert.ok(mean<8,'route and lake composition must be preserved');
  if(view==='bay-east'){assert.equal(cells,0);assert.equal(draws,0);assert.equal(faces,0);}
 }
 // Walk with actual shift+W input from the authored west-foot pose across
 // two snapped receiver fields. No mocked position, worker or terrain.
 async function walk(enabled){
  if(!enabled)await page.route('**/western-floor.mjs',block);
  await page.goto(url+'/?qa=1&view=west-foot');
  const game=page.locator('#game[data-drawn="webgl"]');
  await game.waitFor({timeout:30000});
  await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWoodlandShade)>0,undefined,{timeout:30000});
  const read=()=>game.evaluate(({dataset:d})=>({x:+d.qaX,z:+d.qaZ,origin:d.qaWoodlandShadeOrigin,updates:+d.qaWoodlandShade,near:+d.qaWestGrassNear||0,casters:+d.qaWestShadeCandidates||0,camera:+d.qaCameraY,ground:+d.qaGround}));
  const start=await read();const began=Date.now();let last=start;
  await page.keyboard.down('Shift');await page.keyboard.down('w');
  try{
   for(let n=0;n<2;n++){
    await page.waitForFunction(({x,origin})=>{const d=document.querySelector('#game').dataset;return +d.qaX<x-10&&d.qaWoodlandShadeOrigin!==origin;},{x:last.x,origin:last.origin},{timeout:90000});
    last=await read();
    assert.ok(Math.abs(last.camera-last.ground-1.76)<.2,'walking camera stays grounded');
    if(enabled)assert.ok(last.near>500&&last.casters>100&&last.casters<1400);
    console.log('West forest walking field',enabled,n+1,last);
   }
  }finally{await page.keyboard.up('w');await page.keyboard.up('Shift');}
  assert.ok(last.updates>=start.updates+2&&last.x<start.x-20);
  if(!enabled)await page.unroute('**/western-floor.mjs',block);
  return {distance:start.x-last.x,elapsed:Date.now()-began};
 }
 const walkNew=await walk(true),walkOld=await walk(false);
 console.log('Software browser walk timing only, not hardware FPS',walkNew,walkOld);
 assert.deepEqual(errors,[]);console.log('PASS west forest photo ground, bounded new casters, and exact v37 failure fallback');
}finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true});
}
