// Offline only. node tools/bake-sward-erratics.mjs <source folder> <meshoptimizer module>
import fs from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const folder=process.argv[2],{MeshoptSimplifier:S}=await import(pathToFileURL(resolve(process.argv[3])));await S.ready;
const doc=JSON.parse(fs.readFileSync(resolve(folder,'source.gltf'))),src=fs.readFileSync(resolve(folder,'rock_moss_set_01.bin'));
function read(i){const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],type=a.componentType===5126?Float32Array:Uint16Array,n=a.type==='VEC3'?3:a.type==='VEC2'?2:1,off=(v.byteOffset??0)+(a.byteOffset??0);const b=src.buffer.slice(src.byteOffset+off,src.byteOffset+off+a.count*n*type.BYTES_PER_ELEMENT);return new type(b);}
let packet=[Buffer.from('WMSR1')];packet.push(Buffer.from([6]));for(const [rank,id] of [0,2,5,0,2,5].entries()){
 const p=doc.meshes[id].primitives[0],P=read(p.attributes.POSITION),N=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0),ids=Uint32Array.from(read(p.indices));
 const [a,error]=S.simplifyWithAttributes(ids,P,3,uv,2,[.12,.12],null,3*(rank>2?48:id===0?440:320),rank>2?.33:.14,[]);let idx=a;
 if(idx.length>3*1000){[idx]=S.simplify(ids,P,3,3*500,.12,[]);}
 if(idx.length/3>1000)throw Error('source LOD exceeded cap');
 const map=new Map();for(const i of idx)if(!map.has(i))map.set(i,map.size);
 const box=doc.accessors[p.attributes.POSITION],c=box.min.map((a,i)=>i===1?a+.29*(box.max[i]-a):.5*(a+box.max[i])),scale=2/Math.max(box.max[0]-box.min[0],box.max[2]-box.min[2]);
 const b=Buffer.alloc(4+map.size*14+idx.length*2);b.writeUInt16LE(map.size,0);b.writeUInt16LE(idx.length,2);
 for(const [i,j]of map){let o=4+j*14;for(let k=0;k<3;k++)b.writeInt16LE(Math.round((P[3*i+k]-c[k])*scale*16000),o+2*k);for(let k=0;k<3;k++)b.writeInt8(Math.round(N[i*3+k]*126),o+6+k);for(let k=0;k<2;k++)b.writeUInt16LE(Math.max(0,Math.min(65535,Math.round(uv[2*i+k]*65535))),o+10+2*k);}
 for(let i=0;i<idx.length;i++)b.writeUInt16LE(map.get(idx[i]),4+map.size*14+2*i);packet.push(b);console.log(id,ids.length/3,'→',idx.length/3,'error',error);}
fs.writeFileSync(process.env.WM_SWARD_ROCK_OUT??'dist/media/alpine-sward/erratics.bin',Buffer.concat(packet));
