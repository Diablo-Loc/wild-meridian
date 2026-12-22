import {WATER,roadX,seedRand,fb,smooth} from './world.mjs';

// Natural-looking uneven stands on the western shoulder of Đèo Gió and
// one outer eastern hillside. The road and main lake sightline stay open.
const stands=Object.freeze([
 Object.freeze({side:-1,z:615,offset:54,width:33,length:45,cap:33}),
 Object.freeze({side:-1,z:556,offset:68,width:34,length:36,cap:28}),
 Object.freeze({side:-1,z:505,offset:108,width:39,length:41,cap:19}),
 Object.freeze({side:1,z:555,offset:177,width:32,length:38,cap:18})
]);
export function passGroveCover(x,y,z,slope=0){
 if(z<448||z>666||y<WATER+3||slope>.94)return 0;
 const d=x-roadX(z);
 if(d>0&&d<143||d<0&&d>-20)return 0;
 let t=0;
 for(const a of stands){
  const along=(z-a.z)/a.length;
  const across=(a.side*d-a.offset+Math.sin(along*2.4)*a.width*.22)/a.width;
  const ellipse=Math.hypot(across,along);
  t=Math.max(t,(1-smooth(.40,1.08,ellipse))*(.66+.34*fb(x/13,z/15)));
 }
 return t*(1-smooth(.40,.94,slope));
}
export function plantPassGrove(surface,existing=[],rocks=[]){
 const r=seedRand(5761482),trees=[],bins=new Map(),size=8;
 const key=(a,b)=>a+':'+b;
 function occupy(x,z,radius){
  for(let j=Math.floor((z-radius)/size);j<=Math.floor((z+radius)/size);j++)
   for(let i=Math.floor((x-radius)/size);i<=Math.floor((x+radius)/size);i++){
    const k=key(i,j);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,radius]);
   }
 }
 function clear(x,z,radius){
  for(let j=Math.floor((z-radius)/size);j<=Math.floor((z+radius)/size);j++)
   for(let i=Math.floor((x-radius)/size);i<=Math.floor((x+radius)/size);i++)
    for(const [a,b,w] of bins.get(key(i,j))??[])
     if(Math.hypot(x-a,z-b)<radius+w)return false;
  return true;
 }
 for(const [x,,z,h] of existing)if(z>430&&z<685)occupy(x,z,Math.max(1.55,h*.16));
 for(const [x,,z,w] of rocks)if(z>430-w&&z<685+w)occupy(x,z,Math.max(.85,w*.92));
 for(const a of stands){
  let count=0;
  for(let n=0;n<a.cap*28&&count<a.cap;n++){
   const angle=r()*Math.PI*2,len=Math.sqrt(r()),along=Math.sin(angle)*len;
   const z=a.z+along*a.length,d=a.side*(a.offset+Math.cos(angle)*len*a.width-Math.sin(along*2.4)*a.width*.22);
   const x=roadX(z)+d,y=surface(x,z);
   const age=r(),form=r(),rotation=r()*Math.PI*2,tint=r();
   if(!Number.isFinite(y)||y<WATER+3||d>0&&d<145||d<0&&d>-24)continue;
   const slope=Math.hypot(surface(x+1.5,z)-y,surface(x,z+1.5)-y)/1.5;
   const cover=passGroveCover(x,y,z,slope);
   if(!(cover>.25)||slope>.75)continue;
   const h=5.8+11.2*age**.69+1.5*cover,width=h*(1.08+.27*form);
   const radius=Math.max(1.65,width*.16);
   if(!clear(x,z,radius))continue;
   occupy(x,z,radius);
   trees.push([x,y-.04,z,width,rotation,h,.79+.29*tint]);count++;
  }
 }
 return trees;
}
