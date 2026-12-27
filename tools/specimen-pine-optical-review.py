"""Offline geometric & texture optical review; *not* a running-game capture.
Render reference (full authored twigs), previous v61, and new trial with identical
two-sided alpha testing, trunk, meters, geometry orientation and texture sampling.
"""
from pathlib import Path
import os,sys,ctypes,tempfile,struct,subprocess,math,json
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter
src=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
P=ctypes.c_void_p;I=ctypes.c_int;tmp=tempfile.TemporaryDirectory();so=Path(tmp.name)/'r.so';subprocess.run(['cc','-O2','-shared','-fPIC','tools/montane-raster.c','-lm','-o',str(so)],check=True);C=ctypes.CDLL(str(so)).raster;C.argtypes=[P,P,I,P,I,I,I,P,P]
base=Path('dist/media/montane-stand');new=Path('dist/media/specimen-pine')
def read(f):
 b=f.read_bytes();_,n,*k=struct.unpack_from('<4s4I',b);t=np.split(np.frombuffer(b,'<u2',offset=20+14*n).reshape(-1,3),np.cumsum(k)[:2]//3)
 p=np.ndarray((n,3),'<i2',b,20,(14,2)).astype('f')/16384;uv=np.ndarray((n,2),'<i2',b,30,(14,2)).astype('f')/4096
 return [(p[j],uv[j]) for j in t]
def photo(p):return np.array(Image.open(p).convert('RGBA'))
wood=photo(base/'pine-bark.webp');trunk=photo(Path('dist/media/mature-fir/trunk.webp'));old=read(base/'pine-near.bin');next_=read(new/'crown.bin');w=photo(new/'shoots.webp');d=np.load(src/'pine_source.npz');reference=[old[0],old[1],(d['position'][d['tri']],d['uv'])]
batch=[(reference,[wood,trunk,w]),(old,[wood,trunk,photo(base/'pine-near.webp')]),(next_,[wood,trunk,w])]
def draw(geo,im,theta,el,N,span,ctr):
 u=np.deg2rad(theta);v=np.deg2rad(el);z=np.array([np.sin(u)*np.cos(v),np.sin(v),np.cos(u)*np.cos(v)]);x=np.array([np.cos(u),0,-np.sin(u)]);y=np.cross(z,x);m=np.stack((x,-y,z)).astype('f');Z=np.full((N,N),-100.,'f');rgba=np.zeros((N,N,4),'B')
 for (pos,uv),ph in zip(geo,im):
  q=np.ascontiguousarray((pos-np.array(ctr,'f'))@m.T,'f');q[:,:,:2]*=N/span;q[:,:,:2]+=N*.50;uv=np.ascontiguousarray(uv,'f')
  C(q.ctypes.data,uv.ctypes.data,len(q),ph.ctypes.data,ph.shape[1],ph.shape[0],N,rgba.ctypes.data,Z.ctypes.data)
 return rgba
views=[(a,e,1.14,(0,.50,0)) for a,e in [(0,0),(45,-12),(90,0),(145,12),(200,-18),(260,10),(310,-6),(355,22)]]
# Fixed physical crop on a measured cluster; use authored lowest radial limb,
# not a camera selected for looking favourable to one candidate.
pos=d['position'][d['tri']].mean(1);rf=np.sqrt(pos[:,0]**2+pos[:,2]**2);key=np.argmax(rf-.6*abs(pos[:,1]-.42));shoot=pos[key].copy()
views+= [(a,e,.22,shoot) for a,e in [(0,0),(85,-14),(177,10),(275,-10)]]
def display(im):
 m=im[:,:,3:4]/255.;bg=np.array([183,190,187]);return Image.fromarray((im[:,:,:3]*m+bg*(1-m)).astype('B'))
so2=Path(tmp.name)/'layers.so';subprocess.run(['cc','-O2','-shared','-fPIC','tools/specimen-pine-optical-layers.c','-lm','-o',str(so2)],check=True);cost=ctypes.CDLL(str(so2)).layers;cost.argtypes=C.argtypes
def layers(geo,im,theta,el,N,span,ctr):
 u=np.deg2rad(theta);v=np.deg2rad(el);z=np.array([np.sin(u)*np.cos(v),np.sin(v),np.cos(u)*np.cos(v)]);x=np.array([np.cos(u),0,-np.sin(u)]);y=np.cross(z,x);m=np.stack((x,-y,z)).astype('f')
 gross=np.zeros((N,N),'I');cut=np.zeros_like(gross);pos,uv=geo[2];ph=im[2];q=np.ascontiguousarray((pos-np.array(ctr,'f'))@m.T,'f');q[:,:,:2]*=N/span;q[:,:,:2]+=N*.5;uv=np.ascontiguousarray(uv,'f');cost(q.ctypes.data,uv.ctypes.data,len(q),ph.ctypes.data,ph.shape[1],ph.shape[0],N,gross.ctypes.data,cut.ctypes.data)
 return {'allSamples':int(gross.sum()),'cutoutSamples':int(cut.sum()),'cutoutPixels':int((cut>0).sum()),'meanCutoutLayers':round(float(cut.sum()/max(1,(cut>0).sum())),3)}
scores=[];sheet=Image.new('RGB',(3*300,4*323),'#b7bebb');D=ImageDraw.Draw(sheet)
for l,(a,e,s,c) in enumerate(views):
 imgs=[draw(geo,im,a,e,512,s,c) for geo,im in batch]
 # Low-pass alpha is coverage, not the number of triangle submissions.
 # Texture score uses equal compositing against one neutral study background.
 aa=[x[:,:,3]>72 for x in imgs];ref=aa[0];color=[np.asarray(display(x)).astype(float) for x in imgs];r={}
 for j,n in [(1,'v61'),(2,'candidate')]:
  touch=aa[j]|ref;xor=aa[j]^ref;r[n]={'IoU':round(float((aa[j]&ref).sum()/touch.sum()),4),'coverage':round(float(aa[j].sum()/ref.sum()),4),'lowpassMaskMAE':round(float(np.abs(gaussian_filter(ref.astype(float),1.6)-gaussian_filter(aa[j].astype(float),1.6))[touch].mean()),4),'RGB_MAE':round(float(np.abs(color[j]-color[0])[touch].mean()),3)}
 for j,n in [(1,'v61'),(2,'candidate')]:r[n].update(layers(*batch[j],a,e,512,s,c))
 scores.append({'azimuth':a,'elevation':e,'span_relative':s,**r})
 if l in (0,2,8,9):
  row=(0,2,8,9).index(l)
  for j,im in enumerate(imgs):
   pic=display(im);pic.save(out/f'view-{l}-{j}.png');sheet.paste(pic.resize((300,300),Image.Resampling.LANCZOS),(j*300,row*323+21));D.text((j*300+7,row*323+3),['AUTHORED REFERENCE','V61 PREVIOUS','CANDIDATE'][j]+f'  {a:03} deg'+('  /  shoot close-up' if l>=8 else ''),fill='#28322e')
sheet.save(out/'optical-study.jpg',quality=90);(out/'optical-metrics.json').write_text(json.dumps(scores,indent=2)+'\n')
for b in (scores[:8],scores[8:]):
 for j in ('v61','candidate'):print(j,{k:round(float(np.mean([v[j][k] for v in b])),3) for k in b[0][j]})
