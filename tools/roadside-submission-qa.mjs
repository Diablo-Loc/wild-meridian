// Hosted actual game. Same resident scene ABBA so streamed sky, grass, wind,
// textures, frames and shared depth buffer are not confused with the culler.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {buildGateBridge,instrumentFixedSource} from './integrated-v62-gate.mjs';
import {stagePassFlora,settleTextureProfile,textureProfileProbe} from './settled-pass-flora.mjs';
import {createApronSchedule,stageApronOrder,verifyApronSchedule} from './apron-native-order.mjs';
import {observeWoodlandShade,settleWoodlandShade} from './settled-woodland-shade.mjs';
import {requireExactGrass} from './v65-native-pairs.mjs';
import {verifyLiteralRoute} from './literal-route-controls.mjs';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const cap=Number(process.env.WM_ROADSIDE_CAP??16),out=resolve(process.env.WM_ROADSIDE_OUT??'.qa/roadside'),dist=resolve('dist');
assert.ok([16,32].includes(cap));
const bridge=buildGateBridge(await readFile(new URL('./terrain-compatibility-qa.mjs',import.meta.url),'utf8'),textureProfileProbe)+`
window.__wmRoadsideSetup=()=>{
 const g=scene.children.filter(m=>m.isInstancedMesh&&m.name==='Roadside grass');
 return {module:!!roadsideSubmissionModule,rows:g.reduce((n,m)=>n+m.count,0),batches:g.length,shadowCasters:g.filter(m=>m.castShadow).length};
};
window.__wmRoadsideMake=()=>{if(!roadsideSubmissionModule)throw Error('not loaded');return roadsideSubmissionModule.createRoadsideSubmission(scene);};
window.__wmApronOrder=()=>{const count=stats?.swardCounts;return {ground:!!stats?.passGroundActive,sward:stats?.swardState,tree:stats?.eastApronTreeState,plant:stats?.eastApronPlantState,established:count?.established?.groups??0,rooted:count?.rooted??0,preparation:count?.preparation??null};};
window.__wmRoadReady=()=>({coat:heroVehicle?.coachwork,air:!!scene.userData.layeredAerial,native:window.__wmPhysicalCap,cap:render.getContext().getParameter(render.getContext().MAX_TEXTURE_IMAGE_UNITS)});
const wmRoadRows=()=>scene.children.filter(m=>m.isInstancedMesh&&m.name==='Roadside grass').map(m=>[m,m.instanceMatrix,m.instanceColor,m.count,m.visible,m.instanceMatrix.version,m.instanceColor.version]);
const wmRoadSame=(a,b)=>a.length===b.length&&a.every((r,i)=>r.every((x,j)=>x===b[i][j]));
window.__wmRoadsidePose=([x,z,yaw,h,pp])=>{if(x===null){const l=lakeWalk()[0];x=l.x;z=l.z;}
 window.__wmJoinPose([x,z,yaw,h,pp]);
 qualityControl?.update(x,cam.position.y,z,performance.now()/1000);
 heroVehicle.update({x:car.x,z:car.z,speed,turn:0,dt:0,hour,mist,distance:Math.hypot(cam.position.x-car.x,cam.position.z-car.z),cockpit:mode==='drive'&&first&&heroVehicle.ready,chase:mode==='drive'&&!first});
};
window.__wmRoadsideProof=()=>{
 const c=window.__wmRoadsideCull??=window.__wmRoadsideMake(),gl=render.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,source=wmRoadRows();
 const baseClock=worldClock(),motion=motionClock(),view=[...cam.position.toArray(),...cam.quaternion.toArray(),...cam.projectionMatrix.elements,hour,baseClock,motion];
 const bytes=(b)=>{let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s);};
 const draw=active=>{let m;try{if(active)m=c.begin(cam,{measure:true});stats.terrainBefore?.(cam);render.render(scene,cam);return {m,draw:render.info.render.calls,tris:render.info.render.triangles};}finally{c.end();stats.terrainAfter?.();if(!wmRoadSame(source,wmRoadRows()))throw Error('source grass changed outside render');}};
 const native=active=>{const data=draw(active);gl.finish();const rgba=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,rgba);return {...data,rgba:bytes(rgba),png:canvas.toDataURL('image/png')};};
 // Warm same resident shaders and existing asynchronous sampler chains, then
 // capture both directions, with no frame-loop advancement between reads.
 draw(false);draw(true);const frames=[native(false),native(true),native(true),native(false)];
 const p=source.map(r=>render.properties.get(r[0].material).currentProgram?.program).find(Boolean);
 const mats=p?[{linked:gl.getProgramParameter(p,gl.LINK_STATUS),m:source[0][0].material.name,samplers:Array.from({length:gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(p,i)).filter(u=>[gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW].includes(u.type)).reduce((n,u)=>n+u.size,0),wind:gl.getAttachedShaders(p).filter(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.VERTEX_SHADER).some(s=>gl.getShaderSource(s).includes('wmFloraWind'))}]:[];
 // Inspect the actual WebGL depth attachment in a separate single-sample
 // target. False colors are only used to pack its real depth bytes, never
 // shown as beauty. Same geometry/material instances, same camera/aspect.
 const w=320,h=180,target=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)}),viewDepth=new T.WebGLRenderTarget(w,h,{depthBuffer:false}),sc=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{d:{value:target.depthTexture}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'#include <packing>\\nuniform sampler2D d;varying vec2 u;void main(){float v=texture2D(d,u).r;gl_FragColor=v>=1.?vec4(255.,255.,255.,255.)/255.:packDepthToRGBA(v);}',depthTest:false,depthWrite:false}));
 quad.frustumCulled=false;sc.add(quad);const vc=new T.Camera(),previous=render.getRenderTarget();
 let depth;try{depth=[false,true].map(active=>{
  render.setRenderTarget(target);draw(active);render.setRenderTarget(viewDepth);render.render(sc,vc);
  const q=new Uint8Array(4*w*h);render.readRenderTargetPixels(viewDepth,0,0,w,h,q);let covered=0;for(let i=0;i<q.length;i+=4)covered+=+(q[i]!==255||q[i+1]!==255||q[i+2]!==255||q[i+3]!==255);return {bytes:bytes(q),covered};});
 }finally{render.setRenderTarget(previous);viewDepth.dispose();target.dispose();quad.geometry.dispose();quad.material.dispose();}
 return {W,H,frames,depth,mats,view,shadow:!!qualityControl?.state.shadow,profile:qualityControl?.state.profile??null,scene:window.__wmRoadsideSetup(),depthWidth:w,depthHeight:h};
};`;
let browser,offline=false,literal=false,receipts=[],serverErrors=[],order;
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.webp':'image/webp','.css':'text/css','.png':'image/png','.bin':'application/octet-stream'};
const server=createServer(async(req,res)=>{const list=receipts,u=new URL(req.url,'http://localhost'),path=u.pathname,f=resolve(dist,'.'+(path==='/'?'/index.html':path)),record=status=>res.once('finish',()=>list.push([path,status]));
 try{if(!f.startsWith(dist+sep))throw Error('outside dist');
  if(!literal&&path==='/sward-worker.mjs')await order.requestWorker();
  if(offline&&path==='/roadside-submission.mjs'){record(404);res.writeHead(404);res.end('optional optimization absent');return;}
  const bytes=await readFile(f);record(200);res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});res.end(literal?bytes:path==='/woodland-shade.mjs'?observeWoodlandShade(String(bytes)):instrumentFixedSource(path,bytes,bridge));
 }catch(e){if(e.code!=='ENOENT')serverErrors.push(String(e));record(404);res.writeHead(404);res.end();}});
const sha=b=>createHash('sha256').update(b).digest('hex'),path='/roadside-submission.mjs',report={cap,images:{},literal:{},receipts:{},anchorOrder:{}};
const poses={forest293:[-609.1,635,293,6.5,-.23],forest311:[-609.1,635,311,6+26/60,-.10],road003:[-604,635,3,6.35,.03],east114:[-606,635,114,6.35,.032],ground249:[-609.1,635,249,6+20/60,-.72],lake:[null,0,84,6.7,-.02]};
const nativeCap=async page=>page.addInitScript(n=>{const p=WebGL2RenderingContext.prototype,get=p.getParameter;p.getParameter=function(k){const v=get.call(this,k);if(k===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=v;return n===16?Math.min(n,v):v;}if(n===16&&k===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(32,v);return v;};},cap);
async function renderVariant(profile,set){
 order=createApronSchedule('candidate');receipts=[];
 const page=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1}),errors=[];
 try{page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|too many|validate_status|invalid_operation/i.test(m.text()))errors.push(m.text());});
 await nativeCap(page);const settle=await stagePassFlora(page);await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics='+profile+'&view='+(profile==='high'?'pass-forest':'pass-ground-feedback')+'&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});await stageApronOrder(page,order);await settle();
 await page.waitForFunction(({cap,profile})=>{const s=window.__wmJoinReady?.();return !!window.__wmRoadsideSetup?.()?.module&&s?.renderer==='webgl'&&s.drawn==='webgl'&&s.ground&&s.humus==='ready'&&s.near==='ready'&&s.middle==='ready'&&s.growth==='ready'&&s.bough==='ready'&&s.stand?.pine==='ready'&&s.pines&&s.hero==='ready'&&s.sward==='ready'&&s.tree==='ready'&&s.plant==='ready'&&s.sky==='ready'&&s.d?.scan===(cap===16?'ready':'full')&&(profile!=='high'||document.querySelector('#game')?.dataset.qaLocalShadow==='true');},{cap,profile},{timeout:150000});
 await page.waitForFunction(n=>{const a=window.__wmRoadReady();return a.coat==='ready'&&a.air&&a.native>=32&&a.cap===n;},cap,{timeout:90000});
 await settleTextureProfile(page);await page.evaluate(()=>window.__wmRoadsidePose([-609.1,635,293,12,-.23]));await settleWoodlandShade(page,{installed:true});await settleTextureProfile(page);
 await page.evaluate(()=>window.__wmFreeze());await page.waitForFunction(()=>window.__wmStopped===true);
 const source=await page.evaluate(()=>window.__wmRoadsideSetup());assert.ok(source.module&&source.rows>4400&&source.batches===12);assert.equal(source.shadowCasters,0);
 for(const [name,pose] of Object.entries(set)){
  await page.evaluate(where=>window.__wmRoadsidePose(where),pose);const shade=await settleWoodlandShade(page,{installed:true});await page.evaluate(where=>window.__wmRoadsidePose(where),pose);const r=await page.evaluate(()=>window.__wmRoadsideProof()),bytes=r.frames.map(f=>Buffer.from(f.rgba,'base64')),depth=r.depth.map(d=>Buffer.from(d.bytes,'base64')),tag=profile+'-'+name;
  for(const [j,k] of [[0,'before'],[1,'after']]){await writeFile(resolve(out,tag+'-'+k+'.png'),Buffer.from(r.frames[j].png.split(',')[1],'base64'));await writeFile(resolve(out,tag+'-'+k+'.rgba.gz'),gzipSync(bytes[j]));await writeFile(resolve(out,tag+'-'+k+'.depth-rgba.gz'),gzipSync(depth[j]));}
  const mode=r.frames.map(({m,draw,tris})=>({m,draw,tris}));report.images[tag]={mode,shade,depthWidth:r.depthWidth,depthHeight:r.depthHeight,depth:r.depth.map(({covered},i)=>({covered,sha:sha(depth[i])})),cap,shadow:r.shadow,profile:r.profile,W:r.W,H:r.H,view:r.view,mats:r.mats,rgba:bytes.map(sha)};
  assert.ok(bytes.every(x=>x.length===r.W*r.H*4),tag);assert.ok(bytes.every(x=>x.equals(bytes[0])),tag+' native same-resident-scene ABBA color bytes');
  const colors=new Set();for(let i=0;i<bytes[0].length;i+=4){assert.equal(bytes[0][i+3],255,tag+' native framebuffer alpha');if(i%64===0)colors.add(bytes[0].readUInt32LE(i));}assert.ok(colors.size>35,tag+' actual non-uniform world');
  assert.ok(r.depth.every(d=>d.covered>500),tag+' actual depth coverage');assert.ok(depth[0].equals(depth[1]),tag+' actual native depth texture bytes');
  report.images[tag].distinct=requireExactGrass({rgba:bytes,depth,covered:r.depth.map(d=>d.covered),width:r.W,height:r.H,depthWidth:r.depthWidth,depthHeight:r.depthHeight});
  const [a,b]=mode;assert.equal(a.tris-b.tris,(b.m.baseInstances-b.m.submittedInstances)*21,tag+' native triangle delta from exact grass');
  assert.equal(a.draw-b.draw,b.m.baseDraws-b.m.submittedDraws,tag+' no additional draw');assert.equal(mode[2].m.repacked,0,tag+' fixed camera cached update');
  assert.ok(r.mats.length&&r.mats.every(m=>m.linked&&m.wind&&m.samplers<=cap),tag+' linked original grass wind and sampler budget');
  if(profile==='high')assert.equal(r.shadow,true,tag+' actual real shadow path');
 }
 report.anchorOrder[profile]=verifyApronSchedule(order,receipts);assert.deepEqual(errors,[]);
 }finally{order.releaseWorker('teardown');await page.close();}
}
try{
 await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await pw.firefox.launch({headless:false});
 await renderVariant('balanced',poses);if(cap===32)await renderVariant('high',{forestShadow:[-609.1,635,311,12,-.10]});
 assert.ok(report.images['balanced-forest311'].mode[0].tris-report.images['balanced-forest311'].mode[1].tris>=20000,'substantial actual western draw reduction');
 const url='http://127.0.0.1:'+server.address().port+'/',release=(await readFile(resolve(dist,'index.html'),'utf8')).match(/data-release="([^"]+)"/)?.[1];assert.ok(release);
 literal=true;for(const mode of ['healthy','missing']){offline=mode==='missing';receipts=[];report.literal[mode]=await verifyLiteralRoute(browser,url,cap,release);
 const statuses=receipts.filter(([p])=>p===path).map(([,s])=>s);assert.ok(statuses.length>0&&statuses.every(s=>s===(offline?404:200)),'genuine optimization HTTP '+mode);report.receipts[mode]=statuses;}
 assert.deepEqual(serverErrors,[]);await writeFile(resolve(out,'roadside-measured.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){await writeFile(resolve(out,'roadside-partial.json'),JSON.stringify({...report,error:String(e)},null,2));throw e;}finally{await browser?.close();await new Promise(r=>server.close(r));}
