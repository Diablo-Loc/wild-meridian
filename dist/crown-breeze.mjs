// A travelling mountain breeze for the crowns actually shown at Đèo Gió.
// Deform a branch and its attached needle clusters as one elastic limb.
// Nothing writes root transforms, terrain, camera state, pixels or shadow maps.
const montane=/^Montane (?:fir|pine)-(?:near|mid)$/;
const east='East apron fir / source boughs';
// The open east apron is a middle-distance landscape: its large trees are
// mainly 60–130 m from the overlook (the near stems are mostly saplings).
// A west-forest 60 m radius freezes every visible mature east crown. Wind
// in open terrain is lightly stronger than beneath the sheltered canopy.
const sheltered={inner2:900,outer2:3600,amplitude:1},exposed={inner2:10000,outer2:25600,amplitude:1.25};
const profile=keyed=>keyed?sheltered:exposed;
const cut=(a,b,v)=>{const f=Math.max(0,Math.min(1,(v-a)/(b-a)));return f*f*(3-2*f);};
const wave=t=>{const q=Math.abs(2*(t-Math.floor(t))-1);return 2*q*q*(3-2*q)-1;};

// Source shape oracle, in normalized mesh units. windX/Z are the prevailing
// world wind's projections onto the species instance's horizontal axes.
export function branchDelta(x,y,z,rootX,rootZ,time,distance,windX,windZ,strength=1,keyed=true){
 const f=profile(keyed);
 const radius=x*x+z*z,weight=cut(.0016,.030,radius)*cut(.17,.50,y)*(1-cut(f.inner2,f.outer2,distance*distance))*strength*f.amplitude;
 if(weight===0)return [0,0,0];
 const a=wave(rootX*.022+rootZ*.011-time*.194-y*.09-(x*windX+z*windZ)*.31);
 const b=wave(rootX*.039-rootZ*.027-time*.331+y*.19+x*.47-z*.43);
 const bend=weight*(.0108*a+.0034*b);
 return [windX*bend,-weight*(.0024*a+.0017*b),windZ*bend];
}
// v58's rooted stem is in the trailing vertex interval. The model builders
// and grafts preserve that ordering. If a future asset cannot certify its
// woody core, leave its entire mesh still instead of bending root flares.
const stemBounds=new WeakMap();
export function firstStem(g){
 if(stemBounds.has(g))return stemBounds.get(g);
 const mask=g.getAttribute('wmBoleMask'),part=g.getAttribute('wmPart');
 if(!part)return 0;
 let end=part.count;
 if(mask){let seen=false;if(mask.count!==end)end=0;else for(let i=0;i<mask.count;i++){
  if(mask.getX(i)){if(!seen)end=i;seen=true;}else if(seen){end=0;break;}
 }}
 stemBounds.set(g,end);return end;
}
function source(keyed){
 const p=profile(keyed),gain=keyed?'':'*1.25';
 return `#if defined(USE_INSTANCING) && __VERSION__ >= 300
 if(wmCrownAir.y>0. && position.y>.17 ${keyed?'&& gl_VertexID<wmCrownStem && wmPart!=1.0':''}){
  vec2 root=instanceMatrix[3].xz, d=root-wmCrownAir.zw;
  float ds=dot(d,d),rr=dot(position.xz,position.xz);
  if(ds<${p.outer2}. && rr>.0016){
   // Trunks and within-limb junctions are fixed. No per-vertex trig,
   // texture reads, derivatives or displacement along the ground plane.
   vec2 W=vec2(.89442719,.44721360);
   vec2 axis=vec2(dot(instanceMatrix[0].xz,W),dot(instanceMatrix[2].xz,W));
   axis*=inversesqrt(max(.0001,dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz)));
   float t=wmCrownAir.x,weight=smoothstep(.0016,.030,rr)*smoothstep(.17,.50,position.y)*(1.-smoothstep(${p.inner2}.,${p.outer2}.,ds))*wmCrownAir.y${gain};
   vec2 phase=vec2(dot(root,vec2(.022,.011))-t*.194-position.y*.09-dot(position.xz,axis)*.31,
                   dot(root,vec2(.039,-.027))-t*.331+dot(position,vec3(.47,.19,-.43)));
   vec2 q=abs(2.*fract(phase)-1.),w=2.*q*q*(3.-2.*q)-1.;
   transformed.xz+=axis*(weight*dot(w,vec2(.0108,.0034)));
   transformed.y-=weight*dot(w,vec2(.0024,.0017));
  }
 }
 #endif
 #include <project_vertex>`;
}
const project='#include <project_vertex>';
export function createCrownBreeze(scene){
 const air={value:new Float32Array(4)},materials=new WeakMap(),targets=new Map();let childCount=-1,frame=0;
 const register=o=>{if(!o?.isInstancedMesh)return;
  if(!targets.has(o)&&(montane.test(o.name)||o.name===east))targets.set(o,null);
 };
 function install(m,g,keyed){
  if(!m||Array.isArray(m))return;
  let state=materials.get(m);
  if(state){if(keyed)state.stem.value=firstStem(g);return;}
  state={stem:{value:keyed?firstStem(g):0}};materials.set(m,state);
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(s,r){previous.call(this,s,r);
   s.uniforms.wmCrownAir=air;if(keyed)s.uniforms.wmCrownStem=state.stem;
   s.vertexShader='uniform vec4 wmCrownAir;\n'+(keyed?'uniform int wmCrownStem;\n':'')+s.vertexShader.replace(project,source(keyed));
  };
  m.customProgramCacheKey=()=>key+':rooted-crown-breeze-'+(keyed?'1:1':'2:0');
  m.needsUpdate=true;
 }
 function update(x,z,t,strength){
  // This shipped Three revision does not emit Scene.childadded. Several
  // batches are named just after add in the same stack. Scan on structural
  // change; a low-frequency safety scan catches remove+add at equal length.
  if(childCount!==scene.children.length||(++frame&127)===0){
   childCount=scene.children.length;for(const o of scene.children)register(o);
   for(const o of targets.keys())if(o.parent!==scene)targets.delete(o);
  }
  air.value[0]=t;air.value[1]=strength;air.value[2]=x;air.value[3]=z;
  for(const [o,last]of targets){
   // Healthy crown grafts can replace geometry, leaf and/or shadow
   // materials WHILE STANDING STILL, with no change in scene child count.
   if(last&&last[0]===o.geometry&&last[1]===o.material&&last[2]===o.customDepthMaterial)continue;
   const keyed=montane.test(o.name);
   install(o.material,o.geometry,keyed);install(o.customDepthMaterial,o.geometry,keyed);
   targets.set(o,[o.geometry,o.material,o.customDepthMaterial]);
  }
 }
 return {update,get tracked(){return targets.size;}};
}
