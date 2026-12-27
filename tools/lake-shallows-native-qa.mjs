// Actual full game, actual lake/terrain/depth, pinned untouched V67-R3.
// Optional same-resident local smoke stops after one close view and is NEVER
// a hosted pass. No production renderer or private Site mutation.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {resolve,sep,extname} from 'node:path';
import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';
import {buildGateBridge,instrumentFixedSource} from './integrated-v62-gate.mjs';
import {stagePassFlora,settleTextureProfile,textureProfileProbe} from './settled-pass-flora.mjs';
import {observeWoodlandShade,settleWoodlandShade,stableBeauty} from './settled-woodland-shade.mjs';
import {createApronSchedule,stageApronOrder,verifyApronSchedule} from './apron-native-order.mjs';
import {verifyLiteralRoute} from './literal-route-controls.mjs';import {distIdentity} from './verge-dist-identity.mjs';
import {lakeWalk,spawn} from '../dist/world.mjs';

const root=resolve('dist'),base=process.env.WM_LAKE_BASE&&resolve(process.env.WM_LAKE_BASE),out=resolve(process.env.WM_LAKE_OUT??'.qa/lake-mineral'),cap=Number(process.env.WM_LAKE_CAP??16),profile=process.env.WM_LAKE_PROFILE??'balanced',smoke=process.env.WM_LAKE_SMOKE==='1',width=Number(process.env.WM_LAKE_WIDTH??720),height=Math.round(width*9/16),exe=process.env.WM_CHROMIUM;
assert.ok([16,32].includes(cap)&&['balanced','high'].includes(profile)&&width>=640);
assert.ok(process.env.GITHUB_ACTIONS!=='true'||!smoke&&!exe,'hosted exact native gate requires every pose and stock Firefox');
assert.ok(smoke||base&&base!==root);
const pin='e1f31f12037ca42a489fc527bb3f945f58ed6a95',pinDist='7f7a8a3c0ba54b7d7e46303d658843bc75448e2a';
if(base)assert.equal(await distIdentity(base),pinDist,'actual V67 R3 bytes pinned');
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const bridge=buildGateBridge(await readFile('tools/terrain-compatibility-qa.mjs','utf8'),textureProfileProbe)+`
const wmWater=()=>scene.children.find(o=>o.material?.uniforms?.basinDepth&&o.material?.uniforms?.lakeSkyline);
const wmBytes=a=>{let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s);};
window.__wmApronOrder=()=>{const count=stats?.swardCounts;return {ground:!!stats?.passGroundActive,sward:stats?.swardState,tree:stats?.eastApronTreeState,plant:stats?.eastApronPlantState,established:count?.established?.groups??0,rooted:count?.rooted??0,preparation:count?.preparation??null};};
window.__wmLakeState=()=>{const m=wmWater()?.material,u=m?.uniforms;return {status:scene.userData.lakeMineral??null,ready:u?.wmLakeMineralReady?.value??null,photo:scene.userData.movingSky,measured:!!scene.userData.measuredSkyAir,coat:heroVehicle?.coachwork,native:window.__wmPhysicalCap,cap:render.getContext().getParameter(render.getContext().MAX_TEXTURE_IMAGE_UNITS),shadow:qualityControl?.state.shadow,profile:qualityControl?.state.profile};};
window.__wmLakeSetPose=pose=>{window.__wmJoinPose(pose);qualityControl?.update(pose[0],cam.position.y,pose[1],performance.now()/1000);
 heroVehicle?.update({x:car.x,z:car.z,speed,turn:0,dt:0,hour,mist,distance:Math.hypot(cam.position.x-car.x,cam.position.z-car.z),cockpit:mode==='drive'&&first&&heroVehicle.ready,chase:mode==='drive'&&!first});
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();};
const wmDrawLake=()=>{stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();};
window.__wmLakeAtlas=()=>{const tex=wmWater().material.uniforms.basinDepth.value,a=tex.image.data,rg=new Uint8Array(a.length/2),ba=new Uint8Array(a.length/2);
 for(let k=0;k<a.length/4;k++){rg.set(a.subarray(k*4,k*4+2),k*2);ba.set(a.subarray(k*4+2,k*4+4),k*2);}
 return {width:tex.image.width,height:tex.image.height,rg:wmBytes(rg),ba:wmBytes(ba),noMips:!tex.generateMipmaps,texType:tex.type,texFormat:tex.format};};
window.__wmLakeFrame=(active=null)=>{
 const water=wmWater(),mat=water.material,gl=render.getContext(),u=mat.uniforms.wmLakeMineralReady,prior=u?.value;
 if(active!==null){if(!u)throw Error('mineral shader unavailable');u.value=active?1:0;}
 try{wmDrawLake();gl.finish();const w=canvas.width,h=canvas.height,raw=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
  const p=render.properties.get(mat).currentProgram?.program;if(!p)throw Error('actual water shader never drawn');
  const linked=gl.getProgramParameter(p,gl.LINK_STATUS),types=[0x8b5e,0x8b60,0x8b5f,0x8b62,0x8dc1,0x8dc4,0x8dc5,0x8dca,0x8dcb,0x8dcc,0x8dcf,0x8dd2,0x8dd3,0x8dd4,0x8dd7],samplers=[];
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const a=gl.getActiveUniform(p,i);if(types.includes(a.type))samplers.push([a.name,a.size]);}
  const src=gl.getAttachedShaders(p).filter(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER).map(s=>gl.getShaderSource(s)).join('');
  let alpha=255;for(let i=3;i<raw.length;i+=4)alpha=Math.min(alpha,raw[i]);
  return {w,h,raw:wmBytes(raw),png:canvas.toDataURL('image/png'),draws:render.info.render.calls,tris:render.info.render.triangles,linked,samplers:samplers.sort((a,b)=>a[0].localeCompare(b[0])),srcHas:src.includes('wmMineralTransmission'),alpha,clock:worldClock(),motion:motionClock(),hour,cam:[...cam.position.toArray(),...cam.quaternion.toArray()],ready:u?.value??null,shadow:!!qualityControl?.state.shadow,depth:stats.terrainDiagnostics()};
 }finally{if(u)u.value=prior;}
};
// Diagnostic mask ONLY (not beauty): same actual lake vertex geometry,
// terrain/depth test, same normal/refraction shader; replace final color
// solely for identification of visible water & real local effect support.
window.__wmLakeMask=()=>{
 const water=wmWater(),old=water.material,u=old.uniforms.wmLakeMineralReady,prior=u.value,mark='gl_FragColor=vec4(mix(radiance,lakeHaze,haze),1.);';
 if(old.fragmentShader.split(mark).length!==2)throw Error('actual lake output marker absent');
 const m=new T.ShaderMaterial({uniforms:old.uniforms,vertexShader:old.vertexShader,fragmentShader:old.fragmentShader.replace(mark,'gl_FragColor=vec4(wmBedWeight,3./255.,250./255.,1.);'),depthWrite:old.depthWrite,depthTest:old.depthTest,side:old.side});
 water.material=m;u.value=1;
 try{wmDrawLake();const gl=render.getContext(),w=canvas.width,h=canvas.height,raw=new Uint8Array(w*h*4);gl.finish();gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
  const pr=render.properties.get(m).currentProgram?.program;if(!pr||!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error('actual water mask shader not linked');
  return {w,h,raw:wmBytes(raw)};
 }finally{u.value=prior;water.material=old;m.dispose();wmDrawLake();}
};
window.__wmLakeTiming=(blocks)=>{
 const u=wmWater().material.uniforms.wmLakeMineralReady,old=u.value,gl=render.getContext(),rows=[];
 try{for(let block=0;block<blocks;block++)for(const active of(block%2?[true,false,false,true]:[false,true,true,false])){
  u.value=active?1:0;gl.finish();const t=performance.now();wmDrawLake();gl.finish();
  rows.push({block,active,ms:performance.now()-t,draws:render.info.render.calls,tris:render.info.render.triangles});
 }return rows;}finally{u.value=old;}
};
`;
const sha=b=>createHash('sha256').update(b).digest('hex'),mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.bin':'application/octet-stream','.json':'application/json'};
let mode='live',literal=false,receipts=[],order,browser,serverErrors=[];
const modulePath='/lake-shallows.mjs',photoPath='/media/layby/gravel-photo.png';
const server=createServer(async(req,res)=>{const u=new URL(req.url,'http://localhost'),p=u.pathname,dir=mode==='base'?base:root,events=receipts,kind=mode,f=resolve(dir,'.'+(p==='/'?'/index.html':p)),record=s=>res.once('finish',()=>events.push([p,s,u.search]));
 try{assert.ok(f.startsWith(dir+sep));if(!literal&&p==='/sward-worker.mjs')await order.requestWorker();
  if(kind==='module404'&&p===modulePath||kind==='photo404'&&p===photoPath&&u.searchParams.has('lake-mineral')){record(404);res.writeHead(404);res.end('Optional lake mineral unavailable');return;}
  const bytes=await readFile(f),body=literal?bytes:p==='/woodland-shade.mjs'?observeWoodlandShade(String(bytes)):instrumentFixedSource(p,bytes,bridge);
  record(200);res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});res.end(body);
 }catch(e){if(e.code!=='ENOENT')serverErrors.push(String(e));record(404);res.writeHead(404);res.end();}
});
const e=lakeWalk().at(-1),pass=spawn(0),poses={close:[e.x-1.8,e.z-.5,88,11.5,-.34],bank:[e.x+1.7,e.z+5.5,87,11.5,-.37],dawn:[e.x-1.8,e.z-.5,88,6.35,-.34],dusk:[e.x-1.8,e.z-.5,88,17.45,-.25],night:[e.x-1.8,e.z-.5,88,23,-.34],far:[pass.x,pass.z,114,11.5,.032],western:[pass.x,pass.z,293,6.5,-.23]};
const report={pin,pinDist,cap,profile,width,height,smoke,images:{},atlas:{},receipts:{},orders:{},timings:{},literal:{},literalReceipts:{}},frames={};
const nativeCap=p=>p.addInitScript(n=>{const k=WebGL2RenderingContext.prototype,g=k.getParameter;k.getParameter=function(v){const r=g.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=r;return n===16?Math.min(16,r):r;}return v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&n===16?Math.min(32,r):r;};},cap);
async function capture(page,name,active=null){
 const f=await stableBeauty(()=>page.evaluate(n=>__wmLakeFrame(n),active),{same:(a,b)=>a.raw===b.raw&&a.draws===b.draws&&a.tris===b.tris});
 const bytes=Buffer.from(f.raw,'base64');assert.equal(bytes.length,f.w*f.h*4);assert.equal(f.alpha,255);assert.ok(f.linked&&f.samplers.reduce((s,x)=>s+x[1],0)<=cap);
 assert.equal(f.depth.fragmentUnits,cap);assert.ok(Object.values(f.depth.groups).filter(Boolean).every(x=>x.linked&&x.within&&x.samplers<=cap));
 await writeFile(resolve(out,name+'.png'),Buffer.from(f.png.split(',')[1],'base64'));await writeFile(resolve(out,name+'.rgba.gz'),gzipSync(bytes,{level:4}));
 const {raw,png,...row}=f;row.sha=sha(bytes);report.images[name]=row;frames[name]={row,bytes};return f;
}
const change=(a,b)=>{assert.equal(a.length,b.length);let changed=0,gt4=0,max=0;for(let i=0;i<a.length;i+=4){let d=Math.max(...[0,1,2,3].map(c=>Math.abs(a[i+c]-b[i+c])));if(d)changed++;if(d>4)gt4++;max=Math.max(max,d);}return {changed,gt4,max};};
const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
try{
 await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=exe?await pw.chromium.launch({executablePath:exe,headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage']}):await pw.firefox.launch({headless:false});
 const url='http://127.0.0.1:'+server.address().port+'/';
 for(mode of smoke?['live']:['base','live','module404','photo404']){
  receipts=[];order=createApronSchedule('candidate');const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|too many|validate_status|invalid_operation/i.test(m.text()))errors.push(m.text());});
   await nativeCap(page);const settle=await stagePassFlora(page);
   await page.goto(url+'?qa=1&graphics='+profile+'&view=pass-ground-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});
   await stageApronOrder(page,order);await settle();
   await page.waitForFunction(({cap,mode})=>{const s=__wmJoinReady(),w=__wmLakeState(),state=mode==='base'?null:mode==='live'?'ready':'fallback';
    return s?.drawn==='webgl'&&s.ground&&s.humus==='ready'&&s.near==='ready'&&s.middle==='ready'&&s.growth==='ready'&&s.bough==='ready'&&s.stand?.pine==='ready'&&s.hero==='ready'&&s.sward==='ready'&&s.tree==='ready'&&s.plant==='ready'&&s.sky==='ready'&&s.d?.scan===(cap===16?'ready':'full')&&w?.status===state&&w?.photo==='ready'&&w.measured&&w.coat==='ready'&&w.native>=32;
   },{cap,mode},{timeout:150000});
   await settleTextureProfile(page);await page.evaluate(()=>__wmLakeSetPose([-609.1,635,293,12,-.23]));await settleWoodlandShade(page,{installed:true});await settleTextureProfile(page);
   await page.evaluate(()=>__wmFreeze());await page.waitForFunction(()=>window.__wmStopped===true);await page.evaluate(()=>__wmJoinWarmPine());
   const atlas=await page.evaluate(()=>__wmLakeAtlas()),rg=Buffer.from(atlas.rg,'base64'),ba=Buffer.from(atlas.ba,'base64');
   assert.equal(rg.length,384*384*2);assert.equal(ba.length,rg.length);assert.deepEqual([atlas.width,atlas.height],[384,384]);assert.ok(atlas.noMips);
   await writeFile(resolve(out,mode+'-depthRG.gz'),gzipSync(rg));await writeFile(resolve(out,mode+'-mineralBA.gz'),gzipSync(ba));
   report.atlas[mode]={width:atlas.width,height:atlas.height,rg:sha(rg),ba:sha(ba),type:atlas.texType,format:atlas.texFormat};if(mode!=='live'){assert.ok(ba.every((v,i)=>i%2?v===255:v===0));}
   for(const [name,pose] of Object.entries(smoke?{close:poses.close}:poses)){
    await page.evaluate(p=>__wmLakeSetPose(p),pose);const shade=await settleWoodlandShade(page,{installed:true});await page.evaluate(p=>__wmLakeSetPose(p),pose);
    const healthy=await capture(page,mode+'-'+name);
    const s=await page.evaluate(()=>__wmJoinShot());const row=report.images[mode+'-'+name];row.geometry=s.geometry;row.terrainOracle=s.depth;row.shade=shade;
    assert.equal(s.depth.missing,0);assert.equal(s.depth.depthLeaks,0);assert.equal(s.depth.alphaMin,255);
    assert.equal(healthy.srcHas,mode==='live');
    if(mode==='live'){
     const before=await capture(page,'live-off-'+name,false),after=await capture(page,'live-on-'+name,true);
     const A=frames['live-off-'+name].bytes,B=frames['live-on-'+name].bytes;
     assert.equal(sha(B),row.sha,'natural live vs explicit enabled actual image');
     assert.equal(before.draws,after.draws);assert.equal(before.tris,after.tris);assert.deepEqual(before.cam,after.cam);
     const d=change(A,B);row.sameResident=d;
     if(['night','far','western'].includes(name))assert.equal(d.changed,0,'night, deep/far and nonwater remain exact in the same resident game');
     if(['close','bank','dawn','dusk'].includes(name)){
      const m=await page.evaluate(()=>__wmLakeMask()),raw=Buffer.from(m.raw,'base64');assert.equal(raw.length,A.length);await writeFile(resolve(out,'actual-mask-'+name+'.rgba.gz'),gzipSync(raw));
      let water=0,affected=0,large=0;const support=new Uint8Array(raw.length/4),w=m.w,h=m.h;
      for(let i=0;i<raw.length;i+=4)if(raw[i+1]===3&&raw[i+2]===250&&raw[i+3]===255){water++;if(raw[i]>0){support[i/4]=1;affected++;}}
      for(let i=0;i<A.length;i+=4){if(Math.max(...[0,1,2].map(k=>Math.abs(A[i+k]-B[i+k])))<=4)continue;const p=i/4,x=p%w,y=Math.floor(p/w);let hit=false;
       for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&support[(y+dy)*w+x+dx])hit=true;
       if(!hit)large++;
      }
      row.mask={water,affected,unexplainedGt4:large};
      assert.ok(water>1000&&affected>500,'nontrivial actual visible shallow water');
      assert.equal(large,0,'substantial RGB changes must lie in real water support (one-pixel raster border)');
      assert.ok(d.gt4>500,'visible actual near-shore improvement, not only source metadata');
     }
     if(name==='close'){
      const timing=await page.evaluate(()=>__wmLakeTiming(6));assert.ok(timing.every(t=>t.draws===healthy.draws&&t.tris===healthy.tris));
      const a=timing.filter(t=>!t.active).map(t=>t.ms),b=timing.filter(t=>t.active).map(t=>t.ms);
      report.timings[name]={samples:timing,offMedian:median(a),onMedian:median(b),relative:median(b)/median(a),note:'Software-native same resident scene ABBA, not hardware FPS'};
     }
    }
    await writeFile(resolve(out,mode+'-'+name+'.json'),JSON.stringify(row,null,2));
   }
   report.orders[mode]=verifyApronSchedule(order,receipts);assert.deepEqual(errors,[]);
   report.receipts[mode]=receipts.filter(([p,,q])=>p===modulePath||p===photoPath);
   const mod=report.receipts[mode].filter(x=>x[0]===modulePath).map(x=>x[1]),photo=report.receipts[mode].filter(x=>x[0]===photoPath&&x[2].includes('lake-mineral')).map(x=>x[1]);
   assert.deepEqual(mod,mode==='base'?[]:[mode==='module404'?404:200]);assert.deepEqual(photo,mode==='base'||mode==='module404'?[]:[mode==='photo404'?404:200]);
   assert.ok(report.receipts[mode].some(x=>x[0]===photoPath&&x[1]===200&&!x[2]),'existing dry-shore photo still available');
  }finally{order.releaseWorker('teardown');await page.close();}
 }
 if(!smoke){
  for(const kind of ['live','module404','photo404'])assert.equal(report.atlas[kind].rg,report.atlas.base.rg,'all signed depth bytes unchanged');
  assert.notEqual(report.atlas.live.ba,report.atlas.base.ba);
  for(const kind of ['module404','photo404'])assert.equal(report.atlas[kind].ba,report.atlas.base.ba,'genuine missing returns original packed texture');
  for(const view of Object.keys(poses)){
   const a=frames['base-'+view];
   for(const kind of ['live','module404','photo404']){const b=frames[kind+'-'+view];assert.deepEqual(b.row.cam,a.row.cam);assert.deepEqual(b.row.geometry,a.row.geometry);assert.deepEqual(b.row.terrainOracle,a.row.terrainOracle);assert.equal(b.row.draws,a.row.draws);assert.equal(b.row.tris,a.row.tris);assert.deepEqual(b.row.samplers,a.row.samplers);}
   for(const kind of ['module404','photo404','live-off'])assert.ok(frames[kind+'-'+view].bytes.equals(a.bytes),kind+' exact prior image '+view);
   if(['night','far','western'].includes(view))assert.ok(frames['live-'+view].bytes.equals(a.bytes),'unchanged deep/night/land '+view);
  }
  literal=true;const release=(await readFile(resolve(root,'index.html'),'utf8')).match(/data-release="([^"]+)"/)?.[1];
  for(mode of ['live','module404','photo404']){
   receipts=[];report.literal[mode]=await verifyLiteralRoute(browser,url,cap,release);
   const paths=receipts.filter(([p,,q])=>p===modulePath||p===photoPath&&q.includes('lake-mineral'));
   report.literalReceipts[mode]=paths;
   assert.deepEqual(paths.filter(r=>r[0]===modulePath).map(r=>r[1]),[mode==='module404'?404:200]);
   assert.deepEqual(paths.filter(r=>r[0]===photoPath).map(r=>r[1]),mode==='module404'?[]:[mode==='photo404'?404:200]);
  }
 }
 assert.deepEqual(serverErrors,[]);await writeFile(resolve(out,'measured.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({cap,profile,smoke,images:Object.keys(report.images),timings:report.timings,atlas:report.atlas},null,2));
}catch(error){await writeFile(resolve(out,'partial.json'),JSON.stringify({...report,error:String(error),mode},null,2));throw error;}finally{await browser?.close();await new Promise(r=>server.close(r));}
