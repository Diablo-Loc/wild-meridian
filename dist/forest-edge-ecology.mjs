// Fixed-stem-budget forest succession. World tests/clearances are supplied by the caller.
// The two lobes sample independently rotated pieces of a real Braies crown pattern.
import {surveyedCrownXY as xy} from './forest-edge-traces.mjs';
const TAU=Math.PI*2;
function hash(k){k=Math.imul(k^0x356ea71,0x45d9f3b);k=Math.imul(k^(k>>>16),0x45d9f3b);return ((k^(k>>>16))>>>0)/4294967296;}
const source=Array.from({length:xy.length/2},(_,i)=>({u:xy[2*i],v:xy[2*i+1],i}));
for(const t of source)t.support=source.reduce((n,b)=>n+(t!==b&&Math.hypot(t.u-b.u,t.v-b.v)<29),0);
// Six surveyed crown proxies get a 0.4–1.8 m world-space stem correction.
 // Crown highlights in orthophotos need not sit directly above bole centres.
 // On the established site this avoids all preserved rock, grass and herb roots;
 // independently rechecked by tools/forest-edge-site-proof.mjs.
const rootSeat={18:[-.334,-.4],32:[-.795,-.7],8:[.449,.1],29:[.376,.4],19:[.8,0],36:[1.906,.7]};
function footprint(t,lobe){
 const {u,v}=t;
 // First projection occupies the 114° apron; the second is a recessed flank.
 const [dd,dz]=rootSeat[t.i+193*lobe]??[0,0];
 return lobe===0?[52+(185-u)*.40+.07*(v-120)+dd,620+(v-12)*.37+dz]:
                 [125+(v-12)*.31,630+(u-90)*.42+.04*(v-150)];
}
export function arrangeForestEdge(donors,accept){
 if(!donors.length)return [];
 const planted=[],target=donors.length,limit=Math.round(target*.72);
 // Close tree space is given to connected crown clusters, not to isolated oversize trees.
 // The index predicate rejects real water, road, rock, occluded vistas, steep/slipped bases
 // and root crowding BEFORE committing. No grid/tile runs per frame.
 for(const [lobe,want] of [[0,limit],[1,target]]){
  const ordered=source.slice().sort((a,b)=>hash(a.i+193*lobe)-hash(b.i+193*lobe));
  for(const t of ordered){
   if(planted.length>=want)break;
   const k=t.i+193*lobe, [d,z]=footprint(t,lobe);
   const fringe=t.support<3, young=hash(k+570)<(fringe?.65:.15), subordinate=!young&&(fringe||hash(k+829)<.22);
   const h=young?2.8+3.95*hash(k+113):subordinate?9.5+4.7*hash(k+1309):17.8+7.4*hash(k+83);
   const w=h*(young?1.03+.16*hash(k+507):1.02+.23*hash(k+507));
   const row=accept(d,z,w,h,hash(k+340)*TAU,.88+.14*hash(k+1231));
   if(row)planted.push(row);
  }
 }
 // In heavily obstructed custom ground, keep original budget if surviving donors fit.
 // If they cannot, caller keeps the original entire plan and its obstacle index atomically.
 for(const t of donors){
  if(planted.length>=target)break;
  const row=accept(null,t[2],t[3],t[5],t[4],t[6],t[0]);if(row)planted.push(row);
 }
 return planted.length===target?planted:null;
}
