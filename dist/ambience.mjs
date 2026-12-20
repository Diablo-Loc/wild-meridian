// Original procedural ambience. No recording, network request, or audio before opt-in.
const unit=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const y=unit(x);return y*y*(3-2*y);};
export function ambientTargets(distance,speed) {
 const near=1-ease((distance-10)/52);
 const motion=unit(Math.abs(speed)/28);
 return {wind:.17+.10*(1-near)+.09*motion,water:.25*near};
}
export function ambienceLoop(sampleRate=24000,seed=1,water=false) {
 const length=Math.round(sampleRate*12),samples=new Float32Array(length);
 let state=seed>>>0,slow=0,fast=0;
 for(let i=0;i<length;i++){
  state=(Math.imul(1664525,state)+1013904223)>>>0;
  const noise=state/2147483648-1,x=2*Math.PI*i/length;
  slow+=(noise-slow)*.009;
  fast+=(noise-fast)*(water ? .18:.076);
  const swell=water?.52+.27*Math.sin(7*x+.35*Math.sin(3*x))+.14*Math.cos(11*x):.68+.17*Math.sin(3*x)+.11*Math.cos(5*x);
  const seam=ease(Math.min(i,length-1-i)/(.055*sampleRate));
  samples[i]=seam*swell*(water?fast*.76+noise*.16:slow*1.8+fast*.58);
 }
 return samples;
}
export function buildAmbience(ctx) {
 const master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
 const layer=(water,frequency,seed)=>{
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  const samples=ambienceLoop(24000,seed,water);
  const buffer=ctx.createBuffer(1,samples.length,24000);
  buffer.copyToChannel(samples,0);source.buffer=buffer;source.loop=true;
  filter.type=water?'bandpass':'lowpass';filter.frequency.value=frequency;filter.Q.value=water?.68:.45;
  gain.gain.value=0;
  source.connect(filter);filter.connect(gain);gain.connect(master);source.start();
  return {source,filter,gain};
 };
 const wind=layer(false,610,1907),water=layer(true,950,2551);
 return {master:master.gain,wind:wind.gain.gain,water:water.gain.gain,nodes:[master,wind,water]};
}
export function createAmbience({notify,contextFactory=()=>new globalThis.AudioContext()}={}) {
 let ctx,graph,enabled=false,visible=true,unavailable=false,ticket=0,timer,last=-Infinity;
 let target=ambientTargets(Infinity,0);
 const status=()=>unavailable?'unavailable':enabled?'on':'off';
 const set=(param,value,time=.22)=>param.setTargetAtTime(value,ctx.currentTime,time);
 const fade=()=>{set(graph.wind,target.wind);set(graph.water,target.water);};
 async function sync() {
  if(!ctx||!graph||unavailable)return;
  const id=++ticket;
  clearTimeout(timer);
  try {
   if(enabled&&visible){
    const started=ctx.resume(); // called within the enabling gesture
    set(graph.master,.52,.04);fade();await started;
   }else{
    set(graph.master,0,.025);
    if(!visible)await ctx.suspend();
    else timer=setTimeout(()=>{if(id===ticket)ctx.suspend().catch(()=>{});},170);
   }
  }catch{
   if(id!==ticket)return;
   unavailable=true;enabled=false;
   try{set(graph.master,0,.01);await ctx.close();}catch{}
   notify?.(status());
  }
 }
 return {
  status,
  toggle(){
   if(unavailable)return;
   if(!ctx){
    try{ctx=contextFactory();graph=buildAmbience(ctx);}
    catch{unavailable=true;try{ctx?.close().catch(()=>{});}catch{}notify?.(status());return;}
   }
   enabled=!enabled;notify?.(status());void sync();
  },
  visibility(shown){
   if(visible===shown)return;
   visible=shown;if(enabled)void sync();
  },
  update(distance,speed,now){
   if(!visible||now-last<160)return;
   last=now;target=ambientTargets(distance,speed);
   if(enabled&&graph&&!unavailable)fade();
  }
 };
}
