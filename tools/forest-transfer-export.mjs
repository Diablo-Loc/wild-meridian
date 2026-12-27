// Offline site integration, no browser or WebGL. Run from project root with Node 22+ and Python/Pillow.
// Only omit scene draw-object assembly between the actual immutable planting and the east-apron hook.
// No values from a user browser, file paths, telemetry or recorded native screenshots are needed.
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

// Capture only the actual published planting arrays, after all mature-pass
// placements and before expensive scene-object creation. No substitute seeds.
const source=readFileSync('dist/landscape.mjs','utf8'),start=source.indexOf(' const descentPlan=matureFirModule?');
assert.ok(start>0);
const script=source.slice(0,start)+'return {trees,ground:groundSurface,mesh:ground};\n}\n'+source.slice(source.indexOf('export function makeCar'));
const loader='export async function load(u,c,next){if(u.endsWith("landscape.mjs?ecology-input"))return {format:"module",shortCircuit:true,source:'+JSON.stringify(script)+'};return next(u,c);}';
register('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'),import.meta.url);
const stamp=()=>{};function element(){const blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),gradient=()=>({addColorStop:stamp}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h)},{get:(t,k)=>k in t?t[k]:stamp});return new Proxy({width:512,height:512,style:{},getContext:()=>ctx},{get:(t,k)=>k in t?t[k]:stamp});}
globalThis.document={createElement:element,createElementNS:element,baseURI:'http://localhost/'};globalThis.location=new URL('http://localhost/');globalThis.Image=element;globalThis.window=globalThis;globalThis.Worker=undefined;
// Ignore promises from unrelated scene-resource decodes; this process intentionally never creates a render context.
process.on('unhandledRejection',()=>{});
const {createLand}=await import(pathToFileURL(resolve('dist/landscape.mjs')).href+'?ecology-input');
const T=await import('../dist/vendor/three.module.min.js'),{spawn,roadX}=await import('../dist/world.mjs');
const {standEligible,standForm,standPicks,decodeStandMesh}=await import('../dist/montane-stand.mjs');
const {decodeBole,replaceBole,shapeMatureCrown,growthDimensions}=await import('../dist/old-growth.mjs');
const {decodeShell,graft}=await import('../dist/mature-bough.mjs'),{clusterMesh}=await import('../dist/needle-clusters.mjs');
const {selectMatureFirs,selectDetailFirs}=await import('../dist/mature-fir.mjs');
const {measureStand,prepareStrata}=await import('../dist/stand-strata.mjs');
const {trees,ground,mesh}=createLand(new T.Scene(),{renderer:{capabilities:{isWebGL2:true}}});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),treeHash=hash(trees);
const origin=spawn(0),forms=new Map(trees.filter(standEligible).map(t=>[t,standForm(t)]).filter(([,f])=>f));
const closest=selectMatureFirs(trees,origin.x,origin.z),hi=selectDetailFirs(closest,origin.x,origin.z),picks=standPicks([...forms.keys()],origin.x,origin.z),S=new Set(picks);for(const t of closest)if(forms.has(t)&&S.size<196)S.add(t);
const trait=measureStand(trees,[...forms.keys()]),level=new Map(),ab=f=>{const b=readFileSync('dist/media/'+f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
for(const kind of ['fir','pine'])for(const lod of ['near','mid']){
 let a=decodeStandMesh(ab(kind==='pine'&&lod==='near'?'specimen-pine/crown.bin':'montane-stand/'+kind+'-'+lod+'.bin'));
 if(lod==='mid')a=clusterMesh(a,kind);a=shapeMatureCrown(replaceBole(a,decodeBole(ab('old-growth/'+kind+'-'+lod+'.bin')),kind),kind);
 if(kind==='fir')a=graft(a,decodeShell(ab('mature-bough/'+lod+'.bin')));prepareStrata(a,196);level.set(kind+'-'+lod,a);
}
const out=process.argv[2];if(!out)throw Error('Give an output directory');mkdirSync(out,{recursive:true});const {refinePass}=await import('../dist/pass-ground-realism.mjs'),patch=refinePass(mesh),land=(x,z)=>patch.at(x,z)??ground(x,z);
const files=Array.from(level.keys());
const x0=-790,z0=530,nx=210,nz=194,height=new Float32Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)height[j*nx+i]=land(x0+i+.5,z0+j+.5);writeFileSync(out+'/road.f32',Buffer.from(Float32Array.from({length:nz},(_,j)=>roadX(z0+j+.5)).buffer));writeFileSync(out+'/height.f32',Buffer.from(height.buffer));
const meta={treeHash,x0,z0,nx,nz,trees:S.size,source:'Actual planted selected montane LODs at the pass; other crown types intentionally excluded; evidence underestimates their closure.',bounds:null,templates:{}};
const up=new T.Vector3(0,1,0),lean=new T.Vector3(1,0,0),v=new T.Vector3();
for(const tag of files){const rows=[...S].filter(t=>forms.get(t).kind+'-'+(hi.has(t)?'near':'mid')===tag),g=level.get(tag),p=g.attributes.position,uv=g.attributes.uv,limb=g.attributes.wmLimbField,radial=g.attributes.wmBoleOffset,parts=g.attributes.wmPart,ix=g.index.array;
 const verts=new Float32Array(p.count*rows.length*3),I=new Uint32Array(ix),U=new Float32Array(uv.array),K=new Uint8Array(parts.array);
 for(let j=0;j<rows.length;j++){const t=rows[j],d=growthDimensions(t,forms.get(t)),tr=trait.get(t),q=new T.Quaternion().setFromAxisAngle(up,t[4]).multiply(new T.Quaternion().setFromAxisAngle(lean,d.lean)),M=new T.Matrix4().compose(new T.Vector3(t[0],land(t[0],t[2])-.045,t[2]),q,new T.Vector3(d.width,d.height*tr.height,d.width));
 for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),side=limb.getX(i)*tr.light[0]+limb.getY(i)*tr.light[1],reach=side+limb.getZ(i)*tr.light[2];v.set(X*(1+reach)+radial.getX(i)*d.stem,Y+limb.getZ(i)*tr.light[3]-.10*side,Z*(1+reach)+radial.getY(i)*d.stem).applyMatrix4(M);verts.set([v.x,v.y,v.z],3*(p.count*j+i));}}
 for(const [name,arr] of Object.entries({verts,indices:I,uv:U,parts:K}))writeFileSync(out+'/'+tag+'-'+name+'.bin',Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength));
 const atlas=tag.startsWith('fir')?'mature-bough/fir-b.webp':tag==='pine-near'?'specimen-pine/shoots.webp':'montane-stand/pine-mid.webp';meta.templates[tag]={verts:p.count,indices:ix.length,trees:rows.length,atlas};
}
writeFileSync(out+'/meta.json',JSON.stringify(meta,null,2));console.log(JSON.stringify(meta));process.exit(0);
