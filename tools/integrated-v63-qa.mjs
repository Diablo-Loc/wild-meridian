// Render three independent sessions: pinned v62, healthy full v63, and real
// module 404s in v63. Read the native color attachment BEFORE the independent
// ground/depth oracle renders any diagnostic colors. No overlays, mock scenes,
// disabled visual features, or synthetic comparison images.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {resolve,sep,extname} from 'node:path';
import {buildGateBridge,instrumentFixedSource,verifyPose} from './integrated-v62-gate.mjs';
import {stagePassFlora,settleTextureProfile,textureProfileProbe} from './settled-pass-flora.mjs';
import {readVertexSlots,vertexSlotsWithin16} from './native-vertex-slots.mjs';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const base=process.env.WM_V62_DIST,dir=process.env.WM_V63_OUT,cap=Number(process.env.WM_V63_CAP);
assert.ok(base&&dir&&[16,32].includes(cap));const dist=resolve('dist');assert.notEqual(resolve(base),dist);
const bridges=buildGateBridge(await readFile(new URL('./terrain-compatibility-qa.mjs',import.meta.url),'utf8'),textureProfileProbe)+`
const wmReadVertexSlots=${readVertexSlots.toString()};
window.__wm63Program=(gl,pr)=>{
 const types=new Set([0x8b5e,0x8b5f,0x8b60,0x8b62,0x8dc1,0x8dc4,0x8dc5,0x8dca,0x8dcb,0x8dcc,0x8dcf,0x8dd2,0x8dd3,0x8dd4,0x8dd7]);
 let samplers=0;for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(pr,i);if(types.has(u.type))samplers+=u.size;}
 return {samplers,...wmReadVertexSlots(gl,pr)};
};
window.__wm63Components=()=>{
 const tree=scene.children.filter(o=>o.isInstancedMesh&&/^Montane (fir|pine)-(near|mid)$/.test(o.name)),gl=render.getContext();
 const compiled=tree.map(m=>{const pr=render.properties.get(m.material).currentProgram?.program;
 if(!pr)return null;const linked=gl.getProgramParameter(pr,gl.LINK_STATUS);
 const vs=gl.getAttachedShaders(pr).filter(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.VERTEX_SHADER).map(s=>gl.getShaderSource(s)).join('');
 return {name:m.name,linked,...window.__wm63Program(gl,pr),strata:vs.includes('float wmNeighbourReach='),wind:vs.includes('uniform vec4 wmCrownAir;'),rows:m.count,verts:m.geometry.index.count};}).filter(Boolean);
 const relic=scene.getObjectByName('West pass / scanned roots and forest debris');
 return {trees:tree.length,shaped:tree.filter(t=>t.geometry.getAttribute('wmGapLight')).length,compiled,relics:relic?.userData.relicCount??0,static:!scene.matrixAutoUpdate,release:document.documentElement.dataset.release??null};
};
window.__wm63NearDepth=()=>{
 // Draw the ACTUAL production near bark/alpha-cutout shadow materials and
 // indexed meshes into a separate target. This is a shader/link witness, NOT
 // a beauty screenshot. Instance 0 and associated original packed attributes
 // are shared, not fabricated. Never request a shadow draw in ordinary play.
 const gl=render.getContext(),rt=new T.WebGLRenderTarget(128,128),was=render.getRenderTarget(),rows=[];
 try{for(const kind of ['fir','pine']){
  const m=scene.getObjectByName('Montane '+kind+'-near');if(!m?.count||!m.customDepthMaterial)throw Error('no original near shadow mesh '+kind);
  const a=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),scale=new T.Vector3();m.getMatrixAt(0,a);a.decompose(v,q,scale);
  const sc=new T.Scene();sc.background=new T.Color(0xff00ff);
  const proxy=new T.InstancedMesh(m.geometry,m.customDepthMaterial,1);proxy.setMatrixAt(0,a);proxy.frustumCulled=false;proxy.matrixAutoUpdate=false;sc.add(proxy);
  const eye=new T.PerspectiveCamera(65,1,.1,150);eye.position.copy(v).add(new T.Vector3(8,scale.y*.38,4));eye.lookAt(v.x,v.y+scale.y*.38,v.z);eye.updateMatrixWorld(true);
  render.setRenderTarget(rt);render.render(sc,eye);const pr=render.properties.get(m.customDepthMaterial).currentProgram?.program;if(!pr)throw Error('no actual depth program');
  const linked=gl.getProgramParameter(pr,gl.LINK_STATUS),vs=gl.getAttachedShaders(pr).filter(t=>gl.getShaderParameter(t,gl.SHADER_TYPE)===gl.VERTEX_SHADER).map(t=>gl.getShaderSource(t)).join('');
  const pix=new Uint8Array(128*128*4);render.readRenderTargetPixels(rt,0,0,128,128,pix);let hit=0;for(let i=0;i<pix.length;i+=4)if(pix[i]<245||pix[i+1]>12||pix[i+2]<245)hit++;
  rows.push({kind,linked,hit,strata:vs.includes('float wmNeighbourReach='),wind:vs.includes('uniform vec4 wmCrownAir;'),order:vs.indexOf('transformed.xz+=position.xz*wmNeighbourReach')<vs.indexOf('transformed.xz+=axis*'),...window.__wm63Program(gl,pr)});
  sc.remove(proxy);proxy.dispose();
 }}finally{render.setRenderTarget(was);rt.dispose();}return rows;
};
window.__wm63Beauty=()=>{
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();
 const gl=render.getContext();gl.finish();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
 let raw='';for(let i=0;i<a.length;i+=16384)raw+=String.fromCharCode(...a.subarray(i,i+16384));
 return {w,h,raw:btoa(raw),png:canvas.toDataURL('image/png'),draws:render.info.render.calls,tris:render.info.render.triangles};
};`;
const poses={ground249:[-609.1,635,249,6+20/60,-.72],forest293:[-609.1,635,293,6.5,-.23],forest311:[-609.1,635,311,6+26/60,-.10],forestStep:[-611.8,634,295,7.1,-.46],east114:[-606,635,114,6.35,.032]};
const features=['/stand-strata.mjs','/crown-breeze.mjs','/forest-relics.mjs'];
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.webp':'image/webp','.css':'text/css','.png':'image/png','.bin':'application/octet-stream'};
let mode='baseline',ledger=[],serverErrors=[];
const server=createServer(async(req,res)=>{const root=mode==='baseline'?resolve(base):dist,events=ledger,m=mode;
 try{const u=new URL(req.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+sep))throw Error('outside dist');
  const record=status=>res.once('finish',()=>events.push([u.pathname,status]));
  if(m==='offline'&&features.includes(u.pathname)){record(404);res.writeHead(404);res.end('V63 optional module unavailable');return;}
  const bytes=await readFile(f),src=m==='literal'?bytes:instrumentFixedSource(u.pathname,bytes,bridges);record(200);res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});res.end(src);
 }catch(e){if(e.code!=='ENOENT')serverErrors.push(String(e));res.writeHead(404);res.end();}
});
const budget=(p,cap)=>p.samplers>=0&&p.samplers<=cap&&vertexSlotsWithin16(p);
const frames={},report={base:'080e313b4db4c6060c558dc65149e62cbc2fdd4c',cap,images:[],paired:{},receipts:{}};let browser;
try{
 await mkdir(dir,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await pw.firefox.launch({headless:false});
 for(const kind of ['baseline','candidate','offline']){mode=kind;ledger=[];const p=await browser.newPage({viewport:{width:720,height:405},deviceScaleFactor:1}),errs=[];
 try{
 p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|too many|validate_status|invalid_operation/i.test(m.text()))errs.push(m.text());});
 await p.addInitScript(cap=>{const proto=WebGL2RenderingContext.prototype,g=proto.getParameter;proto.getParameter=function(k){const v=g.call(this,k);if(k===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalCap=v;return cap===16?Math.min(v,16):v;}if(cap===16&&k===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(32,v);return v;};},cap);
 const settle=await stagePassFlora(p);await p.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics=balanced&view=pass-ground-feedback&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});await settle();
 await p.waitForFunction(({cap,kind})=>{const s=window.__wmJoinReady?.();if(s?.renderer!=='webgl'||s.drawn!=='webgl'||!s.ground||s.humus!=='ready'||s.near!=='ready'||s.middle!=='ready'||s.growth!=='ready'||s.bough!=='ready'||s.stand?.pine!=='ready'||!s.pines||s.hero!=='ready'||s.sward!=='ready'||s.tree!=='ready'||s.plant!=='ready'||s.sky!=='ready'||s.d?.scan!==(cap===16?'ready':'full'))return false;
 const f=window.__wm63Components();return f.trees===4&&(kind==='candidate'?f.shaped===4&&f.relics===33:f.shaped===0&&f.relics===0);},{cap,kind},{timeout:150000});
 await settleTextureProfile(p);await p.evaluate(()=>window.__wmFreeze());await p.waitForFunction(()=>window.__wmStopped===true);
 await p.evaluate(()=>window.__wmJoinWarmPine());
 for(const [name,pose] of Object.entries(kind==='offline'?{ground249:poses.ground249,forest293:poses.forest293}:poses)){
  await p.evaluate(v=>window.__wmJoinPose(v),pose);
  const {beauty,components,shot}=await p.evaluate(()=>({beauty:window.__wm63Beauty(),components:window.__wm63Components(),shot:window.__wmJoinShot()}));
  const file=kind+'-'+name+'.png',raw=Buffer.from(beauty.raw,'base64'),png=Buffer.from(beauty.png.split(',')[1],'base64');
  assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);await writeFile(resolve(dir,file),png);
  await writeFile(resolve(dir,kind+'-'+name+'-programs.json'),JSON.stringify({cap,components,depth:shot.depth,programs:shot.programs},null,2));
  console.log('native canopy program witness',cap,kind,name,JSON.stringify(components.compiled));
  verifyPose(shot,cap,false);assert.ok(components.compiled.length>0&&components.compiled.every(a=>a.linked&&budget(a,cap)&&a.strata===(kind==='candidate')&&a.wind===(kind==='candidate')),'actual linked canopy programs');
  assert.equal(components.static,kind!=='baseline');assert.equal(components.release,kind==='baseline'?null:'v63');
  assert.equal(raw.length,beauty.w*beauty.h*4);assert.ok(beauty.w>=400&&beauty.h>=225);assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  assert.ok(shot.fullColors>9&&shot.fullAlpha===255&&beauty.draws>1&&beauty.tris>100000);
  const row={kind,name,file,width:beauty.w,height:beauty.h,rgbaSHA:createHash('sha256').update(raw).digest('hex'),pngSHA:createHash('sha256').update(png).digest('hex'),draws:beauty.draws,tris:beauty.tris,camera:shot.camera,geometry:shot.geometry,depth:shot.depth,components};
  frames[kind+'-'+name]={row,raw};report.images.push(row);
 }
 const depthRows=await p.evaluate(()=>window.__wm63NearDepth());
 await writeFile(resolve(dir,kind+'-near-depth-programs.json'),JSON.stringify({cap,depthRows},null,2));
 console.log('native shadow program witness',cap,kind,JSON.stringify(depthRows));
 assert.equal(depthRows.length,2);for(const d of depthRows){assert.ok(d.linked&&d.hit>25&&budget(d,cap),'real near cutout depth program must rasterize');
 assert.equal(d.strata,kind==='candidate');assert.equal(d.wind,kind==='candidate');if(kind==='candidate')assert.equal(d.order,true);}
 (report.nearDepth??={})[kind]=depthRows;
 for(const f of features){const records=ledger.filter(a=>a[0]===f).map(a=>a[1]);assert.deepEqual(records,kind==='baseline'?[]:[kind==='offline'?404:200],kind+' actual HTTP '+f);}
 report.receipts[kind]=ledger.filter(x=>features.includes(x[0]));assert.deepEqual(errs,[]);assert.deepEqual(serverErrors,[]);
 }finally{await p.close();}}
 // Finally open the ordinary no-query entry, without camera/source injection,
 // and use only UI, keyboard and the user-facing diagnostic to prove controls.
 mode='literal';ledger=[];const user=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1}),problems=[];
 try{
 user.on('pageerror',e=>problems.push(String(e)));user.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|too many|validate_status|invalid_operation/i.test(m.text()))problems.push(m.text());});
 await user.addInitScript(cap=>{const p=WebGL2RenderingContext.prototype,g=p.getParameter;p.getParameter=function(v){const n=g.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS)return cap===16?Math.min(16,n):n;return v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&cap===16?Math.min(32,n):n;};},cap);
 const wait=(fn,arg=null)=>user.waitForFunction(fn,arg,{timeout:120000});
 await user.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});assert.equal(new URL(user.url()).search,'');
 await user.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:120000});
 await wait(()=>document.querySelector('#game')?.dataset.renderer==='webgl'&&document.querySelector('#intro').hidden);
 const map=async()=>{await user.keyboard.press('KeyM');await user.locator('#journal[open]').waitFor();};
 await map();assert.equal(await user.locator('#quality').inputValue(),'auto');await user.locator('#quality').selectOption('1');await user.locator('#close').click();
 const diag=async()=>{await map();const x=JSON.parse(await user.locator('#terrainDiag').textContent());await user.locator('#close').click();return x;};
 const ready=async()=>{let d;for(let i=0;i<24;i++){d=await diag();if(d.scan===(cap===16?'ready':'full'))break;await user.waitForTimeout(500);}
  assert.equal(d.api,'WebGL2');assert.equal(d.release,'v63');assert.equal(d.fragmentUnits,cap);assert.equal(d.mode,cap===16?'compatible':'full');assert.equal(d.scan,cap===16?'ready':'full');
  assert.ok(Object.values(d.groups).filter(Boolean).every(x=>x.linked&&x.within&&x.samplers<=cap));return d;};
 const dist=(a,b)=>Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z);
 const step=async(n,d)=>{await user.keyboard.down('KeyW');try{await wait(k=>parseInt(document.querySelector('#velocity').textContent)>k,n);await user.waitForTimeout(d);}finally{await user.keyboard.up('KeyW');}};
 const start=await ready();assert.equal(await user.locator('#mode').textContent(),'Đi bộ');let walking=start;for(let i=0;i<4&&dist(start,walking)<1;i++){await step(0,400);walking=await diag();}
 assert.ok(dist(start,walking)>=1);await user.keyboard.press('KeyE');await wait(()=>document.querySelector('#mode').textContent==='Lái xe');
 const car=await diag();await step(6,850);await user.keyboard.down('Space');try{await wait(()=>document.querySelector('#velocity').textContent==='0 km/h');}finally{await user.keyboard.up('Space');}
 const stopped=await diag();assert.ok(dist(car,stopped)>1);await user.keyboard.press('KeyC');await wait(()=>document.querySelector('#status').textContent==='Góc nhìn thứ nhất');await user.keyboard.press('KeyC');await wait(()=>document.querySelector('#status').textContent==='Góc nhìn thứ ba');
 await user.keyboard.press('KeyE');await wait(()=>document.querySelector('#mode').textContent==='Đi bộ');await map();await user.locator('#close').click();
 assert.ok(await user.evaluate(()=>typeof window.__wmJoinReady==='undefined'&&typeof window.__wm63Components==='undefined'));
 assert.deepEqual(problems,[]);report.literal={cap,release:start.release,walking:dist(start,walking),driving:dist(car,stopped),braked:true,view:true,map:true,exited:true};
 }finally{await user.close();}
 for(const name of Object.keys(poses)){
  const a=frames['baseline-'+name],b=frames['candidate-'+name];assert.deepEqual(a.row.camera,b.row.camera);assert.deepEqual(a.row.geometry,b.row.geometry);assert.equal(a.raw.length,b.raw.length);
  let changed=0;for(let i=0;i<a.raw.length;i+=4){assert.equal(a.raw[i+3],255);assert.equal(b.raw[i+3],255);if(Math.max(...[0,1,2].map(k=>Math.abs(a.raw[i+k]-b.raw[i+k])))>4)changed++;}
  const fraction=changed/(a.raw.length/4);if(name==='forest293'||name==='forest311')assert.ok(fraction>.035,'visible change at real western forest view '+name);
  report.paired[name]={changed,fraction,drawDelta:b.row.draws-a.row.draws,triDelta:b.row.tris-a.row.tris};
 }
 assert.equal(report.images.length,12);await writeFile(resolve(dir,'measured.json'),JSON.stringify(report,null,2));console.log('Native v63 vs actual pinned v62, component 404s, ground depth and source-clock-matched camera',cap,report.paired);
}finally{await browser?.close();await new Promise(r=>server.close(r));}
