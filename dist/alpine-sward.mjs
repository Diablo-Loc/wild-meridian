// One bounded, optional pass-meadow treatment. Survey describes where plants
// and rock occur. The aerial photograph is NEVER used as a surface texture.
import * as T from './vendor/three.module.min.js';
import {indexEstablishedApron,makeSwardSubmission} from './sward-submission.mjs';
import {roadX} from './world-core.mjs';
import {seatBroadRock} from './stone.mjs';
import {sourceSize,channel} from './sward-habitat.mjs';
export {sourceSize,swardBounds,channel,deriveSward,planSward} from './sward-habitat.mjs';
// Unlike the earlier derivative, visible running syntax drops the older
// east material texture fetches entirely when this complete array is active.
export const surfaceCode=`
 vec2 ep=vWmEastApron,eu=(ep-wmEastApronBounds.xy)/wmEastApronBounds.zw;
 float wmEastMix=0.;vec2 wmEastN=vec2(0.);
 if(all(greaterThan(eu,vec2(0.)))&&all(lessThan(eu,vec2(1.)))){
  vec4 ef=texture(wmEastApron,vec3(eu,0.));
  wmEastMix=ef.r*.99;
  if(wmEastMix>.001){
   // Actual 15-m survey photogrammetry and 2.51-m grass/turf scan tile.
   // Gentle phase distortion breaks the repeated long axis; it doesn't
   // move land or plants. Distinct samples stay sharp while walking.
   vec2 warp=vec2(sin(.084*ep.x+.14*ep.y),sin(.12*ep.y-.071*ep.x))*.76;
   vec2 uvA=vec2(.883*ep.x+.469*ep.y,-.469*ep.x+.883*ep.y)/15.+warp/15.;
   vec2 uvB=vec2(.89*ep.x-.456*ep.y,.456*ep.x+.89*ep.y)/2.51;
   vec3 encA=texture(wmEastApron,vec3(uvA,1.)).rgb;vec3 scanA=mix(pow((encA+.055)/1.055,vec3(2.4)),encA/12.92,lessThanEqual(encA,vec3(.04045)));
   vec3 encB=texture(wmEastApron,vec3(uvB,3.)).rgb;vec3 scanB=mix(pow((encB+.055)/1.055,vec3(2.4)),encB/12.92,lessThanEqual(encB,vec3(.04045)));
   float r=smoothstep(.09,.92,ef.b),sward=smoothstep(.12,.77,ef.g);
   float detail=dot(scanB,vec3(.2126,.7152,.0722));
   vec3 grass=scanA*vec3(.95,1.13,1.03)*mix(.76,1.23,sward);
   vec3 bed=mix(scanA*vec3(1.09,1.0,.90),vec3(dot(scanA,vec3(.25,.57,.18)))*vec3(1.40,1.35,1.23),.74);
   vec3 cover=mix(grass,bed,r)*clamp(.64+2.65*detail,.66,1.50);
   cover=mix(cover,scanB*vec3(.87,.94,.76),.14+.38*ef.a);
   diffuseColor.rgb=mix(diffuseColor.rgb,cover,wmEastMix);
   bool near=length(ep-cameraPosition.xz)<106.;
   if(near){
    vec3 n1=texture(wmEastApron,vec3(uvA,2.)).xyz,n2=texture(wmEastApron,vec3(uvB,4.)).xyz;
    vec2 a=n1.xy*2.-1.,b=n2.xy*2.-1.;
    wmEastN=vec2(.883*a.x-.469*a.y,.469*a.x+.883*a.y)*.91+vec2(.89*b.x+.456*b.y,-.456*b.x+.89*b.y)*.32;
    roughnessFactor=mix(roughnessFactor,clamp(mix(n1.z,n2.z,.28),.72,1.),wmEastMix);
   }else roughnessFactor=mix(roughnessFactor,.94,wmEastMix);
  }
 }`;
async function readSurvey(name='prato.webp',size=sourceSize){
 const url=new URL('./media/alpine-sward/'+name,import.meta.url),res=await fetch(url,{mode:'same-origin',signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error('Alpine habitat survey not available');
 const bmp=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none'});
 try{if(bmp.width!==size[0]||bmp.height!==size[1])throw Error('Wrong habitat image size');const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(bmp,0,0);return g.getImageData(0,0,c.width,c.height);}
 finally{bmp.close();}
}
export function decodeErratics(bytes){
 const d=new DataView(bytes);if(bytes.byteLength<6||new TextDecoder().decode(new Uint8Array(bytes,0,5))!=='WMSR1'||d.getUint8(5)!==6)throw Error('Incomplete rock group');
 const list=[];let off=6;for(let k=0;k<6;k++){const n=d.getUint16(off,true),ni=d.getUint16(off+2,true);off+=4;if(n<3||ni<3||ni>3000||ni%3||off+14*n+2*ni>bytes.byteLength)throw Error('Invalid scanned rock LOD');const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),idx=new Uint16Array(ni);
  for(let i=0;i<n;i++,off+=14){for(let j=0;j<3;j++){pos[3*i+j]=d.getInt16(off+2*j,true)/16000;nor[3*i+j]=d.getInt8(off+6+j)/126;}for(let j=0;j<2;j++)uv[2*i+j]=d.getUint16(off+10+2*j,true)/65535;}
  for(let i=0;i<ni;i++,off+=2){idx[i]=d.getUint16(off,true);if(idx[i]>=n)throw Error('Invalid rock index');}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(idx,1));g.computeBoundingBox();g.computeBoundingSphere();list.push(g);
 }if(off!==bytes.byteLength)throw Error('Trailing rock data');return list;
}
function makeArray(bytes){const w=512;const tex=new T.DataArrayTexture(bytes,w,w,5);tex.format=T.RGBAFormat;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;}
const uri=n=>new URL('./media/alpine-sward/'+n,import.meta.url);
async function loadRock(){
 const f=await fetch(uri('erratics.bin'),{signal:AbortSignal.timeout(20000)});if(!f.ok)throw Error('Missing rock survey');return decodeErratics(await f.arrayBuffer());
}
export function requestHabitat(field,survey,scans,positions,roots,rocks,{start=()=>new Worker(new URL('./sward-worker.mjs',import.meta.url),{type:'module'}),timeout=45000}={}){
 return new Promise((resolve,reject)=>{let worker,timer,done=false;
  const close=(ok,value)=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();if(ok)resolve(value);else reject(value);};
  try{
   worker=start();worker.onerror=e=>{e?.preventDefault?.();close(false,Error('Alpine habitat worker unavailable'));};
   worker.onmessageerror=()=>close(false,Error('Alpine habitat message unreadable'));
   worker.onmessage=({data})=>{if(data?.bytes instanceof Uint8Array&&data.bytes.length===512*512*5*4&&Array.isArray(data.plan?.rocks)&&Array.isArray(data.plan?.rows)&&data.plan.rocks.length<=140&&data.plan.rows.length<=3060)close(true,data);else close(false,Error('Alpine habitat result incomplete'));};
   timer=setTimeout(()=>close(false,Error('Alpine habitat preparation timeout')),timeout);
   const nearby=rows=>rows.filter(([x,,z])=>z>475&&z<845&&x>-745&&x< -200);
   // Transfer a copy of the world TIN and of the fallback field, never
   // detach the live geometry or the original working east-field texture.
   const ground=positions.slice(),rgba=field.rgba.slice();
   worker.postMessage({positions:ground,field:{...field,rgba},survey:{width:survey.width,height:survey.height,data:survey.data},scans:{data:scans.data},roots:nearby(roots),rocks:nearby(rocks)},[ground.buffer,rgba.buffer,survey.data.buffer,scans.data.buffer]);
  }catch(e){close(false,e);}
 });
}
// Never swap the ground material directly underneath someone who entered
// the meadow before its optional worker returned. The route and lake never
// depend on the treatment. Commit later, away from its old coverage.
export function safeToMount(field,x,z){
 const [ox,oz,dx,dz]=field.bounds,im={width:field.width,height:field.height,data:field.rgba};
 for(const [a,b] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const u=(x+a-ox)/dx,v=(z+b-oz)/dz;if(u>0&&v>0&&u<1&&v<1&&channel(im,u,v)>.001)return false;}
 return true;
}
export function bindRefinedSurface(plan,stoneGeo,base,shown){
 const actual=(x,z)=>{const h=base(x,z);return shown(x,z,h);};let count=0,maxDelta=0;
 for(const r of plan.rows){const [x,y,z]=r,b=y+.015,d=shown(x,z,b)-b;r[9]=y+d;if(Math.abs(d)>.0005)count++;maxDelta=Math.max(maxDelta,Math.abs(d));}
 for(let j=0;j<plan.rocks.length;j++){
  const r=plan.rocks[j],b=base(r[0],r[2]),probe=r.slice();probe[1]=r[1]+shown(r[0],r[2],b)-b;
  // Center adjustment alone isn't enough on the curved gravel shoulder.
  // Verify physical contact along both the close and distant scanned shell.
  const k=j%3;r[9]=Math.min(seatBroadRock(probe,stoneGeo[k].attributes.position.array,actual,0),seatBroadRock(probe,stoneGeo[k+3].attributes.position.array,actual,0));
 }
 return {count,maxDelta};
}
export async function growSward(scene,art,ground,roots,rocks,botany,positions,observer,surface){
 const loader=new T.TextureLoader();
 const loadBounded=url=>new Promise((ok,fail)=>{let expired=false;const timer=setTimeout(()=>{expired=true;fail(Error('Meadow rock image timeout'));},30000);
  loader.loadAsync(url.href).then(t=>{clearTimeout(timer);if(expired)t.dispose();else ok(t);},e=>{clearTimeout(timer);if(!expired)fail(e);});});
 const resources=await Promise.allSettled([readSurvey(),botany.prepare(),readSurvey('sward-scans.webp',[512,2048]),loadRock(),loadBounded(uri('stone-color.webp')),loadBounded(uri('stone-normal.webp'))]);
 if(resources.some(t=>t.status!=='fulfilled')||!resources[1].value){for(const i of [3,4,5])if(resources[i].status==='fulfilled'){const x=resources[i].value;for(const o of (Array.isArray(x)?x:[x]))o?.dispose();}throw Error('Survey or botanical asset incomplete');}
 const [im,p,scans,stoneGeo,stoneColor,stoneNormal]=resources.map(x=>x.value);
 const {plan,bytes,workerMs}=await requestHabitat(art.field,im,scans,positions,roots,rocks).catch(e=>{for(const g of stoneGeo)g.dispose();stoneColor.dispose();stoneNormal.dispose();throw e;});
 const layers=[],meshes=[];
 const mat=new T.MeshLambertMaterial({map:p.clumps,side:T.DoubleSide,alphaTest:.38,alphaToCoverage:true,color:0xffffff});
 const nearMat=new T.MeshLambertMaterial({map:p.map,side:T.DoubleSide,alphaTest:.39,alphaToCoverage:true});
 const kinds=['sedge','broad','heath','leaf'],geos=[p.grass,p.middle[0],p.middle[1],p.weed[0]];
 for(let k=0;k<4;k++){const m=new T.InstancedMesh(geos[k],k===3?nearMat:mat,k===3?24:plan.rows.filter(v=>v[7]===kinds[k]).length);
  m.name='Alpine sward / '+kinds[k];m.userData.sward=true;m.count=0;m.visible=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);layers.push(m);meshes.push(m);scene.add(m);}
 stoneColor.colorSpace=T.SRGBColorSpace;stoneColor.anisotropy=stoneNormal.anisotropy=2;stoneColor.flipY=stoneNormal.flipY=false;stoneColor.needsUpdate=stoneNormal.needsUpdate=true;
 const stoneMat=new T.MeshStandardMaterial({map:stoneColor,normalMap:stoneNormal,normalScale:new T.Vector2(.76,.76),roughness:.94,metalness:0});
 const stoneMeshes=[];for(let k=0;k<6;k++){const g=stoneGeo[k],rows=plan.rocks.filter((_,j)=>j%3===k%3);
  if(k<3)for(const row of rows)row[1]=Math.min(seatBroadRock(row,g.attributes.position.array,ground,0),seatBroadRock(row,stoneGeo[k+3].attributes.position.array,ground,0));
  const m=new T.InstancedMesh(g,stoneMat,rows.length);m.name='Alpine sward / scanned erratic '+(k%3)+(k<3?' close':' distance');m.userData.sward=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.visible=false;stoneMeshes.push(m);scene.add(m);}
 const all=[...layers,...stoneMeshes],submission=makeSwardSubmission(all,plan);let lastX=Infinity,lastZ=Infinity,disabled=false;
 const hull=captureVisibilityHull([...geos.map((g,i)=>({g,rows:plan.rows.filter(r=>r[7]===kinds[i===3?1:i])})),...stoneGeo.map((g,i)=>({g,rows:plan.rocks.filter((_,j)=>j%3===i%3)}))]);
 const array=makeArray(bytes);let originalApron=null,culled=null,live=false,refinedPrev=null,bindings=null;
 const buffer={get live(){return live;},cull(cam){if(disabled||!live)return;if(!originalApron){const list=surface.established?.();if(list)originalApron=indexEstablishedApron(list);}originalApron?.select(cam);const hide=!maySeeSward(cam,hull);if(hide){if(culled!==true)for(const m of all)m.visible=false;}else{submission.select(cam);if(culled!==false)for(const m of all)m.visible=m.count>0;}culled=hide;},get disabled(){return disabled;},disable(){disabled=true;originalApron?.reset();for(const m of [...layers,...stoneMeshes])m.visible=false;},activate(x,z){if(disabled)return;
   if(!live){if(!safeToMount(art.field,x,z))return;live=true;art.upgrade(array,surfaceCode,()=>buffer.disable());}
   const refined=!!surface.active();if(refined===refinedPrev&&Math.hypot(x-lastX,z-lastZ)<5)return;refinedPrev=refined;lastX=x;lastZ=z;culled=null;if(refined&&!bindings)bindings=bindRefinedSurface(plan,stoneGeo,ground,surface.height);submission.activate(x,z,refined);
  },get counts(){return {established:originalApron?.metrics,submission:submission.metrics,preparation:'worker',workerMs,refined:refinedPrev,bindings,rooted:plan.rows.length,stone:plan.rocks.length,visible:layers.map(m=>m.visible?m.count:0),stoneLOD:stoneMeshes.map(m=>m.visible?m.count:0)};}};
 buffer.activate(observer.x,observer.z);return buffer;
}

// A single bounding sphere around thousands of instances crosses the road,
// even when every last blade is behind a west-facing camera. A few measured
// ground-space separating planes describe the bent district without drawing
// additional cells/batches or iterating instances each frame. Fail open.
const apronSlopes=[.42,.54,.62,.72];
export function captureVisibilityHull(groups){
 const hull=apronSlopes.map(k=>[k,Infinity]);
 for(const {g,rows} of groups){const box=g.boundingBox;if(!box)throw Error('Missing physical bounds');
  const radius=Math.hypot(Math.max(Math.abs(box.min.x),Math.abs(box.max.x)),Math.max(Math.abs(box.min.z),Math.abs(box.max.z)));
  for(const [x,,z,w] of rows)for(const side of hull){const k=side[0];side[1]=Math.min(side[1],x+k*(z-635)-Math.hypot(1,k)*w*radius-.08);}
 }
 return hull;
}
export function maySeeSward(cam,hull){
 if(!cam?.isPerspectiveCamera||!hull?.length)return true;
 const p=cam.projectionMatrix.elements;
 if(Math.abs(p[8])>1e-6||Math.abs(p[9])>1e-6||p[0]<=0||p[5]<=0||!(cam.far>cam.near))return true;
 cam.updateWorldMatrix(true,false);const m=cam.matrixWorld.elements;
 for(const [k,bound] of hull){
  const u=m[12]+k*(m[14]-635),f=-m[8]-k*m[10],r=m[0]+k*m[2],up=m[4]+k*m[6];
  // Maximum signed coordinate among all eight real perspective corners.
  const slope=f+Math.abs(r)/p[0]+Math.abs(up)/p[5];
  if(u+slope*(slope>=0?cam.far:cam.near)<bound)return false;
 }
 return true;
}
