// Braies North standalone canopy pilot only. Source placements are statistical
// visual proxies from measured DSM-DTM cover and an aligned historical ortho;
// not a surveyed stem map or species inventory. Never supply terrain height.
import * as T from './vendor/three.module.min.js';
import {clusterMaterial} from './canopy-cluster-material.mjs';
const root=new URL('./media/canopy/',import.meta.url),kinds=['fir','pine'],levels=['near','mid'];
export const canopyBudget=Object.freeze({nearFaces:72000,midFaces:42000,maxNearTrees:6,nearEnterM:24,nearExitM:30,midEnterM:70,midExitM:76,updateStepM:2.25,maxDraws:7,maxShadowDraws:2});
export function decodeCanopyMesh(buf){
 if(!(buf instanceof ArrayBuffer)||buf.byteLength<16||buf.byteLength>1800000)throw Error('canopy BRC1 byte length');
 const d=new DataView(buf),n=d.getUint32(4,true),ni=d.getUint32(8,true),stride=d.getUint32(12,true);
 if(d.getUint32(0,false)!==0x42524331||n<3||n>45000||ni<3||ni%3||ni/3>25000||stride!==39||16+n*stride+ni*2!==buf.byteLength)throw Error('canopy BRC1 header');
 const p=new Float32Array(n*3),no=new Float32Array(n*3),uv=new Float32Array(n*2),part=new Uint8Array(n),color=new Uint8Array(n*3),sky=new Uint8Array(n),rootMask=new Uint8Array(n),ix=new Uint16Array(ni);
 for(let i=0;i<n;i++){
  const o=16+i*stride;for(let j=0;j<3;j++){p[3*i+j]=d.getFloat32(o+4*j,true);no[3*i+j]=d.getFloat32(o+12+4*j,true);}
  for(let j=0;j<2;j++)uv[2*i+j]=d.getFloat32(o+24+4*j,true);
  part[i]=d.getUint8(o+32);sky[i]=d.getUint8(o+33);for(let j=0;j<3;j++)color[3*i+j]=d.getUint8(o+34+j);rootMask[i]=d.getUint8(o+37);
  if(part[i]>2||rootMask[i]>1)throw Error('canopy tree part');
 }
 if(p.some(x=>!Number.isFinite(x)||Math.abs(x)>1.15)||no.some(x=>!Number.isFinite(x)||Math.abs(x)>1.01)||uv.some(x=>!Number.isFinite(x)||Math.abs(x)>32))throw Error('canopy coordinates');
 for(let i=0;i<ni;i++)ix[i]=d.getUint16(16+n*stride+2*i,true);
 if(ix.some(i=>i>=n))throw Error('canopy index');
 for(let i=0;i<ni;i+=3)if(part[ix[i]]!==part[ix[i+1]]||part[ix[i]]!==part[ix[i+2]])throw Error('canopy mixed part');
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(no,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('wmPart',new T.BufferAttribute(part,1,false));g.setAttribute('color',new T.BufferAttribute(color,3,true));g.setAttribute('wmOpenSky',new T.BufferAttribute(sky,1,true));g.setAttribute('wmBoleMask',new T.BufferAttribute(rootMask,1,false));g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingBox();g.computeBoundingSphere();
 if(g.boundingBox.max.y<.95||g.boundingBox.max.y>1.05||g.boundingBox.min.y>0||g.boundingBox.min.y<-.15){g.dispose();throw Error('canopy root/height bounds');}
 return g;
}
function texture(t,normal=false,atlas=false){t.colorSpace=normal?T.NoColorSpace:T.SRGBColorSpace;t.wrapS=t.wrapT=atlas?T.ClampToEdgeWrapping:T.RepeatWrapping;t.anisotropy=2;return t;}
function material(k,l,maps){
 const {bark,trunk,leaf,normal}=maps;
 if(l==='mid'){const mat=clusterMaterial(bark,trunk,leaf,k);mat.vertexColors=true;return mat;}
 const common={map:bark,alphaTest:.29,alphaToCoverage:true,side:T.DoubleSide,vertexColors:true};
 const m=l==='near'?new T.MeshStandardMaterial({...common,roughness:.98,metalness:0,normalMap:normal,normalScale:new T.Vector2(.6,.6)}):new T.MeshLambertMaterial(common);
 m.name='Braies actual-source '+k+' '+l;
 const tint=k==='fir'?'vec4(.72,1.20,1.04,1.)':'vec4(.96,1.16,.89,1.)';
 m.onBeforeCompile=sh=>{
  sh.uniforms.wmCanopyTrunk={value:trunk};sh.uniforms.wmCanopyLeaf={value:leaf};
  sh.vertexShader='attribute float wmPart; varying float vPilotPart;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPilotPart=wmPart;');
  sh.fragmentShader='varying float vPilotPart; uniform sampler2D wmCanopyTrunk,wmCanopyLeaf;\n'+sh.fragmentShader.replace('#include <map_fragment>',`diffuseColor*=vPilotPart<.5?texture2D(map,vMapUv):vPilotPart<1.5?texture2D(wmCanopyTrunk,vMapUv):texture2D(wmCanopyLeaf,vMapUv)*${tint};`);
  if(l==='near')sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>','if(vPilotPart>.5 && vPilotPart<1.5){\n#include <normal_fragment_maps>\n}').replace('#include <opaque_fragment>','if(vPilotPart>1.5){outgoingLight-=.93*(reflectedLight.directSpecular+reflectedLight.indirectSpecular); float l=max(.001,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))); float e=dot(outgoingLight,vec3(.2126,.7152,.0722))/l; outgoingLight=mix(diffuseColor.rgb*min(1.55,e),outgoingLight,.30);}\n#include <opaque_fragment>');
 };
 m.customProgramCacheKey=()=>`braies-cc0-canopy-${k}-${l}-1`;return m;
}
function depthMaterial(maps){
 const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:maps.bark,alphaTest:.29,side:T.DoubleSide});
 m.onBeforeCompile=sh=>{
  sh.uniforms.wmCanopyDepthLeaf={value:maps.leaf};
  sh.vertexShader='attribute float wmPart; varying float vPilotDepthPart;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPilotDepthPart=wmPart;');
  sh.fragmentShader='varying float vPilotDepthPart; uniform sampler2D wmCanopyDepthLeaf;\n'+sh.fragmentShader.replace('#include <map_fragment>','diffuseColor.a*=vPilotDepthPart>1.5?texture2D(wmCanopyDepthLeaf,vMapUv).a:1.;');
 };
 m.customProgramCacheKey=()=> 'braies-cc0-canopy-depth-1';return m;
}
// Same exact V67 18-face world-fixed photogrammetric crown envelope and
// original atlas. No new foliage painted into terrain. Used only distant
// visual fallback, never collision height.
function farGeo(tile){
 const half=.30,bottom=-.020,top=1.028,profile=[[-.020,.025],[.060,.260],[.200,.260],[1.028,.055]],p=[],uv=[];
 const u=r=>(tile*128+.5+(r/half*.5+.5)*127)/512,v=y=>(.5+(y-bottom)/(top-bottom)*255)/256;
 for(let plane=0;plane<3;plane++){
  const theta=plane*Math.PI/3,wx=Math.cos(theta),wz=Math.sin(theta);
  function add(r,y){p.push(wx*r,y,wz*r);uv.push(u(r),v(y));}
  for(let row=0;row<3;row++){const [a,ra]=profile[row],[b,rb]=profile[row+1];add(-ra,a);add(ra,a);add(rb,b);add(-ra,a);add(rb,b);add(-rb,b);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function farMaterial(map){
 const m=new T.MeshStandardMaterial({map,alphaTest:.25,alphaToCoverage:true,side:T.DoubleSide,depthWrite:true,color:0xc5d4c6,roughness:1});
 m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>\nnormal=normalize(normal*.50+normalize(mat3(viewMatrix)*vec3(0.,1.,0.))*.72);');};
 m.customProgramCacheKey=()=> 'braies-source-far-crown-1';m.name='Braies source photographic far crowns';return m;
}
const finite=(...a)=>a.every(Number.isFinite);
export function validateCanopyRows(data,terrain,manifest){
 const s=data?.survey,t=terrain?.survey;if(data?.schema!==1||!s||!t||typeof terrain.sampleTerrain!=='function'||typeof terrain.walkable!=='function'||!manifest?.models||!Array.isArray(data.trees)||data.trees.length<1||data.trees.length>900)throw Error('Canopy source/terrain schema');
 for(const k of ['width','height','step','centerE','centerN','h0'])if(s[k]!==t[k])throw Error('Canopy/terrain survey mismatch '+k);
 const path=data.mask?.pathXZ;if(!Array.isArray(path)||path.length<2||path.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Canopy shoreline source reservation');
 const pathDistance=(x,z)=>{let d=Infinity;for(let j=1;j<path.length;j++){const [a,b]=path[j-1],[c,e]=path[j],u=c-a,v=e-b,den=u*u+v*v,t=den?Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/den)):0;d=Math.min(d,Math.hypot(x-a-t*u,z-b-t*v));}return d;};
 const out=[],bins=new Map(),key=(x,z)=>Math.floor(x/8)+':'+Math.floor(z/8);
 for(let i=0;i<data.trees.length;i++){
  const a=data.trees[i],{x,z,height,width,kind,rotation,tint,collisionRadius,crownRadius}=a,y=terrain.sampleTerrain(x,z),m=manifest.models[kind+'-near'];
  if(!m||!finite(x,z,height,width,rotation,tint,collisionRadius,crownRadius,y)||height<5||height>33||width<.8||width>1.1||collisionRadius<.05||collisionRadius>3||!terrain.walkable(x,z,collisionRadius+.349)||terrain.buildingExcluded?.(x,z,collisionRadius+.349)||Math.abs(x)+collisionRadius+.35>98.751||Math.abs(z)+collisionRadius+.35>98.751)throw Error('Canopy source location '+i);
  if(terrain.distanceToLake&&terrain.distanceToLake(x,z)<5+collisionRadius+.349)throw Error('Canopy source lake clearance '+i);
  if(pathDistance(x,z)<5+collisionRadius+.349)throw Error('Canopy source shoreline path reservation '+i);
  const [si,sj]=a.sourceIJ??[],[tx,tz]=a.cell??[];
  if(!Number.isInteger(si)||!Number.isInteger(sj)||si<0||si>=80||sj<0||sj>=80||tx!==Math.floor(sj/8)||tz!==Math.floor(si/8)||Math.abs(x-(-98.75+sj*2.5))>1.081||Math.abs(z-(-98.75+si*2.5))>1.081||!finite(a.sourceCHM)||a.sourceCHM<5||a.sourceCHM>33)throw Error('Canopy source grid '+i);
  if(terrain.dtm&&terrain.dsm&&Math.abs((terrain.dsm[si*80+sj]-terrain.dtm[si*80+sj])-a.sourceCHM)>.0002)throw Error('Canopy source CHM '+i);
  const expected=m.rootRmax*(height/m.bounds[1][1])*width;if(Math.abs(collisionRadius-expected)>.001)throw Error('Canopy root radius '+i);
  const b=Object.freeze({...a,id:i,y,tile:(Math.floor((rotation/(2*Math.PI))*3)+3)%3});
  for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++)for(const o of bins.get((Math.floor(x/8)+u)+':'+(Math.floor(z/8)+v))??[])
   if(Math.hypot(x-o.x,z-o.z)<Math.max(2.4,collisionRadius+o.collisionRadius+.8,.57*(crownRadius+o.crownRadius))-.001)throw Error('Canopy overlapping root '+i);
  const k=key(x,z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(b);out.push(b);
 }
 return {rows:Object.freeze(out),bins};
}
// Shared root-ground height (sampleTerrain from the identical TIN as rendered
// terrain) for all LODs. Collision never switches with camera or texture load.
export function createCanopy(scene,terrain,{fetchFn=globalThis.fetch,loadTexture,shadow=true,budget=canopyBudget}={}){
 const batches=new Map(),state={status:'loading-source',error:null},owned=new Set();
 let rows=[],bins=new Map(),manifest=null,farAssets=null,prior=new Map(),lastX=Infinity,lastZ=Infinity,detailed=false,disposed=false,pos={x:0,z:0},stats={nearTrees:0,midTrees:0,farTrees:0,faces:0,draws:0,shadowDraws:0},farOnly=false;
 const m=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),up=new T.Vector3(0,1,0),color=new T.Color();
 const loader=loadTexture??(u=>new T.TextureLoader().loadAsync(u.href));
 async function get(name,type='json'){const r=await fetchFn(new URL(name,root),{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Canopy missing '+name);return type==='json'?r.json():r.arrayBuffer();}
 async function tex(name,norm=false,atlas=false){
  let timer,expired=false;
  const t=await Promise.race([Promise.resolve().then(()=>loader(new URL(name,root))).then(t=>{if(expired||disposed){t.dispose();throw Error('Canopy stale '+name);}return t;}),new Promise((_,reject)=>timer=setTimeout(()=>{expired=true;reject(Error('Canopy texture timeout '+name));},25000))]).finally(()=>clearTimeout(timer));
  owned.add(t);return texture(t,norm,atlas);
 }
 function add(tag,g,mat){
  owned.add(g);owned.add(mat);const mesh=new T.InstancedMesh(g,mat,rows.length);mesh.name='Braies canopy '+tag;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;
  if(tag.endsWith('near')){mesh.castShadow=!!shadow;mesh.receiveShadow=!!shadow;}
  scene.add(mesh);batches.set(tag,mesh);return mesh;
 }
 function assign(mesh,list,tag){
  const top=mesh.geometry.boundingBox.max.y;
  for(let i=0;i<list.length;i++){const a=list[i],nearTop=manifest.models[a.kind+'-near'].bounds[1][1],horizontal=a.height/nearTop*a.width;
   v.set(a.x,a.y,a.z);q.setFromAxisAngle(up,a.rotation);
   // LOD-specific exact mesh max Y retains measured proxy canopy height,
   // while horizontal footprint never changes across LOD (same source scale).
   s.set(horizontal,a.height/top,horizontal);m.compose(v,q,s);mesh.setMatrixAt(i,m);color.setScalar(a.tint);mesh.setColorAt(i,color);
  }
  mesh.count=list.length;mesh.visible=!!list.length;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;if(list.length)mesh.computeBoundingSphere();
 }
 function refresh(x,z,force=false){
  if(!finite(x,z))return;pos={x,z};if(!batches.size||(!force&&Math.hypot(x-lastX,z-lastZ)<budget.updateStepM))return;lastX=x;lastZ=z;
  const picks=new Map([...batches.keys()].map(k=>[k,[]])),next=new Map();
  const sorted=rows.map(a=>({a,d:Math.hypot(a.x-x,a.z-z),priority:Math.hypot(a.x-x,a.z-z)-(prior.get(a.id)==='near'?4:prior.get(a.id)==='mid'?3:0)})).sort((a,b)=>a.priority-b.priority||a.a.id-b.a.id);
  let nt=0,nf=0,mf=0,mt=0,ff=0,ft=0;
  for(const {a,d} of sorted){
   const pn=prior.get(a.id),nTag=a.kind+'-near',mTag=a.kind+'-mid',fTag='far-'+a.tile;
   const nn=manifest.models[nTag].faces,mn=manifest.models[mTag].faces;
   let tag=fTag,l='far';
   if(detailed&&batches.has(nTag)&&d<(pn==='near'?budget.nearExitM:budget.nearEnterM)&&nt<budget.maxNearTrees&&nf+nn<=budget.nearFaces){tag=nTag;l='near';nf+=nn;nt++;}
   else if(detailed&&batches.has(mTag)&&d<(pn==='mid'||pn==='near'?budget.midExitM:budget.midEnterM)&&mf+mn<=budget.midFaces){tag=mTag;l='mid';mf+=mn;mt++;}
   else{ft++;ff+=18;}
   picks.get(tag).push(a);next.set(a.id,l);
  }
  for(const [tag,b]of batches)assign(b,picks.get(tag),tag);
  prior=next;stats={nearTrees:nt,midTrees:mt,farTrees:ft,nearFaces:nf,midFaces:mf,farFaces:ff,faces:nf+mf+ff,draws:[...batches.values()].filter(m=>m.visible).length,shadowDraws:[...batches.values()].filter(m=>m.visible&&m.castShadow).length};
 }
 function blocked(x,z,r=.35){
  if(!finite(x,z,r)||r<0)return true;const a=Math.floor(x/8),b=Math.floor(z/8),span=Math.max(1,Math.ceil((r+3)/8));
  for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++)for(const t of bins.get((a+i)+':'+(b+j))??[])
   if(Math.hypot(x-t.x,z-t.z)<t.collisionRadius+r)return true;
  return false;
 }
 async function init(){
  try{
   const [data,assets]=await Promise.all([get('placements.json'),get('asset-manifest.json')]);if(disposed)return false;
   manifest=assets;({rows,bins}=validateCanopyRows(data,terrain,assets));state.status='loading-far';
   const atlas=await tex('far-crowns.png',false,true);if(disposed)return false;
   const far=farMaterial(atlas);owned.add(far);for(let i=0;i<3;i++)add('far-'+i,farGeo(i),far);
   farOnly=true;farAssets=new Set(owned);state.status='loading-detail';refresh(pos.x,pos.z,true);
   // All detailed assets are optional as one atomic group. Missing detail
   // retains the verified photographic canopy; no disappearing trees,
   // invented meshes, texture/mesh mismatches, or changed collision.
   const tasks=[];
   for(const k of kinds){
    tasks.push([k+'-bark',()=>tex(k+'-wood-atlas.webp')],[k+'-trunk',()=>tex(k+'-bark.webp')],[k+'-normal',()=>tex(k+'-normal.webp',true)]);
    for(const l of levels){
     const tag=k+'-'+l,leaf=k==='fir'?'fir-needles.webp':k+'-'+l+'-needles.webp';
     tasks.push([tag,async()=>{const g=decodeCanopyMesh(await get(tag+'.brc','bin'));if(disposed){g.dispose();throw Error('Canopy disposed');}owned.add(g);if(g.index.count/3!==manifest.models[tag].faces)throw Error('Canopy manifest geometry');return g;}]);
     if(k!=='fir'||l==='near')tasks.push([k==='fir'?'fir-leaf':tag+'-leaf',()=>tex(leaf,false,true)]);
    }
   }
   const settled=await Promise.allSettled(tasks.map(async([k,run])=>[k,await run()]));if(disposed)return false;
   if(settled.some(s=>s.status==='rejected'))throw Error('Canopy optional asset incomplete '+settled.filter(s=>s.status==='rejected').map(s=>s.reason?.message).join('; '));
   const a=Object.fromEntries(settled.map(s=>s.value)),made=[];
   for(const k of kinds)for(const l of levels){
    const tag=k+'-'+l,maps={bark:a[k+'-bark'],trunk:a[k+'-trunk'],normal:a[k+'-normal'],leaf:a[k==='fir'?'fir-leaf':tag+'-leaf']};
    const mat=material(k,l,maps),depth=l==='near'?depthMaterial(maps):null;owned.add(mat);if(depth)owned.add(depth);
    made.push({tag,g:a[tag],mat,depth});
   }
   for(const {tag,g,mat,depth}of made){const b=add(tag,g,mat);if(depth)b.customDepthMaterial=depth;}
   detailed=true;farOnly=false;state.status='ready';refresh(pos.x,pos.z,true);return true;
   }catch(e){
   if(disposed)return false;
   if(farOnly&&farAssets){
    for(const [tag,b]of [...batches])if(!tag.startsWith('far-')){scene.remove(b);b.dispose?.();batches.delete(tag);}
    for(const o of [...owned])if(!farAssets.has(o)){o.dispose?.();owned.delete(o);}
    detailed=false;refresh(pos.x,pos.z,true);
   }
   state.error=String(e?.message??e);state.status=farOnly?'far-fallback':'failed';return false;
  }
 }
 const ready=init();
 function dispose(){disposed=true;for(const b of batches.values()){scene.remove(b);b.dispose?.();}for(const o of owned)o.dispose?.();owned.clear();batches.clear();rows=[];bins.clear();state.status='disposed';}
 return {ready,update:(x,z,force=false)=>typeof x==='object'?refresh(x.x,x.z,!!z):refresh(x,z,force),blocked,dispose,get status(){return state.status},get error(){return state.error},get stats(){return {...stats}},get collisionBounds(){return rows},get batches(){return batches}};
}
