// Mesh-derived real fir specimen tier. Existing placement and collisions remain unchanged.
import * as T from './vendor/three.module.min.js';
import {roadX,seedRand,fb,smooth,WATER} from './world.mjs';
import {installNearLeafLight} from './near-leaf-light.mjs';
const base=new URL('./media/mature-fir/',import.meta.url);
export const MAX_FIRS=15, MAX_FIR_FACES=25000, MAX_DETAIL_FIRS=6;
const eligible=t=>(t[5]??t[3])>=13&&t[2]>485&&t[2]<720&&roadX(t[2])-t[0]>12&&roadX(t[2])-t[0]<145;
// Forest age/structure: develop a continuous mature stand west of the pass,
// with older 18–28 m canopy trees and younger gap-fill trees. Keep road clear.
export function maturePassPlanting(ground,trees,obstacles=[]){
 const r=seedRand(6327715),updated=[],added=[],bins=new Map(),unit=8;
 const zone=(x,z)=>{const d=roadX(z)-x;return smooth(13,23,d)*(1-smooth(125,153,d))*smooth(495,525,z)*(1-smooth(684,720,z));};
 const push=(x,z,R)=>{const k=Math.floor(x/unit)+':'+Math.floor(z/unit);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,R]);};
 const clear=(x,z,R)=>{const i=Math.floor(x/unit),j=Math.floor(z/unit);for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(const [X,Z,Q] of bins.get((i+a)+':'+(j+b))??[])if(Math.hypot(x-X,z-Z)<R+Q)return false;return true;};
 let mature=0,max=0;
 const forest=trees.map(t=>{
  const [x,y,z,w,a,h=w,tint=1,tag]=t,weight=zone(x,z);
  if(weight<.05)return t;
  const age=fb(x*.052+61,z*.043),target=(age>.37?18+10*age:12+9*age),height=Math.max(h,h+(target-h)*weight),width=w+(height*1.08-w)*weight;
  if(height>=18)mature++;max=Math.max(max,height);updated.push([x,y,z,width,a,height,tint,tag]);return updated.at(-1);
 });
 for(const t of [...forest,...obstacles])if(t[2]>470&&t[2]<750)push(t[0],t[2],Math.max(1.4,t[3]*.125));
 // Plant young and mid-age stems in natural gaps, not rows or paved verge.
 for(let k=0;k<2600&&added.length<110;k++){
  const z=526+r()*155,d=15+r()**.90*116,x=roadX(z)-d,y=ground(x,z),slope=Math.hypot(ground(x+2,z)-y,ground(x,z+2)-y)/2;
  const cover=zone(x,z),patch=fb(x*.040+15,z*.041),age=r(),h=8+13.5*age**.65,w=h*(.99+.16*r()),R=Math.max(1.4,w*.12);
  if(d<15||cover<.55||patch<.32||!Number.isFinite(y+slope)||y<WATER+4||slope>.60||!clear(x,z,R))continue;
  push(x,z,R);added.push([x,y-.035,z,w,r()*Math.PI*2,h,.84+.20*r(),'pass-mature-extra']);if(h>=18)mature++;max=Math.max(max,h);
 }
 return {trees:[...forest,...added],grown:updated.filter(t=>t[5]>=18).length,added,mature,max};
}
export function selectMatureFirs(trees,x,z,previous=new Set()){
 if(z<470||z>735||Math.abs(x-roadX(z))>160)return new Set();
 return new Set(trees.filter(eligible).map(t=>[t,Math.hypot(t[0]-x,t[2]-z)])
  .filter(([t,d])=>d<(previous.has(t)?67:58)).sort((a,b)=>(a[1]-(previous.has(a[0])?6:0))-(b[1]-(previous.has(b[0])?6:0)))
  .slice(0,MAX_FIRS).map(([t])=>t));
}
// Preserve all 15 placed trees, but keep 24k source faces only on the
// six closest full specimens; the same source's fixed volumes fill the rest.
export function selectDetailFirs(selected,x,z,previous=new Set()){
 return new Set([...selected].map(t=>[t,Math.hypot(t[0]-x,t[2]-z)-(previous.has(t)?3:0)]).sort((a,b)=>a[1]-b[1]).slice(0,MAX_DETAIL_FIRS).map(p=>p[0]));
}
export function decodeMatureFir(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<20||buffer.byteLength>750000)throw Error('Invalid mature fir length');
 const d=new DataView(buffer),n=d.getUint32(4,true),counts=[8,12,16].map(i=>d.getUint32(i,true)),total=counts.reduce((a,b)=>a+b,0);
 if(d.getUint32(0,false)!==0x574d4632||n<3||n>45000||total/3>MAX_FIR_FACES||counts.some(c=>!c||c%3)||20+14*n+2*total!==buffer.byteLength)throw Error('Invalid mature fir header');
 const p=new Float32Array(n*3),normal=new Float32Array(n*3),uv=new Float32Array(n*2),indices=new Uint16Array(total);
 for(let i=0;i<n;i++){
  const o=20+i*14;
  for(let j=0;j<3;j++){p[i*3+j]=d.getInt16(o+j*2,true)/16384;normal[i*3+j]=d.getInt8(o+6+j)/127;}
  uv[i*2]=d.getInt16(o+10,true)/4096;uv[i*2+1]=d.getInt16(o+12,true)/4096;
 }
 // Each packed record has 6 position bytes, 3 normal, 1 pad and 4 UV: 14 bytes.
 for(let i=0;i<total;i++){const index=d.getUint16(20+n*14+i*2,true);if(index>=n)throw Error('Invalid mature fir index');indices[i]=index;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(normal,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(indices,1));
 let start=0;counts.forEach((c,i)=>{g.addGroup(start,c,i);start+=c;});g.computeBoundingBox();g.computeBoundingSphere();
 if(g.boundingBox.min.y<-.1||g.boundingBox.max.y<.98||g.boundingBox.max.y>1.02){g.dispose();throw Error('Invalid mature fir height');}
 return g;
}
export function createMatureFirTier(scene,trees,{loadTexture,fetchFn=globalThis.fetch,extension=null,stand=null,now=()=>performance.now(),loadMiddle=typeof document!=='undefined'}={}){
 const candidates=trees.filter(eligible);let lastStandReady=false,selection=new Set(),detailed=new Set(),state='idle',mesh=null,middle=null,middlePromise=null,middleAttempts=0,middleRetryAt=0,middleState='idle',wantsMiddle=false,loading=null,lastMiddle=null,lastX=Infinity,lastZ=Infinity,lastExtensionReady=null,attempts=0,retryAt=0;
 const loader=loadTexture??(u=>new T.TextureLoader().loadAsync(u.href));
 const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),m=new T.Matrix4(),up=new T.Vector3(0,1,0),col=new T.Color();
 function loadMid(){
  if(!loadMiddle||middlePromise||middle||middleAttempts>=2||now()<middleRetryAt)return;middleAttempts++;middleState='loading';
  const mbase=new URL('./media/descent-canopy/',import.meta.url);
  middlePromise=Promise.allSettled([
   import('./bough-volume.mjs').then(({decodeBoughVolume})=>fetchFn(new URL('bough-volume.bin?passFirLod=1',mbase),{mode:'same-origin',signal:AbortSignal.timeout(60000)}).then(r=>{if(!r.ok)throw Error('Missing medium fir');return r.arrayBuffer();}).then(decodeBoughVolume)),
   Promise.resolve().then(()=>loader(new URL('bough-volume.webp?passFirLod=1',mbase)))
  ]).then(result=>{
   if(result.some(r=>r.status!=='fulfilled')){for(const r of result)if(r.status==='fulfilled')r.value.dispose();middlePromise=null;middleRetryAt=now()+1800;middleState='fallback';return;}
   const [g,map]=result.map(r=>r.value);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
   const mat=new T.MeshLambertMaterial({name:'Mature fir diffuse middle',map,side:T.DoubleSide,alphaTest:.31,alphaToCoverage:true});
   mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;').replace('#include <opaque_fragment>',`
    float l=max(.001,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
    float g=clamp(dot(outgoingLight,vec3(.2126,.7152,.0722))/l,.28,1.21);
    bool needle=vMapUv.y<1./9. || vMapUv.y>2./9. || vMapUv.x<.50 || vMapUv.x>.5625;
    if(needle)outgoingLight=mix(diffuseColor.rgb*g,min(outgoingLight,diffuseColor.rgb*1.28),.16);
    #include <opaque_fragment>`);};mat.customProgramCacheKey=()=>'mature-fir-intermediate-v1';
   middle=new T.InstancedMesh(g,mat,MAX_FIRS);middle.name='Mature fir intermediate: fixed branch clusters';middle.count=0;middle.visible=false;middle.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(middle);middleState='ready';lastX=Infinity;
  });
 }
 function load(){
  if(loading||state==='ready'||attempts>=2||now()<retryAt||(!loadTexture&&typeof document==='undefined'))return;
  attempts++;state='loading';loading=Promise.allSettled([
   Promise.resolve().then(()=>fetchFn(new URL('tree.bin',base),{mode:'same-origin',signal:AbortSignal.timeout(60000)})).then(r=>{if(!r.ok)throw Error('Fir mesh unavailable');return r.arrayBuffer();}).then(decodeMatureFir),
   ...['bark.webp','trunk.webp','twigs.webp'].map(n=>loader(new URL(n,base)))
  ]).then(results=>{
   if(results.some(r=>r.status!=='fulfilled')){for(const r of results)if(r.status==='fulfilled')r.value.dispose();state='fallback';loading=null;retryAt=now()+1800;return;}
   const [geometry,...maps]=results.map(r=>r.value);
   for(const tex of maps){tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;}
   const materials=maps.map((map,i)=>new T.MeshStandardMaterial({map,name:'Real fir '+i,roughness:.94,...(i===2?{alphaTest:.32,alphaToCoverage:true,side:T.DoubleSide,color:0xe5eadc}:{})}));
   installNearLeafLight(materials[2]);
   const leaf=materials[2],prior=leaf.onBeforeCompile,key=leaf.customProgramCacheKey();
   leaf.onBeforeCompile=function(shader,renderer){prior.call(this,shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*.92;\n#include <opaque_fragment>`);};
   leaf.customProgramCacheKey=()=>key+':real-fir';
   mesh=new T.InstancedMesh(geometry,materials,MAX_FIRS);mesh.count=0;mesh.visible=false;mesh.name='Authored CC0 mature fir specimens / pass';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);state='ready';lastX=Infinity;if(wantsMiddle)loadMid();
  });
 }
 function update(x,z){
  const inPass=z>=470&&z<=735&&Math.abs(x-roadX(z))<=160;
  wantsMiddle=inPass;const inExtension=!inPass&&extension?.active(x,z);
  if((state==='idle'||state==='fallback')&&((inPass&&candidates.length)||(inExtension&&extension.trees.length)))load();
  if(inPass&&state==='ready')loadMid();
  if(inPass&&middle)stand?.load();
  const standReady=stand?.state==='ready';
  const extensionReady=!!inExtension&&extension.ready;
  if(!mesh||lastMiddle===middle&&lastStandReady===standReady&&lastExtensionReady===extensionReady&&Math.hypot(x-lastX,z-lastZ)<4)return false;
  const middleChanged=lastMiddle!==middle||lastStandReady!==standReady;lastStandReady=standReady;lastMiddle=middle;lastExtensionReady=extensionReady;
  lastX=x;lastZ=z;const next=inExtension?extension.select(x,z,selection):selectMatureFirs(candidates,x,z,selection);
  const nextDetail=middle&&inPass?selectDetailFirs(next,x,z,detailed):next;
  const standChanged=stand?.update(inPass?x:Infinity,inPass?z:Infinity,inPass?next:new Set(),inPass?nextDetail:new Set());
  if(!standChanged&&!middleChanged&&next.size===selection.size&&[...next].every(t=>selection.has(t))&&nextDetail.size===detailed.size&&[...nextDetail].every(t=>detailed.has(t)))return false;
  selection=next;detailed=nextDetail;
  function fill(batch,set){
   let i=0;
   for(const [x,y,z,h,r,sy=h,tint=1] of set){
    q.setFromAxisAngle(up,r);batch.setMatrixAt(i,m.compose(p.set(x,y,z),q,s.set(h*(1.10+.09*Math.sin(r*2.3)),sy,h*(1.10+.09*Math.cos(r*3.1)))));batch.setColorAt(i++,col.setRGB(tint,tint,tint));
   }
   batch.count=i;batch.visible=i>0;batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;if(i)batch.computeBoundingSphere();
  }
  fill(mesh,[...nextDetail].filter(t=>!stand?.selected.has(t)));if(middle)fill(middle,[...next].filter(t=>!nextDetail.has(t)&&!stand?.selected.has(t)));return true;

 }
 return {update,get selected(){return selection},get state(){return state},get count(){return selection.size},get triangles(){return (stand?.closeTriangles??0)+(mesh?mesh.count*mesh.geometry.index.count/3:0)+(middle?middle.count*middle.geometry.index.count/3:0)},get detailCount(){return detailed.size},get middleCount(){return middle?selection.size-detailed.size:0},get middleState(){return middleState}};
}

// An actual forest-soil layer: dark exposed mineral soil and dry pine needles,
// sampled in world metres, not a green-tinted meadow texture.
const groundBounds=[-850,480,355,250],GW=355,GH=250;
export function forestSoilMask(x,z,y,slope,cover){
 const d=roadX(z)-x;
 const region=smooth(6.1,9.1,d)*(1-smooth(135,163,d))*smooth(490,525,z)*(1-smooth(685,727,z))*(1-smooth(.52,.85,slope));
 if(region<=0||y<WATER+3||!Number.isFinite(y+slope))return [0,0,0,0];
 const [,grass,canopy]=cover,variation=fb(x*.17+27,z*.13-8),fine=fb(x*.57,z*.51+8);
 const bare=smooth(.23,.72,.73*variation+.27*fine);
 const needle=smooth(.24,.74,.54*variation+.46*canopy);
 const weight=Math.min(1,.72+.22*canopy+.12*bare-.17*grass);
 return [region,weight,needle,canopy];
}
export function makeMatureForestSoil(ground,pass){
 const data=new Uint8Array(GW*GH*4),[X,Z,w,h]=groundBounds;
 for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
  const x=X+(i+.5)*w/GW,z=Z+(j+.5)*h/GH,y=ground(x,z),slope=Math.hypot(ground(x+1,z)-y,ground(x,z+1)-y);
  let cover;
  if(pass.map&&pass.bounds){const [a,b,w,h]=pass.bounds,ix=Math.floor(x-a),iz=Math.floor(z-b);if(ix>=0&&ix<w&&iz>=0&&iz<h){const i=(iz*w+ix)*4;cover=[0,1,2].map(k=>pass.map[i+k]/255);}}
  cover??=pass.coverAt(x,z,y,slope);
  const [a,b,c,e]=forestSoilMask(x,z,y,slope,cover);data.set([a,b,c,e].map(v=>Math.round(v*255)),(j*GW+i)*4);
 }
 return data;
}
let soilState=typeof document==='undefined'?'fallback':'idle',soilAttempt;
export const matureSoilState=()=>soilState;
const blankColor=new T.DataTexture(new Uint8Array([110,83,55,255]),1,1,T.RGBAFormat),blankNormal=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1,T.RGBAFormat);
blankColor.colorSpace=T.SRGBColorSpace;blankColor.needsUpdate=blankNormal.needsUpdate=true;
const maps=[{value:blankColor},{value:blankNormal},{value:blankColor},{value:blankNormal}],soilReady={value:0};
function loadSoil(){
 if(soilAttempt||typeof document==='undefined')return;
 soilState='loading';const loader=new T.TextureLoader();soilAttempt=Promise.all(['needle-color.webp','needle-normal.webp','earth-color.webp','earth-normal.webp'].map((name,i)=>loader.loadAsync(new URL(name,base).href).then(t=>{t.colorSpace=i%2?T.NoColorSpace:T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true;return t;}))).then(textures=>{textures.forEach((t,i)=>maps[i].value=t);soilReady.value=1;soilState='ready';}).catch(()=>soilState='fallback');
}
export function installMatureForestSoil(material,ground,pass){
 if(!pass)return null;
 const data=makeMatureForestSoil(ground,pass),tex=new T.DataTexture(data,GW,GH,T.RGBAFormat);tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.wmFirSoilField={value:tex};shader.uniforms.wmFirSoilBounds={value:new T.Vector4(...groundBounds)};shader.uniforms.wmFirSoilReady=soilReady;
  ['wmFirNeedleColor','wmFirNeedleNormal','wmFirEarthColor','wmFirEarthNormal'].forEach((n,i)=>shader.uniforms[n]=maps[i]);
  shader.vertexShader='varying vec2 vWmFirSoil;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWmFirSoil=position.xz;');
  shader.fragmentShader=`uniform sampler2D wmFirSoilField,wmFirNeedleColor,wmFirNeedleNormal,wmFirEarthColor,wmFirEarthNormal;\nuniform vec4 wmFirSoilBounds;\nuniform float wmFirSoilReady;\nvarying vec2 vWmFirSoil;\n`+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
   float wmFirSoilAmount=0.;vec2 wmFirMicro=vec2(0.);
   vec2 wmFirUV=(vWmFirSoil-wmFirSoilBounds.xy)/wmFirSoilBounds.zw;
   if(wmFirSoilReady>.5&&all(greaterThan(wmFirUV,vec2(0.)))&&all(lessThan(wmFirUV,vec2(1.)))){
    vec4 soil=texture2D(wmFirSoilField,wmFirUV);
    wmFirSoilAmount=soil.r*soil.g;
    vec2 p=vWmFirSoil;
    vec2 needleUV=p/2.,earthUV=vec2(.79*p.x+.61*p.y,-.61*p.x+.79*p.y)/2.;
    vec3 needle=texture2D(wmFirNeedleColor,needleUV).rgb;
    vec3 dirt=texture2D(wmFirEarthColor,earthUV).rgb;
    vec3 forestTone=mix(dirt,needle,soil.b)*vec3(1.35,1.18,1.06);
    float mottle=.80+.21*sin(p.x*.86+p.y*.27)*sin(p.y*.92-p.x*.57);
    diffuseColor.rgb=mix(diffuseColor.rgb,forestTone*mottle,wmFirSoilAmount);
    roughnessFactor=mix(roughnessFactor,.998,wmFirSoilAmount);
    wmFirMicro=mix(texture2D(wmFirEarthNormal,earthUV).xy,texture2D(wmFirNeedleNormal,needleUV).xy,soil.b)*2.-1.;
   }
   #include <normal_fragment_begin>
  `).replace('#include <clearcoat_normal_fragment_begin>',`
   if(wmFirSoilAmount>.001)normal=normalize(normal+wmFirSoilAmount*.48*mat3(viewMatrix)*vec3(wmFirMicro.x,0.,-wmFirMicro.y));
   #include <clearcoat_normal_fragment_begin>
  `);
 };
 material.customProgramCacheKey=()=>key+':mature-fir-forest-soil-v1';material.needsUpdate=true;loadSoil();return {get state(){return soilState}};
}

// Small solid fallen twigs and pebbles make the soil's close-range relief
// readable under moving camera parallax, without a second floating terrain.
export function createMatureLitter(scene,ground,pass){
 if(!pass)return null;
 const twigGeo=new T.CylinderGeometry(.008,.014,.38,5,1).rotateZ(Math.PI/2);
 const stoneGeo=new T.IcosahedronGeometry(.066,1).scale(1,.56,.76);
 const meshes=[new T.InstancedMesh(twigGeo,new T.MeshStandardMaterial({roughness:1}),850),new T.InstancedMesh(stoneGeo,new T.MeshStandardMaterial({roughness:.96}),700)];
 meshes.forEach((m,i)=>{m.name=['Mature forest twig litter','Mature forest mineral grains'][i];m.visible=false;m.count=0;scene.add(m);});
 const cache=new Map(),unit=6,R=27,p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),M=new T.Matrix4(),up=new T.Vector3(0,1,0),col=new T.Color();let lastX=Infinity,lastZ=Infinity;
 const tile=(i,j)=>{
  const r=seedRand((Math.imul(i,367465342)^Math.imul(j,9516743)^837451)>>>0),out=[[],[]];
  for(let k=0;k<55;k++){
   const x=(i+r())*unit,z=(j+r())*unit,y=ground(x,z),slope=Math.hypot(ground(x+1,z)-y,ground(x,z+1)-y),d=roadX(z)-x;
   if(d<7.1||d>135||z<505||z>710||slope>.60)continue;
   const cover=pass.coverAt(x,z,y,slope),[mask,soil]=forestSoilMask(x,z,y,slope,cover);
   if(mask*soil<.25||r()>.58+.28*cover[2])continue;
   const kind=r()<.59?0:1,v=.54+r()*1.20,angle=r()*Math.PI*2,t=.75+.35*r();out[kind].push([x,y+.018,z,v,angle,t]);
  }
  return out;
 };
 return {get count(){return meshes[0].count+meshes[1].count},get triangles(){return meshes.reduce((n,m)=>n+m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)},update(x,z){
  if(Math.hypot(x-lastX,z-lastZ)<4)return;lastX=x;lastZ=z;
  if(z<480||z>735||Math.abs(x-roadX(z))>145){meshes.forEach(m=>{m.count=0;m.visible=false});cache.clear();return;}
  const samples=[[],[]];for(let j=Math.floor((z-R)/unit);j<=Math.floor((z+R)/unit);j++)for(let i=Math.floor((x-R)/unit);i<=Math.floor((x+R)/unit);i++){
   const key=i+':'+j;if(!cache.has(key))cache.set(key,tile(i,j));cache.get(key).forEach((a,k)=>{for(const t of a){const d=Math.hypot(t[0]-x,t[2]-z);if(d<R)samples[k].push([d,t]);}});
  }
  meshes.forEach((m,k)=>{const arr=samples[k].sort((a,b)=>a[0]-b[0]);m.count=Math.min(k?700:850,arr.length);m.visible=m.count>0;
   for(let i=0;i<m.count;i++){
    const [,t]=arr[i],[x,y,z,v,angle,tint]=t;q.setFromAxisAngle(up,angle);M.compose(p.set(x,y,z),q,s.set(v,k?v:.75*v,v));m.setMatrixAt(i,M);col.set(k?0x8b8576:0x74533a).multiplyScalar(tint);m.setColorAt(i,col);
   }
   m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(m.count)m.computeBoundingSphere();
  });
  for(const key of cache.keys()){const [i,j]=key.split(':').map(Number);if(Math.hypot((i+.5)*unit-x,(j+.5)*unit-z)>R+15)cache.delete(key);}
 }};
}
