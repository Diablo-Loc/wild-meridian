import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ambienceLoop,ambientTargets,createAmbience} from '../dist/ambience.mjs';

test('shore water fades out outside the focal area; wind increases with speed',()=>{
 const shore=ambientTargets(0,0),trail=ambientTargets(32,0),road=ambientTargets(200,0);
 assert.ok(shore.water>trail.water&&trail.water>road.water);
 assert.equal(road.water,0);
 assert.ok(ambientTargets(200,25).wind>road.wind);
 assert.deepEqual(ambientTargets(200,200),ambientTargets(200,28));
});
test('original sounds are deterministic, distinct, bounded and loop with no sample jump',()=>{
 const wind=ambienceLoop(4000,8,false),repeated=ambienceLoop(4000,8,false),water=ambienceLoop(4000,8,true);
 assert.equal(wind.length,48000);
 assert.deepEqual(wind,repeated);
 assert.notDeepEqual(wind,water);
 for(const samples of [wind,water]){
  assert.equal(Math.abs(samples[0]),0);
  assert.equal(Math.abs(samples.at(-1)),0);
  assert.ok(samples.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
  assert.ok(Math.sqrt(samples.reduce((s,x)=>s+x*x,0)/samples.length)>.02);
 }
});
function fakeContext(){
 const param=()=>({value:0,setTargetAtTime(x){this.value=x;}});
 return {
  state:'suspended',currentTime:0,destination:{},calls:[],
  createGain(){return {gain:param(),connect(){}};},
  createBufferSource(){return {connect(){},start(){assert.ok(this.buffer.filled);}};},
  createBuffer(){return {copyToChannel(){this.filled=true;}};},
  createBiquadFilter(){return {frequency:param(),Q:param(),connect(){}};},
  async resume(){this.calls.push('resume');this.state='running';},
  async suspend(){this.calls.push('suspend');this.state='suspended';},
  async close(){this.calls.push('close');}
 };
}
test('audio is lazy, mutes on hidden and suspends without recreation',async()=>{
 let creates=0;
 const ctx=fakeContext(),states=[];
 const audio=createAmbience({contextFactory:()=>{creates++;return ctx;},notify:x=>states.push(x)});
 audio.update(0,0,100);
 assert.equal(creates,0);
 audio.toggle();
 assert.equal(creates,1);
 audio.visibility(false);audio.visibility(true);audio.toggle();
 assert.equal(audio.status(),'off');
 await new Promise(r=>setTimeout(r,220));
 assert.deepEqual(ctx.calls,['resume','suspend','resume','suspend']);
 assert.deepEqual(states,['starting','paused','starting','off']);
 audio.toggle();
 assert.equal(creates,1);
 audio.toggle();audio.visibility(false);
});
test('missing device or context fails only the optional ambience',async()=>{
 const audio=createAmbience({contextFactory:()=>{throw Error('no audio');}});
 assert.doesNotThrow(()=>audio.toggle());
 assert.equal(audio.status(),'unavailable');
 const ctx=fakeContext();
 ctx.resume=async()=>{throw Error('not allowed');};
 const failure=createAmbience({contextFactory:()=>ctx});
 failure.toggle();
 await new Promise(r=>setImmediate(r));
 assert.equal(failure.status(),'retry');
 assert.deepEqual(ctx.calls,['close']);
});

test('stalled native resume does not report active, and another gesture can retry',async()=>{
 const stalled=fakeContext();
 let late;
 stalled.resume=()=>new Promise(resolve=>{late=resolve;});
 const working=fakeContext(),states=[];
 let calls=0;
 const audio=createAmbience({contextFactory:()=>calls++?working:stalled,notify:s=>states.push(s),resumeTimeout:18});
 audio.toggle();
 assert.equal(audio.status(),'starting');
 await new Promise(r=>setTimeout(r,45));
 assert.equal(audio.status(),'retry');
 assert.deepEqual(stalled.calls,['close']);
 audio.toggle();
 await new Promise(r=>setImmediate(r));
 assert.equal(audio.status(),'on');
 late();
 await new Promise(r=>setImmediate(r));
 assert.equal(audio.status(),'on');
 assert.deepEqual(states,['starting','retry','starting','on']);
 audio.visibility(false);
 assert.equal(audio.status(),'paused');
});
