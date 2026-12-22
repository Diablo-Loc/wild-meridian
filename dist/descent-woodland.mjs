import {WATER,roadX,seedRand,fb,smooth} from './world.mjs';

// Ridge-following stands between the pass and the lake. Each footprint
// describes overlapping canopy and gaps, not a row parallel to the road.
const stands=[
 [-1,478,50,29,62,36], [1,417,61,35,65,45],
 [-1,347,73,36,78,53], [-1,274,121,56,79,67],
 [1,264,79,38,56,38], [-1,185,89,39,69,44],
 [-1,77,79,36,48,36], [-1,-134,55,29,47,36],
 [-1,-234,104,48,58,53], [-1,-335,143,51,66,58],
];
export function woodlandCover(x,y,z) {
 if(z<-415||z>555||y<WATER+3.2)return 0;
 const d=x-roadX(z);
 if(Math.abs(d)<18)return 0;
 let cover=0;
 for(const [side,zc,offset,w,l] of stands){
  const s=(z-zc)/l;
  const a=(side*d-offset+Math.sin(s*2.25)*w*.31)/w;
  const dist=Math.hypot(a,s);
  cover=Math.max(cover,(1-smooth(.44,1.14,dist))*(.66+.34*fb(x/19,z/24)));
 }
 return cover;
}
export function descentWoodland(ground,existing=[],rocks=[]){
 const rng=seedRand(4859171), planted=[],grid=new Map(),bins=8;
 const key=(i,j)=>i+':'+j;
 function add(x,z,r){
  const k=key(Math.floor(x/bins),Math.floor(z/bins));
  if(!grid.has(k))grid.set(k,[]);
  grid.get(k).push([x,z,r]);
 }
 function clear(x,z,r){
  const ix=Math.floor(x/bins),iz=Math.floor(z/bins);
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)for(const [X,Z,R] of grid.get(key(ix+i,iz+j))??[])
   if(Math.hypot(x-X,z-Z)<r+R)return false;
  return true;
 }
 for(const [x,,z,h] of existing)if(z>-430&&z<580)add(x,z,Math.max(1.65,h*.145));
 for(const [x,,z,r] of rocks)if(z>-430&&z<580)add(x,z,Math.max(1.1,r*.81));
 for(const [side,zc,d,w,l,max] of stands){
  let count=0;
  for(let k=0;k<max*15&&count<max;k++){
   const theta=rng()*Math.PI*2,r=Math.sqrt(rng()),s=Math.sin(theta)*r;
   const z=zc+s*l,offset=d+Math.cos(theta)*r*w+Math.sin(s*2.25)*w*-.31;
   const x=roadX(z)+side*offset,y=ground(x,z),cover=woodlandCover(x,y,z);
   const age=rng(), form=rng(), rot=rng()*Math.PI*2, light=rng();
   if(!Number.isFinite(y)||cover<.23||Math.abs(offset)<20||y<WATER+3.2)continue;
   if(Math.abs(ground(x+2,z)-y)+Math.abs(ground(x,z+2)-y)>2.6)continue;
   const h=5.3+12.5*age**.67+4.5*cover, width=h*(1.12+.43*form);
   if(!clear(x,z,Math.max(1.8,width*.145)))continue;
   add(x,z,Math.max(1.8,width*.145));
   planted.push([x,y-.055,z,width,rot,h,.77+light*.31]);count++;
  }
 }
 return planted;
}
