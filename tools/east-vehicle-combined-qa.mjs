// Combined native witness: neither optional feature is intercepted. The
// readonly/snapshot hooks exist only on this loopback test server.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {stagePassFlora,textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
const root=resolve('dist'),out=resolve(process.env.WM_COMBINED_OUT??'combined-witness'),pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
await mkdir(out,{recursive:true});
const hook=`
${textureProfileProbe}
window.__joinedState=()=>{
 cmesh?.updateMatrixWorld(true);
 const wheels=[],lod=cmesh?.children.find(o=>o.visible&&o.name.startsWith('Licensed SUV'));
 if(lod)for(const name of ['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']){
  const o=lod.getObjectByName(name);if(!o)continue;const v=o.localToWorld(new T.Vector3(0,-.39,0)),ground=Math.abs(v.x-roadX(v.z))<6.8?terrain(v.x,v.z):walkerGround(v.x,v.z);
  wheels.push({name,gap:v.y-ground});
 }
 return {active,mode,first,speed,near:cam?.near,position:[p.x,p.z],car:{...car},camera:cam?.position.toArray(),terrain:stats?.terrainDiagnostics?.(),ground:stats?.passGroundActive,sky:scene?.userData.passSky,boughs:stats?.boughState,farBoughs:stats?.farBoughState,shoulder:stats?.shoulderBlendActive,foot:walkerGround(p.x,p.z),treeState:stats?.eastApronTreeState,plantState:stats?.eastApronPlantState,trees:stats?.eastApronTrees,herbs:stats?.eastApronHerbs,eastTris:stats?.eastApronTriangles,hero:heroVehicle?.state,heroTris:heroVehicle?.triangles,heroDraws:heroVehicle?.draws,heroSamplers:heroVehicle?.samplers,roll:heroVehicle?.roll,steer:heroVehicle?.steer,wheels,drawn:game.dataset.renderer,data:{...game.dataset}};
};
window.__joinedPose=(bearing,h=6.35,pp=.032)=>{
 p.yaw=freeYaw=bearing*Math.PI/180;pitch=pp;hour=h;cameraInit=true;cam.lookAt(new T.Vector3(cam.position.x+Math.sin(freeYaw)*Math.cos(pitch)*100,cam.position.y+Math.sin(pitch)*100,cam.position.z-Math.cos(freeYaw)*Math.cos(pitch)*100));let fog=basinMist(mist,cam.position.y,smooth(-.15,.14,Math.sin((hour-6)*Math.PI/12)));atmo(14,hour,cam,fog);cam.updateMatrixWorld();
};
window.__joinedShot=()=>{
 stats.terrainBefore?.(cam);render.render(scene,cam);stats.terrainAfter?.();const gl=render.getContext();gl.finish();
 const buf=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);let alpha=255;for(let i=3;i<buf.length;i+=4)alpha=Math.min(alpha,buf[i]);
 return {png:canvas.toDataURL('image/png'),alpha,draws:render.info.render.calls,tris:render.info.render.triangles,state:window.__joinedState()};
};
`;
const server=createServer(async(q,r)=>{try{
 const u=new URL(q.url,'http://localhost'),file=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(!file.startsWith(root+sep))throw Error('outside');let data=await readFile(file);
 if(file.endsWith('/game.mjs'))data=String(data).replace('canvas,antialias:true,alpha:false','canvas,preserveDrawingBuffer:true,antialias:true,alpha:false').replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){if(window.__wmPaused){window.__wmStopped=true;return;}requestAnimationFrame(frame);')+hook;
 r.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'})[extname(file)]??'application/octet-stream');r.end(data);
}catch{r.statusCode=404;r.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port,browser=await pw.firefox.launch({headless:false}),errors=[];
async function page(w=960){
 const p=await browser.newPage({viewport:{width:w,height:Math.round(w*9/16)},deviceScaleFactor:1});
 p.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.message);});p.on('console',m=>{if(m.type()==='error'&&/shader error|context lost|validate_status|gl_invalid|too many/i.test(m.text())){errors.push(m.text());console.log('shader error',m.text().slice(0,850));}});
 await p.addInitScript(()=>{const proto=WebGL2RenderingContext.prototype,get=proto.getParameter;proto.getParameter=function(v){const n=get.call(this,v);if(v===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return n;}});
 return p;
}
const state=p=>p.evaluate(()=>window.__joinedState()),wait=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:120000});
async function ready(p,pass=true){
 await wait(p,pass=>{const s=window.__joinedState?.(),d=s?.data;return s?.active&&s.drawn==='webgl'&&s.terrain?.mode==='compatible'&&s.terrain?.scan==='ready'&&s.treeState==='ready'&&s.plantState==='ready'&&s.hero==='ready'&&(!pass||s.ground)&&s.sky==='ready'&&s.boughs==='ready'&&s.farBoughs==='ready'&&s.shoulder;},pass);
 const a=await state(p);assert.ok(a.trees>=45&&a.herbs>=900&&a.eastTris<39000&&a.heroTris>10000&&a.heroTris<=45000&&a.heroDraws<=8);assert.equal(a.terrain.fragmentUnits,16);
}
async function shot(p,label){
 const x=await p.evaluate(()=>window.__joinedShot());assert.equal(x.alpha,255);assert.equal(x.state.terrain.mode,'compatible');assert.equal(x.state.terrain.fragmentUnits,16);assert.ok(x.state.terrain.groups&&Object.values(x.state.terrain.groups).every(g=>!g||g.linked&&g.within&&g.samplers<=16));assert.equal(x.state.hero,'ready');assert.equal(x.state.treeState,'ready');
 if(label!=='pass-003')assert.ok(x.state.heroSamplers>0&&x.state.heroSamplers<=16);
 const png=x.png;delete x.png;await writeFile(resolve(out,label+'.png'),Buffer.from(png.split(',')[1],'base64'));await writeFile(resolve(out,label+'.json'),JSON.stringify(x,null,2));
 console.log(label,JSON.stringify({draws:x.draws,tris:x.tris,hero:x.state.hero,heroTris:x.state.heroTris,heroSamplers:x.state.heroSamplers,trees:x.state.trees,herbs:x.state.herbs,terrain:x.state.terrain.groups,mode:x.state.mode,first:x.state.first,wheels:x.state.wheels}));
 return x;
}
try{
 let p;
 if(!process.argv.includes('--literal-only')){
 p=await page();
 try{const settle=await stagePassFlora(p);await p.goto(url+'/?qa=1&view=pass-feedback&graphics=balanced&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:150000});
  console.log('Actual pass flora',await settle());await ready(p);await settleTextureProfile(p);await p.evaluate(()=>{window.__wmPaused=true;});await wait(p,()=>window.__wmStopped);
  for(const heading of [3,114,80]){await p.evaluate(h=>window.__joinedPose(h),heading);await shot(p,'pass-'+String(heading).padStart(3,'0'));}
 }finally{await p.close();}
 p=await page();
 try{await p.goto(url+'/?qa=1&view=bay-car&graphics=balanced&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:150000});await ready(p,false);await settleTextureProfile(p);await p.evaluate(()=>{window.__wmPaused=true;});await wait(p,()=>window.__wmStopped);await shot(p,'bay-car');}
 finally{await p.close();}
 }
 if(!process.argv.includes('--fixed-only')){
  p=await page(640);
  try{await p.goto(url+'/',{waitUntil:'domcontentloaded',timeout:150000});await p.getByRole('button',{name:'Bắt đầu khám phá'}).click({timeout:150000});await ready(p);
   assert.equal(await p.locator('#quality').inputValue(),'auto');const start=await state(p);assert.equal(start.mode,'walk');assert.equal(start.wheels.length,4);assert.ok(start.wheels.every(w=>Math.abs(w.gap)<.12));
   await p.keyboard.down('KeyW');try{await wait(p,a=>Math.hypot(window.__joinedState().position[0]-a[0],window.__joinedState().position[1]-a[1])>1,start.position);}finally{await p.keyboard.up('KeyW');}
   await p.keyboard.press('KeyE');await wait(p,()=>window.__joinedState().mode==='drive');const car=await state(p);
   await p.keyboard.down('KeyW');try{await wait(p,a=>{const s=window.__joinedState();return Math.hypot(s.car.x-a.x,s.car.z-a.z)>4&&Math.abs(s.roll)>.02;},car.car);const moving=await state(p);await p.keyboard.down('KeyD');try{await wait(p,y=>{const s=window.__joinedState();return Math.abs(s.car.yaw-y)>.025&&Math.abs(s.steer)>.07;},moving.car.yaw);await shot(p,'literal-driving');}finally{await p.keyboard.up('KeyD');}}finally{await p.keyboard.up('KeyW');}
   await p.keyboard.down('Space');try{await wait(p,()=>Math.abs(window.__joinedState().speed)<.9);}finally{await p.keyboard.up('Space');}
   const stopped=await state(p);assert.ok(stopped.wheels.every(w=>Math.abs(w.gap)<.2));
   await p.keyboard.press('KeyC');await wait(p,()=>{const s=window.__joinedState();return s.mode==='drive'&&s.first&&s.near===.045;});await shot(p,'literal-cockpit');
   await p.keyboard.press('KeyC');await wait(p,()=>!window.__joinedState().first);await p.keyboard.press('KeyE');await wait(p,()=>window.__joinedState().mode==='walk');
   await p.keyboard.press('KeyM');await p.locator('#journal[open]').waitFor();assert.equal(await p.locator('#quality').inputValue(),'auto');await p.locator('#quality').selectOption('1');assert.equal(await p.locator('#quality').inputValue(),'1');await p.locator('#close').click();
   const foot=await state(p);await p.keyboard.down('KeyW');try{await wait(p,a=>Math.hypot(window.__joinedState().position[0]-a[0],window.__joinedState().position[1]-a[1])>1,foot.position);}finally{await p.keyboard.up('KeyW');}
   console.log('PASS literal / both real feature assets, Auto → Balanced, walking, physical wheel contacts, enter, accelerating, steer, braking, cockpit, exit, map; car travel',Math.hypot(stopped.car.x-car.car.x,stopped.car.z-car.car.z));
  }finally{await p.close();}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await new Promise(r=>server.close(r));}
