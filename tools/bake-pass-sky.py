"""Bake CC0 HDR upper hemispheres and their diffuse radiance probes; python + numpy, pillow.
Usage: OPENBLAS_NUM_THREADS=1 python tools/bake-pass-sky.py input_HDR_directory
Input filenames: kloppenheim_06_puresky.hdr, kloppenheim_03_puresky.hdr (official 4K).
Only the sky above the true horizon is decoded/shipped; no photographed terrain or audio.
"""
import hashlib, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image

OUT=Path(__file__).resolve().parent.parent/'dist/media/pass-sky'
LUM=np.array([.2126,.7152,.0722],dtype='f4')
SOURCES=[
 ('low','kloppenheim_06_puresky','63e9826c43b973f8b6ecb07cb6a89227',1.37,1.50),
 ('high','kloppenheim_03_puresky','09c9e57a51e6eed81ac70e194d58eab2',1.35,1.65)]
def read_upper(path):
 with open(path,'rb') as f:
  while f.readline().strip(): pass
  line=f.readline().decode();ny,h,px,w=line.split();w,h=int(w),int(h)
  assert (ny,px,w,h)==('-Y','+X',4096,2048)
  a=np.empty((h//2,w,4),dtype=np.uint8)
  for row in a:
   assert f.read(4)==bytes([2,2,w>>8,w&255])
   for ch in range(4):
    data=bytearray()
    while len(data)<w:
     n=f.read(1)[0]
     if n>128:data+=f.read(1)*(n-128)
     else:data+=f.read(n)
    row[:,ch]=np.frombuffer(data,np.uint8)
 return np.ldexp(a[:,:,:3].astype('f4'),a[:,:,3:4].astype('i2')-136)

def srgb(x):return np.where(x<.0031308,12.92*x,1.055*np.maximum(x,0)**(1/2.4)-.055)
def rounded(x):return np.round(x,6).tolist()
def irradiance(a,target):
 # Equal-solid-angle quadrature. +Z = photographed solar azimuth; +Y = up.
 # The lower hemisphere is diffuse terrain bounce, not a mirrored sky.
 a=a[3::8,3::8]; h,w=a.shape[:2]; lon=(np.arange(w)+.5)/w*2*math.pi-math.pi
 lat=math.pi/2-(np.arange(h)+.5)/h*(math.pi/2)
 z=np.cos(lat)[:,None]*np.cos(lon);x=np.cos(lat)[:,None]*np.sin(lon);y=np.broadcast_to(np.sin(lat)[:,None],x.shape)
 weight=np.cos(lat)[:,None]*math.pi*.5/h*(2*math.pi/w)
 # Diffuse only: excise direct solar aureole and independently represent it as the key.
 a=a*np.minimum(1.,np.percentile(a@LUM,94)/np.maximum(a@LUM,1e-6))[...,None]
 up=(a*(weight*y)[...,None]).sum((0,1)); a=a*(target/(up@LUM))
 g=np.broadcast_to(np.array([.105,.09,.066])*target,a.shape)
 def sh(x,y,z):
  return np.stack([np.full_like(x,.282095),.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)],axis=-1)
 return np.einsum('hwb,hwc->bc',sh(x,y,z),a*weight[...,None])+np.einsum('hwb,hwc->bc',sh(x,-y,z),g*weight[...,None])
def main():
 OUT.mkdir(exist_ok=True,parents=True);meta={};provenance=[]
 for name,id,md5,exposure,ambient in SOURCES:
  path=Path(sys.argv[1])/(id+'.hdr'); raw=path.read_bytes(); assert hashlib.md5(raw).hexdigest()==md5
  a=read_upper(path); h,w=a.shape[:2];lum=a@LUM; iy,ix=np.unravel_index(lum.argmax(),lum.shape); e=(1-(iy+.5)/h)*math.pi/2
  # Sub-degree image of the sun cannot follow hour / advect with the clouds: repair
  # that disk from nearby measured radiance, then render the disk only once in-scene.
  win=42;sl=np.s_[max(0,iy-win):min(h,iy+win+1),ix-win:ix+win+1]
  yy,xx=np.ogrid[0:h,0:w];rad=np.hypot((xx-ix)*math.cos(e),(yy-iy))*90/h
  ann=(rad>.80)&(rad<1.15); rim=np.median(a[ann],axis=0)
  tint=np.median(a[rad<.18],axis=0);tint=tint/np.max(tint)
  mix=np.clip((rad[sl]-.37)/.48,0,1);mix=mix*mix*(3-2*mix);a[sl]=rim+(a[sl]-rim)*mix[...,None]
  a=np.roll(a,w//2-int(ix),axis=1)
  sh=irradiance(a,ambient);v=exposure/np.percentile(a@LUM,62)
  # A single global luminance-preserving shoulder; no local halos/contrast masks.
  exposed=a*v;y=exposed@LUM;display=np.clip(srgb(exposed/(1+y[...,None])),0,1)
  # Absolute pole has no azimuth. Source rasters already include the stitched cap.
  img=Image.fromarray(np.uint8(np.clip(display*255+.5,0,255)))
  img=img.resize((3072,768),Image.Resampling.LANCZOS);dst=OUT/(name+'.webp')
  img.save(dst,'WEBP',quality=91,method=6,exact=True)
  horizon=np.median(display[-37:],axis=(0,1))
  meta[name]={'sourceElevation':round(e,7),'horizonSRGB':rounded(horizon),'directLinear':rounded(tint),'sh':rounded(sh)}
  provenance.append({'asset':id,'url':'https://polyhaven.com/a/'+id,'authors':['Greg Zaal','Jarod Guest'],'license':'CC0-1.0','licenseURL':'https://polyhaven.com/license','filesAPI':'https://api.polyhaven.com/files/'+id,'source':'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/'+id+'_4k.hdr','sourceBytes':len(raw),'sourceMD5':md5,'sourceSHA256':hashlib.sha256(raw).hexdigest(),'product':dst.name,'productSHA256':hashlib.sha256(dst.read_bytes()).hexdigest(),'productBytes':dst.stat().st_size,'resolution':[3072,768]})
  print(name,'probe upward',ambient,'sun',e,'tint',tint,'horizon',horizon,dst.stat().st_size)
 (OUT/'radiance.mjs').write_text('// Derived from the HDR originals by tools/bake-pass-sky.py, linear sRGB SH.\nexport const SKY_RADIANCE='+json.dumps(meta,separators=(',',':'))+';\n')
 (OUT/'sources.json').write_text(json.dumps({'method':'See tools/bake-pass-sky.py; top 90 degrees only, solar disk separated, linear-sRGB diffuse L2 SH radiance, photographed ground discarded.','sources':provenance},indent=2)+'\n')
if __name__=='__main__':main()
