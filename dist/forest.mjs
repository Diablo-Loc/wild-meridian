import * as T from './vendor/three.module.min.js';
import { seedRand } from './world.mjs';
import { surface } from './materials.mjs';
import * as legacyBoughs from './photographic-spruce.mjs';
const matureFir=await import('./mature-fir.mjs').catch(()=>null);
const montaneModule=matureFir?await import('./montane-stand.mjs').catch(()=>null):null;
const rootFlare=await import('./near-root-flare.mjs').catch(()=>null);
const {photographicSpruce}=await import('./near-photographic-spruce.mjs').catch(()=>legacyBoughs);
import {photographicMidSpruce,photographicMidMaterial,midBoughTexture} from './photographic-mid-spruce.mjs';

const TAU = Math.PI * 2, CELL = 192;
const near = new T.Color(0x2a493b), underside = new T.Color(0x162b23);
const tip = new T.Color(0x3d5741), wood = new T.Vector3(0,1,0);

// A tree is scaled by height at instancing time. Separate boughs, varying
// collars and hanging branchlets leave irregular negative space in the crown.
export function spruceGeometry(level, seed = 72, mature = false) {
 const rng = seedRand(seed), position = [], colors = [], woodPos = [], uv=[];
 let rootNormals=null;
 const fan = (a,b,c,ca,cb,cc) => {
  position.push(...a,...b,...c); colors.push(ca.r,ca.g,ca.b,cb.r,cb.g,cb.b,cc.r,cc.g,cc.b);
 };
 const point = (a,x,y,z=0) => [Math.cos(a)*x-Math.sin(a)*z,y,Math.sin(a)*x+Math.cos(a)*z];
 const tube = (a,b,base,top,n) => {
  const one=new T.Vector3(...a),two=new T.Vector3(...b),heading=two.clone().sub(one).normalize();
  const norm=new T.Vector3().crossVectors(heading,Math.abs(heading.y)<.95?wood:new T.Vector3(1,0,0)).normalize();
  const bi=new T.Vector3().crossVectors(heading,norm);
  const get=(center,r,i)=>center.clone().addScaledVector(norm,r*Math.cos(TAU*i/n)).addScaledVector(bi,r*Math.sin(TAU*i/n)).toArray();
  for(let i=0;i<n;i++){
   woodPos.push(...get(one,base,i),...get(one,base,i+1),...get(two,top,i),...get(one,base,i+1),...get(two,top,i+1),...get(two,top,i));
   const u=i/n,v=(i+1)/n;
   uv.push(u,0,v,0,u,4,v,0,v,4,u,4);
  }
 };
 if(level===0){
  if(rootFlare){
   const stem=rootFlare.nearRootFlare(seed,mature);
   woodPos.push(...stem.position);uv.push(...stem.uv);rootNormals=stem.normal;
   // Keep the historical foliage RNG sequence and silhouette exactly.
   for(let k=0;k<10;k++)rng();
  }else{
  tube([0,-.016,0],[.005,.34,.002],.022,.012,8);
  tube([.005,.34,.002],[-.006,.71,.005],.012,.006,8);
  tube([-.006,.71,.005],[0,1.01,0],.006,.0009,8);
  for(let k=0;k<5;k++){
   const a=k*TAU/5+.36*rng();
   tube(point(a,.011,.033),point(a,.052+rng()*.038,-.009),.013,.001,5);
  }
  }
 }
 const shootTip=new T.Color(0x52654a), shootShade=new T.Color(0x304635);
 // Distant crowns resolve to just a few screen pixels. Closed staggered
 // skirts keep their silhouette from dissolving into isolated twig pixels.
 // Four six-sided whorls plus the leader retain the original 28-face budget.
 if(level===2){
  const rings=[[.155,.218,.52],[.385,.171,.71],[.590,.123,.89],[.777,.074,1.012]];
  for(const [base,radius,top] of rings){
   const offset=rng()*TAU,points=[];
   const apex=point(offset,.014*(rng()-.5),top);
   for(let i=0;i<6;i++){
    const a=offset+i*TAU/6;
    points.push(point(a,radius*(.82+.29*rng()),base+(rng()-.5)*.045));
   }
   for(let i=0;i<6;i++)
    fan(points[i],points[(i+1)%6],apex,underside,near,tip);
  }
  for(let i=0;i<4;i++){
   const a=i*TAU/4;
   fan(point(a,.025,.91),[0,1.012,0],point(a+TAU/4,.017,.926),near,tip,underside);
  }
  const foliage=new T.BufferGeometry();
  foliage.setAttribute('position',new T.Float32BufferAttribute(position,3));
  foliage.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  foliage.computeVertexNormals();
  return {foliage,bark:null};
 }
 const whorlHeights=mature?[.215,.277,.344,.404,.465,.526,.578,.629,.688,.741,.792,.848,.899,.943]:[.155,.248,.309,.393,.462,.523,.617,.674,.767,.852,.925];
 const tiers=level===0?whorlHeights.length:level===1?9:4;
 for(let k=0;k<tiers;k++){
  const y=(level===0?whorlHeights[k]:.17+k*(.77/(tiers-1)))+rng()*.014;
  const branches=level===0?5+(k%2):level===1?4+(k%2):3;
  const offset=rng()*TAU;
  for(let j=0;j<branches;j++){
   const a=offset+TAU*j/branches+(rng()-.5)*(level===0?.67:.27);
   const len=.225*(1-y)**.86*(.69+rng()*.47)*(mature?1.24+.23*Math.sin(2*a+seed):1);
   const lengthEnd=y+.008-((mature?.061:.021)*(1-y))+.016*rng();
   const w=len*(.19+rng()*.13);
   if(level!==0){
    const sag=(.028+.019*Math.sin(a*2+seed))*(1-y);
    if(level===1){
     // Stagger individual sprays around the trunk: unbroken whorls show
     // up as artificial horizontal rings once trees switch to this LOD.
     const stagger=Math.max(.174-y,(rng()-.5)*.092*(1.16-y*.60));
     const drift=(.89+.17*Math.sin(a*1.7+seed)+.13*rng());
     const B=len*drift*1.22,U=w*drift;
     const join=point(a,.014,y+stagger*.28);
     const spine=point(a,B*.48,y+stagger+.018);
     const wingL=point(a,B*.50,y+stagger-.026,U*1.89);
     const wingR=point(a,B*.68,y+stagger-.045,-U*1.66);
     const spray=point(a,B,lengthEnd+stagger-sag*1.32,U*.14);
     fan(join,wingL,spine,underside,near,tip);
     fan(join,spine,wingR,underside,tip,near);
     fan(spine,wingL,spray,near,shootShade,shootTip);
     fan(spine,spray,wingR,near,shootTip,near);
    }else{
     const base=point(a,.012,y+.008),end=point(a,len*1.12,lengthEnd-sag);
     const le=point(a,len*.62,y-.022,w*1.63),ri=point(a,len*.54,y-.031,-w*1.39);
     fan(base,le,end,underside,near,tip);
     fan(base,end,ri,underside,tip,near);
    }
   }else{
    // Stitch narrow needles along the visible shoot instead of a broad
    // umbrella across the branch. Secondary shoots tip forward as they hang.
    const y0=y+(rng()-.5)*.042,axisY=d=>y0+(.018+.018*(1-y))*Math.sin(d*Math.PI)
      +(lengthEnd-y+(y-y0)*.34)*d;
    const stem=point(a,.007,y0);
    const spine=point(a,len*.53,axisY(.53)+.004);
    const shootEnd=point(a,len*1.05,axisY(1)+.010,w*.08);
    const mantle=mature?1:1.06+.09*Math.sin(seed+2*a);
    const cover=(mature?1.48:y>.52?1.42:1.04)*mantle;
    const topL=point(a,len*.53,axisY(.53),w*.25*cover);
    const topR=point(a,len*.57,axisY(.57)-.003,-w*.23*cover);
    fan(stem,topL,spine,underside,near,tip);fan(stem,spine,topR,underside,near,near);
    fan(spine,topL,shootEnd,tip,near,shootTip);fan(spine,shootEnd,topR,near,shootTip,tip);
    if(k<5)tube(stem,point(a,len*.78,axisY(.78)-.003),.005*(1-y),.0005,3);
    for(const side of [-1,1])for(let s=0;s<4;s++){
     const d=.22+s*.146+(rng()-.5)*.064;
     const breadth=w*(1.40-.81*d)*(.82+.44*rng())*cover;
     const reach=.12+rng()*.12,drop=(.016+.048*rng())*(1-y)+.005;
     const start=point(a,len*d,axisY(d),side*w*.04);
     const end2=point(a,len*(d+reach),axisY(d+reach)-drop,side*breadth);
     const r=d+reach*.47;
     const shoulder=point(a,len*(r-.061),axisY(r)-drop*.26,side*breadth*.66);
     const lower=point(a,len*(r+.073),axisY(r)-drop*.69,side*breadth*.52);
     fan(start,shoulder,end2,near,tip,shootTip);
     fan(start,end2,lower,shootShade,shootTip,underside);
     if(mature&&s<3){
      const fork=point(a,len*(d+reach*.45),axisY(d+reach*.45)-drop*.4,side*breadth*.50);
      const leaf=point(a,len*(d+reach*.79),axisY(d+reach*.79)-drop*.76,side*breadth*(1.04+.14*rng()));
      const tiplet=point(a,len*(d+reach*1.05),axisY(d+reach)-drop*1.38,side*breadth*1.33);
      fan(fork,leaf,tiplet,near,shootShade,shootTip);
     }
    }
   }
  }
 }
 for(let i=0;i<4;i++){
  const a=i*TAU/4;
  fan(point(a,.025,.91),[0,1.012,0],point(a+TAU/4,.017,.926),near,tip,underside);
 }
 const foliage = new T.BufferGeometry();
 foliage.setAttribute('position',new T.Float32BufferAttribute(position,3));
 foliage.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 foliage.computeVertexNormals();
 let bark=null;
 if(woodPos.length){
  bark=new T.BufferGeometry();
  bark.setAttribute('position',new T.Float32BufferAttribute(woodPos,3));
  bark.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  bark.computeVertexNormals();
  if(rootNormals)bark.attributes.normal.array.set(rootNormals);
 }
 return { foliage, bark };
}

// Modest hysteresis prevents foliage jumping between LODs when standing on
// a threshold. Distance to the cell's edge keeps specimen trees detailed.
export function spruceLevel(distance,last=-1) {
 const n=last===0 ? 119 : 93;
 const m=last===2 ? 420 : 480;
 return distance<n?0:distance<m?1:2;
}
// Cell distance chooses a streaming band, not the detail for every tree in
// that cell. Compact the two existing instanced meshes when a near cell
// straddles the individual tree cutoff. No added geometry or asset.
export const detailedSpruce=(distance,last=false)=>distance<(last?106:86);
export function buildForest(scene,trees,{boughPhotos=null,midBoughs=true,midTexture=null,midUpgrade=null,farCrowns=true,descentCanopy=null,baseGround=null,closure=null}={}) {
 const stand=montaneModule?.createMontaneStand(scene,trees,{baseGround,closure})??null;
 const specimen=matureFir?.createMatureFirTier(scene,trees,{extension:descentCanopy?.extension,stand})??null;
 const cells = new Map(), districts = new Map(),passBudget=trees.some(t=>t[7]==='pass-extra');
 for(const tree of trees){
  const ix=Math.floor(tree[0]/CELL), iz=Math.floor(tree[2]/CELL);
  const key=ix+':'+iz;
  if(!cells.has(key))cells.set(key,{ix,iz,trees:[],last:-1});
  cells.get(key).trees.push(tree);
 }
 const instances = [], leaf = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
 const branch = surface('pine_bark',{color:0xad9f89,relief:.6});
 // Trunks remain present at middle distance; at long range the crown alone
 // is enough. Reuse three silhouettes so adjacent trees aren't clones.
 const variants=Array.from({length:3},(_,j)=>[
  spruceGeometry(0,72+j*7129),spruceGeometry(1,72+j*7129),spruceGeometry(2,72+j*7129)]);
 const photoVariants=boughPhotos?Array.from({length:3},(_,j)=>photographicSpruce(72+j*7129)):null;
 const midPhotoVariants=boughPhotos&&midBoughs?Array.from({length:3},(_,j)=>photographicMidSpruce(72+j*7129)):null;
 const midLod=midPhotoVariants?(midTexture??midBoughTexture()):null;
 const midBark=new T.CylinderGeometry(.006,.019,.75,5).translate(0,.36,0);
 const p=new T.Vector3(),scale=new T.Vector3(), mat=new T.Matrix4(), q=new T.Quaternion(), col=new T.Color();
 function write(mesh,i,tree,tint){
  const [x,y,z,h,r,sy=h,c=1]=tree;
  q.setFromAxisAngle(wood,r);
  mesh.setMatrixAt(i,mat.compose(p.set(x,y,z),q,scale.set(h,sy,h)));
  if(tint){
   const tone=(Math.sin(r*2.7+x*.041+z*.029)+1)*.5;
   mesh.setColorAt(i,col.setRGB(c*(.96+.10*tone),c*(.96+.08*tone),c*(1.07-.14*tone)));
  }
 }
 function make(cell,geom,material,name,tint=false) {
  const mesh=new T.InstancedMesh(geom,material,cell.trees.length); mesh.name=name;
  cell.trees.forEach((tree,i)=>write(mesh,i,tree,tint));
  mesh.computeBoundingSphere();scene.add(mesh);return mesh;
 }
 function split(cell,x,z,near){
  const next=cell.trees.map((tree,i)=>{
   if(specimen?.selected.has(tree)||stand?.selected.has(tree)||descentCanopy?.hidden.has(tree))return 2;
   const [X,,Z]=tree,distance=Math.hypot(X-x,Z-z),last=cell.detailed?.[i]===true;
   // New dense pass stands retain the original detailed forest budget:
   // only the very nearest new specimens use the expensive close tier.
   const compact=passBudget&&z>465&&z<760&&Math.abs(x+650)<280;
   return near&&(tree[7]==='pass-mature-extra'?distance<(last?22:18):tree[7]==='pass-extra'?distance<(last?36:30):compact?distance<(matureFir?(last?58:49):(last?65:56)):detailedSpruce(distance,last));
  });
  if(cell.detailed&&next.every((flag,i)=>flag===cell.detailed[i]))return;
  cell.detailed=next;
  const counts=[0,0];
  cell.trees.forEach((tree,k)=>{
   if(next[k]===2)return;
   const level=next[k]?0:1,i=counts[level]++;
   cell.lod[level].forEach((mesh,j)=>write(mesh,i,tree,j===0));
  });
  cell.lod.forEach((pair,level)=>pair.forEach(mesh=>{
   mesh.count=counts[level];
   mesh.visible=mesh.count>0;
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }));
 }
 for(const cell of cells.values()){
  cell.variant=Math.abs(cell.ix*7+cell.iz*13)%3;
  const variant=variants[cell.variant];
  cell.minX=Math.min(...cell.trees.map(t=>t[0]));cell.maxX=Math.max(...cell.trees.map(t=>t[0]));
  cell.minZ=Math.min(...cell.trees.map(t=>t[2]));cell.maxZ=Math.max(...cell.trees.map(t=>t[2]));
  cell.lod=variant.slice(0,2).map((g,level)=>[
   make(cell,g.foliage,leaf,'Spruce crown '+level,true),
   make(cell,g.bark??midBark,branch,'Spruce bark '+level),
  ]);
  for(const level of cell.lod)for(const mesh of level)mesh.visible=false;
  const bx=Math.floor(cell.ix/3),bz=Math.floor(cell.iz/3),key=bx+':'+bz;
  if(!districts.has(key))districts.set(key,{bx,bz,cells:[]});
  cell.district=districts.get(key);
  cell.district.cells.push(cell);
  instances.push(cell);
 }
 for(const district of districts.values()){
  district.variant=Math.abs(district.bx*11+district.bz*5)%3;
  const variant=variants[district.variant];
  district.mesh=make({trees:district.cells.flatMap(c=>c.trees)},variant[2].foliage,leaf,'Spruce crown 2',true);
  // Keep the larger immutable bounds, even when some subcells are near.
  district.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  district.mesh.count=0;
 }
 let lastX=Infinity,lastZ=Infinity,photoReady=false,midReady=false;
 let farLod=null,farVariants=null,farMaterialFactory=null,farReady=false;
 if(farCrowns&&typeof document!=='undefined'){
  import('./photographic-far-spruce.mjs').then(m=>{
   farLod=m.farCrownTexture();farVariants=[0,1,2].map(m.farCrownGeometry);farMaterialFactory=m.farCrownMaterial;
   farLod.load();
  }).catch(()=>{});
 }
 function applyFar(){
  if(farReady||farLod?.state!=='ready'||!farMaterialFactory)return;
  farReady=true;
  const material=farMaterialFactory(leaf,farLod.map);
  for(const district of districts.values()){
   const mesh=district.mesh;
   mesh.geometry=farVariants[district.variant];mesh.material=material;
   // Keep conservative immutable instance bounds for the slightly broader
   // crown sprites, including trees currently assigned to another tier.
   if(mesh.boundingSphere)mesh.boundingSphere.radius+=Math.max(...district.cells.flatMap(c=>c.trees.map(t=>Math.max(t[3],t[5]??t[3]))))*.12;
  }
 }

 function applyPhoto(){
  if(!boughPhotos||boughPhotos.state!=='ready')return;
  if(!photoReady){
   photoReady=true;
   for(const cell of instances){
    const mesh=cell.lod[0][0];
    mesh.geometry=photoVariants[cell.variant];mesh.material=boughPhotos.material;
    // Preserve the complete immutable planting's culling bounds.
    if(mesh.boundingSphere)mesh.boundingSphere.radius+=Math.max(...cell.trees.map(t=>t[3]))*.14;
   }
  }
  if(midLod?.state==='idle'&&instances.some(c=>c.lod[1][0].visible))midLod.load();
  if(midLod?.state!=='ready'||midReady)return;
  midReady=true;
  const material=photographicMidMaterial(boughPhotos.material,leaf,midLod.map);
  if(midUpgrade)midUpgrade(material);
  for(const cell of instances){
   const mid=cell.lod[1][0];
   mid.geometry=midPhotoVariants[cell.variant];mid.material=material;
   if(mid.boundingSphere)mid.boundingSphere.radius+=Math.max(...cell.trees.map(t=>t[3]))*.14;
  }
 }
 function update(x,z) {
  applyPhoto();applyFar();
  const nearChanged=specimen?.update(x,z);
  const descentChanged=descentCanopy?.update(x,z,specimen?.selected);
  const changed=nearChanged||descentChanged;
  if(!changed&&Math.hypot(x-lastX,z-lastZ)<7)return;
  lastX=x;lastZ=z;
  const dirty=new Set();
  for(const cell of instances){
   const dx=Math.max(cell.minX-x,0,x-cell.maxX);
   const dz=Math.max(cell.minZ-z,0,z-cell.maxZ);
   const lod=spruceLevel(Math.hypot(dx,dz),cell.last);
   if(!changed&&lod===cell.last&&lod!==0)continue;
   if(lod===2){
    for(const pair of cell.lod)for(const mesh of pair)mesh.visible=false;
    cell.detailed=null;
   }else split(cell,x,z,lod===0);
   if(lod!==cell.last&&(lod===2||cell.last===2))dirty.add(cell.district);
   cell.last=lod;
  }
  if(boughPhotos?.state==='idle'&&instances.some(c=>c.lod[0][0].visible||(midPhotoVariants&&c.lod[1][0].visible)))boughPhotos.load();
  for(const district of dirty){
   const mesh=district.mesh;
   let i=0;
   for(const cell of district.cells){
    if(cell.last!==2)continue;
    for(const tree of cell.trees)write(mesh,i++,tree,true);
   }
   mesh.count=i;
   mesh.visible=i>0;
   mesh.instanceMatrix.needsUpdate=true;
   mesh.instanceColor.needsUpdate=true;
  }
 }
 return {update,get closureReady(){return !!stand?.closureReady},get matureBoughState(){return stand?.boughState??'disabled'},get matureForestState(){return stand?.growthState??'disabled'},get montaneCounts(){return stand?.counts??[]},get montaneState(){return stand?.state??'disabled'},get montaneTriangles(){return stand?.triangles??0},get realFirCount(){return specimen?.count??0},get realFirDetailCount(){return specimen?.detailCount??0},get realFirMiddleCount(){return specimen?.middleCount??0},get realFirMiddleState(){return specimen?.middleState??'disabled'},get realFirState(){return specimen?.state??"disabled"},get realFirTriangles(){return specimen?.triangles??0},cellCount:cells.size,get farPhotoState(){return farLod?.state??'disabled';},get farPhotoCount(){return farReady?[...districts.values()].reduce((n,d)=>n+d.mesh.count,0):0;},get photoCount(){return photoReady?instances.reduce((n,c)=>n+(c.lod[0][0].visible?c.lod[0][0].count:0),0):0;},get midPhotoState(){return midLod?.state??'disabled';},get midPhotoCount(){return midReady?instances.reduce((n,c)=>n+(c.lod[1][0].visible?c.lod[1][0].count:0),0):0;}};
}
