import test from 'node:test';
import assert from 'node:assert/strict';
import {renderEvidence} from '../dist/qa.mjs';

test('QA is distinct for relief, context loss, initialization and drawn 3D',()=>{
 assert.deepEqual(renderEvidence(null,'idle'),{draw:'canvas',fir:'not-applicable'});
 const render={getContext:()=>({isContextLost:()=>false}),info:{render:{calls:0,triangles:0}}};
 assert.equal(renderEvidence(render,'loading').draw,'waiting');
 render.info.render.calls=2;assert.equal(renderEvidence(render,'ready').draw,'waiting');
 render.info.render.triangles=8100;
 assert.deepEqual(renderEvidence(render,'ready'),{draw:'webgl',calls:2,triangles:8100,fir:'ready'});
 assert.equal(renderEvidence(render,'fallback').fir,'fallback');
 render.getContext=()=>({isContextLost:()=>true});
 assert.equal(renderEvidence(render,'ready').draw,'lost');
});
