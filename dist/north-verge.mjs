import * as T from './vendor/three.module.min.js';
import {WATER,fb,roadX,smooth,seedRand,terrain} from './world.mjs';

// Keep an open view of the lake, a thin gravel margin, and a soft outer edge.
export function northVergeWeight(x,y,z){
 const d=Math.abs(x-roadX(z));
 if(z>=-89||z<=-234||d<6.2||d>96||y<WATER+.42)return 0;
 const fringe=smooth(6.2,10,d)*(1-smooth(63,96,d));
 return fringe*smooth(-234,-182,z)*(1-smooth(-102,-89,z))*smooth(WATER+.42,WATER+1.28,y);
}
export function gradeNorthVerge(color,x,y,z,green,straw){
 const w=northVergeWeight(x,y,z);
 if(!w)return;
 const patch=fb(x/14+13,z/14);
 color.lerp(green,w*(.34+.4*patch)).lerp(straw,w*smooth(.47,.73,patch)*.52);
}

export function northVerge(ground,rocks=[],trees=[]){
 const random=seedRand(719061),grass=[],ferns=[],taken=new Set();
 const localTrees=trees.filter(([x,,z])=>z>=-237&&z<=-86&&Math.abs(x-roadX(z))<99);
 const localRocks=rocks.filter(([x,,z,r])=>z>=-235-r&&z<=-88+r&&Math.abs(x-roadX(z))<98+2*r);
 // West: contiguous meadow pockets and open gravel. East: shaded fern patches
 // around the grove, leaving the gravel crossing and viewing deck unplanted.
 const patches=[
  [-10,-99,2.6,5.2,30,0],[-10,-111,3.4,8,34,0],[-15,-122,5,8,38,0],[-20,-105,5,6,26,0],
  [-24,-146,9,11,47,0],[-35,-164,11,10,54,0],[-48,-131,10,11,41,0],
  [-52,-176,13,12,50,0],[-40,-194,9,11,33,0],[-12,-169,3.5,10,26,0],
  [11,-101,2.4,4.1,15,1],[10,-108,2.1,4.5,15,1],[15,-116,3.2,5,24,1],[12,-131,3.5,7,20,1],
  [23,-148,5.5,8,26,1],[12,-157,4,7,22,0],[30,-177,8,9,33,0]
 ];
 for(const [offset,center,w,l,tries,fern] of patches)for(let i=0;i<tries;i++){
  const a=random()*Math.PI*2,r=Math.sqrt(random()),z=center+r*Math.sin(a)*l;
  const x=roadX(z)+offset+r*Math.cos(a)*w,y=ground(x,z);
  const size=.7+random()*.72,yScale=.68+random()*.82,turn=random()*Math.PI*2,tint=.83+random()*.36;
  if(northVergeWeight(x,y,z)<.20||Math.abs(x-roadX(z))<7.4||
     Math.abs(ground(x+.8,z)-y)+Math.abs(ground(x,z+.8)-y)>.44)continue;
  if(localRocks.some(([rx,,rz,rs])=>Math.abs(rx-x)<rs+.42&&Math.hypot(rx-x,rz-z)<rs*.92+.42))continue;
  if(localTrees.some(([tx,,tz])=>Math.abs(tx-x)<.78&&Math.hypot(tx-x,tz-z)<.78))continue;
  const key=Math.floor(x/(fern ? .83 : .49))+':'+Math.floor(z/(fern ? .83 : .49))+':'+fern;
  if(taken.has(key))continue;
  if(fern&&ferns.length>=48)continue;
  taken.add(key);
  (fern?ferns:grass).push([x,y-.022,z,fern?size*1.38:size*1.16,turn,fern?yScale*1.36:yScale*1.22,tint]);
 }
 return {grass,ferns};
}

// Original deciduous fern geometry: five upright arching fronds, with
// opposing tapered pinnae. Pale ribs and cool leaf tips provide relief.
export function fernGeometry(){
 const random=seedRand(39134),p=[],c=[];
 const low=new T.Color(0x4e6541),top=new T.Color(0x88934d),tip=new T.Color(0xa0a562);
 const emit=(a,b,d,col)=>{p.push(...a,...b,...d);for(let i=0;i<3;i++)c.push(col.r,col.g,col.b)};
 for(let f=0;f<5;f++){
  const angle=f*2.39996+.37*random(),dx=Math.cos(angle),dz=Math.sin(angle);
  const len=.35+random()*.31,height=.29+random()*.28;
  const point=(t,side=0,dy=0)=>[dx*len*t-dz*side,height*(1.72*t-.84*t*t)+dy,dz*len*t+dx*side];
  for(let i=0;i<7;i++){
   const t=.14+i*.111,n=t+.104,breadth=(.08+.027*random())*Math.sin(Math.PI*(t*.91+.04));
   const col=low.clone().lerp(top,t*.83+random()*.16),lite=col.clone().lerp(tip,.22);
   for(const side of [-1,1]){
    const a=point(t,side*.004),b=point(t+.073,side*breadth,.009),d=point(t+.093,side*.007),e=point(t+.046,side*breadth*.46,.022);
    emit(a,b,e,col);emit(e,b,d,lite);
   }
   emit(point(t-.012,-.003),point(t-.012,.003),point(n,.002),tip);
  }
  emit(point(.833,-.027),point(.833,.027),point(1,0),top);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 g.computeVertexNormals();return g;
}
