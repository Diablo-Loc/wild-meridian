import {replyHistoricalRoadSeat} from './historical-roadseat-isolation.mjs';
// Actual paired v51 vs moving-cloud full game. Test server creates two
// resident instances of the actual production dome/water materials. It switches
// only these materials, with identical geometry/clock/lighting. No shipped hook.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve,dirname,extname,sep} from 'node:path';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=resolve('dist'),base=resolve(process.env.WM_SKY_BASE??'../wm-profile53/dist'),out=resolve(process.env.WM_SKY_OUT??'sky-proof'),pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),bin=process.env.WM_CHROMIUM,W=Number(process.env.WM_SKY_WIDTH)||960,H=Math.round(W*9/16);
const tick=1000/Number(execFileSync('getconf',['CLK_TCK'],{encoding:'utf8'}));
async function cpu(){
 const ids=(await readdir('/proc')).filter(n=>/^\d+$/.test(n)),m=new Map();
 await Promise.all(ids.map(async id=>{try{const s=await readFile('/proc/'+id+'/stat','utf8'),a=s.slice(s.lastIndexOf(')')+2).split(' ');m.set(+id,{p:+a[1],t:+a[11]+ +a[12]});}catch{}}));
 const f=new Set([process.pid]);for(let i=0;i<12;i++){let n=f.size;for(const [id,v]of m)if(f.has(v.p))f.add(id);if(f.size===n)break;}
 return [...f].reduce((t,id)=>t+(m.get(id)?.t??0),0)*tick;
}
const alternate=`
 const oldDrift={value:new T.Vector2()};
 if(advanced){
 const legacy=await Promise.all([plate('low'),plate('high')]);
 const original=materials.map(m=>{const n=m.clone();n.uniforms={...m.uniforms,lowSky:{value:legacy[0]},highSky:{value:legacy[1]},skyDrift:oldDrift};n.fragmentShader=m.fragmentShader.replace(advanced.source,photoSource);return n;});
 const meshes=[];scene.traverse(o=>{const i=materials.indexOf(o.material);if(i>=0)meshes.push({o,i});});
 window.__skySelect=v=>{for(const {o,i} of meshes)o.material=v==='base'?original[i]:materials[i];};
 window.__skyTextures=()=>[...materials,...original].map(m=>[m.uniforms.lowSky.value.image.width,m.uniforms.highSky.value.image.width]);
 window.__skyMaterials=meshes;
 }
`;
const pose=`
window.__setSkyView=(n,h,t=14)=>{
 const v=visualCheck('?view='+n);if(!v)throw Error(n);
 fixedView=v;Object.assign(p,{x:v.x,z:v.z,yaw:v.yaw});
 const parked=spawn(v.stop);car.x=roadX(parked.z+3)+1;car.z=parked.z+3;car.yaw=Math.atan((roadX(car.z-5)-roadX(car.z))/5);
 freeYaw=v.yaw;pitch=v.pitch;hour=h??v.hour;clock=t;timeIdx=v.time;cameraInit=true;game.dataset.visualView=n;
 window.__skyTime=t;
};
window.__skyStill=(v,t,shot=true,isolated=false)=>{
 const gl=render.getContext(),tmp=new Uint8Array(4);
 if(window.__skySelect)window.__skySelect(v);
 if(t!==undefined)atmo(t,hour,cam,basinMist(mist,camera.y,smooth(-.15,.14,Math.sin((hour-6)*Math.PI/12))));
 const vis=[];
 if(isolated){
  scene.traverse(o=>{if(o.isMesh&&!window.__skyMaterials.some(q=>q.o===o)){vis.push([o,o.visible]);o.visible=false;}});
 }
 gl.finish();const begin=performance.now();
 render.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,tmp);gl.finish();
 const ms=performance.now()-begin;
 for(const [o,was]of vis)o.visible=was;
 const x=render.info.render;
 return {ms,draw:x.calls,tris:x.triangles,pose:cam.position.toArray(),quat:cam.quaternion.toArray(),hour,clock:t??window.__skyTime??worldClock(),alpha:tmp[3],links:window.__skyLinks,renderer:(()=>{const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'WebGL2';})(),png:shot?canvas.toDataURL('image/png'):null};
};
`;
const server=createServer(async(req,res)=>{try{
 const q=new URL(req.url,'http://localhost'),parts=q.pathname.split('/'),legacy=parts[1]==='v51',relative=legacy||parts[1]==='fallback'||parts[1]==='fallback-plate'||parts[1]==='native'?parts.slice(2).join('/'):parts.slice(1).join('/'),dir=legacy?base:root,p='/'+(relative||'index.html'),f=resolve(dir,'.'+p);
 if(!f.startsWith(dir+sep))throw Error('outside');
 if(process.env.WM_SKY_FALLBACK==='1'&&replyHistoricalRoadSeat(res,p,'sky-v51-pinned'))return;
 let data=await readFile(f);
 // Keep independent known v51 and real optional-blocked routes, and paired
 // route. Gate only the paired materials; never alter actual rendered geometry.
 const fallback=parts[1]==='fallback'||parts[1]==='fallback-plate',unmodified=parts[1]==='native';
 if(p==='/massif-stone.mjs'||p==='/old-growth.mjs'||p==='/vehicle-hero.mjs'||p==='/terrain-specializer.mjs'||p==='/east-pass-apron.mjs'||p==='/woodland-botany.mjs'||parts[1]==='fallback'&&p==='/moving-sky.mjs'||parts[1]==='fallback-plate'&&p==='/media/moving-sky/day.webp'){res.statusCode=404;res.end();return;}
 if(!legacy&&!fallback&&!unmodified&&p==='/pass-skylight.mjs'){
  let s=String(data);
  const a="scene.add(probe);scene.userData.passSky='ready';";
  assert.ok(s.includes(a));s=s.replace(a,alternate+a);
  s=s.replace('extras.skyDrift.value.fromArray(driftNow);','extras.skyDrift.value.fromArray(driftNow);oldDrift.value.fromArray(drift(t));');data=s;
 }
 if(p==='/game.mjs'){
  let s=String(data),mark='render.render(scene,cam)';assert.equal(s.split(mark).length,2);
  s=s.replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false');
  s=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(window.__skyPaused){window.__skyStopped=true;return;}requestAnimationFrame(frame);');
  s=s.replace('atmo(worldClock(),hour,cam,fog)','atmo(window.__skyTime??worldClock(),hour,cam,fog)');
  s=s.replace(mark,`if(!window.__skyWarm||window.__skyShot){render.render(scene,cam);window.__skyWarm=true;if(window.__skyShot){window.__skyShot=false;window.__skyReadyFrame=true;}}`);
  data=s+pose+`window.__resumeSky=()=>{window.__skyPaused=false;window.__skyStopped=false;window.__skyShot=true;requestAnimationFrame(frame);};window.__skyState=()=>({...game.dataset,moving:scene.userData.movingSky,links:window.__skyLinks});`;
 }
 res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'})[extname(f)]??'application/octet-stream');res.end(data);
}catch(e){console.error('serve',req.url,String(e));res.statusCode=404;res.end();}});
await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--disable-dev-shm-usage','--renderer-process-limit=1','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):await pw.firefox.launch({headless:false});
const errors=[];
const url='http://127.0.0.1:'+server.address().port;
const raw=process.env.WM_SKY_VIEWS??'bay-north,bay-east,bay-north:11.5,bay-east:11.5,shore,dusk,stars,pass-293,pass-feedback,pass-ground-feedback,cloud-study';
const views=raw.split(',');
async function pageFor(kind='paired',view='bay-east'){
 const p=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});p.on('pageerror',e=>{errors.push(e.message);console.error('page',e.message)});p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|too many/i.test(m.text())){errors.push(m.text().slice(0,1000));console.error('console',m.text().slice(0,1000));}});
 await p.addInitScript(()=>{const old=WebGL2RenderingContext.prototype.linkProgram;window.__skyLinks=0;WebGL2RenderingContext.prototype.linkProgram=function(pr){window.__skyLinks++;return old.call(this,pr);};});
 await p.goto(url+(kind==='paired'?'':'/'+kind)+'/?qa=1&view='+view+'&graphics=balanced&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});
 return p;
}
async function ready(p,v,kind='paired'){
 const pass=v.startsWith('pass-')||v==='cloud-study';
 await p.waitForFunction(({pass,kind})=>{
  const d=document.querySelector('#game')?.dataset;const s=window.__skyState?.();
  return d?.drawn==='webgl'&&d.qaPassSky==='ready'&&d.qaBoughs==='ready'&&d.qaFarBoughs==='ready'&&d.qaShoulderBlend==='true'&&d.qaWestStandState==='ready'&&(!pass||d.qaLivingFlora==='ready'&&d.qaLivingFloraMiddleState==='ready'&&d.qaMontaneState==='ready'&&d.qaPassGroundActive==='true')&&(kind==='paired'?s?.moving==='ready'&&typeof window.__skySelect==='function':kind.startsWith('fallback')?s?.moving==='v51':kind==='native'?s?.moving==='ready':true);
 },{pass,kind},{timeout:100000});
 await p.evaluate(async()=>{const r=await import(location.pathname.includes('v51')?'/v51/road-surface.mjs':location.pathname.includes('fallback-plate')?'/fallback-plate/road-surface.mjs':location.pathname.includes('fallback')?'/fallback/road-surface.mjs':location.pathname.includes('native')?'/native/road-surface.mjs':'/road-surface.mjs'),h=await import(location.pathname.includes('v51')?'/v51/humus-floor.mjs':location.pathname.includes('fallback-plate')?'/fallback-plate/humus-floor.mjs':location.pathname.includes('fallback')?'/fallback/humus-floor.mjs':location.pathname.includes('native')?'/native/humus-floor.mjs':'/humus-floor.mjs');window.__skyAssets=()=>r.roadPhotoState()==='ready'&&h.humusState()==='ready';});
 await p.waitForFunction(()=>window.__skyAssets(),null,{timeout:80000});
 if(v==='pass-293')await p.waitForFunction(()=>+document.querySelector('#game').dataset.qaWoodlandShade>0,null,{timeout:110000});
 await p.waitForTimeout(750);
 await p.evaluate(()=>{window.__skyReadyFrame=false;window.__skyShot=true;});
 await p.waitForFunction(()=>window.__skyReadyFrame,null,{timeout:90000});
 await p.evaluate(()=>{window.__skyPaused=true;});await p.waitForFunction(()=>window.__skyStopped,null,{timeout:90000});
}
async function grab(p,label,variant,t=14,shot=true,isolated=false){
 const start=await cpu(),f=await p.evaluate(([v,t,s,i])=>window.__skyStill(v,t,s,i),[variant,t,shot,isolated]),end=await cpu();f.cpuMS=end-start;
 if(shot){await writeFile(resolve(out,label+'.png'),Buffer.from(f.png.split(',')[1],'base64'));delete f.png;await writeFile(resolve(out,label+'.json'),JSON.stringify(f,null,2));}
 return f;
}
async function pixels(p,a,b,rows=H){
 const files=await Promise.all([a,b].map(async n=>'data:image/png;base64,'+(await readFile(resolve(out,n+'.png'))).toString('base64')));
 return p.evaluate(async({files,rows})=>{
  const images=await Promise.all(files.map(async s=>createImageBitmap(await(await fetch(s)).blob())));
  const cv=document.createElement('canvas');cv.width=images[0].width;cv.height=rows;const ctx=cv.getContext('2d');
  const pixels=images.map(img=>{ctx.clearRect(0,0,cv.width,cv.height);ctx.drawImage(img,0,0);img.close();return ctx.getImageData(0,0,cv.width,cv.height).data;});
  let max=0,changed=0,changed2=0,alpha=255,mean=0;
  for(let i=0;i<pixels[0].length;i+=4){
   const d=[0,1,2].map(k=>Math.abs(pixels[0][i+k]-pixels[1][i+k])),m=Math.max(...d);
   max=Math.max(max,m);changed+=Number(m>3);changed2+=Number(m>2);alpha=Math.min(alpha,pixels[0][i+3],pixels[1][i+3]);mean+=d[0]+d[1]+d[2];
  }
  return {max,changed,changed2,alpha,mean:mean/(pixels[0].length*.75),pixels:pixels[0].length/4};
 },{files,rows});
}
function pair(a,b){assert.equal(a.draw,b.draw);assert.equal(a.tris,b.tris);assert.deepEqual(a.pose,b.pose);assert.deepEqual(a.quat,b.quat);assert.equal(a.hour,b.hour);assert.equal(a.clock,b.clock);assert.equal(a.alpha,255);assert.equal(b.alpha,255);}
try{
 if(process.env.WM_SKY_FALLBACK==='1'){
  const v='bay-east';
  assert.equal(execFileSync('git',['-C',dirname(base),'rev-parse','HEAD:dist'],{encoding:'utf8'}).trim(),'17302a22514ab95cfd30d543a616435beda17bfd','fallback oracle must be exact v51 dist');
  let reference;
  for(const k of ['v51','fallback','fallback-plate','native']){
   const p=await pageFor(k,v);await ready(p,v,k);const frame=await grab(p,'independent-'+k,'base');
   if(k==='v51')reference=frame;else{
    pair(reference,frame);const diff=await pixels(p,'independent-v51','independent-'+k);assert.equal(diff.alpha,255);
    if(k==='native')assert.ok(diff.changed>diff.pixels*.08);else assert.ok(diff.max<=1,'v51 fallback image must be indistinguishable to one raster quantization step');
    console.log('independent',k,diff);
   }
   await p.close();
  }
  assert.deepEqual(errors,[]);
 }else{
 const [first]=views[0].split(':'),p=await pageFor('paired',first);
 for(let j=0;j<views.length;j++){
  const [v,s]=views[j].split(':'),hour=s===undefined?undefined:Number(s),name=views[j].replace(':','-');
  if(j||hour!==undefined)await p.evaluate(([v,h])=>{window.__setSkyView(v,h,14);window.__resumeSky();},[v,hour]);
  await ready(p,v);
  const a=await grab(p,'base-'+name,'base'),b=await grab(p,'new-'+name,'new');pair(a,b);const diff=await pixels(p,'base-'+name,'new-'+name);assert.equal(diff.alpha,255);
  if(name.includes('-23')||v==='stars'||v==='pass-ground-feedback')assert.ok(diff.max<=1,'night and downward no-sky pixels unchanged');
  else if(v==='pass-293'||v==='pass-feedback')assert.ok(diff.changed>diff.pixels*.001);
  else assert.ok(diff.changed>diff.pixels*.05,'substantial native photographic sky shape');
  console.log('paired',name,b.draw,b.tris,b.renderer,'links',a.links,b.links,diff);
  if(v==='cloud-study'||name==='bay-east'){
   for(const mode of ['base','new'])await grab(p,mode+'-'+name+'-24',mode,24);
   const oldMotion=await pixels(p,'base-'+name,'base-'+name+'-24',Math.floor(H/3)),newMotion=await pixels(p,'new-'+name,'new-'+name+'-24',Math.floor(H/3));
   assert.ok(newMotion.changed2>oldMotion.changed2&&newMotion.mean>oldMotion.mean,'more visible time-only sky movement');
   console.log('stationary motion',name,oldMotion,newMotion);
  }
  if((process.env.WM_SKY_TIMING??'').split(',').includes(name)){
   for(const mode of ['base','new','new','base'])await grab(p,'warm',mode,14,false);
   const stable=(await grab(p,'warm','new',14,false)).links,rows=[];
   for(let block=1;block<=(Number(process.env.WM_SKY_BLOCKS)||6);block++){
    for(const mode of block%2?['base','new','new','base']:['new','base','base','new']){
     const q=await grab(p,'timed',mode,14,false);assert.equal(q.draw,a.draw);assert.equal(q.tris,a.tris);assert.equal(q.links,stable);rows.push({block,mode,...q});}
    console.log('timing',name,block,rows.slice(-4).map(r=>[r.mode,Math.round(r.ms),r.cpuMS]));await writeFile(resolve(out,name+'-timing.json'),JSON.stringify(rows,null,2));
   }
   if(process.env.WM_SKY_ISOLATED==='1'){
    let isolatedRows=[];
    for(const mode of ['base','new','base','new'])await grab(p,'warm',mode,14,false,true);
    for(let block=1;block<=4;block++){
     for(const mode of block%2?['base','new','new','base']:['new','base','base','new']){
      const q=await grab(p,'timed',mode,14,false,true);assert.equal(q.links,stable);isolatedRows.push({block,mode,...q});}
     console.log('isolated sky/water timing only',name,block,isolatedRows.slice(-4).map(r=>[r.mode,Math.round(r.ms),r.cpuMS]));await writeFile(resolve(out,name+'-isolated.json'),JSON.stringify(isolatedRows,null,2));
    }
   }
  }
  assert.deepEqual(errors,[]);
 }
 await p.close();
 }
}finally{await browser.close();server.close();}
