// Keep phase with the target timeline, rather than restarting the budget at
// each (already refresh-quantized) callback. Never replay missing renders.
export function createFramePacer(){
 let last=-Infinity,due=0,period=0;
 return {reset(){last=-Infinity;due=period=0;},take(ts,cap){
  if(!Number.isFinite(ts)||ts<=last)return -1;
  const step=1000/cap;
  if(step!==period){period=step;due=last+step;}
  // Small allowance for browser timestamp rounding/jitter. Half a budget
  // of minimum spacing keeps a late callback from causing a tiny doublet.
  if(ts+1.1<due||ts-last<step*.5-1e-6)return -1;
  const elapsed=last===-Infinity?0:ts-last;
  // If a whole extra deadline passed, the old phase has no useful work
  // left. Start afresh; the simulation still receives actual elapsed time.
  due=ts+1.1>=due+step?ts+step:due+step;
  last=ts;return elapsed;
 }};
}
