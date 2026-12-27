// Same-context native pixel and leaf-layer gate for the exterior Fir B.
// The retained v60 geometry/material pair is the exact one used immediately
// before the optional graft. Visibility, light, placement and camera do not
// move between captures. No user captures, fixtures or network assets.
// Isolated raw and alpha-tested layer counts are not a hardware FPS claim.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {resolve,sep,extname,dirname} from 'node:path';
import {readFile} from 'node:fs/promises';
import {textureProfileProbe,settleTextureProfile} from './settled-pass-flora.mjs';
const pw=createRequire(import.meta.url)(process.env.WM_PLAYWRIGHT_PACKAGE??'playwright');
const root=resolve('dist'),cap=Number(process.env.WM_FIR_CAP??16);
const bridge=textureProfileProbe+`
window.wmFirReady=()=>stats.matureBoughState==='ready'&&stats.swardState==='ready'&&stats.matureForestState==='ready';
window.wmFirScene=mode=>{
 const meshes=scene.children.filter(o=>o.userData.wmPair);
 if(meshes.length!==2)throw Error('Expected exactly two retained fir LODs');
 for(const o of meshes){const [g,m]=o.userData.wmPair[mode];g.attributes.wmStemScale.array.set(o.geometry.attributes.wmStemScale.array);g.attributes.wmStemScale.needsUpdate=true;o.geometry=g;o.material=m;}
 render.render(scene,cam);let gl=render.getContext(),w=canvas.width,h=canvas.height,px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
 if(mode==='base')window.wmReferencePx=px;let changed=0,holes=0;
 for(let i=0;i<px.length;i+=4){if(px[i+3]!==255)holes++;if(Math.max(...[0,1,2].map(j=>Math.abs(px[i+j]-wmReferencePx[i+j])))>6)changed++;}
 return {changed,holes,draws:render.info.render.calls,triangles:render.info.render.triangles,ground:stats.terrainDiagnostics().mode,fragmentUnits:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)};
};
window.wmAlphaCost=(mode,tier="all")=>{
  const rt=new T.WebGLRenderTarget(canvas.width,canvas.height,{depthBuffer:false,stencilBuffer:false}),oldrt=render.getRenderTarget(),oldclear=render.getClearColor(new T.Color()),olda=render.getClearAlpha();
  const list=[],sub=new T.Scene();const M=[];
  for(const o of scene.children.filter(o=>o.userData.wmPair&&o.visible&&(tier==='all'||o.name.endsWith('-'+tier)))){
    const [g,mat]=o.userData.wmPair[mode];const pr=render.properties.get(mat);const u=pr.uniforms?.wmNeedles?.value;if(!u)throw Error('unbound foliage sampler '+o.name);const m=new T.ShaderMaterial({uniforms:{needleMap:{value:u}},side:T.DoubleSide,transparent:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,depthTest:false,depthWrite:false,toneMapped:false,
     vertexShader:'attribute float wmPart;varying vec2 st;void main(){st=uv;gl_Position=wmPart<1.5?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
     fragmentShader:'uniform sampler2D needleMap;varying vec2 st;void main(){float a=texture2D(needleMap,st).a;gl_FragColor=vec4(1./255.,step(.29,a)/255.,0.,0.);}'});
    M.push(m);const v=new T.InstancedMesh(g,m,o.count);v.count=o.count;v.instanceMatrix=o.instanceMatrix;v.matrixAutoUpdate=false;v.matrix.copy(o.matrixWorld);v.frustumCulled=false;sub.add(v);
  }
  try{render.setRenderTarget(rt);render.setClearColor(0,0);render.render(sub,cam);const a=new Uint8Array(4*rt.width*rt.height);render.readRenderTargetPixels(rt,0,0,rt.width,rt.height,a);let covered=0,survived=0,peak=0,uniqueHull=0,uniqueAccepted=0,peakAccepted=0,hist=new Uint32Array(256);for(let j=0;j<a.length;j+=4){covered+=a[j];survived+=a[j+1];peak=Math.max(peak,a[j]);uniqueHull+=(a[j]>0);uniqueAccepted+=(a[j+1]>0);peakAccepted=Math.max(peakAccepted,a[j+1]);hist[a[j+1]]++;}return {covered,survived,peak,uniqueHull,uniqueAccepted,peakAccepted,hist:Array.from(hist).slice(0,peakAccepted+1)};}
  finally{render.setRenderTarget(oldrt);render.setClearColor(oldclear,olda);rt.dispose();M.forEach(m=>m.dispose());sub.children.forEach(o=>o.dispose());}
 };
if(!window.wmFirFirst){render.render(scene,cam);window.wmFirFirst=true;}
`;
const marker='render.render(scene,cam)',keep='mesh.geometry=geo;mesh.material=mat;if(d)',dispose='original.dispose();old.dispose();depth?.dispose();';
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+sep))throw Error('missing');let b=await readFile(f);
 if(u.pathname==='/montane-stand.mjs'){const s=String(b);assert.ok(s.includes(keep)&&s.includes(dispose));b=s.replace(keep,'mesh.userData.wmPair={base:[original,old],new:[geo,mat]};'+keep).replace(dispose,'/* retain previous bound native pair for this check */');}
 if(u.pathname==='/game.mjs'){const s=String(b);assert.equal(s.split(marker).length,2);b=s.replace('function frame(ts){requestAnimationFrame(frame);','function frame(ts){requestAnimationFrame(frame);if(window.wmFirPause)return;').replace(marker,bridge);}
 res.setHeader('Content-Type',mime[extname(f)]??'application/octet-stream');res.end(b);}catch(e){res.writeHead(404);res.end();}});
let browser;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const bin=process.env.WM_CHROMIUM;
 browser=bin?await pw.chromium.launch({headless:true,executablePath:bin,env:{...process.env,LD_LIBRARY_PATH:dirname(bin)},args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--renderer-process-limit=1']}):await pw.firefox.launch({headless:false});
 for(const view of process.argv.slice(2).length?process.argv.slice(2):['pass-feedback','pass-293','cloud-study']){
  const p=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1}),errors=[];
  try{
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|invalid_operation|too many|context lost/i.test(m.text()))errors.push(m.text());});
   if(cap===16)await p.addInitScript(()=>{const P=WebGL2RenderingContext.prototype,k=P.getParameter;P.getParameter=function(v){if(v===this.MAX_TEXTURE_IMAGE_UNITS)return 16;if(v===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return 32;return k.call(this,v);};});
   await p.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&graphics=balanced&view='+view+'&worldTime=14&floraTime=14',{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>window.wmFirReady?.()&&document.querySelector('#game').dataset.qaPassSky==='ready',null,{timeout:180000});await settleTextureProfile(p);
   const f=await p.evaluate(()=>{window.wmFirPause=true;const base=wmFirScene('base'),a=wmAlphaCost('base'),newer=wmFirScene('new'),b=wmAlphaCost('new');return {base,newer,a,b};});
   assert.equal(f.base.draws,f.newer.draws);assert.ok(f.newer.triangles<f.base.triangles);assert.equal(f.newer.holes,0);assert.ok(f.newer.changed>700,'tangible visible change in the actual full scene');
   for(const t of [f.a,f.b])assert.ok(t.peak<255&&t.peakAccepted<255&&t.uniqueAccepted>1000);
   assert.ok(f.b.covered<=f.a.covered*1.15,'no large raw fragment-envelope regression');
   assert.ok(f.b.uniqueAccepted>f.a.uniqueAccepted*1.15,'retain measurably more visible foliage');
   assert.ok(f.b.survived/f.b.uniqueAccepted<3.8,'no hidden pile of internal alpha layers');
   assert.equal(f.newer.ground,cap===16?'compatible':'full');assert.ok(cap===16?f.newer.fragmentUnits===16:f.newer.fragmentUnits>=32);
   assert.deepEqual(errors,[]);console.log('PASS',cap,view,JSON.stringify(f));
  }finally{await p.close();}
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
