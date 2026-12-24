// A slow render must not slow the walking/driving simulation to a crawl.
// Keep each physical step within the original 90 ms bound; cap catch-up to
// 600 ms so a stalled GPU or a restored tab cannot cause an unbounded jump.
export function simulationElapsed(seconds){return Number.isFinite(seconds)?Math.max(0,Math.min(.6,seconds)):0;}
export function advanceSimulation(seconds,step){
 const elapsed=simulationElapsed(seconds);if(!elapsed)return 0;
 const n=Math.ceil(elapsed/.09),dt=elapsed/n;for(let i=0;i<n;i++)step(dt);return elapsed;
}
