import test from 'node:test';
import assert from 'node:assert/strict';
import {contactCoverage,installWagonContact,wagonContact} from '../dist/vehicle-contact.mjs';

test('contact shade stays at four wheels and chassis without an oversized dark halo',()=>{
 for(const z of [-1.27,1.32]){
  assert.equal(contactCoverage(.932,z),.63);
  assert.equal(contactCoverage(-.932,z),.63);
 }
 assert.equal(contactCoverage(0,0),.42);
 assert.ok(contactCoverage(1.35,1.3)<.24);
 for(const [x,z] of [[1.6,0],[0,2.57],[2,3],[-2.1,0]])assert.equal(contactCoverage(x,z),0);
});
test('road and terrain share the same live pose and leave all existing shader hooks intact',()=>{
 const contact=wagonContact(),out=[];
 const m=()=>({customProgramCacheKey:()=> 'base',onBeforeCompile(s){s.fragmentShader+='\n// existing';}});
 for(const receiver of [m(),m()]){
  const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>'};
  installWagonContact(receiver,contact);
  receiver.onBeforeCompile(s);
  assert.match(s.fragmentShader,/\/\/ existing/);
  assert.match(s.fragmentShader,/outgoingLight\*=1.-wmShade/);
  out.push(s.uniforms.wmWagonPose);
 }
 assert.equal(out[0],out[1]);
 contact.update(-303,-82,Math.PI/2);
 assert.deepEqual(out[0].value.slice(0,3),[-303,-82,1]);
 assert.ok(Math.abs(out[0].value[3])<1e-12);
});
