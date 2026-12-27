#!/usr/bin/env python3
"""Rebuild bounded exterior forest proxies from the exact registered CC0 source.
Not a stem census, species map, bathymetry, or changed walking geometry.
"""
from pathlib import Path
import hashlib, json, math
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parent.parent
M=ROOT/'media/outer-survey'; S=ROOT/'source'; O=ROOT/'media/outer-forest'; O.mkdir(exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
meta=json.loads((M/'outer.json').read_text()); assert meta['width']==480 and meta['height']==640 and meta['step']==2.5
W,H=480,640;step=2.5;X=-598.75+np.arange(W)*step;Z=-348.75+np.arange(H)*step;x,z=np.meshgrid(X,Z);r=np.maximum(abs(x),abs(z))-98.75
D=np.fromfile(M/'dtm-f32le.bin',dtype='<f4').reshape(H,W); C=np.fromfile(M/'dsm-f32le.bin',dtype='<f4').reshape(H,W)-D
A=np.fromfile(M/'appearance-u8.bin',dtype='u1').reshape(H,W); L=np.fromfile(M/'lake-mask-u8.bin',dtype='u1').reshape(H,W)
road=json.loads((S/'historical-access-observation.json').read_text()); assert road['orthoSha256']==sha(S/'ortho-outer.png')
path=road['coordinatesLocalXZ'];rings=meta['lakeRings'];
source=(A==3)&(L==0)&(r>0)
sy,sx=np.nonzero(source);px,pz=X[sx],Z[sy]
def segment_distance(points,closed=False):
 out=np.full(px.shape,np.inf); pairs=list(zip(points[:-1],points[1:]))
 if closed:pairs.append((points[-1],points[0]))
 for (a,b),(c,d) in pairs:
  u,v=c-a,d-b;dd=u*u+v*v;t=np.clip(((px-a)*u+(pz-b)*v)/dd,0,1) if dd else 0.;out=np.minimum(out,(px-a-u*t)**2+(pz-b-v*t)**2)
 return np.sqrt(out)
lakeD=np.minimum.reduce([segment_distance(r,True) for r in rings]);roadD=segment_distance(path)
# Conservative 5m actual polygon/observed apparent historic corridor clearances;
# do not invent unseen road continuation or add route/vehicle collision.
clear=np.zeros((H,W),dtype=np.float32);clear[sy,sx]=np.minimum(lakeD,roadD)-5
eligible=source&(clear>=1.5)&(C>=5)&(C<=40)
RGB=np.asarray(Image.open(S/'ortho-outer.png').convert('RGB'),dtype=np.uint8);assert RGB.shape==(1600,1200,3)
# These are representative measured CHM proxy objects, not individual mapped stems.
# Near bands use existing exact CC0 silhouette and close actual 3D mids in runtime.
# Distal patches are explicit sparse 3D volumes support-limited to the actual mask.
bands=[(0,25,3,'crown'),(25,90,4,'crown'),(90,210,6,'cluster'),(210,400,9,'cluster'),(400,2000,11,'cluster')]
rows=[];covered=np.zeros_like(eligible);represented=np.zeros_like(eligible);bStats=[]
def cell(x,z):return (int(round((z-Z[0])/step)),int(round((x-X[0])/step)))
def good(x,z):
 j,i=cell(x,z);return 0<=i<W and 0<=j<H and bool(eligible[j,i])
def footprint(cx,cz,theta,rr,diamond):
 R=max(rr); j0=max(0,int(math.floor((cz-R-Z[0])/step))); j1=min(H,int(math.ceil((cz+R-Z[0])/step))+1);i0=max(0,int(math.floor((cx-R-X[0])/step)));i1=min(W,int(math.ceil((cx+R-X[0])/step))+1)
 dx=x[j0:j1,i0:i1]-cx; dz=z[j0:j1,i0:i1]-cz;a=dx*math.cos(theta)+dz*math.sin(theta);b=-dx*math.sin(theta)+dz*math.cos(theta)
 if diamond:
  hi=np.where(a>=0,rr[0],rr[2]);hj=np.where(b>=0,rr[1],rr[3]);inside=np.abs(a)/hi+np.abs(b)/hj<=1+1e-9
 else:inside=dx*dx+dz*dz<=R*R+1e-9
 return (j0,j1,i0,i1),inside
for lo,hi,n,kind in bands:
 band=(r>lo)&(r<=hi)&eligible; ids=np.flatnonzero(band);groups={}
 for idx in ids:
  j,i=divmod(int(idx),W);groups.setdefault((j//n,i//n),[]).append((j,i))
 start=len(rows);eligibleCount=int(band.sum())
 for key,group in sorted(groups.items()):
  if len(group)<max(1,math.ceil(n*n*.20)):continue
  arr=np.array(group);js,is_=arr[:,0],arr[:,1];h=C[js,is_];center=np.mean(arr,axis=0); target=float(np.quantile(h,.68));
  # Prefer a cell near the observed patch centroid, representative measured top,
  # and enough shoreline/corridor clearance; placement always exact cell center.
  score=((js-center[0])**2+(is_-center[1])**2)*.48+((h-target)/3)**2+2*np.maximum(0,2.6-clear[js,is_]);p=int(np.argmin(score));j,i=map(int,arr[p]);cx,cz=float(X[i]),float(Z[j]);height=float(C[j,i]); seed=((j*73856093)^(i*19349663))&0xffffffff;theta=((seed%2048)/2048)*math.pi*2
  # Nominal radius constrained by actual model's crown extent, source tile area,
  # and strict 5m actual water/observed corridor buffers. No inflated mega-tree.
  clearance=float(clear[j,i]);rnom=min(clearance,math.sqrt(len(group)*step*step/math.pi), n*step*.63)
  if kind=='crown':
   rad=min(rnom,height*.35*.98);rr=[max(1.2,rad)]*4
  else:
   rr=[]
   for a in range(4):
    ang=theta+a*math.pi/2;limit=min(clearance,n*step*.82,rnom*1.22);reach=1.15
    # Stop at the first unsupported native source cell. Thus wide crown patches
    # do not bridge across an observed non-canopy gap, lake or historic corridor.
    for d in np.arange(1.25,limit+.01,1.25):
     if not good(cx+d*math.cos(ang),cz+d*math.sin(ang)):break
     reach=float(d)
    rr.append(min(clearance,reach))
  # Support of the actual approximate crown footprint against the same aligned
  # native canopy classification; shrink until at least 78% supported. A 1.15m
  # footprint fits inside one 2.5m sample. Do not paint the unclassified ground.
  while True:
   box,inside=footprint(cx,cz,theta,rr,kind=='cluster');j0,j1,i0,i1=box;support=eligible[j0:j1,i0:i1];ratio=float((inside&support).sum()/max(1,inside.sum()))
   if ratio>=.78 or max(rr)<=1.25:break
   rr=[max(1.15,v*.84) for v in rr]
  if ratio<.78 or max(rr)>clearance+1e-6:continue
  # actual co-registered orthophoto is used only for representative chromaticity,
  # not as a painted texture. Exposure is gently bounded; no neon foliage.
  u=int(i*2.5+1.25);v=int(j*2.5+1.25);rgb=np.median(RGB[max(0,v-2):v+3,max(0,u-2):u+3].reshape(-1,3),axis=0);rgb=np.clip(rgb,16,108);rgb=[int(round(k)) for k in rgb]
  rr=[round(v,3) for v in rr]; row=[i,j,cx,cz,round(height,6),round(theta,6),rr,kind,rgb,round(clearance,4),round(ratio,5)]; rows.append(row)
  represented[js,is_]=True;covered[j0:j1,i0:i1]|=inside&support
 bStats.append({'band':[lo,hi],'tileM':n*step,'kind':kind,'eligibleCells':eligibleCount,'representatives':len(rows)-start,'representedCells':int((represented&band).sum()),'footprintCells':int((covered&band).sum())})
# Worst number of exterior center-distance 20m promotions over the real inner
# walking domain; sample 2.5m grid with conservative diagonal margin so this
# upper-bounds arbitrary between-cell observer positions.
cr=[u for u in rows if u[7]=='crown']; xy=np.array([[u[2],u[3]] for u in cr]);near=0
for zz in np.arange(-96.5,97,2.5):
 for xx in np.arange(-96.5,97,2.5):near=max(near,int((((xy-[xx,zz])**2).sum(axis=1)<=(20.6+1.25*math.sqrt(2))**2).sum()))
cluster=len(rows)-len(cr);faces=24*len(cr)+8*cluster+near*(214-24)
assert near<=30 and faces<=39000 and 4*len(rows)<=14807,(near,faces,len(rows))
atlas=ROOT/'media/canopy/far-source-crowns.webp';rgba=np.asarray(Image.open(atlas).convert('RGBA'));opaque=(rgba[:,:,3]>220)&(rgba[:,:,1]>rgba[:,:,0]*1.10)&(rgba[:,:,1]>rgba[:,:,2]*1.07);assert opaque.sum()>10000
materialRGB=[int(v) for v in np.median(rgba[opaque,:3],axis=0)]
asset={'sourceCrownAtlasSHA256':sha(atlas),'sourceCrownMedianRGB':materialRGB,'schema':'wm-braies-outer-forest-v1','sourceSchema':meta['schema'],'sourceHashes':{n:sha(M/n) for n in ['dtm-f32le.bin','dsm-f32le.bin','appearance-u8.bin','lake-mask-u8.bin','outer.json']},'historicCorridorSHA256':sha(S/'historical-access-observation.json'),'historicCorridorLocalXZ':path,'orthoSHA256':sha(S/'ortho-outer.png'),'licence':meta['sourceAttribution'],'fields':['sourceI','sourceJ','x','z','measuredCHM','rotation','footprintRadii','kind','sourceRGB','sourceClearanceBeyond5m','footprintSourceSupport'],'sourceLimitation':'Aligned DSM-DTM/2006 ortho probabilistic canopy only, not actual stem locations/species/current appearance. Sparse source-supported crown/cluster geometry; no orthophoto painting, route or collision extension. Height anchored to existing rendered outer TIN.','sourceCells':int(source.sum()),'eligibleCells':int(eligible.sum()),'representedCells':int((represented&eligible).sum()),'footprintCells':int((covered&eligible).sum()),'bands':bStats,'crownCount':len(cr),'clusterCount':cluster,'maxNearPromotions':near,'maxFaces':faces,'reflectionFaces':4*len(rows),'rows':rows}
(O/'stand.json').write_text(json.dumps(asset,separators=(',',':'),ensure_ascii=False)+'\n');print(json.dumps({k:v for k,v in asset.items() if k not in ['rows','licence','sourceHashes']},indent=2));print('asset bytes', (O/'stand.json').stat().st_size, 'sha',sha(O/'stand.json'))
