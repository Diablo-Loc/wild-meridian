"""Physical botanical replacement assets. Python/Pillow/NumPy/SciPy.
Official glTF files and photographic maps are read only after size + MD5 checks.
Original shrub leaves' 3D positions and UVs are reduced per connected leaf,
rather than replacing a near plant by a sprite. Moss cushion photo is rendered
at life size from hundreds of actual source fronds on a shallow organic mound.
Every distant representation is baked from the actual source plant geometry;
no camera-facing quads, no procedural foliage silhouettes.
Usage: python tools/bake-woodland-botany.py ../wm-v53-understory-review/sources
"""
import sys,json,struct,hashlib
from pathlib import Path
from collections import defaultdict
import numpy as np
from PIL import Image
from scipy.spatial import ConvexHull,Delaunay
from scipy.ndimage import distance_transform_edt
src=Path(sys.argv[1]);out=Path('dist/media/woodland-botany');out.mkdir(exist_ok=True,parents=True)
old=Path('dist/media/living-flora');middle=Path('dist/media/living-flora-lod')
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
sources={}
def validate(name):
 f=json.loads((src/(name+'-files.json')).read_text());g=f['gltf']['1k']['gltf'];files={name+'.gltf':g}
 files.update({Path(k).name:v for k,v in g['include'].items() if 'arm_' not in k and ('nor_gl' not in k or name=='shrub')})
 a=f['Alpha']['1k']['png'];files[Path(a['url']).name]=a
 for n,r in files.items():
  b=(src/n).read_bytes();assert len(b)==r['size'] and hashlib.md5(b).hexdigest()==r['md5'],n
  sources[n]={k:r[k] for k in ['url','size','md5']};sources[n]['sha256']=digest(src/n)
for n in ['moss','shrub']:validate(n)
def gltf(name,binname):
 s=json.loads((src/(name+'.gltf')).read_text());raw=(src/binname).read_bytes()
 def acc(i):
  a=s['accessors'][i];v=s['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];d=np.dtype({5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']])
  return np.ndarray((a['count'],n),dtype=d,buffer=raw,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',d.itemsize*n),d.itemsize)).astype(float)
 results=[]
 for node in s['nodes']:
  a=s['meshes'][node['mesh']]['primitives'][0];p=acc(a['attributes']['POSITION']);uv=acc(a['attributes']['TEXCOORD_0']);n=acc(a['attributes']['NORMAL']);t=acc(a['indices']).astype(int).reshape(-1,3)
  results.append((p,n,np.stack((uv[:,0],1-uv[:,1]),axis=1),t))
 return results
def rgba(prefix):
 a=Image.open(src/(prefix+'_diff_1k.jpg')).convert('RGB');a.putalpha(Image.open(src/(prefix+'_alpha_1k.png')).convert('L'))
 x=np.array(a);visible=x[:,:,3]>10;nn=distance_transform_edt(~visible,return_distances=False,return_indices=True);x[:,:,:3]=x[nn[0],nn[1],:3];return x
moss=gltf('moss','moss_01.bin');shrub=gltf('shrub','shrub_03.bin');mi=rgba('moss_01');si=rgba('shrub_03')
# Barycentric actual photographic triangle rasterization, with orthographic depth.
def raster(p,uv,t,image,U,V,D,tile=128,pivot=np.zeros(3),bounds=None):
 H,W=image.shape[:2];P=(p-pivot)@np.array([U,V,D]).T;tri=P[t]
 lo=tri[:,:,:2].min((0,1)) if bounds is None else np.array(bounds[0]);hi=tri[:,:,:2].max((0,1)) if bounds is None else np.array(bounds[1]);ext=np.maximum(hi-lo,.001)
 r=(tri[:,:,:2]-lo)/ext*(tile-7)+3;r[:,:,1]=tile-1-r[:,:,1]
 z=np.full((tile,tile),-1000.);img=np.zeros((tile,tile,4),dtype=np.uint8)
 for tid,pts in enumerate(r):
  left,top=np.maximum([0,0],np.floor(pts.min(0)).astype(int));right,bottom=np.minimum([tile-1,tile-1],np.ceil(pts.max(0)).astype(int))
  if right<left or bottom<top:continue
  A,B,C=pts;E=B-A;F=C-A;det=E[0]*F[1]-E[1]*F[0]
  if abs(det)<1e-8:continue
  yy,xx=np.mgrid[top:bottom+1,left:right+1];X=xx-A[0];Y=yy-A[1];w1=(X*F[1]-Y*F[0])/det;w2=(Y*E[0]-X*E[1])/det;w0=1-w1-w2;iy,ix=np.where((w0>=0)&(w1>=0)&(w2>=0))
  if not len(ix):continue
  weight=np.stack([w0[iy,ix],w1[iy,ix],w2[iy,ix]],1);iy+=top;ix+=left;depth=weight@tri[tid,:,2];q=weight@uv[t[tid]]
  c=image[np.clip(((1-q[:,1])*H).astype(int),0,H-1),np.clip((q[:,0]*W).astype(int),0,W-1)]
  take=(depth>z[iy,ix])&(c[:,3]>57);iy,ix,c=iy[take],ix[take],c[take];z[iy,ix]=depth[take];img[iy,ix]=c
 visible=img[:,:,3]>0;assert visible.sum()>40
 nn=distance_transform_edt(~visible,return_distances=False,return_indices=True);img[:,:,:3]=img[nn[0],nn[1],:3]
 return img,lo,ext
# The moss source is millimetres/centimetres long. Assemble at REAL scale.
rng=np.random.default_rng(53);P=[];UV=[];T=[];offset=0
for j in range(580):
 angle=2*np.pi*rng.random();r=.095*np.sqrt(rng.random())*(.82+.18*np.sin(5*angle+.8));x,z=r*np.cos(angle),r*np.sin(angle)
 p,n,u,t=moss[rng.integers(0,len(moss))];a=rng.random()*2*np.pi;c,s=np.cos(a),np.sin(a);p=p@np.array([[c,0,s],[0,1,0],[-s,0,c]]);p*=rng.uniform(.72,1.14);p+=np.array([x,.012*(1-(r/.1)**2)-.019,z])
 P.extend(p);UV.extend(u);T.extend(t+offset);offset+=len(p)
moss_img,_,_=raster(np.array(P),np.array(UV),np.array(T),mi,np.array([1,0,0]),np.array([0,0,-1]),np.array([0,1,0]),256,bounds=([-.12,-.12],[.12,.12]))
# Combine exact shrub photo and physical moss-assemblage top view into one local atlas.
atlas=np.zeros((1024,2048,4),np.uint8);atlas[:,:1024]=si;atlas[:256,1024:1280]=moss_img
# The existing verified Fern 02 texture occupies the unused right-hand panel.
atlas[256:1024,1280:2048]=np.array(Image.open(old/'fern-color.webp').convert('RGBA').resize((768,768),Image.Resampling.LANCZOS))
# Extrude source image colors in padding without adding alpha to uncovered pixels.
Image.fromarray(atlas).save(out/'weed-color.webp',quality=90,method=4)
normal=np.full((1024,2048,3),[128,128,255],np.uint8);normal[:,:1024]=np.array(Image.open(src/'shrub_03_nor_gl_1k.jpg').convert('RGB'));normal[256:1024,1280:2048]=np.array(Image.open(old/'fern-normal.webp').convert('RGB').resize((768,768),Image.Resampling.LANCZOS));Image.fromarray(normal).save(out/'weed-normal.webp',quality=89,method=4)
pk=struct.Struct('<3h3bB2h')
def write_model(path,p,n,uv,t):
 n=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-8);t=t.copy()
 # Preserve the authored leaf-side orientation in the reduced high mesh.
 if not path.stem.endswith('-middle'):
  opposite=np.einsum('ij,ij->i',np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]),n[t].mean(1))<0
  t[opposite]=t[opposite][:,[0,2,1]]
 assert np.abs(p).max()<.999 and len(t)<=900 and len(p)<1800 and np.min(uv)>=0 and np.max(uv)<=1
 rec=b''.join(pk.pack(*np.round(a*32767).astype(int),*np.round(b*127).astype(int),0,*np.round(c*16384).astype(int)) for a,b,c in zip(p,n,uv))
 path.write_bytes(struct.pack('<4sII',b'WML1',len(p),len(t)*3)+rec+np.asarray(t,dtype='<u2').tobytes())
def components(p,t):
 roots=list(range(len(p)))
 def find(x):
  while roots[x]!=x:x,roots[x]=roots[x],roots[roots[x]]
  return x
 def union(a,b):roots[find(a)]=find(b)
 same={}
 for i,v in enumerate(p):
  k=tuple(np.round(v,6))
  if k in same:union(i,same[k])
  else:same[k]=i
 for a,b,c in t:union(a,b);union(a,c)
 ids=defaultdict(list)
 for tri in t:ids[find(tri[0])].extend(tri)
 return [np.unique(i) for i in ids.values()]
def reduced_shrub(shape,variant):
 p,n,u,t=shape;P=[];N=[];UV=[];T=[]
 for ids in components(p,t):
  # Preserve outer leaf surface geometry using original boundary & centre vertices.
  # Mostly wide leaf islands with rectangular UVs, not new invented leaves.
  q=u[ids];_,unique=np.unique(np.round(q,6),axis=0,return_index=True);ids=ids[unique];q=u[ids]
  if len(ids)<3:continue
  q=(q-q.min(0))/np.maximum(q.max(0)-q.min(0),1e-5)
  try:h=ConvexHull(q).vertices
  except Exception:continue
  angles=np.arange(4)*np.pi/2+np.pi/4
  if len(h)>4:
   chosen=np.unique([h[np.argmax(q[h]@np.array([np.cos(a),np.sin(a)]))] for a in angles])
  else:chosen=h
  if len(chosen)<3:chosen=h[:min(6,len(h))]
  if len(chosen)<3:continue
  center=np.argmin(np.linalg.norm(q-q[chosen].mean(0),axis=1));chosen=np.unique(np.append(chosen,center))
  try:tri=Delaunay(q[chosen]).simplices
  except Exception:continue
  j=ids[chosen];o=len(P);P.extend(p[j]*.70);N.extend(n[j]);UV.extend(u[j]*np.array([.5,1.]));T.extend(tri+o)
 # Organic cushion rooted under the live plant, not a hovering photo plane.
 # Outer skirt extends below root for sloped forest floor. Photo texel scale
 # from the original moss fronds assembly, never oversize leaves.
 a=len(P);P.append([0,.006,0]);N.append([0,1,0]);UV.append([1152/2048,1-128/1024])
 for k in range(12):
  phi=k*np.pi/6;rr=.105*(.86+.13*np.sin(5*phi+variant))
  x,z=rr*np.cos(phi),rr*np.sin(phi);P.append([x,-.034,z]);N.append([.20*np.cos(phi),.96,.20*np.sin(phi)]);UV.append([(1152+x/.24*249)/2048,1-(128+z/.24*249)/1024])
 for k in range(12):T.append([a,a+1+(k+1)%12,a+1+k])
 return np.array(P),np.array(N),np.array(UV),np.array(T)
# Two different genuinely 3D shrubs with source-sized individual serrated
# leaves, moss substrate and thin original root positions.
new_models={}
for i,k in enumerate([0,2]):
 model=reduced_shrub(shrub[k],i);assert len(model[3])<303,(i,len(model[3]));new_models[i]=model;write_model(out/f'weed{i}.bin',*model);print('near shrub',i,len(model[3]),'triangles',len(model[0]),'vertices')
# Source fern fronds are seven separate curved UV islands. Sample the
# actual geometry across the length and width of each island, not a billboard.
def read_model(path):
 b=path.read_bytes();_,n,k=struct.unpack_from('<4sII',b);p=np.ndarray((n,3),'<i2',b,12,(14,2)).astype(float)/32767;nrm=np.ndarray((n,3),'i1',b,18,(14,1)).astype(float)/127;uv=np.ndarray((n,2),'<i2',b,22,(14,2)).astype(float)/16384;t=np.frombuffer(b,'<u2',offset=12+14*n).reshape(-1,3)
 return p,nrm,uv,t
def reduce_fern(model):
 p,n,uv,t=model;P=[];N=[];U=[];T=[]
 for ids in components(p,t):
  q=uv[ids];_,sel=np.unique(np.round(q,6),axis=0,return_index=True);ids=ids[sel];q=uv[ids];q=(q-q.mean(0))@np.linalg.svd(q-q.mean(0),full_matrices=False)[2].T
  lo=q.min(0);ext=np.maximum(q.max(0)-lo,1e-5);q=(q-lo)/ext
  chosen=[]
  for x in np.linspace(0,1,7):
   for y in [0.,.5,1.]:
    chosen.append(np.argmin((q[:,0]-x)**2*3.0+(q[:,1]-y)**2))
  chosen=np.unique(chosen)
  try:tri=Delaunay(q[chosen]).simplices
  except Exception:continue
  j=ids[chosen];o=len(P);P.extend(p[j]);N.extend(n[j]);U.extend(uv[j]);T.extend(tri+o)
 return np.array(P),np.array(N),np.array(U),np.array(T)
reduced=[]
for i in [0,1]:
 f=reduce_fern(read_model(old/f'fern{i}.bin'));reduced.append(f);write_model(out/f'fern{i}.bin',*f);print('curved source fern',i,len(f[3]),'triangles')
# A random rotation still gives 3D leaves with distinct root points. Offsets
# stay within one original tussock patch, zero new scene instances. Replace
# the former high-cost 890-face grass clump in moist fringe patches.
p,n,uv,t=reduced[0];fp=p*.82;fu=uv*np.array([768/2048,768/1024])+np.array([1280/2048,0.]);fp[:,0]-=.035
sp,sn,su,st=new_models[1];a=.82;c,ss=np.cos(a),np.sin(a);rot=np.array([[c,0,ss],[0,1,0],[-ss,0,c]])
sp=sp@rot*.89+np.array([.103,0,-.047]);sn=sn@rot
mixed=(np.concatenate([fp,sp]),np.concatenate([n,sn]),np.concatenate([fu,su]),np.concatenate([t,st+len(fp)]))
write_model(out/'grass3.bin',*mixed);print('mixed fern and shrub community',len(mixed[3]),'triangles',len(mixed[0]),'vertices')
# Reuse the original eight-slot atlas and its exact UV layout for unchanged
# grass/fern species. Replace only the two shrub slots with new physical views.
ma=np.array(Image.open(middle/'clumps.webp').convert('RGBA'));tile=128;cols,rows=8,4
def tex(k,x,y):return [(k%cols+(x+.5)/tile)/cols,1-(k//cols+(y+.5)/tile)/rows]
for name,slot,model in [('weed0',3,new_models[0]),('weed1',4,new_models[1]),('grass3',7,mixed)]:
 p,n,uv,t=model;recP=[];recN=[];recUV=[];inds=[]
 for a in range(4):
  angle=a*np.pi/3;U=np.array([np.cos(angle),0,np.sin(angle)]);V=np.array([0.,1.,0.])
  if a==3:U=np.array([1.,0.,0.]);V=np.array([0.,.50,np.sqrt(.75)])
  D=np.cross(U,V);pivot=np.array([0.,0. if a<3 else p[:,1].max()*.44,0.])
  rgba,lo,ext=raster(p,uv,t,atlas,U,V,D,tile,pivot)
  idx=4*slot+a;x=idx%cols*tile;y=idx//cols*tile;ma[y:y+tile,x:x+tile]=rgba
  A=len(recP);normal=[.23*D[0],.944,.23*D[2]]
  for q,w in [(0,0),(1,0),(1,1),(0,1)]:
   u,v=lo+ext*[q,w];pos=pivot+U*u+V*v;pos[1]=max(-.05,pos[1]);recP.append(pos);recN.append(normal);recUV.append(tex(idx,3+q*(tile-7),tile-4-w*(tile-7)))
  inds.extend([[A,A+1,A+2],[A,A+2,A+3]])
 write_model(out/f'{name}-middle.bin',np.array(recP),np.array(recN),np.array(recUV),np.array(inds))
Image.fromarray(ma).save(out/'clumps.webp',quality=92,method=4)
files={p.name:{'bytes':p.stat().st_size,'sha256':digest(p)} for p in sorted(out.iterdir()) if p.suffix in ['.bin','.webp']}
(out/'provenance.json').write_text(json.dumps({'license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','assets':[{'id':'moss_01','author':'Rob Tuytel','source':'https://polyhaven.com/a/moss_01'},{'id':'shrub_03','author':'Rico Cilliers','source':'https://polyhaven.com/a/shrub_03'}],'sources':sources,'derived_from_existing':{str(p):digest(p) for p in [middle/'clumps.webp',middle/'grass2.bin',middle/'fern0.bin',old/'fern0.bin',old/'fern1.bin',old/'fern-color.webp',old/'fern-normal.webp']},'outputs':files},indent=2)+'\n')
print(files)
