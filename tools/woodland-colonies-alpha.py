"""CPU reference: conservative image-space projected-area proxy, alpha-weighted.
Uses sample points in the real UV triangle, not the rectangular atlas tile or
a rendered scene. Mip filtering and GPU frame cost are intentionally unknown.
"""
from pathlib import Path
import ast,json,numpy as np
from PIL import Image
for f in ast.parse(Path('tools/bake-woodland-botany.py').read_text()).body:
 if isinstance(f,ast.FunctionDef) and f.name=='read_model':
  import struct
  exec(compile(ast.Module([f],type_ignores=[]),'WML1 decoder','exec'))
legacy=Path('dist/media/woodland-botany');candidate=Path('dist/media/woodland-colonies');lod=Path('dist/media/living-flora-lod')
def measure(model,photo,w,h,threshold):
 p,n,uv,idx=read_model(model);quad=p[idx]*[w,h,w];area=.5*np.cross(quad[:,1]-quad[:,0],quad[:,2]-quad[:,0]);weight=np.array([np.hypot(area[:,0],area[:,2]),np.abs(area[:,1])])
 tex=np.array(Image.open(photo).convert('RGBA'))[:,:,3];H,W=tex.shape
 yy,xx=np.mgrid[0:80,0:80].astype(float);u=(xx+.5)/80;v=(yy+.5)/80;v[u+v>1]=1-v[u+v>1];u=np.where((xx+.5+yy+.5)>80,1-u,u)
 bary=np.stack([1-u-v,u,v],axis=-1).reshape(-1,3);fractions=[]
 for tri in uv[idx]:
  q=bary@tri;iu=(q[:,0]*W).astype(int).clip(0,W-1);iv=((1-q[:,1])*H).astype(int).clip(0,H-1);fractions.append(np.mean(tex[iv,iu]>threshold*255))
 return {'triangleUpper':np.round(weight.sum(1),7).tolist(),'alphaUpper':np.round(weight@np.array(fractions),7).tolist()}
def derive():
 out={}
 for old,d in [(True,legacy),(False,candidate)]:
  label='old' if old else 'new';a=d/'clumps.webp'
  out[label]={k:measure(p,a,w,h,.32) for k,p,w,h in [('leaf',d/'weed0-middle.bin',2.05,1.82),('fern',lod/'fern0.bin',1.19,1.42)]}
  for name in ['weed0','weed1','grass3']:
   out[label][name+'-near']=measure(d/(name+'.bin'),d/('weed-color.webp' if old else 'beds-color.webp'),1,1,.31)
   out[label][name+'-middle']=measure(d/(name+'-middle.bin'),a,1,1,.24)
 return out
if __name__=='__main__':print(json.dumps(derive(),indent=2))
