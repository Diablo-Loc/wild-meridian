import test from 'node:test';
import assert from 'node:assert/strict';
import {createFramePacer} from '../dist/frame-pacer.mjs';
import {createAdaptiveResolution} from '../dist/render-quality.mjs';
import {run} from '../tools/frame-pacing-replay.mjs';
for(const cap of [60,30])test('phase-stable '+cap+' cap: regular vsync, jitter and missed callbacks',()=>{
 for(const hz of [60,75,90,120,144,165,240])for(const mode of ['ideal','jitter','drops']){
  const r=run(hz,cap,mode),n=r.candidate,o=r.v49;
  if(mode==='ideal'){
   assert.equal(n.n,20*cap);assert.ok(n.p95<=o.p95+.001);
   assert.ok(n.max<=Math.ceil(hz/cap)*1000/hz+.001);
   if(hz%cap===0)assert.equal(n.max,n.min,'divisible refresh must not introduce alternation');
  }else{
   assert.ok(n.rate>=cap*.94&&n.rate<=cap+.1,[hz,cap,mode,n.rate]);
   assert.ok(n.p95<=o.p95+1.3);assert.ok(n.max<=o.max+1000/hz+1.3);
  }
  assert.ok(n.min>=500/cap-.002);
  const ts=r.times.candidate;for(let i=0;i+cap<ts.length;i+=cap)assert.ok(ts[i+cap]-ts[i]>=1000-1000/hz-2,'no sustained over-budget burst');
 }
});
test('late, duplicate, hidden/reset and switched-cap sequences never catch up a queue',()=>{
 const p=createFramePacer();assert.equal(p.take(0,60),0);assert.equal(p.take(0,60),-1);
 assert.equal(p.take(189,60),189);for(const t of [189.2,192,197,201])assert.equal(p.take(t,60),-1);
 assert.equal(p.take(206,60),17);assert.equal(p.take(224,30),-1);assert.equal(p.take(240,30),34);
 assert.equal(p.take(251,60),-1);assert.equal(p.take(257,60),17);
 p.reset();assert.equal(p.take(100000,60),0);assert.equal(p.take(100003,60),-1);
});
test('Auto recovers after sustained good delivered cadence, not merely fast input callbacks',()=>{
 for(const hz of [60,75,90,120,144,165,240]){
  const q=createAdaptiveResolution('software');q.sample(500);assert.equal(q.scale,.55);
  const r=run(hz,60),ts=r.times.candidate;
  for(let i=1;i<=450;i++)q.sample(ts[i]-ts[i-1]);assert.equal(q.scale,1);
 }
 const q=createAdaptiveResolution('software');q.sample(500);for(let i=0;i<1000;i++)q.sample(31);assert.equal(q.scale,.55);
 for(let i=0;i<3000;i++)q.sample(i%7===0?50:17);assert.equal(q.scale,.55);
 // A probe whose higher pixel workload proves too expensive must back off,
 // not retry every 150 good low-res samples indefinitely.
 let rises=0;for(let i=0;i<4000;i++){const s=q.scale;q.sample(s>.55?50:16);if(q.scale>s)rises++;}
 assert.ok(rises<=4&&rises>=2,rises);
});
