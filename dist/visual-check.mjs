import {lakeWalk,roadX,spawn,times,stops} from './world.mjs';

const names=['drive','roots','shore','dusk','stars','bay-north','bay-east','bay-west','bay-car','west-foot','canopy-dawn','canopy-noon','bay-sign','woodland-road','bay-layby','road-edge','far-valley','pass-forest','pass-feedback','pass-floor-close','west-soil','east-foot','shore-detail','till-runnel','bay-footpath','pass-ground-feedback','cloud-study','pass-293'];
const bayBearings={'bay-north':17,'bay-east':113,'bay-west':264};
export const visualChecks=Object.freeze(names);
const heading=(x,z,tx,tz)=>Math.atan2(tx-x,z-tz);
export function visualCheck(query) {
 const name=new URLSearchParams(query).get('view');
 if(!names.includes(name))return null;
 const path=lakeWalk(),start=path[0],end=path.at(-1);
 let stop,time,x,z,yaw,pitch,hour;
 if(name==='drive'){
  stop=0;time=1;z=385;x=roadX(z)-1.45;yaw=heading(x,z,roadX(z-180),z-180);pitch=-.012;
 }else if(name==='pass-293'){
  stop=0;time=0;hour=6.5;z=635;x=roadX(z)-5.1;yaw=293*Math.PI/180;pitch=-.23;
 }else if(name==='pass-ground-feedback'){
  stop=0;time=0;hour=6+20/60;z=635;x=roadX(z)-5.1;yaw=249*Math.PI/180;pitch=-.72;
 }else if(name==='cloud-study'){
  stop=0;time=0;hour=6+26/60;({x,z}=spawn(stop));yaw=311*Math.PI/180;pitch=.42;
 }else if(name==='pass-feedback'||name==='pass-floor-close'){
  stop=0;time=0;hour=6+26/60;({x,z}=spawn(stop));if(name==='pass-floor-close')x-=5.3;
  yaw=311*Math.PI/180;pitch=name==='pass-floor-close'?-.35:-.24;
 }else if(name==='pass-forest'){
  stop=0;time=1;hour=11.5;z=635;x=roadX(z)-3;yaw=heading(x,z,roadX(585)-52,585);pitch=-.015;
 }else if(name==='far-valley'){
  stop=0;time=1;hour=11.5;z=635;x=roadX(z)-2;yaw=heading(x,z,roadX(-70)-60,-70);pitch=-.07;
 }else if(name==='till-runnel'){
  stop=0;time=1;hour=11.5;z=376;x=roadX(z)+9;yaw=heading(x,z,roadX(366)+20,366);pitch=-.34;
 }else if(name==='bay-footpath'){
  stop=1;time=1;hour=10.3;({x,z}=path[3]);yaw=heading(x,z,path[11].x,path[11].z);pitch=-.33;
 }else if(name==='road-edge'){
  stop=0;time=1;hour=11.5;z=385;x=roadX(z)+3.15;yaw=heading(x,z,roadX(z-45)+5.5,z-45);pitch=-.27;
 }else if(name==='bay-layby'){
  stop=1;time=1;hour=11.5;z=-47.5;x=roadX(z)+2.0;yaw=heading(x,z,roadX(-66)+7.8,-66);pitch=-.14;
 }else if(name==='woodland-road'){
  stop=1;time=1;hour=15.6;z=-266;x=roadX(z)-1.45;yaw=heading(x,z,roadX(z-75),z-75);pitch=-.095;
 }else if(name==='roots'){
  stop=1;time=1;({x,z}=path[5]);yaw=heading(x,z,start.x+6,start.z-8);pitch=-.07;
 }else if(name==='shore-detail'){
  stop=1;time=1;x=end.x+1.7;z=end.z+5.5;yaw=1.51;pitch=-.37;
 }else if(name==='shore'||name==='dusk'){
  stop=1;time=name==='shore'?1:2;x=end.x-2.75;z=end.z-.52;yaw=1.51;pitch=-.04;
 }else if(name==='canopy-dawn'||name==='canopy-noon'){
  const dawn=name==='canopy-dawn';
  stop=1;time=dawn?0:1;hour=dawn?6.35:11.5;
  x=dawn?-275:-300;z=dawn?-87:-107;yaw=dawn?Math.PI:Math.PI/2;pitch=-.19;
 }else if(name==='east-foot'){
  stop=1;time=1;x=1050;z=-720;yaw=96*Math.PI/180;pitch=-.04;
 }else if(name==='west-soil'){
  stop=1;time=1;x=-1380;z=-250;yaw=264*Math.PI/180;pitch=-.43;
 }else if(name==='west-foot'){
  stop=1;time=1;x=-1400;z=-250;yaw=264*Math.PI/180;pitch=-.05;
 }else if(name==='bay-sign'){
  stop=1;time=1;hour=11.5;z=stops[1].z-2.2;x=roadX(z)+3.5;
  const signZ=stops[1].z-8;yaw=heading(x,z,roadX(signZ)+6.7,signZ);pitch=.045;
 }else if(name==='bay-car'){
  stop=1;time=0;const parked=spawn(stop),cz=parked.z+3,cx=roadX(cz)+1;
  x=cx-3.8;z=cz-3.95;yaw=heading(x,z,cx,cz);pitch=-.111;hour=6.35;
 }else if(Object.hasOwn(bayBearings,name)){
  stop=1;time=0;({x,z}=spawn(stop));yaw=bayBearings[name]*Math.PI/180;pitch=.018;hour=6.35;
 }else{
  stop=3;time=3;({x,z}=spawn(stop));yaw=.20;pitch=.34;
 }
 return {name,stop,time,hour:hour??times[time].hour,x,z,yaw,pitch,clock:14};
}
