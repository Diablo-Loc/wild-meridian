import test from 'node:test';
import assert from 'node:assert/strict';
import {readVertexSlots,vertexSlotsWithin16} from '../tools/native-vertex-slots.mjs';
// Native GLES3.2 Mesa llvmpipe witness (2026-12-27): the active builtin
// appears ONLY when gl_VertexID is used in the actual linked vertex shader.
// This fixture replays the driver records to test the validation, not GL.
const records=[
 {name:'gl_VertexID',type:0x1404,size:1,location:-1},
 {name:'position',type:0x8b51,size:1,location:0},
 {name:'instanceMatrix',type:0x8b5c,size:1,location:3}
];
const replay=(rows,max=16)=>{
 const api={INT:0x1404,ACTIVE_ATTRIBUTES:0x8b89,MAX_VERTEX_ATTRIBS:0x8869,
 getProgramParameter:(_,p)=>{assert.equal(p,api.ACTIVE_ATTRIBUTES);return rows.length;},
 getParameter:p=>{assert.equal(p,api.MAX_VERTEX_ATTRIBS);return max;},
 getActiveAttrib:(_,i)=>rows[i],getAttribLocation:(_,name)=>rows.find(x=>x.name===name).location};
 return api;
};
test('native Mesa builtin remains recorded and has no vertex attribute slot; Chromium without builtin works too',()=>{
 const f=Function('return ('+readVertexSlots.toString()+')')();
 const gl=replay(records);
 const proof=f(gl,{});
 assert.deepEqual(proof.raw,records);
 assert.deepEqual(proof.builtins,[records[0]]);
 assert.deepEqual(proof.attrs,[['position',0,1],['instanceMatrix',3,4]]);
 assert.ok(vertexSlotsWithin16(proof));assert.ok(vertexSlotsWithin16(f(replay(records.slice(1)),{})));
});
test('strict validation rejects every OTHER negative location, overflow, overlap, invalid builtin type and no actual user slots',()=>{
 const extra=r=>[...records,{name:'userData',type:0x8b52,size:1,...r}];
 for(const rows of [
  extra({location:-1}),extra({location:16}),extra({location:4}),
  extra({location:13,type:0x8b5c}),extra({location:14,size:4}),
  [{...records[0],type:0x8b50},...records.slice(1)],
  [{...records[0],size:2},...records.slice(1)],
  [{...records[0],name:'gl_unexpected'},...records.slice(1)],
  [records[0]]]) assert.equal(vertexSlotsWithin16(readVertexSlots(replay(rows,32),{})),false);
 assert.equal(vertexSlotsWithin16(readVertexSlots(replay(records,6),{})),false);
 assert.ok(vertexSlotsWithin16(readVertexSlots(replay(extra({location:12,type:0x8b5c}),32),{})));
});
