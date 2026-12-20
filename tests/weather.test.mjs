import assert from 'node:assert/strict';
import {test} from 'node:test';
import {followMist,basinMist,fogDensity} from '../dist/weather.mjs';

test('mist is gradual, reversible, convergent and bypasses animation with reduced motion',()=>{
 const middle=followMist(0,1,.25);
 assert.ok(middle>.3&&middle<.6);
 assert.ok(followMist(middle,0,.25)<middle);
 assert.equal(followMist(0,1,10),1);
 assert.equal(followMist(1,0,10),0);
 assert.equal(followMist(.4,1,0,true),1);
 assert.equal(followMist(.4,0,0,true),0);
});
test('mist is thickest along the lake but distance leaves the near path readable',()=>{
 const basin=basinMist(1,22,1),upper=basinMist(1,240,1);
 assert.ok(basin>3*upper);
 assert.ok(basinMist(1,22,0)<basin);
 assert.equal(fogDensity(0,0),.000285);
 const dense=fogDensity(0,basin);
 const obscured=distance=>1-Math.exp(-((dense*distance)**2));
 assert.ok(obscured(25)<.01);
 assert.ok(obscured(1000)>.6);
});
