// Full application entry with a real loopback HTTP server. Two captures in
// the same frozen native context differ ONLY in the woody-relief mesh.
// A separate clean page checks genuine 404s, not mocked fetch responses.
import assert from 'node:assert/strict';import {readFile,writeFile,mkdir} from 'node:fs/promises';import {resolve,dirname,extname,sep} from 'node:path';import {createServer} from 'node:http';import {createRequire} from 'node:module';
import {stagePassFlora,settleTextureProfile,textureProfileProbe} from './settled-pass-flora.mjs';
import {buildGateBridge,instrumentFixedSource} from './integrated-v62-gate.mjs';
const bin=process.env.WM_CHROMIUM,pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),root=resolve('dist'),out=process.env.WM_RELIC_OUT,poses={west249:[-609.1,635,249,6+20/60,-.72],west293:[-609.1,635,293,6.5,-.23],west311:[-609.1,635,311,6.433,-.16],forestStep:[-611.8,634,295,7.1,-.46],east114:[-606,635,114,6.35,.032]};
const hook=buildGateBridge(await readFile(new URL('./terrain-compatibility-qa.mjs',import.meta.url),'utf8'),textureProfileProbe)+`
window.__wmRelic=()=>scene.getObjectByName('West pass / scanned roots and forest debris');
window.__wmRelicPair=()=>{const m=window.__wmRelic();if(!m||!m.visible)throw Error('actual objects must be visible before paired render');const gl=render.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 function grab(show){m.visible=show;stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();const px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);const png=canvas.toDataURL('image/png');return {px,png,draws:render.info.render.calls,tris:render.info.render.triangles};}
 const off=grab(false),on=grab(true),repeat=grab(true);let changed=0,noise=0,lower=0,alpha=255;for(let i=0;i<on.px.length;i+=4){const delta=(a,b)=>Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])));const d=delta(on.px,off.px);if(d>=5){changed++;if(i<w*h*4*.6)lower++;}if(delta(on.px,repeat.px)>=5)noise++;alpha=Math.min(alpha,on.px[i+3],off.px[i+3]);}
 const prop=render.properties.get(m.material),pr=prop.currentProgram?.program;const linked=!!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS)===true;
 return {changed,noise,lower,alpha,linked,w,h,count:m.userData.relicCount,topo:m.geometry.index.count/3,drawDelta:on.draws-off.draws,triDelta:on.tris-off.tris,after:on.png,before:off.png,diag:stats.terrainDiagnostics()};};`;
let missing=null,entries=[],browser;const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.bin':'application/octet-stream'};
const server=createServer(async(req,res)=>{const u=new URL(req.url,'http://localhost'),path=u.pathname,f=resolve(root,'.'+(path==='/'?'/index.html':path)),ledger=entries;
 try{if(!f.startsWith(root+sep))throw Error('outside dist');if(path===missing){res.writeHead(404);return res.end('Optional scan absent',()=>ledger.push([path,404]));}const data=instrumentFixedSource(path,await readFile(f),hook);res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});res.end(data,()=>ledger.push([path,200]));}
 catch{res.writeHead(404);res.end();}});
const wait=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:120000});
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 if(out)await mkdir(out,{recursive:true});
 for(const cap of [16,32])for(const absent of [null,cap===16?'/media/forest-relics/floor.bin':'/media/forest-relics/floor.webp']){
  entries=[];missing=absent;const errors=[],p=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1});p.on('pageerror',e=>errors.push(String(e)));
  try{
   await p.addInitScript(cap=>{const g=WebGL2RenderingContext.prototype,f=g.getParameter;g.getParameter=function(q){const n=f.call(this,q);if(q===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=n;return Math.min(n,cap);}if(cap===16&&q===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(32,n);return n;};},cap);
   const settle=await stagePassFlora(p);await p.goto(url+'/?qa=1&graphics=balanced&view=pass-ground-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});await settle();
   await wait(p,cap=>{const a=window.__wmJoinReady?.();return a?.ground&&a.humus==='ready'&&a.near==='ready'&&a.middle==='ready'&&a.bough==='ready'&&a.d?.mode===(cap===16?'compatible':'full')&&a.d?.scan===(cap===16?'ready':'full');},cap);
   await settleTextureProfile(p);
   if(!absent)await wait(p,()=>window.__wmRelic?.()?.visible===true);else {for(let i=0;i<200&&!entries.some(([a,s])=>a===absent&&s===404);i++)await p.waitForTimeout(100);assert.ok(entries.some(([a,s])=>a===absent&&s===404));assert.equal(await p.evaluate(()=>!!window.__wmRelic()),false);}
   await p.evaluate(()=>window.__wmFreeze());await wait(p,()=>window.__wmStopped===true);
   let changed=0,close=0;
   for(const [name,loc]of Object.entries(absent?{west249:poses.west249}:poses)){
    await p.evaluate(v=>window.__wmJoinPose(v),loc);
    const depth=await p.evaluate(()=>window.__wmJoinShot().depth);assert.equal(depth.missing,0);assert.equal(depth.depthLeaks,0);assert.equal(depth.alphaMin,255);
    if(absent)continue;
    const r=await p.evaluate(()=>window.__wmRelicPair());const {before,after,...row}=r;
    assert.ok(r.linked);assert.ok(r.count>0&&r.count<=33);assert.ok(r.topo>900&&r.topo<=9200);assert.equal(r.alpha,255);assert.ok(r.drawDelta>=0&&r.drawDelta<=1);assert.ok(r.triDelta===0||r.triDelta===r.topo);
    if(name==='east114')assert.ok(r.changed<=r.noise+2,'do not alter unrelated meadow view');else{changed+=Math.max(0,r.changed-r.noise);if(name==='forestStep')close=Math.max(0,r.changed-r.noise);}
    if(out)for(const [side,png]of [['before',before],['after',after]])await writeFile(resolve(out,cap+'-'+name+'-'+side+'.png'),Buffer.from(png.split(',')[1],'base64'));
    console.log(cap,name,JSON.stringify({...row,diag:row.diag.mode}));
   }
   if(!absent){assert.ok(changed>500&&close>100,'visible effect required across real forest views, not just loaded assets');for(const a of ['/media/forest-relics/floor.bin','/media/forest-relics/floor.webp'])assert.ok(entries.some(([p,s])=>a===p&&s===200));}assert.deepEqual(errors,[]);
  }finally{await p.close();}
 }
 console.log('PASS: actual native 16/32 cap, frozen A/B, floor depth, physical mesh and genuine HTTP fallback');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
