// CPU-only witness: run the application's original placement up to maturePass,
// then refine the same terrain cells drawn in the pass. No fake camera pixel evidence.
import assert from 'node:assert/strict';import {register} from 'node:module';import {readFileSync,writeFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const src=readFileSync('dist/landscape.mjs','utf8'),i=src.indexOf(' const descentPlan=matureFirModule?');
assert.ok(i>0&&src.indexOf(' const descentPlan=matureFirModule?',i+1)<0);
const script=src.slice(0,i)+'return {trees:[...trees,...westStandTrees],rocks,ground,groundSurface};}\n';
const loader='export async function load(u,c,next){if(u.endsWith("landscape.mjs?floor-proof"))return {format:"module",shortCircuit:true,source:'+JSON.stringify(script)+'};return next(u,c);}';
register('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'),import.meta.url);
const stamp=()=>{};function element(){const blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),gradient=()=>({addColorStop:stamp}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h)},{get:(t,k)=>k in t?t[k]:stamp});return new Proxy({width:512,height:512,style:{},getContext:()=>ctx},{get:(t,k)=>k in t?t[k]:stamp});}
globalThis.document={createElement:element,createElementNS:element,baseURI:'http://localhost/'};globalThis.location=new URL('http://localhost/');globalThis.Image=element;globalThis.window=globalThis;globalThis.Worker=undefined;
// Ignore promises from unrelated scene-resource decodes; this process intentionally never creates a render context.
process.on('unhandledRejection',()=>{});
const {createLand}=await import(pathToFileURL(resolve('dist/landscape.mjs')).href+'?floor-proof');

const {refinePass}=await import('../dist/pass-ground-realism.mjs'),T=await import('../dist/vendor/three.module.min.js');
const {trees,rocks,ground,groundSurface}=createLand(new T.Scene(),{renderer:{capabilities:{isWebGL2:true}}}),patch=refinePass(ground),at=(x,z)=>patch.at(x,z)??groundSurface(x,z);
const {planRelics,decodeRelics,relicGeometry}=await import('../dist/forest-relics.mjs');const raw=readFileSync('dist/media/forest-relics/floor.bin'),lib=decodeRelics(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
const pl=planRelics(trees,rocks,at),g=relicGeometry(pl,lib,at);let mid=0,min=Infinity,max=-Infinity,edge=-Infinity;
for(const t of pl){let lo=Infinity,hi=-Infinity,bad=0;const s=lib[t.k];for(let i=0;i<s.pos.length/3;i++,mid++){
 const p=g.attributes.position;const y=p.getY(mid)-at(p.getX(mid),p.getZ(mid));lo=Math.min(lo,y);hi=Math.max(hi,y);if(s.conform[i]===0){edge=Math.max(edge,y);if(y>-.022)bad++;}}min=Math.min(min,lo);max=Math.max(max,hi);assert.ok(lo<=-.001&&hi>.038&&bad===0,JSON.stringify({t,lo,hi,bad}));}
const result={counts:pl.reduce((a,p)=>(a[p.k]++,a),Array(6).fill(0)),triangles:g.index.count/3,props:pl,lowest:min,highest:max,highestSurveyBoundary:edge,realTrees:trees.length,realRocks:rocks.length};assert.deepEqual(result.counts,[6,5,3,7,6,6]);assert.equal(result.triangles,9192);assert.ok(result.highestSurveyBoundary<-.022);
console.log(JSON.stringify({...result,props:pl.length}));if(process.env.WM_RELIC_SITE_JSON)writeFileSync(process.env.WM_RELIC_SITE_JSON,JSON.stringify(result));process.exit(0);
