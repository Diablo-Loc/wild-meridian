"""Bake eight source-identical botanical LODs (not camera-facing billboard).
Each clump has 3 fixed vertical and one low skew projection. Original UV
and photographic alpha are sampled from verified bundled CC0 materials.
Run from repo root using Python, Pillow, NumPy and SciPy.
"""
import struct,json,hashlib
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
src=Path('dist/media/living-flora');out=Path('dist/media/living-flora-lod');out.mkdir(exist_ok=True)
names=['grass0','grass1','grass2','weed0','weed1','fern0','fern1','grass3']
tile=128;cols,rows=8,4;atlas=np.zeros((rows*tile,cols*tile,4),dtype=np.uint8)
pk=struct.Struct('<3h3bB2h');digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
inputs={};outputs={}
for ni,name in enumerate(names):
 b=(src/(name+'.bin')).read_bytes();base=name[:-1];texture=src/(base+'-color.webp');im=np.array(Image.open(texture).convert('RGBA'));H,W=im.shape[:2];inputs[name+'.bin']=digest(src/(name+'.bin'));inputs[texture.name]=digest(texture)
 magic,n,k=struct.unpack_from('<4sII',b);assert magic==b'WML1'
 p=np.ndarray((n,3),'<i2',b,12,(14,2)).astype(float)/32767;uv=np.ndarray((n,2),'<i2',b,22,(14,2)).astype(float)/16384;t=np.frombuffer(b,'<u2',offset=12+14*n).reshape(-1,3)
 records=[];inds=[]
 def tex(k,x,y):return [(k%cols+(x+.5)/tile)/cols,1-(k//cols+(y+.5)/tile)/rows]
 for a in range(4):
  angle=a*np.pi/3;U=np.array([np.cos(angle),0,np.sin(angle)]);V=np.array([0.,1.,0.])
  if a==3:U=np.array([1.,0.,0.]);V=np.array([0.,.50,np.sqrt(.75)])
  D=np.cross(U,V);pivot=np.array([0.,0. if a<3 else p[:,1].max()*.44,0.])
  P=(p-pivot)@np.array([U,V,D]).T;tri=P[t]
  low=tri[:,:,:2].min((0,1));hi=tri[:,:,:2].max((0,1));ext=np.maximum(hi-low,.001)
  r=(tri[:,:,:2]-low)/ext*(tile-7)+3;r[:,:,1]=tile-1-r[:,:,1]
  z=np.full((tile,tile),-1000.);rgba=np.zeros((tile,tile,4),dtype=np.uint8)
  for tid,pts in enumerate(r):
   left,top=np.maximum([0,0],np.floor(pts.min(0)).astype(int));right,bottom=np.minimum([tile-1,tile-1],np.ceil(pts.max(0)).astype(int))
   A,B,C=pts;E=B-A;F=C-A;det=E[0]*F[1]-E[1]*F[0]
   if abs(det)<1e-7:continue
   yy,xx=np.mgrid[top:bottom+1,left:right+1];X=xx-A[0];Y=yy-A[1]
   w1=(X*F[1]-Y*F[0])/det;w2=(Y*E[0]-X*E[1])/det;w0=1-w1-w2;iy,ix=np.where((w0>=0)&(w1>=0)&(w2>=0))
   if not len(ix):continue
   weight=np.stack([w0[iy,ix],w1[iy,ix],w2[iy,ix]],1);iy+=top;ix+=left;depth=weight@tri[tid,:,2];q=weight@uv[t[tid]];c=im[np.clip(((1-q[:,1])*H).astype(int),0,H-1),np.clip((q[:,0]*W).astype(int),0,W-1)]
   take=(depth>z[iy,ix])&(c[:,3]>54);iy,ix,c=iy[take],ix[take],c[take];z[iy,ix]=depth[take];rgba[iy,ix]=c
  visible=rgba[:,:,3]>0;assert visible.sum()>50,(name,a)
  nn=distance_transform_edt(~visible,return_distances=False,return_indices=True);rgba[:,:,:3]=rgba[nn[0],nn[1],:3]
  idx=4*ni+a;x=idx%cols*tile;y=idx//cols*tile;atlas[y:y+tile,x:x+tile]=rgba
  A=len(records)
  # Neutral upward foliage normals rather than light-reflecting back faces.
  N=np.array([.23*D[0],.944,.23*D[2]])
  for q,w in [(0,0),(1,0),(1,1),(0,1)]:
   u,v=low+ext*[q,w];pos=pivot+U*u+V*v;pos[1]=max(-.02,pos[1]);textureUV=tex(idx,3+q*(tile-7),tile-4-w*(tile-7))
   records.append(pk.pack(*np.round(pos*32767).astype(int),*np.round(N*127).astype(int),0,*np.round(np.array(textureUV)*16384).astype(int)))
  inds.extend([A,A+1,A+2,A,A+2,A+3])
 (out/(name+'.bin')).write_bytes(struct.pack('<4sII',b'WML1',len(records),len(inds))+b''.join(records)+np.array(inds,dtype='<u2').tobytes())
 print(name,len(inds)//3,'faces')
Image.fromarray(atlas).save(out/'clumps.webp',quality=90,method=5)
outputs={p.name:digest(p) for p in sorted(out.iterdir()) if p.suffix in ['.bin','.webp']}
(out/'provenance.json').write_text(json.dumps({'license':'CC0 1.0 Universal','source':'Derived only from the exact source-verified bundled living-flora models (Grass Medium 01, Weed Plant 02, Fern 02; Rico Cilliers and Rob Tuytel).','inputs':inputs,'outputs':outputs},indent=2)+'\n')
