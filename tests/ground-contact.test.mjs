import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {contactRegion,makeContactAtlas,contactAt,applyGroundContact,stoneContact,rootContact} from '../dist/ground-contact.mjs';
import {coastalStones} from '../dist/stone.mjs';

test('contact map sits on real shoreline stones, with no edge seam',()=>{
 const region=contactRegion(),stones=coastalStones(),atlas=makeContactAtlas(region,stones.map(stoneContact));
 assert.equal(atlas.footprintsUsed,104);
 assert.equal(atlas.data.length,262144);
 assert.ok(contactAt(atlas,stones[0][0],stones[0][2])>.49);
 assert.equal(contactAt(atlas,region.x-.1,region.z+1),0);
 for(let i=0;i<region.n;i++){
  assert.equal(atlas.data[i],0);
  assert.equal(atlas.data[(region.n-1)*region.n+i],0);
  assert.equal(atlas.data[i*region.n],0);
  assert.equal(atlas.data[i*region.n+region.n-1],0);
 }
 assert.deepEqual(atlas.data,makeContactAtlas(region,stones.map(stoneContact).reverse()).data);
});

test('ground-contact material binds a linear local mask and valid Three chunk hooks',()=>{
 const material=new T.MeshStandardMaterial(), atlas=makeContactAtlas(contactRegion(),[rootContact([-282,20,-95,13,.4])]);
 applyGroundContact(material,atlas);
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 material.onBeforeCompile(shader);
 assert.match(shader.vertexShader,/vMeridianGround = \(modelMatrix \*/);
 assert.match(shader.fragmentShader,/diffuseColor\.rgb \*= 1\.0 - texture2D/);
 const map=shader.uniforms.meridianContact.value;
 assert.equal(map.image.data.length,1048576);
 assert.equal(map.generateMipmaps,false);
 assert.equal(map.minFilter,T.LinearFilter);
 assert.equal(map.colorSpace,T.NoColorSpace);
 let disposed=false;map.addEventListener('dispose',()=>disposed=true);material.dispose();assert.ok(disposed);
});
