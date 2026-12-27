import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import * as T from '../dist/vendor/three.module.min.js';
import {lakeFragment,makeLakeAtlas,basinAtlas,shoreAtlas,sampleLakeAtlas,lakeUniforms} from '../dist/lake.mjs';
import {skySource} from '../dist/atmosphere.mjs';
import {movingPhotoSource} from '../dist/moving-sky.mjs';
import {BASIN_N,PHOTO_N,mineralMips,packMineralAtlas,mineralUV,shallowWeight,refractedPath,mineralLakeFragment,installLakeMinerals} from '../dist/lake-shallows.mjs';
import {lakeWalk,WATER,terrain,smooth} from '../dist/world.mjs';

const png=readFileSync(new URL('../dist/media/layby/gravel-photo.png',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(png),'53cd011cc745e3ce5418979525549e53dff07a98b984997badce4ce0fa627097');
// Test-only reader for the actual bundled non-interlaced 8-bit RGB photo;
// no dependencies, mocked photo, browser or generated substitute.
function readRealRGB(data){
 let i=8,parts=[],w,h;
 while(i<data.length){const size=data.readUInt32BE(i),kind=data.toString('ascii',i+4,i+8),body=data.subarray(i+8,i+8+size);
  if(kind==='IHDR'){w=body.readUInt32BE(0);h=body.readUInt32BE(4);assert.deepEqual([...body.subarray(8)],[8,2,0,0,0]);}
  if(kind==='IDAT')parts.push(body);
  if(kind==='IEND')break;i+=size+12;
 }
 assert.deepEqual([w,h],[PHOTO_N,PHOTO_N]);const raw=inflateSync(Buffer.concat(parts)),stride=w*3,rgb=new Uint8Array(w*h*3),rgba=new Uint8Array(w*h*4);
 assert.equal(raw.length,(stride+1)*h);
 const paeth=(a,b,c)=>{const q=a+b-c,da=Math.abs(q-a),db=Math.abs(q-b),dc=Math.abs(q-c);return da<=db&&da<=dc?a:db<=dc?b:c;};
 for(let y=0;y<h;y++){const mode=raw[y*(stride+1)];assert.ok(mode>=0&&mode<=4);
  for(let x=0;x<stride;x++){
   const off=y*stride+x,l=x>=3?rgb[off-3]:0,u=y?rgb[off-stride]:0,lu=x>=3&&y?rgb[off-stride-3]:0;
   rgb[off]=(raw[y*(stride+1)+1+x]+[0,l,u,Math.floor((l+u)/2),paeth(l,u,lu)][mode])&255;
  }
 }
 for(let k=0;k<w*h;k++)rgba.set([rgb[3*k],rgb[3*k+1],rgb[3*k+2],255],4*k);
 return rgba;
}
const photo=readRealRGB(png);
const source=makeLakeAtlas(basinAtlas);
const packed=packMineralAtlas(source.bytes,photo);
const at=(data,x,y)=>data.subarray(4*(y*BASIN_N+x),4*(y*BASIN_N+x)+4);
const ba=(data,x,y)=>[...at(data,x,y).subarray(2,4)];
test('actual original 384² signed depth RG preserved byte-for-byte; six shoreline/deep probes remain numerically identical',()=>{
 assert.equal(packed.length,source.bytes.length);assert.equal(packed.length,384*384*4);
 for(let i=0;i<packed.length;i+=4)assert.equal(packed[i]*256+packed[i+1],source.bytes[i]*256+source.bytes[i+1]);
 const e=lakeWalk().at(-1),changed={box:basinAtlas,bytes:packed};
 for(let z=-225;z<=85;z+=11)for(let x=-390;x<300;x+=13)assert.equal(sampleLakeAtlas(changed,x,z),sampleLakeAtlas(source,x,z));
 for(const d of [0,10,30,60,90,120])assert.equal(sampleLakeAtlas(changed,e.x+d,e.z),sampleLakeAtlas(source,e.x+d,e.z));
 assert.ok(source.bytes.every((v,i)=>i%4===2?v===0:i%4===3?v===255:true),'unchanged source object after optional packing');
});
test('real periodic 192→12 mineral mip levels fit disjoint 384² regions, wrap borders match, and prefiltered linear radiance retains its mean',()=>{
 const occupied=new Set(),stats=[];
 for(let level=0;level<mineralMips.length;level++){
  const m=mineralMips[level];for(let y=-1;y<=m.n;y++)for(let x=-1;x<=m.n;x++){
   assert.ok(x+m.x>=0&&x+m.x<BASIN_N&&y+m.y>=0&&y+m.y<BASIN_N);
   const k=(y+m.y)*BASIN_N+x+m.x;assert.ok(!occupied.has(k));occupied.add(k);
  }
  for(let i=0;i<m.n;i++){
   assert.deepEqual(ba(packed,m.x-1,m.y+i),ba(packed,m.x+m.n-1,m.y+i));
   assert.deepEqual(ba(packed,m.x+m.n,m.y+i),ba(packed,m.x,m.y+i));
   assert.deepEqual(ba(packed,m.x+i,m.y-1),ba(packed,m.x+i,m.y+m.n-1));
   assert.deepEqual(ba(packed,m.x+i,m.y+m.n),ba(packed,m.x+i,m.y));
  }
  const read=[],slopes=[];
  for(let y=0;y<m.n;y++)for(let x=0;x<m.n;x++){
   const [l,n]=ba(packed,m.x+x,m.y+y);read.push(2**((l/255-.5)/.23));slopes.push(n/255);
  }
  const mean=read.reduce((s,v)=>s+v,0)/read.length,variance=read.reduce((s,v)=>s+(v-mean)**2,0)/read.length;
  stats.push({mean,variance,n:m.n,slope:slopes.reduce((s,v)=>s+v,0)/slopes.length});
  assert.ok(read.every(v=>Number.isFinite(v)&&v>0));
  for(const u of [-14.12,-.01,0,.001,.5,.9999,1.,12.87]){
   const [x,y]=mineralUV(u,1-u,level);
   assert.ok(x>=m.x/BASIN_N&&x<=(m.x+m.n)/BASIN_N);
   assert.ok(y>=m.y/BASIN_N&&y<=(m.y+m.n)/BASIN_N);
  }
 }
 assert.ok(stats[0].variance>.015,'the actual source has mineral contrast');
 for(let i=1;i<stats.length;i++){assert.ok(stats[i].variance<=stats[i-1].variance+.0005);assert.ok(Math.abs(stats[i].mean/stats[0].mean-1)<.025);}
 for(let i=0;i<=384*384-1;i++)if(!occupied.has(i)){assert.equal(packed[4*i+2],source.bytes[4*i+2]);assert.equal(packed[4*i+3],source.bytes[4*i+3]);}
 console.log('actual mineral mip radiance witness',stats);
});
test('daylit near-shallows only, bounded Snell secant correction exactly recovers locally planar beds',()=>{
 for(const d of [0,.06,.2,1,2.5,4.15,10])for(const dist of [1,34,50,108,300])for(const day of [0,.1,.3,.75,1]){
  const w=shallowWeight(d,dist,day);assert.ok(w>=0&&w<=1);assert.equal(shallowWeight(d,dist,day,0),0);
  if(d<=.035||d>=4.15||dist>=108||day<=.3)assert.equal(w,0);
 }
 assert.equal(shallowWeight(1,13,1),1);
 let worst=0,count=0;
 for(const d of [.05,.12,.6,1,2.3,4])for(const cos of [.05,.25,.5,.8,.99]){
  const eta=1/1.333,side=eta*Math.sqrt(1-cos*cos),down=Math.sqrt(1-side*side),r=[side,-down,0],t0=d/down;
  assert.ok(down>.65);
  for(const slope of [-.26,-.12,0,.15,.25]){
   const gradient=slope*side,depthAhead=d+gradient*t0,expected=d/(down-gradient),actual=refractedPath(d,r,depthAhead);
   assert.ok(actual>0&&actual<=1.8*t0&&Number.isFinite(actual));worst=Math.max(worst,Math.abs(actual-expected));count++;
  }
 }
 assert.ok(worst<1e-10&&count===150);
 // Real current depth across the established west-to-lake walk, not
 // reconstructed scenery. Compare secant to a bounded exact numerical root.
 const fine=makeLakeAtlas(shoreAtlas),e=lakeWalk().at(-1);
 const depth=(x,z)=>{const c=(x-shoreAtlas.x)/shoreAtlas.spanX,v=(z-shoreAtlas.z)/shoreAtlas.spanZ,w=smooth(0,.094,Math.min(c,v,1-c,1-v));return sampleLakeAtlas(source,x,z)*(1-w)+sampleLakeAtlas(fine,x,z)*w;};
 let n=0,maxError=0,sum=0;
 for(let z=e.z-22;z<=e.z+22;z+=2)for(let x=e.x;x<=e.x+70;x+=1.5){
  const d=depth(x,z);if(d<.06||d>4.0)continue;
  for(const sign of [-1,1]){
   const r=[sign*.67,-Math.sqrt(1-.67*.67),0],down=-r[1],t0=d/down,t=refractedPath(d,r,depth(x+t0*r[0],z));
   const miss=Math.abs(depth(x+t*r[0],z)-t*down);assert.ok(Number.isFinite(miss));maxError=Math.max(maxError,miss);sum+=miss;n++;
  }
 }
 assert.ok(n>400);assert.ok(sum/n<.10&&maxError<1.2,{n,mean:sum/n,maxError});
 console.log('actual lake atlas secant contact residual (m)',{n,mean:sum/n,max:maxError});
});
test('optional shader install retains exact depth helpers, sampler count, and shared photographed sky in either arrival order',async()=>{
 const original=lakeFragment(skySource),upgraded=mineralLakeFragment(original);
 const sky=skySource.replace('vec3 sky(vec3 d)','vec3 classicSky(vec3 d)')+movingPhotoSource;
 assert.equal(mineralLakeFragment(original.replace(skySource,sky)),upgraded.replace(skySource,sky));
 const samplers=s=>[...s.matchAll(/uniform sampler\w+ (\w+)/g)].map(x=>x[1]);
 assert.deepEqual(samplers(upgraded.replace(skySource,sky)),samplers(original.replace(skySource,sky)));
 const preserved=['float lakeDepth(vec2 p)','texture2D(tex,uv).rg','return mix(depthRG(basinDepth,b),depthRG(coastDepth,c),smoothstep(.0,.094,margin));','float fresnel=.0204+.9796*pow(1.-cosView,5.);','vec2 ridge=ridgeFromWater(p,reflected);','vec3 skyRef=sky(reflected);','float flash=pow(max(dot(reflected,sunDir),0.),390.)','float haze=1.-exp(-pow(lakeHazeDensity*dist,2.));','gl_FragColor=vec4(mix(radiance,lakeHaze,haze),1.);'];
 for(const x of preserved)assert.ok(upgraded.includes(x)&&original.includes(x));
 assert.match(upgraded,/if\(wmBedWeight>0\.\)\{\s*vec3 sediment=wmMineralTransmission/);
 assert.match(upgraded,/vec3 irradiance=wmLakeBottomDirect\*exp\(-sigma\*bedDepth\/sunCos\)\+wmLakeBottomDiffuse\*exp/);
 assert.match(upgraded,/float stones=wmBedWeight>\.99999\?1\.:\.86\+\.20\*ns\(p\*1\.2\)\+\.12\*ns\(p\*3\.3\)/);
 assert.throws(()=>mineralLakeFragment(original.replace('vec2 ridgeAt(vec2 tile,float angle){','missing marker')));
 const uniforms={basinDepth:{value:new T.DataTexture(source.bytes.slice(),384,384,T.RGBAFormat)}},mat=new T.ShaderMaterial({uniforms,fragmentShader:original});
 const scene=new T.Scene(),before=uniforms.basinDepth.value.image.data,keys=Object.keys(uniforms);
 for(const bad of [()=>Promise.reject(Error('true photo404')),async()=>photo.subarray(0,100)]){
  await assert.rejects(installLakeMinerals(scene,mat,{readPhoto:bad}));assert.equal(uniforms.basinDepth.value.image.data,before);assert.equal(mat.fragmentShader,original);assert.deepEqual(Object.keys(uniforms),keys);assert.equal(scene.children.length,0);
 }
 const update=await installLakeMinerals(scene,mat,{readPhoto:async()=>photo});assert.equal(scene.children.length,0);assert.equal(mat.fragmentShader,upgraded);assert.equal(scene.userData.lakeMineral,'ready');assert.equal(uniforms.basinDepth.value.image.width,384);
 assert.ok(uniforms.basinDepth.value.image.data.every((v,i)=>v===packed[i]));
 const sun=new T.DirectionalLight(0xffffff,1.8),hemi=new T.HemisphereLight(0xffffff,0,1.2),dir=new T.Vector3(0,.5,Math.sqrt(.75));
 update({sun,hemi,dir});assert.equal(uniforms.wmLakeMineralReady.value,0);
 scene.userData.passSky=scene.userData.movingSky='ready';scene.userData.measuredSkyAir={};
 const probe=new T.LightProbe();probe.name='Photographic alpine skylight';probe.sh.coefficients[0].set(.5,.7,.9);probe.intensity=.8;scene.add(probe);
 update({sun,hemi,dir});assert.equal(uniforms.wmLakeMineralReady.value,1);
 assert.ok(Math.abs(uniforms.wmLakeBottomDirect.value.r-.9)<1e-8);assert.ok(uniforms.wmLakeBottomDiffuse.value.b>uniforms.wmLakeBottomDiffuse.value.r&&uniforms.wmLakeBottomDiffuse.value.r>1.2);
 update({sun,hemi,dir,active:false});assert.equal(uniforms.wmLakeMineralReady.value,0);
 delete scene.userData.measuredSkyAir;update({sun,hemi,dir});assert.equal(uniforms.wmLakeMineralReady.value,0);
 mat.dispose();uniforms.basinDepth.value.dispose();
});
test('actual full-game gate compiles the same injected observation source; local close-only smoke can never count as hosted proof',async()=>{
 const {readFile}=await import('node:fs/promises'),{spawnSync}=await import('node:child_process');
 const {buildGateBridge,instrumentFixedSource}=await import('../tools/integrated-v62-gate.mjs');
 const {textureProfileProbe}=await import('../tools/settled-pass-flora.mjs');
 const script=readFileSync(new URL('../tools/lake-shallows-native-qa.mjs',import.meta.url),'utf8');
 const start=script.indexOf('const bridge=')+'const bridge='.length,stop=script.indexOf('\n`;',start)+3;
 assert.ok(stop>start);
 const F=Object.getPrototypeOf(async function(){}).constructor,bridge=await new F('readFile','buildGateBridge','textureProfileProbe','return '+script.slice(start,stop-1))(readFile,buildGateBridge,textureProfileProbe);
 const game=instrumentFixedSource('/game.mjs',readFileSync(new URL('../dist/game.mjs',import.meta.url),'utf8'),bridge);
 const checked=spawnSync(process.execPath,['--check','--input-type=module'],{input:game,encoding:'utf8'});assert.equal(checked.status,0,checked.stderr);
 for(const x of ["process.env.GITHUB_ACTIONS!=='true'||!smoke&&!exe","mode of smoke?['live']:['base','live','module404','photo404']","actual water mask shader not linked","real water support","night, deep/far and nonwater remain exact","verifyLiteralRoute","scene,cam",'depthRG.gz','actual-mask-','actual V67 R3 bytes pinned',"gl.readPixels","__wmLakeTiming(6)","frames[kind+'-'+view].bytes.equals(a.bytes)","paths.filter(r=>r[0]===photoPath)"])assert.ok(script.includes(x),x);
 const atmo=readFileSync(new URL('../dist/atmosphere.mjs',import.meta.url),'utf8');
 const lake=readFileSync(new URL('../dist/lake-shallows.mjs',import.meta.url),'utf8');
 assert.match(atmo,/const lake=lakeUniforms\(drawnSurface\);/);
 assert.match(atmo,/if\(scene.userData.nativeWebGL2&&typeof document!=='undefined'\)/);
 assert.match(atmo,/catch\(\(\)=>\{scene.userData.lakeMineral='fallback';\}\)/);
 assert.match(lake,/gravel-photo\.png\?lake-mineral=1/);
});
