import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';
// Actual route, opaque native framebuffer, exact preceding public tree. No
// images are distributed in Git; when requested they remain private QA files.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdir,mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,extname,resolve,sep} from 'node:path';
const base='e113fae291b49c194ce4c7a817d44f85a2ca5b4f',tree='5e1ef75481bbfbbefe74e5cbdb032532ac29a475';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),out=process.env.WM_HEADWALL_OUT,exe=process.env.WM_CHROMIUM,W=960,H=540;
const profile=process.env.WM_HEADWALL_PROFILE==='1',side=process.env.WM_HEADWALL_SIDE;
let temp,server,url,exactBase=false;
const headwallRoadSeatReceipts=[];
const exactViews=new Set(['bay-east','shore']);
const exactCapture=(kind,view)=>kind==='feature-context'||kind==='base'&&!side&&!profile&&exactViews.has(view);
// Only the historical equality pair uses deterministic shader-hook arrival.
// Ordinary new/old/texture-fallback, pass poses and profile/side runs retain
// their original production asset scheduling and readiness criteria.
const exactRoute=kind=>kind==='feature-context'||kind==='base'&&exactBase;
const sharedThree="export * from '/base/vendor/three.module.min.js';";
const blockCount=Math.max(3,Math.min(12,Number(process.env.WM_HEADWALL_BLOCKS)||6));
// Supplemental browser-family CPU time isolates actual software-raster work
// from shared VM wall-clock stalls. Linux only, descendants of THIS harness.
const tick=process.platform==='linux'?1000/Number(execFileSync('getconf',['CLK_TCK'],{encoding:'utf8'})):null;
async function clockCPU(){
 if(!tick)return null;
 const ids=(await readdir('/proc')).filter(k=>/^[0-9]+$/.test(k));
 const rows=new Map;
 await Promise.all(ids.map(async k=>{try{const line=await readFile('/proc/'+k+'/stat','utf8'),v=line.slice(line.lastIndexOf(')')+2).split(' ');
  rows.set(+k,{ppid:+v[1],cpu:+v[11]+ +v[12]});}catch{}}));
 const my=new Set([process.pid]);for(let k=0;k<12;k++){const old=my.size;for(const [id,r]of rows)if(my.has(r.ppid))my.add(id);if(old===my.size)break;}
 return [...my].reduce((n,id)=>n+(rows.get(id)?.cpu??0),0)*tick;
}
const instrument=`
 const ridge=scene.getObjectByName('Alpine ridges');
 globalThis.__surveyState=ridge?.userData.survey??'legacy';
 // createPassGround legitimately replaces the original 257×257 geometry
 // with its joined detail mesh. The actual terrain material is unique in
 // both pinned worlds; check the same three real textures after that swap.
 const groundMesh=scene.children.find(o=>o.isMesh&&!o.isInstancedMesh&&o.material?.name==='natural:forest_ground_04');
 globalThis.__surveyTexturesReady=!!groundMesh&&[groundMesh.material.map,groundMesh.material.normalMap,groundMesh.material.roughnessMap].every(t=>t?.image?.width>0);

 if(!globalThis.__surveyWarm||globalThis.__surveySnap){
  render.render(scene,cam);globalThis.__surveyWarm=true;
  if(globalThis.__surveySnap){
   globalThis.__surveySnap=false;
   const gl=render.getContext(),bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
   gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   let alpha=255,raw='';for(let i=3;i<bytes.length;i+=4)alpha=Math.min(alpha,bytes[i]);
   for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
   globalThis.__surveyFrame={raw:btoa(raw),png:render.domElement.toDataURL(),alpha,size:[gl.drawingBufferWidth,gl.drawingBufferHeight],native:render.capabilities.isWebGL2,
    draws:render.info.render.calls,tris:render.info.render.triangles,meshTris:ridge.geometry.index.count/3,
    camera:cam.position.toArray(),rot:cam.quaternion.toArray(),hour,mode,first,ground:game.dataset.qaGround,
    assetState:Object.fromEntries(['qaShoreFloor','qaShorePebbles','qaBoughs','qaMidBoughs','qaWoodlandShade','qaWoodlandShadeCount','qaWoodlandShadeOrigin','qaShoulderBlend','qaPassSky','qaWestPhotoFloor','qaLocalShadow','qaEastState','qaPassGroundActive','qaPassGroundTriangles','qaPassGroundPebbles'].map(k=>[k,game.dataset[k]])),
    groundPbr:{meshVertices:groundMesh?.geometry.attributes.position.count,material:groundMesh?.material.name,textures:[groundMesh?.material.map,groundMesh?.material.normalMap,groundMesh?.material.roughnessMap].map(t=>[t?.image?.width??0,t?.image?.height??0])},
    shadeState:globalThis.__headwallShadeState?.(),materialOrder:globalThis.__hwMaterialOrder,survey:globalThis.__surveyState,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)};
   // Retain the actual initialized scene, not a reconstruction or copy
   // of its geometry. The historical fallback uses this same GL renderer
   // and Three module instance to avoid independent driver/program states.
   globalThis.__headwallNative={scene,cam,render,T,release(){
    const geometry=new Set(),materials=new Set(),textures=new Set();
    scene.traverse(o=>{if(!o.isMesh)return;geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){
     materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
     const u=render.properties.get(m).uniforms??m.uniforms??{};
     for(const v of Object.values(u))if(v.value?.isTexture)textures.add(v.value);
    }});
    // Keep each actual material/program alive. Drop only this finished
    // scene's geometry and texture GPU buffers, not the linked programs.
    globalThis.__headwallRetainedMaterials=[...materials];
    stats?.disposeWoodlandShade?.();qualityControl?.dispose();
    for(const g of geometry)g.dispose();for(const t of textures)t.dispose();
    scene.clear();render.renderLists.dispose();
    globalThis.__headwallNative.scene=null;globalThis.__headwallNative.cam=null;
    scene=null;cam=null;stats=null;atmo=null;cmesh=null;hero=null;qualityControl=null;
   }};
   const pixel=new Uint8Array(4);
   globalThis.__surveySample=()=>{gl.finish();const t=performance.now();render.render(scene,cam);gl.finish();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return performance.now()-t;};
   globalThis.__surveyPaused=true;
  }
 }`;
async function initializedCapture(p,kind,view,errors){
  const exact=exactCapture(kind,view);
  await p.waitForFunction(({kind,pass})=>{
   const d=document.querySelector('#game')?.dataset;
   return d?.drawn==='webgl'&&d.qaPassSky==='ready'&&d.qaFarBoughs==='ready'&&d.qaShoulderBlend==='true'&&
    (!pass||d.qaMontaneState==='ready'&&d.qaLivingFlora==='ready'&&d.qaLivingFloraMiddleState==='ready'&&d.qaPassGroundActive==='true')&&
    globalThis[kind==='feature-context'?'__featureSurveyState':'__surveyState']==='ready';
  },{kind,pass:view.startsWith('pass-')},{timeout:220000});
  await p.evaluate(async ({k,exact})=>{
   const [rd,hu]=await Promise.all([import('/'+k+'/road-surface.mjs'),import('/'+k+'/humus-floor.mjs')]);
   const [face,meadow]=await Promise.all([import('/'+k+'/headwall-photo.mjs'),import('/'+k+'/meadow-floor.mjs')]);
   globalThis.__surveyAssetsReady=()=>rd.roadPhotoState()==='ready'&&hu.humusState()==='ready'&&(!exact||hu.__headwallHumusApplied())&&face.headwallPhotoState()==='ready'&&meadow.meadowFloorState()==='ready'&&(k==='base'||face.headwallSurveyState()===(['fallback','feature-fallback','feature-context'].includes(k)?'fallback':'ready'));
   if(exact)globalThis.__surveyDescentActive=(await import('/'+k+'/descent-canopy.mjs')).descentActive;
  },{k:kind,exact});
  if(kind!=='base'){
   const enabled=await p.evaluate(async k=>(await import('/'+k+'/headwall-feature.mjs')).headwallSurveyEnabled,kind);
   assert.equal(enabled,!['feature-fallback','feature-context'].includes(kind),'feature decision must be shared before scene construction');
  }
  await p.waitForFunction(({view,kind,exact})=>{
   const d=document.querySelector('#game').dataset;
   if(!globalThis.__surveyAssetsReady()||!globalThis[kind==='feature-context'?'__featureSurveyTexturesReady':'__surveyTexturesReady']||d.qaShoreFloor!=='true'||
      ['shore','far-valley'].includes(view)&&!(Number(d.qaWoodlandShade)>0))return false;
   if(!exact)return true; // All preceding readiness predicates are historical; the equality proof below is additional.
   // The first worker result can predate asynchronously loaded descent
   // casters. Wait for the actual final revision and uploaded receiver field
   // rather than assuming a wall-clock delay finishes it.
   if(globalThis.__surveyDescentActive(+d.qaX,+d.qaZ)&&d.qaDescentCanopy!=='ready')return false;
   const w=globalThis.__headwallShadeState?.();
   if(!w||globalThis.__hwMaterialOrder!=='shore-humus-woodland')return false;
   if(['shore','far-valley'].includes(view)&&w.updates<=0)return false;
   if(w?.desired){
    if(w.failed||w.inFlight||!w.applied||!w.installed||w.applied.casterRevision!==w.casterRevision||
       w.applied.origin.some((x,i)=>x!==w.desired.origin[i])||w.applied.sun.some((x,i)=>x!==w.desired.sun[i]))return false;
   }
   return true;
  },{view,kind,exact},{timeout:200000});
  await p.waitForTimeout(1100);await p.evaluate(k=>globalThis[k==='feature-context'?'__featureSurveySnap':'__surveySnap']=true,kind);
  await p.waitForFunction(k=>!!globalThis[k==='feature-context'?'__featureSurveyFrame':'__surveyFrame'],kind,{timeout:200000});
  const f=await p.evaluate(k=>globalThis[k==='feature-context'?'__featureSurveyFrame':'__surveyFrame'],kind);
  assert.deepEqual(errors,[]);assert.deepEqual(f.size,[W,H]);assert.equal(f.alpha,255);
  assert.equal(f.meshTris,34816);assert.ok(f.native,'native WebGL2 required');
  assert.equal(f.groundPbr.material,'natural:forest_ground_04');assert.ok(f.groundPbr.textures.every(([width,height])=>width>0&&height>0),'actual terrain PBR textures must be decoded');
  if(view.startsWith('pass-')){assert.equal(f.assetState.qaPassGroundActive,'true');assert.ok(f.groundPbr.meshVertices>66049,'capture the active joined-detail terrain, not transient coarse geometry');}
  const {raw,png,...meta}=f;console.log('Captured',kind,view,meta.draws,meta.tris,meta.survey,meta.hour);
  if(out){await writeFile(resolve(out,kind+'-'+view+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,kind+'-'+view+'.json'),JSON.stringify(meta,null,2));}
  return {p,meta,raw:Buffer.from(raw,'base64')};
}
async function capture(kind,view){
 exactBase=kind==='base'&&exactCapture(kind,view);
 const browser=exe?await pw.chromium.launch({executablePath:exe,env:{...process.env,LD_LIBRARY_PATH:dirname(exe)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage','--renderer-process-limit=1','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
 try{
  const p=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1}),errors=[];
  if(exactBase)await p.addInitScript(()=>{
   // Record the actual driver input before Three detaches/deletes shaders.
   // The identical shader source may get a fresh linked object for a
   // different ShaderMaterial ID; compare the entire source, not that ID.
   const original=WebGL2RenderingContext.prototype.shaderSource;
   globalThis.__headwallShaderSources=new WeakMap();
   WebGL2RenderingContext.prototype.shaderSource=function(shader,source){
    globalThis.__headwallShaderSources.set(shader,source);return original.call(this,shader,source);
   };
  });
  await p.route('**/moving-sky.mjs',r=>r.abort()); // exact historical sky and reflected horizon before the optional cloud upgrade
  await p.route('**/woodland-botany.mjs',r=>r.abort()); // isolate the later optional botanical replacement
  await p.route('**/terrain-specializer.mjs',r=>r.abort());await p.route('**/east-pass-apron.mjs',r=>r.abort());await p.route('**/old-growth.mjs',r=>r.abort());await p.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
  p.on('pageerror',e=>{errors.push(e.message);console.error('native page error',e.message);});p.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|context lost|gl_invalid/i.test(m.text()))errors.push(m.text())});
  await p.goto(url+'/'+kind+'/?qa=1&view='+view+'&graphics=balanced&worldTime=14',{waitUntil:'domcontentloaded',timeout:120000});
  return {...await initializedCapture(p,kind,view,errors),browser,errors};
 }catch(e){await browser.close();throw e;}
}
async function sameProgramFallback(baseFrame,view){
 const p=baseFrame.p;
 const seatReceiptStart=headwallRoadSeatReceipts.length;
 const reference=await p.evaluate(()=>{
  const r=globalThis.__headwallNative.render,gl=r.getContext(),programs=new Map(),shaderClasses=new Map();
  globalThis.__headwallRead=(data)=>{
   if(data.render!==r||data.T.Vector3!==globalThis.__headwallNative.T.Vector3)throw Error('shared native renderer and identical Three namespace required');
   const ids=[],sources=[],drawNames=[],drawKeys=[],hooks=[];
   data.scene.traverseVisible(o=>{if(!o.isMesh)return;const old=o.onAfterRender;hooks.push([o,old]);o.onAfterRender=function(...args){old.apply(this,args);const material=args[4],linked=r.properties.get(material).currentProgram,program=linked?.program;if(!program)throw Error('unlinked native program');
     if(!programs.has(program)){
      const vs=globalThis.__headwallShaderSources.get(linked.vertexShader),fs=globalThis.__headwallShaderSources.get(linked.fragmentShader);
      if(!vs||!fs)throw Error('actual linked shader source missing');
      const full=vs+'\n---FRAGMENT---\n'+fs;
      if(!shaderClasses.has(full))shaderClasses.set(full,shaderClasses.size);
      programs.set(program,{id:programs.size,source:shaderClasses.get(full)});
     }
     const entry=programs.get(program),g=args[3],group=args[5];
     ids.push(entry.id);sources.push(entry.source);drawNames.push(this.name+'/'+material.name);
     drawKeys.push(JSON.stringify([this.name,material.name,g.attributes.position.count,g.index?.count??null,this.isInstancedMesh?this.count:1,group?.start??null,group?.count??null,group?.materialIndex??null]));};});
   gl.finish();r.render(data.scene,data.cam);gl.finish();
   const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   for(const [o,old]of hooks)o.onAfterRender=old;
   let alpha=255;for(let i=3;i<pixels.length;i+=4)alpha=Math.min(alpha,pixels[i]);
   return {pixels,ids,sources,drawNames,drawKeys,draws:r.info.render.calls,tris:r.info.render.triangles,alpha,png:r.domElement.toDataURL()};
  };
  globalThis.__headwallStable=(data)=>{
   globalThis.__headwallRead(data);
   const a=globalThis.__headwallRead(data),b=globalThis.__headwallRead(data);
   if(a.pixels.some((v,i)=>v!==b.pixels[i]))throw Error('unstable native repeated readback of one settled scene');
   if(a.ids.some((v,i)=>v!==b.ids[i])||a.ids.length!==b.ids.length||a.sources.some((v,i)=>v!==b.sources[i])||a.drawKeys.some((v,i)=>v!==b.drawKeys[i]))throw Error('linked programs changed while scene was paused');
   let raw='';for(let i=0;i<a.pixels.length;i+=16384)raw+=String.fromCharCode(...a.pixels.subarray(i,i+16384));
   delete a.pixels;return {...a,raw:btoa(raw)};
  };
  const proof=globalThis.__headwallStable(globalThis.__headwallNative);
  // Retain this native renderer and its linked material programs, but free
  // the finished v50 scene before loading the independent fallback world.
  // This avoids holding two huge WebGL worlds in memory simultaneously.
  globalThis.__headwallNative.release();
  globalThis.__headwallShadeState=null;globalThis.__hwMaterialOrder=null;
  return proof;
 });
 // Execute the actual second production game module in this same document.
 // The fixed QA URL supplies the exact same pose/hour; old game is paused.
 // Its test-server route uses the retained renderer and exact Three module.
 await p.evaluate(()=>{globalThis.__featureLoadError=null;import('/feature-context/game.mjs').catch(e=>{globalThis.__featureLoadError=String(e);});});
 await p.waitForFunction(()=>globalThis.__featureLoadError||globalThis.__featureSurveyState==='ready',undefined,{timeout:220000});
 assert.equal(await p.evaluate(()=>globalThis.__featureLoadError),null);
 const fallback=await initializedCapture(p,'feature-context',view,baseFrame.errors);
 assert.deepEqual(headwallRoadSeatReceipts.slice(seatReceiptStart),[{fixture:'headwall-v50-exact',path:'road-tyre-seat.mjs',status:404}],'actual optional later road-seat module HTTP 404 in the exact shared program comparison');
 const B=baseFrame.meta,F=fallback.meta;
 for(const k of ['camera','rot','hour','mode','first','ground','size','renderer','meshTris','tris','draws','alpha'])assert.deepEqual(F[k],B[k],k);
 const shade=x=>x&&{casterRevision:x.casterRevision,applied:x.applied,strength:x.strength,pixels:x.pixels};
 assert.deepEqual(shade(F.shadeState),shade(B.shadeState),'identical actual final canopy receiver field');
 assert.equal(B.materialOrder,'shore-humus-woodland');assert.equal(F.materialOrder,B.materialOrder,'same real material hook arrival order');
 const trial=await p.evaluate(()=>globalThis.__headwallStable(globalThis.__headwallFeatureNative));
 for(const q of [reference,trial]){assert.equal(q.alpha,255);assert.equal(q.draws,B.draws);assert.equal(q.tris,B.tris);assert.equal(q.drawKeys.length,q.draws);}
 // Three sorts opaque draws by asynchronous material IDs. Compare every
 // actual draw's full source class and mesh identity with multiplicity,
 // rather than requiring incidental opaque material-ID ordering, which
 // can differ even when all native framebuffer bytes are identical.
 const signatures=(q,programs=false)=>q.drawKeys.map((k,i)=>JSON.stringify(programs?[k,q.sources[i],q.ids[i]]:[k,q.sources[i]]));
 assert.deepEqual(signatures(trial).sort(),signatures(reference).sort(),'identical native draw/source signatures and exact multiplicities');
 const available=new Map;for(const k of signatures(reference,true))available.set(k,(available.get(k)??0)+1);
 let reused=0;for(const k of signatures(trial,true)){if((available.get(k)??0)>0){reused++;available.set(k,available.get(k)-1);}}
 console.log('Same driver GLSL strings for all',reference.ids.length,'draws; identical linked program objects',reused);
 assert.deepEqual(Buffer.from(trial.raw,'base64'),Buffer.from(reference.raw,'base64'),'missing production headwall module must restore exact v50 native RGBA including both reflected horizons');
 if(out){
  await writeFile(resolve(out,'same-program-base-'+view+'.png'),Buffer.from(reference.png.split(',')[1],'base64'));
  await writeFile(resolve(out,'same-program-feature-fallback-'+view+'.png'),Buffer.from(trial.png.split(',')[1],'base64'));
  await writeFile(resolve(out,'same-program-'+view+'.json'),JSON.stringify({base:B,fallback:F,programs:reference.ids,fallbackPrograms:trial.ids,exactShaderSourceClasses:reference.sources,fallbackShaderSourceClasses:trial.sources,baseDrawKeys:reference.drawKeys,fallbackDrawKeys:trial.drawKeys,linkedObjectsReused:reused,draws:reference.draws,tris:reference.tris,alpha:reference.alpha,equal:true},null,2));
 }
 console.log('Missing headwall module restores exact immutable v50 native frame, one retained WebGL program context, '+view);
}
function compare(a,b,view){
 const A=a.meta,B=b.meta;
 for(const k of ['camera','rot','hour','mode','first','ground','size','renderer'])assert.deepEqual(A[k],B[k],k);
 assert.equal(A.meshTris,B.meshTris,'outer survey must remain intact');
 assert.ok(B.tris<=A.tris+7000,'geometry budget must stay effectively unchanged');
 assert.ok(B.draws<=A.draws+2,'no additional rock draw');
 let upper=0,lower=0,all=0;
 // gl.readPixels starts at the BOTTOM row.
 for(let i=0;i<a.raw.length;i+=4){
  const d=Math.max(...[0,1,2].map(k=>Math.abs(a.raw[i+k]-b.raw[i+k])));
  if(d>3){all++;if(Math.floor(i/(4*W))>H*.40)upper++;if(Math.floor(i/(4*W))<H*.18)lower++;}
 }
 if(['bay-east','shore','dusk'].includes(view))assert.ok(upper>12000,'new cliff must visibly change the actual high rock surface');
 if(view==='bay-north'||view==='bay-east'||view==='shore'||view.startsWith('pass-'))assert.ok(lower<750,'unrelated road/forest floor was altered');
 const m={view,upper,lower,all,baseTriangles:A.tris,newTriangles:B.tris,baseDraws:A.draws,newDraws:B.draws};console.log('Native RGB differences',m);return m;
}
async function time(a,b,view){
 const raw={view,method:'Two independent paused native contexts from exact pinned v50 and current production source, fixed 960x540 Balanced pose, gl.finish before/after + one-pixel readback, alternating ABBA/BAAB; CPU software renderer, not end-user FPS',base:[],new:[],cpuMs:{base:[],new:[]},blocks:[]};
 const sample=k=>(k==='base'?a:b).p.evaluate(()=>globalThis.__surveySample());
 for(let i=0;i<3;i++)for(const k of ['base','new'])await sample(k);
 for(let i=0;i<blockCount;i++){
  const block={base:[],new:[],cpuMs:{base:[],new:[]}};
  for(const k of i%2?['new','base','base','new']:['base','new','new','base']){
   const c0=await clockCPU(),v=await sample(k),c1=await clockCPU(),cpu=c0===null?null:c1-c0;
   raw[k].push(v);block[k].push(v);raw.cpuMs[k].push(cpu);block.cpuMs[k].push(cpu);
  }
  raw.blocks.push(block);console.log('paired block',view,i+1,block);
  if(out)await writeFile(resolve(out,'timing-'+view+'.json'),JSON.stringify(raw,null,2));
 }
}

try{
 if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',base],{timeout:45000});
 assert.equal(execFileSync('git',['rev-parse',base+'^{tree}'],{encoding:'utf8'}).trim(),tree);
 // Both checked releases ship the identical Three.js vendor bytes.
 const blob=rev=>execFileSync('git',['rev-parse',rev+':dist/vendor/three.module.min.js'],{encoding:'utf8'}).trim();
 assert.equal(blob(base),blob('HEAD'),'shared native vendor module must be byte-identical');
 temp=await mkdtemp(resolve(tmpdir(),'wm-headwall-'));execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',base,'dist'],{maxBuffer:32*1024*1024})});
 if(out)await mkdir(out,{recursive:true});
 server=createServer(async(q,r)=>{try{
  const [,k,...parts]=new URL(q.url,'http://localhost').pathname.split('/');assert.ok(['base','new','fallback','feature-fallback','feature-context'].includes(k));
  const name=parts.join('/')||'index.html',dir=k==='base'?resolve(temp,'dist'):root,path=resolve(dir,name);assert.ok(path.startsWith(dir+sep));
  if(k==='feature-context'&&replyHistoricalRoadSeat(r,name,'headwall-v50-exact',receipt=>{
   headwallRoadSeatReceipts.push(receipt);console.log('Historical exact headwall module receipt',JSON.stringify(receipt));
  }))return;
  if(name==='vehicle-hero.mjs'){r.statusCode=404;r.end();return;} // isolate later car upgrade
  // The pinned mountain comparison predates Pedon; test its real module fallback.
  // This historical pinned comparison predates all three optional v63 visual layers.
  if(['stand-strata.mjs','crown-breeze.mjs','forest-relics.mjs'].includes(name)){r.statusCode=404;r.end();return;}
  if(name==='pedon-floor.mjs'){r.statusCode=404;r.end();return;}
  // Historical v50 → v51 native image and program equality contract.
  // The unrelated later spur uses its genuine optional-module fallback here;
  // its enabled integration is exercised independently in massif-stone-qa.
  if(name==='massif-stone.mjs'){r.statusCode=404;r.end();return;}
  if(['feature-fallback','feature-context'].includes(k)&&name==='headwall-survey.mjs'){r.statusCode=404;r.end();return;}
  if(k==='fallback'&&name==='media/headwall-survey/facets.webp'){r.statusCode=404;r.end();return;}
  let data=await readFile(path);
  if(k==='feature-context'&&name==='vendor/three.module.min.js')data=sharedThree;
  if(exactRoute(k)&&name==='humus-floor.mjs'){
   // The two real shader hooks also race the actual shoulder + shore
   // material installation. Wait for those existing, required patches,
   // THEN invoke the original humus hook with the decoded array textures.
   // This sets a deterministic legal completion ordering in the fixture,
   // rather than rewriting or comparing a normalized GLSL string.
   const q=String(data),legacy="pending.then(pair=>{if(pair)useHumusShader(material,...pair);});",
    extended="pending.then(pair=>{if(pair)useHumusShader(material,...pair,enhance);});";
   // Retain each actual release's hook arguments; the later optional
   // specialist is independently blocked for this historical comparison.
   const forms=[legacy,extended].filter(mark=>q.includes(mark));assert.equal(forms.length,1);
   const marker=forms[0];assert.equal(q.split(marker).length,2);
   const call=marker===legacy?"useHumusShader(material,...pair);":"useHumusShader(material,...pair,enhance);";
   const apply="pending.then(async pair=>{if(!pair)return;const limit=performance.now()+180000;"+
    "while(!material.customProgramCacheKey.call(material).includes(':shore-mineral-photo-v1')){if(performance.now()>limit)throw Error('Historical shore material not installed');await new Promise(r=>setTimeout(r,16));}"+
    call+"__hwHumusApplied++;});";
   data="let __hwHumusApplied=0;export const __headwallHumusApplied=()=>__hwHumusApplied>0;\n"+q.replace(marker,apply);
  }
  if(exactRoute(k)&&name==='woodland-shade.mjs'){
   // Test-server readiness/receiver byte digest. The actual production
   // shader hooks, worker, messages and numerical values remain unchanged.
   const q=String(data),marker=' return {addCasters(extra)';assert.ok(q.includes(marker));
   // Both releases wrap the same ground shaders as the shore, humus arrays
   // and first woodland worker result arrive. Independent cold starts could
   // install them in opposite order: the compiled GLSL differed only in
   // independent wmHumColor/wmHumSurface declarations and two sampler
   // helpers, but that changed driver program/sampler layout. Preserve
   // both real effects and their inputs: wait for the real atlas/hooks in
   // this test fixture, then let the actual receiver module/worker run.
   // No shader text, material values or texture bytes are normalized.
   const order="import {humusState as __hwHumusState,__headwallHumusApplied} from './humus-floor.mjs';\n"+
    "const __hwLimit=performance.now()+180000;while(__hwHumusState()!=='ready'||!__headwallHumusApplied()){if(__hwHumusState()==='fallback'||performance.now()>__hwLimit)throw Error('Historical humus atlas unavailable');await new Promise(r=>setTimeout(r,16));}\n"+
    "await new Promise(r=>setTimeout(r,0));globalThis.__hwMaterialOrder='shore-humus-woodland';\n";
   data=order+q.replace(marker,' globalThis.__headwallShadeState=()=>{let h=2166136261;for(const x of pixels)h=Math.imul(h^x,16777619);return {updates,casterRevision,desired,applied,inFlight,failed,installed,strength:strength.value,pixels:(h>>>0).toString(16)};};\n'+marker);
  }

  if(name==='game.mjs'){let s=String(data);if(k==='feature-context'){const mark="render=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:renderQualityModule&&!qa?'high-performance':'low-power'});";assert.ok(s.includes(mark));s=s.replace(mark,"render=globalThis.__headwallNative.render;");}assert.equal(s.split('render.render(scene,cam)').length,2);assert.ok(s.includes('function frame(ts){requestAnimationFrame(frame);'));data=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(globalThis.__surveyPaused)return;requestAnimationFrame(frame);').replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('valleyAir.install(scene);','valleyAir.install(scene);globalThis.__surveyAir=valleyAir;').replace('render.render(scene,cam)',instrument);if(k==='feature-context')data=data.replaceAll('globalThis.__survey','globalThis.__featureSurvey').replace('globalThis.__headwallNative={','globalThis.__headwallFeatureNative={').replace('globalThis.__headwallNative.scene=null;globalThis.__headwallNative.cam=null;','globalThis.__headwallFeatureNative.scene=null;globalThis.__headwallFeatureNative.cam=null;');}
  r.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp'})[extname(path)]??'application/octet-stream');r.end(data);
 }catch{r.statusCode=404;r.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;
 const views=process.argv.slice(2);for(const view of views.length?views:['bay-east','shore','dusk','pass-293','pass-feedback']){
  const frames={};try{
   for(const kind of side?[side]:['base','new']){
    frames[kind]=await capture(kind,view);
    if(kind==='base'&&exactCapture(kind,view))await sameProgramFallback(frames[kind],view);
    if(!profile)await frames[kind].browser.close();
   }
   if(!side&&view==='bay-east'&&!profile){
    frames.fallback=await capture('fallback',view);
    assert.deepEqual(frames.fallback.meta.camera,frames.new.meta.camera);
    assert.equal(frames.fallback.meta.tris,frames.new.meta.tris);
    // Missing optional photographic facets must keep real height/trees,
    // geometry, camera and opaque world. Only rock shading may fall back.
    assert.notDeepEqual(frames.fallback.raw,frames.new.raw);
    let lower=0;for(let i=0;i<W*H*.18*4;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(frames.fallback.raw[i+k]-frames.new.raw[i+k])))>3)lower++;
    assert.ok(lower<700,'texture failure changed the foreground');
    console.log('Missing facets restore fallback material, keep the same height and geometry');
   }
   if(!side){const metrics=compare(frames.base,frames.new,view);if(out)await writeFile(resolve(out,'delta-'+view+'.json'),JSON.stringify(metrics));if(profile)await time(frames.base,frames.new,view);}
  }finally{for(const f of Object.values(frames))await f.browser.close();}
 }
}finally{if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true});}
