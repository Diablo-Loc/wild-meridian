import * as T from './vendor/three.module.min.js';
import {fb,headwallGully,noise,smooth} from './world.mjs';
import {scarpInfluence,surveyHeight,headwallSurveyEnabled} from './headwall-feature.mjs';

const scree=new T.Color(0x838369),stone=new T.Color(0xa69179);
const exposed=new T.Color(0xcab194),darkSeam=new T.Color(0x625649);
const moss=new T.Color(0x68734c);
const worn=new T.Color(),talus=new T.Color();
const dampSlot=new T.Color(0x655e56),lightShoulder=new T.Color(0xc5b49d);
const paleBedrock=new T.Color(0xb9b6ae),freshRubble=new T.Color(0xa29e8d),jointRock=new T.Color(0x716f64),weatheredCap=new T.Color(0x929184),lichen=new T.Color(0x7b8069),measuredStone=new T.Color();
export function gullySurface(x,y,z,slope){
 const incision=headwallGully(x,z);
 const face=smooth(115,198,y)*smooth(.37,1.10,slope);
 const joint=fb(x/82+z/180,z/54+9);
 const slot=smooth(.11,.69,incision)*face*(.68+.32*joint);
 const rim=smooth(.025,.17,incision)*(1-smooth(.21,.51,incision))*face;
 return {slot,rim};
}

// Geological color in world space: bands tilt along the headwall and bend
// where face gullies interrupt them. This is vertex albedo only;
// it never moves the skyline or changes the route.
export function limestoneBands(x,y,z,slope){
 const xz=fb(x/260+7,z/185-5),bend=46*(xz-.5)+12*(noise(x/113,z/92)-.5);
 const bed=y+.085*z-.092*x+bend;
 const layer=bed/113+.14*Math.sin((z+x*.35)/168);
 const frac=layer-Math.floor(layer);
 const cap=smooth(.19,.39,frac)*(1-smooth(.70,.96,frac));
 const shale=1-smooth(.045,.22,Math.min(frac,1-frac));
 const apron=smooth(.28,1.22,slope);
 const face=smooth(72,195,y)*(1-smooth(635,840,y));
 const joints=smooth(.16,.48,Math.abs(Math.sin(z*.019+x*.016+bed*.011+xz*2.3)));
 return {cap,shale,apron,face,joints,xz};
}

export function applyHeadwallAlbedo(base,x,y,z,slope,weight,erodedHeadwall=true){
 if(weight<=0)return base;
 const {cap,shale,apron,face,joints,xz}=limestoneBands(x,y,z,slope);
 worn.copy(stone).lerp(exposed,cap*(.55+.39*joints))
  .lerp(darkSeam,shale*.60*(.48+.52*joints));
 talus.copy(scree).lerp(moss,smooth(.40,.73,xz)*(1-apron*.74));
 worn.lerp(talus,(1-apron*.81)*(.88-.50*face)).multiplyScalar(.88+.22*xz);
 if(erodedHeadwall){
  const {slot,rim}=gullySurface(x,y,z,slope);
  worn.lerp(lightShoulder,rim*.27).lerp(dampSlot,slot*.58);
 }
 // Actual measured gullies and facets, rather than an artificial series of
 // equal horizontal stripes. Shallow beds survive as subtle mineral changes.
 const m=scarpInfluence(x,z)*smooth(145,265,y);
 if(m>0){
  const H=surveyHeight(x,z),concavity=(surveyHeight(x-41,z)+surveyHeight(x+41,z)+surveyHeight(x,z-41)+surveyHeight(x,z+41))*.25-H;
  const patch=fb(x/92+7,z/64-3),crag=smooth(.64,1.64,slope);
  const ravine=smooth(7,32,concavity)*smooth(.48,1.36,slope);
  measuredStone.copy(freshRubble).lerp(paleBedrock,crag*.82+.16*patch)
   .lerp(weatheredCap,(1-crag)*smooth(.1,.6,patch)*.43)
   .lerp(lichen,(1-crag)*smooth(.52,.76,patch)*.33)
   .lerp(jointRock,ravine*.56);
  measuredStone.multiplyScalar(.91+.16*patch+.045*cap-.065*shale);
  worn.lerp(measuredStone,m);
 }
 return base.lerp(worn,headwallSurveyEnabled?Math.min(.95,weight*(1.20+.42*apron)+m*.18):Math.min(.92,weight*(1.20+.42*apron)));
}
