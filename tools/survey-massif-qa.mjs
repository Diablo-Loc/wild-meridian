// Actual route, opaque native framebuffer, exact preceding public tree. No
// images are distributed in Git; when requested they remain private QA files.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdir,mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,extname,resolve,sep} from 'node:path';
const base='67aff53bc4a0b73b5f91beb5966dc9c459d343dc',tree='0bd45f7a0bc631addc697fb60252a595e6725531';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),out=process.env.WM_MASSIF_OUT,exe=process.env.WM_CHROMIUM,W=960,H=540;
const profile=process.env.WM_MASSIF_PROFILE==='1',side=process.env.WM_MASSIF_SIDE,same=process.env.WM_MASSIF_CONTEXT==='1';
let temp,server,url;
const blockCount=Math.max(3,Math.min(12,Number(process.env.WM_MASSIF_BLOCKS)||6));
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
 if(!globalThis.__surveyWarm||globalThis.__surveySnap){
  render.render(scene,cam);globalThis.__surveyWarm=true;
  if(globalThis.__surveySnap){
   globalThis.__surveySnap=false;
   const gl=render.getContext(),bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
   gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   let alpha=255,raw='';for(let i=3;i<bytes.length;i+=4)alpha=Math.min(alpha,bytes[i]);
   for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
   globalThis.__surveyFrame={raw:btoa(raw),png:canvas.toDataURL(),alpha,size:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    draws:render.info.render.calls,tris:render.info.render.triangles,meshTris:ridge.geometry.index.count/3,
    camera:cam.position.toArray(),rot:cam.quaternion.toArray(),hour,mode,first,ground:game.dataset.qaGround,
    survey:globalThis.__surveyState,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)};
   const pixel=new Uint8Array(4);
   globalThis.__surveySample=()=>{const t=performance.now();render.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return performance.now()-t;};
   globalThis.__surveyContext=async()=>{
    // Swap only the far mesh resources and exact lake atlas on the same renderer,
    // keeping every other object, camera, texture, LOD and GPU context resident.
    // The old production modules are byte-identical to the pinned v48 tree.
    const [tri,water]=await Promise.all([import('./vendor/three.module.min.js'),import('./lake-horizon.mjs')]);
    const temporary=new tri.Scene(),old=scene.userData.__surveyOld;
    if(!old)throw Error('Missing same-order v48 reference');temporary.add(old);
    globalThis.__surveyAir.install(temporary);
    const u=scene.children.find(o=>o.material?.uniforms?.lakeSkyline).material.uniforms.lakeSkyline;
    const tex=u.value,b=tex.image,other=new tri.DataTexture(water.loadLakeHorizon(),b.width,b.height,tri.RGBAFormat,tri.UnsignedByteType);
    other.wrapS=tex.wrapS;other.wrapT=tex.wrapT;other.minFilter=tex.minFilter;other.magFilter=tex.magFilter;other.generateMipmaps=false;other.needsUpdate=true;
    const geo=ridge.geometry,mat=ridge.material;
    const visibility=new Map();
    globalThis.__surveyOnlyRidge=on=>{for(const o of scene.children){
     if(o===ridge||o.isLight)continue;
     if(on){visibility.set(o,o.visible);o.visible=false;}else if(visibility.has(o)){o.visible=visibility.get(o);visibility.delete(o);}
    }};
    globalThis.__surveySwap=k=>{ridge.geometry=k==='base'?old.geometry:geo;ridge.material=k==='base'?old.material:mat;u.value=k==='base'?other:tex;};
    globalThis.__surveyRecapture=k=>{__surveySwap(k);render.render(scene,cam);gl.finish();return canvas.toDataURL();};
    globalThis.__surveySameSample=k=>{__surveySwap(k);gl.finish();const t=performance.now();render.render(scene,cam);gl.finish();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return performance.now()-t;};
   };
   globalThis.__surveyPaused=true;
  }
 }`;
async function capture(kind,view){
 const browser=exe?await pw.chromium.launch({executablePath:exe,env:{...process.env,LD_LIBRARY_PATH:dirname(exe)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage','--renderer-process-limit=1','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
 try{
  const p=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1}),errors=[];
  await p.route('**/moving-sky.mjs',r=>r.abort()); // exact historical sky and reflected horizon before the optional cloud upgrade
  await p.route('**/woodland-botany.mjs',r=>r.abort()); // isolate the later optional botanical replacement
  await p.route('**/terrain-specializer.mjs',r=>r.abort());await p.route('**/east-pass-apron.mjs',r=>r.abort());await p.route('**/old-growth.mjs',r=>r.abort());await p.route('**/massif-stone.mjs',r=>r.abort()); // isolate the later optional terrain programs
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|context lost|gl_invalid/i.test(m.text()))errors.push(m.text())});
  await p.goto(url+'/'+kind+'/?qa=1&view='+view+'&graphics=balanced&worldTime=14',{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(({kind,pass})=>{
   const d=document.querySelector('#game')?.dataset;
   return d?.drawn==='webgl'&&d.qaPassSky==='ready'&&d.qaFarBoughs==='ready'&&d.qaShoulderBlend==='true'&&
    (!pass||d.qaMontaneState==='ready'&&d.qaLivingFlora==='ready'&&d.qaLivingFloraMiddleState==='ready')&&
    (kind==='new'?globalThis.__surveyState==='ready':globalThis.__surveyState==='legacy');
  },{kind,pass:view.startsWith('pass-')},{timeout:150000});
  await p.evaluate(async k=>{
   const [rd,hu]=await Promise.all([import('/'+k+'/road-surface.mjs'),import('/'+k+'/humus-floor.mjs')]);
   globalThis.__surveyAssetsReady=()=>rd.roadPhotoState()==='ready'&&hu.humusState()==='ready';
  },kind);
  await p.waitForFunction(()=>globalThis.__surveyAssetsReady(),undefined,{timeout:60000});
  await p.waitForTimeout(1100);await p.evaluate(()=>globalThis.__surveySnap=true);
  await p.waitForFunction(()=>!!globalThis.__surveyFrame,undefined,{timeout:65000});
  const f=await p.evaluate(()=>globalThis.__surveyFrame);
  assert.deepEqual(errors,[]);assert.deepEqual(f.size,[W,H]);assert.equal(f.alpha,255);
  assert.equal(f.meshTris,kind==='new'?34816:40832);
  const {raw,png,...meta}=f;console.log('Captured',kind,view,meta.draws,meta.tris,meta.survey,meta.hour);
  if(out){await writeFile(resolve(out,kind+'-'+view+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,kind+'-'+view+'.json'),JSON.stringify(meta,null,2));}
  return {p,browser,meta,raw:Buffer.from(raw,'base64')};
 }catch(e){await browser.close();throw e;}
}
function compare(a,b,view){
 const A=a.meta,B=b.meta;
 for(const k of ['camera','rot','hour','mode','first','ground','draws','size','renderer'])assert.deepEqual(A[k],B[k],k);
 assert.equal(A.tris-B.tris,6016,'only outer scenery triangle budget may change');
 let upper=0,lower=0,all=0;
 // gl.readPixels starts at the BOTTOM row.
 for(let i=0;i<a.raw.length;i+=4){
  const d=Math.max(...[0,1,2].map(k=>Math.abs(a.raw[i+k]-b.raw[i+k])));
  if(d>3){all++;if(Math.floor(i/(4*W))>H*.40)upper++;if(Math.floor(i/(4*W))<H*.18)lower++;}
 }
 if(view==='bay-north'||view==='bay-east')assert.ok(upper>3000,'not a visible massif improvement at the actual shore camera');
 if(view==='bay-north'||view==='bay-east'||view==='bay-west'||view.startsWith('pass-'))assert.ok(lower<750,'unrelated road/forest floor was altered');
 const m={view,upper,lower,all};console.log('Native RGB differences',m);return m;
}
async function time(a,b,view){
 const raw={view,method:'960x540 balanced, same native fixed pose; synchronized draw + one readback; software, not end-user FPS',base:[],new:[],blocks:[]};
 const sample=k=>(k==='base'?a:b).p.evaluate(()=>globalThis.__surveySample());
 for(let i=0;i<3;i++)for(const k of ['base','new'])await sample(k);
 for(let i=0;i<6;i++){
  const block={base:[],new:[]};
  for(const k of i%2?['new','base','base','new']:['base','new','new','base']){
   const v=await sample(k);raw[k].push(v);block[k].push(v);
  }
  raw.blocks.push(block);console.log('paired block',view,i+1,block);
  if(out)await writeFile(resolve(out,'timing-'+view+'.json'),JSON.stringify(raw,null,2));
 }
}
try{
 if(process.env.GITHUB_ACTIONS==='true')execFileSync('git',['fetch','--no-tags','--depth=1','origin',base],{timeout:45000});
 assert.equal(execFileSync('git',['rev-parse',base+'^{tree}'],{encoding:'utf8'}).trim(),tree);
 temp=await mkdtemp(resolve(tmpdir(),'wm-survey-'));execFileSync('tar',['-xf','-','-C',temp],{input:execFileSync('git',['archive',base,'dist'],{maxBuffer:32*1024*1024})});
 if(out)await mkdir(out,{recursive:true});
 server=createServer(async(q,r)=>{try{
  const [,k,...parts]=new URL(q.url,'http://localhost').pathname.split('/');assert.ok(['base','new','fallback'].includes(k));
  const name=parts.join('/')||'index.html',dir=k==='base'?resolve(temp,'dist'):root,path=resolve(dir,name);assert.ok(path.startsWith(dir+sep));
  if(name==='vehicle-hero.mjs'){r.statusCode=404;r.end();return;} // isolate later car upgrade
  // The pinned mountain comparison predates Pedon; test its real module fallback.
  // This historical pinned comparison predates all three optional v63 visual layers.
  if(['stand-strata.mjs','crown-breeze.mjs','forest-relics.mjs'].includes(name)){r.statusCode=404;r.end();return;}
  if(name==='pedon-floor.mjs'){r.statusCode=404;r.end();return;}
  if(name==='headwall-survey.mjs'){r.statusCode=404;r.end();return;} // isolate later optional inner mountains
  if(k==='fallback'&&name==='survey-massif.mjs'){r.statusCode=404;r.end();return;}
  let data=await readFile(path);
  if(same&&k==='new'&&name==='landscape.mjs'){
   const code=String(data),mark='if(survey){survey.addSurveyRidges(scene);}else{';
   assert.ok(code.includes(mark));
   // Reserve adjacent material IDs at the original creation point, so both
   // variants occupy the SAME Three.js opaque sort slot, before road/forest.
   data=code.replace(mark,"if(survey){const next=survey.addSurveyRidges(scene),tmp=new T.Scene(),old=addRidges(tmp);alpineRockModule.sculptAlpineRidges(old.geometry);alpineRockModule.applyAlpineRock(old.geometry,old.material,true);scene.userData.__surveyOld=old;}else{");
  }
  if(name==='game.mjs'){let s=String(data);assert.equal(s.split('render.render(scene,cam)').length,2);assert.ok(s.includes('function frame(ts){requestAnimationFrame(frame);'));data=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(globalThis.__surveyPaused)return;requestAnimationFrame(frame);').replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('valleyAir.install(scene);','valleyAir.install(scene);globalThis.__surveyAir=valleyAir;').replace('render.render(scene,cam)',instrument);}
  r.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp'})[extname(path)]??'application/octet-stream');r.end(data);
 }catch{r.statusCode=404;r.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;
 const views=process.argv.slice(2);for(const view of views.length?views:['bay-north','bay-east','bay-west','pass-293','pass-feedback','shore','dusk','stars']){
  const frames={};try{
   if(same){
    const f=frames.new=await capture('new',view);await f.p.evaluate(()=>globalThis.__surveyContext());
    for(const k of ['base','new']){
     const png=await f.p.evaluate(k=>globalThis.__surveyRecapture(k),k);
     if(out)await writeFile(resolve(out,'swap-'+k+'-'+view+'.png'),Buffer.from(png.split(',')[1],'base64'));
    }
    if(process.env.WM_MASSIF_PAIRS_ONLY==='1')continue;
    for(const isolated of view==='bay-east'?[false,true]:[false]){
     await f.p.evaluate(on=>globalThis.__surveyOnlyRidge(on),isolated);
     const raw={view,isolated,method:'ONE native context: exact old/new outer mesh material+geometry and corresponding lake data, alternating ABBA/BAAB, gl.finish then readback. NOT hardware FPS',base:[],new:[],cpuMs:{base:[],new:[]},blocks:[]};
     const sample=k=>f.p.evaluate(k=>globalThis.__surveySameSample(k),k);
     for(let n=0;n<3;n++)for(const k of ['base','new'])await sample(k);
     for(let n=0;n<(isolated?4:blockCount);n++){
      const block={base:[],new:[],cpuMs:{base:[],new:[]}};
      for(const k of n%2?['new','base','base','new']:['base','new','new','base']){
       const c0=await clockCPU(),v=await sample(k),c1=await clockCPU(),cpu=c0===null?null:c1-c0;
       block[k].push(v);raw[k].push(v);block.cpuMs[k].push(cpu);raw.cpuMs[k].push(cpu);
      }
      raw.blocks.push(block);
      if(out)await writeFile(resolve(out,(isolated?'isolated-':'same-context-')+view+'.json'),JSON.stringify(raw,null,2));
      console.log(isolated?'ridge only':'one context',view,n+1,block);
     }
    }continue;
   }
   for(const kind of side?[side]:['base','new']){
    frames[kind]=await capture(kind,view);if(!profile)await frames[kind].browser.close();
   }
   if(!side&&view==='bay-east'&&!profile){
    frames.fallback=await capture('fallback',view);
    assert.deepEqual(frames.fallback.raw,frames.base.raw,'missing optional survey must restore the exact v48 frame, including water');
    assert.deepEqual(frames.fallback.meta.camera,frames.base.meta.camera);assert.equal(frames.fallback.meta.tris,frames.base.meta.tris);
    console.log('Missing survey module restores exact immutable v48 native 960x540 RGBA and triangle count');
   }
   if(!side){const metrics=compare(frames.base,frames.new,view);if(out)await writeFile(resolve(out,'delta-'+view+'.json'),JSON.stringify(metrics));if(profile)await time(frames.base,frames.new,view);}
  }finally{for(const f of Object.values(frames))await f.browser.close();}
 }
}finally{if(server)await new Promise(r=>server.close(r));if(temp)await rm(temp,{recursive:true,force:true});}
