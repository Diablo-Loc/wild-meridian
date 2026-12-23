// Low-valley broadleaf fringe: small uneven alder groups between open
// meadow and dense spruce stands. Original leaf sprays in world-space,
// never a billboard. Keep the drive, shore path and views clear.
import * as T from './vendor/three.module.min.js';
import {WATER,roadX,seedRand,LAKE_WALK_Z} from './world.mjs';
const stands=[
 [-1,376,31,15,18,10],[-1,332,38,19,18,11],[1,305,36,18,22,9],
 [-1,220,42,18,25,11],[-1,-71,41,19,14,9],[-1,-113,53,21,13,10],
 [-1,-188,29,12,23,9],[-1,-264,25,10,22,9],[-1,-342,33,14,25,9],
];
export function alderPlanting(ground,trees=[],rocks=[]){
 const rng=seedRand(609741),out=[],grid=new Map(),cell=8;
 function add(x,z,r){const k=Math.floor(x/cell)+':'+Math.floor(z/cell);if(!grid.has(k))grid.set(k,[]);grid.get(k).push([x,z,r]);}
 function clear(x,z,r){const i=Math.floor(x/cell),j=Math.floor(z/cell);
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const [X,Z,R] of grid.get((i+a)+':'+(j+b))??[])if(Math.hypot(X-x,Z-z)<r+R)return false;
  return true;
 }
 for(const [x,,z,w] of trees)add(x,z,Math.max(1.4,w*.16));
 for(const [x,,z,w] of rocks)add(x,z,Math.max(.8,w*.88));
 for(const [sign,zc,offset,wx,wz,limit] of stands){
  let n=0;
  for(let k=0;k<limit*20&&n<limit;k++){
   const a=rng()*Math.PI*2,r=Math.sqrt(rng()),z=zc+Math.sin(a)*r*wz,d=offset+Math.cos(a)*r*wx;
   const x=roadX(z)+sign*d,y=ground(x,z),slope=Math.hypot(ground(x+1,z)-y,ground(x,z+1)-y);
   if(!Number.isFinite(y+slope)||d<13||y<WATER+1.15||y>138||slope>.56||sign>0&&Math.abs(z-LAKE_WALK_Z)<55)continue;
   const h=2.25+5.65*rng()**1.35,w=h*(.91+.32*rng()),radius=w*.29;
   if(!clear(x,z,radius))continue;
   add(x,z,radius);out.push([x,y-.04,z,w,rng()*Math.PI*2,h,.82+.23*rng()]);n++;
  }
 }
 return out;
}
const UP=new T.Vector3(0,1,0),vec=(x,y,z)=>new T.Vector3(x,y,z),tau=Math.PI*2;
export function alderGeometry(seed=7281){
 const r=seedRand(seed),p=[],uv=[],c=[],b=[],bc=[];
 const bark=new T.Color(0x777861),brown=new T.Color(0x474d3e);
 function tube(A,B,base,tip){
  const d=B.clone().sub(A).normalize(),u=vec(1,0,0).cross(d).normalize();if(u.lengthSq()<.01)u.set(0,0,1);
  const v=d.clone().cross(u);
  const ring=(P,R,i)=>P.clone().addScaledVector(u,R*Math.cos(i*tau/5)).addScaledVector(v,R*Math.sin(i*tau/5));
  for(let i=0;i<5;i++){
   const a=ring(A,base,i),bb=ring(A,base,i+1),cc=ring(B,tip,i),d=ring(B,tip,i+1);
   for(const [point,col] of [[a,bark],[bb,brown],[cc,bark],[bb,brown],[d,bark],[cc,brown]]){b.push(...point);bc.push(...col.toArray());}
  }
 }
 function card(A,B,width,roll,tone,tile){
  const d=B.clone().sub(A).normalize(),s=d.clone().cross(UP);
  if(s.lengthSq()<.001)s.set(1,0,0);else s.normalize();s.applyAxisAngle(d,roll).multiplyScalar(width);
  const points=[A.clone().sub(s),A.clone().add(s),B.clone().sub(s),B.clone().add(s)];
  for(const [i,u,v] of [[0,0,0],[1,0,1],[2,1,0],[2,1,0],[1,0,1],[3,1,1]]){
   p.push(...points[i]);uv.push((tile*256+2+u*252)/512,.01+v*.98);c.push(tone,tone,tone);
  }
 }
 const root=vec(0,-.016,0),fork=vec(.014,.23,-.014),top=vec(-.025,.79,.017);
 tube(root,fork,.026,.018);tube(fork,top,.018,.006);
 const fork2=vec(-.11,.44,.07);tube(root,fork2,.017,.007);tube(fork2,vec(-.13,.72,.10),.007,.002);
 for(let j=0;j<9;j++){
  const a=j*2.39996+r()*.45,dx=Math.cos(a),dz=Math.sin(a);
  const lower=j<5,y=lower?.16+.27*r():.43+.24*r();
  const reach=lower?.19+.13*r():.10+.13*r();
  const A=vec(.010*dx,y,.010*dz),B=vec(dx*reach*.57,y+.12,dz*reach*.57);
  const C=vec(dx*reach,Math.min(.93,y+.20+.12*r()),dz*reach);
  tube(A,B,.010,.006);tube(B,C,.006,.001);
  for(let k=0;k<5;k++){
   const t=.30+k*.165,join=B.clone().lerp(C,t),theta=a+(k%2?1:-1)*(0.45+r()*.85);
   const end=join.clone().add(vec(Math.cos(theta)*(.09+.075*r()),.025+.085*r(),Math.sin(theta)*(.09+.075*r())));
   if(k%2===0)tube(join,end,.003,.0007);
   for(let n=0;n<4;n++){
    const roll=(n-1.5)*.85+(r()-.5)*.65;
    const start=join.clone().lerp(end,.15+.21*n),theta2=theta+(n-1.5)*.60;
    const tip=start.clone().add(vec(Math.cos(theta2)*(.135+.09*r()),.045+.065*r(),Math.sin(theta2)*(.135+.09*r())));
    card(start,tip,.071+.03*r(),roll,.74+.24*r(),(j+k+n)%2);
   }
  }
 }
 function geometry(P,C,U){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));if(U)g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.computeVertexNormals();g.computeBoundingSphere();return g;}
 return {leaf:geometry(p,c,uv),bark:geometry(b,bc)};
}
export function createAlders(scene,trees,addInst){
 if(!trees.length)return null;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide,alphaTest:.34,alphaToCoverage:true});
 const stem=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
 const meshes=[];
 for(let k=0;k<2;k++){
  const g=alderGeometry(7281+k*1999),group=trees.filter((_,i)=>i%2===k);
  for(const [geo,material,name] of [[g.leaf,mat,'Alder leaf sprays'],[g.bark,stem,'Alder multi-stem trunks']]){
   const m=addInst(scene,geo,material,group,0xffffff);if(m){m.name=name;m.visible=false;meshes.push(m);}
  }
 }
 let state='idle',ready=false;
 if(typeof document!=='undefined'){
  state='loading';new T.TextureLoader().load(new URL('./media/alder/leaves.webp',import.meta.url).href,texture=>{
   texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;mat.map=texture;mat.needsUpdate=true;ready=true;state='ready';meshes.forEach(m=>m.visible=true);
  },undefined,()=>{state='fallback';});
 }
 return {materials:[mat,stem],get count(){return ready?trees.length:0},get state(){return state}};
}
