// Independent hosted rendering gate for the original broadleaf alder fringe.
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
const root=resolve('dist'),published='eb4bdfcd51a8608718a253859d03fb75f7301afb';
let temp,baseline,browser,server;
try{
 if(process.env.GITHUB_ACTIONS==='true'){
  temp=await mkdtemp(resolve(tmpdir(),'wm-v29-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',published],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',published+'^{tree}'],{encoding:'utf8'}).trim(),
    'bd872488532cc8dd4ca66f65a98b10db809277d5','unexpected v29 baseline tree');
  execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',published,'dist'],{maxBuffer:16*1024*1024}),timeout:15000});
  baseline=resolve(temp,'dist');
 }
 const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
 server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname,old=path.startsWith('/v29/');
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
 await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
 await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
 await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
 await page.route('**/survey-massif.mjs',r=>r.abort()); // isolate this historical feature from later mountain geometry
 await page.route('**/road-weathering.mjs',route=>route.abort());
 await page.route('**/regrowth.mjs',route=>route.abort());
 await page.route('**/limestone-ledges.mjs',route=>route.abort());
 await page.route('**/woodland-fringe.mjs',route=>route.abort());
 await page.route('**/pavement-finish.mjs',route=>route.abort());
 await page.route('**/western-floor.mjs',route=>route.abort());
 await page.route('**/eastern-woodland.mjs',route=>route.abort());
 await page.route('**/shore-floor.mjs',route=>route.abort());
 await page.route('**/weathered-boulders.mjs',route=>route.abort());
 await page.route('**/pass-apron.mjs',route=>route.abort());
 await page.route('**/mature-fir.mjs',route=>route.abort());
 await page.route('**/living-flora.mjs',route=>route.abort());
 await page.route('**/pass-ground-realism.mjs',route=>route.abort());
 await page.route('**/pass-skylight.mjs',route=>route.abort());
 await page.route('**/descent-canopy.mjs',route=>route.abort());
 await page.route('**/descent-soil.mjs',route=>route.abort());
 await page.route('**/western-woodland.mjs',route=>route.abort());
 await page.route('**/pass-biome.mjs',route=>route.abort());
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
  if(!view.startsWith('bay-'))await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWoodlandShade)>0,undefined,{timeout:15000});
  {
   await page.locator('#game[data-qa-far-boughs="ready"]').waitFor({timeout:18000});
   await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaFarBoughCount)>1000,undefined,{timeout:15000});
  }
  assert.ok(Number(await game.getAttribute('data-qa-pass-grove'))>0);
  await page.waitForFunction(async p=>(await import(p)).alpineRockState()==='ready',route+'alpine-rock-detail.mjs',{timeout:18000});
  if(enabled)await page.locator('#game[data-qa-alder-state="ready"]').waitFor({timeout:18000});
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
  const floor=Number(await game.getAttribute('data-qa-pass-understory'))||0;
  const edge=await game.evaluate(({dataset:d})=>[+d.qaRoadEdgeStones||0,+d.qaRoadEdgeGrass||0]);
  const alder=Number(await game.getAttribute('data-qa-alder-count'))||0;
  return {pixels,state,budget,floor,edge,alder};
 }
 const newCamera=await import(pathToFileURL(resolve(root,'visual-check.mjs')).href),oldCamera=baseline?await import(pathToFileURL(resolve(baseline,'visual-check.mjs')).href):null;
 const block=route=>route.abort();
 for(const view of ['bay-west','road-edge']){
  if(oldCamera)assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),oldCamera.visualCheck(new URLSearchParams({view})));
  const after=await capture(view,'/',true);
  await page.route('**/alder-groves.mjs',block);
  const before=await capture(view);
  await page.unroute('**/alder-groves.mjs',block);
  assert.deepEqual(after.state,before.state,'alders changed player or existing spruce');
  assert.equal(before.floor,after.floor);
  assert.deepEqual(before.edge,after.edge);
  assert.ok(Number(after.state[7])>0,'no near photographic trees in view');
  if(baseline){
   const release=await capture(view,'/v29/');
   assert.deepEqual(before.state,release.state);assert.deepEqual(before.pixels,release.pixels,'optional alder module failure must be exact v29');
   assert.deepEqual(before.budget,release.budget);
  }
  const [draws,faces]=after.budget.slice(0,2).map((v,i)=>v-before.budget[i]);
  assert.equal(draws,4,'two shared leaf/stem variant pairs');
  assert.ok(after.alder>=40&&after.alder<=88);assert.equal(before.alder,0);
  assert.ok(faces>0&&faces<=95000,'bounded alder geometry and grass clearance');
  assert.equal(after.budget[2],before.budget[2]);
  assert.deepEqual(after.pixels.slice(0,96*2*4),before.pixels.slice(0,96*2*4),'alders changed upper sky');

  let cells=0,total=0;
  for(let i=0;i<after.pixels.length;i+=4){
   const d=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0);
   if(d>12)cells++;total+=d;
  }
  const mean=total/(96*54*3);
  assert.ok(cells>=25&&cells<96*54*.65&&mean<18,'alder effect is not visible or bounded');
  console.log('Alder fringe A/B',view,cells,'changed cells; mean RGB',mean.toFixed(2),';',after.alder,'alders;',after.edge,'unchanged stones and grass;',draws,'draws;',faces,'triangles');
 }
 assert.deepEqual(errors,[]);console.log('PASS alder fringe and exact v29 failure fallback');
}finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true});
}
