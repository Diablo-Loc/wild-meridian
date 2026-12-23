import * as T from './vendor/three.module.min.js';
import {seedRand} from './world.mjs';

// v22 source is kept byte-for-byte for the reproducible distant crown bake.
// This independent near-only geometry is selected as an atomic optional module.
import * as shape from './near-crown-shape.mjs';
const leafLight=await import('./near-leaf-light.mjs').catch(()=>null);
const atlas=new URL('./media/fir/boughs.webp',import.meta.url);
const TAU=2*Math.PI,UP=new T.Vector3(0,1,0);
// Every photosourced card is a separate, curved branch in local 3-D space.
// No camera-facing polygons, alpha-blended sorting or whole-tree billboards.
export function photographicSpruce(seed=72,mature=false){
 const random=seedRand(seed^0x2ae38aad),positions=[],uv=[],colors=[];
 let cards=0;
 const radial=new T.Vector3(),side=new T.Vector3();
 const point=(r,y,offset=0)=>new T.Vector3(radial.x*r+side.x*offset,y,radial.z*r+side.z*offset);
 function card(start,end,width,roll,sag,tile,tint){
  const direction=end.clone().sub(start).normalize();
  const cross=new T.Vector3().crossVectors(direction,UP);
  if(cross.lengthSq()<.00001)cross.set(1,0,0);
  else cross.normalize();
  cross.applyAxisAngle(direction,roll);
  const edge=(row,sign)=>{
   const t=row/3,p=start.clone().lerp(end,t);
   p.y-=sag*Math.sin(t*Math.PI);
   return p.addScaledVector(cross,sign*width*.5);
  };
  const add=(p,x,y,shade)=>{
   positions.push(...p);uv.push((tile%2*512+2+x*508)/1024,1-(Math.floor(tile/2)*256+2+y*252)/512);
   colors.push(shade,shade,shade);
  };
  for(let row=0;row<3;row++){
   const u=row/3,v=(row+1)/3;
   const a=edge(row,-1),b=edge(row,1),c=edge(row+1,-1),d=edge(row+1,1);
   const p=tint*(.78+.22*u),q=tint*(.78+.22*v);
   add(a,u,0,p);add(b,u,1,p);add(c,v,0,q);
   add(c,v,0,q);add(b,u,1,p);add(d,v,1,q);
  }
  cards++;
 }
 const tiers=mature?[.17,.231,.291,.354,.418,.478,.539,.599,.661,.719,.778,.839,.896,.945]:
  [.18,.256,.325,.395,.467,.539,.608,.675,.745,.81,.871,.928];
 for(let i=0;i<tiers.length;i++){
  const y=tiers[i],count=i<8?6+i%2:5,angle=random()*TAU;
  for(let j=0;j<count;j++){
   const a=angle+j*TAU/count+(random()-.5)*.45;
   radial.set(Math.cos(a),0,Math.sin(a));side.set(-radial.z,0,radial.x);
   // Length and age vary by branch, not a regular conical umbrella.
   const profile=shape?.nearCrownShape(y,a,seed,mature);
   const l=(.239*(1-y)**.78+.008)*(mature?1.15:1)*(.82+.36*random())*(i<4&&random()<.1?.67:1)*(profile?.length??1);
   const h=y+(random()-.5)*.041+(profile?.stagger??0);
   const drop=(.053+.038*random())*(1-y)*(profile?.drop??1);
   const rise=.010+.022*y;
   const axis=t=>h-drop*t*t+rise*Math.sin(Math.PI*t);
   const color=.88+random()*.23,tile=Math.floor(random()*4);
   const root=point(.006,axis(0));
   const end=point(l,axis(1),l*(random()-.5)*.17);
   card(root,end,l*(.70+.17*random())*(profile?.width??1),(j%2===0?1:-1)*(.47+.27*random())+(profile?.roll??0),-.012*(1-y),tile,color);
   // Drooping lateral boughs emerge from the same branch at different depths.
   for(const sign of [-1,1]){
    const at=.24+.15*random(),tip=.75+.23*random();
    const wing=sign*l*(.25+.15*random())*(profile?.sideReach??1);
    card(point(l*at,axis(at)),point(l*tip,axis(tip)-.023*(1-y),wing),
     l*(.37+.11*random())*(profile?.lateral??1),sign*(.79+.36*random())+(profile?.roll??0),.014*(1-y),(tile+(sign===1?1:2))%4,color*(.89+.11*random()));
   }
   if(mature&&i<10){
    card(point(l*.36,axis(.36)+.005),point(l*.93,axis(.93)+.023*(1-y)),
     l*.39*(profile?.lateral??1),(j%2===1?1:-1)*1.16+(profile?.roll??0),-.01*(1-y),(tile+3)%4,color*.98);
   }
  }
 }
 for(let i=0;i<5;i++){
  const a=i*TAU/5+random()*.24;radial.set(Math.cos(a),0,Math.sin(a));side.set(-radial.z,0,radial.x);
  card(point(.001,.92-i*.005),point(.014,.999+i*.002),.031,.35,0,i%4,1.07);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 geometry.userData.boughCards=cards;
 return geometry;
}

export function photographicBoughMaterial({loadTexture}={}){
 const material=new T.MeshStandardMaterial({name:'CC0 photographic conifer boughs',
  vertexColors:true,side:T.DoubleSide,roughness:.91,alphaTest:shape?.nearCrownAlpha??.37,alphaToCoverage:true,color:0xf0f1e5});
 leafLight?.installNearLeafLight(material);
 let state='idle',attempt;
 function load(){
  if(attempt)return attempt;
  if(!loadTexture&&typeof document==='undefined')return Promise.resolve(false);
  state='loading';
  const loader=loadTexture??(url=>new T.TextureLoader().loadAsync(url.href));
  attempt=Promise.resolve().then(()=>loader(atlas)).then(map=>{
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;material.map=map;
   material.needsUpdate=true;state='ready';return true;
  }).catch(()=>{state='fallback';return false;});
  return attempt;
 }
 return {material,load,get state(){return state;}};
}
