"""Rebuild the near Pine Tree 01 B as its actual small, photograph-mapped
shoots and opaque woody skeleton, not projection plates through the crown.
python tools/bake-specimen-pine.py <directory made by export-specimen-pine.py>
"""
import argparse,struct,itertools,json,hashlib,functools
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import ConvexHull
ap=argparse.ArgumentParser();ap.add_argument('src',type=Path);a=ap.parse_args();src=a.src
out=Path('dist/media/specimen-pine');out.mkdir(exist_ok=True)
d=np.load(src/'pine_source.npz');p,t,no,U=[d[j] for j in ('position','tri','normal','uv')]
g=coo_matrix((np.ones(t.size),(t.ravel(),np.roll(t,1,1).ravel())),shape=(len(p),len(p)))
_,lab=connected_components(g,directed=False);parts,i,count=np.unique(lab[t[:,0]],return_inverse=True,return_counts=True)
sections=np.split(np.argsort(i,kind='stable'),np.cumsum(count)[:-1])
# A tiny fascicle is flat enough for two triangles; retain the strongest
# source curvature as a third dimension in the more bowed shoots (4 tris).
def unit(x):return x/np.maximum(1.e-9,np.linalg.norm(x,axis=-1,keepdims=True))
def area(q):return abs((q[:,0]*np.roll(q[:,1],-1)-q[:,1]*np.roll(q[:,0],-1)).sum())*.5
@functools.lru_cache(maxsize=4096)
def corners(key):
 uv=np.frombuffer(key,'<f4').reshape(-1,2);hull=ConvexHull(uv).vertices
 # Preserve real photo cutout boundaries. An enclosing rectangle can expose
 # opaque bark pads outside the authored UV polygon (detached brown fins).
 # A maximum-area *inscribed* quadrilateral uses four original UV corners;
 # unlike approximate UV extrapolation it cannot sample unrelated wood.
 qt=uv[hull];options=np.asarray(list(itertools.combinations(range(len(qt)),4)))
 if not len(options):return np.vstack([qt,qt[-1]])
 q=qt[options];v=(q[:,:,0]*np.roll(q[:,:,1],-1,axis=1)-q[:,:,1]*np.roll(q[:,:,0],-1,axis=1)).sum(axis=1)
 poly=q[np.argmax(abs(v))]
 return poly
A=np.array(Image.open(src/'twig_diff.jpg').convert('RGB'));alpha=np.array(Image.open(src/'twig_alpha.jpg').convert('L'))
# Source AO only: no painted sun, no invented alpha. Exact authored RGB/alpha.
pic=np.dstack([A,alpha]);Image.fromarray(pic).save(out/'shoots.webp',quality=92,method=5,alpha_quality=100,exact=True)
V=[];I=[];dedup={}
S=struct.Struct('<3h3bB2h')
def vertex(p,n,u,group):
 key=S.pack(*np.rint(p*16384).astype(int),*np.clip(np.rint(n*127),-127,127).astype(int),0,*np.rint(u*4096).astype(int));pair=(group,key)
 if pair not in dedup:dedup[pair]=len(V);V.append(key)
 return dedup[pair]
def emit_np(A,group):
 for f in A:
  for v in f:I.append(vertex(v[:3],v[3:6],v[6:],group))
import runpy
old=Path('dist/media/montane-stand/pine-near.bin').read_bytes();emit_np(runpy.run_path('tools/specimen-pine-limbs.py')['skeletal'](old),0);endWood=len(I)
# Preserve v61 trunk candidates byte for byte. Its atlas registration, root
# offsets, and massive mature scan are grafted through the normal stand path.
old=Path('dist/media/montane-stand/pine-near.bin').read_bytes();_,nv,iw,it,il=struct.unpack_from('<4s4I',old)
ids=np.frombuffer(old,'<u2',offset=20+14*nv)[iw:iw+it]
for oi in ids:
 oi=int(oi);k=old[20+14*oi:34+14*oi];pair=(1,k)
 if pair not in dedup:dedup[pair]=len(V);V.append(k)
 I.append(dedup[pair])
endTrunk=len(I);emit_np(np.load(src/'shoot_axes.npy'),2)
orgshoots=[];rank=[]
for s in sections:
 if len(s)>70:continue
 ids,inv=np.unique(t[s].ravel(),return_inverse=True);rows=np.unique(np.c_[t[s].ravel(),U[s].reshape(-1,2)],axis=0);uv=rows[:,1:].astype('<f4');ids=rows[:,0].astype(int);xyz=p[ids];nr=no[ids];quad=corners(uv.tobytes());mid=uv.mean(0);targets=np.vstack([quad,mid])
 # Barycentric interpolation on the best local UV triangle, with slight
 # extrapolation only at transparent rectangular corners.
 T0=U[s];A1=T0[:,1]-T0[:,0];B1=T0[:,2]-T0[:,0];det=A1[:,0]*B1[:,1]-A1[:,1]*B1[:,0];good=abs(det)>1.e-9
 pts=[];normal=[]
 for v in targets:
  diff=v-T0[:,0];aa=(diff[:,0]*B1[:,1]-diff[:,1]*B1[:,0])/np.where(good,det,1);bb=(A1[:,0]*diff[:,1]-A1[:,1]*diff[:,0])/np.where(good,det,1)
  w=np.stack([1-aa-bb,aa,bb],axis=1);tri=np.argmin((np.minimum(w,0)**2).sum(1)+1.e6*(~good));vtx=t[s[tri]];pts.append(w[tri]@p[vtx]);normal.append(unit(w[tri]@no[vtx]))
 pts=np.asarray(pts);normal=np.asarray(normal);center=pts[4];scale=np.linalg.norm(pts[:4].max(0)-pts[:4].min(0));down=abs(np.dot(center-pts[:4].mean(0),unit(np.cross(pts[1]-pts[0],pts[3]-pts[0]))))
 # Orient soft foliage normals over the branch volume, rather than flash from
 # opposite sides of a paper plane. Lighting remains Three's live material.
 radius=unit(np.array([center[0],.065,center[2]]));normal=np.tile(unit(radius*.67+unit(normal.mean(0))*.33),(5,1))
 orgshoots.append((pts,normal,targets));rank.append(down/max(.0001,scale))
nBend=max(0,min(300,(21350-len(I)//3-2*len(orgshoots))//2));bend=set(np.argsort(rank)[-nBend:]) if nBend else set();assert len(orgshoots)==5890
for j,(pts,normals,uv) in enumerate(orgshoots):
 if j in bend:
  hp=[vertex(x,y,z,2) for x,y,z in zip(pts,normals,uv)]
  I.extend(k for a,b,c in [(0,1,4),(1,2,4),(2,3,4),(3,0,4)] for k in (hp[a],hp[b],hp[c]))
 else:
  hp=[vertex(x,y,z,2) for x,y,z in zip(pts[:4],normals[:4],uv[:4])];I.extend([hp[0],hp[1],hp[2],hp[0],hp[2],hp[3]])
counts=[endWood,endTrunk-endWood,len(I)-endTrunk];binary=out/'crown.bin';binary.write_bytes(struct.pack('<4s4I',b'WMF2',len(V),*counts)+b''.join(V)+np.array(I,'<u2').tobytes())
assert len(V)<45000 and (len(I)//3)<21365 and binary.stat().st_size<750000
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
meta=dict(asset='Poly Haven Pine Tree 01',variant='pine_tree_01_b_LOD2',url='https://polyhaven.com/a/pine_tree_01',license='CC0 1.0',licenseURL='https://polyhaven.com/license',authors={'model':'Rico Cilliers','photography':'Rob Tuytel'},source_sha256={f:sha(src/f) for f in ['pine.blend','twig_diff.jpg','twig_alpha.jpg']},source_height_m=float(d['ht']),source_foliage_triangles=len(t),original_needle_sprays=len(orgshoots),curved_sprays=len(bend),original_opaque_twig_groups=int(sum(count>70)),faces=[n//3 for n in counts],files={f.name:dict(sha256=sha(f),bytes=f.stat().st_size) for f in [binary,out/'shoots.webp']})
(out/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n');print(meta)
