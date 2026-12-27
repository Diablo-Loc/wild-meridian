import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';
import {replyHistoricalPassResource} from './historical-pass-scenery.mjs';
import {isolateHistoricalGround} from './historical-ground-fixture.mjs';
// Native before/after gate against the exact published v52 tree. No shipped
// game/debug API; the local test server only pauses actual renders and reads
// original scene geometry/material state. Optional matched timings are software
// WebGL; they are not measurements of a user's GPU or hardware FPS.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve,dirname,extname,sep} from 'node:path';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {stagePassFlora,textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
const base=resolve(process.env.WM_BOTANY_BASE??'../wm-v53-understory-base/dist'),root=resolve('dist'),out=resolve(process.env.WM_BOTANY_OUT??'woodland-botany-proof'),pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),bin=process.env.WM_CHROMIUM,W=Number(process.env.WM_BOTANY_WIDTH)||960,H=Math.round(W*9/16);
assert.equal(execFileSync('git',['-C',dirname(base),'rev-parse','HEAD:dist'],{encoding:'utf8'}).trim(),'a888325e05c263c5de8948dc96736c385fd8afd3','exact v52 production terrain, foliage and moving sky oracle');
assert.equal(execFileSync('git',['-C',dirname(base),'rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim(),'c0c761d33e00f85daffede9dae855f46c0f4e26b','exact delivered v52 source tree');
const tick=1000/Number(execFileSync('getconf',['CLK_TCK'],{encoding:'utf8'}));
async function cpu(){const ids=(await readdir('/proc')).filter(n=>/^\d+$/.test(n)),m=new Map();await Promise.all(ids.map(async id=>{try{const s=await readFile('/proc/'+id+'/stat','utf8'),a=s.slice(s.lastIndexOf(')')+2).split(' ');m.set(+id,{p:+a[1],t:+a[11]+ +a[12]});}catch{}})); const f=new Set([process.pid]);for(let i=0;i<12;i++){let n=f.size;for(const [id,v]of m)if(f.has(v.p))f.add(id);if(f.size===n)break;}return [...f].reduce((t,id)=>t+(m.get(id)?.t??0),0)*tick;}
const pose=`
${textureProfileProbe}
window.__probe=(hide='',shot=true,inventory=false)=>{
 const gl=render.getContext(),tmp=new Uint8Array(4),draws=[],old=[];
 if(inventory)scene.traverse(o=>{if(o.isMesh){const prev=o.onBeforeRender;old.push([o,prev]);o.onBeforeRender=function(r,s,c,g,mat,group){const idx=g.index?.count??g.attributes.position.count,range=g.drawRange;const count=Math.max(0,Math.min(idx,range.count,group?.count??Infinity));if(c===cam)draws.push({name:o.name,visible:o.visible,count:o.isInstancedMesh?o.count:1,tris:count/3*(o.count??1),vertices:g.attributes.position.count,material:mat.name||mat.type,side:mat.side,alpha:mat.alphaTest,trans:mat.transparent});prev.call(this,r,s,c,g,mat,group);};}});
 // Witness the actual sampler rather than trusting the texture object's
 // CPU property. It is the last atlas draw in this settled opaque pass.
 let middleSampler=null;const mid=inventory?scene.children.find(o=>o.name==='Living plant middle LOD botanical atlas'&&o.visible&&o.count>0):null,drawInstanced=gl.drawElementsInstanced;
 if(mid)gl.drawElementsInstanced=function(...args){const props=render.properties.get(mid.material),program=props.currentProgram?.program;if(program&&program===gl.getParameter(gl.CURRENT_PROGRAM)){
  const unit=gl.getUniform(program,gl.getUniformLocation(program,'map')),saved=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE0+unit);const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  middleSampler={bound:render.properties.get(mid.material.map).__webglTexture===gl.getParameter(gl.TEXTURE_BINDING_2D),anisotropy:ext?gl.getTexParameter(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT):1,samples:gl.getParameter(gl.SAMPLES),coverage:gl.isEnabled(gl.SAMPLE_ALPHA_TO_COVERAGE)};gl.activeTexture(saved);}
  return drawInstanced.apply(gl,args);
 };
 gl.finish();const begin=performance.now();render.render(scene,cam);if(mid)gl.drawElementsInstanced=drawInstanced;gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,tmp);gl.finish();const ms=performance.now()-begin;
 for(const [o,prev]of old)o.onBeforeRender=prev;
 const x=render.info.render;return {ms,textureProfile:window.__wmTextureProfile(),middleSampler,draw:x.calls,tris:x.triangles,pose:cam.position.toArray(),quat:cam.quaternion.toArray(),hour,clock:worldClock(),alpha:tmp[3],links:window.__links,renderer:(()=>{const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'WebGL2';})(),size:[canvas.width,canvas.height],data:{...game.dataset},...(inventory?{draws}:{}),png:shot?canvas.toDataURL('image/png'):null};
};
window.__scene=scene;window.__stats=stats;
window.__botanyMotion=t=>stats.updateLivingFlora(cam.position.x,cam.position.z,t,1);
window.__botanyContacts=()=>{
 const m=new T.Matrix4(),r=new T.Vector3(),v=new T.Vector3(),rows=[];let minRoad=Infinity,maxRootError=0,nearRoots=0;
 for(const o of scene.children){
  if(!o.isInstancedMesh||!o.visible||o.count===0||!(o.userData.woodlandBotany||/^Living understory (weed[01]|fern[01]|grass3)$/.test(o.name)))continue;
  const g=o.geometry,p=g.attributes.position;let min=Infinity,maxHeight=0,minHeight=Infinity;
  for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);r.setFromMatrixPosition(m);const dist=Math.hypot(r.x-cam.position.x,r.z-cam.position.z);
   if(dist<8&&o.name.startsWith('Living ')){const f=stats.closeGroundSurface(r.x,r.z);maxRootError=Math.max(maxRootError,Math.abs(r.y+.013-f));nearRoots++;}
   maxHeight=Math.max(maxHeight,g.boundingBox.max.y*m.elements[5]);minHeight=Math.min(minHeight,g.boundingBox.max.y*m.elements[5]);
   for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k).applyMatrix4(m);min=Math.min(min,roadX(v.z)-v.x);}
  }
  minRoad=Math.min(minRoad,min);const program=render.properties.get(o.material).currentProgram;
  const map=program?.getUniforms().map.map;
  rows.push({name:o.name,newField:o.userData.woodlandBotany??null,count:o.count,faces:o.count*(g.index?.count??p.count)/3,minRoad:min,minHeight,maxHeight,opaque:!o.material.transparent&&o.material.depthWrite,alpha:o.material.alphaTest,shadow:o.receiveShadow,boundMap:!!map,texture:[o.material.map?.image?.width,o.material.map?.image?.height]});
 }
 return {rows,minRoad,maxRootError,nearRoots};
};
`;
const server=createServer(async(req,res)=>{try{const q=new URL(req.url,'http://localhost'),parts=q.pathname.split('/'),kind=parts[1],relative=parts.slice(2).join('/'),dir=kind==='base'?base:root,p='/'+(relative||'index.html'),f=resolve(dir,'.'+p);if(!f.startsWith(dir+sep))throw Error('outside');if(replyHistoricalRoadSeat(res,p,'botany-pinned'))return;if(p==='/woodland-colonies.mjs'){res.writeHead(404);res.end('Later colony mesh absent from original botany oracle');return;}if(replyHistoricalPassResource(res,p.slice(1)))return;if(p==='/vehicle-hero.mjs'){res.statusCode=404;res.end();return;}if(kind==='fallback'&&p==='/woodland-botany.mjs'||kind==='fallback-asset'&&p==='/media/woodland-botany/weed-color.webp'){res.statusCode=404;res.end();return;}let data=await readFile(f);
 if(p==='/game.mjs'){let s=String(data),mark='render.render(scene,cam)';assert.equal(s.split(mark).length,2);s=s.replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(window.__paused){window.__stopped=true;return;}requestAnimationFrame(frame);').replace(mark,`if(!window.__warm||window.__shot){render.render(scene,cam);window.__warm=true;if(window.__shot){window.__shot=false;window.__readyFrame=true;}}`);data=s+'\n'+pose+`window.__resume=()=>{window.__paused=false;window.__stopped=false;window.__shot=true;requestAnimationFrame(frame);};`;}
 // expose lazy scene AFTER setup by appending function not value (setup synchronous before appended).
 res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'})[extname(f)]??'application/octet-stream');res.end(data);
}catch(e){console.error('serve',req.url,String(e));res.statusCode=404;res.end();}});
await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage','--renderer-process-limit=1','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
const errors=[],url='http://127.0.0.1:'+server.address().port;
async function pageFor(kind,view,high=false){const p=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});await isolateHistoricalGround(p);await p.route('**/terrain-specializer.mjs',r=>r.abort());await p.route('**/east-pass-apron.mjs',r=>r.abort());await p.route('**/old-growth.mjs',r=>r.abort());await p.route('**/massif-stone.mjs',r=>r.abort());p.on('pageerror',e=>{errors.push(e.message);console.error('page',e.message)});p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|too many/i.test(m.text())){errors.push(m.text().slice(0,1000));console.error('console',m.text().slice(0,1000));}});await p.addInitScript(()=>{const old=WebGL2RenderingContext.prototype.linkProgram;window.__links=0;WebGL2RenderingContext.prototype.linkProgram=function(pr){window.__links++;return old.call(this,pr);};});p.settleFlora=view.startsWith('pass-')?await stagePassFlora(p):null;p.botanyRequests=[];p.botanyMissing=[];p.on('response',r=>{if((r.url().includes('/media/woodland-botany/')||r.url().endsWith('/woodland-botany.mjs'))&&r.status()===404)p.botanyMissing.push(r.url());});p.on('request',r=>{if(r.url().includes('/media/woodland-botany/'))p.botanyRequests.push(r.url());});await p.goto(url+'/'+kind+'/?qa=1&view='+view+'&graphics='+(high?'high':'balanced')+'&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});return p;}
async function ready(p,v,kind){if(p.settleFlora){p.floraWitness=await p.settleFlora();console.log('real flora load sequence',kind,v,p.floraWitness);}const pass=v.startsWith('pass-')||v==='cloud-study';await p.waitForFunction(({pass})=>{const d=document.querySelector('#game')?.dataset;return d?.drawn==='webgl'&&d.qaPassSky==='ready'&&d.qaBoughs==='ready'&&d.qaFarBoughs==='ready'&&d.qaShoulderBlend==='true'&&d.qaWestStandState==='ready'&&(!pass||d.qaLivingFlora==='ready'&&d.qaLivingFloraMiddleState==='ready'&&+d.qaLivingFloraMiddleCount>0&&d.qaRealFirState==='ready'&&d.qaRealFirMiddleState==='ready'&&d.qaMatureSoilState==='ready'&&d.qaFringeState==='ready'&&d.qaMontaneState==='ready'&&d.qaPassGroundActive==='true')},{pass},{timeout:150000});
 await p.evaluate(async()=>{const base=location.pathname;const [r,h,a,m]=await Promise.all(['road-surface.mjs','humus-floor.mjs','pass-apron.mjs','meadow-floor.mjs'].map(n=>import(base+n)));window.__assets=()=>r.roadPhotoState()==='ready'&&h.humusState()==='ready'&&a.apronPhotoState()==='ready'&&m.meadowFloorState()==='ready';});await p.waitForFunction(()=>window.__assets(),null,{timeout:90000});
 if(kind==='new'&&pass){await p.waitForFunction(async()=>{const m=await import(location.pathname+'woodland-botany.mjs');return m.botanyState()==='ready'&&window.__scene.children.filter(o=>o.userData?.woodlandBotany).length===3;},null,{timeout:120000});}
 if(kind==='fallback-asset'&&pass)await p.waitForFunction(async()=>{const m=await import(location.pathname+'woodland-botany.mjs');return m.botanyState()==='fallback'&&window.__scene.children.every(o=>!o.userData?.woodlandBotany);},null,{timeout:120000});
 if(v==='pass-293')await p.waitForFunction(()=>+document.querySelector('#game').dataset.qaWoodlandShade>0,null,{timeout:120000});p.textureWitness=await settleTextureProfile(p);console.log('settled real texture profile',kind,v,p.textureWitness);
 await p.evaluate(()=>{window.__readyFrame=false;window.__shot=true;});await p.waitForFunction(()=>window.__readyFrame,null,{timeout:120000});await p.evaluate(()=>{window.__paused=true;});await p.waitForFunction(()=>window.__stopped,null,{timeout:120000});}
async function grab(p,label,hide='',shot=true,inv=false){const start=await cpu(),f=await p.evaluate(([h,s,i])=>window.__probe(h,s,i),[hide,shot,inv]),end=await cpu();f.cpuMS=end-start;f.floraWitness=p.floraWitness;f.textureWitness=p.textureWitness;if(shot){await writeFile(resolve(out,label+'.png'),Buffer.from(f.png.split(',')[1],'base64'));delete f.png;await writeFile(resolve(out,label+'.json'),JSON.stringify(f,null,2));}return f;}
async function pixels(p,a,b,rect=null){
 const files=await Promise.all([a,b].map(async n=>'data:image/png;base64,'+(await readFile(resolve(out,n+'.png'))).toString('base64')));
 return p.evaluate(async({files,rect})=>{
  const images=await Promise.all(files.map(async s=>createImageBitmap(await(await fetch(s)).blob()))),cv=document.createElement('canvas');cv.width=images[0].width;cv.height=images[0].height;const c=cv.getContext('2d');
  const [x,y,w,h]=rect?rect.map((v,i)=>Math.floor(v*(i%2?cv.height:cv.width))):[0,0,cv.width,cv.height];
  const data=images.map(img=>{c.clearRect(0,0,cv.width,cv.height);c.drawImage(img,0,0);img.close();return c.getImageData(x,y,w,h).data;});
  let max=0,changed=0,alpha=255,sum=0;
  for(let i=0;i<data[0].length;i+=4){const a=[0,1,2].map(k=>Math.abs(data[0][i+k]-data[1][i+k]));max=Math.max(max,...a);changed+=Number(Math.max(...a)>3);sum+=a[0]+a[1]+a[2];alpha=Math.min(alpha,data[0][i+3],data[1][i+3]);}
  return {max,changed,alpha,mean:sum/(w*h*3),pixels:w*h,ratio:changed/(w*h)};
 },{files,rect});
}
const views=(process.env.WM_BOTANY_VIEWS??'pass-ground-feedback,pass-293,pass-feedback,pass-floor-close,pass-forest,shore,stars,pass-293:high').split(','),timing=(process.env.WM_BOTANY_TIMING??'').split(',');
const fallback=process.env.WM_BOTANY_FALLBACK==='1';
try{for(const item of views){
 const [view,arg]=item.split(':'),high=arg==='high',label=item.replace(':','-'),pages={},refs={},pass=view.startsWith('pass-'),kinds=fallback?['base','fallback','fallback-asset']:['base','new'];
 for(const kind of kinds){
  if(fallback&&!pass)continue;
  console.log('loading',label,kind);const p=pages[kind]=await pageFor(kind,view,high);await ready(p,view,kind);const f=refs[kind]=await grab(p,kind+'-'+label,'',true,true);
  console.log(kind,label,f.draw,f.tris,'flora',f.data.qaLivingFloraTriangles,f.data.qaLivingFloraTypes,f.renderer);
  assert.equal(f.alpha,255);assert.equal(f.textureProfile.pending.length,0,'all rendered textures retain settled graphics profile');assert.ok(f.textureProfile.sky.ready,'actual sky/water and light probe remain fully faded in');if(pass){assert.ok(f.middleSampler?.bound,'real middle plant atlas texture bound');assert.equal(f.middleSampler.anisotropy,f.textureProfile.expected,'actual GPU sampler uses settled profile');}if(high){assert.equal(f.data.qaGraphics,'1.5');assert.equal(f.data.qaLocalShadow,'true');}assert.ok(f.draw>20&&f.tris>200000); // the exact v52 star view intentionally draws only 40 batches
  if(kind==='new'&&pass){
   const co=await p.evaluate(()=>window.__botanyContacts());await writeFile(resolve(out,'contact-'+label+'.json'),JSON.stringify(co,null,2));
   assert.equal(co.rows.filter(r=>r.newField).length,3,'three replaced pre-existing pass batches');
   assert.ok(co.rows.every(r=>r.opaque&&r.alpha>=.24&&r.boundMap),'real cutout materials bound and depth writing');assert.ok(co.minRoad>5.48,'actual visible model vertices stay outside pavement');assert.ok(co.maxRootError<.10,'walking-near roots follow active detail terrain');assert.ok(co.nearRoots>0);if(high)assert.ok(co.rows.every(r=>r.shadow||r.name.startsWith('Pass forest grass')),'existing High receivers preserved');
   assert.ok(co.rows.some(r=>r.name.startsWith('Living understory ')&&r.count>3&&r.maxHeight-r.minHeight>.03),'actual mixed rooted source models vary in size');
  }
  if(kind==='fallback')assert.ok(p.botanyMissing.some(u=>u.endsWith('/woodland-botany.mjs')),'actual missing botanical module request returned HTTP 404');
  if(kind==='fallback-asset')assert.ok(p.botanyMissing.some(u=>u.endsWith('/media/woodland-botany/weed-color.webp')),'actual missing botanical photo request returned HTTP 404');
  if(!pass&&kind==='new')assert.equal(p.botanyRequests.length,0,'no botanical media outside pass');
 }
 const a=refs.base;
 for(const kind of kinds.slice(1)){
  if(!refs[kind])continue;const b=refs[kind],p=pages[kind];assert.deepEqual(a.pose,b.pose);assert.deepEqual(a.quat,b.quat);assert.equal(a.hour,b.hour);assert.deepEqual(a.size,b.size);
  assert.equal(a.data.qaGround,b.data.qaGround);assert.equal(a.data.qaCloseGround,b.data.qaCloseGround);
  const diff=await pixels(p,'base-'+label,kind+'-'+label);assert.equal(diff.alpha,255);console.log(kind,label,diff);
  if(kind==='new'&&pass){
   assert.ok(b.tris<a.tris*.95,'net lower actual submitted geometry');assert.ok(b.draw<=a.draw,'no new draw pass');assert.ok(diff.ratio>.012,'visible full-frame botanical change');
   if(view==='pass-ground-feedback'||view==='pass-feedback'){
    const road=await pixels(p,'base-'+label,kind+'-'+label,view==='pass-feedback'?[0,.82,1,.18]:[0,.48,.44,.52]);assert.ok(road.ratio<.001,'gravel roadway preserved, no material repaint or encroachment');console.log('road crop',road);
   }
   if(view==='pass-293'&&!high){
    await p.evaluate(()=>window.__botanyMotion(15.5));const motion=await grab(p,'stationary-'+label);assert.deepEqual(motion.pose,b.pose);assert.deepEqual(motion.quat,b.quat);
    const d=await pixels(p,'new-'+label,'stationary-'+label,[0,.43,1,.57]);assert.ok(d.changed>30,'actual rooted leaves move without moving player/camera/sky clock');console.log('stationary botanical motion',d);
    await p.evaluate(()=>window.__botanyMotion(14));
   }
  }else{
   assert.equal(a.draw,b.draw);assert.equal(a.tris,b.tris);for(const k of ['qaLivingFloraCount','qaLivingFloraMiddleCount','qaLivingFloraTriangles','qaLivingFloraTypes'])assert.equal(a.data[k],b.data[k],k+' exact fallback counts');assert.ok(diff.ratio<.001&&diff.mean<.5,'same native scene without botanical upgrade (allow only minute independent-raster rounding, never meaningful scene changes)');
  }
 }
 if(timing.includes(label)&&pages.new){
  const b='new',a='base';for(const k of [a,b,b,a])await grab(pages[k],'warm','',false);
  const stable=Object.fromEntries(await Promise.all([a,b].map(async k=>[k,(await grab(pages[k],'warm','',false)).links])));const rows=[];
  for(let n=0;n<+(process.env.WM_BOTANY_BLOCKS??6);n++){
   for(const k of n%2?[b,a,a,b]:[a,b,b,a]){const f=await grab(pages[k],'timed','',false);assert.equal(f.links,stable[k]);assert.equal(f.draw,refs[k].draw);assert.equal(f.tris,refs[k].tris);assert.deepEqual(f.pose,refs[k].pose);rows.push({block:n,kind:k,ms:f.ms,cpuMS:f.cpuMS,draw:f.draw,tris:f.tris,links:f.links});}
   console.log('matched software timing',label,n,rows.slice(-4));await writeFile(resolve(out,label+'-timing.json'),JSON.stringify(rows,null,2));
  }
 }
 for(const p of Object.values(pages))await p.close();assert.deepEqual(errors,[]);
}}finally{await browser.close();server.close();}
