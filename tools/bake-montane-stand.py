"""Bake material-indexed solid boles + fixed 3D bough clusters from two
official Poly Haven source trees. Run from root after pack-montane-stand.py:
python tools/bake-montane-stand.py <source dir>. Needs numpy, scipy, PIL, cc.
"""
import ctypes,struct,json,math,hashlib,subprocess,tempfile,sys
from pathlib import Path
from PIL import Image
from scipy.ndimage import distance_transform_edt
import numpy as np
src=Path(sys.argv[1]);out=Path('dist/media/montane-stand');out.mkdir(exist_ok=True);old=Path('dist/media/mature-fir')
def parts(b):
 _,n,*counts=struct.unpack_from('<4sIIII',b);g=np.split(np.frombuffer(b,'<u2',offset=20+14*n),np.cumsum(counts)[:2]);p=np.ndarray((n,3),'<i2',b,20,(14,2)).astype(float)/16384;uv=np.ndarray((n,2),'<i2',b,30,(14,2)).astype(float)/4096
 return b[20:20+14*n],g,p,uv
def normalize(x):return x/max(1e-9,np.linalg.norm(x))
tmp=tempfile.TemporaryDirectory();so=Path(tmp.name)/'bake.so';subprocess.run(['cc','-O2','-shared','-fPIC','tools/montane-raster.c','-lm','-o',str(so)],check=True)
lib=ctypes.CDLL(str(so));C=lib.raster;P=ctypes.c_void_p;I=ctypes.c_int;C.argtypes=[P,P,I,P,I,I,I,P,P];C.restype=None
def bake(k,l,solid,V,T,im,ns,nb,tile,views):
 raw,g,_,_=parts(solid);n0=len(raw)//14;vertices=[];ix=[];tiles=[];ct=V.mean(1);theta=np.mod(np.arctan2(ct[:,2],ct[:,0])+np.pi/ns,2*np.pi);sector=(theta/(2*np.pi/ns)).astype(int)%ns;band=np.minimum(nb-1,((ct[:,1]-ct[:,1].min())/np.ptp(ct[:,1])*nb).astype(int));N=tile*2
 for L in range(nb):
  for S in range(ns):
   ids=np.where((sector==S)&(band==L))[0]
   if not len(ids):continue
   v=V[ids];uv=np.ascontiguousarray(T[ids],dtype=np.float32);pivot=v.reshape(-1,3).mean(0);rad=np.array([np.cos(2*np.pi*S/ns),0,np.sin(2*np.pi*S/ns)]);side=np.array([-rad[2],0,rad[0]]);up=np.array([0,1.,0])
   for j in range(views):
    X=rad if j!=2 else side;Y=normalize([up+.12*side,.35*up+side,.82*up+.57*rad][j]);Z=normalize(np.cross(X,Y))
    coord=(v-pivot)@np.array([X,Y,Z]).T;lo=coord[:,:,:2].min((0,1));hi=coord[:,:,:2].max((0,1));ext=np.maximum(.0001,hi-lo)
    q=coord.copy();q[:,:,:2]=(coord[:,:,:2]-lo)/ext*(N-9)+4;q[:,:,1]=N-1-q[:,:,1];q=np.ascontiguousarray(q,dtype=np.float32);dst=np.zeros((N,N,4),np.uint8);depth=np.full((N,N),-100.,np.float32)
    C(q.ctypes.data,uv.ctypes.data,len(ids),im.ctypes.data,im.shape[1],im.shape[0],N,dst.ctypes.data,depth.ctypes.data)
    tex=np.array(Image.fromarray(dst).resize((tile,tile),Image.Resampling.LANCZOS));vis=tex[:,:,3]>15
    if not vis.any():continue
    nearest=distance_transform_edt(~vis,return_distances=False,return_indices=True);tex[:,:,:3]=tex[nearest[0],nearest[1],:3];K=len(tiles);tiles.append(tex);n=normalize(rad*.78+up*(.42+.21*j));ids4=[]
    for a,b in [(0,0),(1,0),(1,1),(0,1)]:
     U,H=lo+ext*[a,b];ids4.append(n0+len(vertices));vertices.append((pivot+X*U+Y*H,n,K,(4+(N-9)*a+.5)/N,1-(4+(N-9)*b+.5)/N))
    a,b,c,d=ids4;ix.extend([a,b,c,a,c,d])
 cols=math.ceil(math.sqrt(len(tiles)));rows=math.ceil(len(tiles)/cols);atlas=np.zeros((rows*tile,cols*tile,4),np.uint8)
 for i,t in enumerate(tiles):x=i%cols*tile;y=i//cols*tile;atlas[y:y+tile,x:x+tile]=t
 Image.fromarray(atlas).save(out/(k+'-'+l+'.webp'),method=5,quality=87)
 rec=[struct.pack('<3h3bB2h',*np.round(p*16384).astype(int),*np.round(n*127).astype(int),0,round((K%cols+u)/cols*4096),round((1-(K//cols+v)/rows)*4096))for p,n,K,u,v in vertices]
 b=struct.pack('<4sIIII',b'WMF2',n0+len(rec),len(g[0]),len(g[1]),len(ix))+raw+b''.join(rec)+g[0].tobytes()+g[1].tobytes()+np.array(ix,dtype='<u2').tobytes();(out/(k+'-'+l+'.bin')).write_bytes(b)
 return {'projections':len(tiles),'faces':(len(g[0])+len(g[1])+len(ix))//3,'atlas':[cols*tile,rows*tile]}
meta={'sources':{},'assets':{},'inputs':{},'outputs':{},'license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','authors':{'Rico Cilliers':'modeling','Rob Tuytel':'photography'}}
for kind,v in [('fir','c'),('pine','b')]:
 api=json.loads((src/(kind+'.json')).read_text());meta['sources'][kind]={'url':'https://polyhaven.com/a/'+kind+'_tree_01',**json.loads((src/(kind+'-source.json')).read_text())}
 for key in ['blend','trunk_'+v+'_diff','trunk_'+v+'_nor_gl']+(['bark_diff','twig_diff','twig_alpha']if kind=='pine'else[]):
  ext='blend'if key=='blend'else'jpg';file=kind+('.blend' if key=='blend' else '-'+key+'.jpg');rec=api[key]['1k'][ext];data=(src/file).read_bytes()
  assert len(data)==rec['size'] and hashlib.md5(data).hexdigest()==rec['md5'];meta['inputs'][file]=dict(url=rec['url'],bytes=len(data),md5=rec['md5'],sha256=hashlib.sha256(data).hexdigest());del data
 def photo(key,name,size):Image.open(src/(kind+'-'+key+'.jpg')).convert('RGB').resize((size,size),Image.Resampling.LANCZOS).save(out/(name+'.webp'),quality=85)
 photo('trunk_'+v+'_nor_gl',kind+'-normal',512)
 if kind=='fir':
  photo('trunk_c_diff','fir-trunk',768);raw=(src/'fir-near.bin').read_bytes();_,g,p,uv=parts(raw);tri=g[2].reshape(-1,3);V=p[tri];T=uv[tri];im=np.asarray(Image.open(old/'twigs.webp').convert('RGBA'))
  (out/'fir-near.bin').write_bytes(raw);meta['assets']['fir-near']=dict(faces=sum(map(len,g))//3,projections=0)
 else:
  photo('bark_diff','pine-bark',512);q=np.fromfile(src/'pine-raw.f32',dtype='<f4').reshape(-1,3,5);V=q[:,:,:3];T=q[:,:,3:];a=Image.open(src/'pine-twig_diff.jpg').convert('RGB');a.putalpha(Image.open(src/'pine-twig_alpha.jpg').convert('L'));im=np.asarray(a)
  meta['assets']['pine-near']=bake(kind,'near',(src/'pine-near.bin').read_bytes(),V,T,im,12,11,64,3)
 meta['assets'][kind+'-mid']=bake(kind,'mid',(src/(kind+'-skeleton.bin')).read_bytes(),V,T,im,7,7,72,2)
for n in ['bark.webp','trunk.webp','twigs.webp']:meta['inputs']['../mature-fir/'+n]={'sha256':hashlib.sha256((old/n).read_bytes()).hexdigest()}
for f in sorted(out.iterdir()):
 if f.suffix in ['.webp','.bin']:meta['outputs'][f.name]={'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()}
(out/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n');print(meta['assets'],flush=True)
