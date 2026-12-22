import * as T from './vendor/three.module.min.js';
import {seedRand} from './world.mjs';

const atlas=new URL('./media/fir/needles.webp',import.meta.url);
// Isolated existing CC0 fir twig photographs: x0, top, x1, bottom,
// and the root of the photographed sprig on the bottom edge.
const windows=[[92,18,225,161,149],[326,17,489,190,417],[144,203,305,407,244]];

export function needleSprays(anchors,seed,{reachScale=1,widthScale=1,maxReach=.105}={}){
 const rnd=seedRand(seed^0x2353a713),positions=[],uvs=[],colors=[];
 const up=new T.Vector3(0,1,0),horizontal=new T.Vector3(1,0,0);
 const add=(p,u,v,t)=>{positions.push(p.x,p.y,p.z);uvs.push(u,v);colors.push(t,t,t);};
 for(let k=0;k<anchors.length;k++){
  const {base,elbow,end,shade}=anchors[k];
  const from=new T.Vector3(...base),mid=new T.Vector3(...elbow),tip=new T.Vector3(...end);
  // The supporting solid branch and the card share their modeled origin.
  const dir=tip.clone().sub(from).normalize(),length=tip.distanceTo(from);
  if(length<.008)continue;
  const extent=Math.min(maxReach,length*(1.54+rnd()*.35)*reachScale);
  const root=from.clone().lerp(mid,.16),last=root.clone().addScaledVector(dir,extent);
  const [x0,y0,x1,y1,stem]=windows[k%windows.length];
  const cw=extent*(.63+.15*rnd())*widthScale,leftRatio=(stem-x0)/(x1-x0);
  const basis=new T.Vector3().crossVectors(dir,Math.abs(dir.y)>.94?horizontal:up).normalize();
  const angles=k%5===0?[.32,-.94]:[(k%2===0?-1:1)*(.36+.67*rnd())];
  for(const angle of angles){
   const cross=basis.clone().applyAxisAngle(dir,angle),width=cw*(angles.length===2?.78:1);
   const left=root.clone().addScaledVector(cross,-width*leftRatio),right=root.clone().addScaledVector(cross,width*(1-leftRatio));
   const a=last.clone().addScaledVector(cross,-width*leftRatio),b=last.clone().addScaledVector(cross,width*(1-leftRatio));
   const q=.76+Math.min(.31,shade*.20)+.08*rnd();
   add(left,x0/512,1-y1/512,q);add(right,x1/512,1-y1/512,q);add(a,x0/512,1-y0/512,q);
   add(a,x0/512,1-y0/512,q);add(right,x1/512,1-y1/512,q);add(b,x1/512,1-y0/512,q);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export function spruceNeedleMaterial({loadTexture}={}){
 const material=new T.MeshStandardMaterial({name:'CC0 fir needle sprays',side:T.DoubleSide,
  vertexColors:true,roughness:.91,alphaTest:.46,alphaToCoverage:true,color:0xbfc8b1});
 let state='idle',promise=null;
 async function load(){
  if(promise)return promise;
  if(!loadTexture&&typeof document==='undefined')return false;
  state='loading';
  const loader=loadTexture??(url=>new T.TextureLoader().loadAsync(url.href));
  promise=Promise.resolve().then(()=>loader(atlas)).then(texture=>{
   texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
   material.map=texture;material.needsUpdate=true;state='ready';return true;
  }).catch(()=>{state='fallback';return false;});
  return promise;
 }
 return {material,load,get state(){return state;}};
}
export function spruceNeedlesNear(distance,wasNear=false){return distance<(wasNear?67:52);}
