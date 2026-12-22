import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../dist/vendor/three.module.min.js';
import {farCrownGeometry,farCrownBounds,crownProfile,farCrownMaterial,farCrownTexture} from '../dist/photographic-far-spruce.mjs';
import {spruceGeometry} from '../dist/forest.mjs';
test('three world-fixed crossing cards retain crown height with 18 rather than 28 triangles',()=>{
 for(let i=0;i<3;i++){
  const g=farCrownGeometry(i),p=g.attributes.position,uv=g.attributes.uv;g.computeBoundingBox();
  assert.equal(p.count/3,18);assert.ok(crownProfile[0][1]<.04&&crownProfile.at(-1)[1]<.08&&crownProfile[2][1]>.24);assert.equal(spruceGeometry(2,i+72).foliage.attributes.position.count/3,28);
  assert.ok(Math.abs(g.boundingBox.min.y-farCrownBounds.bottom)<1e-6);
  assert.ok(Math.abs(g.boundingBox.max.y-farCrownBounds.top)<1e-6);
  for(let j=0;j<uv.count;j++)assert.ok(uv.getX(j)>i*.25&&uv.getX(j)<(i+1)*.25&&uv.getY(j)>0&&uv.getY(j)<1);
  const n=g.attributes.normal;
  const a=new T.Vector3().fromBufferAttribute(n,0),b=new T.Vector3().fromBufferAttribute(n,18),c=new T.Vector3().fromBufferAttribute(n,36);
  assert.ok(Math.abs(a.dot(b))<.51&&Math.abs(b.dot(c))<.51&&Math.abs(a.dot(c))<.51);
 }
});
test('whole crown atlas has three licensed distinct dense variants with bounded bytes and source provenance',()=>{
 const root=new URL('../',import.meta.url),dir=new URL('../dist/media/fir/',import.meta.url);
 const meta=JSON.parse(readFileSync(new URL('far-crowns-provenance.json',dir),'utf8'));
 assert.equal(meta.license,'CC0-1.0');assert.equal(meta.variants.length,3);
 for(const v of meta.variants){assert.ok(v.coverage>.26&&v.coverage<.45);assert.ok(v.opaque_pixels>9000);}
 for(const s of meta.sources)assert.equal(createHash('sha256').update(readFileSync(new URL(s.path,root))).digest('hex'),s.sha256);
 const png=readFileSync(new URL('far-crowns.png',dir)),f=meta.files[0];
 assert.equal(png.readUInt32BE(16),512);assert.equal(png.readUInt32BE(20),256);
 assert.equal(png[25],6);assert.equal(png.length,f.size);assert.ok(png.length<185000);
 assert.equal(createHash('sha256').update(png).digest('hex'),f.sha256);
});
test('optional atlas fallback leaves the solid prior shader, valid map keeps dawn hook and alpha cutouts',async()=>{
 const previous=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
 previous.onBeforeCompile=shader=>{shader.uniforms.previous={value:1};};
 const oldKey=previous.customProgramCacheKey();
 const unavailable=farCrownTexture({loadTexture:()=>Promise.reject(Error('offline'))});
 assert.equal(await unavailable.load(),false);assert.equal(unavailable.state,'fallback');assert.equal(previous.customProgramCacheKey(),oldKey);
 const tex=new T.Texture(),available=farCrownTexture({loadTexture:()=>Promise.resolve(tex)});
 assert.equal(await available.load(),true);assert.equal(available.state,'ready');assert.equal(available.map,tex);
 const mat=farCrownMaterial(previous,tex),sh={uniforms:{},fragmentShader:'#include <clearcoat_normal_fragment_begin>'};
 mat.onBeforeCompile(sh);
 assert.ok(sh.uniforms.previous&&sh.fragmentShader.includes('mat3(viewMatrix)'));
 assert.equal(mat.alphaTest,.25);assert.equal(mat.depthWrite,true);assert.equal(mat.transparent,false);assert.equal(mat.side,T.DoubleSide);
 assert.equal(tex.colorSpace,T.SRGBColorSpace);assert.ok(tex.generateMipmaps);
});
