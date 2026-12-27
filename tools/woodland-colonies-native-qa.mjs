import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';
// Expensive native visual QA. Invoke only when scheduling native WebGL is
// approved. Real WebGL frames are evidence; this script alone is not.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {resolve,dirname,sep,extname} from 'node:path';
import {buildGateBridge,instrumentFixedSource,verifyPose,verifyBayPose} from './integrated-v62-gate.mjs';
import {stagePassFlora,settleTextureProfile,textureProfileProbe} from './settled-pass-flora.mjs';
import {vertexSlotsWithin16,readVertexSlots} from './native-vertex-slots.mjs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {createApronSchedule,stageApronOrder,verifyApronSchedule} from './apron-native-order.mjs';
import {distIdentity} from './verge-dist-identity.mjs';
import {observeWoodlandShade,settleWoodlandShade,stableBeauty} from './settled-woodland-shade.mjs';
import {verifyLiteralRoute} from './literal-route-controls.mjs';
import {roadX} from '../dist/world.mjs';
import {visualCheck} from '../dist/visual-check.mjs';
const baseSHA='55c31d5d4f58ae3a1f85d0d9891f5b3983ac0d4a',baseDist='ce1fd45686cc22b103e421b0b63913d1d3a9ed9d',hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(process.env.WM_COLONY_RUN_NATIVE,'yes','native render requires an explicit opt-in');
const base=await realpath(process.env.WM_COLONY_BASE_DIST),candidate=await realpath('dist'),out=resolve(process.env.WM_COLONY_OUT),cap=Number(process.env.WM_COLONY_CAP),w=Number(process.env.WM_COLONY_WIDTH||720),h=Math.round(w*9/16);
assert.equal(execFileSync('git',['-C',dirname(base),'rev-parse','HEAD'],{encoding:'utf8'}).trim(),baseSHA);assert.equal(execFileSync('git',['-C',dirname(base),'status','--porcelain','--untracked-files=all','--','dist'],{encoding:'utf8'}).trim(),'');assert.notEqual(base,candidate);assert.ok([16,32].includes(cap)&&w>=480);
assert.equal(await distIdentity(base),baseDist,'actual served pristine V64 R4 files');
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.json':'application/json','.png':'image/png'},pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE||'playwright');
const bridge=buildGateBridge(await readFile('tools/terrain-compatibility-qa.mjs','utf8'),textureProfileProbe)+`
window.__wmBedState=()=>({coat:heroVehicle?.coachwork,air:!!scene.userData.layeredAerial,release:document.documentElement.dataset.release});
window.__wmBedRender=()=>{heroVehicle.update({x:car.x,z:car.z,speed,turn:0,dt:0,hour,mist,distance:Math.hypot(cam.position.x-car.x,cam.position.z-car.z),cockpit:mode==='drive'&&first&&heroVehicle.ready,chase:mode==='drive'&&!first});stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();};
window.__wmApronOrder=()=>{const count=stats?.swardCounts;return {ground:!!stats?.passGroundActive,sward:stats?.swardState,tree:stats?.eastApronTreeState,plant:stats?.eastApronPlantState,established:count?.established?.groups??0,rooted:count?.rooted??0,preparation:count?.preparation??null};};
window.__wmBedEastRows=()=>scene.children.filter(o=>/^East apron herb |^East apron fir |^Alpine sward /.test(o.name)&&o.isInstancedMesh).map(o=>{
 const a=o.instanceMatrix.array,raw=new Uint8Array(a.buffer,a.byteOffset,o.count*16*4);let bytes='';
 for(let i=0;i<raw.length;i+=16384)bytes+=String.fromCharCode(...raw.subarray(i,i+16384));
 return [o.name,o.visible,o.count,btoa(bytes)];
});
window.__wmBedMontaneRows=()=>scene.children.filter(o=>/^Montane (fir|pine)-(near|mid)$/.test(o.name)&&o.isInstancedMesh).map(o=>({name:o.name,count:o.count,visible:o.visible,faces:o.geometry.index.count/3}));
window.__wmBedSward=()=>stats.swardCounts;
const wmCheckSlots=${readVertexSlots.toString()};
window.__wmBedRows=()=>{const gl=render.getContext();return scene.children.filter(o=>/^Living understory (weed0|weed1|grass3)$|^Pass apron leaf$/.test(o.name)).map(o=>{
 const pr=render.properties.get(o.material).currentProgram?.program,linked=!!(pr&&gl.getProgramParameter(pr,gl.LINK_STATUS));
 return {name:o.name,count:o.count,triangles:(o.geometry.index?.count??o.geometry.attributes.position.count)/3,colony:o.userData.wmColony===true,linked,
 slots:linked?wmCheckSlots(gl,pr):null,albedo:o.material.map?.image?.src??null};
});};window.__wmBedRGB=()=>{window.__wmBedRender();const gl=render.getContext(),a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return {rgba:btoa(s),png:canvas.toDataURL('image/png'),draw:render.info.render.calls,tris:render.info.render.triangles};};`;
let mode=null,literal=false,order;const roadSeatReceipts=[],ledger={},serverErrors=[],control={},scheduleReceipts={},anchorOrder={};
const server=createServer(async(req,res)=>{try{
 const pathname=new URL(req.url,'http://localhost').pathname,root=mode==='base'?base:candidate,file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+sep))throw Error('Path outside scene');
 const roadSeatMode=mode;
 if(!literal&&replyHistoricalRoadSeat(res,pathname,'v65-colonies-pinned',r=>{roadSeatReceipts.push({...r,mode:roadSeatMode});console.log('Historical colonies road-seat receipt',JSON.stringify(roadSeatReceipts.at(-1)));}))return;
 if(literal&&pathname==='/road-tyre-seat.mjs')res.once('finish',()=>roadSeatReceipts.push({mode:roadSeatMode,path:pathname,status:res.statusCode}));
 const isTarget=pathname==='/woodland-colonies.mjs'||pathname.startsWith('/media/woodland-colonies/');
 const lost=(mode.endsWith('no-module')&&pathname==='/woodland-colonies.mjs')||(mode.endsWith('no-map')&&pathname==='/media/woodland-colonies/beds-color.webp');
 const receipts=ledger[mode],record=status=>res.once('finish',()=>receipts.push([pathname,status]));
 if(!literal&&pathname==='/sward-worker.mjs')await order.requestWorker();
 if(lost){record(404);res.writeHead(404);res.end('Optional forest bed asset unavailable');return;}
 let bytes=await readFile(file);if(isTarget)record(200);if(!literal)res.once('finish',()=>scheduleReceipts[mode].push([pathname,200]));if(!literal)bytes=pathname==='/woodland-shade.mjs'?observeWoodlandShade(String(bytes)):instrumentFixedSource(pathname,bytes,bridge);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
 }catch(e){if(e.code!=='ENOENT')serverErrors.push(String(e));res.writeHead(404);res.end();}});
const poses=Object.fromEntries(['pass-ground-feedback','pass-293','pass-feedback','bay-east'].map(v=>{const t=visualCheck('?view='+v);return[v,[t.x,t.z,t.yaw*180/Math.PI,t.hour,t.pitch]]}));
poses['walk-8']=[roadX(630)-11,630,293,6.5,-.27];poses['walk-21']=[roadX(625)-25,625,311,6.5,-.28];
const snapshots={};let browser,attempting=null;
try{
 await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await pw.firefox.launch({headless:false});
 for(mode of ['base','new','no-module','no-map']){
  ledger[mode]=[];scheduleReceipts[mode]=[];order=createApronSchedule('candidate');const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1}),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error'&&/shader error|invalid_operation|context lost|too many|validate_status/i.test(e.text()))errors.push(e.text())});
   await page.addInitScript(c=>{const p=WebGL2RenderingContext.prototype,g=p.getParameter;p.getParameter=function(n){const r=g.call(this,n);if(n===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=r;return c===16?Math.min(16,r):r;}return n===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&c===16?Math.min(32,r):r;};},cap);
   const settle=await stagePassFlora(page);await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics=balanced&view=pass-ground-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});await stageApronOrder(page,order);await settle();
   await page.waitForFunction(({cap,good})=>{const s=window.__wmJoinReady?.(),rows=window.__wmBedRows?.();return s?.drawn==='webgl'&&s.ground&&s.humus==='ready'&&s.tree==='ready'&&s.plant==='ready'&&s.sky==='ready'&&s.sward==='ready'&&s.growth==='ready'&&s.bough==='ready'&&s.near==='ready'&&s.middle==='ready'&&s.hero==='ready'&&s.stand?.pine==='ready'&&s.d?.scan===(cap===16?'ready':'full')&&rows?.length===4&&rows.every(o=>o.colony===good);},{cap,good:mode==='new'},{timeout:150000});
   await page.waitForFunction(()=>window.__wmBedState().coat==='ready'&&window.__wmBedState().air,null,{timeout:90000});
   assert.equal(await page.evaluate(()=>__wmBedState().release),mode==='base'?'v64':'v67');
   await settleTextureProfile(page);await page.evaluate(()=>window.__wmJoinPose([-609.1,635,293,12,-.23]));
   await settleWoodlandShade(page,{installed:true});await settleTextureProfile(page);
   await page.evaluate(()=>window.__wmFreeze());await page.waitForFunction(()=>window.__wmStopped===true);await page.evaluate(()=>window.__wmJoinWarmPine());
   for(const [name,pose] of Object.entries(poses)){
    await page.evaluate(v=>window.__wmJoinPose(v),pose);const shade=await settleWoodlandShade(page,{installed:true});await page.evaluate(v=>window.__wmJoinPose(v),pose);
    attempting=mode+'-'+name;
    const raw=await stableBeauty(()=>page.evaluate(()=>__wmBedRGB()),{same:(a,b)=>a.rgba===b.rgba&&a.draw===b.draw&&a.tris===b.tris}),beds=await page.evaluate(()=>__wmBedRows()),eastRows=await page.evaluate(()=>window.__wmBedEastRows()),montane=await page.evaluate(()=>window.__wmBedMontaneRows()),sward=await page.evaluate(()=>window.__wmBedSward()),d=await page.evaluate(()=>__wmJoinShot());
    // Persist observed beauty, matrix/LOD inventory, and depth/program facts
    // before asserting. A failed pose remains diagnosable as a captured
    // experiment; only successfully verified rows enter snapshots.
    const tag=attempting;
    await writeFile(resolve(out,tag+'.png'),Buffer.from(raw.png.split(',')[1],'base64'));
    const pixels=Buffer.from(raw.rgba,'base64');assert.equal(pixels.length,w*h*4);await writeFile(resolve(out,tag+'.rgba.gz'),gzipSync(pixels,{level:4}));
    const row={camera:d.camera,geometry:d.geometry,draws:raw.draw,triangles:raw.tris,depth:d.depth,shade,width:w,height:h,hash:hash(pixels),cap:d.diag.fragmentUnits,beds,eastRows,montane,sward,stand:d.stand,diag:d.diag,programs:d.programs,materials:d.materials,fullAlpha:d.fullAlpha,fullColors:d.fullColors};await writeFile(resolve(out,tag+'.json'),JSON.stringify(row));
    assert.ok(eastRows.some(r=>/^East apron herb /.test(r[0])));
    if(name==='bay-east')verifyBayPose(d,cap,montane,sward,eastRows);else verifyPose(d,cap,false);
    assert.ok(d.depth.oracleCovered>2000&&!d.depth.missing&&!d.depth.depthLeaks&&d.depth.alphaMin===255);assert.ok(d.programs.flat().filter(Boolean).every(o=>o.linked&&o.samplers<=cap));assert.equal(d.diag.fragmentUnits,cap);
    if(name.startsWith('walk-')||name==='pass-ground-feedback')assert.ok(beds.some(o=>o.linked&&o.count>0),'linked populated native bed batch');
    for(const o of beds.filter(o=>o.linked)){assert.ok(vertexSlotsWithin16(o.slots));assert.equal(o.colony,mode==='new');}
    snapshots[tag]={...row,pix:pixels};attempting=null;
   }
   anchorOrder[mode]=verifyApronSchedule(order,scheduleReceipts[mode]);assert.deepEqual(errors,[]);assert.deepEqual(roadSeatReceipts.filter(r=>r.mode===mode).map(r=>r.status),mode==='base'?[]:[404],'actual later road-seat source rollback receipt');
  }finally{order.releaseWorker('teardown');await page.close();}
 }
 const results={};
 assert.deepEqual(ledger.base,[]);assert.deepEqual(ledger['no-module'],[['/woodland-colonies.mjs',404]]);assert.ok(ledger['no-map'].some(r=>r[0].endsWith('/beds-color.webp')&&r[1]===404));const want=['/woodland-colonies.mjs',...['weed0.bin','weed1.bin','grass3.bin','weed0-middle.bin','weed1-middle.bin','grass3-middle.bin','clumps.webp','beds-color.webp','beds-normal.webp'].map(n=>'/media/woodland-colonies/'+n)].sort();
 assert.deepEqual(ledger.new.map(([url])=>url).sort(),want);assert.ok(ledger.new.every(r=>r[1]===200));assert.deepEqual(ledger['no-map'].map(([url])=>url).sort(),want);assert.ok(ledger['no-map'].every(([p,s])=>s===(p.endsWith('/beds-color.webp')?404:200)));
 for(const n of Object.keys(poses)){
  const a=snapshots['base-'+n],b=snapshots['new-'+n];
  for(const m of ['no-module','no-map']){const f=snapshots[m+'-'+n];assert.deepEqual(f.camera,a.camera);assert.deepEqual(f.geometry,a.geometry);assert.deepEqual(f.eastRows,a.eastRows,'actual eastern apron and sward matrices unchanged through failure');assert.deepEqual(f.depth,a.depth);assert.equal(f.draws,a.draws);assert.equal(f.triangles,a.triangles);assert.ok(f.pix.equals(a.pix),m+' real 404 must return exact V64 '+n);}
  assert.deepEqual(a.geometry,b.geometry);assert.deepEqual(a.camera,b.camera);assert.deepEqual(a.eastRows,b.eastRows,'canonical eastern apron rows and drawn sward unaffected by western colonies');
  let changed=0;for(let i=0;i<a.pix.length;i+=4){assert.equal(b.pix[i+3],255);if(Math.max(...[0,1,2].map(j=>Math.abs(a.pix[i+j]-b.pix[i+j])))>4)changed++;}
  const ratio=changed/(w*h);results[n]={changed,ratio,drawDelta:b.draws-a.draws,triangleDelta:b.triangles-a.triangles};if(n==='bay-east'){assert.ok(ratio<.008);assert.ok(b.pix.equals(a.pix),'actual distant non-western full frame unaffected');}else assert.ok(ratio>.004,'actual visible pass change');
  assert.ok(b.draws<=a.draws+1,'no added vegetation batch');
 }
 literal=true;
 for(mode of ['literal-new','literal-no-module','literal-no-map']){
  ledger[mode]=[];control[mode]=await verifyLiteralRoute(browser,'http://127.0.0.1:'+server.address().port+'/',cap,'v67');
  assert.deepEqual(roadSeatReceipts.filter(r=>r.mode===mode).map(r=>r.status),[200],'literal game loads actual road-seat module');
  const active=ledger[mode];if(mode==='literal-no-module')assert.deepEqual(active,[['/woodland-colonies.mjs',404]]);
  else{assert.deepEqual(active.map(([url])=>url).sort(),want);assert.ok(active.every(([p,s])=>s===(mode==='literal-no-map'&&p.endsWith('/beds-color.webp')?404:200)));}
 }
 assert.deepEqual(serverErrors,[]);await writeFile(resolve(out,'paired.json'),JSON.stringify({width:w,height:h,cap,baseSHA,baseDist,ledger,roadSeatReceipts,anchorOrder,results,control},null,2));console.log(results);
}catch(error){await writeFile(resolve(out,'partial.json'),JSON.stringify({cap,baseSHA,baseDist,mode,ledger,roadSeatReceipts,anchorOrder,control,captured:Object.keys(snapshots),attempting,error:String(error)},null,2));throw error;}finally{await browser?.close();await new Promise(r=>server.close(r));}
