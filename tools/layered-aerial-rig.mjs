// Focused real WebGL survey-ridge + dome + lake diagnostic (not full game).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';

const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),out=resolve(process.env.WM_AERIAL_OUT??'artifacts/layered-aerial-rig');
const executable=process.env.WM_CHROMIUM,caps=(process.env.WM_AERIAL_CAP??'16,32').split(',').map(Number);
assert.ok(caps.length>0&&caps.every(x=>[16,32].includes(x)));
const feature='/layered-aerial.mjs',requests=[];
let enabled=false,browser;
const html=`<!doctype html><canvas></canvas><script type=module>
import * as T from '/vendor/three.module.min.js';
import {createValleyAir} from '/valley-air.mjs';
import {addSurveyRidges} from '/survey-massif.mjs';
import {addAtmo} from '/atmosphere.mjs';
import {spawn,terrain} from '/world.mjs';
const canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true,antialias:true});
r.setSize(innerWidth,innerHeight,false);r.outputColorSpace=T.SRGBColorSpace;
const gl=r.getContext(),scene=new T.Scene(),cam=new T.PerspectiveCamera(67,innerWidth/innerHeight,.12,10500),air=createValleyAir();
scene.fog=new T.FogExp2(0xa5b9bf,.0003);scene.userData.nativeWebGL2=r.capabilities.isWebGL2;
const ridge=addSurveyRidges(scene),step=addAtmo(scene,(...args)=>air.update(...args));air.install(scene);
window.rv=()=>[scene.userData.passSky,ridge.userData.massifStone,!!scene.userData.layeredAerial];
window.rs=([hour,mist,stop,bearing])=>{
 const {x,z}=spawn(stop),y=terrain(x,z)+1.76,heading=bearing*Math.PI/180;
 cam.position.set(x,y,z);cam.lookAt(x+Math.sin(heading),y+.025,z-Math.cos(heading));cam.updateMatrixWorld(true);
 step(14,hour,cam,mist);r.render(scene,cam);gl.finish();
 const w=canvas.width,h=canvas.height,p=new Uint8Array(4*w*h);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
 let raw='';for(let i=0;i<p.length;i+=16384)raw+=String.fromCharCode(...p.subarray(i,i+16384));
 const pr=r.properties.get(ridge.material).currentProgram?.program;
 if(!pr)throw Error('survey program did not draw');
 const samplers=[];for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i++){const a=gl.getActiveUniform(pr,i);if([0x8b5e,0x8b5f,0x8b60,0x8b62,0x8dc1,0x8dc4,0x8dc5,0x8dca,0x8dcb,0x8dcf,0x8dd2,0x8dd3,0x8dd4,0x8dd7].includes(a.type))samplers.push([a.name,a.size]);}
 const fog=gl.getAttachedShaders(pr).filter(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER).map(s=>gl.getShaderSource(s)).join('');
 return {raw:btoa(raw),png:canvas.toDataURL('image/png'),meta:{w,h,samplers,linked:gl.getProgramParameter(pr,gl.LINK_STATUS),
  layered:fog.includes('float wmOptical='),camera:cam.position.toArray(),orientation:cam.quaternion.toArray(),calls:r.info.render.calls,
  triangles:r.info.render.triangles,physical:window.nativeUnits,cap:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),err:gl.getError(),
  device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)}};
};
</script>`;
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.webp':'image/webp','.png':'image/png'};
const server=createServer(async(req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/rig'){res.writeHead(200,{'Content-Type':mime['.html']});res.end(html);return;}
 const record=s=>{if(p===feature)res.on('finish',()=>requests.push(s));};
 if(p===feature&&!enabled){record(404);res.writeHead(404);res.end('Unavailable');return;}
 try{const f=resolve(root,'.'+p);assert.ok(f.startsWith(root+sep));const b=await readFile(f);record(200);
  res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});res.end(b);
 }catch{record(404);res.writeHead(404);res.end();}
});
const poses={dawn:[6.35,0,1,113],noon:[11.5,0,1,113],dusk:[17.45,0,1,113],night:[23,0,1,113],mist:[8.4,.55,1,113],pass114:[6+26/60,0,0,114]};
try{
 await mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=executable?await pw.chromium.launch({executablePath:executable,headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}):await pw.firefox.launch({headless:false});
 const report={scope:'actual surveyed ridge + photograph sky/water isolated rig, not full game',caps:{}};
 for(const cap of caps){
  const frames={},rows={};report.caps[cap]=rows;
  for(const mode of ['fallback','layered']){
   enabled=mode==='layered';requests.length=0;
   const p=await browser.newPage({viewport:{width:400,height:225},deviceScaleFactor:1}),errors=[];
   p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/shader|context lost|validate_status|invalid_operation/i.test(m.text()))errors.push(m.text());});
   try{
    await p.addInitScript(cap=>{const w=WebGL2RenderingContext.prototype,g=w.getParameter;w.getParameter=function(k){const n=g.call(this,k);
     if(k===this.MAX_TEXTURE_IMAGE_UNITS){window.nativeUnits=n;return cap===16?Math.min(16,n):n;}
     return k===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS&&cap===16?Math.min(32,n):n;};},cap);
    await p.goto('http://127.0.0.1:'+server.address().port+'/rig',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(on=>{const s=window.rv?.();return s?.[0]==='ready'&&s[1]==='ready'&&s[2]===on;},enabled,{timeout:60000});
    await p.waitForTimeout(1000); // original fade reaches full measured light
    for(const [name,pose] of Object.entries(poses)){
     const {meta,...img}=await p.evaluate(row=>window.rs(row),pose);
     const raw=Buffer.from(img.raw,'base64'),png=Buffer.from(img.png.split(',')[1],'base64'),key=mode+'-'+name;
     assert.equal(raw.length,meta.w*meta.h*4);assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
     await writeFile(resolve(out,cap+'-'+key+'.png'),png);
     rows[key]=meta;frames[key]=raw;
     assert.ok(meta.calls>=3&&meta.triangles>30000&&meta.linked&&meta.err===0&&meta.cap===cap&&meta.physical>=32);
     assert.ok(meta.samplers.reduce((s,[,units])=>s+units,0)<=cap);
     assert.equal(meta.layered,enabled);assert.ok(raw.every((v,i)=>i%4!==3||v===255));
    }
    assert.deepEqual(requests,[enabled?200:404],'real HTTP response');assert.deepEqual(errors,[]);
   }finally{await p.close();}
  }
  const diffs={};rows.differences=diffs;
  for(const name of Object.keys(poses)){
   const a='fallback-'+name,b='layered-'+name,raw=frames[a],next=frames[b];
   for(const field of ['w','h','samplers','camera','orientation','calls','triangles'])assert.deepEqual(rows[a][field],rows[b][field]);
   let over3=0,max=0;for(let i=0;i<raw.length;i+=4){const x=Math.max(Math.abs(raw[i]-next[i]),Math.abs(raw[i+1]-next[i+1]),Math.abs(raw[i+2]-next[i+2]));max=Math.max(max,x);over3+=x>3;}
   diffs[name]={over3,max};
   if(name==='night')assert.deepEqual(raw,next,'night pixels exact');
   else assert.ok(over3>=100,'visible change in actual surveyed scene '+name);
  }
 }
 await writeFile(resolve(out,'rig.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
