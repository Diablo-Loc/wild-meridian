// Actual standalone source lighting A/B. Same physics and source geometry in
// every arm; the QA-only sky/baseline branches are not a production feature.
// Exact real HTTP404 is served by this loopback server. No mock GPU pixels.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';import {readFile,stat,mkdir,writeFile,access} from 'node:fs/promises';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import {resolve,extname,sep} from 'node:path';import {gzipSync} from 'node:zlib';
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(process.env.WM_LIGHT_OUT||resolve(root,'qa-light-native')),hash=b=>createHash('sha256').update(b).digest('hex');
await mkdir(out,{recursive:true});
const json=(n,v)=>writeFile(resolve(out,n),JSON.stringify(v,null,2)+'\n');
const caps=(process.env.WM_LIGHT_CAPS||'16,32').split(',').map(Number),modes=(process.env.WM_LIGHT_MODES||'baseline,sky-only,on,photo404,alpha404').split(',');
assert(caps.every(c=>[16,32].includes(c))&&modes.every(m=>['baseline','sky-only','on','photo404','alpha404'].includes(m)));
const width=Number(process.env.WM_LIGHT_WIDTH||960),height=Math.round(width*9/16),expectedTrees=Number(process.env.WM_LIGHT_EXPECT_TREES||778);
let pw,exe;try{pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE||'playwright');exe=process.env.WM_FIREFOX||pw.firefox.executablePath();await access(exe);if(!process.env.DISPLAY)throw Error('No X11 actual native surface');}catch(e){await json('native-unavailable.json',{status:'UNTESTED_NATIVE',error:String(e),actualFrames:0});console.error('UNTESTED_NATIVE',e.message);process.exit(77);}
const ledgers={},types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.brc':'application/octet-stream','.bin':'application/octet-stream'};
let firRequests=0;const server=createServer(async(req,res)=>{let phase='literal',path='';
 try{const bits=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).split('/').filter(Boolean);if(['baseline','sky-only','on','photo404','alpha404'].includes(bits[0]))phase=bits.shift();path=bits.join('/')||'index.html';ledgers[phase]??=[];
  if((phase==='photo404'&&path==='media/pilot-light/day.webp')||(phase==='alpha404'&&path==='media/canopy/fir-needles.webp'&&++firRequests>1)){res.once('finish',()=>ledgers[phase].push([path,res.statusCode]));res.writeHead(404,{'content-type':'text/plain','cache-control':'no-store'});return res.end('actual optional resource not served');}
  const f=resolve(root,path);assert(f.startsWith(resolve(root)+sep));const st=await stat(f);assert(st.isFile());res.once('finish',()=>ledgers[phase].push([path,res.statusCode]));res.writeHead(200,{'content-type':types[extname(f)]??'application/octet-stream','content-length':st.size,'cache-control':'no-store'});res.end(await readFile(f));
 }catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
let browser;const results=[],frames=new Map();
const diagnostics=p=>p.evaluate(()=>window.__braiesPilot.diagnostics());
const verify=(a,c,mode)=>{
 assert.equal(a.native,'WebGL2');assert.equal(a.cap,c);assert(a.ready&&a.witness);assert.equal(a.terrainState,'ready');assert.equal(a.canopyState,'ready');
 assert(a.groundProgram?.linked&&a.groundProgram.samplers<=c);assert(a.shaders.length>=3&&a.shaders.every(p=>p.linked&&p.samplers<=c));assert.equal(a.glErrors.length,0,JSON.stringify(a.glErrors));
 assert.equal(a.geometry.landFaces,9682);assert.equal(a.canopyCounts.nearTrees+a.canopyCounts.midTrees+a.canopyCounts.farTrees,expectedTrees);assert.equal(a.canopyCounts.shadowDraws,0);
 if(mode==='on'){
  assert.equal(a.lighting.state,'ready');assert.equal(a.lighting.shadowState,'ready');assert.equal(a.lighting.bakes,1);assert.equal(a.lighting.shadow.casters,expectedTrees);assert.equal(a.lighting.shadow.perFrameCasterDraws,0);assert(a.lighting.static);
  assert(a.groundProgram.names.some(n=>/directionalShadowMap/i.test(n)),'actual native ground shadow sampler');assert(a.groundProgram.names.includes('braiesRootContact'),'actual localized root contact sampler');
 }else if(mode==='sky-only')assert.equal(a.lighting.state,'ready');
 else if(mode==='photo404'){assert.equal(a.lighting.state,'fallback');assert(!a.lighting.skyMap&&a.lighting.bakes===0);assert.equal(a.groundProgram.samplers,2);}
 else if(mode==='alpha404'){assert.equal(a.lighting.state,'ready');assert.equal(a.lighting.shadowState,'fallback');assert.equal(a.lighting.bakes,0);assert.equal(a.groundProgram.samplers,2);}
};
const pack=s=>Buffer.from(s,'base64');
async function newPage(c,mode){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status|invalid_operation|context lost/i.test(m.text()))errors.push(m.text());});p.on('request',r=>requests.push(r.url()));
 await p.addInitScript(c=>{const o=WebGL2RenderingContext.prototype,g=o.getParameter;o.getParameter=function(n){const v=g.call(this,n);if(n===this.MAX_TEXTURE_IMAGE_UNITS){window.__actualPhysicalFragmentLimit=v;return c===16?Math.min(16,v):v;}return n===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&c===16?Math.min(32,v):v;};},c);
 const q=mode==='baseline'?'?qa=1&lighting=baseline':mode==='sky-only'?'?qa=1&lighting=sky-only':mode==='literal'?'':'?qa=1';
 await p.goto(url+(mode==='literal'?'':mode+'/')+q,{waitUntil:'domcontentloaded',timeout:180000});await p.waitForFunction(()=>window.__braiesPilot?.diagnostics()?.ready,null,{timeout:240000});await p.locator('#begin').click({timeout:60000});
 await p.waitForFunction(mode=>{const d=window.__braiesPilot.diagnostics(),l=d.lighting;if(!d.started||d.frameNumber<=2||!d.groundProgram)return false;
 if(mode==='baseline')return !l;if(mode==='sky-only')return l?.state==='ready';
 if(mode==='on'||mode==='literal')return l?.shadowState==='ready'&&d.groundProgram.names.some(n=>/directionalShadowMap/i.test(n));
 if(mode==='photo404')return l?.state==='fallback'&&l?.shadowState==='fallback-sky';if(mode==='alpha404')return l?.shadowState==='fallback';return false;
 },mode,{timeout:120000});
 console.log('Actual native ready',c,mode,JSON.stringify((await diagnostics(p)).lighting));return {p,errors,requests};
}
function metrics(a,b){
 let n=0,delta=0,black=0,changed=0;const h=a.h,w=a.w;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,L=(p)=>.2126*p[i]+.7152*p[i+1]+.0722*p[i+2],A=L(a.raw),B=L(b.raw);if(Math.max(Math.abs(a.raw[i]-b.raw[i]),Math.abs(a.raw[i+1]-b.raw[i+1]),Math.abs(a.raw[i+2]-b.raw[i+2]))>4)changed++;if(y<h/2){n++;delta+=B-A;if(A>25&&B<12)black++;}}
 return {changedFraction:changed/(w*h),bottomMeanLumaDelta:delta/n,newBlackBottomFraction:black/n};
}
async function capture(p,c,mode,q){
 await p.evaluate(q=>window.__braiesPilot.pose(q),q);const a=await p.evaluate(()=>window.__braiesPilot.capture()),d=await p.evaluate(()=>window.__braiesPilot.depth());assert.equal(a.glError,0);assert.equal(d.glError,0);verify(a.state,c,mode);
 const raw=pack(a.rgba),depth=pack(d.rgba),png=Buffer.from(a.png.split(',')[1],'base64');assert.equal(raw.length,a.width*a.height*4);assert.equal(depth.length,d.w*d.h*4);
 for(let i=3;i<raw.length;i+=4)assert.equal(raw[i],255);let covered=0;for(let i=0;i<depth.length;i+=4)if(depth.readUInt32LE(i)!==0xffffffff)covered++;assert(covered>1000);
 const label='cap'+c+'-'+mode+'-'+q.name,receipt={label,rawSHA:hash(raw),depthSHA:hash(depth),pngSHA:hash(png),width:a.width,height:a.height,cap:c,depthCovered:covered,state:a.state,pose:q};
 await writeFile(resolve(out,label+'.png'),png);await writeFile(resolve(out,label+'.rgba.gz'),gzipSync(raw,{level:2}));await writeFile(resolve(out,label+'.depth-rgba.gz'),gzipSync(depth,{level:2}));await json(label+'.json',receipt);
 frames.set(label,{raw,depth,w:a.width,h:a.height,receipt});return receipt;
}
try{
 browser=await pw.firefox.launch({headless:false,executablePath:exe,firefoxUserPrefs:{'webgl.force-enabled':true,'webgl.disabled':false,'webgl.enable-webgl2':true}});
 for(const c of caps){const profile={cap:c,arms:{},comparisons:{},controls:null};firRequests=0;
  for(const mode of modes){const {p,errors,requests}=await newPage(c,mode);
   try{const plan=await p.evaluate(()=>window.__braiesPilot.plan());assert.equal(plan.views.length,4);const shots=[];
    for(const q of plan.views)shots.push(await capture(p,c,mode,q));
    if(mode==='on'){
     const a=await p.evaluate(()=>window.__braiesPilot.actualShadow());assert(a&&a.width===2048&&a.height===2048);const raw=pack(a.rgba);assert.equal(raw.length,2048*2048*4);let occupied=0;for(let i=0;i<raw.length;i+=4)occupied+=raw.readUInt32LE(i)!==0xffffffff;assert(occupied>1000&&occupied<2048*2048,'actual packed shadow depth map nonempty and bounded');await writeFile(resolve(out,'cap'+c+'-actual-static-shadow.rgba.gz'),gzipSync(raw,{level:2}));profile.shadow={width:a.width,height:a.height,sha:hash(raw),occupied,state:a.state};
     const up={...plan.views.find(v=>v.name==='walkable-near-shore'),name:'photographic-sky-fixed',pitch:1.04};
     await p.evaluate(()=>window.__braiesPilot.lightingTime(0));const n=await capture(p,c,mode,up);
     await p.evaluate(()=>window.__braiesPilot.lightingTime(40));const u=await capture(p,c,mode,{...up,name:'photographic-sky-moved'});assert.equal(n.depthSHA,u.depthSHA);assert.notEqual(n.rawSHA,u.rawSHA);assert.equal(u.state.lighting.bakes,1);profile.motion={fixed:n.rawSHA,moved:u.rawSHA,depth:n.depthSHA,bakes:u.state.lighting.bakes};
     if(plan.movement){
      await p.evaluate(q=>window.__braiesPilot.pose(q),plan.movement);const before=(await diagnostics(p)).position;await p.keyboard.down('w');await p.waitForFunction(b=>{const p=window.__braiesPilot.diagnostics().position;return Math.hypot(p.x-b.x,p.z-b.z)>.45;},before,{timeout:40000});await p.keyboard.up('w');await p.waitForFunction(()=>window.__braiesPilot.diagnostics().position.speed===0,null,{timeout:20000});const after=await diagnostics(p);assert(after.witness&&after.lighting.bakes===1);profile.controls={before,after:after.position,travel:Math.hypot(after.position.x-before.x,after.position.z-before.z),stopped:true};
     }
    }
    assert.equal(errors.length,0,JSON.stringify(errors));assert(requests.every(u=>u.startsWith(url)));profile.arms[mode]={shots,errors,requests,physical:await p.evaluate(()=>window.__actualPhysicalFragmentLimit)};
   }finally{await p.close();}
  }
  if(modes.includes('on')&&modes.includes('baseline')){
   for(const q of profile.arms.on.shots){const n=q.pose.name,a=frames.get('cap'+c+'-baseline-'+n),b=frames.get('cap'+c+'-on-'+n);assert(a.depth.equals(b.depth),n+' exact native geometry depth');assert.deepEqual(a.receipt.state.geometry,b.receipt.state.geometry);assert.deepEqual(a.receipt.state.camera,b.receipt.state.camera);profile.comparisons[n]=metrics(a,b);}
  }
  if(modes.includes('on')&&modes.includes('sky-only')){
   let visible=0;
   for(const q of profile.arms.on.shots){const n=q.pose.name,a=frames.get('cap'+c+'-sky-only-'+n),b=frames.get('cap'+c+'-on-'+n);assert(a.depth.equals(b.depth),n+' direct-shadow only exact depth');const m=metrics(a,b);assert(m.newBlackBottomFraction<.02,n+' excessive new crushed dark bottom pixels');if(m.changedFraction>.035)visible++;(profile.comparisons[n]??={}).solarShadow=m;}
   assert(visible>=2,'actual direct-shadow contribution must be visible in at least two source views');
  }
  if(modes.includes('photo404')&&modes.includes('baseline')){
   for(const q of profile.arms.photo404.shots){const n=q.pose.name,a=frames.get('cap'+c+'-baseline-'+n),b=frames.get('cap'+c+'-photo404-'+n);assert(a.depth.equals(b.depth)&&a.raw.equals(b.raw),n+' exact true sky404 baseline');}
  }
  results.push(profile);await json('progress.json',{results,ledgers});console.log('Profile complete',c,JSON.stringify(profile.comparisons));
 }
 if(modes.includes('photo404'))assert(ledgers.photo404.some(([n,s])=>n==='media/pilot-light/day.webp'&&s===404));
 if(modes.includes('alpha404'))assert(ledgers.alpha404.some(([n,s])=>n==='media/canopy/fir-needles.webp'&&s===404)&&ledgers.alpha404.some(([n,s])=>n==='media/canopy/fir-needles.webp'&&s===200));
 if(!process.env.WM_LIGHT_SKIP_LITERAL&&modes.includes('on')){
  const {p,errors,requests}=await newPage(caps[0],'literal');try{assert.equal(new URL(p.url()).pathname,'/');assert.equal(await p.evaluate(()=>!!window.__braiesPilot.pose),false);const a=await diagnostics(p);assert(a.witness&&a.started&&a.lighting.shadowState==='ready'&&a.lighting.bakes===1);await p.keyboard.down('w');await p.waitForTimeout(1500);await p.keyboard.up('w');const b=await diagnostics(p);assert.equal(errors.length,0);assert(requests.every(u=>u.startsWith(url)));await json('literal-controls.json',{actual:true,before:a.position,after:b.position,witness:b.witness,started:b.started,bakes:b.lighting.bakes});}finally{await p.close();}
 }
 await json('report.json',{status:'COMPLETE_ACTUAL_NATIVE',renderer:'actual Firefox software WebGL; no user hardware FPS claim',results,ledgers});
}catch(e){await json('partial.json',{status:'HOLD',error:String(e),results,ledgers});throw e;}finally{await browser?.close();await new Promise(r=>server.close(r));}
