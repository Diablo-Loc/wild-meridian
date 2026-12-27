import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createPinnedNativeCapture,nativeOrderReplayAllowed,verifyPinnedNativeReplay} from '../tools/pinned-native-order.mjs';
const row=(identity,n)=>({identity,bindings:{linked:true,stages:[[1,[2,3,4]]],uniforms:[['diffuse',35665,1,[n,1,1],null],['map',35678,1,0,[17,32,64,'actual-texture']] ]}});
const a={camera:{world:[1],projection:[2],near:.12},budget:[2,600,720,405,4],plan:[row('actual meadow instance 0',0),row('actual terrain group',1)]};
test('only a differing actual order of the same full native draw inventory authorizes pinned replay; camera, geometry, texture, uniform, budget and duplicate failures reject',()=>{
 const b=structuredClone(a);b.plan.reverse();assert.deepEqual(nativeOrderReplayAllowed(a,b),a.plan.map(r=>r.identity));assert.doesNotThrow(()=>verifyPinnedNativeReplay(a,structuredClone(a)));
 const cases=[q=>q.plan.reverse(),q=>q.camera.world[0]=8,q=>q.budget[1]=601,q=>q.plan[0].identity='another matrix/group/geometry',q=>q.plan[0].bindings.uniforms[0][3][0]=9,q=>q.plan[0].bindings.uniforms[1][4][3]='wrong texture',q=>q.plan[0].bindings.stages[0][1][0]=10,q=>q.plan[1]=q.plan[0],q=>q.plan.pop()];
 for(const change of cases){const c=structuredClone(b);change(c);assert.throws(()=>nativeOrderReplayAllowed(a,c));}
 assert.throws(()=>verifyPinnedNativeReplay(a,b));const wrong=structuredClone(a);wrong.plan[1].bindings.uniforms[0][3][0]=2;assert.throws(()=>verifyPinnedNativeReplay(a,wrong));
});
test('actual fallback capture remains unmodified; replay only after mismatch and strict full inventory; no scope change to healthy scene or literal controls',()=>{
 assert.doesNotThrow(()=>new Function('return ('+createPinnedNativeCapture.toString()+')'));
 const qa=readFileSync(new URL('../tools/verge-ecotone-qa.mjs',import.meta.url),'utf8'),capture=readFileSync(new URL('../tools/pinned-native-order.mjs',import.meta.url),'utf8');
 for(const tag of ['const witness=full&&cap===16','__wm64OrderCapture(null)','naturalFile','nativeOrderReplayAllowed(prior.orderDetails,detail)','verifyPinnedNativeReplay(prior.orderDetails,replayDetails)','assert.ok(replayRGBA.equals(prior.raw)','true scan404 renders original image','matched real visible meadow plant matrices','verifyLiteralRoute'])assert.ok(qa.includes(tag),tag);
 for(const tag of ['gl.getUniform(p,location)','gl.getShaderSource','gl.LINK_STATUS','hash(ctx.getImageData','attribute(o.instanceMatrix,count*16)','cam.projectionMatrix.toArray()','render.setOpaqueSort(null)','render.setTransparentSort(null)','gl.readPixels'])assert.ok(capture.includes(tag),tag);
 assert.doesNotMatch(capture,/Math\.round\(.*raw|putImageData|\.fill\(.*raw/);
});
