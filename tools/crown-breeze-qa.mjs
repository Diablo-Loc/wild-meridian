// Real-game native gate. Vary ONLY the new crown phase in the frozen
// complete production scene; compare repeat renders, matrices and draw cost.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,dirname,sep} from 'node:path';
import {createRequire} from 'node:module';
import {textureProfileProbe} from './settled-pass-flora.mjs';
import {instrumentFixedSource,buildGateBridge} from './integrated-v62-gate.mjs';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),out=process.env.WM_PROOF_DIR,chromium=process.env.WM_CHROMIUM;
if(out)await mkdir(out,{recursive:true});
const bridge=buildGateBridge(await readFile(new URL('./terrain-compatibility-qa.mjs',import.meta.url),'utf8'),textureProfileProbe)+`
window.__crownProof=(times)=>{
 const gl=render.getContext(),caps=stats.terrainDiagnostics(),targets=scene.children.filter(o=>o.isInstancedMesh&&(/^Montane (?:fir|pine)-(?:near|mid)$/.test(o.name)||o.name==='East apron fir / source boughs'));
 const wire=new Set(),programs=[],before=targets.map(o=>[o.count,Array.from(o.instanceMatrix.array).join('/'),o.geometry.index?.count,o.instanceMatrix.version]);
 for(const o of targets){const m=o.material,prop=render.properties.get(m),pr=prop.currentProgram?.program;if(!pr)continue;
  const u=prop.uniforms?.wmCrownAir;if(u)wire.add(u);let samplers=0;
  for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(pr,i);if([gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW].includes(u.type))samplers+=u.size;}
  programs.push([o.name,!!u,gl.getProgramParameter(pr,gl.LINK_STATUS),samplers,o.count]);
 }
 const rows=[],snaps=[],values=[],camera=cam.matrixWorld.elements.slice(),goalPose=[p.x,p.z,worldClock(),motionClock()];
 for(const [t,s]of times){
  // Isolate ONLY the new optional crown motion, leaving the already
  // animated grass, sky, water and gameplay at their fixed rendered phase.
  for(const u of wire){u.value[0]=t;u.value[1]=s;}
  stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();
  const a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);
  rows.push([render.info.render.calls,render.info.render.triangles]);values.push(a);
  snaps.push(canvas.toDataURL('image/png'));
 }
 const change=(a,b)=>{let n=0,top=0,max=0,alpha=255;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>=4){n++;if(i/4>canvas.width*canvas.height*.35)top++;}max=Math.max(max,d);alpha=Math.min(alpha,a[i+3],b[i+3]);}return {n,top,max,alpha};};
 const after=targets.map(o=>[o.count,Array.from(o.instanceMatrix.array).join('/'),o.geometry.index?.count,o.instanceMatrix.version]);
 return {programs,rows,change:change(values[0],values[1]),repeat:change(values[0],values[2]),still:change(values[3],values[4]),snaps:snaps.slice(0,2),dims:[canvas.width,canvas.height],fixed:JSON.stringify(before)===JSON.stringify(after)&&JSON.stringify(camera)===JSON.stringify(cam.matrixWorld.elements)&&JSON.stringify(goalPose)===JSON.stringify([p.x,p.z,worldClock(),motionClock()]),mode:caps.mode,cap:caps.fragmentUnits,wind:wire.size,physical:window.__actualCap};
};`;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
let failed=false,ledger=[];
const server=createServer(async(req,res)=>{let p=new URL(req.url,'http://localhost').pathname;
 try{if(p==='/crown-breeze.mjs'){const code=failed?404:200;ledger.push(code);if(failed){res.writeHead(404);return res.end();}}
 const f=resolve(root,'.'+(p==='/'?'/index.html':p));if(!f.startsWith(root+sep))throw Error();
 let bytes=await readFile(f);bytes=instrumentFixedSource(p,bytes,bridge);res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
 }catch(e){if(e.code!=='ENOENT')console.error('server',p,e.message);res.writeHead(404);res.end();}});
let browser;
try{await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=chromium?await pw.chromium.launch({headless:true,executablePath:chromium,env:{...process.env,LD_LIBRARY_PATH:dirname(chromium)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 for(const cap of [16,32])for(const offline of [false,true]){
  failed=offline;ledger=[];const page=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1});
  try{const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});page.on('console',m=>{if(m.type()==='error'&&/shader error|invalid_operation|context lost|validate_status/i.test(m.text()))errors.push(m.text().slice(0,600));});
   await page.addInitScript(cap=>{const p=WebGL2RenderingContext.prototype,get=p.getParameter;p.getParameter=function(q){const a=get.call(this,q);if(q===this.MAX_TEXTURE_IMAGE_UNITS){window.__actualCap=a;return cap===16?Math.min(16,a):a;}return q===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&cap===16?Math.min(a,32):a;};},cap);
   await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics=balanced&view=pass-293&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:180000});console.log('entry',cap,offline,await page.evaluate(()=>({draw:document.querySelector('#game')?.dataset.drawn,renderer:document.querySelector('#game')?.dataset.renderer,context:!!document.createElement('canvas').getContext('webgl2')})));
   await page.waitForFunction(()=>{const s=window.__wmJoinReady?.();return s?.bough==='ready'&&s.growth==='ready'&&s.tree==='ready'&&s.d?.fragmentUnits>=16&&s.stand?.pine==='ready'&&s.pines>0;},null,{timeout:180000});console.log('verified actual stand + east models',cap,offline);
   await page.evaluate(()=>window.__wmFreeze());await page.waitForFunction(()=>window.__wmStopped);
   for(const [view,pose] of [['forest293',[-609.1,635,293,6.5,-.23]],['east114',[-606,635,114,6.35,.032]]]){
    await page.evaluate(p=>window.__wmJoinPose(p),pose);
    const r=await page.evaluate(()=>window.__crownProof([[14,1],[16.5,1],[14,1],[14,0],[16.5,0]]));
    if(out&&!offline)for(let j=0;j<2;j++)await writeFile(resolve(out,cap+'-'+view+'-'+j+'.png'),Buffer.from(r.snaps[j].split(',')[1],'base64'));delete r.snaps;
    console.log(cap,offline?'404':'healthy',view,JSON.stringify(r));assert.equal(r.physical>=32,true);assert.equal(r.cap,cap);assert.equal(r.mode,cap===16?'compatible':'full');assert.equal(r.fixed,true);
    assert.ok(r.rows[0][0]>0&&r.rows[0][1]>0&&r.rows.every(a=>a.join()===r.rows[0].join()));
    assert.ok(r.programs.length>0&&r.programs.every(a=>a[1]===!offline&&a[2]&&a[3]<=cap));
    assert.ok(r.repeat.n===0&&r.still.n===0&&r.change.alpha===255);
    if(!offline){assert.equal(r.wind,1);assert.ok(r.change.n>12&&r.change.top>3,'stationary crown silhouette must visibly move');}
    else assert.equal(r.change.n,0);
   }
   assert.deepEqual(ledger,[offline?404:200]);assert.deepEqual(errors,[]);
  }catch(e){console.error('page failed',String(e));let timer;try{console.log('entry diagnostics',await Promise.race([page.evaluate(()=>({state:{...document.querySelector('#game')?.dataset},ready:window.__wmJoinReady?.()})).catch(String),new Promise(r=>timer=setTimeout(()=>r('renderer busy for 4s'),4000))]));}finally{clearTimeout(timer);}throw e;}finally{await page.close();}
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
