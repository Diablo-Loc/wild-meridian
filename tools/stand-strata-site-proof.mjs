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

// Capture only the actual published planting arrays, after all mature-pass
// placements and before expensive scene-object creation. No substitute seeds.
const source=readFileSync('dist/landscape.mjs','utf8'),start=source.indexOf(' const descentPlan=matureFirModule?');
assert.ok(start>0);
const script=source.slice(0,start)+'return {trees,ground:groundSurface};\n}\n'+source.slice(source.indexOf('export function makeCar'));
const loader='export async function load(u,c,next){if(u.endsWith("landscape.mjs?ecology-input"))return {format:"module",shortCircuit:true,source:'+JSON.stringify(script)+'};return next(u,c);}';
register('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'),import.meta.url);
const stamp=()=>{};function element(){const blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),gradient=()=>({addColorStop:stamp}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h)},{get:(t,k)=>k in t?t[k]:stamp});return new Proxy({width:512,height:512,style:{},getContext:()=>ctx},{get:(t,k)=>k in t?t[k]:stamp});}
globalThis.document={createElement:element,createElementNS:element,baseURI:'http://localhost/'};globalThis.location=new URL('http://localhost/');globalThis.Image=element;globalThis.window=globalThis;globalThis.Worker=undefined;
// Ignore promises from unrelated scene-resource decodes; this process intentionally never creates a render context.
process.on('unhandledRejection',()=>{});
const {createLand}=await import(pathToFileURL(resolve('dist/landscape.mjs')).href+'?ecology-input');
const T=await import('../dist/vendor/three.module.min.js'),{spawn}=await import('../dist/world.mjs');
const {standEligible,standForm,standPicks,decodeStandMesh}=await import('../dist/montane-stand.mjs');
const {decodeBole,replaceBole,shapeMatureCrown,growthDimensions}=await import('../dist/old-growth.mjs');
const {decodeShell,graft}=await import('../dist/mature-bough.mjs'),{clusterMesh}=await import('../dist/needle-clusters.mjs');
const {selectMatureFirs,selectDetailFirs}=await import('../dist/mature-fir.mjs');
const {measureStand,prepareStrata}=await import('../dist/stand-strata.mjs');
const {trees,ground}=createLand(new T.Scene(),{renderer:{capabilities:{isWebGL2:true}}});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),treeHash=hash(trees);
const origin=spawn(0),forms=new Map(trees.filter(standEligible).map(t=>[t,standForm(t)]).filter(([,f])=>f));
const closest=selectMatureFirs(trees,origin.x,origin.z),hi=selectDetailFirs(closest,origin.x,origin.z),picks=standPicks([...forms.keys()],origin.x,origin.z),S=new Set(picks);for(const t of closest)if(forms.has(t)&&S.size<196)S.add(t);
const trait=measureStand(trees,[...forms.keys()]),level=new Map(),ab=f=>{const b=readFileSync('dist/media/'+f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
for(const kind of ['fir','pine'])for(const lod of ['near','mid']){
 let a=decodeStandMesh(ab(kind==='pine'&&lod==='near'?'specimen-pine/crown.bin':'montane-stand/'+kind+'-'+lod+'.bin'));
 if(lod==='mid')a=clusterMesh(a,kind);a=shapeMatureCrown(replaceBole(a,decodeBole(ab('old-growth/'+kind+'-'+lod+'.bin')),kind),kind);
 if(kind==='fir')a=graft(a,decodeShell(ab('mature-bough/'+lod+'.bin')));prepareStrata(a,196);level.set(kind+'-'+lod,a);
}
const cam=new T.PerspectiveCamera(67,16/9,.12,10500),px=new T.Vector3(),py=new T.Vector3(),axis=new T.Vector3(0,1,0),leanAxis=new T.Vector3(1,0,0);
cam.position.set(origin.x,ground(origin.x,origin.z)+1.76,origin.z);
const quant=(a,t)=>a.slice().sort((x,y)=>x-y)[Math.floor(t*a.length)],heights=[[],[]],shifts=[],C={tall:0,sub:0,middle:0};
for(const t of S){const base=growthDimensions(t,forms.get(t)).height,height=base*trait.get(t).height;heights[0].push(base);heights[1].push(height);shifts.push(height-base);
 if(height-base>2)C.tall++;else if(height-base< -2)C.sub++;else C.middle++;}
assert.equal(S.size,196);assert.ok(C.tall>18&&C.sub>18);
const output={kind:'CPU crown landmarks only; includes occluded vertices, not frame pixels or FPS',width:960,height:540,treeArrayHash:treeHash,counts:C,trees:S.size,heights:heights.map(a=>[.1,.5,.9].map(t=>quant(a,t))),deltaHeightP10P90:[quant(shifts,.1),quant(shifts,.9)],views:[]};
for(const yaw of [249,265,293,311,3,114]){
 const a=yaw*Math.PI/180;cam.lookAt(cam.position.x+Math.sin(a)*Math.cos(.032),cam.position.y+Math.sin(.032),cam.position.z-Math.cos(a)*Math.cos(.032));cam.updateMatrixWorld();const viewproj=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 const samples=[],seen=new Set();let moved4=0,moved15=0,total=0;
 for(const t of S){const f=forms.get(t),tr=trait.get(t),d=growthDimensions(t,f),src=level.get(f.kind+'-'+(hi.has(t)?'near':'mid')),P=src.attributes.position,L=src.attributes.wmLimbField,mask=src.attributes.wmBoleMask,kind=src.attributes.wmPart;
  const q=new T.Quaternion().setFromAxisAngle(axis,t[4]).multiply(new T.Quaternion().setFromAxisAngle(leanAxis,d.lean)),M=new T.Matrix4().compose(new T.Vector3(t[0],ground(t[0],t[2])-.045,t[2]),q,new T.Vector3(d.width,d.height,d.width));
  for(let k=0;k<P.count;k+=11){if(mask.getX(k)||kind.getX(k)!==2)continue;
   const X=P.getX(k),Y=P.getY(k),Z=P.getZ(k),side=L.getX(k)*tr.light[0]+L.getY(k)*tr.light[1],reach=side+L.getZ(k)*tr.light[2];
   px.set(X,Y,Z).applyMatrix4(M).applyMatrix4(viewproj);if(Math.abs(px.x)>.98||Math.abs(px.y)>.98||px.z< -1||px.z>1)continue;
   py.set(X*(1+reach),(Y+L.getZ(k)*tr.light[3]-.1*side)*tr.height,Z*(1+reach)).applyMatrix4(M).applyMatrix4(viewproj);
   const dist=Math.hypot((py.x-px.x)*480,(py.y-px.y)*270);samples.push(dist);seen.add(t);total++;moved4+=dist>4;moved15+=dist>15;
  }
 }
 const record={yaw,treesProjected:seen.size,sampledNeedleVertices:total,deltaPxMedian:quant(samples,.5)??0,deltaPxP90:quant(samples,.9)??0,over4Px:moved4,over15Px:moved15};
 if([293,311].includes(yaw))assert.ok(seen.size>=20&&moved4/total>.45&&record.deltaPxP90>12);
 output.views.push(record);
}
assert.equal(hash(trees),treeHash);console.log(JSON.stringify(output,null,2));process.exit(0);
