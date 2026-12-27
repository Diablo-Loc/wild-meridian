import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {resolve,sep,extname,dirname} from 'node:path';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {textureProfileProbe,stagePassFlora,settleTextureProfile} from './settled-pass-flora.mjs';
assert.ok(process.env.GITHUB_ACTIONS!=='true'||process.env.WM_EDGE_DEPTH==='1','hosted R3 gate requires native depth');
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),root=resolve('dist'),out=resolve(process.env.WM_EDGE_OUT??'forest-edge-review'),cap=Number(process.env.WM_EDGE_CAP??16);
const src=await readFile(new URL('./east-apron-qa.mjs',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const hook=')+11,src.indexOf('\nconst server=createServer'));
assert.ok(code.startsWith('`')&&code.endsWith('`;'));
const hook=Function('textureProfileProbe','return '+code)(textureProfileProbe);
const setPose=`
window.wmEdgeLoad=()=>({sward:stats?.swardState,bough:stats?.matureBoughState,growth:stats?.matureForestState,tree:stats?.eastApronTreeState,plant:stats?.eastApronPlantState,sky:scene?.userData.passSky,measured:!!scene?.userData.measuredSkyAir,humus:stats?.terrainStatus?.()?.humus,diag:stats?.terrainDiagnostics?.(),ground:stats?.passGroundActive,shoulder:stats?.shoulderBlendActive});
window.wmEdgePose=(yaw,station=null)=>{
 const x=station===null?p.x:roadX(station)-2,z=station===null?p.z:station;
 cam.position.set(x,walkerGround(x,z)+1.76,z);camera.x=x;camera.z=z;camera.y=cam.position.y;
 window.__wmPose(yaw,6.35,.032);
 stats.updateForest(x,z);stats.updateLivingFlora?.(x,z,14,1);stats.fir.update(x,z);
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();
};
`;
// Test-only observation of actual instanced matrices before the established culler compacts them.
const marker='const meshes=[...treeMeshes,...trunks,...plantMeshes.map(([,m])=>m)];';
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+sep))throw Error('missing');let b=await readFile(f);
 if(u.pathname==='/east-pass-apron.mjs'){const src=String(b);assert.equal(src.split(marker).length,2);
  b=src.replace(marker,marker+'\n const rows=m=>Array.from({length:m.count},(_,i)=>Array.from(m.instanceMatrix.array.subarray(i*16,i*16+16)));window.__wmActualApron={trees:treeMeshes.flatMap(rows),herbs:plantMeshes.flatMap(([,m])=>rows(m))};');}
 if(u.pathname==='/game.mjs')b=String(b).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){requestAnimationFrame(frame);if(window.wmEdgePause)return;').replace('render.render(scene,cam)','if(!window.wmEdgePrimed){render.render(scene,cam);window.wmEdgePrimed=true;}')+hook+setPose;
 res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(b);}catch(e){res.writeHead(404);res.end();}});
let browser;
try{
 await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const bin=process.env.WM_CHROMIUM;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 const results={},matrices={};for(const mode of ['base','new']){
  const p=await browser.newPage({viewport:{width:384,height:216},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.message);});p.on('console',m=>{if(m.type()==='error'&&/shader error|invalid_operation|too many|context lost/i.test(m.text()))errors.push(m.text());});
  const responses=[];p.on('response',r=>{if(new URL(r.url()).pathname==='/forest-edge-ecology.mjs')responses.push(r.status());});
  if(mode==='base')await p.route('**/forest-edge-ecology.mjs',r=>r.fulfill({status:404,body:''}));
  if(cap===16)await p.addInitScript(()=>{const P=WebGL2RenderingContext.prototype,k=P.getParameter;P.getParameter=function(v){if(v===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return k.call(this,v);};});
  const stage=await stagePassFlora(p);await p.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics=balanced&view=pass-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});console.log('loaded',mode);const tick=setInterval(()=>p.evaluate(()=>({state:document.querySelector('#game')?.dataset.renderer,ground:document.querySelector('#game')?.dataset.qaPassGroundActive,flora:document.querySelector('#game')?.dataset.qaLivingFlora,middle:document.querySelector('#game')?.dataset.qaLivingFloraMiddleState,stat:document.querySelector('#status')?.textContent,probe:!!window.wmEdgeLoad})).then(x=>console.log('loading',mode,x)).catch(()=>{}),12000);tick.unref();try{await stage();}finally{clearInterval(tick);}console.log('flora',mode);
  const readyTick=setInterval(()=>p.evaluate(()=>window.wmEdgeLoad?.()).then(v=>console.log('waiting',mode,v)).catch(()=>{}),10000);readyTick.unref();
  try{await p.waitForFunction(()=>{const s=window.wmEdgeLoad?.();return s?.tree==='ready'&&s.plant==='ready'&&s.sky==='ready'&&s.measured&&s.sward==='ready'&&s.bough==='ready'&&s.growth==='ready'&&s.humus==='ready'&&s.ground&&s.shoulder&&s.diag?.scan===(Number(s.diag.fragmentUnits)===16?'ready':'full');},null,{timeout:135000});console.log('assets',mode);await settleTextureProfile(p);}finally{clearInterval(readyTick);}
  console.log('materials',mode);const W=Number(process.env.WM_EDGE_WIDTH??640),H=Math.round(W*9/16);await p.setViewportSize({width:W,height:H});await p.waitForFunction(([W,H])=>{const c=document.querySelector('#world canvas');return c.width===W&&c.height===H;},[W,H],{timeout:15000});await p.evaluate(()=>window.wmEdgePause=true);
  assert.deepEqual(responses,[mode==='base'?404:200],'one genuine R3 module HTTP result');
  matrices[mode]=await p.evaluate(()=>window.__wmActualApron);assert.equal(matrices[mode].trees.length,69);assert.equal(matrices[mode].herbs.length,1230);
  await writeFile(resolve(out,mode+'-instance-matrices.json'),JSON.stringify(matrices[mode]));
  const views=[['114',114,null],['003',3,null],['265',265,null]];if(process.env.WM_EDGE_DESCENT==='1')views.push(['descent',125,610]);
  for(const [name,y,station] of views){
   const f=await p.evaluate(([yaw,station])=>{wmEdgePose(yaw,station);return __eaFrame();},[y,station]),tag=name+'-'+mode;
   await writeFile(resolve(out,tag+'.png'),Buffer.from(f.png.split(',')[1],'base64'));delete f.png;const rgba=Buffer.from(f.rgba,'base64');delete f.rgba;console.log('frame saved',tag,f.draws,f.tris);
   assert.ok(f.programs.every(x=>x.linked&&x.samplers<=cap)&&f.programs[0].field);
   assert.equal(f.state.diag.fragmentUnits,cap);assert.equal(f.state.diag.mode,cap===16?'compatible':'full');assert.equal(f.state.diag.scan,cap===16?'ready':'full');
   assert.equal(f.state.trees,69);assert.equal(f.state.herbs,1230);assert.ok(f.state.apronTris<39000);
   assert.ok(f.state.measuredSky&&f.programs.some(x=>x.pedon),'current independent v62 features are active in both R3 pages');
   for(let i=3;i<rgba.length;i+=4)assert.equal(rgba[i],255,'full actual framebuffer opacity');
   if(process.env.WM_EDGE_DEPTH==='1'){const q=await p.evaluate(()=>__wmShot());f.depth=q.depth;f.geometry=q.geometry;assert.ok(f.depth.oracleCovered>2000&&f.depth.missing===0&&f.depth.depthLeaks===0&&f.depth.alphaMin===255);}
   results[tag]={...f,rgba};await writeFile(resolve(out,tag+'.json'),JSON.stringify(f,null,2));console.log('checked',tag,f.draws,f.tris,f.depth?.oracleCovered,f.state.trees,f.state.herbs,f.programs.map(q=>q.samplers));
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 assert.notDeepEqual(matrices.base.trees,matrices.new.trees,'actual R3 tree instances differ from genuine 404');
 assert.deepEqual(matrices.base.herbs,matrices.new.herbs,'established herbs remain byte-exact despite new tree cohorts');
 for(const name of Object.keys(results).filter(k=>k.endsWith('-base')).map(k=>k.slice(0,-5))){
  const a=results[name+'-base'],b=results[name+'-new'];assert.deepEqual(a.camera,b.camera);assert.deepEqual(a.quat,b.quat);assert.equal(a.hour,b.hour);assert.deepEqual(a.geometry,b.geometry);
  assert.equal(a.state.trees,b.state.trees);assert.equal(a.state.herbs,b.state.herbs);
  let changed=0;for(let i=0;i<a.rgba.length;i+=4)if(Math.max(...[0,1,2].map(j=>Math.abs(a.rgba[i+j]-b.rgba[i+j])))>3)changed++;
  const ratio=changed/(a.rgba.length/4),drawChange=b.draws-a.draws,triChange=b.tris-a.tris;
  console.log('matched R3 native delta',name,JSON.stringify({changed,ratio,drawChange,triChange}));
  assert.ok(drawChange<=20&&triChange<=40000,'same or bounded actual submission budget');
  if(name==='114')assert.ok(ratio>.012,'actual east-facing visual change on healthy current scene');
  if(name==='265')assert.ok(ratio<.04,'R3 itself leaves west unchanged aside from minor shade/culling');
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
