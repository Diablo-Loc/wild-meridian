import {WATER,fb,roadX,seedRand,smooth,terrain} from './world.mjs';

// The watershed above the lake has dry convex benches and damp runoff
// pockets. Grade those as separate materials, not dark blobs on flat grass.
// Blend out before the shore, trail, verge, and broader west basin.
export function descentMeadowWeights(x,y,z,slope){
 if(z<=48||z>=470||y<=WATER+4||y>=116)return null;
 const off=x-roadX(z),d=Math.abs(off);
 const width=off<0?198:122;
 if(d<=8||d>=width)return null;
 const strength=smooth(48,160,z)*(1-smooth(410,470,z))
  *smooth(8,19,d)*(1-smooth(width*.67,width,d))
  *smooth(WATER+4,WATER+13,y)*(1-smooth(94,116,y));
 if(strength<.001)return null;
 const h=.25*(terrain(x-21,z)+terrain(x+21,z)+terrain(x,z-21)+terrain(x,z+21));
 const contour=smooth(-1,2,h-y);
 const medium=fb(x/41+19,(z+.51*x)/56-17);
 const small=fb(x/17-11,(z-.28*x)/24+7);
 const runoff=smooth(.42,.72,.57*medium+.43*contour);
 const dry=smooth(.38,.73,.64*(1-medium)+.36*small)*(1-runoff);
 const scree=dry*smooth(.24,.60,slope)*smooth(.43,.72,small);
 return {strength,runoff,dry,scree};
}
export function gradeDescentMeadow(base,w,meadow,wet,dry,scree,acc){
 if(!w)return;
 acc.copy(meadow).lerp(wet,w.runoff*.85).lerp(dry,w.dry*.85).lerp(scree,w.scree*.62);
 base.lerp(acc,w.strength*.77);
}

// The first two braking bends frame the lake. Give their shoulders small
// discontinuous groups of tussocks, with openings where gravel is visible.
// Use the existing roadside instance batch and the triangles actually drawn.
export function descentTussocks(ground,rocks=[]){
 const random=seedRand(354201),out=[],taken=new Set();
 const patches=[[-12,376,3,5],[-21,365,6,7],[11,370,3,5],[16,353,4,7],
  [-10,348,2.5,5],[-29,337,6,6],[13,323,4,6],[-17,307,5,7],
  [-38,318,10,7],[18,284,5,5],[-11,264,3,7]];
 const local=rocks.filter(([x,,z,r])=>z>250-r&&z<390+r&&Math.abs(x-roadX(z))<58+r);
 for(const [off,center,w,l] of patches)for(let i=0;i<22;i++){
  const a=random()*Math.PI*2,d=Math.sqrt(random()),z=center+d*Math.sin(a)*l,x=roadX(z)+off+d*Math.cos(a)*w;
  const y=ground(x,z),dx=ground(x+.7,z)-y,dz=ground(x,z+.7)-y;
  if(!Number.isFinite(dx+dz)||y<WATER+3||Math.abs(x-roadX(z))<8.4||Math.hypot(dx,dz)>.36)continue;
  if(local.some(([rx,,rz,r])=>Math.hypot(rx-x,rz-z)<r+.65))continue;
  const key=Math.floor(x/.62)+':'+Math.floor(z/.62);
  if(taken.has(key))continue;taken.add(key);
  const breadth=1.3+random()*.9,height=1.12+random()*.72,turn=random()*Math.PI*2,tint=1.03+random()*.20;
  out.push([x,y-.035,z,breadth,turn,height,tint]);
 }
 return out;
}
