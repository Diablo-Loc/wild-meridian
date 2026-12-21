import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canopySun,crownVolume,shadeAt,shadeStrength} from '../dist/canopy-shade.mjs';

test('canopy shade follows the opposite side of the sun and the receiving elevation',()=>{
 const c=[crownVolume(0,23,0,10,1)];
 const sun=[.6,.8,0];
 assert.ok(shadeAt([-3.6,23,0],c,sun)>.38);
 assert.equal(shadeAt([5,23,0],c,sun),0);
 assert.ok(shadeAt([-1.5,26,0],c,sun)>shadeAt([-3.6,26,0],c,sun));
 assert.equal(shadeAt([-3.6,19.12,0],c,sun),0);
 assert.equal(shadeAt([-3.6,23,0],c,canopySun(0)),0);
 assert.equal(shadeAt([-65,23,0],c,sun),0);
});
test('night and mist preserve the sky fill; overlapping crowns never stack darkening',()=>{
 const sun=canopySun(11.5), c=crownVolume(2,22,2,12);
 const point=[2-6*sun[0]/sun[1],21.76,2-6*sun[2]/sun[1]];
 const clear=shadeAt(point,[c],sun);
 assert.ok(clear>.35&&clear<=.47);
 assert.equal(shadeAt(point,[c,c,c],sun),clear);
 assert.ok(shadeAt(point,[c],sun,1)<clear*.26);
 assert.ok(shadeStrength(canopySun(6.35)[1])<.2);
 assert.ok(Math.abs(Math.hypot(...sun)-1)<1e-13);
});
