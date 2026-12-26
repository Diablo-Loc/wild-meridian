import * as T from './vendor/three.module.min.js';
import {seedRand,terrain,roadX,lakeWalk,WATER} from './world.mjs';

// Seven broken corners never form a smooth dome. The two middle rings
// meet at an offset joint; the lower heel sits below ground, not on top.
export function stoneGeometry(variant=0) {
 const rng=seedRand(176+variant*3773), N=7;
 const angles=Array.from({length:N},(_,i)=>(i+(rng()-.5)*.32)*Math.PI*2/N);
 const radii=Array.from({length:N},()=>.77+.25*rng());
 const profile=variant%3===0
  ? [[-.48,.66],[.08,.97],[.22,1.01],[.34,.86],[.70,.74]]
  : variant%3===1
   ? [[-.51,.72],[-.04,.94],[.24,1],[.34,.93],[.62,.77]]
   : [[-.50,.68],[-.08,1.02],[.12,.98],[.39,.78],[.91,.52]];
 const tiltX=(rng()-.5)*.42,tiltZ=(rng()-.5)*.26;
 const ring=profile.map(([h,w],j)=>angles.map((a,i)=>{
  const r=radii[i]*w*(.91+.16*rng()), x=Math.cos(a)*r+j*.024, z=Math.sin(a)*r*(.70+.04*variant)-j*.031;
  return new T.Vector3(x,h+(j?tiltX*x+tiltZ*z:0)+(rng()-.5)*.08,z);
 }));
 const P=[],UV=[],C=[],normal=new T.Vector3(),edge=new T.Vector3();
 const cap=new T.Color(0xc1bdb3), side=new T.Color(0xb7b3a8), cleft=new T.Color(0x716f65), base=new T.Color(0x838779);
 function face(a,b,c,col){
  normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
  const [x,y,z]=[Math.abs(normal.x),Math.abs(normal.y),Math.abs(normal.z)];
  for(const p of [a,b,c]){
   P.push(p.x,p.y,p.z);
   // Box projection gives both side faces and cap meaningful UVs.
   if(y>=x&&y>=z)UV.push(p.x*1.28,p.z*1.28);
   else if(x>=z)UV.push(p.z*1.28,p.y*1.28);
   else UV.push(p.x*1.28,p.y*1.28);
   C.push(col.r,col.g,col.b);
  }
 }
 for(let j=0;j<ring.length-1;j++)for(let i=0;i<N;i++){
  const k=(i+1)%N, [a,b,c,d]=[ring[j][i],ring[j+1][i],ring[j][k],ring[j+1][k]];
  const col=(j===0?base:j===2?cleft:side).clone().multiplyScalar(.88+.22*rng());
  face(a,b,c,col);face(b,d,c,col.clone().multiplyScalar(.96+.08*rng()));
 }
 const top=ring.at(-1), bottom=ring[0];
 for(let i=1;i<N-1;i++){face(top[0],top[i+1],top[i],cap);face(bottom[0],bottom[i],bottom[i+1],base)}
 const g=new T.BufferGeometry();
 for(const [name,attr,width] of [['position',P,3],['uv',UV,2],['color',C,3]])g.setAttribute(name,new T.Float32BufferAttribute(attr,width));
 g.computeVertexNormals();g.computeBoundingSphere();return g;
}

// Lower suspended broad-land boulders using their rotated mesh footprint.
// Already-seated stones keep their original height. Intersect the bank a
// little so that a single touching vertex cannot read as a floating heel.
export function seatBroadRock(rock,positions,drawnHeight,airLimit=.25) {
 const [x,y,z,width,turn,height]=rock;
 const center=drawnHeight(x,z);
 if(center===undefined||center<=WATER+.18)return y;
 const c=Math.cos(turn),s=Math.sin(turn);
 let clearance=Infinity;
 for(let i=0;i<positions.length;i+=3){
  const a=width*positions[i],b=width*positions[i+2];
  const h=drawnHeight(x+c*a+s*b,z-s*a+c*b);
  if(h===undefined)return y;
  clearance=Math.min(clearance,y+height*positions[i+1]-h);
  if(clearance<=airLimit)return y;
 }
 const overlap=Math.min(.44,Math.max(.06,height*.19));
 return y-clearance-overlap;
}

// Keep the actual walk ribbon, its shoulders and the nearby parking lane clear.
export function rockClearance(x,z,radius,path=lakeWalk()) {
 if(Math.abs(x-roadX(z))<7+radius*1.45)return false;
 return path.every(p=>Math.hypot(x-p.x,z-p.z)>.99+radius*1.38);
}
export function coastalStones(path=lakeWalk()) {
 const end=path.at(-1), stones=[], rng=seedRand(240768);
 const add=(x,z,r,stretch,turn,tint)=>{
  const y=terrain(x,z);
  if(y<WATER-.65||!rockClearance(x,z,r,path))return;
  stones.push([x,y,z,r,turn,r*stretch,tint]);
 };
 for(const [x,z,s,h,r] of [[-2.8,-5.5,1.31,.79,.12],[-.4,-7.2,1.63,.75,.23],[1.5,6.7,1.31,.7,.43],
  [5.8,6.5,1.78,.68,.12],[4.8,-9.8,1.18,.92,2.49],[13,13,1.25,.71,-.32],[19,-10,.83,.72,.49]]){
  add(end.x+x,end.z+z,s,h,r,.97);
 }
 // Sorted, patchy gravel, replacing uniform scattering right on the trail.
 for(let i=0;i<140;i++){
  const flip=i%2===0?-1:1, cluster=i%4<2?-4:12;
  const x=end.x+cluster+(rng()-.5)*28,z=end.z+flip*(3.2+rng()**1.7*21);
  const r=.10+rng()**2.7*.61;
  add(x,z,r,.58+.44*rng(),rng()*Math.PI*2,.72+.35*rng());
 }
 return stones;
}

// Two roadside erratics were oversized in the descent composition. Keep
// both on their existing sites; face the fracture obliquely to the road
// and reduce the exposed height. The rest of the field stays fully procedural.
const descentErratics=[
 {x:-496.56,z:302.76,width:.72,height:.59,turn:.58,light:1.55},
 {x:-443.76,z:224.43,width:.83,height:.74,turn:-.47,light:1.42},
];
export function shapeDescentErratic(rock){
 const dressing=descentErratics.find(p=>Math.abs(p.x-rock[0])<.02&&Math.abs(p.z-rock[2])<.02);
 if(!dressing)return rock;
 const [x,y,z,r,turn,h,tint]=rock;
 return [x,y,z,r*dressing.width,turn+dressing.turn,h*dressing.height,Math.min(1.32,tint*dressing.light)];
}
