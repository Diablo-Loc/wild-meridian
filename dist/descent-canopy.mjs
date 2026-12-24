// Uneven-aged conifer margins on the descent and on the inland side of Bến
// Sương. This optional layer does not place a single stem across the bay path.
import * as T from './vendor/three.module.min.js';
import {roadX,WATER,smooth,fb,seedRand} from './world.mjs';

const assets=new URL('./media/descent-canopy/',import.meta.url);
export const MAX_DESCENT_NEAR=7,MAX_DESCENT_MID=215,MAX_INFILL=172;
const ramp=(v,a,b,c,d)=>smooth(a,b,v)*(1-smooth(c,d,v));
export function descentHabitat(x,z){
 if(z<=-380||z>=410)return 0;
 const side=x-roadX(z),d=Math.abs(side);
 const field=fb(z*.016+20,side*.042-5);
 if(side<0){
  // Mature forest runs behind the lay-by. Fingers reach the shoulder, with
  // wider glades and shorter understory at the two ends of each finger.
  const inner=13+17*(1-field)**2+8*(.5+.5*Math.sin(z*.036));
  const outer=85+24*Math.sin(z*.011+1.2);
  return ramp(z,-380,-348,375,410)*ramp(d,inner,inner+7,outer,outer+18)*(.72+.28*field);
 }
 // Only two inland (southern) benches east of the road. The viewing cone,
 // deck, wetland, lake and signed turnout remain completely unobstructed.
 return ramp(z,175,210,365,395)*ramp(d,25,34,55+15*field,85)*(.64+.36*field);
}
export function planDescentCanopy(ground,trees,obstacles=[]){
 const pairs=[],newTrees=[],bins=new Map(),unit=8,key=(i,j)=>i+':'+j,rand=seedRand(4103572);
 const record=(x,z,r)=>{const k=key(Math.floor(x/unit),Math.floor(z/unit));if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,r]);};
 const free=(x,z,r)=>{
  const I=Math.floor(x/unit),J=Math.floor(z/unit);
  for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)for(const [X,Z,R] of bins.get(key(I+i,J+j))??[])if(Math.hypot(x-X,z-Z)<r+R)return false;
  return true;
 };
 function dimensions(x,z,age,form,w,original=0){
  // Interior co-dominants, isolated large emergents and younger fringe trees.
  const cohort=fb(x*.025+32,z*.022-13),old=Math.min(1,.51*cohort+.49*age);
  const leader=old>.71?4.5:0;
  const height=Math.max(original,12.8+13.4*old+4.4*w+leader);
  // Vary mature crown width independently of trunk height; do not enlarge
  // crowns enough to overhang the road's drivable width.
  const maxWidth=(Math.abs(x-roadX(z))-7.5)/.31;
  return [Math.min(height*(1.02+.38*form),maxWidth),height];
 }
 for(const t of trees){
  const [x,,z,oldWidth,rotation,oldHeight=oldWidth,tint=1]=t;if(z< -405||z>435)continue;
  const w=descentHabitat(x,z);let radius=Math.max(1.6,oldWidth*.14);
  if(w>.37&&oldHeight>4){
   const y=ground(x,z),slope=Math.hypot(ground(x+2,z)-y,ground(x,z+2)-y)/2;
   if(Number.isFinite(y+slope)&&y>WATER+1.6&&slope<.68){
    const age=fb(x*.14-7,z*.157),form=fb(x*.11,z*.104+18),[width,height]=dimensions(x,z,age,form,w,oldHeight);
    const grown=[x,y-.03,z,width,rotation,height,tint,'descent-cohort'];
    pairs.push([t,grown]);radius=Math.max(radius,width*.132);
   }
  }
  record(x,z,radius);
 }
 for(const t of obstacles)if(t[2]>-405&&t[2]<435)record(t[0],t[2],Math.min(12,Math.max(1.5,t[3]*.39)));
 // Sample stratum opportunity across the entire route before applying the
 // density cap; don't exhaust the budget at the nearest or northernmost bend.
 const sites=[];
 for(let z0=-373;z0<402;z0+=8.5)for(let offset=-116;offset<84;offset+=8.5){
  const z=z0+rand()*8.5,d=offset+rand()*8.5,x=roadX(z)+d,w=descentHabitat(x,z),u=rand(),age=rand(),form=rand(),rot=rand()*2*Math.PI,tint=.84+.20*rand();
  if(w<.58)continue;
  const y=ground(x,z),slope=Math.hypot(ground(x+2,z)-y,ground(x,z+2)-y)/2;
  if(!Number.isFinite(y+slope)||y<=WATER+1.65||slope>.59)continue;
  const [width,height]=dimensions(x,z,age,form,w);
  sites.push([u*(.66+.34*w),[x,y-.03,z,width,rot,height,tint,'descent-infill']]);
 }
 // Three raised pads on the inland rim of the bay marsh. The valley floor
 // dips to just ~0.5 m above the lake 40–55 m inland; do not drain or
 // blanket that hollow. Root mature specimens on its dry lip, where they
 // frame the foreground from the road instead of reading as tiny ridge trees.
 let rim=0;
 for(const [zc,drift,count] of [[-107,-2,4],[-70,3,5],[-37,-1,4]]){
  let n=0;
  for(let k=0;k<180&&n<count;k++){
   const z=zc+(rand()-.5)*27,offset=16.8+rand()*13+drift,x=roadX(z)-offset,y=ground(x,z),slope=Math.hypot(ground(x+2,z)-y,ground(x,z+2)-y)/2;
   const [width,height]=dimensions(x,z,.42+.46*rand(),rand(),.85),R=Math.max(2.25,width*.133);
   const angle=rand()*Math.PI*2,tint=.86+.15*rand();
   if(!Number.isFinite(y+slope)||y<WATER+1.59||slope>.41||!free(x,z,R))continue;
   record(x,z,R);newTrees.push([x,y-.03,z,width,angle,height,tint,'descent-rim']);n++;rim++;
  }
 }
 for(const [,t] of sites.sort((a,b)=>b[0]-a[0])){
  const R=Math.max(2.25,t[3]*.133);if(!free(t[0],t[2],R))continue;
  record(t[0],t[2],R);newTrees.push(t);if(newTrees.length===MAX_INFILL)break;
 }
 return {pairs,newTrees,rim,all:[...pairs.map(p=>p[1]),...newTrees],originals:new Map(pairs.map(([old,t])=>[t,old]))};
}
// Fade at the outskirts by keeping the original planting outside the player
// corridor. The original high pass and all four distant viewpoints retain
// their own geometry, colours and selection logic.
export const descentActive=(x,z)=>z>-535&&z<465&&Math.abs(x-roadX(z))<225;
export function rankDescent(trees,x,z,old=new Set(),radius=57,cap=MAX_DESCENT_NEAR,exclude=new Set()){
 if(!descentActive(x,z))return new Set();
 const picks=[];
 for(const t of trees){
  if(exclude.has(t))continue;
  const d=Math.hypot(t[0]-x,t[2]-z);
  if(d<(old.has(t)?radius+8:radius))picks.push([d-(old.has(t)?5:0),t]);
 }
 return new Set(picks.sort((a,b)=>a[0]-b[0]).slice(0,cap).map(p=>p[1]));
}
export function decodeBoughVolume(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<32||buffer.byteLength>24000)throw Error('Invalid canopy size');
 const d=new DataView(buffer),n=d.getUint32(4,true),count=d.getUint32(8,true),sheets=d.getUint32(12,true);
 if(d.getUint32(0,false)!==0x574d4331||n<8||n>1000||count%3||count<6||count>1800||sheets<20||sheets>132||16+14*n+count*2!==buffer.byteLength)throw Error('Invalid canopy header');
 const p=new Float32Array(3*n),norm=new Float32Array(3*n),uv=new Float32Array(2*n),ind=new Uint16Array(count);
 for(let i=0;i<n;i++){
  const o=16+i*14;for(let j=0;j<3;j++){p[3*i+j]=d.getInt16(o+2*j,true)/16384;norm[3*i+j]=d.getInt8(o+6+j)/127;}
  for(let j=0;j<2;j++){uv[2*i+j]=d.getInt16(o+10+j*2,true)/16384;if(uv[2*i+j]<0||uv[2*i+j]>1)throw Error('Invalid canopy UV');}
 }
 for(let i=0;i<count;i++){ind[i]=d.getUint16(16+n*14+2*i,true);if(ind[i]>=n)throw Error('Invalid canopy index');}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(ind,1));g.computeBoundingSphere();g.computeBoundingBox();return g;
}
// Shares the game's single full-geometry CC0 fir tier; no duplicate fetch or
// full model/material upload. The middle tier is fixed to the world in 3D,
// not a player-facing whole-tree sprite.
export function createDescentCanopy(scene,plan,{fetchFn=globalThis.fetch,loadTexture,now=()=>performance.now()}={}){
 let mesh,state='idle',lastX=Infinity,lastZ=Infinity,nearPrev=null,selected=new Set(),hidden=new Set(),attempts=0,retryAt=0;
 const loader=loadTexture??(u=>new T.TextureLoader().loadAsync(u.href)),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),m=new T.Matrix4(),up=new T.Vector3(0,1,0),c=new T.Color();
 function load(){
  if((state!=='idle'&&state!=='fallback')||attempts>=2||now()<retryAt||(!loadTexture&&typeof document==='undefined'))return;
  attempts++;state='loading';
  Promise.allSettled([Promise.resolve().then(()=>fetchFn(new URL('bough-volume.bin',assets),{mode:'same-origin',signal:AbortSignal.timeout(60000)})).then(r=>{if(!r.ok)throw Error('missing canopy');return r.arrayBuffer();}).then(decodeBoughVolume),Promise.resolve().then(()=>loader(new URL('bough-volume.webp',assets)))]).then(results=>{
   if(results.some(r=>r.status!=='fulfilled')){for(const r of results)if(r.status==='fulfilled')r.value.dispose();state='fallback';retryAt=now()+1800;return;}
   const [g,map]=results.map(r=>r.value);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
   const mat=new T.MeshLambertMaterial({name:'Matte mature fir bough volumes',map,side:T.DoubleSide,alphaTest:.31,alphaToCoverage:true});
   // Diffuse-only clusters: solid PBR back faces with authored canopy normals
   // can catch a grazing specular lobe at dawn, painting whole boughs beige.
   // Use incoming diffuse luminance for needle brightness but preserve the
   // source evergreen chroma. Leave opaque trunk bark and wider scene alone.
   mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;').replace('#include <opaque_fragment>',`
     float canopyLuma=max(.001,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
     float rawLuma=max(0.,dot(outgoingLight,vec3(.2126,.7152,.0722)));
     float needleIrradiance=min(rawLuma/canopyLuma,1.21);
     bool needle=vMapUv.y<1./9. || vMapUv.y>2./9. || vMapUv.x<.50 || vMapUv.x>.5625;
     if(needle)outgoingLight=mix(diffuseColor.rgb*needleIrradiance,min(outgoingLight,diffuseColor.rgb*1.28),.16);
     #include <opaque_fragment>`);
   };
   mat.customProgramCacheKey=()=>'wm-fixed-bough-matte-2';
   mesh=new T.InstancedMesh(g,mat,MAX_DESCENT_MID);mesh.name='Mature descent fir: fixed branch clusters';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;scene.add(mesh);state='ready';lastX=Infinity;
  });
 }
 const extension={trees:plan.all,get ready(){return state==='ready'},active:descentActive,select:(x,z,prev)=>state==='ready'?rankDescent(plan.all,x,z,prev):new Set()};
 function update(x,z,near=new Set()){
  if(descentActive(x,z)&&plan.all.length&&(state==='idle'||state==='fallback'))load();
  if(!mesh||nearPrev===near&&Math.hypot(x-lastX,z-lastZ)<4)return false;
  lastX=x;lastZ=z;nearPrev=near;
  const next=rankDescent(plan.all,x,z,selected,244,MAX_DESCENT_MID,near),ex=new Set();
  for(const t of [...next,...near]){const old=plan.originals.get(t);if(old)ex.add(old);}
  const changed=next.size!==selected.size||[...next].some(t=>!selected.has(t))||ex.size!==hidden.size||[...ex].some(t=>!hidden.has(t));if(!changed)return false;
  selected=next;hidden=ex;let i=0;
  for(const [x,y,z,w,angle,h,tint] of selected){
   q.setFromAxisAngle(up,angle);mesh.setMatrixAt(i,m.compose(p.set(x,y,z),q,s.set(w*(1.10+.09*Math.sin(angle*2.3)),h,w*(1.10+.09*Math.cos(angle*3.1)))));mesh.setColorAt(i++,c.setRGB(tint,tint,tint));
  }
  mesh.count=i;mesh.visible=!!i;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;if(i)mesh.computeBoundingSphere();return true;
 }
 return {update,extension,get hidden(){return hidden},get state(){return state},get count(){return selected.size},get triangles(){return mesh?mesh.count*mesh.geometry.index.count/3:0}};
}
