import assert from 'node:assert/strict';
// Treat native readbacks as opaque bytes. No resize, color conversion, floor
// mask, tolerance or digest-only assertion is permitted for the culler.
export function requireExactGrass({rgba,depth,covered,width,height,depthWidth,depthHeight}){
 assert.equal(rgba.length,4,'full-res reference/candidate/candidate/reference');
 assert.equal(depth.length,2,'separate real depth target A/B');
 assert.equal(covered.length,2);
 const whole=(w,h)=>{assert.ok(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0);return w*h*4;};
 for(const [set,w,h] of [[rgba,width,height],[depth,depthWidth,depthHeight]]){
  const size=whole(w,h);for(const bytes of set){assert.ok(Buffer.isBuffer(bytes)&&bytes.length===size,'entire real native attachment');assert.ok(bytes.equals(set[0]),'native raster bytes differ');}
 }
 const color=new Set(),levels=new Set();let observed=0;
 for(let i=0;i<rgba[0].length;i+=4){assert.equal(rgba[0][i+3],255,'opaque beauty');if(i%64===0)color.add(rgba[0].readUInt32LE(i));}
 for(let i=0;i<depth[0].length;i+=4){const d=depth[0].readUInt32LE(i);if(d!==0xffffffff){levels.add(d);observed++;}}
 assert.ok(color.size>35,'not a uniform world');assert.ok(observed>500&&levels.size>16,'nontrivial actual scene depth values');assert.deepEqual(covered,[observed,observed]);
 return {uniqueSampleColors:color.size,observedDepthLevels:levels.size,covered:observed};
}
