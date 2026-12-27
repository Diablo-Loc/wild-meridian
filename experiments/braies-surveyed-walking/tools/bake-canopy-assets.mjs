import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import {createHash} from 'node:crypto';
// Reuse exact V67 geometry decode, old growth root replacement, cluster mesh,
// and Fir B graft. No new shape/alpha selection.
const src=resolve(process.argv[2]),out=resolve(process.argv[3]),url=n=>pathToFileURL(src+'/'+n).href;
const {decodeStandMesh}=await import(url('montane-stand.mjs'));
const {clusterMesh}=await import(url('needle-clusters.mjs'));
const {decodeBole,replaceBole,shapeMatureCrown}=await import(url('old-growth.mjs'));
const {decodeShell,graft}=await import(url('mature-bough.mjs'));
const {farCrownGeometry}=await import(url('photographic-far-spruce.mjs'));
const ab=n=>{const b=readFileSync(src+'/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const sources={},models={},files={};
function use(n){sources[n]=sha(readFileSync(src+'/'+n));return ab(n);}
function copy(n,to){sources[n]=sha(readFileSync(src+'/'+n));copyFileSync(src+'/'+n,out+'/'+to);files[to]=sources[n];}
for(const k of ['fir','pine'])for(const l of ['near','mid']){
 const base=k==='pine'&&l==='near'?'media/specimen-pine/crown.bin':`media/montane-stand/${k}-${l}.bin`;
 const old=decodeStandMesh(use(base)),cluster=l==='mid'?clusterMesh(old,k):null;
 let g=shapeMatureCrown(replaceBole(cluster??old,decodeBole(use(`media/old-growth/${k}-${l}.bin`)),k),k);
 if(k==='fir')g=graft(g,decodeShell(use(`media/mature-bough/${l}.bin`)));
 const n=g.attributes.position.count,index=g.index.array,a=g.attributes;
 // Pilot format 39 bytes per vertex: Float32 position+normal+uv and Uint8 part/color/sky
 // Actual Float32 geometry, no additional quantization.
 const b=Buffer.alloc(16+n*39+index.length*2);b.write('BRC1');b.writeUInt32LE(n,4);b.writeUInt32LE(index.length,8);b.writeUInt32LE(39,12);
 let rad=[],root=[];for(let i=0;i<n;i++){
  const p=Array.from(a.position.array.subarray(i*3,i*3+3)),r=Math.hypot(p[0],p[2]),part=a.wmPart.getX(i);
  const o=16+i*39;for(let j=0;j<3;j++){b.writeFloatLE(p[j],o+4*j);b.writeFloatLE(a.normal.array[3*i+j],o+12+4*j);}
  for(let j=0;j<2;j++)b.writeFloatLE(a.uv.array[i*2+j],o+24+4*j);
  b[o+32]=part;b[o+33]=a.wmOpenSky?Math.round(a.wmOpenSky.getX(i)*255):255;
  for(let j=0;j<3;j++)b[o+34+j]=a.color?Math.round(a.color.array[i*3+j]*255):255;
  b[o+37]=a.wmBoleMask?.getX(i)??0;
  if(part===2)rad.push(r);if(b[o+37])root.push([p[0],p[1],p[2],r]);
 }
 index.forEach((x,i)=>b.writeUInt16LE(x,16+n*39+i*2));
 rad.sort((a,b)=>a-b);const file=`${k}-${l}.brc`;writeFileSync(out+'/'+file,b);files[file]=sha(b);
 models[k+'-'+l]={file,faces:index.length/3,vertices:n,bounds:[g.boundingBox.min.toArray(),g.boundingBox.max.toArray()],foliageR90:rad[Math.floor(rad.length*.9)],foliageRmax:rad.at(-1),boleFaces:g.userData.boleFaces,rootYmin:Math.min(...root.map(p=>p[1])),rootRmax:Math.max(...root.filter(p=>p[1]<.10).map(p=>p[3]))};
}
for(const k of ['fir','pine'])for(const x of ['bark','wood-atlas','normal'])copy(`media/old-growth/${k}-${x}.webp`,`${k}-${x}.webp`);
copy('media/mature-bough/fir-b.webp','fir-needles.webp');copy('media/specimen-pine/shoots.webp','pine-near-needles.webp');copy('media/montane-stand/pine-mid.webp','pine-mid-needles.webp');
copy('media/fir/far-crowns.png','far-crowns.png');
for(const n of ['montane-stand.mjs','mature-fir.mjs','old-growth.mjs','mature-bough.mjs','needle-clusters.mjs','needle-footprints.mjs','photographic-far-spruce.mjs']) sources[n]=sha(readFileSync(src+'/'+n));
copy('media/fir/far-crowns-provenance.json','far-crowns-provenance.json');copy('media/fir/boughs-provenance.json','fir-boughs-provenance.json');
for(const n of ['media/mature-bough/provenance.json','media/old-growth/provenance.json','media/specimen-pine/provenance.json','media/montane-stand/provenance.json','media/fir/provenance.json']){try{copy(n,n.split('/')[1]+'-provenance.json')}catch{}}
const g=farCrownGeometry(0);models.far={faces:g.attributes.position.count/3,bounds:[[-.3,-.02,-.3],[.3,1.028,.3]]};
writeFileSync(out+'/asset-manifest.json',JSON.stringify({schema:1,commit:'e1f31f12037ca42a489fc527bb3f945f58ed6a95',tree:'ed47ab19a4e8f8f8e93835b912259b10b5b46ee0',dist:'7f7a8a3c0ba54b7d7e46303d658843bc75448e2a',sources,files,models,notes:'Exact existing V67 geometry/atlas, standalone packing. Existing source woodland shape. No new thinning or invented scan/model.'},null,2));
console.log(JSON.stringify(models,null,2));
