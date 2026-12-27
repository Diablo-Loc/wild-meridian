// Two new contexts through actual Three.js. A is the exact healthy v62 forest
// fallback (only the new optional module is returned as an actual HTTP 404).
// B uses the same files, camera and clock, and loads that module successfully.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {resolve,extname,sep,dirname} from 'node:path';
import {buildGateBridge,instrumentFixedSource} from './integrated-v62-gate.mjs';
import {stagePassFlora,textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
import {readVertexSlots,vertexSlotsWithin16} from './native-vertex-slots.mjs';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE||'playwright'),bin=process.env.WM_CHROMIUM,cap=Number(process.env.WM_STRATA_CAP||16),width=Number(process.env.WM_STRATA_WIDTH||480),height=Math.round(width*9/16),out=resolve(process.env.WM_STRATA_OUT||'stand-strata-review'),root=resolve('dist');
assert.ok(cap===16||cap===32);const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png'};
const bridges=buildGateBridge(await readFile('tools/terrain-compatibility-qa.mjs','utf8'),textureProfileProbe)+`
const wmReadVertexSlots=${readVertexSlots.toString()};
window.__wmStrata=()=>{const gl=render.getContext();return scene.children.filter(m=>m.isInstancedMesh&&m.name.startsWith('Montane ')).map(m=>{const p=render.properties.get(m.material).currentProgram?.program,linked=p&&gl.getProgramParameter(p,gl.LINK_STATUS),sources=linked?gl.getAttachedShaders(p).map(sh=>gl.getShaderSource(sh)):[];
 const slots=linked?wmReadVertexSlots(gl,p):{attrs:[],builtins:[],raw:[],maxAttributes:gl.getParameter(gl.MAX_VERTEX_ATTRIBS)};
 return {name:m.name,count:m.count,rows:Array.from({length:m.count},(_,i)=>Array.from(m.instanceMatrix.array.subarray(i*16,i*16+16))),faces:m.geometry.index.count/3,profile:!!m.geometry.attributes.wmGapLight,linked:!!linked,shader:sources.some(s=>s.includes('float wmNeighbourReach=')),...slots};
});};
window.__wmReadRGB=()=>{const gl=render.getContext(),buf=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);let s='';for(let i=0;i<buf.length;i+=16384)s+=String.fromCharCode(...buf.subarray(i,i+16384));return {rgba:btoa(s),png:canvas.toDataURL('image/png'),draw:render.info.render.calls,tris:render.info.render.triangles};};`;
let phase=null,ledgers={base:[],new:[]},serverErr=[];
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+sep))throw Error('bad path');const p=phase;
 if(u.pathname==='/stand-strata.mjs'){const code=p==='base'?404:200;res.once('finish',()=>ledgers[p].push(code));if(code===404){res.writeHead(404);res.end('Optional stand module not present');return;}}
 let body=await readFile(f);body=instrumentFixedSource(u.pathname,body,bridges);res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body);
}catch(e){if(e.code!=='ENOENT')serverErr.push(String(e));res.writeHead(404);res.end();}});
const poses={293:[-609.1,635,293,6.5,-.23],311:[-609.1,635,311,6+26/60,-.10],114:[-606,635,114,6.35,.032]};
let browser;
try{await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const args=['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1'];
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args}):await pw.firefox.launch({headless:false});
 const pair={};
 for(const mode of ['base','new']){phase=mode;const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errs=[];
 try{page.on('pageerror',e=>errs.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&/shader error|invalid_operation|context lost|too many|validate_status/i.test(m.text()))errs.push(m.text());});
 await page.addInitScript(cap=>{const p=WebGL2RenderingContext.prototype,g=p.getParameter;p.getParameter=function(v){const n=g.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=n;return cap===16?Math.min(n,16):n;}
 return v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&cap===16?Math.min(n,32):n;};},cap);
 const settle=await stagePassFlora(page);await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics=balanced&view=pass-ground-feedback&worldTime=14&floraTime=14',{timeout:120000,waitUntil:'domcontentloaded'});await settle();
 await page.waitForFunction(({mode,cap})=>{const s=window.__wmJoinReady?.(),v=window.__wmStrata?.();return s?.drawn==='webgl'&&s.ground&&s.humus==='ready'&&s.tree==='ready'&&s.plant==='ready'&&s.sky==='ready'&&s.sward==='ready'&&s.growth==='ready'&&s.bough==='ready'&&s.near==='ready'&&s.middle==='ready'&&s.hero==='ready'&&s.stand?.pine==='ready'&&s.d?.scan===(cap===16?'ready':'full')&&v?.length===4&&v.every(t=>t.profile===(mode==='new'));},{mode,cap},{timeout:150000});
 await settleTextureProfile(page);await page.evaluate(()=>window.__wmFreeze());await page.waitForFunction(()=>window.__wmStopped===true,null,{timeout:30000});
 await page.evaluate(()=>window.__wmJoinWarmPine());
 for(const [name,pose] of Object.entries(poses)){
  await page.evaluate(v=>window.__wmJoinPose(v),pose);
  const raw=await page.evaluate(()=>__wmReadRGB()),trees=await page.evaluate(()=>__wmStrata()),depth=await page.evaluate(()=>__wmJoinShot());
  const tag=name+'-'+mode;await writeFile(resolve(out,tag+'.png'),Buffer.from(raw.png.split(',')[1],'base64'));
  const row={trees,camera:depth.camera,depth:depth.depth,geometry:depth.geometry,tris:raw.tris,draws:raw.draw};await writeFile(resolve(out,tag+'.json'),JSON.stringify(row));
  const linked=trees.filter(t=>t.linked);console.log('native vertex slots',tag,JSON.stringify(linked.map(({name,shader,attrs,builtins,raw,maxAttributes})=>({name,shader,attrs,builtins,raw,maxAttributes}))));
  assert.ok(linked.length>=1);assert.ok(linked.every(t=>t.shader===(mode==='new')&&vertexSlotsWithin16(t)),'linked stand shader and complete user attribute slot proof');
  assert.ok(depth.depth.oracleCovered>2000&&!depth.depth.missing&&!depth.depth.depthLeaks&&depth.depth.alphaMin===255);
  assert.ok(depth.programs.flat().filter(Boolean).every(p=>p.linked&&p.samplers<=cap));assert.equal(depth.diag.fragmentUnits,cap);
  pair[tag]={...row,rgba:Buffer.from(raw.rgba,'base64')};console.log('native frame',tag,raw.draw,raw.tris,linked.map(t=>[t.name,t.shader,t.attrs.length]));
 }
 assert.deepEqual(ledgers[mode],[mode==='base'?404:200]);assert.deepEqual(errs,[]);
 }finally{await page.close();}}
 const results={};for(const name of Object.keys(poses)){const a=pair[name+'-base'],b=pair[name+'-new'];assert.deepEqual(a.camera,b.camera);assert.deepEqual(a.geometry,b.geometry);
  assert.deepEqual(a.trees.map(t=>[t.name,t.count,t.faces]),b.trees.map(t=>[t.name,t.count,t.faces]));for(let j=0;j<4;j++)for(let i=0;i<a.trees[j].count;i++){const x=a.trees[j].rows[i],y=b.trees[j].rows[i];for(let n=0;n<16;n++)if(n<4||n>6)assert.equal(x[n],y[n]);}
  let changed=0;for(let i=0;i<a.rgba.length;i+=4){assert.equal(a.rgba[i+3],255);assert.equal(b.rgba[i+3],255);if(Math.max(...[0,1,2].map(j=>Math.abs(a.rgba[i+j]-b.rgba[i+j])))>4)changed++;}
  const ratio=changed/(a.rgba.length/4);results[name]={changed,ratio,drawDelta:b.draws-a.draws,triDelta:b.tris-a.tris};if(name!=='114')assert.ok(ratio>.035,'3.5% minimum reproducible difference at critical forest views');else assert.ok(ratio<.008,'opposite meadow should not be repainted');
 }assert.deepEqual(serverErr,[]);await writeFile(resolve(out,'paired.json'),JSON.stringify({cap,width,height,ledgers,results},null,2));console.log(results);
}finally{await browser?.close();await new Promise(r=>server.close(r));}
