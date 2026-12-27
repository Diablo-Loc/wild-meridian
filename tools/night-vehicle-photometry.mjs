// Display-space luminance on the actual native vehicle silhouette. A hidden-car
// reference draw removes only the car, not terrain or scene lighting. The union
// of both silhouettes includes new chrome/glass highlights even if the old
// material was indistinguishable from the road at night.
import assert from 'node:assert/strict';
export function nightVehiclePhotometry(reference,candidate,referenceBackground,candidateBackground){
 const frames=[reference,candidate,referenceBackground,candidateBackground];
 assert.ok(frames.every(b=>b.length===reference.length&&b.length%4===0),'matched RGBA frames required');
 const r=[],c=[];let backdropR=0,backdropC=0;
 const lum=(b,i)=>.2126*b[i]+.7152*b[i+1]+.0722*b[i+2],diff=(a,b,i)=>Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])));
 for(let i=0;i<reference.length;i+=4){
  if(Math.max(diff(reference,referenceBackground,i),diff(candidate,candidateBackground,i))<6)continue;
  r.push(lum(reference,i));c.push(lum(candidate,i));backdropR+=lum(referenceBackground,i);backdropC+=lum(candidateBackground,i);
 }
 assert.ok(r.length>=500,'actual visible vehicle required for night exposure proof');
 const stats=(a,back)=>{const mean=a.reduce((s,x)=>s+x,0)/a.length,p95=a.sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1],backdropMean=back/a.length;return {mean,p95,backdropMean,contrast:mean-backdropMean};};
 return {pixels:r.length,reference:stats(r,backdropR),candidate:stats(c,backdropC)};
}
export function verifyNightVehiclePhotometry(p){
 assert.ok(p.pixels>=500);
 const a=p.reference,b=p.candidate;
 assert.ok([a,b].every(s=>Object.values(s).every(Number.isFinite)),'nonfinite photometry');
 // The previous stale-daylight render more than doubled the mean and tripled
 // P95 in the pass. Preserve modest true night reflections, not a luminous
 // hood. Compare both absolute body brightness and contrast with its local
 // background: atmospheric updates alone cannot justify a day-bright SUV.
 assert.ok(b.mean<=a.mean+Math.max(4,a.mean*.17),'night SUV mean luminance exceeds matched reference: '+JSON.stringify(p));
 assert.ok(b.p95<=a.p95+Math.max(7,a.p95*.18),'night SUV highlight P95 exceeds matched reference: '+JSON.stringify(p));
 assert.ok(b.contrast<=a.contrast+7,'night SUV contrast exceeds matched reference: '+JSON.stringify(p));
}
// This comes from real linked WebGL uniforms; not the JS state used to set them.
export function verifyNightVehicleUniforms(rows,cap){
 assert.ok(rows.length===3,'three linked native SUV material programs required');
 for(const row of rows){
  assert.ok(row.linked&&row.samplers<=cap,'actual SUV shader linked within capacity');
  assert.equal(row.probe.length,4);assert.equal(row.probe[2],0,'night renders day reflection');assert.equal(row.probe[3],0,'night renders noon reflection');
 }
}
