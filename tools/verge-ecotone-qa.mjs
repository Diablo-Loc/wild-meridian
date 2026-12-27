import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';
// Full-game native material proof. Serve the exact prior public dist as WM_VERGE_BASE.
// Captures are actual unmodified beauty frames. No synthetic colour or paper ground surrogate.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {createServer} from 'node:http';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {resolve,sep,extname} from 'node:path';import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';import {distIdentity} from './verge-dist-identity.mjs';
import {createPinnedNativeCapture,nativeOrderReplayAllowed,verifyPinnedNativeReplay} from './pinned-native-order.mjs';
import {holdOriginalRefinement,createApronSchedule,stageApronOrder,verifyApronSchedule} from './apron-native-order.mjs';
import {observeWoodlandShade,settleWoodlandShade,stableBeauty} from './settled-woodland-shade.mjs';
import {nightVehiclePhotometry,verifyNightVehiclePhotometry,verifyNightVehicleUniforms} from './night-vehicle-photometry.mjs';
import {verifyLiteralRoute} from './literal-route-controls.mjs';
import {buildGateBridge,instrumentFixedSource,verifyPose} from './integrated-v62-gate.mjs';import {stagePassFlora,settleTextureProfile,textureProfileProbe} from './settled-pass-flora.mjs';
const full=process.argv.includes('--integrated-v64');
const source=resolve('dist'),base=process.env.WM_VERGE_BASE&&resolve(process.env.WM_VERGE_BASE),out=resolve(process.env.WM_VERGE_OUT??'.qa/verge'),cap=Number(process.env.WM_VERGE_CAP??16),pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');assert.ok(base&&base!==source);assert.ok([16,32].includes(cap));
const baseTree=await distIdentity(base);assert.equal(baseTree,process.env.WM_VERGE_BASE_TREE??'9d823b3b9bbc4b11d32e4b03417c351340893dce','actual byte-verified baseline distribution');
const upgrade=['/layered-aerial.mjs','/vehicle-coachwork.mjs'];
const asset='/media/verge-ecotone/stony-track.webp',mod='/verge-ecotone.mjs',later='/woodland-colonies.mjs',roots={baseline:base,candidate:source,asset404:source};
const oracle=await readFile(new URL('./terrain-compatibility-qa.mjs',import.meta.url),'utf8');
const bridge=buildGateBridge(oracle,textureProfileProbe)+'\nlet wm64CaptureOrder;window.__wm64OrderCapture=expected=>(wm64CaptureOrder??=('+createPinnedNativeCapture.toString()+')(render,scene,cam,stats,canvas))(expected);\n'+`
// The generic terrain fixture pauses RAF, then sets the camera and hour.
// Synchronize the exact production vehicle update before each beauty frame.
// worldTime is animation time, not hour. Do not let the initial dawn probe
// remain active at noon/dusk/night when RAF is stopped.
window.__wm64VehicleSync=()=>{
 if(!heroVehicle?.ready)throw Error('resident licensed vehicle missing');
 heroVehicle.update({x:car.x,z:car.z,speed,turn:0,dt:0,hour,mist,distance:Math.hypot(cam.position.x-car.x,cam.position.z-car.z),cockpit:mode==='drive'&&first&&heroVehicle.ready,chase:mode==='drive'&&!first});
};
window.__wmApronOrder=()=>{const count=stats?.swardCounts;return {ground:!!stats?.passGroundActive,sward:stats?.swardState,tree:stats?.eastApronTreeState,plant:stats?.eastApronPlantState,established:count?.established?.groups??0,rooted:count?.rooted??0,preparation:count?.preparation??null};};
window.__wm64FeatureState=()=>({coat:heroVehicle?.coachwork??null});
window.__vergeFixedTiming=()=>{
 const gl=render.getContext(),ms=[];for(let i=0;i<8;i++){gl.finish();const t=performance.now();stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();gl.finish();if(i>=2)ms.push(performance.now()-t);}return ms;};
window.__vergeBeauty=(night=false)=>{stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();
 const gl=render.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,raw=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
 let b='';for(let i=0;i<raw.length;i+=16384)b+=String.fromCharCode(...raw.subarray(i,i+16384));
 const ground=window.__wmGround(),prog=[ground.material].flat().map(m=>{const p=render.properties.get(m).currentProgram?.program;if(!p)return null;
 const f=gl.getAttachedShaders(p).find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER);const src=gl.getShaderSource(f);return {name:m.name,linked:gl.getProgramParameter(p,gl.LINK_STATUS),ecotone:src.includes('wm_ecotone_road_v1'),pedon:src.includes('wm_pedon_physical_v1'),src};}).filter(Boolean);
 const air=[];const seen=new Set();scene.traverse(o=>{if(!o.isMesh)return;for(const m of [o.material].flat()){
 if(!m||seen.has(m)||!m.userData.surveyDiffuse)continue;seen.add(m);const p=render.properties.get(m).currentProgram?.program;if(!p)continue;
 const f=gl.getAttachedShaders(p).find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER);const src=gl.getShaderSource(f);
 air.push({name:m.name,linked:gl.getProgramParameter(p,gl.LINK_STATUS),layered:src.includes('float wmOptical='),src});}});
 const plantRows=[];scene.traverse(o=>{
  if(!o.isInstancedMesh||!o.visible||o.count===0)return;
  const a=o.instanceMatrix.array,raw=new Uint32Array(a.buffer,a.byteOffset,o.count*16);
  let h=2166136261;for(const n of raw)h=Math.imul(h^n,16777619);
  plantRows.push([o.name,o.count,o.geometry.index?.count??o.geometry.attributes.position.count,h>>>0]);
 });
 plantRows.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))); const result={plantRows,air,feature:{coat:heroVehicle?.coachwork??null,aerial:!!scene.userData.layeredAerial},w,h,raw:btoa(b),png:canvas.toDataURL('image/png'),prog,draws:render.info.render.calls,tris:render.info.render.triangles};
 if(night){
  const active=cmesh.children.find(o=>o.visible&&o.name.startsWith('Licensed SUV'));if(!active||!cmesh.visible)throw Error('native night vehicle not resident');
  const rows=[],seen=new Set();active.traverse(o=>{if(!o.isMesh||seen.has(o.material))return;seen.add(o.material);const pr=render.properties.get(o.material).currentProgram?.program;if(!pr||!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error('night SUV program missing');
   const samplerTypes=[0x8B5E,0x8B60,0x8B5F,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DCA,0x8DCB,0x8DCC,0x8DCF,0x8DD2,0x8DD3,0x8DD4,0x8DD7];let samplers=0;for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(pr,i);if(samplerTypes.includes(u.type))samplers+=u.size;}
   const loc=gl.getUniformLocation(pr,'wmRoadProbe');rows.push({linked:true,samplers,probe:loc?Array.from(gl.getUniform(pr,loc)):null});});
  result.vehicleLight={hour,rows,eye:cam.position.toArray(),lod:heroVehicle.level,car:[car.x,car.z,car.yaw]};
  // Hide only the actual car for a silhouette reference, then restore the
  // full beauty draw before the existing independent terrain/depth oracle.
  cmesh.visible=false;try{stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();const px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);let str='';for(let i=0;i<px.length;i+=16384)str+=String.fromCharCode(...px.subarray(i,i+16384));result.background=btoa(str);}finally{cmesh.visible=true;stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();}
 }
 return result;};
`;
let mode='baseline',events=[],errors=[],browser,anchorOrder=null;const mime={'.mjs':'text/javascript','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream','.html':'text/html','.css':'text/css'};
const server=createServer(async(req,res)=>{const dir=mode==='literal'?source:roots[mode],list=events,p=new URL(req.url,'http://localhost').pathname,f=resolve(dir,'.'+(p==='/'?'/index.html':p)),record=s=>res.once('finish',()=>list.push([p,s]));try{if(!f.startsWith(dir+sep))throw Error('outside');if(mode!=='literal'&&replyHistoricalRoadSeat(res,p,'v64-verge-pinned'))return;if(mode!=='literal'&&p===later){record(404);res.writeHead(404);res.end('Later western planting is not part of the V64 pinned comparison');return;}if(upgrade.includes(p)&&(!full||mode==='asset404')){record(404);res.writeHead(404);res.end('optional component unavailable');return;}if(mode==='asset404'&&p===asset){record(404);res.writeHead(404);res.end('optional scan absent');return;}
 if(mode!=='literal'&&p==='/sward-worker.mjs')await anchorOrder.requestWorker();
 const actual=await readFile(f),b=mode==='literal'?actual:p==='/woodland-shade.mjs'?observeWoodlandShade(String(actual)):p==='/pass-ground-realism.mjs'&&mode==='baseline'?holdOriginalRefinement(String(actual)):instrumentFixedSource(p,actual,bridge);record(200);res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});res.end(b);
 }catch(e){if(e.code!=='ENOENT')errors.push(String(e));record(404);res.writeHead(404);res.end();}});
const poses={...(full?{ridgeDawn:[-606,635,3,6.35,.07],ridgeNoon:[-606,635,114,12,.075],ridgeDusk:[-606,635,114,17.7,.075],ridgeNight:[-606,635,114,23,.075]}:{}),ground249:[-609.1,635,249,6+20/60,-.72],forest293:[-609.1,635,293,6.5,-.23],forest311:[-609.1,635,311,6+26/60,-.10],east114:[-606,635,114,6.35,.032]};const frame={},report={mode:full?'integrated-v64':'isolated-verge',cap,baseTree,candidateTree:await distIdentity(source),images:[],comparisons:{},receipts:{},timings:{},anchorOrder:{}};const sha=x=>createHash('sha256').update(x).digest('hex');
try{
 await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await pw.firefox.launch({headless:false});
 for(const kind of Object.keys(roots)){mode=kind;events=[];anchorOrder=createApronSchedule(kind);report.anchorOrder[kind]={events:anchorOrder.events};const page=await browser.newPage({viewport:{width:720,height:405},deviceScaleFactor:1}),e=[];
 try{
 page.on('pageerror',x=>e.push(x.message));page.on('console',x=>{if(x.type()==='error'&&/shader error|link_status|context lost|invalid_operation/i.test(x.text()))e.push(x.text());});
 await page.addInitScript(n=>{const p=WebGL2RenderingContext.prototype,get=p.getParameter;p.getParameter=function(k){const v=get.call(this,k);if(k===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=v;return n===16?Math.min(16,v):v;}return k===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&n===16?Math.min(32,v):v;};},cap);
 if(kind==='baseline')await page.addInitScript(()=>{globalThis.__wmApronDeferRefine=true;});
 const settle=await stagePassFlora(page);await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics=balanced&view=pass-ground-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});await stageApronOrder(page,anchorOrder);await settle();
 await page.waitForFunction(n=>{const s=window.__wmJoinReady?.();return s?.renderer==='webgl'&&s.drawn==='webgl'&&s.ground&&s.humus==='ready'&&s.near==='ready'&&s.middle==='ready'&&s.growth==='ready'&&s.bough==='ready'&&s.stand?.pine==='ready'&&s.pines&&s.hero==='ready'&&s.sward==='ready'&&s.tree==='ready'&&s.plant==='ready'&&s.sky==='ready'&&s.d.scan===(n===16?'ready':'full');},cap,{timeout:150000});
 if(kind!=='baseline'){const coat=full&&kind==='candidate'?'ready':'fallback';await page.waitForFunction(expected=>window.__wm64FeatureState().coat===expected,coat,{timeout:150000});}
 await settleTextureProfile(page);
 // Start the actual daylight receiver deliberately at a common, real pose.
 // Use the production update, not a fabricated field, then freeze only
 // after the same genuine result has been installed in each native page.
 await page.evaluate(()=>window.__wmJoinPose([-609.1,635,293,12,-.23]));
 const shadeWarm=await settleWoodlandShade(page,{installed:true});
 assert.ok(shadeWarm.applied&&shadeWarm.desired&&shadeWarm.applied.casterRevision===shadeWarm.desired.casterRevision);
 await settleTextureProfile(page);
 await page.evaluate(()=>window.__wmFreeze());await page.waitForFunction(()=>window.__wmStopped===true);await page.evaluate(()=>window.__wmJoinWarmPine());
 for(const [name,pose] of Object.entries(poses)){
 await page.evaluate(v=>window.__wmJoinPose(v),pose);
 const shade=await settleWoodlandShade(page,{installed:true});
 // The first update enqueues a new field for a changed sun/anchor. The
 // second uses that exact applied field and updates its true strength.
 await page.evaluate(v=>window.__wmJoinPose(v),pose);
 if(full) await page.evaluate(()=>{window.__wm64VehicleSync();});
 const draw=()=>page.evaluate(night=>window.__vergeBeauty(night),full&&name==='ridgeNight');
 const b=await stableBeauty(draw,{same:(a,b)=>a.raw===b.raw&&a.background===b.background&&JSON.stringify(a.plantRows)===JSON.stringify(b.plantRows)});
 // Preserve authentic normal render and full native draw/binding inventory
 // BEFORE doing any exact-order diagnostic. Never canonicalize healthy
 // candidate or cap32. V65's isolated cap16 protected east114 reference
 // and true404 also reproduced the previously identified native one-pixel
 // edge; retain the same strict R4 order proof for that one additional view.
 // All other isolated views retain their original natural byte equality.
 const witness=full&&cap===16&&(kind==='baseline'||kind==='asset404')||!full&&cap===16&&name==='east114'&&(kind==='baseline'||kind==='asset404');
 const naturalFile=kind+'-'+name+'.png',naturalRaw=Buffer.from(b.raw,'base64');
 await writeFile(resolve(out,naturalFile),Buffer.from(b.png.split(',')[1],'base64'));await writeFile(resolve(out,kind+'-'+name+'.rgba.gz'),gzipSync(naturalRaw,{level:4}));
 let orderWitness=null,detail=null,file=naturalFile,raw=naturalRaw;
 if(witness){
  const capture=await page.evaluate(()=>window.__wm64OrderCapture(null));assert.equal(capture.raw,b.raw,'the observation preserves the real stable draw');
  detail={camera:capture.camera,budget:capture.budget,plan:capture.plan};
  assert.equal(detail.budget[0],b.draws);assert.equal(detail.budget[1],b.tris);
  orderWitness={naturalFile,naturalRaw:sha(naturalRaw),planFile:kind+'-'+name+'-natural-draws.json.gz',draws:detail.plan.length};
  await writeFile(resolve(out,orderWitness.planFile),gzipSync(JSON.stringify(detail)));
  (report.nativeOrderWitness??={})[kind+'-'+name]=orderWitness;
 }
 const s=await page.evaluate(()=>window.__wmJoinShot());verifyPose(s,cap,false);
 if(witness&&kind==='asset404'){
  const prior=frame['baseline-'+name];assert.ok(prior?.orderDetails,'actual pinned native draw inventory exists');
  assert.equal(naturalRaw.length,prior.raw.length);
  let changed=0,maxChannel=0;for(let i=0;i<naturalRaw.length;i+=4){const d=Math.max(...[0,1,2,3].map(k=>Math.abs(naturalRaw[i+k]-prior.raw[i+k])));if(d){changed++;maxChannel=Math.max(maxChannel,d);}}
  orderWitness.naturalComparison={changed,maxChannel,pixels:naturalRaw.length/4,pinnedRaw:sha(prior.raw)};
  if(!naturalRaw.equals(prior.raw)){
   const expected=nativeOrderReplayAllowed(prior.orderDetails,detail);
   const replay=await page.evaluate(ids=>window.__wm64OrderCapture(ids),expected);
   const replayDetails={camera:replay.camera,budget:replay.budget,plan:replay.plan};
   const replayRGBA=Buffer.from(replay.raw,'base64'),replayFile=kind+'-'+name+'-pinned-native-order.png';
   await writeFile(resolve(out,replayFile),Buffer.from(replay.png.split(',')[1],'base64'));
   await writeFile(resolve(out,kind+'-'+name+'-pinned-native-order.rgba.gz'),gzipSync(replayRGBA,{level:4}));
   await writeFile(resolve(out,kind+'-'+name+'-pinned-native-order-draws.json.gz'),gzipSync(JSON.stringify(replayDetails)));
   verifyPinnedNativeReplay(prior.orderDetails,replayDetails);
   // No image tolerance; prove the native submission sequence, then require
   // every raw byte of the genuine replay matches the pinned real framebuffer.
   assert.ok(replayRGBA.equals(prior.raw),'exact same native draw order still differs from pinned pixels');
   orderWitness.replayFile=replayFile;orderWitness.replayRaw=sha(replayRGBA);orderWitness.replayed=true;
   file=replayFile;raw=replayRGBA;
  }else orderWitness.replayed=false;
 }
 if(process.env.WM_VERGE_PERF==='1'&&kind!=='asset404'){
  report.timings[kind+'-'+name]=await page.evaluate(()=>window.__vergeFixedTiming());
 }
 assert.equal(raw.length,b.w*b.h*4);assert.ok(b.prog.length&&b.prog.every(p=>p.linked));const capable=b.prog.filter(p=>p.pedon);assert.ok(capable.length>0);assert.equal(capable.some(p=>p.ecotone),kind==='candidate');assert.ok(s.depth.missing===0&&s.depth.depthLeaks===0&&s.depth.alphaMin===255);
 const rich=full&&kind==='candidate';assert.equal(b.feature.aerial,rich);assert.equal(b.feature.coat,kind==='baseline'?null:rich?'ready':'fallback');
 if(full&&name.startsWith('ridge'))assert.ok(b.air.length>0&&b.air.every(p=>p.linked&&p.layered===rich),'actual linked landscape programs');
 for(const p of [...b.prog,...b.air])await writeFile(resolve(out,sha(p.src)+'.frag.glsl'),p.src);
 const row={kind,name,file,orderWitness,shade,plantRows:b.plantRows,feature:b.feature,air:b.air.map(p=>({name:p.name,linked:p.linked,layered:p.layered,source:sha(p.src)})),raw:sha(raw),draws:b.draws,tris:b.tris,depth:s.depth,camera:s.camera,geometry:s.geometry,programs:s.programs.map(a=>a.map(p=>p&&[p.name,p.linked,p.samplers])),source:b.prog.map(p=>[p.name,p.ecotone,sha(p.src)]),width:b.w,height:b.h};const background=b.background?Buffer.from(b.background,'base64'):null;if(background){assert.equal(b.vehicleLight.hour,23);assert.equal(b.vehicleLight.lod,'near');if(rich)verifyNightVehicleUniforms(b.vehicleLight.rows,cap);else assert.ok(b.vehicleLight.rows.length===3&&b.vehicleLight.rows.every(r=>r.linked&&r.samplers<=cap&&r.probe===null));row.vehicleLight=b.vehicleLight;row.background=sha(background);await writeFile(resolve(out,kind+'-'+name+'-no-car.rgba.gz'),gzipSync(background,{level:4}));}frame[kind+'-'+name]={row,raw,background,orderDetails:detail};report.images.push(row);
 }
 const receipts=p=>events.filter(x=>x[0]===p).map(x=>x[1]);const expected=kind==='asset404'?404:200,ok=(p,status)=>receipts(p).length>0&&receipts(p).every(x=>x===status);if(kind==='baseline')assert.deepEqual(receipts(asset),[]);else assert.ok(ok(asset,expected)&&ok(mod,200),'unambiguous real HTTP '+expected);if(kind!=='baseline')for(const path of upgrade)assert.ok(ok(path,full&&kind==='candidate'?200:404),'genuine module request '+path);
 // The V65 later artwork module is truly unavailable in this historical
 // fixture; the healthy/unmodified literal game and V65 comparison keep it.
 assert.deepEqual(receipts(later),kind==='baseline'?[]:[404],'real historical V65 colony module absence');
 report.receipts[kind]=events.filter(x=>[asset,mod,later,...upgrade].includes(x[0]));report.anchorOrder[kind]=verifyApronSchedule(anchorOrder,events);assert.deepEqual(e,[]);assert.deepEqual(errors,[]);
 }finally{anchorOrder.releaseWorker('teardown');await page.close();}}
 for(const name of Object.keys(poses)){const a=frame['baseline-'+name],b=frame['candidate-'+name],c=frame['asset404-'+name];for(const f of [b,c]){assert.deepEqual(f.row.camera,a.row.camera);assert.deepEqual(f.row.geometry,a.row.geometry);assert.deepEqual(f.row.programs,a.row.programs,'matched actual fragment sampler budgets');assert.equal(f.row.draws,a.row.draws);assert.equal(f.row.tris,a.row.tris);const local=r=>r.plantRows.filter(a=>/^East apron herb |^East apron fir |^Alpine sward /i.test(a[0]));assert.deepEqual(local(f.row),local(a.row),'matched real visible meadow plant matrices');}
 assert.deepEqual(c.row.source,a.row.source,'true scan404 bound original shader');assert.equal(c.row.raw,a.row.raw,'true scan404 renders original image');let changed=0;for(let i=0;i<b.raw.length;i+=4){assert.equal(b.raw[i+3],255);if(Math.max(...[0,1,2].map(k=>Math.abs(b.raw[i+k]-a.raw[i+k])))>4)changed++;}report.comparisons[name]={changed,fraction:changed/(b.raw.length/4)};}
 assert.ok(report.comparisons.ground249.fraction>.03,'material must visibly change original close complaint view');if(full){assert.ok(['ridgeDawn','ridgeNoon','ridgeDusk'].some(k=>report.comparisons[k].changed>350),'A/B must visibly differ at a full-game ridge view');}else assert.equal(report.comparisons.east114.changed,0,'out-of-region protected camera');
 if(full){const a=frame['baseline-ridgeNight'],b=frame['candidate-ridgeNight'],c=frame['asset404-ridgeNight'];for(const f of [b,c]){assert.deepEqual(f.row.vehicleLight.eye,a.row.vehicleLight.eye);assert.deepEqual(f.row.vehicleLight.car,a.row.vehicleLight.car);assert.equal(f.row.vehicleLight.hour,a.row.vehicleLight.hour);}assert.equal(c.row.background,a.row.background,'true 404 restores exact pinned no-car environment');report.nightVehicle=nightVehiclePhotometry(a.raw,b.raw,a.background,b.background);verifyNightVehiclePhotometry(report.nightVehicle);}
 if(full){mode='literal';events=[];report.literal=await verifyLiteralRoute(browser,'http://127.0.0.1:'+server.address().port+'/',cap,'v67');assert.deepEqual(errors,[]);}
 await writeFile(resolve(out,'verge-comparison.json'),JSON.stringify(report,null,2));console.log(report.comparisons);
}catch(e){await writeFile(resolve(out,'verge-comparison-partial.json'),JSON.stringify({...report,error:String(e)},null,2));throw e;}finally{await browser?.close();await new Promise(r=>server.close(r));}
