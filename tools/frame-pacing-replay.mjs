// Exact v49 cap, replayed against the same synthetic callback timestamps as
// the current production pacer. Counts are schedule decisions, not GPU FPS.
import {createFramePacer} from '../dist/frame-pacer.mjs';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function oldPacer(){let due=0,last=-Infinity;return {take(ts,cap){
 if(ts<due)return -1;due=ts+1000/cap-1.1;const dt=Number.isFinite(last)?ts-last:0;last=ts;return dt;
}};}
const round=n=>+n.toFixed(3);
export function summarize(times){
 if(times.length<2)return {n:times.length};
 const deltas=times.slice(1).map((t,i)=>t-times[i]),sorted=deltas.slice().sort((a,b)=>a-b);
 return {n:times.length,rate:round(1000*(times.length-1)/(times.at(-1)-times[0])),min:round(sorted[0]),p50:round(sorted[Math.ceil(sorted.length*.5)-1]),p95:round(sorted[Math.ceil(sorted.length*.95)-1]),max:round(sorted.at(-1))};
}
export function run(hz,cap,condition='ideal',seconds=20){
 const old=oldPacer(),now=createFramePacer(),raw=[],v49=[],candidate=[];
 for(let i=0;i<hz*seconds;i++){
  if(condition==='drops'&&i>0&&(i%47===0||i%503===0||i%503===1))continue;
  const ts=i*1000/hz+(condition==='ideal'?0:.45*Math.sin(i*12.37)+.20*Math.cos(i*3.97));
  raw.push(ts);if(old.take(ts,cap)>=0)v49.push(ts);if(now.take(ts,cap)>=0)candidate.push(ts);
 }
 return {hz,cap,condition,raw:summarize(raw),v49:summarize(v49),candidate:summarize(candidate),times:{raw,v49,candidate}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const results=[];for(const condition of ['ideal','jitter','drops'])for(const cap of [60,30])for(const hz of [60,75,90,120,144,165,240])results.push(run(hz,cap,condition));
 const {WM_PACING_RAW:raw}=process.env;if(raw)writeFileSync(raw,JSON.stringify(results));
 console.table(results.map(({hz,cap,condition,v49,candidate:a})=>({hz,cap,condition,oldHz:v49.rate,newHz:a.rate,oldP95:v49.p95,newP95:a.p95,oldMax:v49.max,newMax:a.max})));
}
