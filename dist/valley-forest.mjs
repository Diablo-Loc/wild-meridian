import {WATER,roadX,fb,smooth,seedRand} from './world.mjs';

// Below the rocky headwall, irregular continuous stands follow sheltered
// benches on three valley sides. Open meadows and the lake remain open.
export function valleyForestCover(x,y,z,slope=0){
 const d=roadX(z)-x;
 const west=smooth(103,160,d)*(1-smooth(340,460,d))*
   smooth(-940,-790,z)*(1-smooth(330,500,z));
 const north=smooth(-280,-130,x)*(1-smooth(730,870,x))*
   smooth(-1580,-1370,z)*(1-smooth(-1110,-930,z));
 const east=smooth(810,1010,x)*(1-smooth(1200,1320,x))*
   smooth(-1090,-980,z)*(1-smooth(400,590,z));
 const belt=Math.max(west,north,east);
 const patch=fb(x/86+17,z/78-9);
 return belt*smooth(WATER+3,WATER+12,y)*(1-smooth(137,192,y))*
   (1-smooth(.49,.87,slope))*smooth(.28,.64,patch);
}
export function valleyForest(ground,trees=[],rocks=[]){
 const grid=new Map(),unit=8,random=seedRand(887123),result=[];
 const key=(x,z)=>Math.floor(x/unit)+':'+Math.floor(z/unit);
 const insert=(x,z,r)=>{
  const k=key(x,z);if(!grid.has(k))grid.set(k,[]);
  grid.get(k).push([x,z,r]);
 };
 for(const [x,,z,w] of trees)insert(x,z,Math.max(2.3,w*.145));
 for(const [x,,z,w] of rocks)insert(x,z,Math.max(1.2,w*.78));
 function clearance(x,z,r){
  const X=Math.floor(x/unit),Z=Math.floor(z/unit);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
   for(const [a,b,c] of grid.get((X+i)+':'+(Z+j))??[])
    if(Math.hypot(x-a,z-b)<r+c)return false;
  return true;
 }
 // Jittered stratum; density follows the cover rather than uniform dots.
 for(let z0=-1580;z0<590;z0+=12)for(let x0=-1100;x0<1320;x0+=12){
  const x=x0+12*random(),z=z0+12*random();
  if(Math.abs(x-roadX(z))<104)continue;
  const y=ground(x,z),s=Math.hypot(ground(x+4,z)-y,ground(x,z+4)-y)/4;
  const cover=valleyForestCover(x,y,z,s);
  if(cover<.25||random()>cover*.92)continue;
  const age=random(),form=random(),turn=random()*Math.PI*2,tint=random();
  const h=8+age**.72*12+cover*4,w=h*(1.13+form*.39),r=Math.max(2.8,w*.155);
  if(!clearance(x,z,r))continue;
  insert(x,z,r);
  result.push([x,y-.045,z,w,turn,h,.82+tint*.24]);
 }
 return result;
}

// Existing broad scatter may otherwise put trees on exposed limestone cliffs.
// Filter after all seeds have been consumed so accepted plants and rocks
// retain their exact positions. Only the high eastern headwall is affected.
export function exposedHeadwall(x,y,z,slope){
 return x>960&&z>-1510&&z<680&&
  (y>245+35*fb(x/130,z/97)||(y>120&&slope>1.05));
}
