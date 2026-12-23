// Wind-shaped, low broadleaf scrub at the transition from meadow to forest.
// Each crown is several independently rooted stems with oblique leaf sprays.
import * as T from './vendor/three.module.min.js';
import {roadX,WATER,LAKE_WALK_Z,seedRand,fb} from './world.mjs';
import {createDeadwood} from './deadwood.mjs';
import {tuftGeometry} from './understory.mjs';
import {installNearLeafLight} from './near-leaf-light.mjs';
const patches=[
 [-1,626,13,6,14,10],[-1,612,18,12,17,14],[-1,586,22,14,20,17],[-1,538,17,10,24,15],
 [-1,372,12,5.5,17,15],[1,358,13,6,16,16],[-1,329,13,6,19,13],
 [-1,266,15,8,19,12],[-1,156,16,8,17,12],[-1,-137,18,10,18,12],
 [-1,-280,14,7,24,15],[1,-288,16,8,22,15],[-1,-337,14,7,18,12]
];
export function fringePlanting(ground,trees,rocks){
 const r=seedRand(321011),out=[],bins=new Map(),unit=7;
 function put(x,z,R){const k=Math.floor(x/unit)+':'+Math.floor(z/unit);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,R]);}
 for(const [x,,z,w] of trees)put(x,z,Math.max(.72,.105*w));
 for(const [x,,z,w] of rocks)put(x,z,Math.max(.8,.85*w));
 function clear(x,z,R){const i=Math.floor(x/unit),j=Math.floor(z/unit);
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(const [X,Z,Q] of bins.get((i+a)+':'+(j+b))??[])if(Math.hypot(x-X,z-Z)<R+Q)return false;
  return true;
 }
 for(const [side,zc,d,rx,rz,count] of patches){
  let n=0;
  for(let k=0;k<count*45&&n<count;k++){
   const a=r()*Math.PI*2,q=Math.sqrt(r()),z=zc+q*Math.sin(a)*rz,offset=d+q*Math.cos(a)*rx,x=roadX(z)+side*offset;
   const width=1.70+3.35*r()**1.04,height=width*(.34+.17*r()),radius=width*.39,y=ground(x,z);
   const slope=Math.hypot(ground(x+.8,z)-y,ground(x,z+.8)-y)/.8;
   if(offset<8.6+radius||!Number.isFinite(y+slope)||y<WATER+2.4||slope>.48||side>0&&(z>508||Math.abs(z-LAKE_WALK_Z)<54)||fb(x*.32,z*.26)<.31||!clear(x,z,radius*.85))continue;
   put(x,z,radius*.73);out.push([x,y-.05,z,width,r()*Math.PI*2,height,.85+.23*r()]);n++;
  }
 }
 return out;
}
export function scrubGeometry(seed=681){
 const rng=seedRand(seed),P=[],C=[],U=[],up=new T.Vector3(0,1,0);
 const V=(x,y,z)=>new T.Vector3(x,y,z);
 function spray(A,B,w,roll,tile,tone){
  const heading=B.clone().sub(A).normalize(),cross=heading.clone().cross(up);
  if(cross.lengthSq()<1e-6)cross.set(1,0,0);else cross.normalize();
  cross.applyAxisAngle(heading,roll).multiplyScalar(w*.68);
  const row=(t,s)=>A.clone().lerp(B,t).addScaledVector(cross,s*(t===.5?1:.80)).addScaledVector(up,-.035*Math.sin(t*Math.PI));
  const emit=(v,u,w)=>{P.push(...v);C.push(tone*(.84+.16*u),tone*(.84+.16*u),tone*(.84+.16*u));U.push((tile%2*256+2+u*252)/512,.01+w*.98);};
  for(const [a,b] of [[0,1]]){
   const l=row(a,-1),r=row(a,1),p=row(b,-1),q=row(b,1);
   emit(l,a,0);emit(r,a,1);emit(p,b,0);emit(p,b,0);emit(r,a,1);emit(q,b,1);
  }
 }
 const stems=7;
 for(let i=0;i<stems;i++){
  const a=i*2.39996+(rng()-.5)*.9,dx=Math.cos(a),dz=Math.sin(a),r=.21+.18*rng(),h=.57+.32*rng(),root=V(dx*.035,.015,dz*.035);
  const point=t=>root.clone().add(V(dx*r*t, h*t**.74,dz*r*t));
  for(let j=0;j<5;j++){
   const t=.29+j*.164,start=point(t),phase=a+j*2.1;
   for(let k=0;k<3;k++){
    const angle=phase+k*2.094+(rng()-.5)*.38,x=Math.cos(angle),z=Math.sin(angle),reach=(1-t)*(.15+.09*rng())+.078;
    const end=start.clone().add(V(x*reach,.12+.09*rng(),z*reach));
    spray(start,end,reach*.95,(k%2?1:-1)*(.45+.41*rng()),(i+j+k)%4,.84+.22*rng());
    if(j<3)spray(start.clone().lerp(end,.26),end.clone().add(V(-z*.04,.11,x*.04)),reach*.62,1.03,(i+j+k+2)%4,.86+.14*rng());
   }
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('uv',new T.Float32BufferAttribute(U,2));geo.setAttribute('color',new T.Float32BufferAttribute(C,3));geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
}
export function fringeTufts(ground,plants,rocks){
 const rng=seedRand(723513),out=[],taken=new Set();
 for(const [x,,z,w] of plants){
  for(let i=0,n=0;i<20&&n<5;i++){
   const a=rng()*Math.PI*2,dist=w*(.49+.64*rng()),X=x+Math.cos(a)*dist,Z=z+Math.sin(a)*dist,y=ground(X,Z),s=Math.hypot(ground(X+.6,Z)-y,ground(X,Z+.6)-y)/.6;
   const d=X-roadX(Z),k=Math.floor(X/.48)+':'+Math.floor(Z/.48);
   if(taken.has(k)||Math.abs(d)<8.8||!Number.isFinite(y+s)||y<WATER+2.1||s>.49||d>0&&(Z>510||Math.abs(Z-LAKE_WALK_Z)<52))continue;
   if(rocks.some(([a,,b,R])=>Math.abs(a-X)<R+.4&&Math.hypot(a-X,b-Z)<R*.90+.26))continue;
   if(plants.some(([a,,b,W])=>Math.abs(a-X)<W*.29&&Math.hypot(a-X,b-Z)<W*.28))continue;
   const size=.95+1.65*rng(),h=1.2+1.35*rng();taken.add(k);
   out.push([X,y-.025,Z,size,rng()*Math.PI*2,h,.85+.14*rng()]);n++;
  }
 }
 return out;
}
export function createWoodlandFringe(scene,ground,trees,rocks,bark,addInst){
 const wood=createDeadwood(scene,ground,trees,rocks,bark),plants=fringePlanting(ground,trees,rocks);
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94,alphaTest:.30,alphaToCoverage:true,color:0xd3c8af});
 installNearLeafLight(material);
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float shrubLuma=dot(diffuseColor.rgb,vec3(.23,.66,.11));
   diffuseColor.rgb=mix(vec3(shrubLuma),diffuseColor.rgb,.56)*vec3(1.01,1.,.84);
  `);
 };
 material.customProgramCacheKey=()=>key+':muted-alpine-leaf';
 const grassMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
 const tufts=fringeTufts(ground,plants,rocks),grass=addInst(scene,tuftGeometry(2,true),grassMaterial,tufts,0xffffff);
 if(grass)grass.name='Coarse tussocks around low forest scrub';
 const meshes=[];
 for(let k=0;k<2;k++){
  const g=scrubGeometry(681+k*391),mesh=addInst(scene,g,material,plants.filter((_,i)=>i%2===k),0xffffff);
  if(mesh){mesh.name='Wind-shaped broadleaf forest fringe';mesh.visible=false;meshes.push(mesh);}
 }
 let state='idle';if(typeof document!=='undefined'){
  state='loading';new T.TextureLoader().load(new URL('./media/alder/leaves.webp',import.meta.url).href,map=>{
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;material.map=map;material.needsUpdate=true;state='ready';meshes.forEach(m=>m.visible=true);
  },undefined,()=>{state='fallback';});
 }
 return {...wood,materials:[...wood.materials,material,grassMaterial],tuftCount:tufts.length,get state(){return state},get scrubCount(){return state==='ready'?plants.length:0}};
}
