// Extract field positions from the SAME production layout, before draw batches.
// No GL, browser, screenshots or new generation seeds. Output is bake input only.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {register} from 'node:module';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const out=resolve(process.argv[2]??'/tmp/wm-vehicle-probe-site');mkdirSync(out,{recursive:true});
const source=readFileSync('dist/landscape.mjs','utf8'),token=' const descentPlan=matureFirModule?',i=source.indexOf(token);assert.ok(i>0&&source.indexOf(token,i+1)<0);
const src=source.slice(0,i)+'return {trees,westStandTrees,eastStandTrees,groundSurface};}';
register('data:text/javascript;base64,'+Buffer.from('export async function load(u,c,next){if(u.endsWith("landscape.mjs?vehicle-probe-bake"))return {format:"module",shortCircuit:true,source:'+JSON.stringify(src)+'};return next(u,c)}').toString('base64'),import.meta.url);
const stamp=()=>{};function element(){const blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),gradient=()=>({addColorStop:stamp}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h)},{get:(t,k)=>k in t?t[k]:stamp});return new Proxy({width:512,height:512,style:{},getContext:()=>ctx},{get:(t,k)=>k in t?t[k]:stamp});}
globalThis.document={createElement:element,createElementNS:element,baseURI:'http://localhost/'};globalThis.location=new URL('http://localhost/');globalThis.Image=element;globalThis.window=globalThis;globalThis.Worker=undefined;process.on('unhandledRejection',()=>{});
const {createLand}=await import(pathToFileURL(resolve('dist/landscape.mjs')).href+'?vehicle-probe-bake'),T=await import('../dist/vendor/three.module.min.js');
const {roadX,spawn,HALF,WATER}=await import('../dist/world.mjs'),{standForm,standEligible}=await import('../dist/montane-stand.mjs'),{growthDimensions}=await import('../dist/old-growth.mjs');
const {trees,westStandTrees,eastStandTrees,groundSurface:surface}=createLand(new T.Scene(),{renderer:{capabilities:{isWebGL2:true}}});
const columns=640,distances=[.05];for(let d=.20;d<6000;d+=Math.max(.25,d*.038))distances.push(d);
const anchors=[];
for(let k=0;k<4;k++){const z=spawn(k).z+3,x=roadX(z)+1,y=surface(x,z)+1.23;const anchorsAt=[...trees,...westStandTrees,...eastStandTrees].filter(t=>Math.hypot(t[0]-x,t[2]-z)<850).map(t=>{const f=standEligible(t)&&standForm(t),d=f?growthDimensions(t,f):{width:t[3],height:t[5]??t[3]};return [t[0]-x,surface(t[0],t[2])-y,t[2]-z,d.width,d.height,t[4]];});
 const b=new Float32Array(columns*distances.length*2);for(let a=0;a<columns;a++){const angle=(a+.5)*2*Math.PI/columns-Math.PI;for(let j=0;j<distances.length;j++){const d=distances[j],xx=x+Math.sin(angle)*d,zz=z-Math.cos(angle)*d,idx=2*(a*distances.length+j);if(Math.abs(xx)>HALF||Math.abs(zz)>HALF){b[idx]=-1e5;continue;}const gy=surface(xx,zz),isWater=gy<WATER;const h=isWater?WATER:gy;b[idx]=h-y;b[idx+1]=isWater?2:Math.abs(xx-roadX(zz))<5?1:Math.abs(xx-roadX(zz))<7?3:gy>350?4:0;}}
 writeFileSync(resolve(out,'rays'+k+'.bin'),Buffer.from(b.buffer));anchors.push({x,y,z,trees:anchorsAt});
}writeFileSync(resolve(out,'site.json'),JSON.stringify({columns,distances,anchors}));console.log('Actual layout sample:',anchors.map(a=>[a.x,a.z,a.trees.length]),columns,distances.length);process.exit(0);
