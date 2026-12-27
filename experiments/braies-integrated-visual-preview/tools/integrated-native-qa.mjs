// Actual stock Firefox/WebGL2-only integration gate, no simulated frames or
// hardware FPS claims. A missing binary/display writes UNTESTED and exits 77.
import assert from 'node:assert/strict';
import {mkdir,writeFile,access} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {servePilot} from './local-server.mjs';
import {assertFloorNative,actualFloorABBA,actualFloorCost} from './floor-native-witness.mjs';
import {compareActualWaterFrames} from './water-coverage-qa.mjs';
const out=resolve(process.env.WM_PILOT_QA_OUT||'qa-integrated-native');
const sha=b=>createHash('sha256').update(b).digest('hex'),json=(n,v)=>writeFile(join(out,n),JSON.stringify(v,null,2)+'\n');
const width=960,height=540,fullWitness=process.env.WM_PILOT_INTEGRATED_EXTRAS!=='0';
await mkdir(out,{recursive:true});let firefox,exe;
try{({firefox}=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE||'playwright'));exe=process.env.WM_FIREFOX||firefox.executablePath();await access(exe);if(!process.env.DISPLAY)throw Error('No actual X11 display');}
catch(e){await json('native-unavailable.json',{status:'UNTESTED_NATIVE',reason:String(e.message),screenshots:0,hardwareFPS:false});console.error('UNTESTED_NATIVE '+e.message);process.exit(77);}
const caps=(process.env.WM_PILOT_CAPS||'16,32').split(',').map(Number);assert(caps.length&&caps.every(v=>v===16||v===32));const server=await servePilot(),results=[];
const get=p=>p.evaluate(()=>window.__braiesPilot.diagnostics());
const inspect=p=>p.evaluate(()=>({state:window.__braiesPilot.diagnostics(),spatial:window.__braiesPilot.spatial()}));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
async function pose(page,q){return page.evaluate(q=>window.__braiesPilot.pose(q),q);}
function checkBase(d,cap){
 assert.equal(d.native,'WebGL2');assert.equal(d.cap,cap);assert(d.ready&&d.started&&d.witness);
 assert.equal(d.geometry.nativeFaces,12482);assert.equal(d.geometry.landFaces,9682);assert.equal(d.geometry.waterFaces,17);assert.equal(d.geometry.provisionalShoreFaces,758);
 assert(d.canopyState==='ready'||d.canopyState==='lod-fallback');
 const c=d.canopyCounts;assert.equal(c.nearTrees+c.midTrees+c.farTrees,778);assert(c.nearTrees>0&&c.midTrees>0&&c.nearestFarDistanceM>=20-1e-5&&c.nearFaces<=72000&&c.midFaces<=42000&&c.faces<=132672&&c.draws<=8&&c.shadowDraws===0);
 assert(d.shaders.every(s=>s.linked&&s.samplers<=cap));assert(d.activePrograms.every(s=>s.linked&&s.samplers<=cap));
 assert.equal(d.glErrors.length,0,JSON.stringify(d.glErrors));assert(Math.abs(d.camera[1]-d.position.y-1.68)<1e-5);
}
function checkFull(d,cap,{detail='full',relief=true}={}){
 checkBase(d,cap);assert(d.modulesSettled&&d.baseReadyFrame>0&&d.frameNumber>d.baseReadyFrame);
 assert.equal(d.terrainState,'ready');assert.equal(d.canopyState,'ready');assert.equal(d.canopyCounts.reliefEnabled,relief);
 if(relief)assert(d.canopyCounts.reliefAvailable&&d.canopyCounts.reliefNearTrees<=1&&d.canopyCounts.fullMidTrees===0);
 else assert(!d.canopyCounts.reliefAvailable&&d.canopyCounts.reliefNearTrees===0&&d.canopyCounts.fullMidTrees===0);assert(d.canopyCounts.draws<=7&&d.canopyCounts.faces<=128004,'bounded physical canopy actual allocation');
 assertFloorNative(d);assert.equal(d.floorStats.detail,detail);assert(d.floorStats.faces<=95889,'bounded actual floor colony allocation');
 const L=d.lighting;assert(L&&L.state==='ready'&&L.shadowState==='ready'&&L.bakes===1&&L.static&&L.skyMap&&L.rootContact===null);
 assert(L.shadow.native&&L.shadow.resolution===2048&&L.shadow.casters===778&&L.shadow.perFrameCasterDraws===0);
 assert(d.groundProgram.linked&&d.groundProgram.samplers>=3&&d.groundProgram.samplers<=cap&&d.groundProgram.names.some(n=>/directionalShadowMap/i.test(n)));
 assert.equal(d.outer.status,'ready');assert(d.exteriorVisible&&d.outer.visible&&d.outer.visualOnly&&d.cameraFar===2000);assert.equal(d.outer.faces,30193);assert.equal(d.outer.vertices,17681);assert.equal(d.outer.seam,247);
 const W=d.lake;assert(W.enabled&&!W.failed&&W.provisional&&!W.bathymetry&&W.sharedSky&&W.continuationVisible);assert.equal(W.sourceWaterFaces,17);assert.equal(W.outerWaterFaces,88);assert.equal(W.outerClosureFaces,1588);assert.equal(d.outerForest?.status,'ready');assert(d.outerForest.visible);const O=d.outerForest.stats;assert(O.visualOnly&&O.crowns===770&&O.clusters===2022&&O.faces<=39000&&O.draws<=3&&O.nearActualMids<=21&&O.nearestFarDistanceM>=20&&O.reflectionFaces===11168);assert.equal(W.exteriorFaces,30193+O.reflectionFaces);assert.equal(W.reflectedTrees,778);assert(W.localFaces<=30000&&W.proxyDraws<=4&&W.lastProxyDraws<=W.proxyDraws&&W.lastProxyTris<=W.localFaces+W.exteriorFaces);
 assert(d.lakeProgram?.linked&&d.lakeProgram.samplers<=4&&d.lakeProgram.samplers<=cap);
 const sum=(r,k)=>r.reduce((n,v)=>n+v[k],0),outerObjects=d.activePrograms.filter(v=>v.object.startsWith('Braies actual exterior crown clusters')||v.object.startsWith('Braies exterior CC0 source far crowns')||v.object.startsWith('Braies exterior close actual source fir mid proxy')),floorObjects=d.activePrograms.filter(v=>v.object.startsWith('Floor ')||v.object.startsWith('Dry source TIN / clustered real moss cushions')||v.object.startsWith('Dry source TIN / seated woody debris and roots'));assert.equal(sum(d.activePrograms,'submittedDraws'),d.draws,'actual native per-object draw inventory');assert.equal(sum(d.activePrograms,'submittedTriangles'),d.tris,'actual native per-object triangle inventory');const exteriorDraws=sum(outerObjects,'submittedDraws'),exteriorTris=sum(outerObjects,'submittedTriangles'),actualFloorDraws=sum(floorObjects,'submittedDraws'),floorExtra=Math.max(0,actualFloorDraws-19);assert(exteriorDraws<=O.draws&&exteriorTris<=O.faces&&actualFloorDraws<=d.floorStats.draws);assert(d.draws-exteriorDraws-floorExtra<=38&&d.tris-exteriorTris<=290000,'unchanged inherited scene budget excluding actual submitted new contributions');assert(d.draws<=45&&d.tris<=300000,'explicit new combined R3 actual budget, not historical gate relaxation');assert(d.activePrograms.length>0,'actual onAfterRender linked inventory unavailable');
}
function raw(a){const b=Buffer.from(a.rgba,'base64');assert.equal(a.width,width);assert.equal(a.height,height);assert.equal(b.length,width*height*4);assert.equal(a.glError,0);let alpha=0;for(let i=3;i<b.length;i+=4)alpha+=b[i]===255;assert.equal(alpha,width*height);return b;}
async function capture(page,prefix,{full=false,cap=16,detail='full',relief=true,result=null,hud=true}={}){
 const a=result??await page.evaluate(()=>window.__braiesPilot.capture()),b=raw(a);
 // Raw native evidence is saved before budget assertions; failure never becomes PASS.
 const png=Buffer.from(a.png.split(',')[1],'base64');await writeFile(join(out,prefix+'-canvas.png'),png);await writeFile(join(out,prefix+'-rgba.gz'),gzipSync(b,{level:3}));
 if(hud)await page.screenshot({path:join(out,prefix+'-hud.png'),timeout:90000});
 const v={label:prefix,actual:true,width,height,rgbaSha256:sha(b),pngSha256:sha(png),alpha255:width*height,glError:a.glError,state:a.state};
 if(a.reflection){const r=Buffer.from(a.reflection.rgba,'base64');assert.equal(r.length,a.reflection.width*a.reflection.height*4);let occupied=0;for(let i=3;i<r.length;i+=4)occupied+=r[i]>0;assert(occupied>100,'actual reflection target empty');await writeFile(join(out,prefix+'-reflection-rgba.gz'),gzipSync(r,{level:3}));v.reflection={width:a.reflection.width,height:a.reflection.height,sha256:sha(r),occupiedPixels:occupied};}
 await json(prefix+'.json',v);if(full)checkFull(a.state,cap,{detail,relief});else checkBase(a.state,cap);return {receipt:v,bytes:b};
}
async function depth(page,label){
 const d=await page.evaluate(()=>window.__braiesPilot.depth());assert.equal(d.glError,0);const b=Buffer.from(d.rgba,'base64');assert.equal(b.length,d.w*d.h*4);let foreground=0;for(let i=0;i<b.length;i+=4)foreground+=!(b[i]===255&&b[i+1]===255&&b[i+2]===255&&b[i+3]===255);
 assert(foreground>d.w*d.h*.70,'ground-lookdown lacks actual native depth coverage');
 await writeFile(join(out,label+'-depth-rgba.gz'),gzipSync(b,{level:3}));const receipt={actualDepthAttachment:true,width:d.w,height:d.h,foreground,sha256:sha(b)};await json(label+'-depth.json',receipt);return receipt;
}
async function open(cap,{url='?qa=1',routes=[]}={}){
 const browser=await firefox.launch({headless:false,executablePath:exe,timeout:90000});
 try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errors=[],requests=[],responses=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>requests.push(r.url()));page.on('response',r=>{if(r.status()===404)responses.push({url:r.url(),status:404});});
  await page.addInitScript(c=>{const p=WebGL2RenderingContext.prototype,o=p.getParameter;p.getParameter=function(k){const v=o.call(this,k);if(k===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalFragmentLimit=v;return Math.min(v,c);}return v;};},cap);
  for(const route of routes)await page.route(route,r=>r.fulfill({status:404,contentType:'text/plain',body:'Intentional actual optional asset/module 404'}));
  await page.goto(server.url+url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__braiesPilot?.diagnostics().ready&&!document.querySelector('#begin').disabled,null,{timeout:180000});
  assert((await page.evaluate(()=>window.__wmPhysicalFragmentLimit))>=cap,'real context lacks requested physical fragment limit');
  const beforeOptional=await get(page);await page.bringToFront();await page.locator('#begin').click();await page.waitForFunction(()=>window.__braiesPilot.diagnostics().started&&document.hasFocus(),null,{timeout:30000});
  return {browser,page,errors,requests,responses,beforeOptional,cap,physical:await page.evaluate(()=>window.__wmPhysicalFragmentLimit)};
 }catch(e){await browser.close();throw e;}
}
async function settle(page){await page.waitForFunction(()=>window.__braiesPilot.diagnostics().modulesSettled===true,null,{timeout:240000});}
function verifyNetwork(r){assert.equal(r.errors.length,0,JSON.stringify(r.errors));assert(r.requests.every(u=>u.startsWith(server.url)),'unexpected external requests');}
async function controls(page,plan){
 const moves=[];for(const [key,dx,dz]of [['w',0,-1],['a',-1,0],['s',0,1],['d',1,0]]){
  await pose(page,plan.movement);const b=(await get(page)).position;await page.keyboard.down(key);
  try{await page.waitForFunction(({b,dx,dz})=>{const p=window.__braiesPilot.diagnostics().position;return (p.x-b.x)*dx+(p.z-b.z)*dz>.3;},{b,dx,dz},{timeout:30000});}finally{await page.keyboard.up(key);}
  const end=await inspect(page);assert(end.spatial.walkable&&!end.spatial.blocked);assert((end.state.position.x-b.x)*dx+(end.state.position.z-b.z)*dz>.3);assert(Math.abs(end.state.position.y-end.spatial.sourceY)<1e-5);moves.push({key,b,end});
 }
 await pose(page,plan.movement);await page.keyboard.press('Escape');const angles0=await page.evaluate(()=>window.__braiesPilot.angles());await page.mouse.move(480,270);await page.mouse.down();await page.mouse.move(550,302,{steps:5});await page.mouse.up();const angles1=await page.evaluate(()=>window.__braiesPilot.angles());assert(Math.abs(angles1.yaw-angles0.yaw)>.02);
 const collisions=[];for(const q of plan.cases){await pose(page,q);const b=(await get(page)).position;await page.keyboard.down('w');
 try{await page.waitForFunction(b=>{const d=window.__braiesPilot.diagnostics(),p=d.position;return Math.hypot(p.x-b.x,p.z-b.z)>.5&&p.speed===0;},b,{timeout:45000});const f=(await get(page)).frameNumber;await page.waitForFunction(f=>window.__braiesPilot.diagnostics().frameNumber>f+4,f,{timeout:30000});const end=await inspect(page);assert(end.state.position.speed===0&&end.spatial.walkable&&!end.spatial.blocked);
 if(q.name==='water')assert(end.spatial.lakeDistance>=5.35-1e-4&&end.spatial.lakeDistance<5.88);
 if(q.name==='edge')assert(end.spatial.edgeMargin>=2.35-1e-4&&end.spatial.edgeMargin<2.8);
 if(q.name==='trunk'){const sep=dist(end.state.position,q.target)-q.target.r;assert(sep>=.35-1e-4&&sep<.8);}
 collisions.push({name:q.name,b,end,travel:dist(b,end.state.position)});
 }finally{await page.keyboard.up('w');}}
 return {moves,mouse:{angles0,angles1},collisions};
}
async function outerForestAB(page,q,label,cap){
 await pose(page,q);const on=await capture(page,label+'-on',{full:true,cap,hud:false});await page.evaluate(()=>window.__braiesPilot.outerForestToggle(false));
 const off=await capture(page,label+'-off',{cap,hud:false});assert(!off.receipt.state.outerForest.visible);assert.equal(off.receipt.state.lake.exteriorFaces,30193);assert.deepEqual(off.receipt.state.position,on.receipt.state.position);assert.deepEqual(off.receipt.state.geometry,on.receipt.state.geometry);assert.equal(off.receipt.state.outer.faces,on.receipt.state.outer.faces);
 await page.evaluate(()=>window.__braiesPilot.outerForestToggle(true));const restored=await capture(page,label+'-restored',{full:true,cap,hud:false});assert.equal(restored.receipt.rgbaSha256,on.receipt.rgbaSha256,'actual same-camera outer forest restoration not exact');let changed=0;for(let k=0;k<on.bytes.length;k+=4)if(Math.max(...[0,1,2].map(j=>Math.abs(on.bytes[k+j]-off.bytes[k+j])))>4)changed++;
 assert(changed>100,'exterior forest invisible in actual '+label);return {pose:q,actual:true,changedPixels:changed,restoredExact:true,on:on.receipt,off:off.receipt};
}
async function actualPhysicalMotion(page,plan,cap){
 const q=plan.canopyWitness;await pose(page,q);const before=await page.evaluate(()=>window.__braiesPilot.canopyPhysicalWitness()),d0=await get(page);assert.equal(before['fir-near-relief'].faces,15130);assert.deepEqual(before['fir-near-relief'].instances.map(r=>r.id),[365]);const pineIds=before['pine-near'].instances.map(r=>r.id);assert(pineIds.includes(175)&&pineIds.includes(579),'two existing real pine allocations in physical crown witness');
 await pose(page,{...q,yaw:q.yaw+1});const rotated=await page.evaluate(()=>window.__braiesPilot.canopyPhysicalWitness());assert.deepEqual(rotated,before,'real source LOD must not depend on head rotation');await pose(page,q);await page.bringToFront();await page.keyboard.down('w');try{await page.waitForFunction(b=>Math.hypot(window.__braiesPilot.diagnostics().position.x-b.x,window.__braiesPilot.diagnostics().position.z-b.z)>.30,d0.position,{timeout:30000});}finally{await page.keyboard.up('w');}
 const moved=await inspect(page);assert(moved.spatial.walkable&&!moved.spatial.blocked&&Math.abs(moved.state.position.y-moved.spatial.sourceY)<1e-5);assert(moved.state.canopyCounts.nearestFarDistanceM>=20&&moved.state.canopyCounts.reliefNearTrees<=1&&moved.state.canopyCounts.fullMidTrees===0);const after=await page.evaluate(()=>window.__braiesPilot.canopyPhysicalWitness());await capture(page,'cap'+cap+'-physical-source-literal-movement',{full:true,cap,hud:false});await pose(page,q);return {sourceRoot:365,actualPineIds:pineIds,rotationStable:true,literalMovementM:dist(d0.position,moved.state.position),before,after};
}
async function main(cap){
 const r=await open(cap);try{
  const p=r.page;await settle(p);const plan=await p.evaluate(()=>window.__braiesPilot.plan());assert.equal(plan.views.length,4);assert.equal(plan.cases.length,3);assert(plan.movement&&plan.canopyWitness);
  const views=[],q0=plan.views[0],extra=[249,293,311].map(deg=>({...q0,name:'critique-'+deg,yaw:deg*Math.PI/180,pitch:deg===249?-.68:-.045}));
  const far=await p.evaluate(()=>window.__braiesPilot.lakeFarPose());assert(far);
  const poses=[...plan.views,...extra,plan.canopyWitness,far];
  const primaryFailures=[];for(const q of poses)try{await pose(p,q);const ray=await p.evaluate(q=>window.__braiesPilot.ray(q.x,q.z),q);assert(ray.walkable&&Number.isFinite(ray.rendered)&&Math.abs(ray.rendered-ray.source)<1e-5);const a=await capture(p,'cap'+cap+'-'+q.name,{full:true,cap});views.push({...a.receipt,ray});}catch(e){primaryFailures.push({pose:q.name,error:String(e.stack??e)});await json('cap'+cap+'-primary-failures.json',primaryFailures);}assert.equal(primaryFailures.length,0,JSON.stringify(primaryFailures));
  await pose(p,plan.views.find(q=>q.name==='source-ground-lookdown'));const depthReceipt=await depth(p,'cap'+cap+'-ground-lookdown');
  const outerRays=[];for(const [x,z]of [[-130,-130],[133,-140],[-400,70],[430,200],[20,400],[80,750]]){const ray=await p.evaluate(([x,z])=>window.__braiesPilot.outerRay(x,z),[x,z]);assert(ray&&!ray.innerWalkable);if(ray.water)assert.equal(ray.rendered,null);else{assert(Number.isFinite(ray.rendered)&&Number.isFinite(ray.sourceVisual));assert(Math.abs(ray.rendered-ray.sourceVisual)<.002);}outerRays.push({x,z,...ray});}
  let shadow=null,abFloor=null,abWater=null,abOuter=null,cost=null;
  if(cap===16){
   const s=await p.evaluate(()=>window.__braiesPilot.actualShadow());assert(s&&s.width===2048&&s.height===2048);const b=Buffer.from(s.rgba,'base64');assert.equal(b.length,s.width*s.height*4);let occupied=0;for(let i=0;i<b.length;i+=4)occupied+=!(b[i]===255&&b[i+1]===255&&b[i+2]===255&&b[i+3]===255);assert(occupied>1000);await writeFile(join(out,'cap16-shadow-rgba.gz'),gzipSync(b,{level:3}));shadow={size:[s.width,s.height],occupied,sha256:sha(b),state:s.state};
   await p.evaluate(()=>window.__braiesPilot.lakeHold(true));
   await pose(p,far);const a=await p.evaluate(()=>window.__braiesPilot.lakeCapture({active:true,reflection:true})),b0=await p.evaluate(()=>window.__braiesPilot.lakeCapture({active:false,keepContinuation:true}));const wa=await capture(p,'cap16-water-on',{full:true,cap,result:a,hud:false}),wb=await capture(p,'cap16-water-original-same-geometry',{cap,result:b0,hud:false});
   const markers=[];for(const [name,maskColor]of [['black',0],['white',0xffffff],['black-restored',0]]){const m=raw(await p.evaluate(maskColor=>window.__braiesPilot.lakeCapture({active:true,mask:true,maskColor}),maskColor));await writeFile(join(out,'cap16-water-native-mask-'+name+'-rgba.gz'),gzipSync(m,{level:3}));markers.push(m);}abWater=compareActualWaterFrames(wa.bytes,wb.bytes,...markers,width,height);
   abOuter=[await outerForestAB(p,far,'cap16-outer-forest-across-lake',cap),await outerForestAB(p,extra.find(v=>v.name==='critique-311'),'cap16-outer-forest-northwest',cap)];
   await p.evaluate(()=>window.__braiesPilot.lakeCapture({active:true}));
   await p.evaluate(()=>window.__braiesPilot.lakeHold(false));
   const q=plan.views.find(v=>v.name==='source-ground-lookdown');if(fullWitness)cost=await actualFloorCost(p,q,3);
  }
  if(cap===32){await p.evaluate(()=>window.__braiesPilot.lakeHold(true));abOuter=[await outerForestAB(p,far,'cap32-outer-forest-across-lake',cap),await outerForestAB(p,extra.find(v=>v.name==='critique-311'),'cap32-outer-forest-northwest',cap)];await p.evaluate(()=>window.__braiesPilot.lakeHold(false));}
  abFloor=[];const floorPoses=[plan.views.find(v=>v.name==='source-ground-lookdown'),...extra];for(const q of floorPoses){const f=await actualFloorABBA(p,q);const label='cap'+cap+'-floor-'+q.name;await capture(p,label+'-off',{cap,result:f.before,hud:false});await capture(p,label+'-on',{full:true,cap,result:f.after,hud:false});abFloor.push({pose:q.name,changedPixels:f.changedPixels,changedRatio:f.changedRatio,meanRGBDelta:f.meanRGBDelta,restoredExact:f.restoredExact,stableExact:f.stableExact});}
  const physicalMotion=await actualPhysicalMotion(p,plan,cap);const gameplay=await controls(p,plan);const final=await get(p);assert.equal(final.lighting.bakes,1);checkBase(final,cap);verifyNetwork(r);
  return {kind:'main',cap,physical:r.physical,views,depth:depthReceipt,outerRays,gameplay,physicalMotion,shadow,abFloor,abWater,abOuter,softwareFloorCost:cost,requestCount:r.requests.length};
 }finally{await r.browser.close();}
}
async function variant(name,url,detail,relief,poseName){
 const r=await open(16,{url});try{await settle(r.page);const p=r.page,plan=await p.evaluate(()=>window.__braiesPilot.plan()),q=poseName==='canopy'?plan.canopyWitness:plan.views.find(v=>v.name==='source-ground-lookdown');await pose(p,q);const a=await capture(p,'cap16-'+name,{full:true,cap:16,detail,relief});let cost=null;if(detail==='balanced'&&fullWitness)cost=await actualFloorCost(p,q,3);verifyNetwork(r);return {kind:name,receipt:a.receipt,softwareFloorCost:cost};}finally{await r.browser.close();}
}
async function fallback(name,routes,check){
 const r=await open(16,{routes});try{await settle(r.page);const p=r.page,plan=await p.evaluate(()=>window.__braiesPilot.plan());await pose(p,plan.views[0]);const a=await capture(p,'cap16-fallback-'+name,{cap:16});check(a.receipt.state);assert.equal(r.responses.length>=routes.length,true,JSON.stringify(r.responses));verifyNetwork(r);return {kind:name,routes,responses:r.responses,receipt:a.receipt};}finally{await r.browser.close();}
}
async function literal(){
 const r=await open(16,{url:''});try{const p=r.page;assert.deepEqual(await p.evaluate(()=>Object.keys(window.__braiesPilot)),['diagnostics']);const b=await get(p);await p.keyboard.down('w');try{await p.waitForFunction(b=>Math.hypot(window.__braiesPilot.diagnostics().position.x-b.position.x,window.__braiesPilot.diagnostics().position.z-b.position.z)>.2,b,{timeout:30000});}finally{await p.keyboard.up('w');}
 const e=await get(p);assert(e.witness&&e.baseReadyFrame>0);await p.keyboard.press('r');await p.waitForFunction(b=>Math.hypot(window.__braiesPilot.diagnostics().position.x-b.position.x,window.__braiesPilot.diagnostics().position.z-b.position.z)<1e-5,b,{timeout:30000});verifyNetwork(r);return {kind:'literal-root-walk',before:r.beforeOptional,after:e,movementM:dist(b.position,e.position),qaControlsAbsent:true};}finally{await r.browser.close();}
}
try{
 const capFailures=[];for(const c of caps)try{const row=await main(c);results.push(row);await json('cap'+c+'-main.json',row);}catch(e){capFailures.push({cap:c,error:String(e.stack??e)});await json('native-cap-failures.json',capFailures);}
 if(caps.includes(16)){
  if(fullWitness){results.push(await variant('floor-balanced','?qa=1&floorDetail=balanced','balanced',true,'floor'));results.push(await variant('canopy-relief-off','?qa=1&relief=off','full',false,'canopy'));}
  results.push(await fallback('ground-and-outer-404',['**/media/pilot-ground/ground-color-rgba8.bin','**/media/outer-survey/dtm-f32le.bin'],d=>{assert.equal(d.terrainState,'fallback');assert.equal(d.floorState,'fallback');assert.equal(d.outer?.status,'unavailable');assert(!d.outerForest?.visible&&!d.exteriorVisible&&d.cameraFar===230);}));
  results.push(await fallback('floor-and-daylight-404',['**/media/forest-floor/fern0-near.bin','**/media/pilot-light/day.webp'],d=>{assert.equal(d.terrainState,'ready');assert.equal(d.floorState,'fallback');assert.equal(d.lighting?.state,'fallback');assert(d.lighting.shadowState!=='ready');}));
  results.push(await fallback('near-fir-and-lake-module-404',['**/media/canopy/fir-near.brc','**/lake-reflection.mjs'],d=>{assert.equal(d.canopyState,'lod-fallback');assert(d.canopyCounts.nearTrees>0&&d.canopyCounts.midTrees>0&&d.canopyCounts.nearestFarDistanceM>=20);assert.equal(d.optional.lake,'fallback');assert(!d.outerForest?.visible&&!d.exteriorVisible&&d.cameraFar===230);}));
  results.push(await fallback('outer-forest-asset-404',['**/media/outer-forest/stand.json'],d=>{assert.equal(d.outerForest?.status,'fallback');assert(!d.outerForest?.visible&&d.exteriorVisible&&d.outer.visible&&d.lake.continuationVisible);assert.equal(d.lake.exteriorFaces,30193);}));
  results.push(await literal());
 }
 assert.equal(capFailures.length,0,JSON.stringify(capFailures));await json('native-result.json',{status:'PASS_ACTUAL_INTEGRATED_WEBGL2',renderer:'stock Firefox native software WebGL2 (LIBGL_ALWAYS_SOFTWARE=1)',hardwareFPS:false,results});
 console.log('Actual integrated native gate PASS',caps.join(','));
}catch(e){await json('native-result.json',{status:'FAIL',error:String(e.stack??e),hardwareFPS:false,results});throw e;}
finally{await server.close();}
