import assert from 'node:assert/strict';
import {test} from 'node:test';
import {WATER,roadX,terrain} from '../dist/world.mjs';
import {westSlopeWeights,westSlopePalette} from '../dist/west-slope.mjs';
import {Color} from '../dist/vendor/three.module.min.js';

test('west foothill grade has meadow, sheltered folds and rock, not a single flat tint',()=>{
 let grass=0,damp=0,rock=0;
 for(let x=-1510;x<=-450;x+=17)for(let z=-470;z<=240;z+=17){
  const y=terrain(x,z),s=Math.hypot(terrain(x+4,z)-y,terrain(x,z+4)-y)/4;
  const w=westSlopeWeights(x,y,z,s);
  if(!w)continue;
  const a=[w.grass,w.damp,w.exposed,w.strength];
  assert.ok(a.every(c=>Number.isFinite(c)&&c>=0&&c<=1));
  assert.ok(Math.abs(w.grass+w.damp+w.exposed-1)<1e-10);
  if(w.strength>.5){grass+=w.grass>.6;damp+=w.damp>.55;rock+=w.exposed>.5;}
 }
 assert.ok(grass>30&&damp>30&&rock>15,JSON.stringify({grass,damp,rock}));
});

test('land mask vanishes at lake, road, high crest and the east scene',()=>{
 for(const loc of [[-620,WATER,-85],[roadX(400)+10,55,400],[-1070,308,-85],[1350,210,-85],[-1850,143,-85]]){
  assert.equal(westSlopeWeights(...loc,.4),null,loc.join(','));
 }
 const c=new Color(0x879078),old=c.clone(),scratch=new Color();
 westSlopePalette(c,null,new Color(0xa4a469),new Color(0x566c48),new Color(0xa49b82),scratch);
 assert.ok(c.equals(old));
});
