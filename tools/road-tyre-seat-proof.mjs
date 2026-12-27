// Exact checked-in tyre vertices after real Three.js root, steering and roll
// transformations vs the triangles in the unmodified road draw. No browser/FPS claims.
import * as T from '../dist/vendor/three.module.min.js';
import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';
import {roadGeometry} from '../dist/road.mjs';import {terrain,roadX,spawn,stops} from '../dist/world.mjs';
import {parseVehicle,fitHeroFooting} from '../dist/vehicle-hero.mjs';
import {makeRoadReceiver,makeRoadTyreSeat} from '../dist/road-tyre-seat.mjs';
const scale=2.59/2.97;
export function measure(){
 const b=readFileSync(new URL('../dist/media/expedition-suv/vehicle.bin',import.meta.url)),model=parseVehicle(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
 const geometry=roadGeometry(),seat=makeRoadTyreSeat(geometry),road=makeRoadReceiver(geometry),q={};
 // Pixel-space screenshot can misread this sign. Negative gap = rubber below actual asphalt.
 const samples=[];const dates=stops.map((p,i)=>[p.name,spawn(i).z+3,1,Math.atan((roadX(p.z-2)-roadX(p.z+3))/5)]);
 dates.push(['Đèo Gió / literal',638,1,.05],['road centre',195,0,-.1],['outer lane',320,-2.05,.25],['curve reverse',-850,.65,2.73],['crown diagonal',930,-.15,-1.11],['return',-1230,-1.1,3.06]);
 const o=new T.Vector3(),v=new T.Vector3();
 for(const [name,z,offset,yaw] of dates)for(const level of ['near','far'])for(const [spin,steer] of [[0,0],[1.91,-.34],[4.21,.47]]){
  const x=roadX(z)+offset,prior=fitHeroFooting(x,z,yaw,terrain),next=seat.fit(x,z,yaw,true,fitHeroFooting,terrain);if(!next)throw Error('missing candidate road fit');
  const roadGap=(fit)=>{
   const car=new T.Group();car.position.set(x,fit.height+.12,z);car.rotation.set(0,-yaw,0);car.rotateX(fit.pitch);car.rotateZ(fit.roll);
   const lod=new T.Group();lod.position.y=-.12;lod.rotation.y=Math.PI;lod.scale.setScalar(scale);car.add(lod);
   const a=model.groups.get(level+':1:opaque').getAttribute('position');
   const tyres=[];
   for(let j=1;j<=4;j++){const n=model.manifest.nodes[j],p=new T.Group(),s=new T.Group(),side=new T.Group();lod.add(p);p.position.fromArray(n.translation);p.rotation.y=j<3?-steer:0;p.add(s);s.rotation.x=spin;s.add(side);if(n.rotation)side.quaternion.fromArray(n.rotation);
    car.updateMatrixWorld(true);let gap=Infinity;
    for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(side.matrixWorld);if(!road(v.x,v.z,q))throw Error('representative tread left the road');gap=Math.min(gap,v.y-q.height);}
    o.set(0,-.39,0).applyMatrix4(p.matrixWorld);if(!road(o.x,o.z,q))throw Error('missing wheel centre');
    tyres.push({wheel:n.name,actual:gap,centre:o.y-q.height});
   }return tyres;
  };
  const a=roadGap(prior),d=roadGap(next);samples.push({name,level,spin,steer,weight:seat.weight.value,original:a,candidate:d});
 }
 const summary={};
 for(const which of ['original','candidate'])for(const level of ['near','far'])for(const kind of ['actual','centre']){
  const gaps=samples.filter(x=>x.level===level).flatMap(x=>x[which].map(w=>w[kind])).sort((a,b)=>a-b);
  const q=p=>gaps[Math.floor((gaps.length-1)*p)];
  summary[which+'-'+level+'-'+kind]={count:gaps.length,minMm:q(0)*1000,medianMm:q(.5)*1000,maxMm:q(1)*1000};
 }
 return {poseCount:dates.length,summary,samples};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(measure(),null,2));
