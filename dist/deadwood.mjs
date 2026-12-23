// Natural windthrow and snapped wood at the edges of established forest.
// Local coordinates conform to drawn ground; nothing crosses the route.
import * as T from './vendor/three.module.min.js';
import {roadX,WATER,LAKE_WALK_Z,seedRand} from './world.mjs';
export function deadwoodPlanting(ground,trees,rocks,limit=76){
 const rng=seedRand(169107),bins=new Map(),out=[],cell=9;
 const put=(x,z,r)=>{const k=Math.floor(x/cell)+':'+Math.floor(z/cell);if(!bins.has(k))bins.set(k,[]);bins.get(k).push([x,z,r]);};
 for(const [x,,z,w] of trees)put(x,z,Math.max(.45,w*.077));
 for(const [x,,z,w] of rocks)put(x,z,w*.90);
 function clear(x,z,r){
  const a=Math.floor(x/cell),b=Math.floor(z/cell);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const [X,Z,R] of bins.get((a+i)+':'+(b+j))??[])if(Math.hypot(x-X,z-Z)<r+R)return false;
  return true;
 }
 const anchors=trees.filter(([x,,z,w])=>z>-430&&z<660&&w>8&&Math.abs(x-roadX(z))>11&&Math.abs(x-roadX(z))<49).map(t=>[rng(),t]).sort((a,b)=>a[0]-b[0]);
 for(const [,tree] of anchors){
  if(out.length>=limit)break;
  const [tx,,tz,w]=tree;
  if(out.some(v=>Math.hypot(v.x-tx,v.z-tz)<12))continue;
  for(let tries=0;tries<14;tries++){
   const a=rng()*Math.PI*2,dist=2.2+rng()*5.2,x=tx+Math.cos(a)*dist,z=tz+Math.sin(a)*dist;
   const dir=rng()*Math.PI*2,dx=Math.cos(dir),dz=Math.sin(dir),length=3.25+5.7*rng(),r=.21+.27*rng(),samples=[];
   let ok=true;
   for(let i=0;i<=8;i++){
    const f=i/8,X=x+dx*length*f,Z=z+dz*length*f,y=ground(X,Z),d=X-roadX(Z);
    if(!Number.isFinite(y)||y<WATER+2.2||Math.abs(d)<10.8||Math.abs(d)>63||d>0&&(Z>510||Math.abs(Z-LAKE_WALK_Z)<51)||!clear(X,Z,r+.50)){ok=false;break;}
    if(samples.length&&Math.abs(y-samples.at(-1)[1])>length/8*.57){ok=false;break;}
    samples.push([X,y,Z]);
   }
   if(!ok)continue;
   // Integrate the valley floor profile into a gently sagging trunk.
   const first=samples[0][1],last=samples[8][1];
   if(samples.some((p,i)=>Math.abs(p[1]-(first+(last-first)*i/8))>r*.77))continue;
   out.push({x,z,dx,dz,length,r,samples,seed:Math.floor(rng()*0xffffffff),tint:.73+.27*rng()});
   for(const p of samples)put(p[0],p[2],r+.36);
   break;
  }
 }
 return out;
}
function buffer(){return {p:[],c:[],uv:[]};}
function emit(b,a,c,d,color,uvA=[0,0],uvC=[0,0],uvD=[0,0]){
 for(const [v,uv] of [[a,uvA],[c,uvC],[d,uvD]]){b.p.push(...v);b.c.push(color.r,color.g,color.b);b.uv.push(...uv)}
}
function geometry(b){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function deadwoodMeshes(plants){
 const bark=buffer(),end=buffer(),sides=9;
 for(const p of plants){
  const rng=seedRand(p.seed),tone=new T.Color(0xb0a291).multiplyScalar(p.tint),rot=rng()*6.283,scale=Array.from({length:sides},()=>.82+.31*rng());
  const center=(i)=>{const [x,y,z]=p.samples[i],f=i/8;return new T.Vector3(x,y+p.r*(.84-.51*f),z);};
  const A=center(0),B=center(8),axis=B.clone().sub(A).normalize(),side=new T.Vector3(-p.dz,0,p.dx),up=side.clone().cross(axis).normalize();
  const rings=Array.from({length:9},(_,i)=>Array.from({length:sides},(_,j)=>{
   const a=rot+Math.PI*2*j/sides,rad=p.r*(1-.57*i/8)*scale[j]*(.92+.16*rng());
   return center(i).addScaledVector(side,Math.cos(a)*rad).addScaledVector(up,Math.sin(a)*rad);
  }));
  for(let i=0;i<8;i++)for(let j=0;j<sides;j++){
   const k=(j+1)%sides,u=j/sides,v=(j+1)/sides,y=i*p.length/8/.75,z=(i+1)*p.length/8/.75;
   const col=tone.clone().multiplyScalar(.80+.25*rng());
   emit(bark,rings[i][j],rings[i][k],rings[i+1][j],col,[u,y],[v,y],[u,z]);
   emit(bark,rings[i][k],rings[i+1][k],rings[i+1][j],col,[v,y],[v,z],[u,z]);
  }
  // Exposed, uneven old fracture: concentric end-grain plus decayed heartwood.
  for(const [i,origin] of [[0,A],[8,B]]){
   const sign=i===0?-1:1,rad=i===0?1:.43,wood=new T.Color(i===0?0x9d8157:0xaf946b).multiplyScalar(.84+.13*rng());
   const centerPoint=origin.clone().addScaledVector(axis,sign*p.r*.05);
   const gr=[.13,.35,.46,.66,.77,.92,1];
   for(let k=0;k<gr.length;k++)for(let j=0;j<sides;j++){
    const h=(j+1)%sides,hi=gr[k],lo=gr[k-1]??0;
    const R=(j,f)=>centerPoint.clone().lerp(rings[i][j],f).addScaledVector(axis,sign*p.r*.12*Math.sin(j*2.4)*f*(1-f));
    const color=wood.clone().multiplyScalar(k%2?.69:1.08);
    const a=R(j,lo),b=R(j,hi),c=R(h,hi),d=R(h,lo);
    if(sign<0){emit(end,a,b,c,color);if(lo)emit(end,a,c,d,color);}else{emit(end,a,c,b,color);if(lo)emit(end,a,d,c,color);}
   }
  }
  // Broken branch stubs; short and tapered, not symmetric cylinder ornaments.
  const branchCount=2+Math.floor(rng()*4);
  for(let k=0;k<branchCount;k++){
   const i=2+Math.floor(rng()*5),j=Math.floor(rng()*sides),root=rings[i][j],rad=p.r*(.16+.16*rng());
   const outward=root.clone().sub(center(i)).normalize(),tip=root.clone().addScaledVector(outward,p.r*(1.15+1.4*rng())).addScaledVector(axis,p.r*(.55+.95*rng()));
   if(tip.y<root.y-.02)continue;
   const bx=tip.clone().sub(root).normalize(),by=new T.Vector3(0,1,0).cross(bx).normalize(),bz=bx.clone().cross(by);
   const points=(origin,r)=>Array.from({length:5},(_,n)=>origin.clone().addScaledVector(by,Math.cos(n*6.283/5)*r).addScaledVector(bz,Math.sin(n*6.283/5)*r));
   const lower=points(root,rad),upper=points(tip,rad*.46);
   for(let j=0;j<5;j++){const h=(j+1)%5;emit(bark,lower[j],lower[h],upper[j],tone,[j/5,0],[h/5,0],[j/5,1]);emit(bark,lower[h],upper[h],upper[j],tone,[h/5,0],[h/5,1],[j/5,1]);emit(end,tip,upper[j],upper[h],new T.Color(0xa48b67));}
  }
 }
 return {bark:geometry(bark),end:geometry(end)};
}
export function createDeadwood(scene,ground,trees,rocks,material,limit=38){
 const plants=deadwoodPlanting(ground,trees,rocks,limit),g=deadwoodMeshes(plants);
 const woodMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
 material.side=T.DoubleSide;material.vertexColors=true;
 for(const [geo,mat,name] of [[g.bark,material,'Fallen spruce / flaking bark'],[g.end,woodMaterial,'Fallen spruce / exposed end grain']]){
  if(!geo.attributes.position.count)continue;const mesh=new T.Mesh(geo,mat);mesh.name=name;scene.add(mesh);
 }
 return {count:plants.length,triangles:(g.bark.attributes.position.count+g.end.attributes.position.count)/3,materials:[material,woodMaterial]};
}
