import assert from 'node:assert/strict';
export function compareTransferNative(a,b,c,name){
 for(const p of [a,b,c]){assert.ok(Number.isInteger(p.w)&&p.w>0&&Number.isInteger(p.h)&&p.h>0);assert.ok(Buffer.isBuffer(p.pixels)&&p.pixels.length===p.w*p.h*4);assert.ok(Buffer.isBuffer(p.depthPixels)&&p.depthPixels.length===p.depth.w*p.depth.h*4);assert.ok(p.depth.covered>2000);assert.ok(p.coverage.oracleCovered>2000&&p.coverage.missing===0&&p.coverage.depthLeaks===0&&p.coverage.alphaMin===255);}
 for(const p of [b,c]){for(const k of ['w','h','camera','geometry','coverage','sourceRows','draws','tris'])assert.deepEqual(p[k],a[k],name+' exact '+k);assert.deepEqual(p.depthPixels,a.depthPixels,name+' actual full-scene depth attachment');if(name==='road003')assert.deepEqual(p.road,a.road,'actual isolated road material unchanged');}
 assert.deepEqual(c.pixels,a.pixels,'genuine field 404 restores all V65 full bytes '+name);
 let changed=0,veryDark=0;for(let i=0;i<a.pixels.length;i+=4){assert.equal(a.pixels[i+3],255);assert.equal(b.pixels[i+3],255);if(Math.max(...[0,1,2].map(j=>Math.abs(a.pixels[i+j]-b.pixels[i+j])))>4)changed++;if(Math.max(...a.pixels.subarray(i,i+3))>=24&&Math.max(...b.pixels.subarray(i,i+3))<12)veryDark++;}
 const ratio=changed/(a.w*a.h);assert.ok(['enabled','saturated-original'].includes(b.disposition));
 if(['forestNight','east114','bayEast'].includes(name)||b.disposition==='saturated-original')assert.deepEqual(b.pixels,a.pixels,name+' untouched/fail-open native frame');
 if(['dawn293','dawn311'].includes(name)&&b.disposition==='enabled')assert.ok(ratio>.035,'clear substantive native depth difference '+name);assert.equal(veryDark,0,'no crushed foliage or soil');return {changed,ratio,veryDark};
}
