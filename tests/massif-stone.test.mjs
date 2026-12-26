import test from'node:test';import assert from'node:assert/strict';import{readFileSync,statSync}from'node:fs';import*as T from'../dist/vendor/three.module.min.js';import{configureRidge,configureScarp,stoneMaps}from'../dist/massif-stone.mjs';import{applyHeadwallPhoto}from'../dist/headwall-photo.mjs';
test('cirque uses one packed sample, optical material never controls framebuffer alpha',()=>{
 const m=new T.MeshLambertMaterial(),u={value:1};let old=false;m.onBeforeCompile=s=>{old=true;};configureRidge(m,u);
 const s={vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader,uniforms:{}};m.onBeforeCompile(s,{});
 assert.ok(old);assert.equal(s.uniforms.wmStoneMode,u);assert.equal((s.fragmentShader.match(/texture2D\(map,/g)||[]).length,1);assert.ok(!s.fragmentShader.includes('#include <map_fragment>'));assert.match(s.fragmentShader,/mat3\(viewMatrix\)\*normalize\(surveyed\)/);assert.equal(m.transparent,false);assert.equal(m.depthWrite,true);
});
test('eastern face preserves its atlas/sample budget and live-normal program',()=>{
 const m=applyHeadwallPhoto(new T.MeshStandardMaterial());const s={fragmentShader:T.ShaderLib.standard.fragmentShader,vertexShader:T.ShaderLib.standard.vertexShader,uniforms:{}};m.onBeforeCompile(s,{});
 assert.match(s.fragmentShader,/wmFacies\.a/);assert.match(s.fragmentShader,/wmSurveyNormal/);assert.equal((s.fragmentShader.match(/texture2D\(wmHeadwallPhoto,sampleUV/g)||[]).length,1);assert.equal(Object.keys(s.uniforms).filter(x=>x==='wmHeadwallPhoto').length,1);assert.equal(s.uniforms.wmStoneMode.value,0);
});
test('both measured maps are optional with no-document fallback, cannot alter mesh footing or sampler limit',async()=>{
 assert.equal(await stoneMaps(),null);
 for(const f of ['cirque','seekofel']){
 const url=new URL('../dist/media/massif-stone/'+f+'.webp',import.meta.url);assert.ok(statSync(url).size<3400000);assert.equal(readFileSync(url).subarray(8,12).toString(),'WEBP');}
 const s=readFileSync(new URL('../dist/massif-stone.mjs',import.meta.url),'utf8');
 assert.ok(!/geometry\.setAttribute|new T\.Mesh\(|getParameter|WebGL2RenderingContext/.test(s));
});
import{terrain,roadX,roadHeight,WATER,lakeWalk}from'../dist/world.mjs';
import{terrain as oldGround}from'../dist/world-core.mjs';
import{groundX,groundZ,gridCell}from'../dist/ground-grid.mjs';
import{makeSpurSurface,spurHeight,spurRadius}from'../dist/massif-spur.mjs';
test('two surveyed peaks replace the actual 003° authored cone; road and lake are outside its influence',()=>{
 const f=makeSpurSurface(oldGround);assert.ok(oldGround(821,-1262)-f(821,-1262)>65);
 let affected=0,lo=Infinity,hi=-Infinity,west=0,east=0;
 for(let j=0;j<=256;j++)for(let i=0;i<=256;i++){const x=groundX(i),z=groundZ(j),y=oldGround(x,z),q=f(x,z);
 if(Math.abs(q-y)>.02){affected++;assert.ok(Math.abs(x-roadX(z))>150&&y>WATER+35&&spurRadius(x,z)<1.1);lo=Math.min(lo,q-y);hi=Math.max(hi,q-y);}
 if(z< -1160&&z> -1470&&(x>650&&x<995)){if(x<795)west=Math.max(west,q);if(x>870)east=Math.max(east,q);}
 }assert.ok(affected>350&&affected<680);assert.ok(lo< -65&&hi>130&&west>375&&east>400);
 for(let z=-2300;z<=2300;z+=11)assert.equal(terrain(roadX(z),z),roadHeight(z));for(const p of lakeWalk())assert.equal(f(p.x,p.z),oldGround(p.x,p.z));
});
test('new crest footing agrees with each rendered native triangle across its face',()=>{
 for(let z=-1390;z< -1170;z+=19)for(let x=640;x<950;x+=17){
  const i=gridCell(x,groundX),j=gridCell(z,groundZ),a=groundX(i),b=groundX(i+1),c=groundZ(j),d=groundZ(j+1),
   u=(x-a)/(b-a),v=(z-c)/(d-c),q=u+v<=1?terrain(a,c)+(terrain(b,c)-terrain(a,c))*u+(terrain(a,d)-terrain(a,c))*v:terrain(b,d)+(terrain(a,d)-terrain(b,d))*(1-u)+(terrain(b,c)-terrain(b,d))*(1-v);
  assert.ok(Math.abs(terrain(x,z)-q)<.002);
 }
});

test('003° native frustum contains two distinct surveyed shoulders and an intervening saddle, not the flat first draft',()=>{
 const C=new T.PerspectiveCamera(67,720/405,.1,14000);
 C.position.set(-606,80.3977088553802,635);C.quaternion.set(.012995179186584788,-.026174736386892383,.00034029074295743666,.9995728551212242);C.updateMatrixWorld();
 const xs=Array.from({length:257},(_,i)=>groundX(i)).filter(x=>x>=200&&x<=1450),zs=Array.from({length:257},(_,i)=>groundZ(i)).filter(z=>z>=-2100&&z<=-500);
 const point=(x,z)=>{const p=new T.Vector3(x,terrain(x,z),z).project(C);return [(1+p.x)*360,(1-p.y)*202.5];};
 const points=zs.map(z=>xs.map(x=>point(x,z))),shares=[561,569,582],top=shares.map(()=>Infinity);
 const edge=(p,q)=>shares.forEach((x,k)=>{if(x<Math.min(p[0],q[0])||x>Math.max(p[0],q[0])||Math.abs(p[0]-q[0])<1e-7)return;const f=(x-p[0])/(q[0]-p[0]);top[k]=Math.min(top[k],p[1]+f*(q[1]-p[1]));});
 for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++){const a=points[j][i],b=points[j][i+1],c=points[j+1][i],d=points[j+1][i+1];edge(a,b);edge(a,c);edge(b,c);edge(b,d);edge(c,d);}
 assert.ok(top.every(Number.isFinite));assert.ok(top[1]-top[0]>4.5&&top[1]-top[2]>8&&Math.abs(top[0]-top[2])>2.5,'projected rock shoulders '+top.join(','));
});
