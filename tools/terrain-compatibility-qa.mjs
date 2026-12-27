import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';
import {isolateHistoricalGround} from './historical-ground-fixture.mjs';
import {createServer}from'node:http';import{createRequire}from'node:module';import{resolve,extname,sep}from'node:path';import{readFile,writeFile,mkdir}from'node:fs/promises';import assert from'node:assert/strict';import{execFileSync}from'node:child_process';import{mkdtemp,rm}from'node:fs/promises';import{tmpdir}from'node:os';
// The real browser still has its native 32-unit implementation. Force only
// the reported capability to WebGL2's guaranteed 16; measure actual linked
// programs, then independently test what happens to coverage if the exact
// v54 generic terrain draw is missing. No production switch or fake pixels.
const pin='47a2c3f28b28433cfd9b22fef2c42b80e1f9f91c',tree='1b40dc5e62e508952e3721ca9b353afc3bfdbef1';
const temp=await mkdtemp(resolve(tmpdir(),'wm-compat16-')),root=resolve('dist'),base=resolve(temp,'dist'),out=resolve(process.env.WM_COMPAT_OUT??resolve(temp,'proof')),pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',pin],{timeout:45000});
assert.equal(execFileSync('git',['rev-parse',pin+'^{tree}'],{encoding:'utf8'}).trim(),tree);
execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',pin,'dist'],{maxBuffer:80*1024*1024})});
const roots={candidate:root,base,full:root,'bad-compact':root,'bad-full':root,'asset-fallback':root,'shoulder-fallback':root,'shoulder-full-fallback':root};
await mkdir(out,{recursive:true});
const hook=`
window.__wmState=()=>({...game.dataset,diag:stats?.terrainDiagnostics?.(),status:stats?.terrainStatus?.(),active:stats?.passGroundActive,tri:stats?.passGroundTriangles,foot:walkerGround(p.x,p.z),camera:cam?.position.toArray(),x:p.x,z:p.z,nativeCap:window.__nativeTextureLimit,shadow:qualityControl?.state.shadow,terrainShadow:window.__wmGround()?.receiveShadow,till:stats?.tillRegion,shadowReceiver:window.__wmGround()?.material?.customProgramCacheKey?.().includes('local-real-shadow-weight-v1')});
window.__wmFreeze=()=>{window.__wmPaused=true;};
window.__wmPose=(yaw,h=6.35,pitch0=.032)=>{p.yaw=freeYaw=yaw*Math.PI/180;pitch=pitch0;hour=h;cameraInit=true;cam.lookAt(new T.Vector3(cam.position.x+Math.sin(freeYaw)*Math.cos(pitch)*100,cam.position.y+Math.sin(pitch)*100,cam.position.z-Math.cos(freeYaw)*Math.cos(pitch)*100));let fog=basinMist(mist,cam.position.y,smooth(-.15,.14,Math.sin((hour-6)*Math.PI/12)));atmo(14,hour,cam,fog);cam.updateMatrixWorld();};
window.__wmGround=()=>scene.children.find(o=>o.isMesh&&o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count>30000);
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
let activeRoot='candidate';
const server=createServer(async(q,r)=>{try{const root=roots[activeRoot],u=new URL(q.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+sep))throw Error('outside');if(activeRoot==='full'&&replyHistoricalRoadSeat(r,u.pathname,'terrain-v54-identity'))return;if(f.endsWith('/massif-stone.mjs')||f.endsWith('/old-growth.mjs')||f.endsWith('/vehicle-hero.mjs')||f.endsWith('/east-pass-apron.mjs')){r.statusCode=404;r.end();return;}let data=await readFile(f);if(f.endsWith('/game.mjs'))data=String(data).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(window.__wmPaused){window.__wmStopped=true;return;}requestAnimationFrame(frame);')+hook;
if(activeRoot==='bad-compact'&&f.endsWith('/terrain-compatibility.mjs'))data=String(data).replace("\n };\n mat.customProgramCacheKey=()=>key+':wm-compatible-terrain-16-v1:'","\n s.fragmentShader+='\\n WM_NATIVE_FORCED_SHADER_LINK_FAILURE';\n };\n mat.customProgramCacheKey=()=>key+':wm-compatible-terrain-16-v1:'");
if(activeRoot==='bad-full'&&f.endsWith('/landscape.mjs'))data=String(data).replace('applyGroundDetail(groundMaterial);',"applyGroundDetail(groundMaterial);const priorFail=groundMaterial.onBeforeCompile,priorFailKey=groundMaterial.customProgramCacheKey.call(groundMaterial);groundMaterial.onBeforeCompile=function(s,r){priorFail.call(this,s,r);s.fragmentShader+='\\n WM_NATIVE_FORCED_SHADER_LINK_FAILURE';};groundMaterial.customProgramCacheKey=()=>priorFailKey+':test-only-link-failure';");
if((activeRoot==='shoulder-fallback'||activeRoot==='shoulder-full-fallback')&&f.endsWith('/shoulder-blend.mjs')){r.statusCode=404;r.end();return;}
if(activeRoot==='asset-fallback'&&f.endsWith('/humus/moss-albedo.webp')){r.statusCode=404;r.end();return;}
r.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'})[extname(f)]??'application/octet-stream');r.setHeader('Cache-Control','no-store');r.end(data);}catch(e){r.statusCode=404;r.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await pw.firefox.launch({headless:false});
const poses=[[15,.032],[265,.032],[80,.032],[104,.032],[249,-.72],[293,-.23],[311,-.24]];
const results={};const run=async(kind,force,poses,route='?graphics=balanced')=>{
 activeRoot=kind;const p=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1.25}),errors=[],expected=kind.startsWith('bad-');p.on('pageerror',e=>{errors.push(e.message);console.log(kind,'PAGE ERROR',e.message);});p.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|context lost|gl_invalid|too many/i.test(m.text())){errors.push(m.text());console.log(kind,'CONSOLE ERROR',m.text().slice(0,1000));}});
 // Only the strict v54 full-shader identity pair; keep current cap16,
 // real driver recovery and all integrated checks on actual new materials.
 if(kind==='full')await isolateHistoricalGround(p);
 if(force)await p.addInitScript(()=>{const proto=WebGL2RenderingContext.prototype,k=proto.getParameter;proto.getParameter=function(val){const n=k.call(this,val);if(val===this.MAX_TEXTURE_IMAGE_UNITS){window.__nativeTextureLimit=n;return 16;}if(val===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return n;}});
 const fixed=route.includes('view='),high=route.includes('high');
 await p.goto('http://127.0.0.1:'+server.address().port+'/'+route,{waitUntil:'domcontentloaded',timeout:150000});if(!fixed)await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:150000});
 let ready=false;for(let i=0;i<45;i++){await p.waitForTimeout(1200);const s=await p.evaluate(()=>({...window.__wmState(),materials:Array.isArray(window.__wmGround()?.material)?window.__wmGround().material.length:1}));console.log(kind,'state',i,JSON.stringify(s));let ok=false;
 if(kind==='bad-compact')ok=s.diag?.mode==='photo-base'&&s.diag?.scan==='fallback'&&s.diag?.groups?.['Terrain / compatible real scans']?.linked===false&&s.diag?.groups?.['Terrain / compatible real scans']?.error.includes('WM_NATIVE_FORCED_SHADER_LINK_FAILURE')&&s.diag?.groups?.['Terrain / base CC0 scans']?.linked===true;
 else if(kind==='shoulder-fallback')ok=s.diag?.mode==='compatible'&&s.diag?.scan==='ready'&&s.status?.shore==='fallback'&&s.diag?.gravel===false&&s.diag?.groups?.['Terrain / compatible real scans']?.linked===true;
 else if(kind==='shoulder-full-fallback')ok=s.diag?.mode==='full'&&s.status?.shore==='fallback'&&s.diag?.gravel===false&&s.diag?.groups?.['natural:forest_ground_04']?.linked===true&&!s.active;
 else if(kind==='asset-fallback')ok=s.diag?.scan==='fallback'&&s.diag?.groups?.['Terrain / base CC0 scans']?.linked===true;
 else if(kind==='bad-full')ok=s.diag?.mode==='compatible'&&s.diag?.scan==='ready'&&s.diag?.groups?.['natural:forest_ground_04']?.linked===false&&s.diag?.groups?.['natural:forest_ground_04']?.error.includes('WM_NATIVE_FORCED_SHADER_LINK_FAILURE');
 else if(force)ok=s.diag?.scan==='ready'&&s.diag?.groups?.['Terrain / compatible real scans']?.linked===true;
 else ok=s.materials===3;
 if(ok&&(kind==='shoulder-full-fallback'?true:fixed?(route.includes('till-runnel')?s.till==='descent':route.includes('bay-footpath')?s.till==='bay':true):s.active)){ready=true;break;}}
 assert.ok(ready,kind+' terrain not ready');
 if(high&&!fixed){await p.keyboard.press('t');await p.waitForFunction(()=>{const s=window.__wmState();return s.shadow&&s.terrainShadow&&s.shadowReceiver;},null,{timeout:120000});}
 await p.evaluate(()=>window.__wmFreeze());await p.waitForFunction(()=>window.__wmStopped===true);
 for(const [yaw,pitch] of poses){
 if(!fixed)await p.evaluate(([y,pp,h])=>window.__wmPose(y,h,pp),[yaw,pitch,high?11.5:6.35]);for(const drop of kind==='base'?[false,true]:[false]){const legacyRoad=kind.startsWith('shoulder-');const q=await p.evaluate(args=>window.__wmShot(args),{drop,legacyRoad});const prefix=kind+(force?'-16':'')+(route.includes('high')?'-high':'')+(drop?'-generic-drop':'')+'-'+yaw;await writeFile(resolve(out,prefix+'.png'),Buffer.from(q.png.split(',')[1],'base64'));delete q.png;await writeFile(resolve(out,prefix+'.json'),JSON.stringify(q,null,2));results[prefix]=q;console.log(prefix,JSON.stringify({depth:q.depth,mat:q.mat,groups:q.state.diag?.groups,programs:q.programs.map(m=>m.map(p=>p&&[p.name,p.samplers,p.linked])),geometry:q.geometry,draws:q.draws,tris:q.tris}));if(!drop){assert.ok(q.depth.oracleCovered>10000);assert.ok(q.depth.missing/q.depth.oracleCovered<.0005,kind+' actual terrain failed coverage '+yaw);assert.equal(q.depth.alphaMin,255);assert.ok(q.depth.depthLeaks/q.depth.oracleCovered<.0005,'opaque real terrain also writes its actual depth');if(legacyRoad){assert.ok(q.depth.legacySource&&q.depth.legacyProbeSource,'actual original gravel discard retained exactly');assert.equal(q.depth.groundLeaks,0,'underlying opaque terrain writes all depth');assert.equal(q.depth.roadLeaks,0,'every surviving original road fragment writes depth');assert.equal(q.depth.pavedCoreLeaks,0,'no old broad leaks in original paved/painted core');assert.equal(q.depth.unexplainedLegacyLeaks,0,'every old broad leak is on discarded gravel only');assert.equal(q.depth.oldBroadLeaks,q.depth.discardPixels);}if(force)assert.ok(q.programs.flat().every(p=>p?.linked&&p.samplers<=16),'actual terrain and road program within cap');if(high){assert.ok(q.state.shadow&&q.state.terrainShadow&&q.state.shadowReceiver);assert.ok(q.programs[0][0].uniforms.some(u=>/shadowmap/i.test(u[0])),'High actually samples real local shadow map');}if(route.includes('till-runnel')||route.includes('bay-footpath'))assert.equal(q.programs[2][0].name,'Terrain / compatible till scans');}else {assert.ok(q.depth.missing/q.depth.oracleCovered>.25,'missing exact generic draw is visible as large terrain hole');assert.ok(q.depth.depthLeaks/q.depth.oracleCovered>.20,'missing draw also leaves actual depth unwritten');}}
 }if(kind==='bad-compact')assert.deepEqual(errors,[],'preflight failure is detected before the invalid shader can draw');else if(kind==='bad-full')assert.ok(errors.some(e=>/shader error/.test(e.toLowerCase())),'genuine native full draw GLSL link error observed');else assert.deepEqual(errors,[]);await p.close();
};
try{
 const part=process.env.WM_COMPAT_PART??'all';
 if(part==='smoke')await run('base',false,poses.slice(0,1));
 if(['all','coverage','paired'].includes(part)){
  await run('candidate',true,poses);await run('base',false,poses.slice(0,4));
  for(const [yaw]of poses.slice(0,4)){const a=results['base-'+yaw],b=results['candidate-16-'+yaw];assert.deepEqual(a.geometry,b.geometry,'same complete source/refined geometry and footing');assert.equal(a.depth.oracleCovered,b.depth.oracleCovered);assert.ok(a.programs[0][0].samplers>16,'exact original generic program really exceeds 16 native samplers');}
 }
 if(['all','recovery'].includes(part)){
  await run('bad-compact',true,poses.slice(0,1));await run('bad-full',false,poses.slice(1,2));await run('asset-fallback',true,poses.slice(0,1));
 }
 if(['all','shoulder-fallback'].includes(part)){await run('shoulder-fallback',true,poses.slice(0,1));await run('shoulder-full-fallback',false,poses.slice(1,2));}
 if(['all','high'].includes(part))await run('candidate',true,[[293,-.23]],'?graphics=high');
 if(['all','routes'].includes(part))for(const v of ['till-runnel','bay-footpath','shore','stars'])await run('candidate',true,[[v,0]],'?qa=1&view='+v+'&graphics=balanced');
 if(['all','full','paired'].includes(part)){
  if(part==='full')await run('base',false,poses.slice(0,2));
  await run('full',false,poses.slice(0,2));
  for(const [yaw]of poses.slice(0,2)){const a=results['base-'+yaw],b=results['full-'+yaw];assert.equal(b.state.diag.mode,'full');assert.deepEqual(a.geometry,b.geometry);assert.deepEqual(a.programs,b.programs,'native actual full material shader sources and linked uniforms unchanged from exact v54');}
 }
 await writeFile(resolve(out,'summary.json'),JSON.stringify(results,null,2));
}finally{await browser.close();server.close();await rm(temp,{recursive:true,force:true});}
