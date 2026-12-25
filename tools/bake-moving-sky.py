"""Bake true photographed, unwarped upper-hemisphere octahedral sky maps.

Usage: OPENBLAS_NUM_THREADS=1 python tools/bake-moving-sky.py /path/to/HDRs
Sources are the official 4096x2048 RGBE files, verified by official MD5.
No photographed terrain or foreground survives the reprojection.
"""
from pathlib import Path
import sys,json,hashlib,math,runpy
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
old=runpy.run_path(str(Path(__file__).with_name('bake-pass-sky.py')))
read_upper=old['read_upper'];LUM=old['LUM'];srgb=old['srgb']
OUT=Path(__file__).resolve().parent.parent/'dist/media/moving-sky'
SOURCES=[
 ('dawn','citrus_orchard_puresky','a9c00c36d814cc868113382c0d3fe27f',['Dimitrios Savva','Jarod Guest'],1.13,18459533),
 ('day','sunflowers_puresky','7ca3349587930ac40b2eb7720e093839',['Sergej Majboroda','Jarod Guest'],1.19,21248671)]
N=1536

def octahedron():
 # UV square, up at centre, true horizon along all four edges. TextureLoader
 # flips RGB image Y once, so top of file corresponds to positive texture V.
 u=(np.arange(N,dtype='f4')+.5)*2/N-1
 v=1-(np.arange(N,dtype='f4')+.5)*2/N
 px,pz=(u[None,:]+v[:,None])*.5,(u[None,:]-v[:,None])*.5
 py=1-np.abs(px)-np.abs(pz)
 ln=np.sqrt(px*px+py*py+pz*pz)
 return np.arctan2(px,pz),np.arcsin(np.clip(py/ln,0,1))

def bake():
 OUT.mkdir(exist_ok=True,parents=True);records=[]
 lon,lat=octahedron()
 for file,asset,md5,authors,exposure,size in SOURCES:
  src=Path(sys.argv[1])/(asset+'-4k.hdr');raw=src.read_bytes();assert len(raw)==size and hashlib.md5(raw).hexdigest()==md5
  sky=read_upper(src);h,w=sky.shape[:2];lum=sky@LUM
  iy,ix=np.unravel_index(lum.argmax(),lum.shape);solar_elev=(1-(iy+.5)/h)*math.pi/2
  # Remove only the direct solar disk, not natural cloud edges or the real
  # broad scattering in the captured sky. Citrus Orchard has an obscured
  # disc already; the luminance range confirms this, so retain its actual rim.
  if float(lum.max()/np.percentile(lum,95))>80:
   yy,xx=np.ogrid[0:h,0:w]
   radius=np.hypot((xx-ix)*math.cos(solar_elev),yy-iy)*90/h
   window=64
   sl=np.s_[max(0,iy-window):min(h,iy+window+1),max(0,ix-window):min(w,ix+window+1)]
   ann=(radius>.9)&(radius<1.45);rim=np.median(sky[ann],axis=0)
   weight=np.clip((radius[sl]-.32)/.68,0,1);weight=weight*weight*(3-2*weight)
   sky[sl]=rim+(sky[sl]-rim)*weight[...,None]
  sky=np.roll(sky,w//2-int(ix),axis=1)
  # Longitude wraps at source seam; latitude clamps to the last actual upper
  # row (not a mirrored or invented lower hemisphere). No per-pixel runtime
  # azimuth or elevation distortion. Resample in linear radiance, then encode.
  ss=np.concatenate((sky[:,-1:],sky,sky[:,:1]),axis=1)
  coords=((1-lat/(math.pi/2))*h-.5,(lon/(2*math.pi)+.5)*w+.5)
  photometric=np.stack([map_coordinates(ss[:,:,k],coords,order=1,mode='nearest',prefilter=False) for k in range(3)],axis=-1)
  factor=exposure/np.percentile(sky@LUM,62)
  rgb=photometric*factor;lum=rgb@LUM;rgb=np.clip(srgb(rgb/(1+lum[...,None])),0,1)
  dst=OUT/(file+'.webp');Image.fromarray(np.uint8(rgb*255+.5)).save(dst,'WEBP',quality=90,method=6,exact=True)
  records.append({'product':dst.name,'asset':asset,'authors':authors,'license':'CC0-1.0','licenseURL':'https://polyhaven.com/license','infoURL':'https://polyhaven.com/a/'+asset,'filesAPI':'https://api.polyhaven.com/files/'+asset,'source':'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/'+asset+'_4k.hdr','sourceBytes':size,'sourceMD5':md5,'sourceSHA256':hashlib.sha256(raw).hexdigest(),'productBytes':dst.stat().st_size,'productSHA256':hashlib.sha256(dst.read_bytes()).hexdigest(),'resolution':[N,N],'sourceSolarElevationDegrees':round(solar_elev*180/math.pi,6),'exposure':exposure})
  print(file,'elevation',records[-1]['sourceSolarElevationDegrees'],'bytes',dst.stat().st_size,flush=True)
 (OUT/'sources.json').write_text(json.dumps({'method':'bake-moving-sky.py: true upper hemisphere octahedral directions, linear radiance sample, isolated solar disk removed when present, global luminance shoulder and sRGB. Existing scene-calibrated ambient/key retained.','sources':records},indent=2)+'\n')
if __name__=='__main__':bake()
