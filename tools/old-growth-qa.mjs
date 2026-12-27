import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';
// Native exact v57 vs old-growth tree replacement. No test switch in production.
import{createServer}from'node:http';import{createRequire}from'node:module';import{resolve,dirname,extname,sep}from'node:path';import{readFile,writeFile,mkdir,mkdtemp,rm}from'node:fs/promises';import{tmpdir}from'node:os';import{execFileSync}from'node:child_process';import assert from'node:assert/strict';
import{stagePassFlora,textureProfileProbe,settleTextureProfile}from'./settled-pass-flora.mjs';
import{replyOldGrowthV64Module}from'./old-growth-v64-isolation.mjs';
const root=resolve('dist'),pub='2eaa1ac676f01cb8f96a8754071fe240597234bc',exactTree='f352e181a495c922f2072ce25ce1fd6376248842',pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),bin=process.env.WM_CHROMIUM,fallback=process.env.WM_GROWTH_FALLBACK,only=process.env.WM_GROWTH_SIDE;
const temp=await mkdtemp(resolve(tmpdir(),'wm-old-growth-')),base=resolve(temp,'dist'),out=resolve(process.env.WM_GROWTH_OUT??resolve(temp,'qa'));
if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',pub],{timeout:45000});
assert.equal(execFileSync('git',['rev-parse',pub+'^{tree}'],{encoding:'utf8'}).trim(),exactTree);
assert.equal(execFileSync('git',['rev-parse',pub+':dist'],{encoding:'utf8'}).trim(),'c86ee94ed22427563c616008f4f046d802ef5da9');
execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',pub,'dist'],{maxBuffer:80*1024*1024})});
// In genuine v57 the optional gravel-photo callback wraps the same road
// shader as the ground refiner. If it resolves before the refiner, the road
// has three extra scanned-stone samplers. Both orders report all assets ready,
// and their linked sampler lists can differ. For the byte-exact
// 404 test only, select one real v57 order on BOTH sides: allow refined ground
// to commit, then release the original, successful gravel photo request. Do
// not alter a production mesh, uniform, draw order, sample or pixel tolerance.
async function stageRoadOrder(page){
 let release,notify,held=0,ok=0;const seen=new Promise(r=>notify=r),latch=new Promise(r=>release=r),pattern='**/media/layby/gravel-photo.png';
 await page.route(pattern,async r=>{held++;notify();await latch;await r.continue();});
 page.on('response',r=>{if(r.url().endsWith('/media/layby/gravel-photo.png')&&r.ok())ok++;});
 return {async complete(){
  let timer;try{await Promise.race([seen,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('real gravel photograph was not requested')),90000))]);
   const before=await page.evaluate(()=>{const d=document.querySelector('#game').dataset;return {ground:d.qaPassGroundActive,shoulder:d.qaShoulderBlend};});
   assert.equal(before.ground,'true');assert.equal(before.shoulder,'false');assert.ok(held>0);
   release();await page.waitForFunction(()=>document.querySelector('#game')?.dataset.qaShoulderBlend==='true',null,{timeout:90000});assert.ok(ok>0,'the original held photograph completed normally');console.log('real road order: refined ground then original shoulder photograph',before,held,ok);
  }finally{clearTimeout(timer);release();}
 },release};
}
const bridge=`
${textureProfileProbe}
window.wmTillRegion=()=>stats?.tillRegion;
// A source-v57 per-draw readPixels witness identified the two differing
// MSAA edge samples as ground vs a real botanical clump, not the road.
// Inspect actual completed compact program; do not force material IDs.
window.wmFixtureGround=()=>{
 const o=scene.children.find(o=>o.isMesh&&o.material?.name==='Terrain / compatible real scans'&&o.geometry.attributes.position.count>30000),pr=o&&render.properties.get(o.material).currentProgram?.program;
 return !!pr&&render.getContext().getProgramParameter(pr,render.getContext().LINK_STATUS);
};
window.wmFeatureReady=()=>heroVehicle?.state==='ready'&&(heroVehicle.coachwork==null||heroVehicle.coachwork==='fallback')&&stats?.eastApronTreeState==='ready'&&stats?.eastApronPlantState==='ready';
if(!window.wmInitial||window.wmShot){render.render(scene,cam);window.wmInitial=true;
 if(window.wmShot){window.wmShot=false;window.wmScene=scene;window.wmStats=stats;
 window.wmProbe=(capture=true)=>{
  const gl=render.getContext(),buf=new Uint8Array(canvas.width*canvas.height*4),observed=[],plan=[],restore=[],hashes=new WeakMap();
  // A 404 must give the real v57 artwork back. Asset completion may assign
  // different Three material IDs; that changes a few MSAA edge samples even
  // when comparing two unmodified v57 boots. Retain its complete natural
  // main-pass submission order. Replay that observed order ONLY in a second
  // render of fallback, after recording the normal unmodified fallback first.
  // No replacements/filters, depth changes, material edits or image tolerance.
  function digest(arr,count=arr?.length){if(!arr)return '-';let h=hashes.get(arr);if(h?.[0]===count)return h[1];const bytes=new Uint8Array(arr.buffer,arr.byteOffset,Math.min(count,arr.length)*arr.BYTES_PER_ELEMENT);let v=2166136261;for(let i=0;i<bytes.length;i++)v=Math.imul(v^bytes[i],16777619)>>>0;const t=v.toString(16);hashes.set(arr,[count,t]);return t;}
  function sig(o,g,m,b){
    const attr=g?.attributes?.position,arr=attr?.array??attr?.data?.array,count=o.isInstancedMesh?o.count:0,tex=t=>t?.source?.data?.src?.split('/media/').at(-1)??'-';
    return JSON.stringify([o.name,o.type,attr?.count??0,digest(arr),g?.index?.count??0,digest(g?.index?.array),count,digest(o.instanceMatrix?.array,count*16),m.type,m.name,m.side,m.transparent,m.depthWrite,tex(m.map),m.color?.getHex(),...o.matrixWorld.elements,b?.start??-1,b?.count??-1,b?.materialIndex??-1]);}
  scene.traverse(o=>{const ground=o.isMesh&&o.material?.name==='Terrain / compatible real scans'&&o.geometry.attributes.position.count>30000,botany=o.name==='Living plant middle LOD botanical atlas';
    if(!ground&&!botany&&(!window.wmWantPlan||!(o.isMesh||o.isLine||o.isPoints||o.isSprite)))return;
    const old=o.onAfterRender;o.onAfterRender=function(...xs){old?.apply(this,xs);if(ground||botany)observed.push(ground?'ground':'botany');if(window.wmWantPlan)plan.push(sig(o,xs[3],xs[4],xs[5]));};restore.push(()=>o.onAfterRender=old);
  });
  let naturalPlan=null,naturalRGBA=null;
  if(window.wmExpectedPlan){
   render.render(scene,cam);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);let raw='';for(let i=0;i<buf.length;i+=16384)raw+=String.fromCharCode(...buf.subarray(i,i+16384));naturalRGBA=btoa(raw);
   naturalPlan=plan.splice(0);observed.length=0;
   if(JSON.stringify(naturalPlan.slice().sort())!==JSON.stringify(window.wmExpectedPlan.slice().sort()))throw Error('real fallback draw inventory differs from native v57: '+JSON.stringify({extra:naturalPlan.filter(k=>!window.wmExpectedPlan.includes(k)).slice(0,4),missing:window.wmExpectedPlan.filter(k=>!naturalPlan.includes(k)).slice(0,4)}));
   const rank=new Map();window.wmExpectedPlan.forEach((k,i)=>{if(!rank.has(k))rank.set(k,i);});
   const cache=new WeakMap(),lookup=i=>{if(cache.has(i))return cache.get(i);const k=sig(i.object,i.geometry,i.material,i.group),v=rank.get(k)??-1;cache.set(i,v);return v;};
   render.setOpaqueSort((a,b)=>lookup(a)-lookup(b));render.setTransparentSort((a,b)=>lookup(a)-lookup(b));
  }
  const t=performance.now();render.render(scene,cam);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);const ms=performance.now()-t;
  if(window.wmExpectedPlan){render.setOpaqueSort(null);render.setTransparentSort(null);}for(const fn of restore)fn();
  let alpha=255;for(let i=3;i<buf.length;i+=4)alpha=Math.min(alpha,buf[i]);
  const m=new T.Matrix4(),v=new T.Vector3(),rows=[];
  for(const o of scene.children.filter(o=>o.name.startsWith('Montane ')&&o.isInstancedMesh&&o.visible)){
   const a=o.geometry.attributes.position,parts=o.geometry.attributes.wmPart,mask=o.geometry.attributes.wmBoleMask,shift=o.geometry.attributes.wmBoleOffset,age=o.geometry.attributes.wmStemScale,index=o.geometry.index.array;let bole=0;
   for(let i=0;i<index.length;i+=3)bole+=Number(mask?mask.getX(index[i])===1:parts.getX(index[i])===1);
   const specimens=[];
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);v.setFromMatrixPosition(m);const x=v.x,z=v.z,y=v.y,base=stats.groundSurface(x,z),contact=stats.closeGroundSurface?.(x,z)??base;
    let low=Infinity,high=-Infinity,rootTouches=false,road=Infinity;
    for(let j=0;j<a.count;j++){if((mask?mask.getX(j)!==1:parts.getX(j)!==1)||a.getY(j)>.045)continue;v.fromBufferAttribute(a,j);if(shift){v.x+=shift.getX(j)*age.getX(i);v.z+=shift.getY(j)*age.getX(i);}v.applyMatrix4(m);const field=stats.closeGroundSurface?.(v.x,v.z)??stats.groundSurface(v.x,v.z),d=v.y-field;low=Math.min(low,d);high=Math.max(high,d);road=Math.min(road,Math.abs(v.x-roadX(v.z)));rootTouches||=Math.abs(d)<.16;}
    const level=contact+1.3,points=[],corners=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
    for(let j=0;j<index.length;j+=3){const ii=index[j];if(mask?mask.getX(ii)!==1:parts.getX(ii)!==1)continue;
     for(let k=0;k<3;k++){const id=index[j+k],p=corners[k];p.fromBufferAttribute(a,id);if(shift){p.x+=shift.getX(id)*age.getX(i);p.z+=shift.getY(id)*age.getX(i);}p.applyMatrix4(m);}
     for(let k=0;k<3;k++){const p=corners[k],q=corners[(k+1)%3];if(p.y<=level&&q.y>level||q.y<=level&&p.y>level){const t=(level-p.y)/(q.y-p.y);points.push([p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t]);}}
    }
    const dbh=points.length?([0,1].reduce((total,k)=>total+Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k])),0)/2):null;
    specimens.push({x,y,z,base,contact,err:y-contact,low,high,road,rootTouches,dbh,height:Math.hypot(...m.elements.slice(4,7))});
   }
   rows.push({name:o.name,count:o.count,tris:index.length/3,bole,oldGrowth:o.userData.wmOldGrowthAnchor===true,cast:o.castShadow,receive:o.receiveShadow,depth:!!o.customDepthMaterial,specimens});
  }
  const terrain=scene.children.find(o=>o.isMesh&&o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count>30000);
  const programs=scene.children.filter(o=>o.isInstancedMesh&&o.name.startsWith('Montane ')&&o.visible).map(o=>{const m=o.material,pr=render.properties.get(m).currentProgram?.program;if(!pr)return null;const linked=gl.getProgramParameter(pr,gl.LINK_STATUS),types=[0x8b5e,0x8b60,0x8b5f,0x8b62,0x8dc1,0x8dc4,0x8dc5,0x8dca,0x8dcb,0x8dd2,0x8dd3,0x8dd4,0x8dd7];let samplers=0;for(let i=0;linked&&i<gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(pr,i);if(types.includes(u.type))samplers+=u.size;}return {name:o.name,samplers,linked};});
  const road=scene.children.find(o=>o.name==='Mountain road / worn asphalt and gravel'),rp=road&&render.properties.get(road.material).currentProgram?.program,roadUniforms=[];if(rp)for(let i=0;i<gl.getProgramParameter(rp,gl.ACTIVE_UNIFORMS);i++)roadUniforms.push(gl.getActiveUniform(rp,i).name);roadUniforms.sort();
  const f={ms,plan,naturalPlan,naturalRGBA,overlapOrder:observed,roadUniforms,programs,cap:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),terrain:stats.terrainDiagnostics?.(),hero:heroVehicle?.state,apron:[stats.eastApronTreeState,stats.eastApronPlantState],draw:render.info.render.calls,tris:render.info.render.triangles,alpha,size:[canvas.width,canvas.height],camera:cam.position.toArray(),orientation:cam.quaternion.toArray(),hour,clock:worldClock(),links:window.wmLinks,textureProfile:window.__wmTextureProfile(),rows,terrainGroups:terrain.geometry.groups.length,state:{...game.dataset},renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
  if(capture){f.png=canvas.toDataURL();let str='';for(let i=0;i<buf.length;i+=16384)str+=String.fromCharCode(...buf.subarray(i,i+16384));f.rgba=btoa(str);}return f;
 };window.wmReady=true;}
}`;
let v64Receipts=[];
const server=createServer(async(q,r)=>{try{const [,kind,...parts]=new URL(q.url,'http://localhost').pathname.split('/'),name=parts.join('/')||'index.html',dir=kind==='base'?base:root,file=resolve(dir,name);assert.ok(file.startsWith(dir+sep));if(replyHistoricalRoadSeat(r,name,'old-growth-pinned'))return;if(name==='woodland-colonies.mjs'){r.writeHead(404);r.end('Optional later planting absent from old-growth reference');return;}const ledger=v64Receipts;if(replyOldGrowthV64Module(r,name,(name,status)=>{const row={kind,name,status};ledger.push(row);console.log('Historical old-growth optional V64 HTTP receipt',row);}))return;let data=await readFile(file);
 if(name==='visual-check.mjs'){const raw=String(data);data=raw.replace("const names=[","const names=['pass-bole-fir','pass-bole-pine',").replace("if(name==='drive'){","if(name==='pass-bole-fir'||name==='pass-bole-pine'){stop=0;time=1;hour=11.5;x=name==='pass-bole-fir'?-625.15:-630.05;z=name==='pass-bole-fir'?632.21:640.04;yaw=3*Math.PI/2;pitch=-.31;}else if(name==='drive'){");}
 if(name==='game.mjs'){const s=String(data);assert.equal(s.split('render.render(scene,cam)').length,2);data=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(window.wmPause){window.wmStopped=true;return;}requestAnimationFrame(frame);').replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('render.render(scene,cam)',bridge);}
 r.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png'})[extname(file)]||'application/octet-stream');r.end(data);}catch(e){r.statusCode=404;r.end();}});
let browser;
try{await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
for(const spec of process.argv.slice(2).length?process.argv.slice(2):['pass-bole-fir','pass-bole-pine','pass-293','pass-feedback','pass-ground-feedback','pass-floor-close','pass-forest','cloud-study','pass-293:high','shore','dusk','stars']){
 const [view,quality='balanced']=spec.split(':'),tag=view+(quality==='balanced'?'':'-'+quality),frames={};
 for(const kind of only?[only]:fallback?['base','fallback']:['base','new']){
  v64Receipts=[];
  browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage','--renderer-process-limit=1','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
  const high=quality==='high',pass=view.startsWith('pass-')||view==='cloud-study',p=await browser.newPage({viewport:{width:high?640:960,height:high?360:540},deviceScaleFactor:1}),errors=[],requests=[],settleFlora=pass?await stagePassFlora(p):null;
  if(process.env.WM_GROWTH_CAP==='16')await p.addInitScript(()=>{const proto=WebGL2RenderingContext.prototype,orig=proto.getParameter;proto.getParameter=function(v){const r=orig.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return r;};});
  const orderedRoad=fallback&&pass&&process.env.WM_GROWTH_CAP==='16'?await stageRoadOrder(p):null;
  await p.route('**/alpine-sward.mjs',r=>r.fulfill({status:404,body:'not found'})); // pinned historical tree scene
  await p.route('**/massif-stone.mjs',r=>r.abort()); // isolate v58 tree contract against its real v57 predecessor
  // The v57 pair measures only the old-growth bole contract. v62's optional
  // soil, calibrated transport, near-pine crown and apron tree redistribution
  // deliberately alter unrelated pixels, triangles or spatial draw buckets.
  // Use their actual module-unavailable paths, leaving the original moving
  // sky, ground, tree and old-growth assets available. integrated-v62 tests
  // these new features together through healthy and genuine 404 routes.
  for(const module of ['pedon-floor','sky-transport','specimen-pine','forest-edge-ecology','stand-strata','crown-breeze','forest-relics'])
   await p.route('**/'+module+'.mjs',r=>r.fulfill({status:404,body:'not found'}));
  if(kind==='fallback')await p.route(fallback==='photo'?'**/media/old-growth/fir-bark.webp':'**/old-growth.mjs',r=>r.fulfill({status:404,body:'not found'}));
  p.on('pageerror',e=>{errors.push(e.message);console.log('page',e.message);});p.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|context lost|gl_invalid|too many/i.test(m.text())){errors.push(m.text().slice(0,1600));console.log('console',errors.at(-1));}});
  p.on('request',r=>{if(/old-growth|woodland-shadow-worker/.test(r.url()))requests.push(r.url().split('/').at(-1));});
  await p.addInitScript(()=>{const old=WebGL2RenderingContext.prototype.linkProgram;window.wmLinks=0;WebGL2RenderingContext.prototype.linkProgram=function(pr){window.wmLinks++;return old.call(this,pr);};});
  console.log('loading',kind,tag);
  await p.goto('http://127.0.0.1:'+server.address().port+'/'+kind+'/?qa=1&view='+view+'&graphics='+quality+'&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});
  if(orderedRoad){
   await p.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return d?.qaPassGroundActive==='true'&&d.qaLivingFlora==='loading';},null,{timeout:120000});
   await orderedRoad.complete();
   // The original live near/middle mesh responses are still held. Allow the
   // genuine compatible scans to link before either vegetation material is
   // allocated; this chooses one unmodified v57 draw order on BOTH pages.
   await p.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return window.wmFixtureGround?.()&&+d.qaLivingFloraCount===0&&+d.qaLivingFloraMiddleCount===0;},null,{timeout:90000});
  }
  const flora=settleFlora?await settleFlora():null;if(flora)console.log('real flora load sequence',kind,tag,flora);
  await p.waitForFunction(pass=>{const d=document.querySelector('#game')?.dataset;return d?.drawn==='webgl'&&d.qaPassSky==='ready'&&d.qaBoughs==='ready'&&d.qaFarBoughs==='ready'&&d.qaShoulderBlend==='true'&&d.qaWestStandState==='ready'&&(!pass||d.qaLivingFlora==='ready'&&d.qaLivingFloraMiddleState==='ready'&&+d.qaLivingFloraMiddleCount>0&&d.qaRealFirState==='ready'&&d.qaRealFirMiddleState==='ready'&&d.qaMatureSoilState==='ready'&&d.qaFringeState==='ready'&&d.qaMontaneState==='ready'&&d.qaPassGroundActive==='true');},pass,{timeout:150000});
  await p.evaluate(async()=>{const path=location.pathname,[r,h,a,m,b]=await Promise.all(['road-surface.mjs','humus-floor.mjs','pass-apron.mjs','meadow-floor.mjs','woodland-botany.mjs'].map(n=>import(path+n)));window.wmAssets=()=>r.roadPhotoState()==='ready'&&h.humusState()==='ready'&&a.apronPhotoState()==='ready'&&m.meadowFloorState()==='ready'&&(!/(pass-|cloud-study)/.test(location.search)||b.botanyState()==='ready');});
  await p.waitForFunction(()=>window.wmAssets(),null,{timeout:90000});await p.waitForFunction(()=>window.wmFeatureReady?.(),null,{timeout:120000});if(['shore','dusk','stars'].includes(view))await p.waitForFunction(expected=>window.wmTillRegion?.()===expected,view==='stars'?'off':'bay',{timeout:150000});if(view==='pass-293'||view==='pass-bole-pine')await p.waitForFunction(()=>+document.querySelector('#game').dataset.qaWoodlandShade>0,null,{timeout:120000});
  const textureProfile=await settleTextureProfile(p);console.log('settled real texture profile',kind,tag,textureProfile);await p.evaluate(()=>window.wmShot=true);await p.waitForFunction(()=>window.wmReady,null,{timeout:120000});await p.evaluate(()=>window.wmPause=true);await p.waitForFunction(()=>window.wmStopped,null,{timeout:120000});
  if(orderedRoad)await p.evaluate(source=>{window.wmWantPlan=true;window.wmExpectedPlan=source;},kind==='fallback'?frames.base.plan:null);
  const f=await p.evaluate(()=>wmProbe());f.v64Receipts=v64Receipts.slice();if(kind==='base'){assert.deepEqual(f.v64Receipts,[]);}else{for(const name of ['verge-ecotone.mjs','vehicle-coachwork.mjs'])assert.ok(f.v64Receipts.some(r=>r.name===name&&r.status===404),'actual V64 module unavailable: '+name);assert.ok(f.v64Receipts.every(r=>r.kind===kind&&r.status===404));}if(orderedRoad&&kind==='fallback'){
   assert.deepEqual(f.plan,frames.base.plan,'every actual draw submitted in exactly the observed native v57 order');assert.equal(f.plan.length,f.naturalPlan.length);
   const A=Buffer.from(frames.base.rgba,'base64'),B=Buffer.from(f.naturalRGBA,'base64');let altered=0,max=0;for(let i=0;i<A.length;i+=4){let d=0;for(let j=0;j<4;j++)d=Math.max(d,Math.abs(A[i+j]-B[i+j]));altered+=Number(d>0);max=Math.max(max,d);}
   f.unorderedComparison={changed:altered,max};console.log('unreordered fallback vs genuine v57 before native sequence replay',f.unorderedComparison);delete f.naturalRGBA;
  }assert.deepEqual(errors,[]);assert.equal(f.alpha,255);assert.ok(f.programs.filter(Boolean).every(p=>p.linked&&p.samplers<=f.cap));if(process.env.WM_GROWTH_CAP==='16'){assert.equal(f.cap,16);assert.equal(f.terrain.mode,'compatible');}assert.equal(f.textureProfile.pending.length,0,'all rendered textures retain settled graphics profile');assert.ok(f.textureProfile.sky.ready,'actual sky/water and light probe remain fully faded in');if(orderedRoad){if(view==='pass-293'){assert.ok(f.overlapOrder.includes('ground')&&f.overlapOrder.includes('botany'));assert.ok(f.overlapOrder.lastIndexOf('ground')<f.overlapOrder.indexOf('botany'),'actual compact ground drawn before middle clumps');}assert.ok(f.roadUniforms.includes('wmShoulderPhoto'),'original photographed shoulder is live');assert.ok(!f.roadUniforms.some(k=>k.startsWith('wmCloseStone')),'same genuine v57 road/shoulder installation order on both sides');}f.requests=requests;f.flora=flora;frames[kind]=f;
  const {png,rgba,...meta}=f;await writeFile(resolve(out,kind+'-'+tag+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,kind+'-'+tag+'.json'),JSON.stringify(meta,null,2));console.log('captured',kind,tag,f.draw,f.tris,'old-growth',f.rows.map(r=>[r.name,r.count,r.bole,r.oldGrowth]),'wood programs',f.programs);
  if(kind==='new'&&pass){assert.equal(f.rows.length,4);assert.ok(f.rows.every(r=>r.oldGrowth&&r.count>0));assert.ok(f.rows.every(r=>r.name.endsWith('-near')?r.bole<=2000:r.bole===112));assert.ok(f.rows.every(r=>r.specimens.every(q=>q.low<0&&q.high>0&&Math.abs(q.err+.045)<.003&&q.road>7.5)),'all bole skirts cross actual terrain, root centers remain seated and outside road');if(quality==='high')assert.ok(f.rows.every(r=>r.name.endsWith('-near')?r.cast&&r.receive&&r.depth:!r.cast&&!r.receive&&!r.depth));}
  if(kind==='new'&&view==='pass-293'&&quality==='balanced'){await p.evaluate(([x,,z])=>wmStats.updateLivingFlora(x,z,15.5,1),f.camera);const m=await p.evaluate(()=>wmProbe());assert.deepEqual(m.camera,f.camera);assert.deepEqual(m.orientation,f.orientation);assert.equal(m.hour,f.hour);const A=Buffer.from(f.rgba,'base64'),B=Buffer.from(m.rgba,'base64');let changed=0;for(let i=Math.floor(A.length*.43/4)*4;i<A.length;i+=4)if([0,1,2].some(j=>Math.abs(A[i+j]-B[i+j])>3))changed++;assert.ok(changed>30,'stationary rooted botanical movement still works');console.log('stationary near flora changed pixels',changed);}

  if(kind!=='base'&&view==='pass-bole-pine'){
   await p.evaluate(()=>document.querySelector('#menuBtn').click());assert.ok(await p.locator('#journal[open]').count());
   const diag=JSON.parse(await p.locator('#terrainDiag').textContent()),label=await p.locator('#renderInfo').textContent();
   assert.equal(diag.sceneBuild,'mature-forest-r1');assert.equal(diag.terrainShaderBuild,diag.build);assert.match(label,/Cảnh: Rừng trưởng thành \(mature-forest-r1\)/);assert.match(label,/shader nền v54-terrain16-/);
   assert.equal(diag.matureForestState,kind==='new'?'ready':fallback==='photo'?'fallback':'disabled');assert.ok(label.includes('Cây: '+(kind==='new'?'đã tải':fallback==='photo'?'dùng cây dự phòng':'dùng cây gốc')));
  }
  await browser.close();browser=null;
 }
 const a=frames.base,b=frames.new??frames.fallback;if(a&&b){assert.deepEqual(a.camera,b.camera);assert.deepEqual(a.orientation,b.orientation);assert.equal(a.hour,b.hour);for(const k of ['qaLivingFloraCount','qaLivingFloraMiddleCount','qaLivingFloraTriangles','qaLivingFloraTypes'])assert.equal(a.state[k],b.state[k],k+' exact terrain comparison');assert.equal(a.state.qaGround,b.state.qaGround);assert.equal(a.state.qaCloseGround,b.state.qaCloseGround);const A=Buffer.from(a.rgba,'base64'),B=Buffer.from(b.rgba,'base64');let changed=0,gt3=0,max=0,sum=0,top=0;for(let i=0;i<A.length;i+=4){const d=[0,1,2].map(j=>Math.abs(A[i+j]-B[i+j])),m=Math.max(...d);changed+=Number(m>0);gt3+=Number(m>3);max=Math.max(max,m);sum+=d.reduce((n,z)=>n+z,0);if(i<4*a.size[0]*Math.floor(a.size[1]*.18))top+=Number(m>3);}const diff={changed,gt3,max,mean:sum/(A.length*.75),lower18Gt3:top};await writeFile(resolve(out,tag+'-diff.json'),JSON.stringify(diff));console.log('diff',tag,diff);
  if(fallback){assert.deepEqual(a.overlapOrder,b.overlapOrder,'identical observed native ground/botany submission order');assert.deepEqual(a.roadUniforms,b.roadUniforms,'frozen frames have the exact same linked road shader interface');assert.ok(A.equals(B),'real 404 must reproduce exact v57 RGBA');assert.equal(a.draw,b.draw);assert.equal(a.tris,b.tris);assert.ok(b.rows.every(r=>!r.oldGrowth));}
  else if(view.startsWith('pass-')||view==='cloud-study'){assert.equal(b.draw,a.draw);assert.ok(b.tris<=a.tris);assert.deepEqual(a.state.qaMontaneCounts,b.state.qaMontaneCounts);assert.deepEqual(a.rows.map(r=>r.specimens.map(q=>[q.x,q.z])),b.rows.map(r=>r.specimens.map(q=>[q.x,q.z])));if(['pass-293','pass-feedback','pass-floor-close','pass-forest','cloud-study','pass-bole-fir','pass-bole-pine'].includes(view))assert.ok(diff.gt3>1000,'visible tree replacement');}
  else{assert.equal(b.draw,a.draw);assert.equal(a.tris,b.tris);assert.ok(diff.gt3<100&&diff.mean<.1,'shore or night remains unchanged');}
 }
}
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true});}
