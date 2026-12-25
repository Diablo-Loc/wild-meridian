import {shapeScarp,createSurveyFooting,scarpInfluence} from './headwall-survey.mjs';
import {westContour} from './west-contour.mjs';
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
// West-facing escarpment profiles along strike: crest X, crest relief, and face width.
const headwallSections=[
 [-1500,1430,0,350],[-1310,1460,220,405],[-1170,1450,460,399],
 [-1040,1410,519,369],[-891,1400,498,350],[-736,1390,485,340],
 [-650,1375,388,300],[-594,1380,427,306],[-484,1415,455,326],
 [-397,1430,467,334],[-311,1458,382,330],[-258,1460,377,330],
 [-181,1480,398,340],[-70,1515,396,343],[90,1553,342,370],
 [170,1575,365,385],[255,1600,314,396],[395,1580,202,415],
 [505,1550,153,392],[680,1520,0,440],
];
const sectionFade=(x)=>smooth(940,1075,x);
const alongStrike=(z)=>smooth(-1500,-1310,z)*(1-smooth(505,680,z));
// The material reads the incision from this same profile, not a second
// independent period; it cannot paint across the adjacent ribs.
const wallGully=(z,u,amp=1)=>amp*Math.pow(.5+.5*Math.sin(z*.045+u*3.8),3)*smooth(.20,.47,u)*(1-smooth(.79,1,u));
export const headwallGully=(x,z)=>headwall(x,z,true);
// Two chutes share a shoulder; broader benches separate them from quieter
// tributaries. Centres and widths change down the slope instead of repeating.
const eastCouloirs=[
 // ridge Z, toe drift, upper width, lower width, depth, left bank, right bank
 [-1112,42,39,76,35,.48,.23],
 [-897,-28,55,96,56,.44,.11],
 [-746,62,27,54,45,.21,.33],
 [-464,34,59,79,20,.38,.08],
 [-177,-57,39,73,35,.34,.23],
 [224,47,28,60,22,.13,.29],
];
function chuteD(u,z,axis,bend,top,toe){
 const down=1-u;
 return (z-axis-bend*down**1.35)/mix(top,toe,down);
}
function authoredGully(u,z){
 let slot=0;
 for(const [axis,bend,top,toe,depth] of eastCouloirs){
  if(Math.abs(z-axis)>toe+Math.abs(bend))continue;
  const d=chuteD(u,z,axis,bend,top,toe);
  slot=Math.max(slot,(1-smooth(.06,.83,Math.abs(d)))*depth/56);
 }
 return slot*smooth(.19,.43,u)*(1-smooth(.79,.971,u));
}
export function eastScarpRelief(u,z){
 const lift=smooth(.17,.43,u)*(1-smooth(.82,.982,u));
 if(lift===0||z<-1280||z>445)return 0;
 let change=0;
 for(const [axis,bend,top,toe,depth,westBank,eastBank] of eastCouloirs){
  if(Math.abs(z-axis)>toe*1.7+Math.abs(bend))continue;
  const d=chuteD(u,z,axis,bend,top,toe);
  const floor=(1-smooth(.06,d<0?.79:.94,Math.abs(d)))*depth;
  const left=(1-smooth(.09,.53,Math.abs(d+.98)))*depth*westBank;
  const right=(1-smooth(.04,.43,Math.abs(d-1.05)))*depth*eastBank;
  const joint=.91+.09*Math.sin(19*u+.013*axis);
  change+=(left+right-floor)*joint;
 }
 // Scree lobe below the larger chute, feathered into the existing apron.
 const fan=(1-smooth(.08,1,Math.abs(z+927+70*(u-.27))/(38+114*(1-u))))*
  smooth(.19,.28,u)*(1-smooth(.30,.54,u));
 return lift*change+10*fan;
}

function headwall(x,z,gullyOnly=false){
 if(x<=940||z<=-1500||z>=680)return 0;
 let i=0;while(z>headwallSections[i+1][0])i++;
 const [z0,x0,h0,w0]=headwallSections[i],[z1,x1,h1,w1]=headwallSections[i+1];
 const t=(z-z0)/(z1-z0),base= mix(x0,x1,t),width=mix(w0,w1,t);
 const crest=base+22*(fb(x/150,z/75)-.5)+12*Math.sin(z*.015);
 const across=(x-crest)/width;
 if(gullyOnly){
  if(across>=0||across<=-.87)return 0;
  const u=1+across;
  const sculpted=smooth(-1250,-1110,z)*(1-smooth(330,440,z));
  return mix(wallGully(z,u),Math.max(wallGully(z,u,.31),authoredGully(u,z)),sculpted);
 }
 const relief=mix(h0,h1,t)+(fb(x/120+4,z/66)-.5)*39*smooth(0,145,mix(h0,h1,t));
 if(across>0){
  const down=1-smooth(0,1.55,across);
  return relief*down*(.83+.17*down);
 }
 // Gentle talus apron, two resistant steps, then a broken upper cap.
 const u=1+across,apron=.31*smooth(0,.64,u);
 const terrace=.32*smooth(.47,.65,u)+.26*smooth(.76,.89,u)+.11*smooth(.93,1,u);
 const sculpted=smooth(-1250,-1110,z)*(1-smooth(330,440,z));
 const ravine=wallGully(z,u,(.09+.10*fb(x/78,z/49))*mix(1,.30,sculpted));
 return relief*(apron+terrace-ravine)+eastScarpRelief(u,z);
}
export function dolomiteColorWeight(x,y,z,slope){
 const east=sectionFade(x)*smooth(-1490,-1260,z)*(1-smooth(415,650,z));
 const seam=(y+z*.045+10*noise(x/160,z/210))/49;
 const pulse=1-smooth(.08,.27,Math.abs(seam-Math.round(seam)));
 return east*smooth(77,157,y)*(.28+.62*smooth(.32,1.32,slope))*
  mix(.70-.30*pulse+.13*fb(x/125,z/91),.83+.12*fb(x/125,z/91),scarpInfluence(x,z));
}
const cliffs=[[1120,-420,325,640,510],[1430,-925,390,720,714],[1650,-90,520,880,565],[820,-1260,345,520,420],[-1340,-445,395,740,265],[-1470,890,455,690,295]];
function natural(x,z){
 const b=basin(x,z),n=fb(x/190+37,z/190-11),east=smooth(240,1150,x),ridge=smooth(.78,1.82,b);
 let h=1+12*n+ridge*(41+72*n)+Math.max(smooth(1080,2160,Math.abs(x)),smooth(1110,2070,Math.abs(z)))*(16+225*n);
 const replacement=sectionFade(x)*alongStrike(z);
 for (let i=0;i<cliffs.length;i++){
  const [cx,cz,rx,rz,pk]=cliffs[i];
  const xx=(x-cx)/rx,zz=(z-cz)/rz;
  const d=Math.hypot(xx,zz+.21*xx);
  const face=Math.max(0,1-d)**1.36;
  const grooves=(.84+.22*fb(x/43+z/181,z/130)+.045*Math.sin(x*.10+z*.024));
  h+=pk*face*grooves*(i<3?1-replacement:1);
 }
 h+=headwall(x,z)*replacement;
 // The southern approach climbs out of the basin and acquires a readable descent.
 h+=122*smooth(530,1270,z)*smooth(-280,-1000,x)*(.76+.30*n);
 return h;
}
const STEP=24,roadN=Math.ceil((2*HALF+480)/STEP)+2,roadFloor=Array.from({length:roadN},(_,i)=>{let z=-HALF-240+i*STEP;let a=0;for(let o=-80;o<=80;o+=20)a+=natural(roadX(z+o),z+o);return Math.max(WATER+2.1,a/9+.45)});
for(let i=1;i<roadN;i++)roadFloor[i]=Math.min(roadFloor[i],roadFloor[i-1]+STEP*.215);
for(let i=roadN-2;i>=0;i--)roadFloor[i]=Math.min(roadFloor[i],roadFloor[i+1]+STEP*.215);
export function roadHeight(z){let n=clamp((z+HALF+240)/STEP,0,roadN-1.001),i=Math.floor(n);return mix(roadFloor[i],roadFloor[i+1],n-i)}
// Retain the immutable original field for deterministic planting decisions.
// The visible ground, cameras and players use surveyed terrain below.
export function legacyTerrain(x,z){let rx=roadX(z),d=Math.abs(x-rx);if(d<=7)return roadHeight(z);let raw=natural(x,z);if(d>83)return raw+westContour(x,z,raw,d);return mix(roadHeight(z),raw,smooth(7,83,d))}
const analyticTerrain=(x,z)=>shapeScarp(x,z,legacyTerrain(x,z));
// Surveyed cliff footing returns the actual ground triangles, not a second
// height surface. The entire original play route lies outside its footprint.
export const terrain=createSurveyFooting(analyticTerrain);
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
