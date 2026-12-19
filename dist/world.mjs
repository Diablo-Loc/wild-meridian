// Terrain in metres; up is Y and geographic north is -Z.
export const HALF=2300, WATER=19, START_Z=635;
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,t)=>{t=clamp((t-a)/(b-a),0,1);return t*t*(3-2*t)};
export function seedRand(i=1486){return()=>{i|=0;i=i+0x6D2B79F5|0;let t=Math.imul(i^i>>>15,1|i);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(i,j){let h=Math.imul(i,374761393)+Math.imul(j,668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
export function noise(x,z){let i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;u*=u*(3-2*u);v*=v*(3-2*v);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)}
export function fb(x,z){return noise(x,z)*.54+noise(x*2.08+13,z*2.08)*.26+noise(x*4.2,z*4.2-4)*.13+noise(x*8.6,z*8.6+11)*.07}
// Hand-shaped route: northern ridge, wooded west shore, then the descent from the south.
const road=[
 [-2540,-583],[-1950,-721],[-1550,-642],[-1090,-563],[-670,-490],
 [-360,-395],[-85,-306],[165,-399],[410,-506],[635,-604],
 [810,-702],[970,-622],[1130,-795],[1410,-958],[1700,-892],[2070,-667],[2540,-515]
];
function slope(i){let a=road[Math.max(0,i-1)],b=road[Math.min(road.length-1,i+1)];return (b[1]-a[1])/(b[0]-a[0])}
export function roadX(z){
 let i=0;while(i<road.length-2&&z>road[i+1][0])i++;
 const [z0,x0]=road[i],[z1,x1]=road[i+1],d=z1-z0,t=clamp((z-z0)/d,0,1);
 return (2*t**3-3*t*t+1)*x0+(t**3-2*t*t+t)*slope(i)*d+(-2*t**3+3*t*t)*x1+(t**3-t*t)*slope(i+1)*d;
}
// Basin carved by an asymmetric glacier: soft low bay, steep northeastern headwall.
export function basin(x,z){
 const u=(x-325)/608,v=(z+120)/928,angle=Math.atan2(v,u);
 return Math.hypot(u+v*.11,v)+.068*Math.sin(3*angle+.6)+.042*Math.sin(6*angle+1.8)+.020*Math.sin(13*angle);
}
const cliffs=[[1120,-420,325,640,510],[1430,-925,390,720,714],[1650,-90,520,880,565],[820,-1260,345,520,420],[-1340,-445,395,740,265],[-1470,890,455,690,295]];
function natural(x,z){
 const b=basin(x,z),n=fb(x/190+37,z/190-11),east=smooth(240,1150,x),ridge=smooth(.78,1.82,b);
 let h=1+12*n+ridge*(41+72*n)+Math.max(smooth(1080,2160,Math.abs(x)),smooth(1110,2070,Math.abs(z)))*(16+225*n);
 for (const [cx,cz,rx,rz,pk] of cliffs){
  const xx=(x-cx)/rx,zz=(z-cz)/rz;
  const d=Math.hypot(xx,zz+.21*xx);
  const face=Math.max(0,1-d)**1.36;
  const grooves=(.84+.22*fb(x/43+z/181,z/130)+.045*Math.sin(x*.10+z*.024));
  h+=pk*face*grooves;
 }
 // The southern approach climbs out of the basin and acquires a readable descent.
 h+=122*smooth(530,1270,z)*smooth(-280,-1000,x)*(.76+.30*n);
 return h;
}
const STEP=24,roadN=Math.ceil((2*HALF+480)/STEP)+2,roadFloor=Array.from({length:roadN},(_,i)=>{let z=-HALF-240+i*STEP;let a=0;for(let o=-80;o<=80;o+=20)a+=natural(roadX(z+o),z+o);return Math.max(WATER+2.1,a/9+.45)});
for(let i=1;i<roadN;i++)roadFloor[i]=Math.min(roadFloor[i],roadFloor[i-1]+STEP*.215);
for(let i=roadN-2;i>=0;i--)roadFloor[i]=Math.min(roadFloor[i],roadFloor[i+1]+STEP*.215);
export function roadHeight(z){let n=clamp((z+HALF+240)/STEP,0,roadN-1.001),i=Math.floor(n);return mix(roadFloor[i],roadFloor[i+1],n-i)}
export function terrain(x,z){let rx=roadX(z),d=Math.abs(x-rx);if(d<=7)return roadHeight(z);let raw=natural(x,z);if(d>83)return raw;return mix(roadHeight(z),raw,smooth(7,83,d))}
export const stops=[
 {name:"Đèo Gió",kind:"ĐIỂM XUẤT PHÁT",z:START_Z,look:.91,note:"Con đèo mở ra mặt hồ. Một chiếc xe đang đợi bên lề."},
 {name:"Bến Sương",kind:"BỜ HỒ",z:-85,look:1.51,note:"Đỗ xe bên đường. Theo lối sỏi tới sàn gỗ sát mép hồ."},
 {name:"Rừng Vân Sam",kind:"RỪNG CAO",z:-930,look:.12,note:"Những tán vân sam đứng dày ở chân sườn núi."},
 {name:"Cửa Bắc",kind:"ĐÈO CAO",z:-1810,look:0,note:"Đêm quang, dải Ngân Hà vắt ngang đường đèo."}];
// A deliberately authored, walkable section from the roadside to the tiny deck.
export const LAKE_WALK_Z=-85;
export function lakeWalk(){
 const z=LAKE_WALK_Z,start=roadX(z)+6.3;
 let shore=start;
 while (shore<500&&terrain(shore,z)>WATER+1.05) shore+=.5;
 const end=Math.max(start+3,shore-.5);
 const xs=Array.from({length:17},(_,i)=>mix(start,end,i/16));
 return xs.map((x,i)=>{const zz=z+Math.sin((i/16)*Math.PI)*2.7;return {x,z:zz,y:terrain(x,zz)}});
}
export const spawn=(i=0)=>({x:roadX(stops[i].z)-2,z:stops[i].z,yaw:stops[i].look});
export const canEnter=(p,c)=>Math.hypot(p.x-c.x,p.z-c.z)<8;
export function drive(speed,gas,brake,dt,offroad=false){let desired=gas>0?(offroad?11:32):gas<0?-7:0,accel=brake?19:gas?6.7:2.6;let diff=(brake?0:desired)-speed;return speed+Math.sign(diff)*Math.min(Math.abs(diff),accel*dt)}
export const opposite=(code,a,b)=>Number(code.has(a))-Number(code.has(b));
export const times=[{name:"Bình minh",hour:6.3},{name:"Ban ngày",hour:11.5},{name:"Hoàng hôn",hour:17.45},{name:"Ngân Hà",hour:23}];
