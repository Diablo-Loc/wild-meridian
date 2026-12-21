import {WATER,fb,roadX,seedRand,smooth} from './world.mjs';

const stands=[
 // Offset upslope from the road, down-valley center, reach, depth and design cap.
 [49,-218,22,43,24],[67,-277,31,46,34],[88,-343,35,53,41],
 [44,-351,15,42,22],[106,-419,36,43,33],[39,-232,10,27,14],
];

function gap(d,z){
 // Thin fall-line opening between the nearer and farther crowns.
 return Math.abs(d-(59+(-z-250)*.31))<6.1 && z<-244&&z>-330;
}
export function northCopseCover(x,y,z){
 if(z<-470||z>-170||y<WATER+2.3)return 0;
 const d=roadX(z)-x;
 if(d<26||d>144||gap(d,z))return 0;
 let cover=0;
 for(const [center,zc,w,l] of stands){
  const f=Math.hypot((d-center)/w,(z-zc)/l);
  cover=Math.max(cover,1-smooth(.45,1.18,f));
 }
 return cover*(.57+.43*fb(x/23,z/23));
}

export function northCopse(ground,trees=[],rocks=[]){
 const nearbyTrees=trees.filter(([x,,z])=>z>=-470&&z<=-165&&roadX(z)-x>20&&roadX(z)-x<155);
 const nearbyRocks=rocks.filter(([x,,z,s])=>z>=-470-s&&z<=-163+s&&roadX(z)-x>22-2*s&&roadX(z)-x<145+2*s);
 const random=seedRand(994623),planting=[];
 for(const [center,zc,w,l,limit] of stands){
  let count=0;
  for(let attempt=0;attempt<limit*6&&count<limit;attempt++){
   const a=random()*Math.PI*2,r=Math.sqrt(random());
   const z=zc+Math.sin(a)*r*l,d=center+Math.cos(a)*r*w*(.85+.25*Math.sin(3*a));
   const x=roadX(z)-d,y=ground(x,z),cover=northCopseCover(x,y,z);
   const growth=random(),form=random(),turn=random()*6.283185,tint=.86+random()*.33;
   if(cover<.25||z>-177||d<29||growth*.78>cover+.10)continue;
   if(Math.abs(ground(x+2,z)-y)+Math.abs(ground(x,z+2)-y)>2.3)continue;
   if(nearbyTrees.some(([tx,,tz])=>Math.hypot(x-tx,z-tz)<4.6)||
      planting.some(([tx,,tz])=>Math.hypot(x-tx,z-tz)<5.2)||
      nearbyRocks.some(([rx,,rz,s])=>Math.hypot(x-rx,z-rz)<Math.max(2.0,s*.76)))continue;
   const h=6+12*form**.72+2.8*cover, breadth=h*(1.32+.39*growth);
   planting.push([x,y-.06,z,breadth,turn,h,tint]);count++;
  }
 }
 return planting;
}
