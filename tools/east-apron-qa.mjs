// Test-only native comparisons of exact released v55 terrain and current east planting.
// Keep newer independent visual layers in genuine module-failure fallback
// only within this historical comparison; the full v62 and isolated R3
// gates in the workflow use the full current runtime.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {stagePassFlora,textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
import {replyHistoricalEastColony,observeHistoricalEastColony,verifyHistoricalEastColony} from './east-apron-v65-isolation.mjs';
const pin='75a9dce1628632011f71120ec2fc29855d6b06ab',tree='9825dcf6ccce4253c7b7b6def19668912b5d45fd',temp=await mkdtemp(resolve(tmpdir(),'wm-east-')),base=resolve(temp,'dist'),root=resolve('dist'),out=resolve(process.env.WM_EAST_OUT??resolve(temp,'qa')),pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',pin],{timeout:45000});
assert.equal(execFileSync('git',['rev-parse',pin+'^{tree}'],{encoding:'utf8'}).trim(),tree);
assert.equal(execFileSync('git',['rev-parse',pin+':dist'],{encoding:'utf8'}).trim(),'25e4e01dd383962025fa6f05c4b6b5bb2b51a327');
execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',pin,'dist'],{maxBuffer:90*1024*1024})});
await mkdir(out,{recursive:true});
const colonyReceipts=[];
const hook=`
${textureProfileProbe}
window.__wmState=()=>({...game.dataset,diag:stats?.terrainDiagnostics?.(),status:stats?.terrainStatus?.(),active:stats?.passGroundActive,tri:stats?.passGroundTriangles,foot:walkerGround(p.x,p.z),camera:cam?.position.toArray(),x:p.x,z:p.z,nativeCap:window.__nativeTextureLimit,trees:stats?.eastApronTrees,herbs:stats?.eastApronHerbs,treeState:stats?.eastApronTreeState,plantState:stats?.eastApronPlantState,apronTris:stats?.eastApronTriangles,districts:stats?.roadsideDistricts,shadow:qualityControl?.state.shadow,terrainShadow:window.__wmGround()?.receiveShadow,till:stats?.tillRegion,measuredSky:!!scene?.userData.measuredSkyAir,shadowReceiver:window.__wmGround()?.material?.customProgramCacheKey?.().includes('local-real-shadow-weight-v1'),westColonyBatches:scene?.children.filter(o=>o.userData.wmColony===true).length??0});
window.__wmFreeze=()=>{window.__wmPaused=true;};
window.__wmPose=(yaw,h=6.35,pitch0=.032)=>{p.yaw=freeYaw=yaw*Math.PI/180;pitch=pitch0;hour=h;cameraInit=true;cam.lookAt(new T.Vector3(cam.position.x+Math.sin(freeYaw)*Math.cos(pitch)*100,cam.position.y+Math.sin(pitch)*100,cam.position.z-Math.cos(freeYaw)*Math.cos(pitch)*100));let fog=basinMist(mist,cam.position.y,smooth(-.15,.14,Math.sin((hour-6)*Math.PI/12)));atmo(14,hour,cam,fog);cam.updateMatrixWorld();};
window.__wmGround=()=>scene.children.find(o=>o.isMesh&&o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count>30000);
window.__eaFrame=(shot=true)=>{
 const gl=render.getContext(),buf=new Uint8Array(canvas.width*canvas.height*4);
 gl.finish();const t=performance.now();render.render(scene,cam);gl.finish();
 const ms=performance.now()-t,draws=render.info.render.calls,tris=render.info.render.triangles;
 const mats=window.__wmGround().material,programs=(Array.isArray(mats)?mats:[mats]).map(m=>{
  const p=render.properties.get(m).currentProgram?.program;if(!p)return null;
  const linked=gl.getProgramParameter(p,gl.LINK_STATUS),types=[0x8b5e,0x8b60,0x8b5f,0x8b62,0x8dc1,0x8dc4,0x8dc5,0x8dca,0x8dcb,0x8dd2,0x8dd3,0x8dd4,0x8dd7],uniforms=[];
  if(linked)for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);if(types.includes(u.type))uniforms.push([u.name,u.size]);}
  const pedon=linked&&gl.getAttachedShaders(p).some(sh=>gl.getShaderParameter(sh,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER&&gl.getShaderSource(sh).includes('wm_pedon_physical_v1'));
  return {name:m.name,linked,samplers:uniforms.reduce((n,u)=>n+u[1],0),field:uniforms.some(u=>u[0]==='wmEastApron'),pedon,uniforms};
 });
 let png=null,rgba=null;if(shot){gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);let st='';for(let i=0;i<buf.length;i+=16384)st+=String.fromCharCode(...buf.subarray(i,i+16384));rgba=btoa(st);png=canvas.toDataURL('image/png');}
 return {ms,draws,tris,programs,rgba,png,size:[canvas.width,canvas.height],camera:cam.position.toArray(),quat:cam.quaternion.toArray(),hour,state:window.__wmState()};
};
window.__wmShot=({drop=false,legacyRoad=false}={})=>{
 const ground=window.__wmGround(),road=scene.getObjectByName('Mountain road / worn asphalt and gravel'),tills=scene.children.filter(o=>o.name.startsWith('Continuous till terraces:')&&o.visible),meshes=[ground,road,...tills],gl=render.getContext();
 if(!ground||!road)throw Error('Terrain mesh missing');const mats=meshes.map(o=>o.material);
 if(drop){if(!Array.isArray(ground.material))throw Error('base not split');ground.material[0].visible=false;}
 render.render(scene,cam);gl.finish();const png=canvas.toDataURL('image/png'),draws=render.info.render.calls,tris=render.info.render.triangles;
 const programs=meshes.map(o=>(Array.isArray(o.material)?o.material:[o.material]).map(m=>{const p=render.properties.get(m).currentProgram?.program;if(!p)return null;const linked=gl.getProgramParameter(p,gl.LINK_STATUS)===true,types=[0x8b5e,0x8b60,0x8b5f,0x8b62,0x8dc1,0x8dc4,0x8dc5,0x8dca,0x8dcb,0x8dcc,0x8dcf,0x8dd2,0x8dd3,0x8dd4,0x8dd7],uniforms=[];if(linked)for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);if(types.includes(u.type))uniforms.push([u.name,u.size]);}const source=gl.getAttachedShaders(p).map(sh=>[gl.getShaderParameter(sh,gl.SHADER_TYPE),gl.getShaderSource(sh)]).sort((a,b)=>a[0]-b[0]);let hash=2166136261;for(const [,ss]of source)for(let i=0;i<ss.length;i++)hash=Math.imul(hash^ss.charCodeAt(i),16777619);return {name:m.name,linked,samplers:uniforms.reduce((n,u)=>n+u[1],0),uniforms,shaderHash:hash>>>0};}));
 // Geometry witness: all original/refined vertex positions must match, and
 // each ordered triangle (with original winding) occurs in the same set.
 let h=2166136261;const ip=new Uint32Array(ground.geometry.attributes.position.array.buffer);for(const n of ip)h=Math.imul(h^n,16777619);
 const ix=ground.geometry.index.array,triangles=[];for(let i=0;i<ix.length;i+=3)triangles.push(ix[i]+':'+ix[i+1]+':'+ix[i+2]);triangles.sort();let k=2166136261;for(const t of triangles){for(let i=0;i<t.length;i++)k=Math.imul(k^t.charCodeAt(i),16777619);k=Math.imul(k^124,16777619);}
 const geometry={vertices:ip.length/3,faces:ix.length/3,positionHash:h>>>0,windingTriangleHash:k>>>0,foot:walkerGround(p.x,p.z)};
 const visibility=scene.children.map(o=>o.visible),bg=scene.background,clear=render.getClearColor(new T.Color()),alpha=render.getClearAlpha();const magenta=new T.Color(0xff00ff);
 for(const o of scene.children){let light=o.isLight;o.traverse(k=>{if(k.isLight)light=true;});if(!meshes.includes(o)&&!light)o.visible=false;}
 scene.background=magenta;render.setClearColor(magenta,1);
 function pixels(){render.render(scene,cam);gl.finish();const bytes=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;}
 const actual=pixels();
 // The normal shared shoulder is opaque over its full mesh. The original
 // optional-failure shoulder intentionally discards only ragged OUTER
 // gravel fragments; the underlying terrain is the visible depth surface.
 // Keep the original broad solid witness for every ordinary path.
 const probeMat=new T.MeshBasicMaterial({color:0x00ffff,side:T.FrontSide,depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:16,fog:false,toneMapped:false});
 const probe=(objects,material,background=null)=>{const sc=new T.Scene();sc.background=background;for(const o of objects){const q=new T.Mesh(o.geometry,material);q.matrixAutoUpdate=false;q.matrix.copy(o.matrixWorld);sc.add(q);}return sc;};
 function witness(sc,clear=false){const prior=render.autoClear;render.autoClear=clear;render.render(sc,cam);gl.finish();const bytes=new Uint8Array(actual.length);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);render.autoClear=prior;return bytes;}
 const broadBehind=witness(probe(meshes,probeMat));
 let behindGround=broadBehind,behindRoad=null,solidRoadMask=null,exactRoadMask=null,coreRoadMask=null,legacySource=false,legacyProbeSource=false;
 if(legacyRoad){
  const rawSource=m=>{const pr=render.properties.get(m).currentProgram?.program;if(!pr||gl.getProgramParameter(pr,gl.LINK_STATUS)!==true)throw Error('Expected real linked road program');return gl.getAttachedShaders(pr).filter(sh=>gl.getShaderParameter(sh,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER).map(sh=>gl.getShaderSource(sh)).join('');};
  const discard='if(stone>.5 && edgeBreak>5.20+(grains.r-.5)*.38)discard;';
  const source=road.material;legacySource=rawSource(source).includes(discard);if(!legacySource)throw Error('Legacy road must contain its actual explicit gravel discard');
  // The original solid road probe can hover ABOVE the actual terrain
  // where intentional gravel holes reveal it. Reclear and independently
  // assert the terrain/till depth itself, including underneath these gaps.
  pixels();behindGround=witness(probe([ground,...tills],probeMat));
  // Reuse the exact actual road material, including its complete map,
  // procedural gravel discard and vertex hooks. Override only the final
  // output color, and offset behind the surviving surface. No hard-coded
  // approximation to the footprint and no bypass of the depth test.
  const roadProbe=source.clone(),before=source.onBeforeCompile,key=source.customProgramCacheKey.call(source);
  roadProbe.depthWrite=false;roadProbe.depthTest=true;roadProbe.polygonOffset=true;roadProbe.polygonOffsetFactor=1;roadProbe.polygonOffsetUnits=16;
  roadProbe.onBeforeCompile=function(shader,r){before.call(source,shader,r);shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\\n gl_FragColor=vec4(0.,1.,1.,1.);');};
  roadProbe.customProgramCacheKey=()=>key+':test-only-exact-road-depth-witness';
  pixels();behindRoad=witness(probe([road],roadProbe));legacyProbeSource=rawSource(roadProbe).includes(discard);if(!legacyProbeSource)throw Error('Road witness lost original gravel discard');
  // Standalone, depth-disabled masks prove that EVERY old broad-witness
  // cyan pixel lies inside the geometric road footprint but outside the
  // actual material footprint. Also verify the paved/painted core never
  // appears as a leak, independently encoded by original roadSurface.y.
  roadProbe.depthTest=false;roadProbe.polygonOffset=false;exactRoadMask=witness(probe([road],roadProbe,magenta),true);
  const solid=probeMat.clone();solid.depthTest=false;solid.polygonOffset=false;solidRoadMask=witness(probe([road],solid,magenta),true);
  const core=solid.clone();core.onBeforeCompile=shader=>{shader.vertexShader='attribute vec2 roadSurface;varying float vWmProbeRoadKind;\\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\n vWmProbeRoadKind=roadSurface.y;');shader.fragmentShader='varying float vWmProbeRoadKind;\\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\\n if(vWmProbeRoadKind>.5&&vWmProbeRoadKind<1.5)discard;');};core.customProgramCacheKey=()=>'test-only-paved-road-core';
  coreRoadMask=witness(probe([road],core,magenta),true);core.dispose();solid.dispose();roadProbe.dispose();
 }
 probeMat.dispose();
 const exact=new T.MeshBasicMaterial({color:0x000000,side:T.FrontSide,depthTest:true,depthWrite:true});
 for(const m of meshes)m.material=exact;
 const oracle=pixels();let oracleCovered=0,actualCovered=0,missing=0,alphaMin=255,excess=0,depthLeaks=0,groundLeaks=0,roadLeaks=0,oldBroadLeaks=0,discardPixels=0,unexplainedLegacyLeaks=0,pavedCoreLeaks=0;
 function empty(a,i){return a[i]>=245&&a[i+1]<=12&&a[i+2]>=245;}
 function cyan(a,i){return a[i]<12&&a[i+1]>245&&a[i+2]>245;}
 for(let i=0;i<actual.length;i+=4){const a=empty(actual,i),b=empty(oracle,i);if(!a)actualCovered++;if(!b){oracleCovered++;if(a)missing++;}if(b&&!a)excess++;
  if(!b&&!cyan(actual,i)){
   const g=cyan(behindGround,i),r=behindRoad!==null&&cyan(behindRoad,i),old=cyan(broadBehind,i);
   if(g)groundLeaks++;if(r)roadLeaks++;if(g||r)depthLeaks++;if(old)oldBroadLeaks++;
   if(legacyRoad&&old){if(cyan(solidRoadMask,i)&&!cyan(exactRoadMask,i))discardPixels++;else unexplainedLegacyLeaks++;if(cyan(coreRoadMask,i))pavedCoreLeaks++;}
  }
  alphaMin=Math.min(alphaMin,actual[i+3]);
 }
 for(let i=0;i<meshes.length;i++)meshes[i].material=mats[i];if(drop)ground.material[0].visible=true;exact.dispose();
 for(let i=0;i<scene.children.length;i++)scene.children[i].visible=visibility[i];scene.background=bg;render.setClearColor(clear,alpha);
 return {png,draws,tris,programs,geometry,depth:{oracleCovered,actualCovered,missing,excess,depthLeaks,groundLeaks,roadLeaks,oldBroadLeaks,discardPixels,unexplainedLegacyLeaks,pavedCoreLeaks,legacySource,legacyProbeSource,alphaMin,width:canvas.width,height:canvas.height},state:window.__wmState(),mat:meshes.map(m=>Array.isArray(m.material)?m.material.map(n=>n.name):m.material.name)};
};`;
const server=createServer(async(q,r)=>{try{
 const request=new URL(q.url,'http://localhost'),[,kind,...parts]=request.pathname.split('/'),name=parts.join('/')||'index.html',dir=kind==='base'?base:root,f=resolve(dir,name);assert.ok(f.startsWith(dir+sep));
 // This gate compared v55 against east-only changes before v62. Pedon
 // intentionally alters the west underfoot, calibrated sky alters both
 // hemispheres, and specimen-pine is already unable to commit when the
 // historical old-growth module is absent. Use each real fallback here,
 // never replace the current east planner or the rest of the current world.
 // V65 western beds intentionally change the unchanged-west witness. Only
 // this pre-V65 East-only oracle uses their genuine module failure path.
 if(replyHistoricalEastColony(r,kind,name,row=>{colonyReceipts.push(row);console.log('Historical East-only western colony HTTP receipt',row);}))return;
 // This historical pinned comparison predates all three optional v63 visual layers.
  if(['stand-strata.mjs','crown-breeze.mjs','forest-relics.mjs'].includes(name)){r.statusCode=404;r.end();return;}
  if(name==='alpine-sward.mjs'||name==='massif-stone.mjs'||name==='old-growth.mjs'||name==='vehicle-hero.mjs'||name==='pedon-floor.mjs'||name==='sky-transport.mjs'||name==='specimen-pine.mjs'||kind==='module-fallback'&&name==='east-pass-apron.mjs'||kind==='scan-fallback'&&name==='media/humus/moss-albedo.webp'||kind==='art-fallback'&&(name==='media/woodland-botany/clumps.webp'||name==='media/descent-canopy/bough-volume.webp'&&!request.search)){r.statusCode=404;r.end();return;}
 let data=await readFile(f);if(name==='game.mjs')data=String(data).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(window.__wmPaused){window.__wmStopped=true;return;}requestAnimationFrame(frame);')+hook;
 r.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'})[extname(f)]??'application/octet-stream');r.setHeader('Cache-Control','no-store');r.end(data);
}catch(e){r.statusCode=404;r.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port,W=Number(process.env.WM_EAST_WIDTH)||960,H=Math.round(W*9/16),bin=process.env.WM_CHROMIUM;
const browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
const selected=(process.env.WM_EAST_VIEWS??'003,114,080,104,015,265,249,293,311,114-day').split(',');
const poses=selected.map(k=>[k,Number(k.split('-')[0]),k==='249'?-.72:k==='293'?-.23:k==='311'?-.24:.032,k.endsWith('-day')?11.5:6.35]);
const records={};
async function open(kind,cap,quality='balanced'){
 const p=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1}),errors=[];p.errors=errors;
 const receiptStart=colonyReceipts.length,http=observeHistoricalEastColony(p,kind);
 p.on('pageerror',e=>{errors.push(e.message);console.log(kind,'PAGE ERROR',e.message);});
 p.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|context lost|gl_invalid|too many/i.test(m.text())){errors.push(m.text());console.log(kind,'CONSOLE ERROR',m.text().slice(0,850));}});
 if(cap===16)await p.addInitScript(()=>{const proto=WebGL2RenderingContext.prototype,k=proto.getParameter;proto.getParameter=function(v){const n=k.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS){window.__nativeTextureLimit=n;return 16;}if(v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return n;}});
 const settle=await stagePassFlora(p);
 await p.goto(url+'/'+kind+'/?qa=1&view=pass-feedback&graphics='+quality+'&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:150000});
 console.log('flora',kind,await settle());
 const need=kind==='candidate'||kind==='scan-fallback'?'ready':kind==='art-fallback'?'fallback':'disabled',scan=kind==='scan-fallback'?'fallback':cap===16?'ready':'full';
 try{await p.waitForFunction(({cap,need,scan})=>{
  const t=window.__wmState?.(),d=t??{};return d.drawn==='webgl'&&d.qaPassGroundActive==='true'&&d.qaPassSky==='ready'&&d.qaLivingFloraMiddleState==='ready'&&d.qaMatureSoilState==='ready'&&d.qaRealFirMiddleState==='ready'&&d.qaShoulderBlend==='true'&&d.qaBoughs==='ready'&&d.qaFarBoughs==='ready'&&d.diag?.scan===scan&&(!need||need==='disabled'?(d.treeState??'disabled')==='disabled':d.treeState===need&&d.plantState===need);
 },{cap,need,scan},{timeout:135000});}catch(e){console.log('NOT READY',kind,JSON.stringify(await p.evaluate(()=>window.__wmState?.())));throw e;}
 const t=await settleTextureProfile(p);console.log('settled',kind,cap,quality,'profiles',t.count,t.expected);
 await p.evaluate(()=>window.__wmFreeze());await p.waitForFunction(()=>window.__wmStopped===true,null,{timeout:120000});
 const receipts=verifyHistoricalEastColony(kind,colonyReceipts.slice(receiptStart),http);
 console.log('Verified East-only colony HTTP receipts',kind,cap,JSON.stringify(receipts));
 return p;
}
async function capture(p,kind,cap,quality,views=poses){
 for(const [label,y,pitch,h]of views){
  await p.evaluate(([y,h,pitch])=>window.__wmPose(y,h,pitch),[y,h,pitch]);
  const f=await p.evaluate(()=>window.__eaFrame()),key=[cap,quality,kind,label].join('-');
  const png=f.png,rgba=Buffer.from(f.rgba,'base64');delete f.png;delete f.rgba;
  await writeFile(resolve(out,key+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,key+'.json'),JSON.stringify(f,null,2));
  records[key]={...f,rgba};
  assert.ok(f.programs.every(m=>m?.linked&&m.samplers<=cap),'actual native linked program within fragment limit');
  assert.equal(f.state.westColonyBatches,0,'later western colonies must not be part of this East-only oracle');
  assert.equal(f.state.measuredSky,false,'historical test uses v61 lighting fallback');
  assert.ok(f.programs.every(m=>!m.pedon),'historical test uses v61 soil fallback');
  if(kind==='candidate'){assert.ok(f.programs[0].field&&f.state.trees>=45&&f.state.herbs>=900&&f.state.apronTris<39000);
   assert.equal(f.state.trees,69);assert.equal(f.state.herbs,1230);}
  if(kind==='scan-fallback')assert.ok(f.programs[0].field&&f.state.diag.scan==='fallback'&&f.state.treeState==='ready'&&f.state.plantState==='ready');
  if(kind==='art-fallback')assert.ok(f.programs[0].field&&f.state.treeState==='fallback'&&f.state.plantState==='fallback'&&f.state.trees>=45&&f.state.herbs>=900);
  if(quality==='high')assert.ok(f.state.shadow&&f.state.terrainShadow&&f.programs[0].uniforms.some(u=>/shadowmap/i.test(u[0])),'real High receiver is linked and samples the local shadow map');
  if(process.env.WM_EAST_DEPTH==='1'){
   const q=await p.evaluate(()=>window.__wmShot());delete q.png;await writeFile(resolve(out,key+'-depth.json'),JSON.stringify(q,null,2));
   assert.ok(q.depth.oracleCovered>10000&&q.depth.missing===0&&q.depth.depthLeaks===0&&q.depth.alphaMin===255);
  }
  console.log('captured',key,f.draws,f.tris,'samplers',f.programs.map(m=>[m.samplers,m.field]),'art',f.state.trees,f.state.herbs,f.state.apronTris,'ms',f.ms);
 }
 assert.deepEqual(p.errors,[]);
}
function compare(cap,quality,kind='candidate',views=poses){
 for(const [label]of views){
  const a=records[[cap,quality,'base',label].join('-')],b=records[[cap,quality,kind,label].join('-')];if(!a||!b)continue;
  assert.deepEqual(a.camera,b.camera);assert.deepEqual(a.quat,b.quat);assert.equal(a.hour,b.hour);
  let changed=0,gt3=0,mean=0,lower=0;for(let i=0;i<a.rgba.length;i+=4){let ds=[0,1,2].map(k=>Math.abs(a.rgba[i+k]-b.rgba[i+k])),m=Math.max(...ds);changed+=Number(m>0);gt3+=Number(m>3);mean+=ds[0]+ds[1]+ds[2];if(i<a.rgba.length*.60&&m>3)lower++;}
  const d={changed,gt3,ratio:gt3/(a.rgba.length/4),mean:mean/(a.rgba.length*.75),lower,drawChange:b.draws-a.draws,triChange:b.tris-a.tris};
  console.log('paired',cap,quality,kind,label,JSON.stringify(d));
  if(kind==='candidate'&&process.env.WM_EAST_PREVIEW!=='1'){
   assert.ok(d.triChange<=40000&&d.drawChange<=20,'no excessive submitted geometry/draw increase');
   if(['003','114','080','104','015','114-day'].includes(label))assert.ok(d.lower>a.rgba.length/4*.012,'clearly changed lower terrain pixels');
   if(['265','249','293','311'].includes(label))assert.ok(d.ratio<.04,'west unchanged aside from negligible tree shadow/culling differences');
  }else if(kind==='module-fallback'){assert.equal(a.tris,b.tris);assert.equal(a.draws,b.draws);assert.ok(d.ratio<.001&&d.mean<.5,'genuine module missing returns original scene');}
 }
}
async function run(cap,quality='balanced',kinds=['base','candidate'],views=poses){
 for(const k of kinds){let p;try{p=await open(k,cap,quality);await capture(p,k,cap,quality,views);}finally{await p?.close();}}
 if(kinds.includes('base')&&kinds.includes('candidate'))compare(cap,quality,'candidate',views);
 if(kinds.includes('module-fallback'))compare(cap,quality,'module-fallback',views);
}

async function otherViews(cap){
 for(const view of ['shore','stars']){
  const images=[];
  for(const kind of ['base','candidate']){
   const p=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1}),errors=[];
   const receiptStart=colonyReceipts.length,http=observeHistoricalEastColony(p,kind);
   try{
    p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid/i.test(m.text()))errors.push(m.text());});
    if(cap===16)await p.addInitScript(()=>{const proto=WebGL2RenderingContext.prototype,k=proto.getParameter;proto.getParameter=function(v){const n=k.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return n;}});
    await p.goto(url+'/'+kind+'/?qa=1&view='+view+'&graphics=balanced&worldTime=14&floraTime=14',{timeout:150000,waitUntil:'domcontentloaded'});
    await p.waitForFunction(({kind,cap})=>{const s=window.__wmState?.();return s?.drawn==='webgl'&&s.qaPassSky==='ready'&&s.qaBoughs==='ready'&&s.qaFarBoughs==='ready'&&s.qaShoulderBlend==='true'&&s.diag?.scan===(cap===16?'ready':'full')&&(kind==='base'||s.treeState==='ready'&&s.plantState==='ready');},{kind,cap},{timeout:150000});
    await settleTextureProfile(p);await p.evaluate(()=>window.__wmFreeze());await p.waitForFunction(()=>window.__wmStopped===true,null,{timeout:90000});
    const f=await p.evaluate(()=>window.__eaFrame()),png=f.png,rgba=Buffer.from(f.rgba,'base64');delete f.png;delete f.rgba;
    assert.equal(f.state.westColonyBatches,0);verifyHistoricalEastColony(kind,colonyReceipts.slice(receiptStart),http,{pass:false});
    const label=cap+'-'+kind+'-'+view;await writeFile(resolve(out,label+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,label+'.json'),JSON.stringify(f,null,2));images.push({f,rgba});assert.deepEqual(errors,[]);assert.ok(f.programs.every(m=>m?.linked&&m.samplers<=cap));
   }finally{await p.close();}
  }
  const [a,b]=images;assert.deepEqual(a.f.camera,b.f.camera);assert.deepEqual(a.f.quat,b.f.quat);let changed=0,sum=0;for(let i=0;i<a.rgba.length;i+=4){const ds=[0,1,2].map(k=>Math.abs(a.rgba[i+k]-b.rgba[i+k]));changed+=Number(Math.max(...ds)>3);sum+=ds.reduce((n,x)=>n+x,0);}
  const diff={view,cap,changed,ratio:changed/(a.rgba.length/4),mean:sum/(a.rgba.length*.75),drawChange:b.f.draws-a.f.draws,triChange:b.f.tris-a.f.tris};console.log('unchanged outer view',JSON.stringify(diff));assert.ok(diff.ratio<.005&&diff.mean<.5,'shore and night outside east apron remain essentially unchanged');
 }
}
try{
 const part=process.env.WM_EAST_PART??'all';
 if(part==='compatible'||part==='all'||part==='timing')await run(16);
 if(part==='full'||part==='all')await run(32);
 const highViews=part==='all'?poses.filter(p=>['114','293'].includes(p[0])):poses,fallbackViews=part==='all'?poses.filter(p=>['003','114'].includes(p[0])):poses;
 if(part==='high'||part==='all')await run(16,'high',['base','candidate'],highViews);
 if(part==='high-full'||part==='all')await run(32,'high',['base','candidate'],highViews);
 if(part==='fallback'||part==='all')await run(16,'balanced',['base','module-fallback','art-fallback'],fallbackViews);
 if(part==='art-fallback')await run(16,'balanced',['art-fallback']);
 if(part==='scan-fallback'||part==='all')await run(16,'balanced',['scan-fallback'],fallbackViews);
 if(part==='routes'||part==='all')await otherViews(16);
 if(part==='timing'||part==='timing-only'){
  // Use two independently loaded frozen pages, warm both, alternate ABBA/BAAB.
  // Measure native software WebGL, never claim hardware FPS.
  const a=await open('base',16),b=await open('candidate',16),results=[];
  try{for(const [label,y,pitch,h]of poses){
   for(const p of [a,b]){await p.bringToFront();await p.evaluate(([y,h,v])=>window.__wmPose(y,h,v),[y,h,pitch]);for(let k=0;k<2;k++)await p.evaluate(()=>window.__eaFrame(false));}
   const blocks=[];for(let j=0;j<(Number(process.env.WM_EAST_TIMING_BLOCKS)||4);j++){
    const f=[];for(const idx of j%2?[1,0,0,1]:[0,1,1,0]){const p=idx?b:a;await p.bringToFront();f.push([idx,(await p.evaluate(()=>window.__eaFrame(false))).ms]);}blocks.push(f);
   }
   results.push({label,blocks});console.log('timing',label,JSON.stringify(blocks));
  }}finally{await a.close();await b.close();}
  await writeFile(resolve(out,'timing.json'),JSON.stringify(results,null,2));
 }
}finally{await browser.close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true});}
