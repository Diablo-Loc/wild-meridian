// Actual native game A/B: same scene, water material only. All poses use
// source-safe walking camera. No synthetic success, no hardware FPS claim.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {access,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {servePilot} from './local-server.mjs';
const out=resolve(process.env.WM_BRAIES_LAKE_OUT??'qa-lake-native'),caps=(process.env.WM_BRAIES_LAKE_CAPS??'16').split(',').map(Number);
const result={status:'UNTESTED_NATIVE',hardwareFPS:false,profiles:[]},sha=a=>createHash('sha256').update(a).digest('hex');
assert(caps.length&&caps.every(c=>c===16||c===32));
await mkdir(out,{recursive:true});
const save=(file,data)=>writeFile(resolve(out,file),data);
let firefox,exe;
try{({firefox}=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'));exe=process.env.WM_FIREFOX??firefox.executablePath();await access(exe);if(!process.env.DISPLAY)throw Error('No real X11 DISPLAY');}
catch(e){result.reason=String(e);await save('native-result.json',JSON.stringify(result,null,2));throw e;}
const server=await servePilot();
const width=960,height=540;
const get=page=>page.evaluate(()=>window.__braiesPilot.diagnostics());
function raw(a){const b=Buffer.from(a.rgba,'base64');assert.equal(b.length,width*height*4);assert.equal(a.width,width);assert.equal(a.height,height);assert.equal(a.glError,0);return b;}
async function capture(page,tag,opt){
 const a=await page.evaluate(o=>window.__braiesPilot.lakeCapture(o),opt),b=raw(a);
 await save(tag+'.png',Buffer.from(a.png.split(',')[1],'base64'));await save(tag+'.rgba.gz',gzipSync(b,{level:3}));
 let alpha=255;for(let i=3;i<b.length;i+=4)alpha=Math.min(alpha,b[i]);assert.equal(alpha,255);
 const state=a.state,report={sha:sha(b),state,alpha};
 if(a.reflection){
  const x=Buffer.from(a.reflection.rgba,'base64');assert.equal(x.length,a.reflection.width*a.reflection.height*4);
  let occupied=0,opaque=0;for(let i=3;i<x.length;i+=4){if(x[i])occupied++;if(x[i]===255)opaque++;}
  report.reflection={width:a.reflection.width,height:a.reflection.height,occupied,opaque,sha:sha(x)};
  await save(tag+'-reflection.rgba.gz',gzipSync(x,{level:3}));
 }
 await save(tag+'.json',JSON.stringify(report,null,2));
 return {b,report};
}
function compare(a,b,m){
 const water=new Uint8Array(width*height),count=m.length/4;
 for(let i=0;i<count;i++){const k=i*4;if(m[k]>=254&&m[k+1]<=4&&m[k+2]>=248&&m[k+3]===255)water[i]=1;}
 let visible=0,changed=0,strong=0,outside=0,max=0;for(let i=0;i<count;i++){if(water[i])visible++;const k=i*4,d=Math.max(...[0,1,2,3].map(j=>Math.abs(a[k+j]-b[k+j])));if(d)changed++;max=Math.max(max,d);if(d<=4)continue;strong++;
  const x=i%width,y=Math.floor(i/width);let supported=false;
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)if(x+u>=0&&x+u<width&&y+v>=0&&y+v<height&&water[(y+v)*width+x+u])supported=true;
  if(!supported)outside++;
 }
 return {visible,changed,strong,outside,max};
}
function checkLive(row,cap){
 const r=row.state,l=r.lake;
 assert.equal(r.cap,cap);assert.equal(r.terrainState,'ready');assert.equal(r.canopyState,'ready');assert(r.witness);
 assert.equal(r.geometry.waterFaces,17);assert.equal(r.geometry.nativeFaces,12482);assert.equal(r.geometry.provisionalShoreFaces,758);
 assert(l.enabled&&!l.failed&&l.provisional&&!l.bathymetry);
 assert(l.localFaces<=30000&&l.exteriorFaces<=45000&&l.proxyDraws<=8&&l.lastProxyDraws<=l.proxyDraws&&l.lastProxyTris<=l.localFaces+l.exteriorFaces);
 assert.equal(l.reflectedTrees,778);assert.equal(l.sourceWaterFaces,17);
 assert(r.lakeProgram?.linked&&r.lakeProgram.samplers<=4&&r.lakeProgram.samplers<=cap);
 assert(r.shaders.every(s=>s.linked&&s.samplers<=cap));assert.deepEqual(r.glErrors,[]);
}
async function openPage(cap,{module404=false,asset404=false}={}){
 const browser=await firefox.launch({headless:false,executablePath:exe,timeout:90000});
 try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errors=[],receipts=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(new URL(r.url()).pathname.endsWith('/lake-reflection.mjs')||new URL(r.url()).pathname.endsWith('/ground-color-rgba8.bin'))receipts.push({status:r.status(),path:new URL(r.url()).pathname});});
  await page.addInitScript(cap=>{const p=WebGL2RenderingContext.prototype,g=p.getParameter;p.getParameter=function(k){const n=g.call(this,k);if(k===this.MAX_TEXTURE_IMAGE_UNITS){window.__lakePhysical=n;return Math.min(cap,n);}return n;};},cap);
  if(module404)await page.route('**/lake-reflection.mjs',r=>r.fulfill({status:404,body:'Intentional optional water module 404'}));
  if(asset404)await page.route('**/ground-color-rgba8.bin',r=>r.fulfill({status:404,body:'Intentional shared optional photo array 404'}));
  await page.goto(server.url+'?qa=1',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__braiesPilot?.diagnostics().ready&&!document.querySelector('#begin')?.disabled,null,{timeout:120000});
  assert((await page.evaluate(()=>window.__lakePhysical))>=cap);
  await page.bringToFront();await page.locator('#begin').click();await page.waitForFunction(()=>window.__braiesPilot.diagnostics().started&&document.hasFocus());
  const plan=await page.evaluate(()=>window.__braiesPilot.plan());
  await page.evaluate(()=>{window.__braiesPilot.lakeHold(true);});
  return {browser,page,errors,receipts,plan};
 }catch(e){await browser.close();throw e;}
}
async function run(cap){
 const {browser,page,errors,receipts,plan}=await openPage(cap);
 const names=['spawn-forest','walkable-near-shore','source-ground-lookdown'],views=plan.views.filter(q=>names.includes(q.name));
 const source=views.find(q=>q.name==='walkable-near-shore'),edge=plan.cases.find(q=>q.name==='water');
 assert(source&&edge);
 views.push({...source,name:'lake-grazing',pitch:-.025},{...edge,name:'actual-water-edge',pitch:-.30});
 const initialLake=await page.evaluate(()=>window.__braiesPilot.lakeState());if(initialLake.outerWaterFaces){const far=await page.evaluate(()=>window.__braiesPilot.lakeFarPose());assert(far);views.push(far);}
 const rows=[],fallbackFrames=[];
 try{
  for(const q of views){
   await page.evaluate(q=>window.__braiesPilot.pose(q),q);
   const tag='cap'+cap+'-'+q.name;
   const before=await capture(page,tag+'-base',{active:false,time:14,force:true,keepContinuation:true});
   const old=initialLake.outerWaterFaces?await capture(page,tag+'-prototype',{active:false,time:14,force:false,keepContinuation:false}):before;
   const after=await capture(page,tag+'-lake',{active:true,time:14,force:true,reflection:true});checkLive(after.report,cap);
   const mask=await capture(page,tag+'-mask',{active:false,time:14,force:false,mask:true});
   const delta=compare(before.b,after.b,mask.b);
   assert(delta.visible>1500&&delta.strong>500,q.name+' actual visible water/material difference');
   assert.equal(delta.outside,0,q.name+' nonwater RGB drift >4');
   assert(after.report.reflection.occupied>100&&after.report.reflection.opaque>50,q.name+' actual proxy geometry not just sky');
   assert.equal(before.report.state.draws,after.report.state.draws);assert.equal(before.report.state.tris,after.report.state.tris);assert.deepEqual(before.report.state.geometry,after.report.state.geometry);
   rows.push({name:q.name,pose:q,delta,before:before.report,after:after.report});fallbackFrames.push({name:q.name,pose:q,sha:old.report.sha});
  }
  // Same-resident stationarity: real animated surface changes, proxy cached.
  await page.evaluate(q=>window.__braiesPilot.pose(q),source);
  const a=await capture(page,'cap'+cap+'-stationary-a',{active:true,time:18,force:true});
  const b=await capture(page,'cap'+cap+'-stationary-b',{active:true,time:18.85,force:false});
  const m=await capture(page,'cap'+cap+'-stationary-mask',{active:false,time:18,force:false,mask:true});
  const motion=compare(a.b,b.b,m.b);assert(motion.strong>50&&motion.outside===0);assert.equal(a.report.state.lake.passes,b.report.state.lake.passes,'stationary ripples do not rerender proxy');
  await page.evaluate(q=>window.__braiesPilot.pose(q),source);
  const cached=await page.evaluate(()=>window.__braiesPilot.lakeTiming({blocks:4,time:20,force:false}));
  const refreshed=await page.evaluate(()=>window.__braiesPilot.lakeTiming({blocks:4,time:20,force:true}));
  assert(cached.every(t=>t.passes===0)&&refreshed.every(t=>t.passes===Number(t.active)));
  const timing={cached,refreshed,note:'Full-scene software native synchronized wall-time, not hardware FPS. Refreshed sample includes bounded geometry-only target.'};
  const active=await capture(page,'cap'+cap+'-movement-start',{active:true,time:22,force:true});
  await page.evaluate(()=>window.__braiesPilot.lakeHold(false));const t0=Date.now(),d0=await get(page);await page.keyboard.down('w');
  try{await page.waitForFunction(p=>{const s=window.__braiesPilot.diagnostics().position;return Math.hypot(s.x-p.x,s.z-p.z)>.36;},d0.position,{timeout:30000});}finally{await page.keyboard.up('w');}
  await page.evaluate(()=>window.__braiesPilot.lakeHold(true));const end=await get(page),elapsed=(Date.now()-t0)/1000;
  assert(end.witness&&end.lake.enabled&&!end.lake.failed);assert(end.lake.passes-d0.lake.passes<=Math.ceil(elapsed/.125)+3,'bounded proxy cadence during literal move');
  const moved=await capture(page,'cap'+cap+'-movement-end',{active:true,time:22.8,force:true,reflection:true});checkLive(moved.report,cap);
  await save('cap'+cap+'-report.json',JSON.stringify({cap,rows,motion,timing,movement:{start:active.report.state,end,elapsed,final:moved.report},receipts,errors},null,2));
  assert.deepEqual(errors,[]);assert(receipts.some(r=>r.status===200));
  return {cap,rows,motion,timing,movement:{start:d0,end,elapsed},fallbackFrames,receipts};
 }finally{await browser.close();}
}
try{
 for(const cap of caps){
  const r=await run(cap);result.profiles.push(r);
  await save('native-result.json',JSON.stringify(result,null,2));
  if(cap===16){
   const {browser,page,receipts,errors}=await openPage(cap,{module404:true});
   try{
    const fallback=[];
    for(const b of r.fallbackFrames){
     await page.evaluate(q=>window.__braiesPilot.pose(q),b.pose);
     const a=await capture(page,'cap16-'+b.name+'-module404',{active:false,time:14,force:false,keepContinuation:false});
     assert.equal(a.report.sha,b.sha,b.name+' genuine optional module404 exact baseline');assert(!a.report.state.lake.enabled);
     fallback.push({name:b.name,sha:a.report.sha});
    }
    assert(receipts.some(x=>x.status===404));assert.deepEqual(errors,[]);r.fallback={receipts,fallback};
   }finally{await browser.close();}
   // The optical material deliberately reuses the existing real ground
   // array. An actual shared-asset 404 must preserve the *same* untextured
   // terrain context and exact original water, not pretend ground is ready.
   const witness=r.fallbackFrames.find(v=>v.name==='walkable-near-shore');
   assert(witness);const assetRollbacks=[];
   for(const module404 of [true,false]){
    const f=await openPage(cap,{asset404:true,module404});
    try{
     await f.page.evaluate(q=>window.__braiesPilot.pose(q),witness.pose);
     const a=await capture(f.page,'cap16-shore-shared-asset404-'+(module404?'reference':'trial'),{active:false,time:14,force:false,keepContinuation:false});
     assert(!a.report.state.lake.enabled);assert.equal(a.report.state.terrainState,'fallback');assert.equal(a.report.state.geometry.waterFaces,17);
     assert(f.receipts.some(x=>x.path.endsWith('/ground-color-rgba8.bin')&&x.status===404));assert(f.receipts.some(x=>x.path.endsWith('/lake-reflection.mjs')&&x.status===(module404?404:200)));assert.deepEqual(f.errors,[]);
     assetRollbacks.push({sha:a.report.sha,receipts:f.receipts,geometry:a.report.state.geometry});
    }finally{await f.browser.close();}
   }
   assert.equal(assetRollbacks[0].sha,assetRollbacks[1].sha,'actual shared photo404 restores identical old water in the identical fallback terrain');
   assert.deepEqual(assetRollbacks[0].geometry,assetRollbacks[1].geometry);r.sharedAsset404=assetRollbacks;

  }
 }
 result.status='PASS_NATIVE_PREVIEW';await save('native-result.json',JSON.stringify(result,null,2));console.log('Actual water preview PASS',caps);
}catch(e){result.status='FAIL_NATIVE_PREVIEW';result.error=String(e.stack??e);await save('native-result.json',JSON.stringify(result,null,2));throw e;}
finally{await server.close();}
