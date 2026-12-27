// Optional hosted test, outside the managed preview computer. No screenshots are uploaded.
import {readFile,stat,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {extname,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import {browserQaPhases} from './browser-qa-phases.mjs';

const require=createRequire(import.meta.url);
const {firefox}=require(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist');
const phase=process.env.WM_BROWSER_PHASE??'all';
const {runVisual,runVisualLandscape,runVisualReleaseDetail,runGameplay}=browserQaPhases(phase);
// Exact public runtime matching released v13. Camera and clock are unchanged.
// Hosted Firefox samples are compared in memory; no frames are exported.
const publishedV13='fa0b7096850c6fd5f6681c2a73d364a5f4533940';
let v13Root,v13Temp,v14Root,v14Temp,v15Root,v15Temp,v16Root,v16Temp,v17Root,v17Temp,v18Root,v18Temp,v19Root,v19Temp;
if(process.env.GITHUB_ACTIONS==='true'&&runVisual){
 v13Temp=await mkdtemp(resolve(tmpdir(),'wm-v13-'));
 try{
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',publishedV13],{timeout:45000,stdio:['ignore','ignore','pipe']});
  const tree=execFileSync('git',['rev-parse',publishedV13+'^{tree}'],{encoding:'utf8'}).trim();
  assert.equal(tree,'afb0ece724bdb1a485c2eabec1c0ffcac1fcb162','unexpected release baseline tree');
  const bytes=execFileSync('git',['archive',publishedV13,'dist'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',v13Temp],{input:bytes,timeout:15000});
  v13Root=resolve(v13Temp,'dist');
  // Latest exact private runtime, corresponding to this public tree.
  const publishedV14='5a0b918a6a0e9ba950b8daac07f6716b100fdcb6';
  v14Temp=await mkdtemp(resolve(tmpdir(),'wm-v14-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',publishedV14],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',publishedV14+'^{tree}'],{encoding:'utf8'}).trim(),
   '95a1ec2eb098b1acba1351c3f1a03e6eaae6e322','unexpected v14 baseline tree');
  const v14=execFileSync('git',['archive',publishedV14,'dist'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',v14Temp],{input:v14,timeout:15000});
  v14Root=resolve(v14Temp,'dist');
  const publishedV15='bd63dc682c46fd8055a328d4385d1200eadaa3eb';
  v15Temp=await mkdtemp(resolve(tmpdir(),'wm-v15-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',publishedV15],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',publishedV15+'^{tree}'],{encoding:'utf8'}).trim(),
   '1322cb50424a8799752b286c630c738f8a79f520','unexpected v15 baseline tree');
  const v15=execFileSync('git',['archive',publishedV15,'dist'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',v15Temp],{input:v15,timeout:15000});
  v15Root=resolve(v15Temp,'dist');
  const publishedV16='8327aed3cd60cf7ee0f370c057e639eee3386c74';
  v16Temp=await mkdtemp(resolve(tmpdir(),'wm-v16-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',publishedV16],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',publishedV16+'^{tree}'],{encoding:'utf8'}).trim(),
   'a26bc84c94c1b431406c3628b3a6cbfb803b0ba4','unexpected v16 baseline tree');
  const v16=execFileSync('git',['archive',publishedV16,'dist'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',v16Temp],{input:v16,timeout:15000});
  v16Root=resolve(v16Temp,'dist');
  const publishedV17='ea8d54daf206f45af3fb44f4c04d1bca602b81b1';
  v17Temp=await mkdtemp(resolve(tmpdir(),'wm-v17-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',publishedV17],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',publishedV17+'^{tree}'],{encoding:'utf8'}).trim(),
   'f48b49ae6e0c7f5b06278b2b33a796a35f055434','unexpected v17 baseline tree');
  const v17=execFileSync('git',['archive',publishedV17,'dist'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',v17Temp],{input:v17,timeout:15000});
  v17Root=resolve(v17Temp,'dist');
  const publishedV18='0ead5361a584f67427e8b9b560fbe5a101fde328';
  v18Temp=await mkdtemp(resolve(tmpdir(),'wm-v18-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',publishedV18],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',publishedV18+'^{tree}'],{encoding:'utf8'}).trim(),
   '1897d790ec76335b17bca2096e24224eea6c04b0','unexpected v18 baseline tree');
  const v18=execFileSync('git',['archive',publishedV18,'dist'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',v18Temp],{input:v18,timeout:15000});
  v18Root=resolve(v18Temp,'dist');
  const publishedV19='da910c356da6eb6d83fd78a6d3e9c84ec7f1b4a1';
  v19Temp=await mkdtemp(resolve(tmpdir(),'wm-v19-'));
  execFileSync('git',['fetch','--no-tags','--depth=1','origin',publishedV19],{timeout:45000,stdio:['ignore','ignore','pipe']});
  assert.equal(execFileSync('git',['rev-parse',publishedV19+'^{tree}'],{encoding:'utf8'}).trim(),
   'a40c915830950123cb26dc6b0051761554ead08b','unexpected v19 baseline tree');
  const v19=execFileSync('git',['archive',publishedV19,'dist'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',v19Temp],{input:v19,timeout:15000});
  v19Root=resolve(v19Temp,'dist');
 }catch(e){
  await rm(v13Temp,{recursive:true,force:true});if(v14Temp)await rm(v14Temp,{recursive:true,force:true});if(v15Temp)await rm(v15Temp,{recursive:true,force:true});if(v16Temp)await rm(v16Temp,{recursive:true,force:true});if(v17Temp)await rm(v17Temp,{recursive:true,force:true});if(v18Temp)await rm(v18Temp,{recursive:true,force:true});if(v19Temp)await rm(v19Temp,{recursive:true,force:true});throw e;
 }
}
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  const released=path.startsWith('/released-v13/')?13:path.startsWith('/released-v14/')?14:path.startsWith('/released-v15/')?15:path.startsWith('/released-v16/')?16:path.startsWith('/released-v17/')?17:path.startsWith('/released-v18/')?18:path.startsWith('/released-v19/')?19:0,base=released===13?v13Root:released===14?v14Root:released===15?v15Root:released===16?v16Root:released===17?v17Root:released===18?v18Root:released===19?v19Root:root;
  if(!base)throw Error('not found');
  const pathname=released?path.slice('/released-v13'.length):path;
  const filename=resolve(base,'.'+(pathname==='/'?'/index.html':pathname));
  if(!filename.startsWith(base+sep)||!(await stat(filename)).isFile())throw Error('not found');
  res.setHeader('Content-Type',types[extname(filename)]??'application/octet-stream');
  res.end(await readFile(filename));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try {
 browser=await firefox.launch({headless:false});
 console.log('Firefox',browser.version());
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
 await page.addInitScript(()=>{
  const Base=globalThis.AudioContext;
  window.wmAudioContexts=[];
  if(Base)window.AudioContext=new Proxy(Base,{construct(target,args){
   const ctx=new target(...args);window.wmAudioContexts.push(ctx);return ctx;
  }});
 });
 const problems=[];
 page.on('pageerror',e=>problems.push('PAGE '+e.message));
 page.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status/i.test(m.text()))problems.push('RENDER '+m.text().slice(0,500));});
 await page.goto(url+'/?qa=1&renderer=relief&view=drive');
 await page.locator('#game[data-drawn="canvas"][data-draw-calls="0"]').waitFor({timeout:12000});
 console.log('PASS forced Canvas does not pass the 3D check');
 await page.goto(url+'/?qa=1&renderer=relief&view=west-foot');
 const westCanvas=page.locator('#game[data-drawn="canvas"][data-qa-x="-1400.00"]');
 await westCanvas.waitFor({timeout:12000});
 assert.equal(await westCanvas.getAttribute('data-qa-ground'),await westCanvas.getAttribute('data-qa-analytic'));
 console.log('PASS off-road Canvas keeps its own continuous height');
 await page.goto('about:blank');
 const capability=await page.evaluate(()=>{
  const gl=document.createElement('canvas').getContext('webgl2');
  if(!gl)return null;
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const name=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
  return /llvmpipe|softpipe|swiftshader|software/i.test(name)?'software':name?'unspecified renderer':'unknown';
 });
 if(!capability){
  console.log('BLOCKED runner returned no WebGL2 context with default browser settings');
  if(process.env.GITHUB_ACTIONS==='true')throw Error('Hosted QA requires actual WebGL2');
 }else{
  console.log('WebGL2 available:',capability);
  // Locator screenshots contain composited overlays. The transient toast uses
  // wall-clock time even in a fixed scene, so exclude it from pixel comparisons.
  // It remains visible and testable during every gameplay/DOM assertion.
  const canvasPixels=()=>page.locator('#world canvas').screenshot({
   timeout:16000,style:'#status.toast { visibility:hidden !important }',
  });
  const sampleFrame=async()=>{
   const png=await canvasPixels();
   const sampled=await page.evaluate(async b64=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
    const canvas=document.createElement('canvas');canvas.width=32;canvas.height=18;
    const context=canvas.getContext('2d');context.drawImage(bitmap,0,0,32,18);bitmap.close();
    const colors=new Set(),rgb=context.getImageData(0,0,32,18).data;
    for(let i=0;i<rgb.length;i+=4)colors.add((rgb[i]>>4)*256+(rgb[i+1]>>4)*16+(rgb[i+2]>>4));
    return {colors:colors.size,pixels:Array.from(rgb),signature:Array.from(rgb).join(',')};
   },png.toString('base64'));
   return sampled;
  };
  const capture=async (view,route='/',expectPhoto='ready',expectMeadow='ready')=>{
   await page.goto(url+route+'?qa=1&view='+view);
   await page.locator('#game[data-drawn="webgl"]').waitFor({timeout:15000});
   if(view==='roots'||view.startsWith('bay-'))await page.locator('#game[data-fir="ready"][data-qa-firs="4"]').waitFor({timeout:runGameplay&&!runVisual?130000:12000});
   if(view==='roots'||view.startsWith('bay-'))
    await page.waitForFunction(()=>document.querySelector('#game').dataset.qaNeedles!=='loading');
   if(route!=='/'||view.startsWith('bay-'))await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/forest_ground_04-color.webp')&&r.responseEnd>0));
   {
    await page.waitForFunction(async ({expected,modulePath})=>(await import(modulePath)).roadPhotoState()===expected,{expected:expectPhoto,modulePath:route+'road-surface.mjs'},{timeout:12000});
    if(route!=='/released-v13/')await page.waitForFunction(async ({expected,path})=>(await import(path)).meadowFloorState()===expected,{expected:expectMeadow,path:route+'meadow-floor.mjs'},{timeout:12000});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   }
   const sampled=await sampleFrame();
   assert.ok(sampled.colors>(view==='stars'?2:9),view+' rendered a near-uniform canvas');
   console.log('PASS scene drawn:',view,'with',sampled.colors,'color buckets');
   return sampled.signature;
  };
  if(runVisual){
  // Every prior independent ablation remains exactly on the previous
  // forest fallback; the new near atlas is exercised independently below.
  const blockBoughs=route=>route.abort(),blockHeadwallPhoto=route=>route.abort(),blockScenicSigns=route=>route.abort(),blockWoodland=route=>route.abort(),blockLayby=route=>route.abort();
  await page.route('**/vehicle-hero.mjs',r=>r.abort()); // isolate the later optional hero-vehicle upgrade
  await page.route('**/headwall-survey.mjs',r=>r.abort()); // isolate the later optional inner bedrock
  await page.route('**/terrain-specializer.mjs',r=>r.abort());await page.route('**/east-pass-apron.mjs',r=>r.abort());await page.route('**/old-growth.mjs',r=>r.abort());await page.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
  await page.route('**/survey-massif.mjs',r=>r.abort()); // visual v13-v19 terrain and water only; gameplay remains integrated
  await page.route('**/pass-understory.mjs',route=>route.abort());
  await page.route('**/near-root-flare.mjs',route=>route.abort());
  await page.route('**/near-leaf-light.mjs',route=>route.abort());
  await page.route('**/road-edge-detail.mjs',route=>route.abort());
  await page.route('**/alpine-rock-detail.mjs',route=>route.abort());
  await page.route('**/meadow-drift.mjs',route=>route.abort());
  await page.route('**/alder-groves.mjs',route=>route.abort());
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
  await page.route('**/near-crown-shape.mjs',route=>route.abort());
  await page.route('**/pass-grove.mjs',route=>route.abort());
  await page.route('**/photographic-far-spruce.mjs',route=>route.abort());
  await page.route('**/shoulder-blend.mjs',route=>route.abort());
  await page.route('**/layby.mjs',blockLayby);
  await page.route('**/woodland-shade.mjs',blockWoodland);
  await page.route('**/media/road/scenic-signs.webp',blockScenicSigns);
  // Preserve all previous independent ablations and exact release gates.
  await page.route('**/media/headwall/cliff-photo.png',blockHeadwallPhoto);
  await page.route('**/media/fir/boughs.webp',blockBoughs);
  // Pure, lazy readers shared by both halves; neither touches page state until called.
  const waterPixels=async (width=96,height=54)=>{
   const png=await canvasPixels();
   return page.evaluate(async ([b64,width,height])=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
    const c=document.createElement('canvas');c.width=width;c.height=height;
    const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0,96,54);bitmap.close();
    return Array.from(ctx.getImageData(0,0,width,height).data);
   },[png.toString('base64'),width,height]);
  };
  const roadFootprint=async()=>page.locator('#game').evaluate(e=>[e.dataset.drawCalls,e.dataset.drawTriangles]);
  if(runVisualLandscape){
  await capture('drive');await capture('roots');
  assert.ok(await page.evaluate(async()=>{
   const {loadLakeHorizon,makeLakeHorizon}=await import('/lake-horizon.mjs');
   const baked=loadLakeHorizon(), traced=makeLakeHorizon();
   return baked.length===traced.length&&baked.every((channel,i)=>channel===traced[i]);
  }), 'baked skyline did not match terrain rays on the WebGL browser');
  console.log('PASS baked lake skyline matches browser terrain rays byte-for-byte');
  const otherHours=new Map();
  for(const view of ['shore','dusk','stars']) otherHours.set(view,await capture(view));
  assert.notEqual(otherHours.get('shore'),otherHours.get('dusk'),'dusk did not change the scene');
  const bays=['bay-north','bay-east','bay-west'];
  const terrainFrames=new Map();
  for(const view of bays){
   await capture(view);
   terrainFrames.set(view,await sampleFrame());
   assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/alps-horizon.webp'))),false);
  }
  console.log('PASS dawn bearings use actual terrain against textureless 3D sky');
  const withoutValleyAir=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='valleyAir.install(scene);';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'')});
  };

  const skyOnlyLake=async route=>{
   const res=await route.fetch(),src=await res.text(),
    mark='float ridgeShade=(1.-smoothstep(edge-.043,edge+.023,raySlope))';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'float ridgeShade=0.0*(1.-smoothstep(edge-.043,edge+.023,raySlope))')});
  };
  const analyticLakeDepth=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='const lake=lakeUniforms(drawnSurface);';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'const lake=lakeUniforms();')});
  };
  const airlessFrames=new Map();
  for(const view of ['bay-north','bay-east','bay-west','stars']){
   await capture(view);
   const air=await waterPixels();
   const count=await page.locator('#game').evaluate(e=>[e.dataset.drawCalls,e.dataset.drawTriangles]);
   await page.route('**/game.mjs',withoutValleyAir);
   await capture(view);
   const clear=await waterPixels();
   if(view!=='stars')airlessFrames.set(view,await sampleFrame());
   await page.unroute('**/game.mjs',withoutValleyAir);
   assert.deepEqual(await page.locator('#game').evaluate(e=>[e.dataset.drawCalls,e.dataset.drawTriangles]),count);
   assert.deepEqual(air.slice(0,96*4*4),clear.slice(0,96*4*4),'air affected upper sky at '+view);
   assert.deepEqual(air.slice(96*48*4),clear.slice(96*48*4),'air reached close ground at '+view);
   if(view==='stars'){assert.deepEqual(air,clear,'air affected the night');continue;}
   let changed=0,amount=0,max=0;
   for(let y=8;y<37;y++)for(let x=1;x<95;x++){
    const i=(y*96+x)*4;
    const d=[0,1,2].reduce((sum,c)=>sum+Math.abs(air[i+c]-clear[i+c]),0)/3;
    if(d>3)changed++;
    amount+=d;max=Math.max(max,d);
   }
   console.log('Same-pose dawn atmospheric perspective',view+':',changed,'middle-slope pixels; mean', (amount/(29*94)).toFixed(2),'peak',max.toFixed(2));
   assert.ok(changed>=65&&max<60,'insufficient or excessive dawn-contrast separation at '+view);
  }

  for(const view of ['shore','bay-east','dusk']){
   await capture(view);
   const after=await waterPixels();
   const calls=await page.locator('#game').getAttribute('data-draw-calls');
   await page.route('**/lake.mjs',skyOnlyLake);
   await capture(view);
   const before=await waterPixels();
   await page.unroute('**/lake.mjs',skyOnlyLake);
   assert.equal(await page.locator('#game').getAttribute('data-draw-calls'),calls,'lake reflection added an extra draw');
   assert.deepEqual(before.slice(0,96*10*4),after.slice(0,96*10*4),'water reflection changed the sky');
   let cells=0,mean=0;
   for(let y=16;y<43;y++)for(let x=3;x<93;x++){
    const i=(y*96+x)*4;
    const d=[0,1,2].reduce((t,c)=>t+Math.abs(before[i+c]-after[i+c]),0)/3;
    mean+=d;
    if(d>2)cells++;
   }
   console.log('Same-pose lake skyline in',view+':',cells,'water-region cells, mean RGB',(mean/(27*90)).toFixed(2));
   assert.ok(cells>=45&&mean/(27*90)<23,'ridge reflection missing or overpowering at '+view);
   const budget=await page.locator('#game').evaluate(e=>[e.dataset.drawCalls,e.dataset.drawTriangles]);
   await page.route('**/atmosphere.mjs',analyticLakeDepth);
   await capture(view);
   const original=await waterPixels();
   await page.unroute('**/atmosphere.mjs',analyticLakeDepth);
   assert.deepEqual(await page.locator('#game').evaluate(e=>[e.dataset.drawCalls,e.dataset.drawTriangles]),budget);
   assert.deepEqual(original.slice(0,96*10*4),after.slice(0,96*10*4),'lake depth changed the sky at '+view);
   let edge=0,peak=0,total=0;
   for(let i=0;i<after.length;i+=4){
    const d=[0,1,2].reduce((t,c)=>t+Math.abs(original[i+c]-after[i+c]),0)/3;
    if(d>1)edge++;
    total+=d;peak=Math.max(peak,d);
   }
   assert.ok(peak<36&&total/(96*54)<.40,'lake depth added a broad band or halo at '+view);
   console.log('Same-pose basin depth in',view+':',edge,'visible cells above 1 RGB; peak',peak.toFixed(2));

  }

  const legacyRoad=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='new T.Mesh(roadGeometry(),roadFinish())';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'new T.Mesh(roadGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.96}))')});
  };
  const roadPixels=async()=>{
   const png=await canvasPixels();
   return page.evaluate(async b64=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
    const c=document.createElement('canvas');c.width=128;c.height=72;
    const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0,128,72);bitmap.close();
    return Array.from(ctx.getImageData(36,48,56,24).data);
   },png.toString('base64'));
  };
  for(const view of ['drive','bay-north']){
   await capture(view);
   const after=await roadPixels(),mesh=await roadFootprint(),skyAfter=(await sampleFrame()).pixels.slice(0,32*3*4);
   await page.route('**/road.mjs',legacyRoad);
   await capture(view,'/','idle');
   const before=await roadPixels(),skyBefore=(await sampleFrame()).pixels.slice(0,32*3*4);
   assert.deepEqual(await roadFootprint(),mesh,'road finish changed the geometry budget');
   assert.deepEqual(skyAfter,skyBefore,'road finish affected the sky');
   await page.unroute('**/road.mjs',legacyRoad);
   let changed=0,sum=0;
   for(let i=0;i<before.length;i+=4){
    const delta=[0,1,2].reduce((t,c)=>t+Math.abs(before[i+c]-after[i+c]),0)/3;
    sum+=delta;
    if(delta>2)changed++;
   }
   console.log('Same-pose original road finish',view+':',changed,'foreground cells, mean RGB',(sum/(before.length/4)).toFixed(2));
   assert.ok(changed>=110&&sum/(before.length/4)<23,'road grain is absent or too aggressive at '+view);
  }

  // Real local photo versus procedural fallback, on the same road geometry.
  for(const view of ['drive','bay-north']){
   await capture(view);
   const photographed=await roadPixels(),budget=await roadFootprint();
   const blockPhoto=route=>route.abort();
   await page.route('**/asphalt-macro.webp',blockPhoto);
   await capture(view,'/','fallback');
   const fallback=await roadPixels();
   assert.deepEqual(await roadFootprint(),budget,'photographic material changed the mesh');
   await page.unroute('**/asphalt-macro.webp',blockPhoto);
   let cells=0,sum=0;
   for(let i=0;i<fallback.length;i+=4){
    const d=[0,1,2].reduce((n,c)=>n+Math.abs(fallback[i+c]-photographed[i+c]),0)/3;
    sum+=d;if(d>3)cells++;
   }
   assert.ok(cells>=140&&sum/(fallback.length/4)<28,'photo road is missing or overblown at '+view);
   console.log('Same-pose CC0 asphalt vs offline fallback',view,cells,'cells; mean', (sum/(fallback.length/4)).toFixed(2), 'geometry unchanged');
  }

  const withoutNorthVerge=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='verge=true';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'verge=false')});
  };
  await capture('bay-north');
  const planted=await waterPixels(), plantedBudget=await roadFootprint();
  await page.route('**/landscape.mjs',withoutNorthVerge);
  await capture('bay-north');
  const unplanted=await waterPixels(), bareBudget=await roadFootprint();
  await page.unroute('**/landscape.mjs',withoutNorthVerge);
  assert.deepEqual(planted.slice(0,96*13*4),unplanted.slice(0,96*13*4),'verge affected the sky');
  let vergeCells=0;
  for(let y=26;y<54;y++)for(let x=0;x<96;x++){
   const i=(y*96+x)*4;
   if([0,1,2].reduce((t,c)=>t+Math.abs(planted[i+c]-unplanted[i+c]),0)>9)vergeCells++;
  }
  const [extraDraws,extraFaces]=plantedBudget.map((v,i)=>Number(v)-Number(bareBudget[i]));
  assert.ok(vergeCells>=30,'north verge is not visible at the fixed road camera');
  assert.ok(extraDraws>=0&&extraDraws<=1&&extraFaces>0&&extraFaces<18000,'north verge cost exceeds its budget');
  console.log('Same-pose north verge:',vergeCells,'foreground cells,',extraDraws,'extra draw and',extraFaces,'triangles');

  const withoutCanopy=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='canopy=true';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'canopy=false')});
  };
  for(const view of ['bay-north','bay-east','roots','canopy-dawn','canopy-noon']){
   await capture(view);
   const photo=await waterPixels(),budget=await roadFootprint();
   await page.route('**/landscape.mjs',withoutCanopy);
   await capture(view);
   const clear=await waterPixels();
   await page.unroute('**/landscape.mjs',withoutCanopy);
   assert.deepEqual(await roadFootprint(),budget,'shade added a scene render or geometry');
   assert.deepEqual(photo.slice(0,96*8*4),clear.slice(0,96*8*4),'shade changed the upper sky');
   let changed=0,strongest=0,lightened=0;
   for(let i=0;i<photo.length;i+=4){
    const d=(clear[i]+clear[i+1]+clear[i+2]-photo[i]-photo[i+1]-photo[i+2])/3;
    if(d>2)changed++;
    if(d< -3)lightened++;
    strongest=Math.max(strongest,d);
   }
   console.log('Same-pose local canopy shade',view+':',changed,'affected pixels,',strongest.toFixed(2),'max RGB reduction');
   assert.ok(lightened<3&&strongest<55,'shade altered unrelated lighting: '+view);
   if(view==='canopy-noon')assert.ok(changed>=20,'local noon shade not visible');
  }

  for(const view of ['canopy-dawn','canopy-noon']){
   await capture(view);
   const control=page.locator('#game');
   const p=()=>control.evaluate(({dataset:d})=>[Number(d.qaX),Number(d.qaZ)]);
   const start=await p();
   await page.keyboard.down('KeyW');
   try{
    await page.waitForFunction(([x,z])=>{
     const d=document.querySelector('#game').dataset;
     return d.drawn==='webgl'&&d.qaMode==='walk'&&Math.hypot(+d.qaX-x,+d.qaZ-z)>6.25;
    },start,{timeout:17000});
   }finally{await page.keyboard.up('KeyW');}
   console.log('PASS regular-speed local canopy walk',view,Math.hypot(...(await p()).map((x,i)=>x-start[i])).toFixed(2),'m');
  }

  const bareVerge=async route=>{
   const response=await route.fetch(),src=await response.text(),mark='roadVerge=true';
   assert.ok(src.includes(mark));await route.fulfill({response,body:src.replace(mark,'roadVerge=false')});
  };
  await capture('drive');const gradedVerge=await waterPixels(),vergeBudget=await roadFootprint();
  await page.route('**/landscape.mjs',bareVerge);
  await capture('drive');const bareGrade=await waterPixels();
  await page.unroute('**/landscape.mjs',bareVerge);
  assert.deepEqual(await roadFootprint(),vergeBudget,'verge color added a draw or triangles');
  assert.deepEqual(gradedVerge.slice(0,96*16*4),bareGrade.slice(0,96*16*4),'roadside dust reached the sky');
  let seatedVergeCells=0;
  for(let i=96*21*4;i<gradedVerge.length;i+=4){
   const diff=[0,1,2].reduce((a,c)=>a+Math.abs(gradedVerge[i+c]-bareGrade[i+c]),0)/3;
   if(diff>2.5)seatedVergeCells++;
  }
  assert.ok(seatedVergeCells>=12&&seatedVergeCells<580,'verge affected too little or painted too much terrain');
  console.log('Same-pose road verge:',seatedVergeCells,'ground cells without added geometry');
  await capture('bay-west');const sunriseVerge=await waterPixels();
  await page.route('**/landscape.mjs',bareVerge);
  await capture('bay-west');const sunriseNative=await waterPixels();
  await page.unroute('**/landscape.mjs',bareVerge);
  assert.deepEqual(sunriseVerge,sunriseNative,'roadside grade must not darken the original west dawn ground');
  const withoutNorthCopse=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='copse=true';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'copse=false')});
  };
  for(const view of ['bay-north','roots']){
   await capture(view);
   const canopy=await waterPixels(), canopyBudget=await roadFootprint();
   await page.route('**/landscape.mjs',withoutNorthCopse);
   await capture(view);
   const bare=await waterPixels(), bareCanopyBudget=await roadFootprint();
   await page.unroute('**/landscape.mjs',withoutNorthCopse);
   assert.deepEqual(canopy.slice(0,96*9*4),bare.slice(0,96*9*4),'north copse changed upper sky');
   let cells=0;const rows=new Set(),cols=new Set();
   for(let y=12;y<38;y++)for(let x=0;x<75;x++){
    const i=(y*96+x)*4;
    if([0,1,2].reduce((t,c)=>t+Math.abs(canopy[i+c]-bare[i+c]),0)>9){cells++;rows.add(y);cols.add(x);}
   }
   const [draws,faces]=canopyBudget.map((v,i)=>Number(v)-Number(bareCanopyBudget[i]));
   console.log('Same-pose north copse',view+':',cells,'slope cells across',rows.size,'rows and',cols.size,'columns;',draws,'draws and',faces,'triangles');
   assert.ok(cells>=52&&rows.size>=4&&cols.size>=8,'north copse does not form a readable bank at '+view);
   assert.ok(draws<=8&&faces>0&&faces<33000,'north copse exceeded mid-distance geometry budget at '+view);
  }

  const withoutWestSlope=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='westSlope=true';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'westSlope=false')});
  };
  // This middle-distance bank projects to a thin strip around the
  // horizon, above the close meadow. Don't average it into the foreground.
  const readWestSlope=async()=>{
   const png=await canvasPixels();
   return page.evaluate(async b64=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
    const canvas=document.createElement('canvas');canvas.width=96;canvas.height=54;
    const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,96,54);bitmap.close();
    return Array.from(ctx.getImageData(4,14,88,15).data);
   },png.toString('base64'));
  };
  await capture('bay-west');
  const gradedWest=await readWestSlope(),westDraws=await page.locator('#game').getAttribute('data-draw-calls');
  await page.route('**/landscape.mjs',withoutWestSlope);
  await capture('bay-west');
  const flatWest=await readWestSlope();
  const changedRows=new Set();let gradedCells=0,sumGrade=0;
  for(let i=0;i<flatWest.length;i+=4){
   const d=[0,1,2].reduce((sum,c)=>sum+Math.abs(flatWest[i+c]-gradedWest[i+c]),0)/3;
   sumGrade+=d;
   if(d>2.5){gradedCells++;changedRows.add(Math.floor(i/(4*88)));}
  }
  assert.equal(await page.locator('#game').getAttribute('data-draw-calls'),westDraws,'west slope changed draw calls');
  console.log('Same-pose west terrain grade:',gradedCells,'changed slope cells across',changedRows.size,'rows, mean RGB',(sumGrade/(flatWest.length/4)).toFixed(2));
  assert.ok(gradedCells>=55&&changedRows.size>=4,'west terrain grade does not cover the middle slope');
  const ungradedEast=await capture('bay-east');
  assert.equal(ungradedEast,terrainFrames.get('bay-east').signature,'west slope changed the east-facing view');
  await page.unroute('**/landscape.mjs',withoutWestSlope);

  // Isolate geometry relief at the fixed west camera after material QA.
  const withoutWestContour=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='raw+westContour(x,z,raw,d)';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'raw')});
  };
  await page.route('**/world-core.mjs',withoutWestContour);
  await capture('bay-west');
  const syntheticWest=await readWestSlope();
  let reliefCells=0;
  const reliefRows=new Set();
  for(let i=0;i<syntheticWest.length;i+=4){
   const gap=[0,1,2].reduce((sum,c)=>sum+Math.abs(syntheticWest[i+c]-gradedWest[i+c]),0)/3;
   if(gap>7){reliefCells++;reliefRows.add(Math.floor(i/(4*88)));}
  }
  console.log('Same-pose west contour:',reliefCells,'changed relief cells across',reliefRows.size,'rows');
  assert.ok(reliefCells>=100&&reliefRows.size>=5,'new relief does not visibly reshape the west view');
  await page.unroute('**/world-core.mjs',withoutWestContour);

  const legacyTerrain=async route=>{
   const res=await route.fetch();
   // Restore only the old terrain albedo to isolate it from the new sky.
   const original=await res.text();
   assert.ok(original.includes('applyGroundDetail(groundMaterial);'));
   const body=original.replace('meadowFloor=true','meadowFloor=false').replace('meadowCarpet=true','meadowCarpet=false').replace('applyGroundDetail(groundMaterial);','groundMaterial.color.setHex(0xd4cdbe);');
   await route.fulfill({response:res,body});
  };
  const band=(frame,y0,y1)=>{
   const luma=[];
   for(let y=y0;y<y1;y++)for(let x=7;x<25;x++){
    const i=(y*32+x)*4,[r,g,b]=frame.pixels.slice(i,i+3);
    luma.push(.2126*r+.7152*g+.0722*b);
   }
   return luma.sort((a,b)=>a-b)[Math.floor(luma.length/2)];
  };
  const withoutDawnFill=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='const dawnFill=dawnSkyFill(sy,Math.cos(a),mist);';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'const dawnFill=0;')});
  };
  await page.route('**/atmosphere.mjs',withoutDawnFill);
  for(const [view,y0,y1] of [['bay-west',11,15],['bay-east',9,13]]){
   await capture(view);
   const before=await sampleFrame(),after=terrainFrames.get(view);
   const gain=band(after,y0,y1)-band(before,y0,y1);
   console.log('Same-place dawn terrain luma gain',view+':',gain.toFixed(2));
   assert.ok(gain>(view==='bay-west'?2:1)&&gain<24,'dawn fill not visible or too bright: '+view);
   assert.ok(Math.abs(band(after,0,3)-band(before,0,3))<.5,'dawn fill changed the visible sky');
  }
  for(const view of ['shore','dusk','stars']){
   assert.equal(await capture(view),otherHours.get(view),'unrelated lighting period changed: '+view);
  }
  await page.unroute('**/atmosphere.mjs',withoutDawnFill);
  console.log('PASS dawn terrain fill preserves midday, sunset and starlight');
  // The old terrain-albedo comparison predates the photographed meadow.
  // Disable the dependent meadow shader on BOTH sides, so the old base
  // material improvement is still tested in its own isolated conditions.
  const noMeadow=async route=>{
   const res=await route.fetch(),src=await res.text();
   assert.ok(src.includes('meadowFloor=true'));
   await route.fulfill({response:res,body:src.replace('meadowFloor=true','meadowFloor=false').replace('meadowCarpet=true','meadowCarpet=false')});
  };
  const baseTerrain=new Map();
  await page.route('**/landscape.mjs',noMeadow);
  for(const view of bays){await capture(view,'/','ready','idle');baseTerrain.set(view,await sampleFrame());}
  await page.unroute('**/landscape.mjs',noMeadow);
  await page.route('**/landscape.mjs',legacyTerrain);
  for(const view of bays){
   await capture(view,'/','ready','idle');
   const old=await sampleFrame(),current=baseTerrain.get(view);
   const before=band(old,13,17),after=band(current,13,17);
   console.log('Median displayed terrain-band luma at',view+':',before.toFixed(1),'to',after.toFixed(1));
   assert.ok(Math.abs(band(old,0,4)-band(current,0,4))<3,'terrain correction unexpectedly changed the sky');
   if(view==='bay-west'){
    assert.ok(after>before+8&&after<180,'west bank is still crushed or overexposed');
   }
  }
  await page.unroute('**/landscape.mjs',legacyTerrain);
  // The two ridge shells should actually contribute to the draw and not be
  // facing away from the camera. Compare only the upper two-thirds, in place.
  const hideRidges=async route=>{
   const res=await route.fetch(),before=await res.text();
   assert.ok(before.includes('addRidges(scene);'));
   await route.fulfill({response:res,body:before.replace('addRidges(scene);','')});
  };
  // Isolate geometry contrast; the dawn-air pass has an independent probe.
  await page.route('**/game.mjs',withoutValleyAir);
  await page.route('**/landscape.mjs',hideRidges);
  let ridgeViews=0;
  for(const view of bays){
   await capture(view);
   const bare=await sampleFrame(),composed=airlessFrames.get(view),pixels=32*12*4;
   const delta=bare.pixels.slice(0,pixels).reduce((acc,v,i)=>acc+(i%4===3?0:Math.abs(v-composed.pixels[i])),0)/(pixels*.75);
   console.log('Same-pose ridge contribution at',view+':',delta.toFixed(2));
   if(delta>1.0)ridgeViews++;
   assert.ok(Math.abs(band(bare,0,2)-band(composed,0,2))<5,'ridges unexpectedly fill the top sky');
  }
  await page.unroute('**/landscape.mjs',hideRidges);
  await page.unroute('**/game.mjs',withoutValleyAir);
  assert.ok(ridgeViews>=2,'new ridges appear in fewer than two bay headings');
  const failFoliage=route=>route.abort();
  await page.route('**/media/fir/tree.bin',failFoliage);
  for(const view of ['bay-north','bay-east']){
   await page.goto(url+'/?qa=1&view='+view);
   await page.locator('#game[data-drawn="webgl"][data-fir="fallback"][data-qa-firs="0"]').waitFor({timeout:15000});
   const archivedTree=await sampleFrame(),licensedTree=terrainFrames.get(view);
   const changed=archivedTree.pixels.reduce((sum,v,i)=>sum+(i%4===3?0:Math.abs(v-licensedTree.pixels[i])),0)/(archivedTree.pixels.length*.75);
   console.log('Same-pose grove contribution at',view+':',changed.toFixed(2));
   assert.ok(changed>.65&&archivedTree.colors>12,'grove did not change the rendered view or the fallback failed');
   assert.ok(Math.abs(band(archivedTree,0,2)-band(licensedTree,0,2))<8,'foreground grove unexpectedly obscures the upper sky');
  }
  await page.unroute('**/media/fir/tree.bin',failFoliage);
  console.log('PASS four nearby fir specimens with an intact offline fallback');
  const restoreSpindles=async route=>{
   const res=await route.fetch(),src=await res.text();
   assert.ok(src.includes('createLand(scene);'));
   await route.fulfill({response:res,body:src.replace('createLand(scene);','createLand(scene,{matureTrees:false});')});
  };
  await page.route('**/game.mjs',restoreSpindles);
  for(const view of ['bay-north','bay-east']){
   await capture(view);
   const before=await sampleFrame(),after=terrainFrames.get(view);
   let delta=0,count=0;
   for(let y=0;y<12;y++)for(let x=12;x<32;x++)for(let c=0;c<3;c++){
    const i=(y*32+x)*4+c;delta+=Math.abs(before.pixels[i]-after.pixels[i]);count++;
   }
   console.log('Mature spruce contribution at',view+':',(delta/count).toFixed(2));
   assert.ok(delta/count>.4,'foreground spruce profile did not change its intended view');
  }
  await page.unroute('**/game.mjs',restoreSpindles);
  // Isolate the branch silhouettes against the previous mature crown,
  // keeping trunks, terrain, lighting and render scale identical.
  const withoutSprigs=async route=>{
   const res=await route.fetch(),src=await res.text(),flag='needleSprigs=true';
   assert.ok(src.includes(flag));
   await route.fulfill({response:res,body:src.replace(flag,'needleSprigs=false')});
  };
  const restoreFans=async route=>{
   const res=await route.fetch(),src=await res.text();
   const mark='hangingBoughs=true';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'hangingBoughs=false')});
  };
  for(const view of ['bay-north','bay-east']){
   await page.route('**/landscape.mjs',withoutSprigs);
   await capture(view);const newBoughs=await waterPixels(),budget=await roadFootprint();
   await page.unroute('**/landscape.mjs',withoutSprigs);
   await page.route('**/landscape.mjs',restoreFans);
   await capture(view);const fans=await waterPixels(),oldBudget=await roadFootprint();
   await page.unroute('**/landscape.mjs',restoreFans);
   let changed=0;
   for(let y=0;y<50;y++)for(let x=24;x<96;x++){
    const i=(y*96+x)*4;
    if([0,1,2].reduce((n,c)=>n+Math.abs(newBoughs[i+c]-fans[i+c]),0)>12)changed++;
   }
   const [draws,faces]=budget.map((q,i)=>Number(q)-Number(oldBudget[i]));
   console.log('Same-pose hanging spruce boughs:',view,changed,'crown cells,',draws,'draws and',faces,'triangles');
   assert.ok(changed>=36,'new hanging branches are not visible at '+view);
   assert.ok(draws===0&&faces>0&&faces<13000,'hanging boughs exceed the foreground geometry budget');
  }
  let changedSprigViews=0;
  for(const view of ['bay-north','bay-east']){
   await capture(view);
   assert.equal(await page.locator('#game').getAttribute('data-qa-needles'),'ready');
   assert.equal(await page.locator('#game').getAttribute('data-qa-sprigs'),'2');
   const needles=await waterPixels(),budget=await roadFootprint();
   await page.route('**/landscape.mjs',withoutSprigs);
   await capture(view);
   const solid=await waterPixels(),bareBudget=await roadFootprint();
   await page.unroute('**/landscape.mjs',withoutSprigs);
   assert.equal(await page.locator('#game').getAttribute('data-qa-sprigs'),'0');
   const [draws,faces]=budget.map((q,i)=>Number(q)-Number(bareBudget[i]));
   let cells=0;
   for(let i=0;i<needles.length;i+=4){
    if([0,1,2].reduce((t,c)=>t+Math.abs(needles[i+c]-solid[i+c]),0)>9)cells++;
   }
   assert.ok(draws<=2&&draws>=0&&faces>=0&&faces<=1800,'close needle sprays exceeded the bounded draw budget');
   if(cells>=7)changedSprigViews++;
   console.log('Same-pose mature needle detail',view,cells,'changed cells;',draws,'draws',faces,'faces');
  }
  assert.equal(changedSprigViews,2,'sprig detail did not read at both fixed headings');
  const sparseFir=async route=>{
   const res=await route.fetch(),src=await res.text(),flag='fullCrown=true';
   assert.ok(src.includes(flag));
   await route.fulfill({response:res,body:src.replace(flag,'fullCrown=false')});
  };
  for(const view of ['bay-north','bay-east']){
   await capture(view);
   assert.equal(await page.locator('#game').getAttribute('data-qa-fir-fill'),'3');
   const full=await waterPixels(),budget=await roadFootprint();
   await page.route('**/fir.mjs',sparseFir);
   await capture(view);
   const bare=await waterPixels(),oldBudget=await roadFootprint();
   await page.unroute('**/fir.mjs',sparseFir);
   assert.equal(await page.locator('#game').getAttribute('data-qa-fir-fill'),'0');
   const [draws,faces]=budget.map((q,i)=>Number(q)-Number(oldBudget[i]));
   let cells=0;
   for(let i=0;i<full.length;i+=4)if([0,1,2].reduce((t,c)=>t+Math.abs(full[i+c]-bare[i+c]),0)>9)cells++;
   assert.ok(draws>=1&&draws<=3&&faces>=1000&&faces<=4350,'localized mature fir mesh budget');
   assert.ok(cells>=12,'interleaved fir boughs must read at '+view);
   console.log('Same-pose fuller fir crown',view,cells,'changed cells;',draws,'draws',faces,'faces');
  }
  const flatCliff=async route=>{
   const res=await route.fetch(),src=await res.text();
   assert.ok(src.includes('createLand(scene);'));
   await route.fulfill({response:res,body:src.replace('createLand(scene);','createLand(scene,{bandedCliff:false});')});
  };
  await page.route('**/game.mjs',flatCliff);
  await capture('bay-east');const bareCliff=await sampleFrame(),layeredCliff=terrainFrames.get('bay-east');
  await page.unroute('**/game.mjs',flatCliff);
  let shape=0,regions=0;
  for(let y=3;y<10;y++)for(let x=0;x<16;x++){
   const i=(y*32+x)*4;
   const rgb=[0,1,2].reduce((s,c)=>s+Math.abs(bareCliff.pixels[i+c]-layeredCliff.pixels[i+c]),0)/3;
   shape+=rgb;if(rgb>2)regions++;
  }
  console.log('Same-pose headwall albedo at east bay:',(shape/112).toFixed(2),'RGB and',regions,'affected slope cells');
  assert.ok(shape/112>.20&&regions>=4,'new limestone color does not read from the east bay');



  console.log("PASS visible ridge geometry in",ridgeViews,"of",bays.length,"fixed views");
  await capture('bay-car');const parkedWagon=await sampleFrame();
  const hideWagon=async route=>{
   const res=await route.fetch(),src=await res.text();
   assert.ok(src.includes('batch(car);scene.add(car);'));
   await route.fulfill({response:res,body:src.replace('batch(car);scene.add(car);','batch(car);')});
  };
  await page.route('**/vehicle.mjs',hideWagon);
  await capture('bay-car');const emptyRoad=await sampleFrame();
  await page.unroute('**/vehicle.mjs',hideWagon);
  let vehicleDiff=0,vehiclePixels=0,visibleFootprint=0;
  for(let y=5;y<16;y++)for(let x=7;x<25;x++){
   const i=(y*32+x)*4;
   const rgb=[0,1,2].reduce((sum,c)=>sum+Math.abs(parkedWagon.pixels[i+c]-emptyRoad.pixels[i+c]),0)/3;
   vehicleDiff+=rgb;vehiclePixels++;
   if(rgb>7)visibleFootprint++;
  }
  console.log('Same-pose wagon contribution, stationary at the bay:',(vehicleDiff/vehiclePixels).toFixed(2),'and',visibleFootprint,'distinct foreground cells');
  // A slate car against dawn-dark asphalt should not have to be bright to
  // pass. Require a screen footprint as well as the mean pixel difference.
  assert.ok(vehicleDiff/vehiclePixels>4&&visibleFootprint>=18,'the wagon has no recognizable pixel footprint in its parked review view');
  console.log('PASS wagon geometry in the near review pose');
  await capture('bay-car');
  const groundedWagon=await waterPixels(),groundedBudget=await roadFootprint();
  const wagonSwitch=flag=>async route=>{
   const response=await route.fetch(),source=await response.text();
   assert.ok(source.includes(flag+'=true'));
   await route.fulfill({response,body:source.replace(flag+'=true',flag+'=false')});
  };
  const barePanels=wagonSwitch('panelFinish'),bareGround=wagonSwitch('wagonShadow');
  await page.route('**/vehicle.mjs',barePanels);
  await page.route('**/landscape.mjs',bareGround);
  await capture('bay-car');
  const oldFinish=await waterPixels();
  await page.unroute('**/vehicle.mjs',barePanels);
  await page.unroute('**/landscape.mjs',bareGround);
  assert.deepEqual(await roadFootprint(),groundedBudget,'temporary panel and contact ablation changed frame geometry');
  assert.deepEqual(oldFinish.slice(0,96*10*4),groundedWagon.slice(0,96*10*4),'wagon finish reached the sky');
  let wagonFinishCells=0;
  for(let y=14;y<54;y++)for(let x=0;x<96;x++){
   const i=(y*96+x)*4;
   if([0,1,2].reduce((n,c)=>n+Math.abs(oldFinish[i+c]-groundedWagon[i+c]),0)>9)wagonFinishCells++;
  }
  assert.ok(wagonFinishCells>=28,'wagon contact and body panels do not read at the parked camera');
  console.log('Grounded wagon finish:',wagonFinishCells,'local pixels, draw/face budget unchanged');


  const westRoi=async()=>{
   const png=await canvasPixels();
   return await page.evaluate(async b64=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;
    const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,160,90);bitmap.close();
    return Array.from(ctx.getImageData(24,48,112,32).data);
   },png.toString('base64'));
  };
  await capture('bay-west');const plantedWest=await westRoi();
  const withRockContact=await waterPixels(192,108),rockBudget=await roadFootprint();
  const suspendedBoulders=async route=>{
   const res=await route.fetch(),src=await res.text(),mark='groundedBoulders=true';
   assert.ok(src.includes(mark));
   await route.fulfill({response:res,body:src.replace(mark,'groundedBoulders=false')});
  };
  await page.route('**/landscape.mjs',suspendedBoulders);
  await capture('bay-west');
  const withoutRockContact=await waterPixels(192,108);
  await page.unroute('**/landscape.mjs',suspendedBoulders);
  assert.deepEqual(await roadFootprint(),rockBudget,'rock seating changed draw or triangle budget');
  // An isolated speck previously above a ridge can move against a sky
  // pixel. Guard against broad sky/foreground changes, not that movement.
  let rockCells=0,skyCells=0,skyDelta=0,foregroundCells=0,foregroundDelta=0;
  for(let y=0;y<108;y++)for(let x=0;x<192;x++){
   const i=(y*192+x)*4;
   const d=[0,1,2].reduce((sum,c)=>sum+Math.abs(withRockContact[i+c]-withoutRockContact[i+c]),0)/3;
   if(d>1)rockCells++;
   if(y<12&&x>=52&&x<132){skyDelta+=d;if(d>1)skyCells++;}
   if(y>=77){foregroundDelta+=d;if(d>1)foregroundCells++;}
  }
  console.log('Rock-isolation sky/foreground changes:',{skyCells,skyDelta,foregroundCells,foregroundDelta});
  assert.ok(skyCells<=8&&skyDelta/960<.18,'rock seating changed the sky broadly');
  assert.ok(foregroundCells<=4&&foregroundDelta/(192*31)<.04,'rock seating changed the foreground');
  assert.ok(rockCells>0&&rockCells<700,'isolated West rock contact effect is missing or not localized');
  console.log('Same-pose rock contact in bay-west:',rockCells,'slope sample cells above 1 RGB');

  const hideMeadow=async route=>{
   const res=await route.fetch(),src=await res.text();
   assert.ok(src.includes('westMeadow(shoreWalk,rocks)'));
   await route.fulfill({response:res,body:src.replace('westMeadow(shoreWalk,rocks)','{tufts:[],forbs:[]}')});
  };
  await page.route('**/landscape.mjs',hideMeadow);
  await capture('bay-west');const bareWest=await westRoi();
  await page.unroute('**/landscape.mjs',hideMeadow);
  let cells=0;const rows=new Set();
  for(let i=0;i<plantedWest.length;i+=4){
   const change=[0,1,2].reduce((s,c)=>s+Math.abs(plantedWest[i+c]-bareWest[i+c]),0)/3;
   if(change>4){cells++;rows.add(Math.floor(i/(4*112)));}
  }
  console.log('Same-pose west meadow contribution:',cells,'foreground pixels across',rows.size,'rows');
  assert.ok(cells>=24&&rows.size>=4,'the meadow is not visible across the west foreground');
  // Ablate only the trail material, restoring the original strip at the
  // same camera, clock and player position. The deck stays in both scenes.
  const legacyTrail=async route=>{
   const response=await route.fetch(),source=await response.text(),flag='lakesideGravel=true';
   assert.ok(source.includes(flag),'trail feature switch missing');
   await route.fulfill({response,body:source.replace(flag,'lakesideGravel=false')});
  };
  await capture('bay-east');
  const gravel=await waterPixels(),gravelBudget=(await roadFootprint()).map(Number);
  await page.route('**/landscape.mjs',legacyTrail);
  await capture('bay-east');
  const strip=await waterPixels(),stripBudget=(await roadFootprint()).map(Number);
  await page.unroute('**/landscape.mjs',legacyTrail);
  const delta=gravelBudget.map((v,i)=>v-stripBudget[i]);
  assert.deepEqual(delta,[-1,-32],'gravel path did not replace the old raised draw');
  let changedTrail=0;
  for(let y=23;y<42;y++)for(let x=12;x<51;x++){
   const i=(y*96+x)*4;
   if([0,1,2].reduce((n,c)=>n+Math.abs(gravel[i+c]-strip[i+c]),0)>9)changedTrail++;
  }
  assert.ok(changedTrail>=4,'gravel path is not visible from the lay-by');
  assert.deepEqual(gravel.slice(0,96*12*4),strip.slice(0,96*12*4),'gravel changed the upper sky');
  console.log('Feathered trail at 113 degrees:',changedTrail,'near-ground cells; draw/triangle change',delta);

  const scatteredShore=async route=>{
   const response=await route.fetch(),source=await response.text(),flag='shorePlants=true';
   assert.ok(source.includes(flag),'shore plant test switch missing');
   await route.fulfill({response,body:source.replace(flag,'shorePlants=false')});
  };
  await capture('bay-east');
  const drifts=await waterPixels(),driftBudget=await roadFootprint();
  await page.route('**/landscape.mjs',scatteredShore);
  await capture('bay-east');
  const scattered=await waterPixels();
  await page.unroute('**/landscape.mjs',scatteredShore);
  assert.deepEqual(await roadFootprint(),driftBudget,'shore drifts exceeded the original rendering budget');
  assert.deepEqual(drifts.slice(0,96*12*4),scattered.slice(0,96*12*4),'shore plants changed the upper sky');
  let driftCells=0;
  for(let y=19;y<51;y++)for(let x=0;x<59;x++){
   const i=(y*96+x)*4;
   if([0,1,2].reduce((n,c)=>n+Math.abs(drifts[i+c]-scattered[i+c]),0)>9)driftCells++;
  }
  assert.ok(driftCells>=12,'shore drifts are missing at the lay-by camera');
  console.log('Shore drifts versus original scatter:',driftCells,'terrain cells, no geometry budget increase');

  // Same parked pose and materials with the original vehicle detail set.
  await capture('bay-car');
  const crafted=await waterPixels(),craftedBudget=(await roadFootprint()).map(Number);
  const oldDetails=wagonSwitch('craftedDetails');
  await page.route('**/vehicle.mjs',oldDetails);
  await capture('bay-car');
  const basic=await waterPixels(),basicBudget=(await roadFootprint()).map(Number);
  await page.unroute('**/vehicle.mjs',oldDetails);
  assert.deepEqual(crafted.slice(0,96*10*4),basic.slice(0,96*10*4),'vehicle detail affected high sky');
  let newCarCells=0;
  for(let i=0;i<crafted.length;i+=4)if([0,1,2].reduce((n,c)=>n+Math.abs(crafted[i+c]-basic[i+c]),0)>9)newCarCells++;
  const [extraDraw,extraFace]=craftedBudget.map((n,i)=>n-basicBudget[i]);
  assert.ok(extraDraw===0&&extraFace<=0&&extraFace>=-250,'crafted wagon exceeded the old mesh budget');
  assert.ok(newCarCells>=70,'crafted wagon is not visible at the parked pose');
  console.log('Same-pose crafted wagon',newCarCells,'changed cells, draw/face difference',extraDraw,extraFace);

  await capture('bay-west');
  const turf=await waterPixels(),turfBudget=await roadFootprint();
  const blockTurf=route=>route.abort();
  await page.route('**/leafy-grass-normal.webp',blockTurf);
  await capture('bay-west','/','ready','fallback');
  const bareTurf=await waterPixels();
  await page.unroute('**/leafy-grass-normal.webp',blockTurf);
  assert.deepEqual(await roadFootprint(),turfBudget,'meadow material added geometry');
  assert.deepEqual(turf.slice(0,96*10*4),bareTurf.slice(0,96*10*4),'meadow material affected sky');
  let turfCells=0,turfDiff=0;
  for(let i=0;i<turf.length;i+=4){
   const delta=[0,1,2].reduce((n,c)=>n+Math.abs(turf[i+c]-bareTurf[i+c]),0)/3;
   turfDiff+=delta;if(delta>4)turfCells++;
  }
  assert.ok(turfCells>=80&&turfDiff/(turf.length/4)<12,'leafy ground material missing or too aggressive');
  console.log('Same-pose CC0 meadow vs offline fallback',turfCells,'cells; mean',(turfDiff/(turf.length/4)).toFixed(2));

  const noCarpet=async route=>{
   const res=await route.fetch(),src=await res.text();assert.ok(src.includes('meadowCarpet=true'));
   await route.fulfill({response:res,body:src.replace('meadowCarpet=true','meadowCarpet=false')});
  };
  for(const view of ['bay-west','drive']){
   await capture(view);
   const planted=await waterPixels(),budget=(await roadFootprint()).map(Number),count=Number(await page.locator('#game').getAttribute('data-qa-carpet-count'));
   assert.ok(count>=400&&count<=2700,'local grass instance count outside range at '+view);
   await page.route('**/landscape.mjs',noCarpet);
   await capture(view);
   assert.equal(await page.locator('#game').getAttribute('data-qa-carpet-count'),'0');
   const before=await waterPixels(),bare=(await roadFootprint()).map(Number);
   await page.unroute('**/landscape.mjs',noCarpet);
   const [draws,faces]=budget.map((n,i)=>n-bare[i]);
   assert.equal(draws,1);assert.equal(faces,count*24);
   assert.deepEqual(planted.slice(0,96*10*4),before.slice(0,96*10*4),'grass changed the sky');
   let cells=0;
   for(let i=0;i<planted.length;i+=4)if([0,1,2].reduce((n,c)=>n+Math.abs(planted[i+c]-before[i+c]),0)>9)cells++;
   assert.ok(cells>=35,'new near grass not visible at '+view);
   console.log('Same-pose local meadow carpet',view,cells,'cells;',count,'clumps;',draws,faces);
  }

  if(v13Root){
   const previous=await import(pathToFileURL(resolve(v13Root,'visual-check.mjs')).href);
   const current=await import(pathToFileURL(resolve(root,'visual-check.mjs')).href);
   const frameState=()=>page.locator('#game').evaluate(({dataset:d})=>
    [d.qaX,d.qaZ,d.qaGround,d.qaPerspective,d.qaMode,d.qaMist]);
   const sample=async(view,route)=>{
    await capture(view,route);
    await page.waitForFunction(()=>performance.getEntriesByType('resource')
     .some(r=>r.name.endsWith('/forest_ground_04-color.webp')&&r.responseEnd>0));
    return {pixels:await waterPixels(),state:await frameState(),budget:(await roadFootprint()).map(Number)};
   };
   const region=(a,b,x0,x1,y0,y1)=>{
    let sum=0,above=0;const count=(x1-x0)*(y1-y0);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
     const i=(y*96+x)*4;
     const rgb=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;
     sum+=rgb;if(rgb>4)above++;
    }
    return {mean:Number((sum/count).toFixed(2)),above,count};
   };
   let readableMeadow=0;
   for(const view of [...bays,'drive','shore','bay-car']){
    const params=new URLSearchParams({view});
    assert.deepEqual(current.visualCheck(params),previous.visualCheck(params),'release camera changed at '+view);
    const before=await sample(view,'/released-v13/');
    const after=await sample(view,'/');
    assert.deepEqual(after.state,before.state,'release player or camera state differs at '+view);
    assert.ok([...before.budget,...after.budget].every(n=>Number.isFinite(n)&&n>0),'missing native draw counters');
    const [draws,faces]=after.budget.map((n,i)=>n-before.budget[i]);
    assert.ok(draws>=0&&draws<=1&&faces>=0&&faces<=64800,'meadow carpet exceeded cumulative draw/face budget at '+view);
    const bands={highSky:region(before.pixels,after.pixels,26,66,0,6),
     upper:region(before.pixels,after.pixels,0,96,0,18),
     middle:region(before.pixels,after.pixels,0,96,18,36),
     foreground:region(before.pixels,after.pixels,0,96,36,54)};
    assert.ok(bands.highSky.mean<2,'unchanged high sky differs from v13 at '+view);
    if(['bay-north','bay-west','drive'].includes(view)&&bands.middle.above+bands.foreground.above>=40)readableMeadow++;
    if(view==='bay-west')assert.ok(bands.middle.above+bands.foreground.above>=100,'meadow carpet not visible');
    if(view==='drive'||view==='bay-north'){
     const road=region(before.pixels,after.pixels,40,64,43,54);
     assert.equal(road.mean,0,'meadow material changed paved road');
    }
    if(view==='shore')assert.deepEqual(after.pixels,before.pixels,'unrelated lake-facing view changed');
    assert.ok(bands.upper.mean<1,'meadow floor changed unrelated upper scenery');
    // Diagnostics only: a larger difference is not a prettier or faster frame.
    console.log('Exact v13 regional comparison',view,JSON.stringify({bands,draws,faces}));
   }
   assert.ok(readableMeadow>=2,'new meadow floor must read in more than one vista');
  }
  console.log('PASS historical landscape and exact v13 comparisons');
  }
  if(runVisualReleaseDetail){
  // Enable the actual new runtime after preserving all v13 and v14
  // independent gates above. Compare the same fixed camera and clock.
  const noMidBoughs=async route=>{
   const r=await route.fetch(),src=await r.text(),mark='midBoughs=true';
   assert.ok(src.includes(mark),'middle canopy ablation marker missing');
   await route.fulfill({response:r,body:src.replace(mark,'midBoughs=false')});
  };
  // v15 near-tree A/B is independent of the new middle-range tier.
  await page.route(url+'/landscape.mjs',noMidBoughs);
  await page.unroute('**/media/fir/boughs.webp',blockBoughs);
  const state=()=>page.locator('#game').evaluate(({dataset:d})=>
   [d.qaX,d.qaZ,d.qaGround,d.qaPerspective,d.qaMode,d.qaMist]);
  const newBoughSample=async(view,route='/',ready=true)=>{
   await capture(view,route);
   if(route==='/')await page.locator('#game[data-qa-boughs="'+(ready?'ready':'fallback')+'"]').waitFor({timeout:12000});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   return {pixels:await waterPixels(),state:await state(),budget:(await roadFootprint()).map(Number),
    count:Number(await page.locator('#game').getAttribute('data-qa-bough-count')??0)};
  };
  const newCamera=await import(pathToFileURL(resolve(root,'visual-check.mjs')).href);
  const oldCamera=v14Root?await import(pathToFileURL(resolve(v14Root,'visual-check.mjs')).href):null;
  let readableBoughs=0;
  for(const view of ['bay-north','bay-east','drive']){
   if(oldCamera)assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),oldCamera.visualCheck(new URLSearchParams({view})));
   const after=await newBoughSample(view);
   assert.ok(after.count>0&&after.count<=130,'near bough instance budget at '+view);
   await page.route('**/media/fir/boughs.webp',blockBoughs);
   const fallback=await newBoughSample(view,'/',false);
   await page.unroute('**/media/fir/boughs.webp',blockBoughs);
   assert.equal(fallback.count,0);
   assert.deepEqual(after.state,fallback.state);
   if(v14Root&&view==='bay-north'){
    const release=await newBoughSample(view,'/released-v14/');
    assert.deepEqual(fallback.state,release.state);
    assert.deepEqual(fallback.budget,release.budget);
    assert.deepEqual(fallback.pixels,release.pixels,'failed atlas must retain exact v14 frame');
   }
   const [draws,faces]=after.budget.map((n,i)=>n-fallback.budget[i]);
   let cells=0,mean=0;
   for(let i=0;i<after.pixels.length;i+=4){
    const rgb=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-fallback.pixels[i+c]),0);
    if(rgb>12)cells++;
    mean+=rgb/3;
   }
   if(cells>=35)readableBoughs++;
   assert.ok(draws>=-2&&draws<=4&&faces>=-18000&&faces<=22000,'near boughs exceeded draw/triangle bounds at '+view);
   if(view==='bay-north'||view==='drive'){
    for(let y=45;y<54;y++)for(let x=40;x<64;x++){
     const i=(y*96+x)*4;
     assert.deepEqual(after.pixels.slice(i,i+4),fallback.pixels.slice(i,i+4),'new tree boughs changed the paved road');
    }
   }
   console.log('Photographic crown A/B',view,cells,'cells; mean',+(mean/(96*54)).toFixed(2),';',after.count,'near trees;',draws,'draws;',faces,'triangles');
  }
  assert.ok(readableBoughs>=2,'new branch silhouettes must be visible from at least two fixed views');
  await page.unroute(url+'/landscape.mjs',noMidBoughs);
  // The middle tier changes geometry/material only, never the tree
  // positions, player, road, near tier or distant forest placement.
  async function middleFrame(view,route='/',expectMid=false){
   const result=await newBoughSample(view,route);
   if(route!=='/')await page.locator('#game[data-qa-boughs="ready"]').waitFor({timeout:12000});
   if(expectMid)await page.locator('#game[data-qa-mid-boughs="ready"]').waitFor({timeout:12000});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   return {...result,pixels:await waterPixels(),budget:(await roadFootprint()).map(Number),
    count:Number(await page.locator('#game').getAttribute('data-qa-bough-count')),
    mid:Number(await page.locator('#game').getAttribute('data-qa-mid-bough-count')??0)};
  }
  const v15Camera=v15Root?await import(pathToFileURL(resolve(v15Root,'visual-check.mjs')).href):null;
  let visibleMiddle=0;
  for(const view of ['bay-north','drive']){
   if(v15Camera)assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),v15Camera.visualCheck(new URLSearchParams({view})));
   const after=await middleFrame(view,'/',true);
   assert.ok(after.mid>20&&after.mid<2200,'middle tier count outside scene bounds');
   await page.route(url+'/landscape.mjs',noMidBoughs);
   const before=await middleFrame(view);
   await page.unroute(url+'/landscape.mjs',noMidBoughs);
   assert.equal(before.mid,0);assert.equal(after.count,before.count);
   assert.deepEqual(after.state,before.state);
   if(v15Root&&view==='drive'){
    const release=await middleFrame(view,'/released-v15/');
    assert.deepEqual(before.state,release.state);
    assert.deepEqual(before.budget,release.budget);
    assert.deepEqual(before.pixels,release.pixels,'middle-disabled frame must match released v15');
   }
   if(view==='drive'){
    const blockMiddle=route=>route.abort();
    await page.route('**/media/fir/boughs-mid.png',blockMiddle);
    await capture(view);
    await page.locator('#game[data-qa-mid-boughs="fallback"]').waitFor({timeout:12000});
    assert.equal(Number(await page.locator('#game').getAttribute('data-qa-mid-bough-count')),0);
    assert.equal(Number(await page.locator('#game').getAttribute('data-qa-bough-count')),after.count);
    assert.deepEqual((await roadFootprint()).map(Number),before.budget);
    await page.unroute('**/media/fir/boughs-mid.png',blockMiddle);
    console.log('PASS middle atlas offline fallback preserves near photographic crowns');
   }
   const [draws,faces]=after.budget.map((x,i)=>x-before.budget[i]);
   assert.ok(draws>=-1&&draws<=2&&Math.abs(faces)<=9000,'middle canopy exceeded draw/triangle bounds');
   let cells=0,mean=0;
   for(let i=0;i<after.pixels.length;i+=4){
    const rgb=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0);
    if(rgb>12)cells++;mean+=rgb/3;
   }
   if(cells>=20)visibleMiddle++;
   for(let y=45;y<54;y++)for(let x=40;x<64;x++){
    const i=(y*96+x)*4;
    assert.deepEqual(after.pixels.slice(i,i+4),before.pixels.slice(i,i+4),'middle canopy changed central paved road');
   }
   console.log('Photographic middle crown A/B',view,cells,'cells; mean',+(mean/(96*54)).toFixed(2),';',after.mid,'middle trees;',draws,'draws;',faces,'triangles');
  }
  assert.ok(visibleMiddle===2,'middle crown detail not visible in both views');
  await page.unroute('**/media/headwall/cliff-photo.png',blockHeadwallPhoto);
  // Independent photographic headwall gate, with full near and middle
  // forest ready on both sides of the comparison. The offline shader must
  // match the exact previously released runtime, not just a blank screen.
  async function rockFrame(view,route='/',expected='ready'){
   const result=await middleFrame(view,route,true);
   if(route==='/')await page.waitForFunction(async want=>(await import('/headwall-photo.mjs')).headwallPhotoState()===want,expected,{timeout:12000});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   return {...result,pixels:await waterPixels(),budget:(await roadFootprint()).map(Number)};
  }
  const v16Camera=v16Root?await import(pathToFileURL(resolve(v16Root,'visual-check.mjs')).href):null;
  for(const view of ['bay-east','drive']){
   if(v16Camera)assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),v16Camera.visualCheck(new URLSearchParams({view})));
   const after=await rockFrame(view);
   await page.route('**/media/headwall/cliff-photo.png',blockHeadwallPhoto);
   const before=await rockFrame(view,'/','fallback');
   await page.unroute('**/media/headwall/cliff-photo.png',blockHeadwallPhoto);
   assert.deepEqual(after.state,before.state);
   assert.deepEqual(after.budget,before.budget,'photo headwall changed draw/triangle count');
   assert.equal(after.count,before.count);assert.equal(after.mid,before.mid);
   if(v16Root&&view==='bay-east'){
    const release=await rockFrame(view,'/released-v16/');
    assert.deepEqual(before.state,release.state);assert.deepEqual(before.budget,release.budget);
    assert.deepEqual(before.pixels,release.pixels,'offline headwall must be exact released v16');
   }
   assert.deepEqual(after.pixels.slice(0,96*5*4),before.pixels.slice(0,96*5*4),'headwall material changed upper sky');
   assert.deepEqual(after.pixels.slice(96*42*4),before.pixels.slice(96*42*4),'headwall material changed foreground');
   let cells=0,sum=0,count=0;
   const x0=view==='drive'?49:0,x1=view==='drive'?96:62;
   for(let y=5;y<34;y++)for(let x=x0;x<x1;x++){
    const i=(y*96+x)*4;
    const rgb=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0)/3;
    if(rgb>2)cells++;sum+=rgb;count++;
   }
   console.log('Photographic headwall A/B',view,cells,'cliff cells; mean',+(sum/count).toFixed(2),'draw/triangle counts exact');
   assert.ok(cells>=20,'photo headwall does not read from '+view);
  }
  await page.unroute('**/media/road/scenic-signs.webp',blockScenicSigns);
  // Full v17 forest/headwall/road before vs after the replacement of
  // legacy blank signs and marker cubes. Failed art retains the exact
  // legacy furniture; the new close camera is used only by visual QA.
  async function furnitureFrame(view,route='/',expected='ready'){
   const result=await rockFrame(view,route);
   if(route==='/'){
    await page.waitForFunction(async want=>(await import('/road-furniture.mjs')).scenicSignState()===want,expected,{timeout:12000});
    await page.locator('#game[data-qa-road-furniture="'+(expected==='ready'?'true':'false')+'"]').waitFor({timeout:12000});
   }else if(route==='/released-v17/'){
    await page.waitForFunction(async()=> (await import('/released-v17/headwall-photo.mjs')).headwallPhotoState()==='ready',undefined,{timeout:12000});
   }
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   return {...result,pixels:await waterPixels(),budget:(await roadFootprint()).map(Number)};
  }
  const v17Camera=v17Root?await import(pathToFileURL(resolve(v17Root,'visual-check.mjs')).href):null;
  for(const view of ['bay-sign','bay-north','drive']){
   if(view!=='bay-sign'&&v17Camera)assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),v17Camera.visualCheck(new URLSearchParams({view})));
   const after=await furnitureFrame(view);
   const game=page.locator('#game');
   assert.equal(Number(await game.getAttribute('data-qa-road-signs')),4);
   const posts=Number(await game.getAttribute('data-qa-road-delineators'));
   assert.ok(posts>=210&&posts<=260,'unexpected road delineator count');
   await page.route('**/media/road/scenic-signs.webp',blockScenicSigns);
   const before=await furnitureFrame(view,'/','fallback');
   await page.unroute('**/media/road/scenic-signs.webp',blockScenicSigns);
   assert.deepEqual(after.state,before.state);
   assert.equal(after.count,before.count);assert.equal(after.mid,before.mid);
   if(v17Root&&view==='bay-north'){
    const release=await furnitureFrame(view,'/released-v17/');
    assert.deepEqual(before.state,release.state);
    assert.deepEqual(before.budget,release.budget);
    assert.deepEqual(before.pixels,release.pixels,'offline artwork must reproduce released v17');
   }
   const [draws,faces]=after.budget.map((v,i)=>v-before.budget[i]);
   assert.ok(draws>=-8&&draws<=5&&faces>=-200&&faces<=6500,'road furniture exceeded draw/triangle budget');
   let cells=0;
   for(let i=0;i<after.pixels.length;i+=4){
    const rgb=[0,1,2].reduce((n,c)=>n+Math.abs(after.pixels[i+c]-before.pixels[i+c]),0);
    if(rgb>12)cells++;
   }
   if(view!=='bay-sign'){
    assert.deepEqual(after.pixels.slice(0,96*5*4),before.pixels.slice(0,96*5*4),'road furniture changed the high sky');
    for(let y=45;y<54;y++)for(let x=40;x<64;x++){
     const i=(y*96+x)*4;
     assert.deepEqual(after.pixels.slice(i,i+4),before.pixels.slice(i,i+4),'road furniture changed centre pavement');
    }
   }
   assert.ok(cells>=(view==='bay-sign'?30:view==='bay-north'?8:1),'road furniture not visible from '+view);
   console.log('Scenic signs and delineators A/B',view,cells,'cells;',posts,'posts;',draws,'draws;',faces,'triangles');
  }
  // The new shade receiver was blocked for every previous visual gate.
  // Compare independent fixed daylight poses and preserve dawn/night sky.
  await page.unroute('**/woodland-shade.mjs',blockWoodland);
  const v18Camera=v18Root?await import(pathToFileURL(resolve(v18Root,'visual-check.mjs')).href):null;
  async function woodlandFrame(view,route='/',active=false){
   const frame=await furnitureFrame(view,route);
   if(active){
    await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWoodlandShade)>0,undefined,{timeout:15000});
    const count=Number(await page.locator('#game').getAttribute('data-qa-woodland-shade-count'));
    assert.ok(count>0&&count<1200,'invalid local shadow-tree count');
   }
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   return {...frame,pixels:await waterPixels(),budget:(await roadFootprint()).map(Number)};
  }
  for(const view of ['drive','woodland-road']){
   if(v18Camera&&view==='drive')assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),v18Camera.visualCheck(new URLSearchParams({view})));
   const after=await woodlandFrame(view,'/',true);
   await page.route('**/woodland-shade.mjs',blockWoodland);
   const before=await woodlandFrame(view);
   await page.unroute('**/woodland-shade.mjs',blockWoodland);
   assert.deepEqual(after.state,before.state);
   assert.deepEqual(after.budget,before.budget,'woodland shade added geometry or draws');
   assert.equal(after.count,before.count);assert.equal(after.mid,before.mid);
   if(v18Root&&view==='drive'){
    const release=await woodlandFrame(view,'/released-v18/');
    assert.deepEqual(before.state,release.state);assert.deepEqual(before.pixels,release.pixels,'offline woodland shade must be exact v18');
    assert.deepEqual(before.budget,release.budget);
   }
   assert.deepEqual(after.pixels.slice(0,96*5*4),before.pixels.slice(0,96*5*4),'woodland shadow changed high sky');
   let cells=0,brightened=0,changed=0;
   for(let i=0;i<after.pixels.length;i+=4){
    const d=[0,1,2].reduce((n,c)=>n+before.pixels[i+c]-after.pixels[i+c],0);
    if(d>12)cells++;if(d< -12)brightened++;
    if(Math.abs(d)>4)changed++;
   }
   console.log('Woodland shadow A/B',view,cells,'shaded cells;',brightened,'brightened;',changed,'changed cells; geometry exact');
   assert.ok(cells>=8,'sun shadow does not read from '+view);
   assert.ok(brightened<=2,'sun shadow unexpectedly brightens surfaces');
   assert.ok(changed<96*54*.40,'shadow darkened too much of the view');
  }
  async function lowSunFrame(view){
   await capture(view);
   await page.waitForFunction(async()=> (await import('/headwall-photo.mjs')).headwallPhotoState()==='ready',undefined,{timeout:12000});
   await page.locator('#game[data-qa-road-furniture="true"]').waitFor({timeout:12000});
   await page.waitForFunction(()=>{const d=document.querySelector('#game').dataset;return d.qaBoughs!=='loading'&&d.qaMidBoughs!=='loading';},undefined,{timeout:12000});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   return waterPixels();
  }
  for(const view of ['bay-north','stars']){
   const after=await lowSunFrame(view);
   assert.equal(Number(await page.locator('#game').getAttribute('data-qa-woodland-shade')),0);
   await page.route('**/woodland-shade.mjs',blockWoodland);
   const before=await lowSunFrame(view);
   await page.unroute('**/woodland-shade.mjs',blockWoodland);
   assert.deepEqual(after,before,'woodland shade alters low sun or night '+view);
  }
  await page.unroute('**/layby.mjs',blockLayby);
  const v19Camera=v19Root?await import(pathToFileURL(resolve(v19Root,'visual-check.mjs')).href):null;
  async function laybyFrame(view,route='/',active=false){
   const result=await woodlandFrame(view,route,view==='bay-layby');
   if(route==='/')await page.locator('#game[data-qa-layby="'+active+'"]').waitFor({timeout:15000});
   else if(route==='/released-v19/'){
    await page.waitForFunction(async()=> (await import('/released-v19/headwall-photo.mjs')).headwallPhotoState()==='ready',undefined,{timeout:12000});
    await page.locator('#game[data-qa-road-furniture="true"]').waitFor({timeout:12000});
   }
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   return {...result,pixels:await waterPixels(),budget:(await roadFootprint()).map(Number)};
  }
  for(const view of ['bay-layby','bay-east']){
   if(v19Camera&&view==='bay-east')assert.deepEqual(newCamera.visualCheck(new URLSearchParams({view})),v19Camera.visualCheck(new URLSearchParams({view})));
   const after=await laybyFrame(view,'/',true);
   await page.route('**/layby.mjs',blockLayby);
   const before=await laybyFrame(view);
   await page.unroute('**/layby.mjs',blockLayby);
   assert.deepEqual(after.state,before.state);
   assert.equal(after.count,before.count);assert.equal(after.mid,before.mid);
   if(v19Root&&view==='bay-east'){
    const release=await laybyFrame(view,'/released-v19/');
    assert.deepEqual(before.budget,release.budget);assert.deepEqual(before.pixels,release.pixels,'offline layby must be exact released v19');
   }
   const [draws,faces]=after.budget.map((x,i)=>x-before.budget[i]);
   assert.ok(draws>=0&&draws<=3&&faces>=0&&faces<=100,'parking marker exceeds bounded geometry');
   assert.deepEqual(after.pixels.slice(0,96*5*4),before.pixels.slice(0,96*5*4),'parking apron altered high sky');
   let cells=0;
   for(let i=0;i<after.pixels.length;i+=4){
    const d=[0,1,2].reduce((n,c)=>n+Math.abs(before.pixels[i+c]-after.pixels[i+c]),0);
    if(d>12)cells++;
   }
   console.log('Gravel pull-off A/B',view,cells,'affected cells;',draws,'draws;',faces,'triangles');
   assert.ok(cells>=(view==='bay-layby'?30:4),'gravel apron not visible from '+view);
   if(view==='bay-layby'){
    const failed=route=>route.abort();
    await page.route('**/media/layby/gravel-photo.png',failed);
    const offline=await laybyFrame(view);
    await page.unroute('**/media/layby/gravel-photo.png',failed);
    assert.deepEqual(offline.budget,before.budget);
    assert.deepEqual(offline.pixels,before.pixels,'failed photo must retain entire previous landscape');
   }
  }
  console.log('PASS historical v14–v19 comparisons');
  }
  if(runVisualLandscape&&runVisualReleaseDetail){
  console.log('PASS all independent visual, exact release, headwall, roadside furniture, woodland shadow and gravel pull-off checks');
  }
  }
  if(runGameplay){
  // New fixed low-grade pull-off, then a real daytime drive across at least
  // two 20m shadow grid origins. No performance claim from software rendering.
  await capture('bay-layby');
  await page.locator('#game[data-qa-layby="true"][data-qa-shoulder-blend="true"][data-qa-far-boughs="ready"]').waitFor({timeout:25000});
  await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaFarBoughCount)>1000&&Number(document.querySelector('#game').dataset.qaPassGrove)>=70&&Number(document.querySelector('#game').dataset.qaPassUnderstory)>1000,undefined,{timeout:15000});
  const apronStart=await page.locator('#game').evaluate(({dataset:d})=>[+d.qaX,+d.qaZ]);
  await page.keyboard.down('KeyW');
  try{
   await page.waitForFunction(start=>{const d=document.querySelector('#game').dataset;return Math.hypot(+d.qaX-start[0],+d.qaZ-start[1])>16;},apronStart,{timeout:45000});
  }finally{await page.keyboard.up('KeyW');}
  const apronEnd=await page.locator('#game').evaluate(({dataset:d})=>({x:+d.qaX,z:+d.qaZ,ground:+d.qaGround,foot:+d.qaFootY}));
  const {laybyWeights}=await import(pathToFileURL(resolve(root,'layby.mjs')).href);
  assert.ok(laybyWeights(apronEnd.x,apronEnd.z).parking>.45,'walker must reach gravel apron');
  assert.ok(Math.abs(apronEnd.foot-apronEnd.ground-.08)<.02,'walking on apron changed footing');
  console.log('PASS reached compacted pull-off on foot without changing terrain height');
  await page.goto(url+'/?qa=1');
  // Wait for a real frame: a visible intro may precede module initialization.
  await page.locator('#game[data-drawn="webgl"]').waitFor({timeout:30000});
  await page.locator('#start').click();
  await page.locator('#intro').waitFor({state:'hidden'});
  await page.locator('#menuBtn').click();
  await page.locator('#skySelect').selectOption('1');
  await page.locator('#stops').getByRole('button',{name:'Bến Sương',exact:true}).click();
  await page.locator('#journal').waitFor({state:'hidden'});
  await page.waitForFunction(()=>{
   const d=document.querySelector('#game').dataset,origin=d.qaWoodlandShadeOrigin.split(',').map(Number);
   return document.querySelector('#place').textContent==='Bến Sương'&&origin.length===2&&
    Math.abs(origin[0]+80-Number(d.qaX))<15&&Math.abs(origin[1]+80-Number(d.qaZ))<15;
  },undefined,{timeout:20000});
  await page.locator('#vehicle').click();
  await page.locator('#game[data-qa-mode="drive"][data-drawn="webgl"]').waitFor({timeout:15000});
  const driveStart=await page.locator('#game').evaluate(({dataset:d})=>({x:+d.qaX,z:+d.qaZ,updates:+d.qaWoodlandShade,origin:d.qaWoodlandShadeOrigin}));
  const samples=await page.evaluate(()=>{window.wmShadowTravel=[];const el=document.querySelector('#game');let last=-1;
   const watcher=new MutationObserver(()=>{const d=el.dataset,u=+d.qaWoodlandShade;if(u!==last){last=u;window.wmShadowTravel.push([+d.qaX,+d.qaZ,u,d.qaWoodlandShadeOrigin]);}});
   watcher.observe(el,{attributes:true,attributeFilter:['data-qa-woodland-shade']});return true;});
  assert.equal(samples,true);
  await page.keyboard.down('KeyW');
  try{
   await page.waitForFunction(start=>{const d=document.querySelector('#game').dataset;return Math.hypot(+d.qaX-start.x,+d.qaZ-start.z)>43&&+d.qaWoodlandShade>=start.updates+2&&new Set(window.wmShadowTravel.map(x=>x[3]).filter(x=>x!==start.origin)).size>=2;},driveStart,{timeout:45000});
  }finally{await page.keyboard.up('KeyW');}
  await page.keyboard.down('Space');
  try{await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#game').dataset.qaSpeed))<1,undefined,{timeout:15000});}
  finally{await page.keyboard.up('Space');}
  const driveEnd=await page.locator('#game').evaluate(({dataset:d})=>({x:+d.qaX,z:+d.qaZ,updates:+d.qaWoodlandShade}));
  assert.ok(driveEnd.updates>=driveStart.updates+2);
  assert.ok(new Set((await page.evaluate(()=>window.wmShadowTravel)).map(x=>x[3]).filter(x=>x!==driveStart.origin)).size>=2);
  console.log('PASS daylight drive through streamed shadow field:',Math.hypot(driveEnd.x-driveStart.x,driveEnd.z-driveStart.z).toFixed(1),'m;',driveEnd.updates-driveStart.updates,'updates;',await page.evaluate(()=>window.wmShadowTravel));
  await page.locator('#vehicle').click();
  await page.locator('#game[data-qa-mode="walk"][data-drawn="webgl"]').waitFor({timeout:15000});
  await capture('bay-north');
  const readyGrove=page.locator('#game[data-qa-boughs="ready"]');
  await readyGrove.waitFor({timeout:12000});
  assert.ok(Number(await readyGrove.getAttribute('data-qa-bough-count'))>0,'gameplay phase did not load photographic boughs');
  await page.locator('#game[data-qa-road-furniture="true"]').waitFor({timeout:12000});
  await capture('shore');
  await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.qaWoodlandShade)>0,undefined,{timeout:15000});
  const scene=page.locator('#game'),location=await scene.getAttribute('data-qa-x');
  const clear=await sampleFrame();
  async function chooseWeather(value,amount){
   await page.keyboard.press("KeyM");
   await page.locator('#weatherSelect').selectOption(value);
   await page.locator('#close').click();
   // The transition uses a capped simulation delta. Software WebGL can take
   // longer in wall time to render the same number of transition frames.
   await page.locator('#game[data-drawn="webgl"][data-qa-mist="'+amount+'"]').waitFor({timeout:20000});
   assert.equal(await scene.getAttribute('data-qa-x'),location);
   return await sampleFrame();
  }
  const mist=await chooseWeather('mist','1.00');
  const restored=await chooseWeather('clear','0.00');
  const difference=(a,b)=>a.pixels.reduce((sum,x,i)=>sum+(i%4===3?0:Math.abs(x-b.pixels[i])),0)/(a.pixels.length*.75);
  const changed=difference(clear,mist),restoredDelta=difference(clear,restored);
  console.log('Same-camera mean RGB difference, fog and clear again:',changed.toFixed(2),restoredDelta.toFixed(2));
  assert.ok(changed>3&&changed<55&&mist.colors>=15,'mist is missing or obscures the frame');
  assert.ok(restoredDelta<1.5,'clear weather did not restore the same camera frame');
  console.log('PASS optional mist changes the real frame and clears without moving the player');
  // Controls run at the real software fallback profile on a CPU-only CI
  // runner; full-size, full-detail visual checks above remain unchanged.
  // This measures actual input and coordinates, not a claim about GPU FPS.
  if(capability==='software')await page.setViewportSize({width:640,height:360});
  const controlTimeout=capability==='software'?60000:14000;
  await page.goto(url+'/?qa=1'+(capability==='software'?'&graphics=low':''));
  // Wait for a real frame: a visible intro may precede module initialization.
  await page.locator('#game[data-drawn="webgl"]').waitFor({timeout:Math.max(30000,controlTimeout)});
  await page.locator('#start').click();
  await page.locator('#intro').waitFor({state:'hidden'});
  await page.locator('#vehicle').click();
  await page.locator('#game[data-qa-mode="drive"][data-drawn="webgl"]').waitFor({timeout:controlTimeout});
  const original=await page.locator('#game').getAttribute('data-qa-z');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(z=>Math.abs(Number(document.querySelector('#game').dataset.qaZ)-Number(z))>3,original,{timeout:controlTimeout});
  await page.keyboard.up('KeyW');
  await page.keyboard.down('Space');
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#game').dataset.qaSpeed))<1,undefined,{timeout:controlTimeout});
  await page.keyboard.up('Space');
  await page.locator('#vehicle').click();
  await page.locator('#game[data-qa-mode="walk"][data-drawn="webgl"]').waitFor({timeout:controlTimeout});
  console.log('PASS entered vehicle, moved, braked and exited');
  const game=page.locator('#game');
  const position=()=>game.evaluate(el=>[Number(el.dataset.qaX),Number(el.dataset.qaZ)]);
  const travel=async(key,minimum)=>{
   const origin=await position();
   await page.keyboard.down(key);
   try {
    await page.waitForFunction(([start,min])=>{
     const {qaX,qaZ}=document.querySelector('#game').dataset;
     return Math.hypot(Number(qaX)-start[0],Number(qaZ)-start[1])>min;
    },[origin,minimum],{timeout:controlTimeout});
   } finally { await page.keyboard.up(key); }
  };
  await travel('KeyW',1);
  const perspective=await game.getAttribute('data-qa-perspective');
  const other=perspective==='first'?'third':'first';
  await page.keyboard.press('KeyC');
  await page.locator('#game[data-qa-perspective="'+other+'"][data-drawn="webgl"]').waitFor();
  await page.locator('#camera').click();
  await page.locator('#game[data-qa-perspective="'+perspective+'"][data-drawn="webgl"]').waitFor();
  console.log('PASS walking and both camera perspectives');
  const beforeMap=await position();
  await page.locator('#menuBtn').click();
  await page.locator('#stops').getByRole('button',{name:'Bến Sương',exact:true}).click();
  await page.locator('#journal').waitFor({state:'hidden'});
  await page.waitForFunction(([x,z])=>{
   const {qaX,qaZ,qaMode}=document.querySelector('#game').dataset;
   return qaMode==='walk'&&document.querySelector('#place').textContent==='Bến Sương'
    && Math.hypot(Number(qaX)-x,Number(qaZ)-z)>100;
  },beforeMap,{timeout:controlTimeout});
  await travel('KeyW',1);
  await page.locator('#menuBtn').click();
  await page.locator('#skySelect').selectOption('3');
  await page.locator('#close').click();
  await page.waitForFunction(()=>document.querySelector('#period').textContent==='Ngân Hà'
   && document.querySelector('#game').dataset.drawn==='webgl',undefined,{timeout:controlTimeout});
  console.log('PASS map travel, lakeside walking and live Milky Way selection');
  await page.goto(url+'/?qa=1&view=west-foot');
  const westGame=page.locator('#game[data-drawn="webgl"][data-qa-mode="walk"]');
  await westGame.waitFor({timeout:15000});
  const westernGround=async()=>westGame.evaluate(({dataset:d})=>({
   x:+d.qaX,ground:+d.qaGround,mesh:+d.qaMeshY,analytic:+d.qaAnalytic,foot:+d.qaFootY,
   eye:+d.qaCameraY,eyeBase:+d.qaCameraBase}));
  const startWest=await westernGround();
  assert.ok(startWest.mesh-startWest.analytic>2,'test pose must exercise the coarse-mesh height mismatch');
  assert.ok(Math.abs(startWest.ground-startWest.mesh)<.005);
  assert.ok(Math.abs(startWest.foot-startWest.mesh-.08)<.005);
  assert.ok(Math.abs(startWest.eye-startWest.mesh-1.76)<.01);
  await page.keyboard.down('KeyW');
  try{
   await page.waitForFunction(x=>Number(document.querySelector('#game').dataset.qaX)<x-6,startWest.x,{timeout:15000});
  }finally{await page.keyboard.up('KeyW');}
  const travelWest=await westernGround();
  assert.ok(Math.abs(travelWest.foot-travelWest.mesh-.08)<.005);
  assert.ok(travelWest.eye-travelWest.mesh>1.7&&travelWest.eye-travelWest.mesh<1.82);
  await page.keyboard.press('KeyC');
  await page.locator('#game[data-drawn="webgl"][data-qa-perspective="third"]').waitFor({timeout:12000});
  const thirdWest=await westernGround();
  assert.ok(thirdWest.eye-thirdWest.eyeBase>=1.099);
  assert.ok(Math.abs(thirdWest.foot-thirdWest.mesh-.08)<.005);
  console.log('PASS west foothill walking and camera clearance:',(startWest.mesh-startWest.analytic).toFixed(2),'m corrected at the fixed pose;', (startWest.x-travelWest.x).toFixed(2),'m walked');
  }
 }
 if(runGameplay){
 // Audio can be verified even if the runner lacks WebGL.
 await page.goto(url+'/?renderer=relief');
 // Do not click the parsed HTML before the module installs event handlers.
 await page.locator('#game[data-renderer="canvas"]').waitFor({timeout:15000});
 await page.locator('#menuBtn').click();
 await page.locator('#journal[open]').waitFor({timeout:10000});
 const audioButton=page.locator('#ambienceToggle');
 assert.equal(await audioButton.getAttribute('aria-pressed'),'false');
 assert.equal(await page.evaluate(()=>window.wmAudioContexts.length),0);
 const levels=await page.evaluate(async()=>{
  const {buildAmbience,ambientTargets}=await import('/ambience.mjs');
  const render=async distance=>{
   const ctx=new OfflineAudioContext(1,96000,48000),g=buildAmbience(ctx);
   const mix=ambientTargets(distance,0);
   g.master.setTargetAtTime(.52,0,.04);g.wind.setTargetAtTime(mix.wind,0,.22);g.water.setTargetAtTime(mix.water,0,.22);
   const pcm=(await ctx.startRendering()).getChannelData(0);
   return {peak:pcm.reduce((m,x)=>Math.max(m,Math.abs(x)),0),
    signature:Array.from(pcm.subarray(36000,36100)).map(x=>x.toFixed(6)).join(' ')};
  };
  const baseline=async type=>{
   const ctx=new OfflineAudioContext(1,24000,48000);
   const gain=ctx.createGain();gain.gain.setValueAtTime(.15,0);gain.connect(ctx.destination);
   let node;
   if(type==='oscillator')node=ctx.createOscillator();
   else{
    node=ctx.createBufferSource();
    const source=ctx.createBuffer(1,6000,24000);
    source.copyToChannel(Float32Array.from({length:6000},(_,i)=>Math.sin(.08*i)),0);
    node.buffer=source;node.loop=true;
   }
   node.connect(gain);node.start();
   return (await ctx.startRendering()).getChannelData(0).reduce((m,x)=>Math.max(m,Math.abs(x)),0);
  };
  return {shore:await render(0),road:await render(1000),
   oscillator:await baseline('oscillator'),buffer:await baseline('buffer')};
 });
 console.log('Rendered audio peak (shore, road, oscillator control, buffer control):',levels.shore.peak,levels.road.peak,levels.oscillator,levels.buffer);
 console.log('PASS no sound context before opt-in');
 // Reference tone started by a trusted click, independent of game audio.
 await page.evaluate(()=>{
  const button=document.createElement('button');
  button.id='qaReferenceSound';button.textContent='Play test tone';
  document.querySelector('#journal').append(button);
  button.onclick=()=>{
   const ctx=new AudioContext(),tone=ctx.createOscillator(),gain=ctx.createGain();
   gain.gain.value=.001;tone.connect(gain);gain.connect(ctx.destination);tone.start();
   void ctx.resume().catch(()=>{});
  };
 });
 await page.locator('#qaReferenceSound').click();
 await page.waitForFunction(()=>window.wmAudioContexts[0]?.currentTime>.18,undefined,{timeout:9000});
 await page.evaluate(async()=>{
  await window.wmAudioContexts[0].close();window.wmAudioContexts.length=0;
  document.querySelector('#qaReferenceSound').remove();
 });
 console.log('PASS independently started reference tone advances on runner output');
 await audioButton.click();
 try {
  await page.waitForFunction(()=>window.wmAudioContexts.length===1&&window.wmAudioContexts[0].state==='running'&&window.wmAudioContexts[0].currentTime>.18,undefined,{timeout:10000});
 } catch(error) {
  console.log('Live audio context/UI:',await page.evaluate(()=>[window.wmAudioContexts.map(ctx=>[ctx.state,ctx.currentTime]),document.querySelector('#ambienceState').textContent]));throw error;
 }
 assert.equal(await audioButton.getAttribute('aria-pressed'),'true');
 await audioButton.click();
 await page.waitForFunction(()=>window.wmAudioContexts[0].state==='suspended',undefined,{timeout:10000});
 assert.equal(await audioButton.getAttribute('aria-pressed'),'false');
 console.log('PASS audio opt-in and mute through real controls');
 assert.ok(levels.oscillator>.002&&levels.buffer>.002,'runner offline reference tones were silent');
 assert.ok(levels.shore.peak>.002&&levels.shore.peak<.25&&levels.road.peak>.002&&levels.road.peak<.25,'actual ambience must be audible without clipping');
 assert.notEqual(levels.shore.signature,levels.road.signature);
 console.log('PASS distinct quiet PCM at road and shoreline');
 console.log('PASS all gameplay, camera, weather and audio checks');
 }
 assert.deepEqual(problems,[]);
} finally {
 if(browser)await browser.close();
 await new Promise(r=>server.close(r));
 if(v13Temp)await rm(v13Temp,{recursive:true,force:true});
 if(v14Temp)await rm(v14Temp,{recursive:true,force:true});
 if(v15Temp)await rm(v15Temp,{recursive:true,force:true});
 if(v16Temp)await rm(v16Temp,{recursive:true,force:true});
 if(v17Temp)await rm(v17Temp,{recursive:true,force:true});
 if(v18Temp)await rm(v18Temp,{recursive:true,force:true});
 if(v19Temp)await rm(v19Temp,{recursive:true,force:true});
}
