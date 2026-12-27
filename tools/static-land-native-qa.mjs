// Native A/B under the same settled, resident game world. No production
// instrumentation is shipped in dist; only this loopback test injects hooks.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,extname,resolve,sep} from 'node:path';
import {stagePassFlora,textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
import {instrumentFixedSource,buildGateBridge,replaceOne} from './integrated-v62-gate.mjs';
const bin=process.env.WM_CHROMIUM,out=process.env.WM_STATIC_OUT;
const caps=process.argv.includes('--cap16')?[16]:[16,32],root=resolve('dist'),errors=[];
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const oracle=await readFile(new URL('./terrain-compatibility-qa.mjs',import.meta.url),'utf8');
const bridge=buildGateBridge(oracle,textureProfileProbe)+`
window.__wmStaticShot=(optimized)=>{
 const rows=window.__wmStaticRows;
 for(const [o,old,actual] of rows)o.matrixAutoUpdate=optimized?actual:old;
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();
 const gl=render.getContext(),b=new Uint8Array(canvas.width*canvas.height*4);
 gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,b);
 let raw='';
 for(let i=0;i<b.length;i+=16384)raw+=String.fromCharCode(...b.subarray(i,i+16384));
 const drawn=render.info.render,colors=new Set();let alpha=255;
 for(let i=0;i<b.length;i+=4){alpha=Math.min(alpha,b[i+3]);if(i%64===0)colors.add((b[i]>>4)*256+(b[i+1]>>4)*16+(b[i+2]>>4));}
 return {draws:drawn.calls,tris:drawn.triangles,width:canvas.width,height:canvas.height,changed:rows.filter(([,a,b])=>a!==b).length,
  alpha,colors:colors.size,raw:btoa(raw),png:canvas.toDataURL(),pose:[...cam.position.toArray(),...cam.quaternion.toArray(),hour],
  mode:stats.terrainDiagnostics().mode,units:stats.terrainDiagnostics().fragmentUnits};
};`;
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
const server=createServer(async(req,res)=>{try{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const f=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 assert.ok(f.startsWith(root+sep));
 let body=instrumentFixedSource(pathname,await readFile(f),bridge);
 if(pathname==='/game.mjs')body=replaceOne(body,'settleStaticLandTransforms(scene);',
  'const rows=[];scene.traverse(o=>rows.push([o,o.matrixAutoUpdate]));settleStaticLandTransforms(scene);for(const row of rows)row.push(row[0].matrixAutoUpdate);window.__wmStaticRows=rows;');
 res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});res.end(body);
 }catch(e){if(e.code!=='ENOENT')errors.push(String(e));res.writeHead(404);res.end();}});
let browser;const reports=[];
const poses={ground249:[-609.1,635,249,6+20/60,-.72],forest293:[-609.1,635,293,6.5,-.23],east114:[-606,635,114,6.35,.032],road003:[-606,635,3,6.35,.032]};
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 for(const cap of caps){
  const p=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1});
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|invalid_operation|too many/i.test(m.text()))errors.push(m.text());});
  await p.addInitScript(cap=>{
   const proto=WebGL2RenderingContext.prototype,get=proto.getParameter;
   proto.getParameter=function(q){const n=get.call(this,q);
    if(q===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=n;return cap===16?Math.min(n,16):n;}
    if(cap===16&&q===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(n,32);return n;};
  },cap);
  try{
   const settle=await stagePassFlora(p);
   await p.goto(url+'/?qa=1&graphics=balanced&view=pass-ground-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});
   await settle();
   await p.waitForFunction(cap=>{const s=window.__wmJoinReady?.();return s?.renderer==='webgl'&&s.drawn==='webgl'&&s.ground&&s.humus==='ready'&&s.tree==='ready'&&s.plant==='ready'&&s.sward==='ready'&&s.sky==='ready'&&s.growth==='ready'&&s.bough==='ready'&&s.near==='ready'&&s.middle==='ready'&&s.hero==='ready'&&s.shoulder&&s.pines>0&&s.stand?.pine==='ready'&&s.d?.mode===(cap===16?'compatible':'full')&&s.d?.scan===(cap===16?'ready':'full')&&s.native>=32;},cap,{timeout:120000});
   await settleTextureProfile(p);
   await p.evaluate(()=>window.__wmFreeze());await p.waitForFunction(()=>window.__wmStopped===true,null,{timeout:30000});
   for(const [name,pose] of Object.entries(poses)){
    const [before,after]=await p.evaluate(q=>{window.__wmJoinPose(q);return [window.__wmStaticShot(false),window.__wmStaticShot(true)];},pose);
    const a=Buffer.from(before.raw,'base64'),b=Buffer.from(after.raw,'base64'),hash=createHash('sha256').update(b).digest('hex');
    assert.equal(a.length,480*270*4,name);assert.ok(a.equals(b),'all RGBA bytes on native '+cap+' '+name);
    const png=after.png;delete after.png;delete before.png;delete before.raw;delete after.raw;
    assert.deepEqual(before,after,name+' draws/triangles/pose');
    assert.ok(after.draws>1&&after.tris>100000&&after.alpha===255&&after.colors>9&&after.changed>=2000);
    assert.equal(after.units,cap);assert.equal(after.mode,cap===16?'compatible':'full');
    reports.push({cap,name,hash,...after});
    if(out)await writeFile(resolve(out,cap+'-'+name+'.png'),Buffer.from(png.split(',')[1],'base64'));
    console.log('Static land native byte-identical',JSON.stringify(reports.at(-1)));
   }
  }finally{await p.close();}
 }
 assert.deepEqual(errors,[]);
 if(out)await writeFile(resolve(out,'static-land-native.json'),JSON.stringify(reports,null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
