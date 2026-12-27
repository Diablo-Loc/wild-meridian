import * as T from './vendor/three.module.min.js';
import {loadTerrainData,findSpawn} from './terrain-data.mjs';
import {createSurveyTerrain} from './terrain-render.mjs';
import {createWalker} from './controls.mjs';
import {planPilotWitnesses} from './qa-poses.mjs';
const canvas=document.querySelector('#view'),loading=document.querySelector('#load'),readout=document.querySelector('#readout'),intro=document.querySelector('#intro'),begin=document.querySelector('#begin'),err=document.querySelector('#error');
const showError=e=>{err.hidden=false;err.textContent='Không thể tiếp tục cảnh khảo sát: '+(e?.message??String(e));loading.textContent='Dữ liệu/cấu hình không sẵn sàng';};
let renderer,scene,camera,data,terrain,canopy,walker,spawn,started=false,lastFrame=0,raf=0,drag=false,lastPointer=null,yaw=Math.PI*.5,pitch=-.045,glErrors=[],frameNumber=0,groundProgram=null;const keys=new Set();
const T0=performance.now(),query=new URLSearchParams(location.search),qaParams=query,qaMode=query.has('qa');
const lightingBaseline=qaParams.has('qa')&&qaParams.get('lighting')==='baseline';
const enabled=name=>!qaMode||query.get(name)!=='off'&&!(name==='lighting'&&lightingBaseline);
let floor=null,lighting=null,outer=null,outerForest=null,lake=null,lightGLSL=null,baseLights=[],exteriorVisible=false,modulesSettled=false,baseReadyFrame=0,qaHold=false,groundMaterialSeen=null,lakeMaterialSeen=null,lakeProgram=null,activePrograms=[];
const optional={forest:'pending',floor:'pending',lighting:'pending',outer:'pending',outerForest:'pending',lake:'pending'},optionalErrors={};
const seconds=()=>qaMode?14:(performance.now()-T0)/1000;
function programInfo(m){if(!renderer||!m)return null;const gl=renderer.getContext(),p=renderer.properties.get(m).currentProgram?.program;if(!p)return null;const samplerTypes=new Set([0x8b5e,0x8b60,0x8b5f,0x8b62,0x8dc1,0x8dc4,0x8dc5,0x8dca,0x8dcb,0x8dcc,0x8dcf,0x8dd2,0x8dd3,0x8dd4,0x8dd7]);let count=0;const names=[];for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);if(samplerTypes.has(u.type)){count+=u.size;names.push(u.name);}}return {name:m.name,linked:gl.getProgramParameter(p,gl.LINK_STATUS)===true,samplers:count,names,cap:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)};}
function resize(){if(!renderer||!camera)return;const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
function pose(){const s=walker.state;camera.position.set(s.x,s.y+1.68,s.z);camera.rotation.set(pitch,-yaw,0,'YXZ');camera.updateMatrixWorld();}
function canopyUpdate(force=false){if(canopy?.update)canopy.update(walker.state.x,walker.state.z,force);outerForest?.update(walker.state.x,walker.state.z,force);}
function updateHUD(){if(!walker)return;readout.textContent=`Đi bộ · ${Math.round(walker.state.y+data.survey.h0)} m · ${(walker.state.speed*3.6).toFixed(1)} km/h`;loading.textContent=(terrain.state==='ready'?'DTM · PBR CC0':'DTM · vật liệu dự phòng')+(canopy?.status==='ready'?' · Rừng 3D':canopy?.status==='lod-fallback'?' · Rừng LOD dự phòng':' · Rừng chưa sẵn sàng')+(floor?.status==='ready'?' · Thảm thực vật':'')+(exteriorVisible?' · Thung lũng khảo sát':'');}
function diagnostics(){const gl=renderer?.getContext(),meshes=scene?.children??[],shaders=[];if(scene)scene.traverse(o=>{if(o.isMesh&&o.visible){for(const m of Array.isArray(o.material)?o.material:[o.material]){const p=programInfo(m);if(p&&!shaders.some(q=>q.name===p.name&&q.samplers===p.samplers))shaders.push(p);}}});return {ready:!!walker,started,native:renderer?.capabilities?.isWebGL2?'WebGL2':'WebGL1',cap:gl?.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),terrainState:terrain?.state,groundProgram,geometry:terrain?{nativeFaces:terrain.ground.geometry.userData.nativeFaces,landFaces:terrain.ground.geometry.index.count/3,waterFaces:terrain.water.geometry.attributes.position.count/3,provisionalShoreFaces:terrain.shore.geometry.attributes.position.count/3}:null,position:walker?{...walker.state}:null,camera:camera?.position.toArray(),cameraFar:camera?.far??null,optional:{...optional},optionalErrors:{...optionalErrors},modulesSettled,baseReadyFrame,exteriorVisible,outer:outer?{status:outer.status,visible:!!outer.mesh?.visible,faces:outer.mesh?.geometry.index.count/3||0,vertices:outer.mesh?.geometry.attributes.position.count||0,seam:outer.mesh?.geometry.userData.seamUnique||0,visualOnly:outer.visualOnly}:null,outerForest:outerForest?{status:outerForest.status,visible:outerForest.visible,error:outerForest.error,stats:outerForest.stats}:null,floorState:floor?.status??'off',floorVisible:floor?.visible??false,floorStats:floor?.stats??null,floorError:floor?.error??null,lighting:lighting?.diagnostics()??null,lake:lake?.diagnostics()??null,lakeProgram,activePrograms:[...activePrograms],canopyState:canopy?.status??null,canopyCounts:canopy?.stats??null,canopyError:canopy?.error??null,draws:renderer?.info.render.calls,tris:renderer?.info.render.triangles,shaders,glErrors:[...glErrors],frameNumber,startedAt:performance.now()-T0,witness:!!walker&&data.walkable(walker.state.x,walker.state.z,.35)&&!(canopy?.blocked?.(walker.state.x,walker.state.z,.35)??false)};}
// Read-only actual QA diagnostic: no synthetic success, no force-pose controls.
window.__braiesPilot={diagnostics};
// QA-only explicit source-constrained camera controls; never used by '/'.
if(qaMode)Object.assign(window.__braiesPilot,{
 plan:()=>planPilotWitnesses(data,(x,z,r)=>canopy?.blocked?.(x,z,r)??false,canopy?.collisionBounds??[],spawn),
 pose:q=>{if(!walker||!Number.isFinite(q.yaw)||!Number.isFinite(q.pitch)||!walker.reset(q))throw Error('QA pose not actually walkable');yaw=q.yaw;pitch=T.MathUtils.clamp(q.pitch,-1.48,1.48);keys.clear();pose();canopyUpdate(true);draw(seconds(),true,true);return diagnostics();},
 ray:(x,z)=>{const r=new T.Raycaster(new T.Vector3(x,120,z),new T.Vector3(0,-1,0));const h=r.intersectObject(terrain.ground,false)[0];return {x,z,rendered:h?.point.y??null,source:data.sampleTerrain(x,z),walkable:data.walkable(x,z,.35)};},
 capture:()=>{pose();canopyUpdate();draw(seconds(),true,true);return captureMain();},
 // Actual native depth attachment of real scene/materials, QA only.
 depth:()=>qaDepth(),
 actualShadow:()=>{const r=lighting?.sampleShadow();return r?{width:r.width,height:r.height,rgba:enc(r.rgba),state:lighting.diagnostics()}:null;},
 floorToggle:on=>{if(!floor?.setVisible?.(!!on))throw Error('Floor witness unavailable');outer?.syncMaterial();groundProgram=null;draw(seconds(),true,true);return diagnostics();},
 floorBench:blocks=>{
  if(!floor?.visible||!Number.isInteger(blocks)||blocks<2||blocks>6)throw Error('Invalid fixed native floor bench');
  const gl=renderer.getContext(),sample=active=>{floor.setVisible(active);outer?.syncMaterial();groundProgram=null;gl.finish();const t=performance.now();if(!draw(seconds(),false,false))throw Error('Floor bench failed');gl.finish();return {active,ms:performance.now()-t,draws:renderer.info.render.calls,tris:renderer.info.render.triangles};};
  try{for(const a of [false,true,true,false])sample(a);const result=[];for(let j=0;j<blocks;j++)result.push((j%2?[true,false,false,true]:[false,true,true,false]).map(sample));return result;}finally{floor.setVisible(true);outer?.syncMaterial();groundProgram=null;draw(seconds(),true,true);}
 },
 lakeHold:v=>{qaHold=!!v;cancelAnimationFrame(raf);if(!qaHold){lastFrame=0;lake?.invalidate();raf=requestAnimationFrame(frame);}return diagnostics();},
 lakeState:()=>lake?.diagnostics()??{enabled:false,error:optionalErrors.lake},
 lakeFarPose:()=>{const q=planPilotWitnesses(data,(x,z,r)=>canopy?.blocked?.(x,z,r)??false,canopy?.collisionBounds??[],spawn).views.find(v=>v.name==='walkable-near-shore');if(!q)return null;let area=0,x=0,z=0;const ring=data.survey.lakeRings[0];for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[j],[u,v]=ring[i],cross=a*v-u*b;area+=cross;x+=(a+u)*cross;z+=(b+v)*cross;}return {...q,name:'outer-lake-long-axis',yaw:Math.atan2(x/(3*area)-q.x,-(z/(3*area)-q.z)),pitch:-.065};},
 lakeCapture:opts=>qaLakeCapture(opts),
 canopyPhysicalWitness:()=>{const rows=canopy?.collisionBounds??[],out={},matrix=new T.Matrix4(),v=new T.Vector3();for(const tag of ['fir-near-relief','pine-near','fir-near','fir-mid','pine-mid']){const mesh=canopy?.batches?.get(tag);if(!mesh)continue;const instances=[];for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix);const r=rows.find(r=>Math.hypot(r.x-v.x,r.z-v.z)<.0001);if(!r)throw Error('Native actual canopy instance not in immutable source rows');instances.push({id:r.id,x:v.x,y:v.y,z:v.z,matrix:matrix.toArray()});}out[tag]={faces:mesh.geometry.index.count/3,instances};}return out;},
 outerForestToggle:on=>{if(!qaHold||!exteriorVisible||outerForest?.status!=='ready'||!lake)throw Error('Exterior forest QA witness unavailable');outerForest.setVisible(!!on);lake.setExteriorReflection(on?[outerForest.reflectionMesh]:outer.reflectionMeshes);lake.invalidate();draw(seconds(),true,true);return diagnostics();},
 lakeTiming:({blocks=3,time=14,force=false}={})=>{if(!qaHold||!lake)throw Error('Fixed lake witness unavailable');const gl=renderer.getContext(),rows=[];function sample(active,forced){const last=lake.diagnostics();if(last.enabled!==active||last.outerWaterFaces&&!last.continuationVisible)lake.setEnabled(active,{keepContinuation:true});const prev=lake.diagnostics().passes;draw(time,forced,false);gl.finish();return {passes:lake.diagnostics().passes-prev,draws:renderer.info.render.calls,tris:renderer.info.render.triangles};}
 for(let k=0;k<blocks;k++)for(const active of(k%2?[true,false,false,true]:[false,true,true,false])){sample(active,active);const t=performance.now();rows.push({block:k,active,force,ms:0,...sample(active,active&&force)});rows.at(-1).ms=performance.now()-t;}lake.setEnabled(true,{keepContinuation:true});draw(time,true,true);return rows;},
 outerRay:(x,z)=>{if(!outer?.mesh)return null;const r=new T.Raycaster(new T.Vector3(x,1500,z),new T.Vector3(0,-1,0)),h=r.intersectObject(outer.mesh,false)[0];return {rendered:h?.point.y??null,sourceVisual:outer.data.sampleVisualTerrain(x,z),water:outer.data.lakeContains(x,z),innerWalkable:data.walkable(x,z,.35)};},
 
 angles:()=>({yaw,pitch}),
 spatial:()=>({x:walker.state.x,z:walker.state.z,sourceY:data.sampleTerrain(walker.state.x,walker.state.z),lakeDistance:data.distanceToLake(walker.state.x,walker.state.z),edgeMargin:data.survey.nativeExtent-Math.max(Math.abs(walker.state.x),Math.abs(walker.state.z)),blocked:canopy?.blocked?.(walker.state.x,walker.state.z,.35)??false,walkable:data.walkable(walker.state.x,walker.state.z,.35)}),
});
function enc(a){let str='';for(let i=0;i<a.length;i+=32768)str+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(str);}
function captureMain(){const gl=renderer.getContext();gl.finish();const raw=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw);return {png:canvas.toDataURL('image/png'),rgba:enc(raw),width:canvas.width,height:canvas.height,glError:gl.getError(),state:diagnostics()};}
function qaDepth(){const w=320,h=180,target=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)}),dst=new T.WebGLRenderTarget(w,h,{depthBuffer:false}),sc=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{d:{value:target.depthTexture}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'#include <packing>\n uniform sampler2D d;varying vec2 u;void main(){float v=texture2D(d,u).r;gl_FragColor=v>=1.?vec4(1.):packDepthToRGBA(v);}',depthTest:false,depthWrite:false}));quad.frustumCulled=false;sc.add(quad);const old=renderer.getRenderTarget();try{renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(dst);renderer.render(sc,new T.Camera());const raw=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(dst,0,0,w,h,raw);return {w,h,rgba:enc(raw),glError:renderer.getContext().getError()};}finally{renderer.setRenderTarget(old);target.dispose();dst.dispose();quad.geometry.dispose();quad.material.dispose();draw(seconds(),false,true);}}
function qaLakeCapture({active=true,time=14,force=true,mask=false,maskColor=0xff02fa,reflection=false,keepContinuation=true}={}){
 if(!qaHold||!lake)throw Error('Lake fixed capture requires QA hold and actual module');const d=lake.diagnostics();if(d.enabled!==active||d.outerWaterFaces>0&&d.continuationVisible!==(active||keepContinuation))lake.setEnabled(active,{keepContinuation});
 pose();canopyUpdate();const original=terrain.water.material,ext=lake.exteriorWater,em=ext?.material;
 let mark=null;try{if(mask){if(![0xff02fa,0x000000,0xffffff].includes(maskColor))throw Error('Invalid actual QA marker colour');mark=new T.MeshBasicMaterial({color:maskColor,toneMapped:false,fog:false,depthWrite:true});terrain.water.material=mark;if(ext?.visible)ext.material=mark;renderer.render(scene,camera);}else draw(time,force,true);
 const result=captureMain();if(reflection&&lake.diagnostics().enabled){const t=lake.reflectionTarget,b=new Uint8Array(t.width*t.height*4);renderer.readRenderTargetPixels(t,0,0,t.width,t.height,b);result.reflection={width:t.width,height:t.height,rgba:enc(b)};}return result;
 }finally{if(mark){terrain.water.material=original;if(ext)ext.material=em;mark.dispose();}}
}
function applyViewExtent(show){
 const visible=!!show&&!!outer?.mesh;
 exteriorVisible=visible;if(outer?.mesh)outer.mesh.visible=visible;outerForest?.setVisible(visible);
 if(lake?.exteriorWater){lake.exteriorWater.visible=visible;lake.exteriorClosure.visible=visible;}
 if(camera){camera.far=visible?2000:230;camera.updateProjectionMatrix();}
 const sky=lighting?.skyUniforms?.braiesSkyHorizon?.value??new T.Color(0xa6b9c6);
 if(visible)scene.fog=new T.FogExp2(sky.clone(),.00105);
 else scene.fog=new T.Fog(sky.clone(),58,170);
}
function note(name,e){optional[name]='fallback';optionalErrors[name]=String(e?.message??e).slice(0,400);}
function validProgram(p){return !!p&&p.linked&&p.samplers<=p.cap;}
function renderMain(collect=false){
 // Record actual program of a drawn object after native draw. Normal runtime
 // checks just changed materials; full actual shader inventory is QA-only.
 const hooks=[],inventory=[];let innerProgram=null,waterProgram=null,groundDrawn=false,waterDrawn=false;
 const tracked=new Set();
 if(!groundProgram||groundMaterialSeen!==terrain.ground.material)tracked.add(terrain.ground);
 if(lake?.diagnostics().enabled&&(!lakeProgram||lakeMaterialSeen!==terrain.water.material))tracked.add(terrain.water);
 const hook=o=>{if(!o?.isMesh||!o.visible||!collect&&!tracked.has(o))return;const prev=o.onAfterRender,prevBefore=o.onBeforeRender;let counters=null;
  if(collect)o.onBeforeRender=function(r,...a){counters={draws:r.info.render.calls,tris:r.info.render.triangles};prevBefore?.call(this,r,...a);};
  o.onAfterRender=function(r,sc,ca,g,mat,...a){const info=programInfo(mat);if(o===terrain.ground){groundDrawn=true;innerProgram=info;}if(o===terrain.water){waterDrawn=true;waterProgram=info;}if(collect){if(!counters)throw Error('Actual native draw inventory missing before-render counters');const submittedDraws=r.info.render.calls-counters.draws,submittedTriangles=r.info.render.triangles-counters.tris;inventory.push(info?{...info,object:o.name||o.uuid,submittedDraws,submittedTriangles}:{name:mat?.name??'',linked:false,samplers:0,names:[],cap:renderer.capabilities.maxTextures,object:o.name||o.uuid,submittedDraws,submittedTriangles,missingActualProgram:true});}prev?.call(this,r,sc,ca,g,mat,...a);};hooks.push([o,prev,prevBefore]);};
 if(collect)scene.traverse(hook);else for(const o of tracked)hook(o);
 try{renderer.render(scene,camera);frameNumber++;}finally{for(const [o,prev,prevBefore]of hooks){o.onAfterRender=prev;if(collect)o.onBeforeRender=prevBefore;}}
 if(groundDrawn){groundProgram=innerProgram;groundMaterialSeen=terrain.ground.material;}
 if(waterDrawn){lakeProgram=waterProgram;lakeMaterialSeen=terrain.water.material;}
 if(collect)activePrograms=inventory;
 return {groundDrawn,waterDrawn};
}
function draw(lakeTime=seconds(),forceLake=false,collect=false){
 try{
  floor?.update(walker.state.x,walker.state.z,lakeTime,forceLake);lighting?.update(lakeTime);outer?.syncMaterial();
  if(lake?.diagnostics().enabled){lake?.beforeRender(camera,lakeTime,{force:forceLake});if(lake.diagnostics().failed){note('lake',lake.diagnostics().error);applyViewExtent(false);}}
  let drawn=renderMain(collect);
  if(floor?.status==='ready'&&!floor.verify(renderer)){note('floor',floor.error);outer?.syncMaterial();groundProgram=null;drawn=renderMain(collect);}
  // A culled ground/water mesh is not evidence that a shader failed.
  if(terrain.state==='ready'&&drawn.groundDrawn&&!validProgram(groundProgram)){
   if(lighting?.diagnostics().shadowState==='ready'){lighting.rollbackShadow('Native ground sampler/program unavailable');note('lighting','Optional static shadow rollback');groundProgram=null;drawn=renderMain(collect);}
   if(drawn.groundDrawn&&!validProgram(groundProgram)&&floor?.status==='ready'){floor.rollback('Ground linked sampler check failed');note('floor',floor.error);outer?.syncMaterial();groundProgram=null;drawn=renderMain(collect);}
   if(drawn.groundDrawn&&!validProgram(groundProgram)){terrain.rollback();outer?.syncMaterial();groundProgram=null;glErrors.push('Scan array shader unavailable; opaque terrain fallback restored');drawn=renderMain(collect);}
  }
  if(lake?.diagnostics().enabled&&drawn.waterDrawn&&!validProgram(lakeProgram)){lake.rollback('Native lake shader unavailable');note('lake',lake.diagnostics().error);applyViewExtent(false);lakeProgram=null;renderMain(collect);}
  return true;
 }catch(e){
  // Optional failure: restore coherent base and try its existing PBR before
  // ever replacing actual ground with its opaque fallback.
  try{
   if(lake){lake.rollback(e);note('lake',e);}if(floor?.status==='ready'){floor.rollback(e);note('floor',e);}
   if(lighting){lighting.dispose();lighting=null;lightGLSL=null;scene.add(...baseLights);note('lighting',e);}applyViewExtent(false);
   outer?.syncMaterial();groundProgram=null;glErrors.push('Optional render recovery: '+String(e).slice(0,200));
   try{const d=renderMain(collect);if(terrain.state==='ready'&&d.groundDrawn&&!validProgram(groundProgram))throw Error('Base PBR unavailable');return true;}
   catch{if(terrain.state==='ready'){terrain.rollback();outer?.syncMaterial();groundProgram=null;renderMain(collect);return true;}throw e;}
  }catch(err){showError(err);cancelAnimationFrame(raf);return false;}
 }
}
async function beginOptional(){
 const run=async(name,fn)=>{if(!enabled(name)){optional[name]='off';return;}optional[name]='loading';try{await fn();}catch(e){note(name,e);}};
 // Heavy source preparation begins only after the first complete opaque inner
 // frame and literal controls are enabled. Outer land is never shown without
 // complementary official polygon water and closure.
 const all=await Promise.allSettled([
 run('outer',async()=>{const m=await import('./outer-context-render.mjs');outer=m.createOuterSurveyContext(scene,terrain,{innerData:data});if(!await outer.ready)throw Error(outer.error);outer.mesh.visible=false;optional.outer='ready';}),
 run('floor',async()=>{const m=await import('./forest-floor.mjs');const detail=qaMode&&query.get('floorDetail')==='balanced'?'balanced':'full';floor=m.createForestFloor(scene,data,{terrain,renderer,detail});if(!await floor.ready||floor.status!=='ready')throw Error(floor.error??'Floor source unavailable');floor.update(walker.state.x,walker.state.z,seconds(),true);outer?.syncMaterial();groundProgram=null;optional.floor='ready';}),
 run('lighting',async()=>{const m=await import('./braies-lighting.mjs');lighting=m.createBraiesLighting(scene,renderer,{fogDensity:.00105});lightGLSL=m.braiesSkyGLSL;for(const old of baseLights)scene.remove(old);if(!await lighting.ready)note('lighting','Measured daylight photo unavailable');else optional.lighting='ready';})
 ]);
 if(!lighting){scene.add(...baseLights);}
 // Validate optional floor material before and after the one static shadow
 // initialization; first opaque frame and literal movement were already live.
 outer?.syncMaterial();groundProgram=null;draw(seconds(),true,true);
 if(lighting&&enabled('lighting')){try{if(qaMode&&query.get('lighting')==='sky-only'){optional.lighting='sky-only';}else{const ok=await lighting.mount({terrain,canopy,data,rootContact:false});if(!ok)note('lighting',lighting.diagnostics().shadowError??lighting.diagnostics().shadowState);else{optional.lighting='ready';floor?.attachReceiver(o=>lighting.receiver(o));}}groundProgram=null;draw(seconds(),true,true);}catch(e){lighting.rollbackShadow(e);note('lighting',e);}}
 await run('outerForest',async()=>{if(outer?.status!=='ready')throw Error('Exterior forest requires actual outer terrain');const mod=await import('./outer-forest.mjs');outerForest=mod.createOuterForest(scene,outer,canopy);if(!await outerForest.ready)throw Error(outerForest.error);outerForest.update(walker.state.x,walker.state.z,true);optional.outerForest='ready';});
 await run('lake',async()=>{const mod=await import('./lake-reflection.mjs');lake=await mod.createBraiesLake(scene,data,terrain,{renderer,canopy,skyGLSL:lightGLSL,skyUniforms:lighting?.skyUniforms,exteriorMeshes:outer?.status==='ready'?(outerForest?.status==='ready'?[outerForest.reflectionMesh]:outer.reflectionMeshes):[],outerData:outer?.status==='ready'?outer.data:null});optional.lake='ready';
  // Same microtask: reveal actual outer land and complementary water pair.
  if(outer?.status==='ready'&&lake.diagnostics().continuationVisible)applyViewExtent(true);else applyViewExtent(false);
  draw(seconds(),true,true);if(lake.diagnostics().failed)throw Error(lake.diagnostics().error);
 });
 if(!lake||lake.diagnostics().failed||optional.lake==='off')applyViewExtent(false);
 outer?.syncMaterial();groundProgram=null;draw(seconds(),true,true);modulesSettled=true;updateHUD();
}
function frame(t){if(qaHold)return;const dt=lastFrame?Math.min(.12,(t-lastFrame)/1000):0;lastFrame=t;if(started&&document.hasFocus()){
 const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),strafe=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 walker.step({forward,strafe,yaw,run:keys.has('ShiftLeft')||keys.has('ShiftRight')},dt);
 }else walker.step({forward:0,strafe:0,yaw},0);
 pose();canopyUpdate();if(!draw())return;if(frameNumber%8===0)updateHUD();raf=requestAnimationFrame(frame);}
function look(dx,dy){yaw+=dx*.0022;pitch=T.MathUtils.clamp(pitch-dy*.0022,-1.48,1.48);}
async function lockPointer(){try{const v=canvas.requestPointerLock?.();if(v&&typeof v.then==='function')await v;}catch{} }
function events(){window.addEventListener('resize',resize);window.addEventListener('blur',()=>{keys.clear();drag=false;lastPointer=null;});document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear();});window.addEventListener('keydown',e=>{if(!started)return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','KeyR'].includes(e.code)){e.preventDefault();keys.add(e.code);if(e.code==='KeyR'&&!e.repeat){walker.reset(spawn);yaw=Math.PI*.5;pitch=-.045;}}});window.addEventListener('keyup',e=>keys.delete(e.code));
 begin.addEventListener('click',()=>{started=true;intro.hidden=true;canvas.focus();lockPointer();});canvas.tabIndex=0;canvas.addEventListener('pointerdown',e=>{if(!started)return;drag=true;lastPointer=[e.clientX,e.clientY];try{canvas.setPointerCapture(e.pointerId);}catch{};});canvas.addEventListener('dblclick',()=>{if(started)lockPointer();});document.addEventListener('pointerup',()=>{drag=false;lastPointer=null;});document.addEventListener('pointercancel',()=>{drag=false;lastPointer=null;});document.addEventListener('pointermove',e=>{if(!started)return;if(document.pointerLockElement===canvas){look(e.movementX,e.movementY);return;}if(drag&&lastPointer){look(e.clientX-lastPointer[0],e.clientY-lastPointer[1]);lastPointer=[e.clientX,e.clientY];}});document.addEventListener('pointerlockchange',()=>{drag=false;lastPointer=null;});canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);showError(Error('WebGL context lost'));});}
async function start(){
 data=await loadTerrainData();scene=new T.Scene();scene.background=new T.Color(0xa6b9c6);scene.fog=new T.Fog(0xa6b9c6,58,170);
 camera=new T.PerspectiveCamera(67,1,.08,230);renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.25,window.devicePixelRatio||1));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.shadowMap.enabled=false;
 renderer.debug.onShaderError=(gl,p)=>{glErrors.push('Shader link: '+String(gl.getProgramInfoLog(p)??'error').slice(0,500));};
 const hemi=new T.HemisphereLight(0xc9e0f5,0x534c3a,1.25),sun=new T.DirectionalLight(0xffead2,2.10);sun.position.set(-95,130,-70);scene.add(hemi,sun);baseLights=[hemi,sun];
 terrain=createSurveyTerrain(scene,data,{renderer});
 // The independent real-tree module is optional for a complete opaque land
 // view, but a missing canopy must be reported as such, never claimed ready.
 try{const mod=await import('./canopy.mjs');if(typeof mod.createCanopy==='function'){canopy=await mod.createCanopy(scene,data,{renderer,shadow:false,relief:enabled('relief')});await canopy?.ready;if(canopy&&canopy.status!=='ready'&&canopy.status!=='lod-fallback'){glErrors.push('Canopy unavailable: '+(canopy.error??canopy.status));canopy.dispose?.();canopy=null;}}}catch(e){glErrors.push('Canopy unavailable: '+String(e).slice(0,250));canopy=null;}
 optional.forest=canopy?.status??'fallback';
 await terrain.ready;
 const blocked=(x,z,r)=>canopy?.blocked?.(x,z,r)??false;
 spawn=findSpawn(data,blocked);walker=createWalker(data,spawn,{blocked});yaw=Math.PI*.5;pitch=-.045;resize();pose();canopyUpdate();if(!draw())return;events();updateHUD();begin.disabled=false;begin.textContent='Bắt đầu đi bộ';baseReadyFrame=frameNumber;raf=requestAnimationFrame(frame);requestAnimationFrame(()=>beginOptional().catch(e=>{note('integration',e);modulesSettled=true;applyViewExtent(false);}));
}
start().catch(showError);
