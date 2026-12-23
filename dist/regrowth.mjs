// Uneven regeneration at the spruce fringe: young conifer growth, layered
// small branch sprays, never camera-facing. Reuses the existing CC0 atlas.
import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,LAKE_WALK_Z,fb} from './world.mjs';
const stands=[
 [-1,372,16,9,13,20],[1,357,15,8,16,20],[-1,341,18,10,19,18],
 [1,302,49,22,31,18],[-1,234,23,12,19,15],[-1,166,31,17,21,13],
 [-1,86,38,19,18,14],[-1,-81,26,10,15,12],[-1,-127,28,12,18,15],
 [-1,-289,18,10,22,20],[1,-300,22,10,21,13],[-1,-344,23,11,20,14],
 [-1,547,33,15,21,15],[-1,608,30,15,25,17]
];
export function regrowthPlanting(ground,trees=[],rocks=[]){
 const r=seedRand(840221),out=[],bins=new Map(),unit=6;
 function put(x,z,R){const k=Math.floor(x/unit)+':'+Math.floor(z/unit);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,R]);}
 for(const [x,,z,w] of trees)put(x,z,Math.max(1.1,w*.14));
 for(const [x,,z,w] of rocks)put(x,z,Math.max(.8,w*.85));
 function clear(x,z,R){const i=Math.floor(x/unit),j=Math.floor(z/unit);
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(const [X,Z,Q] of bins.get((i+a)+':'+(j+b))??[])if(Math.hypot(x-X,z-Z)<R+Q)return false;
  return true;
 }
 for(const [side,zc,d,wx,wz,limit] of stands){
  let n=0;
  for(let tries=0;tries<limit*26&&n<limit;tries++){
   const a=r()*Math.PI*2,t=Math.sqrt(r()),z=zc+Math.sin(a)*t*wz,dx=d+Math.cos(a)*t*wx;
   const x=roadX(z)+side*dx,y=ground(x,z),slope=Math.hypot(ground(x+1,z)-y,ground(x,z+1)-y);
   const h=1.10+4.05*r()**1.25,w=h*(1.30+.62*r()),R=w*.23;
   if(dx<10.8||!Number.isFinite(y+slope)||y<WATER+1.8||slope>.55||side>0&&(Math.abs(z-LAKE_WALK_Z)<53||z>532)||fb(x*.21,z*.17)<.34)continue;
   if(!clear(x,z,R))continue;
   put(x,z,R);out.push([x,y-.037,z,w,r()*Math.PI*2,h,.84+.19*r()]);n++;
  }
 }
 return out;
}
const up=new T.Vector3(0,1,0),V=(x,y,z)=>new T.Vector3(x,y,z);
export function regrowthGeometry(seed=20823,bushy=false){
 const r=seedRand(seed),P=[],C=[],U=[];
 function spray(A,B,width,roll,tile,tint){
  const direction=B.clone().sub(A).normalize(),cross=direction.clone().cross(up);
  if(cross.lengthSq()<.0001)cross.set(1,0,0);else cross.normalize();
  cross.applyAxisAngle(direction,roll).multiplyScalar(width/2);
  const row=(t,s)=>A.clone().lerp(B,t).addScaledVector(cross,s*(t===.5?1:.80)).addScaledVector(up,-.025*Math.sin(t*Math.PI));
  const add=(p,u,v)=>{P.push(...p);U.push((tile%2*512+2+u*508)/1024,1-(Math.floor(tile/2)*256+2+v*252)/512);const c=tint*(.82+.18*u);C.push(c,c,c);};
  for(const [a,b] of [[0,.5],[.5,1]]){
   const l=row(a,-1),q=row(a,1),k=row(b,-1),m=row(b,1);
   add(l,a,0);add(q,a,1);add(k,b,0);add(k,b,0);add(q,a,1);add(m,b,1);
  }
 }
 const whorls=bushy?[.12,.23,.36,.51,.68,.82]:[.15,.29,.43,.57,.72,.86];
 for(let i=0;i<whorls.length;i++){
  const y=whorls[i],count=i<3?5:4,a0=r()*Math.PI*2;
  for(let j=0;j<count;j++){
   const a=a0+j*Math.PI*2/count+(r()-.5)*.43,dx=Math.cos(a),dz=Math.sin(a);
   const reach=(bushy?.37:.29)*(1-y)**.72*(.80+.35*r()),y0=y+(r()-.5)*.07,tone=.79+.27*r();
   const A=V(dx*.012,y0,dz*.012),B=V(dx*reach,y0+.025+.095*r(),dz*reach),tile=Math.floor(r()*4);
   spray(A,B,reach*.99,(j%2?1:-1)*(.27+r()*.47),tile,tone);
   if(i<3){const mid=A.clone().lerp(B,.24);spray(mid,B.clone().add(V(-dz*reach*.10,.035,dx*reach*.10)),reach*.61,(j%2?1:-1)*1.18,(tile+2)%4,tone*.94);}
   for(const side of [-1,1]){
    const begin=A.clone().lerp(B,.34+.19*r()),end=B.clone().add(V(-dz*side*reach*.30,.015+.06*r(),dx*side*reach*.30));
    spray(begin,end,reach*.67,side*(.7+.6*r()),(tile+side+4)%4,tone*(.93+.07*r()));
   }
  }
 }
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2; spray(V(0,.83,0),V(Math.cos(a)*.045,1,Math.sin(a)*.045),.065,.35,i,.99);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function createRegrowth(scene,plants,addInst){
 if(!plants.length)return null;
 const mat=new T.MeshStandardMaterial({name:'Young conifer regeneration',vertexColors:true,side:T.DoubleSide,roughness:.94,alphaTest:.36,alphaToCoverage:true,color:0xe1e6d5});
 const meshes=[];
 for(let k=0;k<3;k++){
  const group=plants.filter((_,i)=>i%3===k),geo=regrowthGeometry(20823+k*203,k!==1);
  const obj=addInst(scene,geo,mat,group,0xffffff);if(obj){obj.name='Young conifer clusters '+k;obj.visible=false;meshes.push(obj);}
 }
 let state='idle';
 if(typeof document!=='undefined'){
  state='loading';new T.TextureLoader().load(new URL('./media/fir/boughs.webp',import.meta.url).href,texture=>{
   texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;mat.map=texture;mat.needsUpdate=true;state='ready';meshes.forEach(m=>m.visible=true);
  },undefined,()=>{state='fallback';});
 }
 return {materials:[mat],get state(){return state},get count(){return state==='ready'?plants.length:0}};
}
