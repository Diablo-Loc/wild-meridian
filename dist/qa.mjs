// Explicit opt-in renderer telemetry for tests. Never exposed on normal play.
export function renderEvidence(render, fir) {
 if(!render)return {draw:'canvas',fir:'not-applicable'};
 const gl=render.getContext();
 if(!gl||gl.isContextLost())return {draw:'lost',fir:'not-applicable'};
 const {calls,triangles}=render.info.render;
 return {draw:calls>0&&triangles>0?'webgl':'waiting',calls,triangles,fir};
}
