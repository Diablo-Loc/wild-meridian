import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {resolve,sep,extname,dirname} from 'node:path';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {textureProfileProbe,stagePassFlora,settleTextureProfile} from './settled-pass-flora.mjs';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),root=resolve('dist'),out=resolve(process.env.WM_EDGE_OUT??'forest-edge-review'),cap=Number(process.env.WM_EDGE_CAP??16);
const src=await readFile(new URL('./east-apron-qa.mjs',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const hook=')+11,src.indexOf('\nconst server=createServer'));
assert.ok(code.startsWith('`')&&code.endsWith('`;'));
const hook=Function('textureProfileProbe','return '+code)(textureProfileProbe);
const setPose=`
window.wmEdgeLoad=()=>({sward:stats?.swardState,bough:stats?.matureBoughState,tree:stats?.eastApronTreeState,plant:stats?.eastApronPlantState,sky:scene?.userData.passSky});
window.wmEdgePose=(yaw,station=null)=>{
 const x=station===null?p.x:roadX(station)-2,z=station===null?p.z:station;
 cam.position.set(x,walkerGround(x,z)+1.76,z);camera.x=x;camera.z=z;camera.y=cam.position.y;
 window.__wmPose(yaw,6.35,.032);
 stats.updateForest(x,z);stats.updateLivingFlora?.(x,z,14,1);stats.fir.update(x,z);
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();
};
`;
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+sep))throw Error('missing');let b=await readFile(f);
 if(u.pathname==='/game.mjs')b=String(b).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){requestAnimationFrame(frame);if(window.wmEdgePause)return;').replace('render.render(scene,cam)','if(!window.wmEdgePrimed){render.render(scene,cam);window.wmEdgePrimed=true;}')+hook+setPose;
 res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(b);}catch(e){res.writeHead(404);res.end();}});
let browser;
try{
 await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const bin=process.env.WM_CHROMIUM;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 const results={};for(const mode of ['base','new']){
  const p=await browser.newPage({viewport:{width:384,height:216},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.message);});p.on('console',m=>{if(m.type()==='error'&&/shader error|invalid_operation|too many|context lost/i.test(m.text()))errors.push(m.text());});
  if(mode==='base')await p.route('**/forest-edge-ecology.mjs',r=>r.fulfill({status:404,body:''}));
  if(cap===16)await p.addInitScript(()=>{const P=WebGL2RenderingContext.prototype,k=P.getParameter;P.getParameter=function(v){if(v===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return k.call(this,v);};});
  const stage=await stagePassFlora(p);await p.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics=balanced&view=pass-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});console.log('loaded',mode);const tick=setInterval(()=>p.evaluate(()=>({state:document.querySelector('#game')?.dataset.renderer,ground:document.querySelector('#game')?.dataset.qaPassGroundActive,flora:document.querySelector('#game')?.dataset.qaLivingFlora,middle:document.querySelector('#game')?.dataset.qaLivingFloraMiddleState,stat:document.querySelector('#status')?.textContent,probe:!!window.wmEdgeLoad})).then(x=>console.log('loading',mode,x)).catch(()=>{}),12000);tick.unref();try{await stage();}finally{clearInterval(tick);}console.log('flora',mode);
  const readyTick=setInterval(()=>p.evaluate(()=>window.wmEdgeLoad?.()).then(v=>console.log('waiting',mode,v)).catch(()=>{}),10000);readyTick.unref();
  try{await p.waitForFunction(()=>{const s=window.wmEdgeLoad?.();return s?.tree==='ready'&&s.plant==='ready'&&s.sky==='ready'&&s.sward==='ready'&&s.bough==='ready';},null,{timeout:95000});console.log('assets',mode);await settleTextureProfile(p);}finally{clearInterval(readyTick);}
  console.log('materials',mode);const W=Number(process.env.WM_EDGE_WIDTH??640),H=Math.round(W*9/16);await p.setViewportSize({width:W,height:H});await p.waitForFunction(([W,H])=>{const c=document.querySelector('#world canvas');return c.width===W&&c.height===H;},[W,H],{timeout:15000});await p.evaluate(()=>window.wmEdgePause=true);
  const views=[['114',114,null],['003',3,null]];if(process.env.WM_EDGE_DESCENT==='1')views.push(['descent',125,610]);
  for(const [name,y,station] of views){
   const f=await p.evaluate(([yaw,station])=>{wmEdgePose(yaw,station);return __eaFrame();},[y,station]),tag=name+'-'+mode;
   await writeFile(resolve(out,tag+'.png'),Buffer.from(f.png.split(',')[1],'base64'));delete f.png;delete f.rgba;console.log('frame saved',tag,f.draws,f.tris);
   assert.ok(f.programs.every(x=>x.linked&&x.samplers<=cap));if(process.env.WM_EDGE_DEPTH==='1'){f.depth=await p.evaluate(()=>__wmShot().depth);assert.ok(f.depth.oracleCovered>2000&&f.depth.missing===0&&f.depth.depthLeaks===0&&f.depth.alphaMin===255);}
   results[tag]=f;await writeFile(resolve(out,tag+'.json'),JSON.stringify(f,null,2));console.log('checked',tag,f.draws,f.tris,f.depth?.oracleCovered,f.state.trees,f.state.herbs,f.programs.map(q=>q.samplers));
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 for(const name of Object.keys(results).filter(k=>k.endsWith('-base')).map(k=>k.slice(0,-5))){const a=results[name+'-base'],b=results[name+'-new'];assert.deepEqual(a.camera,b.camera);assert.deepEqual(a.quat,b.quat);assert.equal(a.state.trees,b.state.trees);console.log('submit delta',name,b.draws-a.draws,b.tris-a.tris);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}
