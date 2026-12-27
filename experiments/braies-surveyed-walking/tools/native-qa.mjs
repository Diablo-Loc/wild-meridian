// Actual Firefox/WebGL2 gate only. No mock frame, synthetic pixels or fake shader link.
import assert from 'node:assert/strict';
import {access,mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {servePilot} from './local-server.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(process.env.WM_PILOT_QA_OUT||join(root,'qa-native'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const json=(p,v)=>writeFile(join(out,p),JSON.stringify(v,null,2)+'\n');
await mkdir(out,{recursive:true});
let firefox,exe;
try{
 const req=createRequire(import.meta.url);({firefox}=req(process.env.WM_PLAYWRIGHT_PACKAGE||'playwright'));
 exe=process.env.WM_FIREFOX||firefox.executablePath(); await access(exe);
 if(!process.env.DISPLAY)throw Error('No X11 DISPLAY. Use tools/run-native-xvfb.sh with existing Xvfb.');
}catch(e){await json('native-unavailable.json',{status:'UNTESTED_NATIVE',reason:String(e.message),executable:exe??null,screenshots:0,claims:'No WebGL render, shaders, controls or hardware FPS verified.'});console.error('UNTESTED_NATIVE: '+e.message);process.exit(77);}
const caps=(process.env.WM_PILOT_CAPS||'16,32').split(',').map(Number);
assert(caps.length&&caps.every(c=>c===16||c===32),'caps must be 16,32');
const dims={width:960,height:540},server=await servePilot(),results=[];
const get=page=>page.evaluate(()=>window.__braiesPilot.diagnostics());
const inspect=page=>page.evaluate(()=>({state:window.__braiesPilot.diagnostics(),spatial:window.__braiesPilot.spatial()}));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const verify=(d,c)=>{
 assert.equal(d.native,'WebGL2');assert.equal(d.cap,c);
 assert.equal(d.terrainState,'ready');assert.equal(d.canopyState,'ready');
 assert(d.ready&&d.started&&d.witness);assert.equal(d.geometry.nativeFaces,12482);assert.equal(d.geometry.landFaces,9682);assert.equal(d.geometry.waterFaces,17);assert.equal(d.geometry.provisionalShoreFaces,758);
 assert(d.groundProgram?.linked);assert.equal(d.groundProgram.samplers,2);assert(d.groundProgram.names.includes('pilotColor')&&d.groundProgram.names.includes('pilotSurface'));
 assert(d.shaders.length>=3&&d.shaders.every(s=>s.linked&&s.samplers<=c));assert.equal(d.glErrors.length,0,JSON.stringify(d.glErrors));
 const t=d.canopyCounts;assert.equal(t.nearTrees+t.midTrees+t.farTrees,778);assert(t.nearFaces<=72000&&t.midFaces<=42000&&t.faces<=128004&&t.draws<=7&&t.shadowDraws===0);
 assert(Math.abs(d.camera[1]-d.position.y-1.68)<1e-5);assert(Math.abs(d.camera[0]-d.position.x)<1e-6&&Math.abs(d.camera[2]-d.position.z)<1e-6);
};
async function pose(page,q){return page.evaluate(q=>window.__braiesPilot.pose(q),q);}
async function capture(page,label,c,{fallback=false}={}){
 const a=await page.evaluate(()=>window.__braiesPilot.capture());
 assert.equal(a.width,960);assert.equal(a.height,540);assert.equal(a.glError,0);
 if(!fallback)verify(a.state,c);
 const bytes=Buffer.from(a.rgba,'base64');assert.equal(bytes.length,960*540*4);
 const colors=new Set;for(let i=0;i<bytes.length;i+=4){assert.equal(bytes[i+3],255,'transparent actual drawing buffer pixel');if(i%128===0)colors.add(bytes.readUInt32LE(i));}assert(colors.size>100,'actual color framebuffer lacks geometry detail');
 const png=Buffer.from(a.png.split(',')[1],'base64'),prefix='cap'+c+'-'+label;await writeFile(join(out,prefix+'-canvas.png'),png);await writeFile(join(out,prefix+'-rgba.gz'),gzipSync(bytes,{level:3}));
 await page.screenshot({path:join(out,prefix+'-hud.png'),timeout:90000});
 const receipt={label,actual:true,width:a.width,height:a.height,rgbaSha256:sha(bytes),pngSha256:sha(png),alpha255:bytes.length/4,sampledUniqueColors:colors.size,glError:a.glError,state:a.state};
 await json(prefix+'.json',receipt);return receipt;
}
async function launch(cap,{fallback=false}={}){
 const browser=await firefox.launch({headless:false,executablePath:exe,timeout:90000});
 try{
 const page=await browser.newPage({viewport:dims,deviceScaleFactor:1});const errors=[],requests=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>requests.push(r.url()));
 await page.addInitScript(c=>{const p=WebGL2RenderingContext.prototype,original=p.getParameter;p.getParameter=function(k){const value=original.call(this,k);if(k===this.MAX_TEXTURE_IMAGE_UNITS){window.__wmPhysicalFragmentLimit=value;return Math.min(c,value);}return value;};},cap);
 if(fallback){for(const g of ['**/ground-color-rgba8.bin','**/fir-near.brc'])await page.route(g,r=>r.fulfill({status:404,contentType:'text/plain',body:'Intentional native optional asset 404'}));}
 await page.goto(server.url+'?qa=1',{waitUntil:'domcontentloaded',timeout:90000});
 await page.waitForFunction(()=>window.__braiesPilot?.diagnostics().ready&&document.querySelector('#begin')&&!document.querySelector('#begin').disabled,{},{timeout:120000});
 assert((await page.evaluate(()=>window.__wmPhysicalFragmentLimit))>=cap,'actual hardware/software context cannot meet requested cap');
 await page.bringToFront();await page.locator('#begin').click();await page.waitForFunction(()=>window.__braiesPilot.diagnostics().started&&document.hasFocus(),{},{timeout:30000});
 const initial=await get(page),plan=await page.evaluate(()=>window.__braiesPilot.plan());assert.equal(plan.views.length,4);assert.equal(plan.cases.length,3);assert(plan.movement);
 if(fallback){assert.equal(initial.terrainState,'fallback');assert.equal(initial.canopyState,'far-fallback');assert.equal(initial.canopyCounts.farTrees,778);assert.equal(initial.geometry.landFaces,9682);assert(initial.shaders.every(s=>s.linked&&s.samplers<=cap));const receipt=await capture(page,'real-optional-404',cap,{fallback:true});assert.equal(errors.length,0,JSON.stringify(errors));assert(requests.every(u=>u.startsWith(server.url)));return {cap,fallback:true,initial,receipt,requests,errors};}
 verify(initial,cap);
 const views=[];for(const q of plan.views){await pose(page,q);const ray=await page.evaluate(q=>window.__braiesPilot.ray(q.x,q.z),q);assert(ray.walkable&&Number.isFinite(ray.rendered)&&Math.abs(ray.rendered-ray.source)<1e-5);views.push({...await capture(page,q.name,cap),ray});}
 const controls=[];for(const [key,dx,dz] of [['w',0,-1],['a',-1,0],['s',0,1],['d',1,0]]){
 await pose(page,plan.movement);const b=(await get(page)).position;await page.keyboard.down(key);
 try{await page.waitForFunction(({b,dx,dz})=>{const p=window.__braiesPilot.diagnostics().position;return (p.x-b.x)*dx+(p.z-b.z)*dz>.3;},{b,dx,dz},{timeout:30000});}finally{await page.keyboard.up(key);}
 const end=await inspect(page);assert(end.spatial.walkable&&!end.spatial.blocked);assert((end.state.position.x-b.x)*dx+(end.state.position.z-b.z)*dz>.3);assert(Math.abs(end.state.position.y-end.spatial.sourceY)<1e-5);controls.push({key,b,end});
 }
 await pose(page,plan.movement);await page.keyboard.press('Escape');const angles0=await page.evaluate(()=>window.__braiesPilot.angles());await page.mouse.move(480,270);await page.mouse.down();await page.mouse.move(550,302,{steps:5});await page.mouse.up();const angles1=await page.evaluate(()=>window.__braiesPilot.angles());assert(Math.abs(angles1.yaw-angles0.yaw)>.02,'literal mouse did not change yaw');
 const collisions=[];for(const q of plan.cases){
 await pose(page,q);const b=(await get(page)).position;await page.keyboard.down('w');
 try{await page.waitForFunction(b=>{const d=window.__braiesPilot.diagnostics(),p=d.position;return Math.hypot(p.x-b.x,p.z-b.z)>.5&&p.speed===0;},b,{timeout:45000});const f=(await get(page)).frameNumber;await page.waitForFunction(f=>window.__braiesPilot.diagnostics().frameNumber>f+4,f,{timeout:30000});const end=await inspect(page);assert(end.state.position.speed===0&&end.spatial.walkable&&!end.spatial.blocked);
 if(q.name==='water')assert(end.spatial.lakeDistance>=5.35-1e-4&&end.spatial.lakeDistance<5.88);
 if(q.name==='edge')assert(end.spatial.edgeMargin>=2.35-1e-4&&end.spatial.edgeMargin<2.8);
 if(q.name==='trunk'){const separation=dist(end.state.position,q.target)-q.target.r;assert(separation>=.35-1e-4&&separation<.8);}
 collisions.push({name:q.name,start:b,end,travel:dist(b,end.state.position)});
 }finally{await page.keyboard.up('w');}}
 verify(await get(page),cap);assert.equal(errors.length,0,JSON.stringify(errors));assert(requests.every(u=>u.startsWith(server.url)),'unexpected external network request');
 return {cap,physical:await page.evaluate(()=>window.__wmPhysicalFragmentLimit),views,controls,collisions,mouse:{angles0,angles1},requests,errors};
 }finally{await browser.close();}
}
try{for(const cap of caps){const r=await launch(cap);results.push(r);await json('cap'+cap+'-actual.json',r);}if(caps.includes(16)){const r=await launch(16,{fallback:true});results.push(r);await json('cap16-optional404-actual.json',r);}await json('native-result.json',{status:'PASS_ACTUAL_SOFTWARE_WEBGL2',renderer:'stock Firefox, software rendering when launcher sets LIBGL_ALWAYS_SOFTWARE=1',results,hardwareFPS:false});console.log('Native actual cap gates PASS',caps.join(','));}
catch(e){await json('native-result.json',{status:'FAIL',error:String(e.stack??e),results,hardwareFPS:false});throw e;}
finally{await server.close();}
