// Terrain in metres; up is Y and geographic north is -Z.
export const HALF=2300, WATER=19, START_Z=635;
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,t)=>{t=clamp((t-a)/(b-a),0,1);return t*t*(3-2*t)};
export function seedRand(i=1486){return()=>{i|=0;i=i+0x6D2B79F5|0;let t=Math.imul(i^i>>>15,1|i);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(i,j){let h=Math.imul(i,374761393)+Math.imul(j,668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
export function noise(x,z){let i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;u*=u*(3-2*u);v*=v*(3-2*v);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)}
export function fb(x,z){return noise(x,z)*.54+noise(x*2.08+13,z*2.08)*.26+noise(x*4.2,z*4.2-4)*.13+noise(x*8.6,z*8.6+11)*.07}
export function roadX(z){return -412+105*Math.sin(z/410)+65*Math.sin(z/770+1.2)+44*Math.sin(z/182-.6)}
export function basin(x,z){return Math.hypot((x-385)/625,(z+40)/1015)}
function natural(x,z){let n=fb(x/215+40,z/215-20), b=basin(x,z)+.12*(fb(x/340,z/340)-.52),rim=smooth(.76,1.58,b),back=Math.max(smooth(900,1900,Math.abs(x)),smooth(1050,2100,Math.abs(z)));
 let h= 1+rim*(37+79*n)+back*(40+175*n)+9*n;
 // two exposed granite crags break the eastern shoreline.
 for(const [cx,cz,r,peak] of [[650,-670,215,117],[800,500,185,87],[1540,-70,490,365],[-1090,110,380,265]]){let d=Math.hypot((x-cx)/r,(z-cz)/(r*1.4));h+=Math.max(0,1-d)**1.65*peak}
 return h}
const STEP=24,roadN=Math.ceil((2*HALF+480)/STEP)+2,roadFloor=Array.from({length:roadN},(_,i)=>{let z=-HALF-240+i*STEP;let a=0;for(let o=-80;o<=80;o+=20)a+=natural(roadX(z+o),z+o);return Math.max(WATER+6,a/9+.7)});
for(let i=1;i<roadN;i++)roadFloor[i]=Math.min(roadFloor[i],roadFloor[i-1]+STEP*.215);
for(let i=roadN-2;i>=0;i--)roadFloor[i]=Math.min(roadFloor[i],roadFloor[i+1]+STEP*.215);
export function roadHeight(z){let n=clamp((z+HALF+240)/STEP,0,roadN-1.001),i=Math.floor(n);return mix(roadFloor[i],roadFloor[i+1],n-i)}
export function terrain(x,z){let rx=roadX(z),d=Math.abs(x-rx);if(d<=7)return roadHeight(z);let raw=natural(x,z);if(d>83)return raw;return mix(roadHeight(z),raw,smooth(7,83,d))}
export const stops=[
 {name:"Đèo Gió",kind:"ĐIỂM XUẤT PHÁT",z:START_Z,look:.49,note:"Con đèo mở ra mặt hồ. Một chiếc xe đang đợi bên lề."},
 {name:"Bến Sương",kind:"BỜ HỒ",z:-85,look:1.1,note:"Gió tạt qua mặt nước, bờ đá hiện lên trong màn sương."},
 {name:"Rừng Vân Sam",kind:"RỪNG CAO",z:-930,look:.12,note:"Những tán vân sam đứng dày ở chân sườn núi."},
 {name:"Cửa Bắc",kind:"ĐÈO CAO",z:-1810,look:0,note:"Đêm quang, dải Ngân Hà vắt ngang đường đèo."}];
export const spawn=(i=0)=>({x:roadX(stops[i].z)-2,z:stops[i].z,yaw:stops[i].look});
export const canEnter=(p,c)=>Math.hypot(p.x-c.x,p.z-c.z)<8;
export function drive(speed,gas,brake,dt,offroad=false){let desired=gas>0?(offroad?11:32):gas<0?-7:0,accel=brake?19:gas?6.7:2.6;let diff=(brake?0:desired)-speed;return speed+Math.sign(diff)*Math.min(Math.abs(diff),accel*dt)}
export const opposite=(code,a,b)=>Number(code.has(a))-Number(code.has(b));
export const times=[{name:"Bình minh",hour:6.3},{name:"Ban ngày",hour:11.5},{name:"Hoàng hôn",hour:17.45},{name:"Ngân Hà",hour:23}];
