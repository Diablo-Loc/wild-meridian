// Offline site integration, no browser or WebGL. Run from project root with Node 22+ and Python/Pillow.
// Only omit scene draw-object assembly between the actual immutable planting and the east-apron hook.
// No values from a user browser, file paths, telemetry or recorded native screenshots are needed.
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const source=readFileSync('dist/landscape.mjs','utf8'),start=source.indexOf(' const descentPlan=matureFirModule?'),finish=source.indexOf(' const apronRoots='),last=source.indexOf(' const eastApronArt=');
assert.ok(start>0&&finish>start&&last>finish);assert.ok(source.includes('eastApronField(groundSurface,meadowSeedRoots,apronRocks)')&&source.includes('growSward(scene,eastApronArt,groundSurface,meadowSeedRoots,apronRocks'));
const script=source.slice(0,start)+source.slice(finish,last)+'return {plan:eastApronPlan,roots:apronRoots,meadowSeedRoots,rocks:apronRocks,ground:groundSurface};\n}\n'+source.slice(source.indexOf('export function makeCar'));
const loader='export async function load(u,c,next){if(u.endsWith("landscape.mjs?ecology-input"))return {format:"module",shortCircuit:true,source:'+JSON.stringify(script)+'};return next(u,c);}';
register('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'),import.meta.url);
const stamp=()=>{};function element(){const blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),gradient=()=>({addColorStop:stamp}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h)},{get:(t,k)=>k in t?t[k]:stamp});return new Proxy({width:512,height:512,style:{},getContext:()=>ctx},{get:(t,k)=>k in t?t[k]:stamp});}
globalThis.document={createElement:element,createElementNS:element,baseURI:'http://localhost/'};globalThis.location=new URL('http://localhost/');globalThis.Image=element;globalThis.window=globalThis;globalThis.Worker=undefined;
// Ignore promises from unrelated scene-resource decodes; this process intentionally never creates a render context.
process.on('unhandledRejection',()=>{});
const {createLand}=await import(pathToFileURL(resolve('dist/landscape.mjs')).href+'?ecology-input');
const T=await import('../dist/vendor/three.module.min.js'),apron=await import('../dist/east-pass-apron.mjs'),sw=await import('../dist/sward-habitat.mjs');
const {plan,roots,meadowSeedRoots,rocks,ground}=createLand(new T.Scene(),{renderer:{capabilities:{isWebGL2:true}}});
const old=apron.planEastApron(ground,roots,rocks,null),hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
assert.deepEqual(plan.meadowHistory,old.trees);assert.deepEqual(plan.herbs,old.herbs);assert.equal(plan.fringe,old.fringe);assert.deepEqual(meadowSeedRoots,[...roots,...old.trees]);
const data=execFileSync('python3',['-c',"from PIL import Image;import sys;sys.stdout.buffer.write(Image.open('dist/media/alpine-sward/prato.webp').convert('RGBA').tobytes())"],{maxBuffer:4*1024*1024});
const f=apron.eastApronField(ground,meadowSeedRoots,rocks),survey={width:470,height:360,data},g=sw.deriveSward(f,survey),m=sw.planSward(g,ground,meadowSeedRoots,rocks);
assert.equal(hash(plan.herbs),'2eaaecab5b287e06afa7a7e0f3294f8aaa24f1e9b40df21ab79762a64ed0e350');
assert.equal(hash(m.rows),'a8dfb507b82537e7e912190ade92597daa242881650d39a6ae8ff91c232145e7');
assert.equal(hash(m.rocks),'d73deec37e09a070a0ff0e146ee23a7290fe28106188f9b1159a36d29203ac93');
const {decodeBoughVolume}=await import('../dist/bough-volume.mjs'),b=readFileSync('dist/media/descent-canopy/bough-volume.bin'),geo=decodeBoughVolume(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),p=geo.attributes.position;
let baseR=0;for(let i=0;i<p.count;i++)if(p.getY(i)<=.15)baseR=Math.max(baseR,Math.hypot(p.getX(i),p.getZ(i)));assert.ok(baseR<=.058);
const groundCover=[...plan.herbs.map(t=>t[1]),...m.rows],delta=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
let minRock=Infinity,minStem=Infinity;for(const t of plan.trees){for(const r of m.rocks)minRock=Math.min(minRock,delta(t,r)-.058*t[3]-1.25*r[3]);for(const r of groundCover)minStem=Math.min(minStem,delta(t,r)-.058*t[3]);}
assert.ok(minRock>.50&&minStem>.045);
const q=(arr,k)=>arr.slice().sort((a,b)=>a-b)[Math.floor(arr.length*k)];function report(t){const big=t.filter(v=>v[5]>9);return {stems:t.length,highP90:q(t.map(v=>v[5]),.9),medianAdultGap:q(big.map(v=>Math.min(...big.filter(x=>x!==v).map(x=>delta(x,v)))),.5),cells:new Set(t.map(a=>Math.floor(a[0]/112)+':'+Math.floor(a[2]/112))).size};}
console.log(JSON.stringify({before:report(old.trees),after:report(plan.trees),roots:roots.length,baseR,retained:[plan.herbs.length,m.rows.length,m.rocks.length],minRock,minStem,hashes:{herbs:hash(plan.herbs),sward:hash(m.rows),stones:hash(m.rocks)}},null,2));process.exit(0);
