import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.min.js';import {canopySun} from '../dist/canopy-shade.mjs';import {woodlandStrength} from '../dist/woodland-shadow-raster.mjs';import {field,acceptBytes,skyDay,reduceAmbient,createCanopyTransfer,applyClosure} from '../dist/canopy-transfer.mjs';
import {clusterMaterial} from '../dist/needle-clusters.mjs';
const b=readFileSync(new URL('../dist/media/canopy-transfer/field.rgba',import.meta.url));
test('source field tied to checked actual alpha geometry; coverage is neither global nor constant',()=>{
 assert(acceptBytes(b));const n=field.w*field.h;let deep=0,deepHigh=0,gaps=0;for(let i=0;i<n;i++){deep+=b[i*4]>102;deepHigh+=b[i*4+2]>102;gaps+=b[i*4]<26;}assert.equal(n,40740);assert.equal(deep,15529);assert.equal(deepHigh,9149);assert.ok(gaps>10000);const bad=Uint8Array.from(b);bad[0]^=1;assert(!acceptBytes(bad));});
test('dawn gap cannot be solved by increasing strength of the old direct shadow; nights retain same irradiance',()=>{
 const y=canopySun(6.35)[1];assert.equal(woodlandStrength(y,0),0);assert.equal(skyDay(y),1);assert.equal(skyDay(-.1),0);assert.equal(reduceAmbient(1,0),1);assert.equal(reduceAmbient(0,1),1);assert.ok(reduceAmbient(1,1)>=.4599);});
test('terrain single sampler affects ONLY indirect diffuse; no silhouette, emissive or sun rewrite',()=>{
 for(const kind of ['terrain','understory']){const l=T.ShaderLib.standard,s={vertexShader:l.vertexShader,fragmentShader:(kind==='terrain'?'varying vec3 vWmCompatWorld;\n':'')+l.fragmentShader,uniforms:{}};assert(applyClosure(s,kind,{value:{}},{value:1}));
 assert.equal((s.vertexShader+s.fragmentShader).split('uniform sampler2D wmCanopyClosure;').length-1,1);
 assert.match(s.fragmentShader,/reflectedLight.indirectDiffuse\*=/);assert.doesNotMatch(s.fragmentShader,/reflectedLight.directDiffuse\*=|reflectedLight.directSpecular\*=/);
 if(kind==='terrain')assert.equal(s.vertexShader,l.vertexShader);assert.equal(s.fragmentShader.includes('texture2D(wmCanopyClosure'),kind==='terrain');assert(s.vertexShader.includes('#include <project_vertex>'));}});
test('same fast leaf sky and sunlight as before; only woody regions receive transfer',()=>{
 const mat=clusterMaterial(null,null,null),l=T.ShaderLib.lambert,s={vertexShader:l.vertexShader,fragmentShader:l.fragmentShader,uniforms:{}};mat.onBeforeCompile(s,{});const f=s.fragmentShader;assert(applyClosure(s,'stem-mid',{value:{}},{value:1}));assert.equal(s.fragmentShader,f);assert.match(s.vertexShader,/if\(!leaf\)sky\*=wmSkyAccess/);assert.match(s.vertexShader,/\+direct\*mix\(leaf/);});
test('network errors and wrong field keep previous shader; after good load rollback removes all canopy-transfer code',async()=>{
 for(const get of [async()=>({ok:false}),async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(2)}),async()=>{throw Error('offline');}]){const ctl=createCanopyTransfer(get),m=new T.MeshStandardMaterial(),old=m.onBeforeCompile,key=m.customProgramCacheKey();ctl.register(m,'terrain');assert.equal(await ctl.ready,false);assert.equal(ctl.status,'fallback');assert.equal(m.onBeforeCompile,old);assert.equal(m.customProgramCacheKey(),key);}
});
function harness(cap=16){const m=new T.MeshStandardMaterial(),key=m.customProgramCacheKey(),props={currentProgram:null,__version:-1},gl={};let calls=0;
 const renderer={getContext:()=>gl,properties:{get:()=>props},capabilities:{maxTextures:cap},shadowMap:{enabled:false}};
 const ctl=createCanopyTransfer(async()=>({ok:true,arrayBuffer:async()=>Uint8Array.from(b).buffer}),renderer,(g,p,n)=>{calls++;assert.equal(g,gl);return {linked:p.link,within:p.link&&p.units<=n,samplers:p.units};});
 ctl.register(m,'terrain');ctl.stand(true);ctl.sun(.1);const bind=(units,link=true)=>{props.currentProgram={program:{units,link}};props.__version=m.version;};return {m,key,ctl,renderer,props,bind,count:()=>calls};}
test('observe original real program and version before append; never infer budget from device name or cap alone',async()=>{
 const {m,key,ctl,bind,count,props}=harness();assert(await ctl.ready);ctl.after();assert.equal(key,m.customProgramCacheKey());assert.equal(count(),0);bind(11);props.__version-=1;ctl.after();assert.equal(count(),0);props.__version=m.version;ctl.after();assert.notEqual(key,m.customProgramCacheKey());assert.equal(m.defines.WM_LOCAL_CROWN_TRANSFER,1);bind(12);ctl.after();ctl.after();assert.equal(count(),2);assert.deepEqual(ctl.receipts.map(r=>r.units),[11,12]);assert(ctl.rollback());assert.equal(key,m.customProgramCacheKey());assert.equal(m.defines.WM_LOCAL_CROWN_TRANSFER,undefined);const s={...T.ShaderLib.standard,uniforms:{}};m.onBeforeCompile(s,{});assert(!s.vertexShader.includes('wmClosure'));assert(!s.uniforms.wmCanopyClosure);});
test('in-budget Balanced program is removed *before* High draw; full original High budget keeps real sun/shaders not optional transfer',async()=>{
 const {m,key,ctl,renderer,bind}=harness(32);await ctl.ready;bind(30);ctl.after();bind(31);ctl.after();assert.equal(ctl.status,'ready');renderer.shadowMap.enabled=true;ctl.before();assert.equal(key,m.customProgramCacheKey());ctl.after();assert.equal(ctl.receipts.length,2);bind(32);assert(ctl.after());assert.equal(key,m.customProgramCacheKey());assert.equal(ctl.status,'fallback');assert.equal(renderer.shadowMap.enabled,true);assert.equal(ctl.receipts.at(-1).reason,'no-measured-sampler-headroom');});
test('unexpected rejected candidate links restore originals before the existing terrain-recovery path',async()=>{
 const {m,key,ctl,bind}=harness();await ctl.ready;bind(15);ctl.after();bind(17,false);assert(ctl.after());assert.equal(ctl.status,'fallback');assert.equal(key,m.customProgramCacheKey());assert.equal(ctl.receipts.at(-1).reason,'driver-rejected-program');assert.equal(ctl.rollback(),false);});

test('cached Three material variant uniform dictionary is rebound before rendering after night/shadow and late rebuild',async()=>{
 const {m,ctl,renderer,props,bind}=harness();await ctl.ready;props.uniforms={old:{value:7}};props.uniformsList=[];bind(11);ctl.after();
 const day=props.uniforms.wmCanopyDay,closure=props.uniforms.wmCanopyClosure;assert.equal(day.value,1);assert.ok(closure.value.isDataTexture);assert.equal(props.uniformsList,null);assert.equal(props.uniforms.old.value,7);
 // The renderer cache hit retains its last dictionary (the shipped Kt only
 // resets it on a cache miss). Model exactly that stale-dictionary shape.
 renderer.shadowMap.enabled=true;ctl.sun(-.1);ctl.before();assert.equal(props.uniforms.wmCanopyDay,undefined);assert.equal(props.uniforms.wmCanopyClosure,undefined);
 bind(11);ctl.after();assert.equal(props.uniforms.wmCanopyDay,day);assert.equal(day.value,0);props.uniforms={old:{value:9}};props.uniformsList=[];ctl.sun(.15);ctl.before();assert.equal(props.uniforms.wmCanopyDay,day);assert.equal(props.uniforms.wmCanopyClosure,closure);assert.equal(day.value,1);assert.equal(props.uniforms.old.value,9);assert.equal(props.uniformsList,null);
});

test('actual attached source-derived groups synchronize flag and references after shadow guard, before any possible cache compile',async()=>{
 const a=new T.MeshStandardMaterial(),h=a.clone(),c=a.clone(),props=new Map([a,h,c].map(m=>[m,{currentProgram:null,__version:-1,uniforms:{},uniformsList:[]}])) ;
 const renderer={getContext:()=>({}),properties:{get:m=>props.get(m)},capabilities:{maxTextures:32},shadowMap:{enabled:true}};
 const ctl=createCanopyTransfer(async()=>({ok:true,arrayBuffer:async()=>Uint8Array.from(b).buffer}),renderer,(_,p)=>({linked:true,within:true,samplers:p.units}));ctl.register(a,'terrain');ctl.stand(true);ctl.sun(.14);await ctl.ready;
 const bind=units=>{const p=props.get(a);p.currentProgram={program:{units}};p.__version=a.version;};bind(30);ctl.after();ctl.syncDerived(a,[a,h,c]);
 for(const m of [a,h,c]){assert.equal(m.defines.WM_LOCAL_CROWN_TRANSFER,1);assert.equal(props.get(m).uniforms.wmCanopyDay.value,1);assert.equal(props.get(m).uniformsList,null);}
 renderer.shadowMap.enabled=false;ctl.sun(-.2);ctl.before(); // world split may have synced earlier in this same frame
 assert.equal(h.defines.WM_LOCAL_CROWN_TRANSFER,1);ctl.syncDerived(a,[a,h,c]);
 for(const m of [a,h,c]){assert.equal(m.defines.WM_LOCAL_CROWN_TRANSFER,undefined);assert.equal(props.get(m).uniforms.wmCanopyDay,undefined);}
 bind(30);ctl.after();ctl.syncDerived(a,[a,h,c]);for(const m of [a,h,c]){assert.equal(m.defines.WM_LOCAL_CROWN_TRANSFER,1);assert.equal(props.get(m).uniforms.wmCanopyDay.value,0);}
});
