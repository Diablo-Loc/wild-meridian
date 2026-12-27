// Offline. Supply the verified glTF cache assembled by pack-forest-relics.py
// and MeshoptSimplifier 1.3.0. Never shipped to, or fetched by, the browser.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const [dir,tool,out]=process.argv.slice(2),{MeshoptSimplifier:S}=await import(pathToFileURL(path.resolve(tool)));await S.ready;
const files=['pine_roots','tree_stump_02','dry_branches_medium_01'],targets=[480,480,700,94,94,112],packet=[Buffer.from('WMRL1\x06')],audit=[];
for(const id of files){
 const doc=JSON.parse(fs.readFileSync(path.join(dir,id+'.gltf'))),buf=fs.readFileSync(path.join(dir,id+'.bin'));
 const read=i=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3}[a.type],C={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType],stride=v.byteStride??n*C.BYTES_PER_ELEMENT,o=(v.byteOffset??0)+(a.byteOffset??0),arr=new C(a.count*n),dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength),get=C===Float32Array?'getFloat32':C===Uint32Array?'getUint32':'getUint16';for(let j=0;j<a.count;j++)for(let k=0;k<n;k++)arr[j*n+k]=dv[get](o+j*stride+k*C.BYTES_PER_ELEMENT,true);return arr;};
 for(const m of doc.meshes){
 const p=m.primitives[0],P=read(p.attributes.POSITION),N=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0),I=Uint32Array.from(read(p.indices)),rank=audit.length;
 const errors=[.12,.22,.39,.7];let J,err;
 for(const e of errors){[J,err]=S.simplifyWithAttributes(I,P,3,uv,2,[.045,.045],null,3*targets[rank],e,['Permissive']);if(J.length<=3*(targets[rank]+5))break;}
 if(J.length<Math.max(30,targets[rank]*1.5)||J.length>3*(targets[rank]+5))throw Error('Too many triangles: '+id+' '+J.length/3);
 const ids=new Map();for(const i of J)if(!ids.has(i))ids.set(i,ids.size);
 // Project the real source footprint (not a circle/rectangle) and measure
 // shallow distance to its exterior. The spared vertex byte is a contact
 // mask so photogrammetry's surrounding captured dirt never forms a tile.
 const contact=new Map();if(rank<3){
  const min=[Infinity,Infinity],max=[-Infinity,-Infinity];for(const i of ids.keys())for(let d=0;d<2;d++){const v=P[i*3+2*d];min[d]=Math.min(min[d],v);max[d]=Math.max(max[d],v);}
  const h=.017,w=Math.ceil((max[0]-min[0])/h)+7,hh=Math.ceil((max[1]-min[1])/h)+7,field=new Uint8Array(w*hh);
  const pt=i=>[(P[i*3]-min[0])/h+3,(P[i*3+2]-min[1])/h+3];
  for(let i=0;i<J.length;i+=3){const [a,b,c]=[pt(J[i]),pt(J[i+1]),pt(J[i+2])],det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<1e-6)continue;
   for(let z=Math.floor(Math.min(a[1],b[1],c[1]));z<=Math.ceil(Math.max(a[1],b[1],c[1]));z++)for(let x=Math.floor(Math.min(a[0],b[0],c[0]));x<=Math.ceil(Math.max(a[0],b[0],c[0]));x++){
   const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(z-c[1]))/det,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(z-c[1]))/det;if(u>=0&&v>=0&&u+v<=1)field[z*w+x]=20;}}
  for(let it=0;it<8;it++)for(let z=1;z<hh-1;z++)for(let x=1;x<w-1;x++){const i=z*w+x;field[i]=Math.min(field[i],1+Math.min(field[i-1],field[i+1],field[i-w],field[i+w],field[i-w-1],field[i+w+1],field[i-w+1],field[i+w-1]));}
  for(const i of ids.keys()){const [x,z]=pt(i),f=Math.max(0,Math.min(1,(field[Math.round(z)*w+Math.round(x)]-1)/6));contact.set(i,Math.round(255*f*f*(3-2*f)));}
 }
 const B=Buffer.alloc(4+ids.size*14+J.length*2);B.writeUInt16LE(ids.size,0);B.writeUInt16LE(J.length,2);
 for(const [i,j] of ids){const o=4+j*14;for(let k=0;k<3;k++){B.writeInt16LE(Math.round(P[3*i+k]*10000),o+2*k);B.writeInt8(Math.round(N[3*i+k]*126),o+6+k);}
 B.writeUInt8(contact.get(i)??255,o+9);
 const cell=Math.min(rank,3),x=cell%2,y=cell>>1;
 for(let k=0;k<2;k++){const t=uv[2*i+k];if(t<-.001||t>1.001)throw Error('UV outside atlas');const ac=((k?y:x)*512+4+Math.max(0,Math.min(1,t))*504)/1024;B.writeUInt16LE(Math.round(ac*65535),o+10+k*2);}
 }
 for(let j=0;j<J.length;j++)B.writeUInt16LE(ids.get(J[j]),4+14*ids.size+j*2);
 packet.push(B);audit.push({asset:id,source_mesh:m.name,source_triangles:I.length/3,triangles:J.length/3,source_units:'m',simplifier_error:err});
 }}
fs.writeFileSync(path.join(out,'floor.bin'),Buffer.concat(packet));fs.writeFileSync(path.join(dir,'decimation.json'),JSON.stringify(audit,null,2));console.log(audit);
