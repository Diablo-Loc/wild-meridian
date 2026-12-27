// Static eastern meadow roots have immutable authored IDs. The visibility
// culler may compact their live prefix any number of times; BufferAttribute
// version only means "upload changed", never a newly authored root height.
const canonical=new WeakMap();
export function registerApronAnchorRows(mesh){
 if(canonical.has(mesh))return canonical.get(mesh);
 const a=mesh.instanceMatrix,n=mesh.count,base=a.array.slice(0,n*16),heights=new Float32Array(n),order=new Uint32Array(n);
 for(let i=0;i<n;i++){order[i]=i;heights[i]=base[i*16+13];}
 const state={base,heights,order,active:false,revision:0,version:a.version};canonical.set(mesh,state);return state;
}
export const apronAnchorRows=mesh=>canonical.get(mesh);
export function applyApronAnchorRows(mesh,active,nextHeight){
 const state=canonical.get(mesh);if(!state)return false;
 const attr=mesh.instanceMatrix,a=attr.array,{base,heights,order}=state;
 if(active!==state.active){
  state.active=active;state.revision++;
  for(let i=0;i<heights.length;i++){const p=i*16,y=base[p+13];heights[i]=active?nextHeight(base[p+12],y,base[p+14]):y;}
 }else if(state.version===attr.version)return true;
 let changed=false;
 for(let i=0;i<mesh.count;i++){const at=i*16+13,y=heights[order[i]];if(a[at]!==y){a[at]=y;changed=true;}}
 if(changed)attr.needsUpdate=true;
 state.version=attr.version;return true;
}
// The only compaction owner supplies immutable row IDs. Restoring a group
// uses the same canonical IDs and the current true TIN height, never a
// snapshot of a possibly previously seated transform.
export function writeApronAnchorRow(state,attribute,dst,src){
 if(!state)return;
 state.order[dst]=src;attribute.array[dst*16+13]=state.heights[src];
}
export function restoreApronAnchorRows(state,attribute,n){
 if(!state)return;
 for(let i=0;i<n;i++)writeApronAnchorRow(state,attribute,i,i);
}
