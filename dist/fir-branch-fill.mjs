import {seedRand} from './world.mjs';
import {needleSprays} from './spruce-needles.mjs';

// Supplemental live boughs between the photographed sapling's sparse tiers.
// Coordinates are in tree heights: stems start near the central trunk;
// branches become shorter, narrower and more uplifted toward the leader.
export function understoryFirAnchors(seed){
 const random=seedRand(seed),stems=[];
 const tiers=[.18,.235,.324,.402,.49,.577,.666,.738,.812,.883];
 for(let i=0;i<tiers.length;i++){
  const y=tiers[i],count=i<6?6:5;
  const phase=random()*Math.PI*2;
  for(let j=0;j<count;j++){
   const angle=phase+j*(Math.PI*2/count)+(random()-.5)*.43;
   // Vary age, orientation and broken/crowded laterals without perfect rings.
   if(i<3&&random()<.14)continue;
   const b=.335*(1-y)**.72*(.75+random()*.37);
   const rootY=y+(random()-.5)*.042;
   const sag=(.035+.043*random())*(1-y);
   const tilt=.012+.026*y;
   const radial=t=>rootY+tilt*Math.sin(t*Math.PI)-sag*t*t;
   const point=(r,h,u)=>[r*Math.cos(angle)-u*Math.sin(angle),h,r*Math.sin(angle)+u*Math.cos(angle)];
   for(const side of [-1,1])for(let k=0;k<4;k++){
    const t=.13+k*.163+(random()-.5)*.065;
    const stem=point(b*t,radial(t),0);
    const reach=Math.min(.23,.13+.10*random());
    const wing=(.24+.14*random())*b*(1-.55*t);
    const top=point(b*(t+reach*.7),radial(t+reach*.7)-.012,side*wing*.64);
    const end=point(b*(t+reach),radial(t+reach)-.014-.018*random()*(1-y),side*wing);
    // Keep gaps between neighboring boughs without erasing the branch frame.
    stems.push({base:stem,elbow:top,end,shade:.82+random()*.32});
   }
   // Two living outer shoots follow the woody primary's length rather than
   // standing upright as a disconnected card.
   for(const side of [-1,1]){
    const t=.60+.10*random(),edge=side*.033*(1-y);
    stems.push({base:point(b*t,radial(t),0),elbow:point(b*.82,radial(.82),edge*.42),
     end:point(b*.99,radial(.99)-.006,edge),shade:1.01+random()*.12});
   }
  }
 }
 return stems;
}
export function fullerFirCrown(seed,scale){
 const g=needleSprays(understoryFirAnchors(seed),seed^0x7ca31bf,{reachScale:1.33,widthScale:1.14,maxReach:.135});
 g.scale(scale,scale,scale);g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}
