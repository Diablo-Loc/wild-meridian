// Foreground, pinned v59/candidate WebGL tests for the actual pass meadow.
import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
import{createRequire}from'node:module';import{createServer}from'node:http';import{dirname,resolve,extname,sep}from'node:path';
import {stagePassFlora,textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
import {releasedSwardGame,isSwardReleaseGame,loadPinnedSwardReleaseGame,swardReleaseGameReceipt} from './pinned-sward-release-game.mjs';
import{readFile,writeFile,mkdir}from'node:fs/promises';import{performance}from'node:perf_hooks';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright'),bin=process.env.WM_CHROMIUM;
const out=resolve(process.env.WM_SWARD_OUT??'sward-proof'),cap=+(process.env.WM_SWARD_CAP||16),W=+(process.env.WM_SWARD_WIDTH||720),H=Math.round(W*9/16),mode=process.env.WM_SWARD_MODE||'candidate';
const root=resolve(process.env.WM_SWARD_DIST??'dist'),rev='e3dab16038dec2c12c0ab232a147d23bf6bdb258';
const marker='if(fixedView){\n const {name,stop,time,x,z,yaw,pitch:cameraPitch,hour:fixedHour,clock:fixedClock}=fixedView;';
const views=['verge114','user003','user114','user080','meadowwalk','pass-293','pass-ground-feedback','bay-east','shore'];
const width=W,height=H,holdFailure=process.env.WM_SWARD_FALLBACK_CONTROL==='1'&&['worker404','workerfault','asset404'].includes(mode);let releaseWorker,releaseModule,receivedWorker,workerRequests=0;const missing=[];const heldWorker=new Promise(r=>releaseWorker=r),heldModule=new Promise(r=>releaseModule=r),sawWorker=new Promise(r=>receivedWorker=r);
const releaseGameReceipts=[];
const server=createServer(async(q,r)=>{try{const requested=new URL(q.url,'http://localhost').pathname.slice(1),baseline=requested.startsWith('release/'),n=(baseline?requested.slice(8):requested)||'index.html',p=resolve(root,n);if(!p.startsWith(root+sep))throw Error('not found');
 if((holdFailure||mode==='deferred')&&n==='alpine-sward.mjs')await heldModule;
 if(mode==='deferred'&&n==='sward-worker.mjs'){workerRequests++;receivedWorker();await heldWorker;}
 if(mode==='worker404'&&n==='sward-worker.mjs'){missing.push(n);r.writeHead(404);r.end('worker not available');return;}
 let data=await readFile(p);const historicalGame=isSwardReleaseGame(baseline,n);if(historicalGame)data=loadPinnedSwardReleaseGame();if(mode==='workerfault'&&n==='sward-worker.mjs')data="self.onmessage=()=>{throw Error('Injected dedicated habitat worker failure');};";
 if((mode==='base'||baseline)&&['landscape.mjs','east-pass-apron.mjs','terrain-compatibility.mjs'].includes(n))data=execFileSync('git',['show',rev+':dist/'+n]);
 if(n==='alpine-sward.mjs')data=String(data).replace('originalApron?.select(cam);','originalApron?.select(cam,!!window.wmForceVisible);').replace('submission.select(cam);','submission.select(cam,!!window.wmForceVisible);').replace('const hide=!maySeeSward(cam,hull)','const hide=!window.wmForceVisible&&!maySeeSward(cam,hull)');
 if(mode==='driver'&&n==='alpine-sward.mjs'){const source=String(data),marker='vec3 encA=texture(';assert.equal(source.split(marker).length,2,'actual enhanced meadow shader poison must be present exactly once');data=source.replace(marker,'wmDriverFailureWitness();'+marker);}
 if(n==='terrain-compatibility.mjs')data=String(data).replace('pendingErrors.set(p,String(',`console.error('shader error via real driver:',g.getShaderInfoLog(f),g.getShaderInfoLog(v));pendingErrors.set(p,String(`);
 if(n==='visual-check.mjs'){let s=String(data);s=s.replace('const names=[',"const names=['verge114','meadowwalk','user003','user080','user114',").replace("if(name==='drive'){","if(name==='verge114'){stop=0;time=0;z=635;x=roadX(z)+7.3;yaw=114*Math.PI/180;pitch=.02;hour=6+21/60;}else if(name==='meadowwalk'){stop=0;time=0;z=642;x=roadX(z)+20;yaw=1.41;pitch=-.23;hour=6+21/60;}else if(name.startsWith('user')){stop=0;time=0;({x,z}=spawn(stop));yaw=Number(name.slice(4))*Math.PI/180;pitch=name==='user114'?.02:.026;hour=name==='user003'?6+22/60:6+21/60;}else if(name==='drive'){");data=s;}
 if(n==='game.mjs'){let s=String(data);assert.ok(s.includes(marker));s=s.replace(marker,`window.wmView=(id)=>{fixedView=visualCheck('?view='+id);const {x,z,yaw,pitch:pt,hour:h,clock:c,stop,time}=fixedView;Object.assign(p,{x,z,yaw});const parked=spawn(stop);car.x=roadX(parked.z+3)+1;car.z=parked.z+3;car.yaw=Math.atan((roadX(car.z-5)-roadX(car.z))/5);freeYaw=yaw;pitch=pt;hour=h;clock=c;timeIdx=time;game.dataset.visualView=id;};\n`+marker);
 const bridge=textureProfileProbe+`\nwindow.wmSampleCull=(off)=>{window.wmForceVisible=off;stats.terrainBefore(cam);return wmRead('shot');};\n${mode==='driver'?"const gap=stats.swardState==='fallback'&&!window.wmRecoveryGap;if(gap)window.wmRecoveryGap=true;":'const gap=false;'}if(!window.wmHasFrame||window.wmShots===true&&!gap){render.render(scene,cam);window.wmHasFrame=true;if(window.wmRecoveryGap)window.wmReboundFrames=(window.wmReboundFrames||0)+1;}window.wmTick=(window.wmTick||0)+1;
 window.wmDepth=()=>{
  const ground=scene.children.find(o=>o.isMesh&&o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count>30000),mesh=[ground,...scene.children.filter(o=>o.name.startsWith('Continuous till terraces:')&&o.visible)],gl=render.getContext();
  if(!ground)throw Error('no actual terrain');const visible=scene.children.map(o=>o.visible),background=scene.background;
  const read=()=>{let a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
  const probe=(mat,bg)=>{const s=new T.Scene();s.background=bg;for(const obj of mesh){const q=new T.Mesh(obj.geometry,mat);q.matrixAutoUpdate=false;q.matrix.copy(obj.matrixWorld);s.add(q);}return s;};
  const magenta=new T.Color(0xff00ff),mat=new T.MeshBasicMaterial({color:0xffffff,fog:false}),rear=new T.MeshBasicMaterial({color:0x00ffff,fog:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:16,depthWrite:false});
  const clear=render.autoClear;try{
   for(const o of scene.children){let l=o.isLight;o.traverse(k=>{if(k.isLight)l=true;});if(!mesh.includes(o)&&!l)o.visible=false;}scene.background=magenta;
   render.render(scene,cam);const actual=read();
   render.autoClear=false;render.render(probe(rear,null),cam);const depth=read();
   render.autoClear=true;render.render(probe(mat,magenta),cam);const oracle=read();
   let covered=0,holes=0,leaks=0;for(let i=0;i<oracle.length;i+=4){if(oracle[i+1]<245)continue;covered++;if(actual[i]>245&&actual[i+1]<12&&actual[i+2]>245)holes++;if(depth[i]<12&&depth[i+1]>245&&depth[i+2]>245)leaks++;}
   return {covered,holes,leaks};
  }finally{scene.children.forEach((o,i)=>o.visible=visible[i]);scene.background=background;render.autoClear=clear;mat.dispose();rear.dispose();}
 };
 window.wmRoots=()=>{
  const g=scene.children.find(o=>o.isMesh&&o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count>30000),plants=scene.children.filter(o=>o.userData.sward&&!o.name.includes('erratic')),rocks=scene.children.filter(o=>o.userData.sward&&o.name.includes('erratic'));
  if(!g)throw Error('cannot find actual terrain');const q=new T.Matrix4(),v=new T.Vector3(),ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),chosen=[];let maxError=0,moved=0,count=0,highestRockClearance=-Infinity,stones=0;
  for(const m of plants)for(let i=0;i<m.count;i++){m.getMatrixAt(i,q);v.setFromMatrixPosition(q);const raw=stats.groundSurface(v.x,v.z),actual=stats.closeGroundSurface(v.x,v.z);if(!Number.isFinite(actual))throw Error('no real root height');const d=Math.abs(actual-raw);maxError=Math.max(maxError,Math.abs(v.y+.015-actual));count++;if(d>.025){moved++;chosen.push({x:v.x,y:v.y,z:v.z,d});}}
  chosen.sort((a,b)=>b.d-a.d);const rays=[];for(const root of [chosen[0],chosen[Math.floor(chosen.length*.4)],chosen.at(-1)].filter(Boolean)){ray.set(new T.Vector3(root.x,root.y+25,root.z),down);const h=ray.intersectObject(g,false)[0];if(!h)throw Error('actual WebGL mesh ray missed a planted root');rays.push(Math.abs(h.point.y-root.y-.015));}
  for(const m of rocks)for(let i=0;i<m.count;i++){m.getMatrixAt(i,q);let min=Infinity;for(let k=0;k<m.geometry.attributes.position.count;k++){v.fromBufferAttribute(m.geometry.attributes.position,k).applyMatrix4(q);min=Math.min(min,v.y-stats.closeGroundSurface(v.x,v.z));}highestRockClearance=Math.max(highestRockClearance,min);stones++;}
  return {roots:count,moved,maxError,actualMeshRays:rays,stones,highestRockClearance};
 };

 window.wmRange=(use)=>{
  if(!use){window.wmProofCam=null;return null;}
  // Every changed terrain texel has x,z inside this proven habitat box.
  // Also enclose every rendered plant and rock variant, PLUS padded terrain
  // triangles and a generous height/shell margin. Only the visual oracle's
  // far clip changes; culling and deployment use the untouched true camera.
  const root=scene.children.find(o=>o.isMesh&&o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count>30000),pts=root.geometry.attributes.position,q=new T.Vector3(),bounds=[-752,-213,448,877];
  let h0=Infinity,h1=-Infinity,n=0;for(let i=0;i<pts.count;i++){q.fromBufferAttribute(pts,i);if(q.x<bounds[0]||q.x>bounds[1]||q.z<bounds[2]||q.z>bounds[3])continue;h0=Math.min(h0,q.y);h1=Math.max(h1,q.y);n++;}
  if(n<100)throw Error('actual district terrain enclosure failed');let range=0;for(const x of bounds.slice(0,2))for(const z of bounds.slice(2,4))for(const y of [h0-40,h1+65])range=Math.max(range,cam.position.distanceTo(q.set(x,y,z)));
  for(const m of scene.children.filter(o=>o.userData.sward)){const g=m.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const sp=g.boundingSphere,mat=new T.Matrix4(),sc=new T.Vector3(),rot=new T.Quaternion(),pos=new T.Vector3();for(let j=0;j<m.count;j++){m.getMatrixAt(j,mat);mat.decompose(pos,rot,sc);range=Math.max(range,cam.position.distanceTo(q.copy(sp.center).applyMatrix4(mat))+sp.radius*Math.max(sc.x,sc.y,sc.z));}}
  const c=cam.clone();c.far=Math.ceil(range+30);c.updateProjectionMatrix();c.updateMatrixWorld();if(c.far>=cam.far||c.far>1100)throw Error('unexpected district range');window.wmProofCam=c;return {maxDistance:range,proofFar:c.far,originalFar:cam.far,paddedBox:bounds,height:[h0,h1],vertices:n};
 };
 window.wmRangeMask=()=>{
  const c=window.wmProofCam,b=scene.background,gl=render.getContext(),w=canvas.width,h=canvas.height;
  const get=()=>{const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
  try{if(!c)throw Error('range must be enclosed before cover witness');scene.background=new T.Color(0);render.render(scene,c);const black=get();scene.background=new T.Color(0xffffff);render.render(scene,c);const white=get();
   const mk=document.createElement('canvas');mk.width=w;mk.height=h;const ctx=mk.getContext('2d'),im=ctx.createImageData(w,h);let covered=0,empty=0,fullyOpaque=0,partial=0;
   const raster=(arr)=>{for(let y=0;y<h;y++)im.data.set(arr.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4);ctx.putImageData(im,0,0);return mk.toDataURL('image/png');};
   const rawBlack=raster(black),rawWhite=raster(white);
   for(let i=0;i<w*h;i++){const a=i*4,o=((h-1-Math.floor(i/w))*w+i%w)*4;
    const yes=[0,1,2].some(k=>black[a+k]!==0||white[a+k]!==255),solid=yes&&[0,1,2].every(k=>black[a+k]===white[a+k]);
    im.data[o]=im.data[o+1]=im.data[o+2]=solid?255:yes?127:0;im.data[o+3]=255;covered+=+yes;empty+=+!yes;fullyOpaque+=+solid;partial+=+(yes&&!solid);
   }ctx.putImageData(im,0,0);return {img:mk.toDataURL('image/png'),rawBlack,rawWhite,covered,empty,fullyOpaque,partial};
  }finally{scene.background=b;}
 };

 window.wmStoneFootprint=()=>{
  const ground=scene.children.find(o=>o.isMesh&&o.geometry?.attributes?.headwallPhotoCover&&o.geometry.attributes.position.count>30000);
  const rocks=scene.children.filter(o=>o.userData.sward&&o.name.includes('erratic')&&o.visible&&o.count);
  const ray=new T.Raycaster(),camRay=new T.Vector2(),down=new T.Vector3(0,-1,0),w=new T.Vector3(),q=new T.Matrix4(),fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),sel=new Map(),candidates=[];
  for(const m of rocks)for(let i=0;i<m.count;i++){m.getMatrixAt(i,q);const sp=m.geometry.boundingSphere.clone().applyMatrix4(q);if(!fr.intersectsSphere(sp))continue;candidates.push([m,i,sp.radius]);}
  const select=(m,i,note)=>{const key=m.name+'/'+i;if(!sel.has(key))sel.set(key,{m,i,selection:[]});sel.get(key).selection.push(note);};
  // Exact screenshot of the close meadow: sample the large mass on its right
  // and the smaller middle stone. Do not infer contact from a bounding box.
  for(const [u,v] of [[.86,.32],[.72,.27],[.90,.39],[.60,.25],[.22,.12]]){ray.setFromCamera(camRay.set(u,v),cam);const h=ray.intersectObjects([...rocks,ground],false)[0];if(h?.object.userData.sward&&Number.isInteger(h.instanceId))select(h.object,h.instanceId,{normalizedScreen:[u,v],distance:h.distance,point:h.point.toArray()});}
  for(const [m,i] of candidates.sort((a,b)=>b[2]-a[2]).slice(0,5))select(m,i,'largest visible footprint');
  function study({m,i,selection}){m.getMatrixAt(i,q);const a=m.geometry.attributes.position,idx=m.geometry.index?.array??Array.from({length:a.count},(_,k)=>k);
   const pts=Array.from({length:a.count},(_,k)=>new T.Vector3().fromBufferAttribute(a,k).applyMatrix4(q)),xx=pts.map(p=>p.x),zz=pts.map(p=>p.z),loX=Math.min(...xx),hiX=Math.max(...xx),loZ=Math.min(...zz),hiZ=Math.max(...zz);
   const gaps=[],map=[],core=[],accepted=[],raySamples=[];let mult=0;const nx=25,nz=25;
   for(let j=0;j<nz;j++){let ascii='';for(let k=0;k<nx;k++){const x=loX+(k+.5)/nx*(hiX-loX),z=loZ+(j+.5)/nz*(hiZ-loZ);let low=Infinity,high=-Infinity;
    for(let t=0;t<idx.length;t+=3){const A=pts[idx[t]],B=pts[idx[t+1]],C=pts[idx[t+2]],bx=B.x-A.x,bz=B.z-A.z,cx=C.x-A.x,cz=C.z-A.z,den=bx*cz-bz*cx;
     if(Math.abs(den)<1e-9)continue;const rx=x-A.x,rz=z-A.z,u=(rx*cz-rz*cx)/den,v=(bx*rz-bz*rx)/den;if(u< -1e-7||v< -1e-7||u+v>1+1e-7)continue;const y=A.y+u*(B.y-A.y)+v*(C.y-A.y);low=Math.min(low,y);high=Math.max(high,y);}
    if(low===Infinity){ascii+=' ';continue;}const surf=stats.closeGroundSurface(x,z),gap=low-surf;gaps.push(gap);accepted.push({x,z,surf,gap});if(high-low>.05)mult++;if(Math.abs(k-12)<=6&&Math.abs(j-12)<=6)core.push(gap);ascii+=gap<=.01?'#':gap<=.10?'+':gap<=.30?':':'.';
   }map.push(ascii);}
   const summary=g=>{g.sort((a,b)=>a-b);return {covered:g.length,withTerrainWithin1cm:g.filter(x=>x<=.01).length,embeddedBy5cm:g.filter(x=>x<=-.05).length,gapOver10cm:g.filter(x=>x>.1).length,min:g[0],p50:g[Math.floor(g.length*.5)],p90:g[Math.floor(g.length*.90)],max:g.at(-1)};};
   accepted.sort((a,b)=>a.gap-b.gap);for(const t of [accepted[0],accepted[accepted.length>>1],accepted.at(-1)]){if(!t)continue;ray.set(w.set(t.x,t.surf+25,t.z),down);const h=ray.intersectObject(ground,false)[0];if(h)raySamples.push(Math.abs(h.point.y-t.surf));}
   return {name:m.name,instance:i,selection,feet:[loX,loZ,hiX,hiZ],position:new T.Vector3().setFromMatrixPosition(q).toArray(),boundsMeters:[hiX-loX,hiZ-loZ],full:summary(gaps),innerHalf:summary(core),twoOrMoreShells:mult,terrainRayErrors:raySamples,grid25:map};
  }return [...sel.values()].map(study);
 };
 window.wmApronPhysical=(off,bg)=>{
   window.wmForceVisible=off;stats.terrainBefore(cam);const mask=[],old=scene.background,gl=render.getContext();
   const keep=o=>o.userData.sward||o.name==='East apron fir / source boughs'||o.name.startsWith('East apron herb ');
   try{
    scene.traverse(o=>{if((o.isMesh||o.isLine||o.isPoints||o.isSprite)&&!keep(o)){mask.push([o,o.layers.mask]);o.layers.mask=0;}});
    scene.background=new T.Color(bg);render.render(scene,cam);const rgba=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return {raw:rgba,counts:[render.info.render.calls,render.info.render.triangles],state:stats.swardCounts};
   }finally{for(const [o,val] of mask)o.layers.mask=val;scene.background=old;}
 };
 window.wmAperture=(angle,dx=0)=>{
   const savedQ=cam.quaternion.clone(),savedP=cam.position.clone();cam.position.x+=dx;cam.rotateY(angle);
   const results=[];
   try{for(const bg of [0x000000,0xffffff]){
    const a=wmApronPhysical(true,bg),b=wmApronPhysical(false,bg);let changed=0,max=0,union=0;for(let i=0;i<a.raw.length;i+=4){let d=0;for(let k=0;k<4;k++)d=Math.max(d,Math.abs(a.raw[i+k]-b.raw[i+k]));if(d){changed++;max=Math.max(max,d);}if(bg===0&&Math.max(...a.raw.subarray(i,i+3))>0)union++;}
    results.push({changed,max,touched:union,all:a.counts,cells:b.counts,state:b.state});
   }}finally{cam.position.copy(savedP);cam.quaternion.copy(savedQ);cam.updateWorldMatrix(true,false);window.wmForceVisible=false;stats.terrainBefore(cam);}
   return results;
 };
 window.wmMeta=()=>({terrain:stats.terrainDiagnostics?.(),hero:heroVehicle?.state,apron:[stats.eastApronTreeState,stats.eastApronPlantState],sward:stats.swardState??'disabled',counts:stats.swardCounts,forest:stats.matureForestState,
  survey:scene.getObjectByName('Alpine ridges')?.userData,cam:cam.position.toArray(),rot:cam.quaternion.toArray(),hour,clock:worldClock(),fov:cam.fov});
 window.wmRead=(opt='meta')=>{
  const gl=render.getContext(),t=performance.now();render.render(scene,window.wmProofCam||cam);const pixel=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  const ms=performance.now()-t;if(opt==='time')return ms;const meta=wmMeta();const list=[];
  scene.traverse(o=>{if(!o.isMesh)return;const ms=Array.isArray(o.material)?o.material:[o.material];
   for(const m of ms)if((m?.name||'').includes('Terrain /')||m?.name==='natural:forest_ground_04'||o.name==='Alpine ridges'){const p=render.properties.get(m).currentProgram?.program;if(!p||list.some(v=>v.name===(m.name||o.name)))continue;let units=0,eastField=null;for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);if(u.name==='wmEastApron')eastField=u.type===gl.SAMPLER_2D_ARRAY?'array':u.type===gl.SAMPLER_2D?'2d':'wrong';if([gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW].includes(u.type))units+=u.size;}list.push({name:m.name||o.name,linked:gl.getProgramParameter(p,gl.LINK_STATUS),units,eastField});}});
  const bytes=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  let alpha=255;for(let i=3;i<bytes.length;i+=4)alpha=Math.min(alpha,bytes[i]);return {meta,draws:render.info.render.calls,tris:render.info.render.triangles,alpha,list,cap:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),ms,liveTextures:render.info.memory.textures,geometries:render.info.memory.geometries,dpr:devicePixelRatio,samples:gl.getParameter(gl.SAMPLES),size:[canvas.width,canvas.height],img:canvas.toDataURL(),gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)};
 };`;
 const surveys=`window.wmSurvey=()=>{const rc=new T.Raycaster(),a=[];let list=[];scene.traverse(o=>{if(o.visible&&o.isMesh&&!o.isInstancedMesh&&(o.geometry?.attributes?.headwallPhotoCover||/till|pass ground|terrain|apron/i.test(o.name)))list.push(o);});for(const yn of [-.75,-.44,-.27,-.1])for(const xn of [-.75,-.45,-.15,.15,.45,.75]){rc.setFromCamera(new T.Vector2(xn,yn),cam);const o=rc.intersectObjects(list,false)[0];if(o)a.push([xn,yn,o.object.name,o.object.material.name??o.object.material[o.face.materialIndex]?.name,o.point.toArray().map(n=>+n.toFixed(2)),+o.distance.toFixed(1)]);}return a;};`;
 data=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){requestAnimationFrame(frame);if(window.wmParked)return;').replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('render.render(scene,cam)',surveys+bridge);}
 if(historicalGame)r.once('finish',()=>{const receipt=swardReleaseGameReceipt('/'+requested,r.statusCode,data);releaseGameReceipts.push(receipt);console.log('Actual historical sward entry source receipt',JSON.stringify(receipt));});
 r.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png'})[extname(p)]||'application/octet-stream');r.end(data);
 }catch{r.writeHead(404);r.end();}});
let browser;
try{await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 assert.equal(execFileSync('git',['rev-parse',rev+':dist'],{encoding:'utf8'}).trim(),'1e6e65c5ba6ded37da07749feb11d314cff89b72');
 browser=bin?await pw.chromium.launch({executablePath:bin,headless:true,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}):await pw.firefox.launch({headless:false});
 const errors=[];
 async function start(source='',localMode=mode){const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 await p.bringToFront();
 // Recovery may inspect the link status before Three queries uniforms
 // and calls onShaderError. Observe the actual native failed program even
 // in that path; never manufacture a compiler diagnostic or link result.
 if(localMode==='driver')await p.addInitScript(()=>{
  const P=WebGL2RenderingContext.prototype,actual=P.getProgramParameter,seen=new WeakSet();
  window.__wmSwardFailedLinks=[];P.getProgramParameter=function(program,what){
   const v=actual.call(this,program,what);if(what!==this.LINK_STATUS||v||seen.has(program))return v;seen.add(program);
   const sh=(this.getAttachedShaders(program)??[]).map(s=>({type:this.getShaderParameter(s,this.SHADER_TYPE),compiled:this.getShaderParameter(s,this.COMPILE_STATUS),source:this.getShaderSource(s),log:this.getShaderInfoLog(s)}));
   const evidence={linked:v,programLog:this.getProgramInfoLog(program),shaders:sh};
   window.__wmSwardFailedLinks.push(evidence);
   console.error('shader error via observed real WebGL link',evidence.programLog,sh.map(x=>x.log).join('\n'));return v;
  };
 });
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|invalid_operation|too many|context lost/i.test(m.text())){errors.push(m.text().slice(0,12000));console.log('NATIVE WEBGL ERROR',m.text().slice(0,12000));}});
 if(cap===16)await p.addInitScript(()=>{let old=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(n){if(n===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(n===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return old.call(this,n);};});
 if(localMode==='module404'||localMode==='asset404')await p.route(localMode==='module404'?'**/alpine-sward.mjs':'**/alpine-sward/prato.webp',r=>{missing.push(r.request().url().split('/').at(-1));return r.fulfill({status:404,body:'resource not found'});});
 const historicalEntryStart=releaseGameReceipts.length;const settle=await stagePassFlora(p);await p.goto('http://127.0.0.1:'+server.address().port+'/'+source+'?qa=1&graphics=balanced&view=user003&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:150000});
 if(source==='release/'){
  const rows=releaseGameReceipts.slice(historicalEntryStart);
  assert.equal(rows.length,1,'one actual historical entry request');
  const row=rows[0];assert.equal(row.path,'/release/game.mjs');assert.equal(row.status,200);for(const k of Object.keys(releasedSwardGame))assert.equal(row[k],releasedSwardGame[k]);assert.match(row.servedSHA256,/^[0-9a-f]{64}$/);
  await writeFile(resolve(out,'historical-entry-'+cap+'.json'),JSON.stringify(row,null,2));
 }
 console.log('Loaded native page',cap,localMode);await settle();const debug=setInterval(()=>p.evaluate(()=>({d:Object.fromEntries(['qaPassSky','qaPassGroundActive','qaBoughs','qaLivingFloraMiddleState','qaShoulderBlend'].map(k=>[k,document.querySelector('#game')?.dataset[k]])),m:window.wmMeta?.(),tick:window.wmTick})).then(q=>console.log('settling',q.d,q.m?.forest,q.m?.survey,q.m?.hero,q.m?.apron,q.tick,'errors:',errors)).catch(()=>{}),30000);debug.unref();
 await p.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset,m=window.wmMeta?.();return m?.survey?.survey==='ready'&&m?.hero==='ready'&&m.forest==='ready'&&m.apron.every(x=>x==='ready')&&d?.qaPassSky==='ready'&&d.qaPassGroundActive==='true'&&d.qaBoughs==='ready'&&d.qaLivingFloraMiddleState==='ready'&&d.qaShoulderBlend==='true';},null,{timeout:180000});
 clearInterval(debug);console.log('Native game assets ready',localMode,cap);if(localMode==='candidate')await p.waitForFunction(()=>wmMeta().sward==='ready',null,{timeout:90000});if(localMode==='driver')await p.evaluate(()=>{window.wmShots=true;});if(!holdFailure&&(localMode.endsWith('404')||localMode==='driver'||localMode==='workerfault'))await p.waitForFunction(()=>wmMeta().sward==='fallback',null,{timeout:90000});
 if(localMode==='driver'){
  // Reproduce the adverse schedule: one after-hook can see the previous
  // binding while the restored material is still dirty. Then let the game
  // draw and validate restored native programs before parking it.
  await p.waitForFunction(()=>window.wmRecoveryGap&&window.wmReboundFrames>=2,null,{polling:100,timeout:90000});
  await p.evaluate(()=>{window.wmShots=false;});
 }await settleTextureProfile(p);
 if(holdFailure){
  await selectView(p,'user114','fallback: original real game before optional import');
  const originalFull=await fullCost(p,'worker-error',await p.evaluate(()=>wmRead('shot')));await p.evaluate(()=>wmRange(true));let a=await p.evaluate(()=>wmRead('shot')),steady=0,preFrames=1;
  while(preFrames<10&&steady<2){const next=await p.evaluate(()=>wmRead('shot'));preFrames++;steady=a.img===next.img?steady+1:0;if(preFrames===2||preFrames===10){await writeFile(resolve(out,'reference-'+(preFrames-1)+'.png'),Buffer.from(a.img.split(',')[1],'base64'));await writeFile(resolve(out,'reference-'+preFrames+'.png'),Buffer.from(next.img.split(',')[1],'base64'));}a=next;}
  assert.equal(steady,2,'same-context previous material must be stable');assert.equal(a.meta.sward,'loading');
  releaseModule();await p.waitForFunction(()=>wmMeta().sward==='fallback',null,{timeout:90000});
  const b=await p.evaluate(()=>wmRead('shot'));assert.equal(b.meta.terrain.mode,a.meta.terrain.mode);assert.deepEqual(b.list,a.list);assert.deepEqual(b.meta.cam,a.meta.cam);assert.deepEqual([b.alpha,b.draws,b.tris],[a.alpha,a.draws,a.tris]);
  for(const [tag,v] of [['before',a],['after',b]])await writeFile(resolve(out,'same-failure-'+tag+'.png'),Buffer.from(v.img.split(',')[1],'base64'));
  assert.ok(a.img===b.img,'worker/source error must not change ANY pixel inside the all-surfaces enclosure');await p.evaluate(()=>wmRange(false));const currentFull=await fullCost(p,'worker-error',await p.evaluate(()=>wmRead('shot')));await verifyActual(p,originalFull,currentFull,'worker-error');
  await writeFile(resolve(out,'same-failure.json'),JSON.stringify({before:a.meta.sward,after:b.meta.sward,identical:true,preFrames,draws:b.draws,tris:b.tris,alpha:b.alpha,actualProgram:b.list}));
 }
 if(localMode==='deferred'){
  await selectView(p,'meadowwalk','walking on the old ground before optional habitat arrives');
  const originalFull=await fullCost(p,'underfoot',await p.evaluate(()=>wmRead('shot')));await p.evaluate(()=>wmRange(true));let a=await p.evaluate(()=>wmRead('shot'));assert.equal(a.meta.sward,'loading');let oldMatches=0,preFrames=1;
  while(preFrames<10&&oldMatches<2){const r=await p.evaluate(()=>wmRead('shot'));preFrames++;oldMatches=r.img===a.img?oldMatches+1:0;if(preFrames<=3||preFrames===10){await writeFile(resolve(out,'old-probe-'+(preFrames-1)+'.png'),Buffer.from(a.img.split(',')[1],'base64'));await writeFile(resolve(out,'old-probe-'+preFrames+'.png'),Buffer.from(r.img.split(',')[1],'base64'));console.log('Untouched scene probe',preFrames,JSON.stringify([a.draws,r.draws,a.tris,r.tris,a.meta.cam,r.meta.cam,a.meta.rot,r.meta.rot,a.liveTextures,r.liveTextures]));}a=r;}
  await writeFile(resolve(out,'underfoot-v59-before.png'),Buffer.from(a.img.split(',')[1],'base64'));assert.equal(oldMatches,2,'two photometrically stable old frames before delivering optional module');console.log('Exact parked old world settled after',preFrames,'actual frames');
  releaseModule();await Promise.race([sawWorker,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('no genuine habitat worker request')),30000);t.unref();})]);assert.ok(workerRequests>0);assert.equal(await p.evaluate(()=>wmMeta().sward),'loading');
  releaseWorker();await p.waitForFunction(()=>wmMeta().sward==='deferred',null,{timeout:90000});
  const b=await p.evaluate(()=>wmRead('shot'));await writeFile(resolve(out,'underfoot-worker-after.png'),Buffer.from(b.img.split(',')[1],'base64'));assert.deepEqual(a.meta.cam,b.meta.cam);assert.ok(a.img===b.img,'no framebuffer change anywhere in the all-surfaces enclosure when the worker returns');await p.evaluate(()=>wmRange(false));const currentFull=await fullCost(p,'underfoot',await p.evaluate(()=>wmRead('shot')));await verifyActual(p,originalFull,currentFull,'underfoot');
  assert.equal(a.alpha,255);assert.equal(b.alpha,255);assert.equal(b.list.find(m=>m.name==='Terrain / compatible real scans')?.eastField,'2d');
  await writeFile(resolve(out,'underfoot-deferred.png'),Buffer.from(a.img.split(',')[1],'base64'));
  await writeFile(resolve(out,'underfoot-deferred.json'),JSON.stringify({before:a.meta.sward,after:b.meta.sward,moved:false,identical:true,preFrames,cam:a.meta.cam,beforeTris:a.tris,afterTris:b.tris,requests:workerRequests}));
  await selectView(p,'user114','back to untouched road');await p.waitForFunction(()=>wmMeta().sward==='ready',null,{timeout:30000});
 }
 return p;}
 // Stock headed Firefox may hide the first page when the second window is
 // opened/used. The real game's frame() deliberately returns when hidden.
 // Foreground each page before requesting real simulation ticks, and
 // explicitly park both only *after* that page has reached its requested
 // pose. Never mask document.hidden or bypass the player's frame pacer.
 async function selectView(page,view,label){
  await page.bringToFront();
  await page.waitForFunction(()=>document.visibilityState==='visible',null,{polling:100,timeout:15000});
  const first=await page.evaluate(n=>{const s=wmTick;wmView(n);window.wmParked=false;return s;},view);
  try{
   await page.waitForFunction(n=>window.wmTick>=n+4,first,{polling:100,timeout:90000});
  }catch(error){
   const state=await page.evaluate(()=>({visibility:document.visibilityState,tick:window.wmTick,parked:window.wmParked,view:document.querySelector('#game')?.dataset.visualView}));
   throw new Error(label+' '+view+' did not advance native scene: '+JSON.stringify({first,...state}),{cause:error});
  }
  const progress=await page.evaluate(()=>{window.wmParked=true;return {tick:wmTick,visibility:document.visibilityState};});
  assert.ok(progress.tick>=first+4&&progress.visibility==='visible',label+' must render while foregrounded');
  console.log('Native view ready',label,view,first,'→',progress.tick,progress.visibility);
 }
 async function fullCost(page,tag,probe){
  const masks=await page.evaluate(()=>{const r=wmRange(true),m=wmRangeMask();wmRange(false);return {r,m};});
  assert.ok(masks.m.covered>1000,'bounded region must contain many actual scene pixels');if(masks.m.empty<=1000)assert.equal(tag,'pass-293','only the closed western canopy may fully occlude the distant view');return {tag,range:masks.r,mask:masks.m,frame:probe};
 }
 async function verifyActual(page,A,B,tag){
  const d=await page.evaluate(async([srcA,srcB,maskA,maskB])=>{
   const raw=async u=>{const img=await createImageBitmap(await(await fetch(u)).blob()),c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);img.close();return ctx.getImageData(0,0,c.width,c.height).data;};
   const [a,b,ma,mb]=await Promise.all([srcA,srcB,maskA,maskB].map(raw));let changed=0,opaqueNearChanged=0,mixedChanged=0,emptyChanged=0,max=0;const changes=[];for(let i=0;i<a.length;i+=4){let z=Math.max(...[0,1,2,3].map(k=>Math.abs(a[i+k]-b[i+k])));if(z){const v=Math.max(ma[i],mb[i]);changed++;if(v===255)opaqueNearChanged++;else if(v)mixedChanged++;else emptyChanged++;max=Math.max(max,z);if(changes.length<128)changes.push([i/4,v,z]);}}return {changed,nearChanged:opaqueNearChanged,opaqueNearChanged,mixedChanged,emptyChanged,max,pixelIndexCoverageDelta:changes};
  },[A.frame.img,B.frame.img,A.mask.img,B.mask.img]);
  const dual={blackIdentical:A.mask.rawBlack===B.mask.rawBlack,whiteIdentical:A.mask.rawWhite===B.mask.rawWhite,coverageIdentical:A.mask.img===B.mask.img};
  const record={tag,full:d,dual,coverage:{before:[A.mask.fullyOpaque,A.mask.partial,A.mask.empty],after:[B.mask.fullyOpaque,B.mask.partial,B.mask.empty]},range:[A.range,B.range]};
  for(const [name,data] of [['actual-before',A.frame.img],['actual-after',B.frame.img],['bounded-black-before',A.mask.rawBlack],['bounded-black-after',B.mask.rawBlack],['bounded-white-before',A.mask.rawWhite],['bounded-white-after',B.mask.rawWhite]])await writeFile(resolve(out,tag+'-'+name+'.png'),Buffer.from(data.split(',')[1],'base64'));
  await writeFile(resolve(out,tag+'-range.json'),JSON.stringify(record));await writeFile(resolve(out,tag+'-covered.png'),Buffer.from(A.mask.img.split(',')[1],'base64'));assert.ok(dual.blackIdentical&&dual.whiteIdentical&&dual.coverageIdentical,tag+': reject ANY foreground or transmittance change, even at a partially covered MSAA pixel');assert.equal(d.opaqueNearChanged,0,tag+': not one fully covered native pixel may change in the original full-color scene');if(A.mask.empty<=1000||B.mask.empty<=1000){assert.ok(tag.startsWith('pass-293-'));assert.equal(d.changed,0,'For the closed western view require the entire original native RGBA framebuffer to be identical, not only the covered region');}return record;
 }
 if(process.env.WM_SWARD_SUBMISSION==='1'){
  const page=await start();const names=process.argv.slice(2);for(const name of names){
   await selectView(page,name,'actual game / conservative submission');
   const pair=await page.evaluate(()=>{
    const a=wmSampleCull(true),b=wmSampleCull(false);return [a,b];
   });
   const [a,b]=pair;
   for(const [tag,q] of [['all',a],['cells',b]]){await writeFile(resolve(out,name+'-'+tag+'.png'),Buffer.from(q.img.split(',')[1],'base64'));}
   const cmp=await page.evaluate(async([a,b])=>{const read=async u=>{const im=await createImageBitmap(await(await fetch(u)).blob());const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);im.close();return g.getImageData(0,0,c.width,c.height).data;};const [x,y]=await Promise.all([read(a),read(b)]);let pixels=0,max=0;for(let i=0;i<x.length;i+=4){const d=Math.max(...[0,1,2,3].map(k=>Math.abs(x[i+k]-y[i+k])));if(d)pixels++;max=Math.max(max,d);}return{pixels,max};},[a.img,b.img]);
   const apertures=await page.evaluate(n=>{const angles=n==='user114'?[0,.19,-.33]:[0];return angles.map((a,i)=>wmAperture(a,i?.35:0));},name);
   const record={name,apertures,cap,all:[a.draws,a.tris,a.meta.counts],cells:[b.draws,b.tris,b.meta.counts],stable:pair.slice(2),cmp};console.log('SUBMIT',name,JSON.stringify(record));await writeFile(resolve(out,name+'.json'),JSON.stringify(record,null,2));assert.equal(a.alpha,255);assert.equal(b.alpha,255);assert.ok(b.tris<=a.tris);for(const samples of apertures)for(const q of samples){assert.equal(q.changed,0,'complete world-space meadow projected RGBA including translucent edges must match on black and white');}
   // Repeated native draws can vary at the remote horizon (v59 already
   // shows this). Re-render the entire actual habitat with near AND fully
   // covered/transmittance pixels on separate backgrounds via the strict CI.
  }assert.deepEqual(errors,[]);await page.close();
 }else{
 const selected=process.argv.slice(2).length?process.argv.slice(2):views;
 const paired=process.env.WM_SWARD_PAIRED==='1',timing=process.env.WM_SWARD_TIMING==='1';
 const pinnedFrames=new Map();
 // The visual CI has no interleaved timing requirement. Use one page at
 // a time, retaining genuine native PNGs/metadata from the exact same poses.
 // This removes background-window scheduling from the historical A/B gate
 // instead of waiting longer for a hidden requestAnimationFrame to run.
 if(paired&&!timing){
  const prior=await start('release/','base');
  try{
   for(const view of selected){
    await selectView(prior,view,'base');
    pinnedFrames.set(view,await prior.evaluate(()=>wmRead('shot')));
   }
   assert.deepEqual(errors,[]);
  }finally{await prior.close();}
  console.log('Exact baseline pages closed before candidate startup',pinnedFrames.size);
 }
 const p=await start(),basePage=paired&&timing?await start('release/','base'):null;
 if(basePage)await basePage.evaluate(()=>window.wmParked=true);
 for(const view of selected){
  await selectView(p,view,mode);
  let frames={},blocks=[],roi=null;
  const f=await p.evaluate(()=>wmRead('shot')),state=mode==='candidate'?'new':mode;
  console.log('Draw state',view,f.meta.terrain.mode,'groups',Object.keys(f.meta.terrain.groups),f.meta.counts,'errors',errors.length);assert.equal(f.alpha,255);const id=cap===16?'Terrain / compatible real scans':'natural:forest_ground_04';
  for(const key of [id,'Road']){const g=f.meta.terrain.groups[key];assert.ok(g?.linked&&g.samplers>0&&g.samplers<=f.cap,key+' ground/road');}
  assert.ok(f.list.length&&f.list.every(o=>o.linked&&o.units<=f.cap));if(cap===16)assert.equal(f.meta.terrain.mode,'compatible');assert.equal(f.list.find(g=>g.name===id)?.eastField,(mode==='candidate'||mode==='deferred')?'array':'2d','the real linked ground program must bind the correct district texture type');
  assert.equal(f.meta.survey.massifStone,'ready');assert.equal(f.meta.sward,(mode==='candidate'||mode==='deferred')?'ready':mode==='base'?'disabled':'fallback');
  if(mode==='candidate'){assert.equal(f.meta.counts.preparation,'worker');assert.ok(f.meta.counts.workerMs>0);assert.ok(f.meta.counts.rooted>1400&&f.meta.counts.rooted<=3060);assert.ok(f.meta.counts.stone>25&&f.meta.counts.stone<=140);}
  if(process.env.WM_SWARD_RAYS==='1')f.survey=await p.evaluate(()=>wmSurvey());
  const {img:imgNew,...meta}=f;await writeFile(resolve(out,[cap,view,state].join('-')+'.png'),Buffer.from(imgNew.split(',')[1],'base64'));frames[state]=meta;
  if(basePage||pinnedFrames.has(view)){
   if(basePage)await selectView(basePage,view,'base');
   const bf=basePage?await basePage.evaluate(()=>wmRead('shot')):pinnedFrames.get(view);const {img,...rest}=bf;frames.release=rest;
   await writeFile(resolve(out,[cap,view,'release'].join('-')+'.png'),Buffer.from(img.split(',')[1],'base64'));
   assert.deepEqual(bf.meta.cam,frames[state].meta.cam);assert.deepEqual(bf.meta.rot,frames[state].meta.rot);assert.equal(bf.meta.hour,frames[state].meta.hour);assert.equal(bf.alpha,255);assert.ok(bf.list.every(o=>o.linked&&o.units<=bf.cap));assert.equal(bf.meta.survey.massifStone,'ready');assert.equal(bf.meta.sward,'disabled');
   if(view.startsWith('user')||view==='meadowwalk'||view==='verge114'){
    roi=await p.evaluate(async([a,b,tag])=>{
     const get=async uri=>{const bm=await createImageBitmap(await(await fetch(uri)).blob()),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bm,0,0);bm.close();return [c.width,c.height,ctx.getImageData(0,0,c.width,c.height).data];};
     const [w,h,A]=await get(a),[,,B]=await get(b);let count=0,gt5=0,sum=0;
     const roi=tag==='user003'?[.51,.49,.99,.86]:tag==='meadowwalk'?[0,.40,.97,.97]:[0,.40,.72,.75];
     for(let y=Math.floor(h*roi[1]);y<h*roi[3];y++)for(let x=Math.floor(w*roi[0]);x<w*roi[2];x++){const i=4*(y*w+x),d=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]));gt5+=d>5;sum+=d;count++;}return {pixels:count,changedOver5:gt5,meanMaxChannel:sum/count};},[img,imgNew,view]);
    if(mode==='candidate')assert.ok(roi.changedOver5>Math.max(140,W*H*.0015),view+' must affect visible meadow');
   }
   if(basePage&&timing){
    // Both independently booted renderers are parked; only the measured
    // render/readPixels executes; startup and hidden-tab throttling excluded.
    for(let k=0;k<+(process.env.WM_SWARD_BLOCKS||3);k++){const order=k%2?[1,0,0,1]:[0,1,1,0],block=[];for(const on of order){const page=on?p:basePage;await page.bringToFront();block.push({on,ms:await page.evaluate(()=>wmRead('time'))});}blocks.push(block);}
   }
  }
  let anchors=null;if(mode==='candidate'&&['user114','meadowwalk','verge114'].includes(view)){
   const visible=await p.evaluate(()=>wmRoots());assert.ok(visible.roots>0&&visible.stones>0&&visible.maxError<.001&&visible.highestRockClearance<.001&&visible.actualMeshRays.every(e=>e<.002),JSON.stringify(visible));
   anchors=await p.evaluate(()=>{try{wmSampleCull(true);return wmRoots();}finally{wmSampleCull(false);}});anchors.submitted=visible;assert.ok(anchors.roots>500&&anchors.moved>50&&anchors.stones>20);assert.ok(anchors.maxError<.001&&anchors.actualMeshRays.length===3&&anchors.actualMeshRays.every(e=>e<.002)&&anchors.highestRockClearance<.001,JSON.stringify(anchors));
  }
  if(mode==='candidate'&&view==='meadowwalk'){const rockFootprint=await p.evaluate(()=>wmStoneFootprint());assert.ok(rockFootprint.length>=3);assert.ok(rockFootprint.every(x=>x.full.covered>30&&x.terrainRayErrors.length===3&&x.terrainRayErrors.every(e=>e<.003)),'native projections must hit drawn terrain under the largest visible stones');await writeFile(resolve(out,'large-erratic-contact-'+cap+'.json'),JSON.stringify({view,cap,unit:'meters',camera:f.meta.cam,stones:rockFootprint},null,2));}
  let depth=null;if(process.env.WM_SWARD_DEPTH==='1'&&['user003','user114','user080','meadowwalk','pass-ground-feedback'].includes(view)){await p.bringToFront();depth=await p.evaluate(()=>wmDepth());assert.ok(depth.covered>5000);assert.equal(depth.holes,0);assert.equal(depth.leaks,0);}
  let cull=null;if(process.env.WM_SWARD_CULL==='1'&&mode==='candidate'){
   const angles=view==='user114'?[0,.19,-.33]:[0];const physical=await p.evaluate(as=>as.map((a,i)=>wmAperture(a,i?.35:0)),angles);for(const pair of physical)for(const q of pair){assert.equal(q.changed,0,'retain every native foreground or partially-covered vegetation pixel');assert.ok(q.cells[1]<=q.all[1]);}await writeFile(resolve(out,view+'-physical-cells.json'),JSON.stringify(physical));
   if(view==='bay-east'){
    // This lakeshore camera is outside the district. Do not clip it to the
    // pass-only 1100 m enclosure: use the untouched camera and the entire
    // real framebuffer as the comparison oracle, as well as the aperture above.
    const [reference,culled]=await p.evaluate(()=>[wmSampleCull(true),wmSampleCull(false)]);
    for(const q of [reference,culled]){assert.ok(q.meta.counts.submission.eligible.length>0&&q.meta.counts.submission.eligible.every(n=>n===0),'bay has no distance-eligible new vegetation or erratics');assert.equal(q.alpha,255);}
    assert.equal(physical[0][0].touched,0,'no district mesh contributes even one native sample in this bay view');
    for(const [key,q] of [['all',reference],['cells',culled]])await writeFile(resolve(out,view+'-full-'+key+'.png'),Buffer.from(q.img.split(',')[1],'base64'));
    assert.ok(reference.img===culled.img,'bay: every RGBA pixel in the unclipped native scene must match');
    cull={fullOriginalPngIdentical:true,submitted:[reference.draws,culled.draws],triangles:[reference.tris,culled.tris],eligible:culled.meta.counts.submission.eligible};
   }else{
   const fullOn=await fullCost(p,view,await p.evaluate(()=>wmSampleCull(true)));await p.evaluate(()=>wmRange(true));let prep=await p.evaluate(()=>wmSampleCull(true)),matches=0,frames=1;
   while(frames<10&&matches<2){const z=await p.evaluate(()=>wmSampleCull(true));frames++;matches=z.img===prep.img?matches+1:0;if(frames===2||frames===10){await writeFile(resolve(out,view+'-nocull-probe-'+(frames-1)+'.png'),Buffer.from(prep.img.split(',')[1],'base64'));await writeFile(resolve(out,view+'-nocull-probe-'+frames+'.png'),Buffer.from(z.img.split(',')[1],'base64'));}prep=z;}
   assert.equal(matches,2,view+': true reference image must stabilize before testing frustum culling');
   const uncull=prep,recull=await p.evaluate(()=>wmSampleCull(false));
   if(recull.img!==uncull.img){await writeFile(resolve(out,view+'-uncull-failure.png'),Buffer.from(uncull.img.split(',')[1],'base64'));await writeFile(resolve(out,view+'-recull-failure.png'),Buffer.from(recull.img.split(',')[1],'base64'));}
   assert.ok(recull.img===uncull.img,view+': do not cull even one visible pixel');assert.equal(recull.alpha,255);
   await p.evaluate(()=>wmRange(false));const fullOff=await fullCost(p,view,await p.evaluate(()=>wmSampleCull(false))),original=await verifyActual(p,fullOn,fullOff,view+'-cull');cull={submitted:[fullOn.frame.draws,fullOff.frame.draws],triangles:[fullOn.frame.tris,fullOff.frame.tris],boundedEntirePngIdentical:true,original};if(view==='pass-293'){assert.ok(fullOff.frame.draws<fullOn.frame.draws&&fullOff.frame.tris+20000<fullOn.frame.tris,JSON.stringify(cull));}
   }
  }
  if(mode==='driver'){
   const links=await p.evaluate(()=>window.__wmSwardFailedLinks);
   await writeFile(resolve(out,'driver-'+cap+'-native-link.json'),JSON.stringify(links,null,2));
   assert.ok(links?.length>0,'actual native shader link failure required');
   assert.ok(links.every(l=>l.linked===false&&l.shaders.some(s=>s.type===0x8b30&&s.compiled===false&&s.source.includes('wmDriverFailureWitness()')&&s.source.includes('sampler2DArray wmEastApron')&&s.log.includes('wmDriverFailureWitness'))),'real driver rejected only enhanced meadow');
   assert.ok(errors.some(msg=>msg.includes('wmDriverFailureWitness')),'genuine compiler diagnostic');
  }else assert.deepEqual(errors,[]);await writeFile(resolve(out,[cap,view,mode].join('-')+'.json'),JSON.stringify({frames,blocks,roi,depth,cull,anchors,errors,missing},null,2));console.log('PASS',cap,mode,view,Object.values(frames).map(x=>[x.draws,x.tris,x.ms]));
 }
 if(mode.endsWith('404'))assert.ok(missing.length>0);}
 await browser.close();browser=null;
}finally{releaseModule();releaseWorker();await browser?.close();await new Promise(r=>server.close(r));}
