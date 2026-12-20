import * as T from './vendor/three.module.min.js';import {HALF,WATER,terrain,roadX,fb,noise,seedRand,clamp,smooth,stops,lakeWalk,dolomiteColorWeight} from './world.mjs';
import {surface} from './materials.mjs';
import {tuftGeometry,shoreTufts} from './understory.mjs';
import {buildForest} from './forest.mjs';
import {stoneGeometry,coastalStones,rockClearance} from './stone.mjs';
import {contactRegion,makeContactAtlas,stoneContact,rootContact,applyGroundContact} from './ground-contact.mjs';
const rand=seedRand(280720),color=new T.Color(),v=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),m=new T.Matrix4(),sz=new T.Vector3();
const mat=(col)=>new T.MeshStandardMaterial({color:col,roughness:.94});function obj(geo,ma,x,y,z,g){let a=new T.Mesh(geo,ma);a.position.set(x,y,z);g.add(a);return a}
// Use the same world coordinates at every LOD. The base mesh spends
// vertices near the walking area instead of repeating a 20 m grid at the bank.
function focusAxis(i,n,extent,center){
 const a=Math.round(n*.27),b=Math.round(n*.73),lo=center-205,hi=center+205;
 return i<a?-extent+(lo+extent)*i/a:i<b?lo+(hi-lo)*(i-a)/(b-a):hi+(extent-hi)*(i-b)/(n-b);
}
function planeMesh(n,extent,getY,getColor){let p=[],c=[],idx=[];for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){let X=focusAxis(x,n,extent,-275),Z=focusAxis(z,n,extent,-85),Y=getY(X,Z);p.push(X,Y,Z);getColor(X,Y,Z,color);c.push(color.r,color.g,color.b);if(x<n&&z<n){let i=z*(n+1)+x;idx.push(i,i+n+1,i+1,i+1,i+n+1,i+n+2)}}let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setIndex(idx);geo.computeVertexNormals();return geo}
function addInst(scene,geo,material,arr,base){if(!arr.length)return;let o=new T.InstancedMesh(geo,material,arr.length);arr.forEach(([x,y,z,h,r,sy=h,k=1],i)=>{q.setFromAxisAngle(axis,r);sz.set(h,sy,h);o.setMatrixAt(i,m.compose(v.set(x,y,z),q,sz));if(base){color.set(base).multiplyScalar(k);o.setColorAt(i,color)}});o.computeBoundingSphere();scene.add(o);return o}
export function createLand(scene){
 const moss=new T.Color(0x727956),meadow=new T.Color(0xa3a064),pine=new T.Color(0x4d624a),rock=new T.Color(0x797b70),dolomite=new T.Color(0xac9b84),shore=new T.Color(0xaaa78e),wetShore=new T.Color(0x777963),snow=new T.Color(0xd0d4cc);
 const ground=planeMesh(256,HALF+120,terrain,(x,y,z,c)=>{let k=fb(x/105,z/105),s=Math.hypot(terrain(x+4,z)-y,terrain(x,z+4)-y)/4;c.copy(moss).lerp(meadow,smooth(.43,.80,k)).lerp(pine,smooth(.54,.81,fb(x/330+11,z/330))*.83).lerp(rock,smooth(.28,.88,s)).lerp(shore,1-smooth(21,31,y)).lerp(wetShore,(1-smooth(WATER+.1,WATER+1.65,y))*.68).lerp(snow,smooth(290,380,y)*.6).lerp(dolomite,dolomiteColorWeight(x,y,z,s)).multiplyScalar(.76+.39*k)});
 let uv=[],P=ground.attributes.position;for(let i=0;i<P.count;i++)uv.push(P.getX(i)/4.5,P.getZ(i)/4.5);ground.setAttribute('uv',new T.Float32BufferAttribute(uv,2));const groundMaterial=surface('forest_ground_04',{vertexColors:true,color:0xd4cdbe,relief:.66});scene.add(new T.Mesh(ground,groundMaterial));
 // Several independently seeded ridge faces; attenuated by aerial perspective.
 let mp=[],mc=[],mi=[];for(let ring=0;ring<3;ring++){let n=192,rows=13;for(let l=0;l<=rows;l++)for(let j=0;j<=n;j++){let a=j/n*Math.PI*2,rr=2350+ring*690+l*82;let dx=Math.cos(a),dz=Math.sin(a), px=dx*(3.6+ring*.6)+ring*14,pz=dz*4.35+20+ring*5, peak=365+ring*95+Math.max(.03,fb(px,pz))**1.48*1550+Math.abs(Math.sin(a*8+ring)+.7*Math.cos(a*13+3))*135;
 let y=-145+peak*.71*(l/rows)**.94+((noise(dx*35+l*.27+ring*4,dz*38+l*.19)-.5)*165)*(l/rows);let X=dx*rr,Z=dz*rr;mp.push(X,y,Z);
 let snowLine=480+ring*40+90*noise(dx*9,dz*9)+85*Math.sin(a*21);color.set(0x666e70).lerp(new T.Color(0xa2a398),.36+.28*Math.sin(a*19+fb(dx*17,dz*17)*13)).lerp(new T.Color(0xe2e4de),smooth(snowLine,snowLine+145,y)*(.68+.32*noise(px*9+l*.33,pz*9))).multiplyScalar(.89+.22*noise(dx*42+l*.28,dz*48));mc.push(color.r,color.g,color.b);
 if(j<n&&l<rows){let i=ring*(n+1)*(rows+1)+l*(n+1)+j;mi.push(i,i+1,i+n+1,i+1,i+n+2,i+n+1)}}}
 let mg=new T.BufferGeometry();mg.setAttribute('position',new T.Float32BufferAttribute(mp,3));mg.setAttribute('color',new T.Float32BufferAttribute(mc,3));mg.setIndex(mi);mg.computeVertexNormals();scene.add(new T.Mesh(mg,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true,roughness:1})));
 // Road ribbon + edge lines follow the real collision surface, across the map.
 const ribbon=(offset,width,ma,chunk=false)=>{let p=[],idx=[];for(let i=0;i<940;i++){if(chunk&&(i%7>2))continue;let z=-HALF+i*5;if(z>=HALF)break;let j=p.length/3;for(const Z of [z,z+5])for(const d of [-.5,.5]){let X=roadX(Z)+offset+width*d;p.push(X,terrain(X,Z)+.11+(chunk?.035:Math.abs(offset)>2?.025:0),Z)}idx.push(j,j+2,j+1,j+1,j+2,j+3)}let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();scene.add(new T.Mesh(g,ma))};ribbon(0,11.0,mat(0x8a8878));ribbon(0,8.0,mat(0x4b4c49));ribbon(-3.57,.12,mat(0xd8cfc1));ribbon(3.57,.12,mat(0xd8cfc1));ribbon(0,.13,mat(0xe1cca2),true);
 let trees=[],rocks=[],posts=[],grass=[];const place=(x,z)=>{let y=terrain(x,z);if((x>roadX(z)+4&&x<roadX(z)+36&&Math.abs(z-stops[1].z)<29)||(x>roadX(z)+5&&Math.abs(z-635)<105&&x<roadX(z)+190)||y<WATER+2.1||Math.abs(x-roadX(z))<12||Math.abs(x-roadX(z))<24&&Math.abs(z-635)<22)return;let k=fb(x/280+17,z/280),h=(6+rand()*10)*(k+.55),r=rand()*6.28;if(k<.34||rand()<.12)return;trees.push([x,y-.45,z,h,r,h,.75+.35*rand()])};
 for(let i=0;i<9600;i++)place((rand()*2-1)*HALF,(rand()*2-1)*HALF);for(let i=0;i<1400;i++){let z=(rand()*2-1)*2100;place(roadX(z)+(rand()<.5?-1:1)*(12+rand()*126),z)}
 // Open up the footpath and lake view, frame it with asymmetrical groups
 // rather than random stems on the deck or an evenly planted avenue.
 const start=lakeWalk()[0];
 for(const [dx,dz,h,r] of [
  [6,-8,14,1.3],[11,-15,18,2.6],[14,-20,10,4.2],[3,-24,16,5.8],
  [6,11,10,3.7],[10,17,15,5.2],[17,20,12,1.7],[8,24,18,4.8],
 ]){
  const x=start.x+dx,z=start.z+dz,y=terrain(x,z);
  if(y>WATER+1)trees.push([x,y-.015,z,h,r,h,.88+.12*Math.sin(r)]);
 }
 const forest=buildForest(scene,trees);
 forest.update(roadX(stops[0].z),stops[0].z);
 const shoreWalk=lakeWalk(), nearShore=coastalStones(shoreWalk);
 for(let i=0;i<2700;i++){
  const x=(rand()*2-1)*2000,z=(rand()*2-1)*2000,y=terrain(x,z);
  if(y<WATER-1||Math.abs(x-roadX(z))<8)continue;
  const r=(.7+rand()**2*8)*(y<WATER+7?1.38:1),turn=rand()*6.28,sy=r*(.45+.52*rand()),tint=.68+.4*rand();
  if(!rockClearance(x,z,r,shoreWalk))continue;
  if(Math.abs(z-shoreWalk[0].z)<34&&Math.abs(x-shoreWalk.at(-1).x)<43)continue;
  rocks.push([x,y,z,r,turn,sy,tint]);
 }
 rocks.push(...nearShore);
 const contact=makeContactAtlas(contactRegion(shoreWalk),[...rocks.map(stoneContact),...trees.map(rootContact)]);
 applyGroundContact(groundMaterial,contact);
 const strata=surface('mossy_rock',{color:0xd8d4be,relief:.54,vertexColors:true});
 for(let j=0;j<3;j++){
  const obj=addInst(scene,stoneGeometry(j),strata,rocks.filter((_,i)=>i%3===j),0xffffff);
  if(obj)obj.name='Stratified rock '+j;
 }
 for(let z=-HALF+10;z<HALF;z+=38)for(let side of [-1,1]){let x=roadX(z)+side*5.2;posts.push([x,terrain(x,z)+.48,z,.17,0,1.02])}addInst(scene,new T.BoxGeometry(1,1,1),mat(0xc6c8ba),posts);
 // Rust-coloured trail markers at the overlooks give a human scale in both camera modes.
 for(const stop of stops){let z=stop.z-8,x=roadX(z)+6.4,y=terrain(x,z),pole=obj(new T.CylinderGeometry(.11,.16,2.85,8),mat(0x584235),x,y+1.43,z,scene);obj(new T.BoxGeometry(2.1,.79,.15),mat(0x936043),x,y+2.30,z,scene)}
 addLakesideWalk(scene);
 // Lighter curved grasses for the broad roadside, hand-shaped foreground at the lookout.
 const blades=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
 const localTufts=shoreTufts(shoreWalk,nearShore);
 for(let i=0;i<4760;i++){
  const z=(rand()*2-1)*HALF,x=roadX(z)+(rand()<.5?-1:1)*(6.6+rand()**2*65),y=terrain(x,z);
  if(y<WATER+1||(Math.abs(z-shoreWalk[0].z)<30&&Math.abs(x-shoreWalk.at(-1).x)<40))continue;
  const sx=.70+rand()*.9,sy=.50+rand()*1.03;
  grass.push([x,y-.04,z,sx,rand()*6.28,sy,.82+.20*rand()]);
 }
 const roadside=addInst(scene,tuftGeometry(0,true),blades,grass,0xffffff);roadside.name='Roadside grass';
 for(let i=0;i<3;i++){
  const patch=addInst(scene,tuftGeometry(i),blades,localTufts.filter((_,j)=>j%3===i),0xffffff);
  if(patch)patch.name='Lakeside sedges '+i;
 }
 return {updateForest:forest.update,cellCount:forest.cellCount,treeCount:trees.length,rockCount:rocks.length,shoreRockCount:nearShore.length,contactFootprints:contact.footprintsUsed,shoreTufts:localTufts.length,grassTriangles:grass.length*21+localTufts.length*65,walkLength:lakeWalk().at(-1).x-lakeWalk()[0].x}
}
function addLakesideWalk(scene){
 const points=lakeWalk(), positions=[],uv=[],indices=[];
 for(let i=0;i<points.length;i++){
  const {x,z}=points[i];
  for(const k of [-1,1]){
   const zz=z+k*(.76+.12*Math.sin(i*.81));
   positions.push(x,terrain(x,zz)+.04,zz);uv.push(x/2.4,zz/2.4);
  }
  if(i>0){const j=(i-1)*2;indices.push(j,j+1,j+2,j+1,j+3,j+2)}
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(indices);geo.computeVertexNormals();
 scene.add(new T.Mesh(geo,surface('mossy_rock',{color:0xa7a291,relief:.32,side:T.DoubleSide})));
 // Low viewing deck, kept on land; swimming/boat mechanics are not implied.
 const end=points.at(-1), deck=new T.Group();deck.name='Lakeside lookout';scene.add(deck);
 const b0=mat(0x685341),b1=mat(0x75604c),post=mat(0x4c3f33);
 for(let i=0;i<18;i++){
  const x=end.x-4.6+i*.248,z=end.z;
  obj(new T.BoxGeometry(.237,.09,2.9),i%4===0?b0:b1,x,terrain(x,z)+.09,z,deck);
 }
 for(const i of [0,1,2,3]){
  const x=end.x-4.35+i*1.27,z=end.z+1.47,y=terrain(x,z);
  obj(new T.BoxGeometry(.13,1.05,.13),post,x,y+.56,z,deck);
 }
 const cx=end.x-2.45,rz=end.z+1.47;
 obj(new T.BoxGeometry(4.1,.105,.12),b0,cx,terrain(cx,rz)+.99,rz,deck);

}
export function makeCar(scene){const g=new T.Group(),chassis=mat(0xc7a678),dark=mat(0x262c30),chrome=mat(0x818580),glass=new T.MeshStandardMaterial({color:0x40545c,roughness:.23,metalness:.3}),lamp=new T.MeshStandardMaterial({color:0xffdab4,emissive:0xf6b778,emissiveIntensity:.55});
 const box=(w,h,d,x,y,z,ma)=>obj(new T.BoxGeometry(w,h,d),ma,x,y,z,g);
 box(2.06,.63,4.12,0,.84,0,chassis);box(1.9,.50,1.81,0,1.23,-.97,chassis);box(1.89,.98,1.94,0,1.59,.56,glass);box(1.97,.16,2.06,0,2.11,.58,chassis);for(const x of [-.98,.98]){for(const z of [-.39,.55,1.49])box(.09,.94,.1,x,1.61,z,chassis);box(.12,.17,.34,x*1.12,1.45,-.39,dark);box(.12,.12,1.92,x*1.08,.51,.2,dark)}box(2.09,.16,.22,0,.60,-2.04,chrome);box(2.09,.16,.22,0,.60,2.04,chrome);box(1.05,.25,.08,0,.96,-2.08,dark);
 let wheelG=new T.CylinderGeometry(.45,.45,.24,14);for(const x of [-1.04,1.04])for(const z of [-1.27,1.32]){let w=obj(wheelG,dark,x,.48,z,g);w.rotation.z=Math.PI/2;let hub=obj(new T.CylinderGeometry(.23,.23,.255,10),chrome,x,.48,z,g);hub.rotation.z=Math.PI/2}for(const x of [-.76,.76]){box(.40,.20,.09,x,1.03,-2.08,lamp);box(.30,.16,.08,x,1.00,2.08,mat(0xa33224))}
 const spare=obj(new T.CylinderGeometry(.39,.39,.19,14),dark,0,1.04,2.16,g);spare.rotation.x=Math.PI/2;for(const x of [-.64,.64])box(.06,.08,1.73,x,2.24,.55,dark);scene.add(g);return g}
export function makeHiker(scene){let g=new T.Group(),coat=mat(0xbf6745),skin=mat(0xb7876b),dark=mat(0x39474c),pack=mat(0x68704c);obj(new T.SphereGeometry(.17,12,9),skin,0,1.62,0,g);obj(new T.SphereGeometry(.19,12,9,0,Math.PI*2,0,1.55),dark,0,1.66,0,g);obj(new T.CapsuleGeometry(.195,.30,3,9),coat,0,1.15,0,g);obj(new T.BoxGeometry(.35,.44,.18),pack,0,1.23,.20,g);
 let legs=[],arms=[];for(let s of [-1,1]){let hip=new T.Group();hip.position.set(s*.12,.92,0);g.add(hip);obj(new T.CapsuleGeometry(.095,.58,3,7),dark,0,-.41,0,hip);obj(new T.BoxGeometry(.16,.13,.28),dark,0,-.79,-.035,hip);legs.push(hip);let sh=new T.Group();sh.position.set(s*.23,1.40,0);g.add(sh);obj(new T.CapsuleGeometry(.075,.39,3,7),coat,0,-.24,0,sh);arms.push(sh)}g.userData.step=(t,p)=>{for(let i=0;i<2;i++){legs[i].rotation.x=Math.sin(t+i*Math.PI)*.58*p;arms[i].rotation.x=-legs[i].rotation.x*.73}};scene.add(g);return g}

