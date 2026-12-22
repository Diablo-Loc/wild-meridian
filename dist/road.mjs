// One partitioned surface. Paint and gravel are adjacent to asphalt, not layered on top.
import * as T from './vendor/three.module.min.js';
import {roadFinish} from './road-surface.mjs';
import {HALF,fb,noise,roadHeight,roadX} from './world.mjs';

const step=5;
const bands=[
 [-5.48,-4.04,'gravel'],[-4.04,-3.55,'fringe'],[-3.55,-3.44,'edge'],
 [-3.44,-.055,'lane'],[-.055,.055,'dash'],[.055,3.44,'lane'],
 [3.44,3.55,'edge'],[3.55,4.04,'fringe'],[4.04,5.48,'gravel']
];
const palette=Object.fromEntries(Object.entries({
 gravel:0x716c5e,fringe:0x57564f,edge:0xbbb7a4,lane:0x50504b,dash:0xbcbaa7
}).map(([k,c])=>[k,new T.Color(c)]));
export const roadPainted=(segment)=>segment%7<=2;
// Crown falls away from the painted center by ~1.3%, then drops a little
// more through the unpaved shoulder. Road grade and route stay unchanged.
export function roadSkinHeight(z,offset){
 const d=Math.abs(offset);
 return roadHeight(z)+.112-.047*Math.max(0,Math.min(d,3.55)-.055)/3.495
  -.033*Math.max(0,(d-3.55)/1.93);
}
function crossSection(z,offset){
 const x=roadX(z),side=Math.sign(offset),d=Math.abs(offset);
 const ripple=(fb(x/67,z/21)-.5)*.43;
 const skirt=d>5? offset+side*ripple : offset;
 const y=roadSkinHeight(z,offset);
 return [x+skirt,y,z];
}
// Under a road crossing a coarse grid cell, interpolated terrain can be
// higher than the real grade even if the collision surface is correct.
export function roadGroundGrader(xs,zs){
 const rowBounds=zs.map(()=>({left:Infinity,right:-Infinity,cut:0}));
 for(let j=0;j+1<zs.length;j++){
  const a=zs[j],b=zs[j+1],lo=Math.max(a,-HALF),hi=Math.min(b,HALF);
  if(hi<lo)continue;
  let left=Infinity,right=-Infinity,cut=0;
  const points=[lo,hi];
  for(let z=-HALF+Math.ceil((lo+HALF)/step)*step;z<hi;z+=step)points.push(z);
  for(const z of points){
   const segment=Math.floor((z+HALF)/step),start=-HALF+segment*step;
   const t=(z-start)/step;
   const X=roadX(start)*(1-t)+roadX(start+step)*t;
   const y=roadHeight(start)*(1-t)+roadHeight(start+step)*t;
   const linear=roadHeight(a)+(roadHeight(b)-roadHeight(a))*(z-a)/(b-a);
   left=Math.min(left,X-5.75);right=Math.max(right,X+5.75);
   cut=Math.max(cut,linear-y);
  }
  for(const row of [rowBounds[j],rowBounds[j+1]]){
   row.left=Math.min(row.left,left);row.right=Math.max(row.right,right);
   row.cut=Math.max(row.cut,cut);
  }
 }
 const rowHeights=zs.map(roadHeight);
 return (i,j,y)=>{
  const row=rowBounds[j];
  if(xs[Math.max(0,i-1)]>row.right||xs[Math.min(xs.length-1,i+1)]<row.left)return y;
  return Math.min(y,rowHeights[j]-row.cut-.02);
 };
}
export function roadGeometry(){
 const positions=[],colors=[],indices=[],uv=[],surfaceData=[],strokes=new T.Color();
 for(let i=0,z=-HALF;z<HALF;i++,z+=step) for(const [l,r,raw] of bands){
  const kind=raw==='dash'&&!roadPainted(i)?'lane':raw;
  const index=positions.length/3;
  const ends=[z,Math.min(HALF,z+step)];
  for(const Z of ends)for(const s of [l,r]){
   positions.push(...crossSection(Z,s));
   const x=roadX(Z)+s;
   const aggregate=fb(x/10+8,Z/21)*.61+noise(x/2.9,Z/2.9)*.39;
   const shade=kind==='gravel'?.68+.44*aggregate:kind==='lane'?.88+.25*aggregate:.83+.26*aggregate;
   strokes.copy(palette[kind]).multiplyScalar(shade);
   colors.push(strokes.r,strokes.g,strokes.b);
   uv.push(x/3.1,Z/3.1);
   surfaceData.push(s,kind==='lane'?0:kind==='edge'||kind==='dash'?2:1);
  }
  indices.push(index,index+2,index+1,index+1,index+2,index+3);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('roadSurface',new T.Float32BufferAttribute(surfaceData,2));
 g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}
export function addRoad(scene){
 const surface=new T.Mesh(roadGeometry(),roadFinish());
 surface.name='Mountain road / worn asphalt and gravel';scene.add(surface);
 return surface;
}
