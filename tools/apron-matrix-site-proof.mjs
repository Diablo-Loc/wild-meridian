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
const script=source.slice(0,start)+source.slice(finish,last)+'return {plan:eastApronPlan,roots:apronRoots,meadowSeedRoots,rocks:apronRocks,ground:groundSurface,rawGround:ground};\n}\n'+source.slice(source.indexOf('export function makeCar'));
const loader='export async function load(u,c,next){if(u.endsWith("landscape.mjs?ecology-input"))return {format:"module",shortCircuit:true,source:'+JSON.stringify(script)+'};return next(u,c);}';
register('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'),import.meta.url);
const stamp=()=>{};function element(){const blank=(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),gradient=()=>({addColorStop:stamp}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h)},{get:(t,k)=>k in t?t[k]:stamp});return new Proxy({width:512,height:512,style:{},getContext:()=>ctx},{get:(t,k)=>k in t?t[k]:stamp});}
globalThis.document={createElement:element,createElementNS:element,baseURI:'http://localhost/'};globalThis.location=new URL('http://localhost/');globalThis.Image=element;globalThis.window=globalThis;globalThis.Worker=undefined;
// Ignore promises from unrelated scene-resource decodes; this process intentionally never creates a render context.
process.on('unhandledRejection',()=>{});
const {createLand}=await import(pathToFileURL(resolve('dist/landscape.mjs')).href+'?ecology-input');
const T=await import('../dist/vendor/three.module.min.js'),apron=await import('../dist/east-pass-apron.mjs'),sw=await import('../dist/sward-habitat.mjs');
const {plan,roots,meadowSeedRoots,rocks,ground,rawGround}=createLand(new T.Scene(),{renderer:{capabilities:{isWebGL2:true}}});

const native=JSON.parse(readFileSync(process.argv[2],'utf8')),F=await import('../dist/living-flora.mjs'),{decodeBoughVolume}=await import('../dist/bough-volume.mjs'),{installField}=await import('../dist/woodland-botany.mjs'),{indexEstablishedApron}=await import('../dist/sward-submission.mjs');
const bytes=f=>{const a=readFileSync(f);return a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength);};
const pack={grass:F.decodeLivingPlant(bytes('dist/media/living-flora-lod/grass2.bin'),8),fern:F.decodeLivingPlant(bytes('dist/media/living-flora-lod/fern0.bin'),8),middle:[F.decodeLivingPlant(bytes('dist/media/woodland-botany/weed0-middle.bin'),8)],clumps:new T.Texture()};
const treeGeo=decodeBoughVolume(bytes('dist/media/descent-canopy/bough-volume.bin')),m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3(),axis=new T.Vector3(0,1,0);
const {refinePass,passWeight,roadSection,groundAnchorSync}=await import('../dist/pass-ground-realism.mjs'),refined=refinePass(rawGround),height=(x,z,b)=>{if(passWeight(x,z)<.001)return b;const r=roadSection(x,z),y=refined.at(x,z);return r.ad<=r.edge?r.height:Number.isFinite(y)?y:b;};
const canonical=await import('../dist/apron-anchor-rows.mjs').catch(()=>null);
function make(anchorFirst=false){
 const scene=new T.Scene(),buckets=new Map(),grass=[];
 const add=(key,g,rows,plant=null)=>{
  const mat=new T.MeshStandardMaterial(),o=new T.InstancedMesh(g,mat,rows.length);
  rows.forEach(([x,y,z,h,r,sy=h,k=1],i)=>{q.setFromAxisAngle(axis,r);s.set(h,sy,h);o.setMatrixAt(i,m.compose(v.set(x,y,z),q,s));o.setColorAt(i,new T.Color(0xffffff).multiplyScalar(k));});
  o.name=key;scene.add(o);if(plant){canonical?.registerApronAnchorRows(o);installField(o,plant,pack);}o.computeBoundingSphere();return o;};
 for(const row of plan.trees){const k='tree:'+Math.floor(row[0]/112)+':'+Math.floor(row[2]/112);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(row);}
 const meshes=[];for(const rows of buckets.values())meshes.push(add('East apron fir / source boughs',treeGeo,rows));buckets.clear();
 for(const [kind,row] of plan.herbs){const k=kind+':'+(row[2]<635?'north':'south');if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(row);}
 for(const [key,rows] of buckets){const kind=key.split(':')[0];meshes.push(add('East apron herb '+kind,new T.BoxGeometry(),rows,kind));}
 const raw=()=>meshes.filter(o=>o.count&&o.visible).map(o=>{const a=o.instanceMatrix.array,view=new Uint32Array(a.buffer,a.byteOffset,o.count*16);let h=2166136261;for(const n of view)h=Math.imul(h^n,16777619);return [o.name,o.count,o.geometry.index?.count??o.geometry.attributes.position.count,h>>>0];}).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 const anchor=groundAnchorSync(scene,ground,height);if(anchorFirst)anchor(true);return {meshes,sub:indexEstablishedApron(meshes),raw,anchor};
}
const cam=new T.PerspectiveCamera(67,720/405,.12,10500);
function pose(row){cam.position.fromArray(row.camera);cam.quaternion.fromArray(row.camera,3);cam.updateMatrixWorld(true);}
const ref=native.images.filter(x=>x.kind==='baseline');

const compare=(x,y)=>JSON.stringify(x)===JSON.stringify(y),prior=native.images.filter(r=>r.name==='east114').map(r=>({kind:r.kind,rows:r.plantRows.filter(a=>/^East apron /.test(a[0]))})),cases=[];
for(const initial of [false,true])for(const after of [false,true]){
 const p=make(initial);for(const r of ref){pose(r);p.anchor(true);p.sub.select(cam);if(after)p.anchor(true);}
 const out=p.raw(),matches=prior.map(r=>({kind:r.kind,exact:compare(out,r.rows),equalGroups:out.filter((x,i)=>compare(x,r.rows[i])).length,allGroups:out.length}));
 cases.push({initialAnchored:initial,syncAfterSelection:after,rows:out,matches});
 if(canonical){const base=prior.find(r=>r.kind==='baseline');assert.ok(compare(out,base.rows),'fixed native-equivalent canonical anchored rows differ');p.anchor(false);for(const r of ref){pose(r);p.sub.select(cam);}p.anchor(true);const restored=p.raw();assert.ok(compare(restored,base.rows),'deactivate/refine must restore the same canonical Y');}
}
// One additional case: original culler's snapshot before any anchoring.
const pred=make();for(const r of ref){pose(r);pred.sub.select(cam);}
const raw=pred.raw();cases.push({initialAnchored:false,syncAfterSelection:false,neverAnchor:true,rows:raw,matches:prior.map(r=>({kind:r.kind,exact:compare(raw,r.rows),equalGroups:raw.filter((x,i)=>compare(x,r.rows[i])).length,allGroups:raw.length}))});
console.log(JSON.stringify({source:'actual production CPU plant plan and actual native camera; no simulated pixels',cases},null,2));process.exit(0);
