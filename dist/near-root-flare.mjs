// Near-only spruce stem: a continuous, tapered collar whose irregular root
// buttresses merge into the soil instead of ending in exposed pointed tubes.
import {seedRand} from './world.mjs';
const sides=12,TAU=2*Math.PI;
export function nearRootFlare(seed=72,mature=false){
 const random=seedRand(seed^0x43d7fe19),phase=random()*TAU;
 const lobes=Array.from({length:5},(_,j)=>({angle:phase+j*TAU/5+(random()-.5)*.42,reach:.012+random()*.013}));
 const rings=[[-.078,.022,1],[-.024,.025,1],[.003,.023,.72],[.033,.021,.28],[.105,.019,.035],[.34,.012,0],[.71,.006,0],[1.01,.0009,0]];
 const barkScale=mature?1.1:1;
 const points=rings.map(([y,base,flare])=>Array.from({length:sides},(_,i)=>{
  const a=phase+i*TAU/sides;
  const root=lobes.reduce((sum,l)=>sum+l.reach*Math.max(0,Math.cos(a-l.angle))**18,0);
  const r=(base*(1+.095*Math.sin(a*3+phase)+.055*Math.sin(a*5-phase))+root*flare)*barkScale;
  // The outer root collar remains buried even on inclined terrain.
  const driftX=.005*Math.sin(y*4.5),driftZ=.004*Math.sin(y*6.2);
  return [driftX+r*Math.cos(a),y,driftZ-r*Math.sin(a)];
 }));
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const normals=points.map((ring,j)=>ring.map((p,i)=>{
  const tangent=sub(ring[(i+1)%sides],ring[(i+sides-1)%sides]);
  const up=sub(points[Math.min(j+1,rings.length-1)][i],points[Math.max(j-1,0)][i]);
  const n=cross(tangent,up),len=Math.hypot(...n);
  return n.map(v=>v/len);
 }));
 const position=[],uv=[],normal=[];
 const vertex=(j,i)=>{
  position.push(...points[j][i%sides]);normal.push(...normals[j][i%sides]);
  // Longitudinal bark grain follows the stem without restarting at each ring.
  uv.push(i/sides,(rings[j][0]+.078)*9);
 };
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
  vertex(j,i);vertex(j,i+1);vertex(j+1,i);
  vertex(j,i+1);vertex(j+1,i+1);vertex(j+1,i);
 }
 return {position,uv,normal};
}
