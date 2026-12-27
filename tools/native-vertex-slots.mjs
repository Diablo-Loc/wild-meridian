// Actual WebGL2 program introspection. Mesa llvmpipe exposes gl_VertexID
// in ACTIVE_ATTRIBUTES despite the built-in consuming no array/location:
// name gl_VertexID, GLint type, size 1, getAttribLocation(...) == -1.
// Do not suppress other missing or invalid locations.
export function readVertexSlots(gl,program){
 const raw=[],attrs=[],builtins=[];
 for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES);i++){
  const u=gl.getActiveAttrib(program,i),location=gl.getAttribLocation(program,u.name);
  const row={name:u.name,location,type:u.type,size:u.size};raw.push(row);
  if(u.name==='gl_VertexID'&&u.type===gl.INT&&u.size===1&&location===-1){builtins.push(row);continue;}
  // Matrix attributes occupy one location per column, times array size.
  // Explicit enums also cover non-square GLSL ES 3.0 matrices.
  const columns=({0x8b5a:2,0x8b5b:3,0x8b5c:4,0x8b65:2,0x8b66:2,0x8b67:3,0x8b68:3,0x8b69:4,0x8b6a:4})[u.type]??1;
  attrs.push([u.name,location,columns*u.size]);
 }
 const maxAttributes=gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
 return {attrs,builtins,raw,maxAttributes};
}
export function vertexSlotsWithin16(proof){
 const floor=Math.min(16,proof.maxAttributes),used=new Set();
 if(!Number.isInteger(floor)||floor<1||!proof.attrs.length)return false;
 for(const [,location,slots] of proof.attrs){
  if(!Number.isInteger(location)||!Number.isInteger(slots)||location<0||slots<1||location+slots>floor)return false;
  for(let i=location;i<location+slots;i++){if(used.has(i))return false;used.add(i);}
 }
 return true;
}
