"""Derive the fictional headwall from the CC0 northern Seekofel survey.
python tools/bake-headwall-survey.py seekofel-detail.tif seekofel-ortho.png
Exact upstream request, coordinate transform and checksums: SOURCE.md.
"""
import base64,sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates,distance_transform_edt
src=np.asarray(Image.open(sys.argv[1]),dtype=float)
assert src.shape==(1680,1200)
invalid=(src<1000)|(src>3500)|~np.isfinite(src)
# The official crop contains 43 out-of-range/nodata pixels outside the
# transformed footprint. Fill for the Gaussian only; never sample them.
D,nearest=distance_transform_edt(invalid,return_indices=True)
src=src.copy();src[invalid]=src[tuple(nearest[:,invalid])]
clearance=distance_transform_edt(~invalid)
# Preserve actual erosion surfaces, suppress only sub-metre overview artefacts.
src=gaussian_filter(src,.55)
photo=np.asarray(Image.open(sys.argv[2]).convert('RGB'),dtype=float)
assert photo.shape==(2048,1536,3)
def smooth(a,b,t):
 q=np.clip((t-a)/(b-a),0,1);return q*q*(3-2*q)
def sourceXY(x,z):
 c=407+z*.063;r=392+(x-1075)*.175
 e=729505.399308583+(c+.5)*15.6233247304252
 n=5181008.15823015-(r+.5)*15.622287864511
 return e,n
def height(x,z):
 e,n=sourceXY(x,z)
 coords=[(5175701.2498786328-n)/2.5-.5,(e-734198.7500008999)/2.5-.5]
 assert np.min(map_coordinates(clearance,coords,order=1,mode='nearest'))>10
 return 35+.50*(map_coordinates(src,coords,order=1,mode='nearest')-1490)
media=Path('dist/media/headwall-survey');media.mkdir(exist_ok=True)
x=np.linspace(1160,2150,133);z=np.linspace(-1410,660,277)
xx,zz=np.meshgrid(x,z);h=np.round(height(xx,zz)*2).astype('<i2')
assert h.min()>0 and h.max()<1670
s=base64.b64encode(h.tobytes()).decode()
(media/'relief.mjs').write_text('// Generated DEM derivative: signed little-endian half-metres; 133 by 277, x fastest.\nexport const relief=\n'+'+\n'.join('"'+s[j:j+112]+'"' for j in range(0,len(s),112))+';\n')
# Uniquely mapped material over the transformed area. The atlas carries
# de-shadowed relative reflectance and measured orientation, not painted
# directional lighting. Normal reconstruction follows the moving game sun.
W,H=512,1024
x=1160+(np.arange(W)+.5)*990/W;z=-1410+(np.arange(H)+.5)*2070/H
xx,zz=np.meshgrid(x,z);y=height(xx,zz)
e,n=sourceXY(xx,zz)
coords=[(5175700-n)*2048/4200-.5,(e-734200)*1536/3000-.5]
px=np.stack([map_coordinates(photo[:,:,i],coords,order=1,mode='nearest') for i in range(3)],axis=2)
r,g,b=np.moveaxis(px,2,0);l=.24*r+.56*g+.20*b
log=np.log(np.maximum(l,18))
cast=(1-smooth(42,98,l))*smooth(-.035,.22,(b-r)/np.maximum(35,l))
valid=np.maximum(0.,1-gaussian_filter(cast,3)*2.8)
# Remove the broad 2006 solar pattern; preserve non-directional mineral
# reflectance and crack/abrasion changes at measured scales of 2–50 m.
fine=np.clip(log-gaussian_filter(log,2.4),-.44,.44)*.86
macro=np.clip(gaussian_filter(log,2.4)-gaussian_filter(log,15),-.52,.52)*.88
chroma=(g-.48*r-.52*b)/np.maximum(32,l)
vegetation=smooth(.015,.15,chroma)
concave=np.clip((gaussian_filter(y,6)-y)/17,-1,1)
rel=.98+(fine+macro)*valid-.17*np.maximum(0,concave)+.075*np.maximum(0,-concave)-.17*vegetation
# Small actual stone surface irregularity; preserve real DEM normals. The
# photograph perturbs elevation by less than a metre, never the silhouette.
micro=np.clip(fine*valid,-.30,.30)*1.3
dz,dx=np.gradient(y+micro,2070/H,990/W)
norm=np.stack([-dx,np.ones_like(y),-dz],axis=2)
norm/=np.sum(np.abs(norm),axis=2)[...,None]
packed=np.stack((np.clip((rel-.48)/.98,0,1),norm[:,:,0]*.5+.5,norm[:,:,2]*.5+.5),axis=2)
# Store the measured channels and the existing RGBA CC0 fallback in ONE
# atlas. The right half repeats the old 256 tile exactly, leaving ample
# mipmap gutter at the boundary. One sampler/unit in the terrain shader.
atlas=np.empty((1024,1024,4),dtype=np.uint8);atlas[:,:512,:3]=np.uint8(np.round(packed*255));atlas[:,:512,3]=255
legacy=np.asarray(Image.open('dist/media/headwall/cliff-photo.png').convert('RGBA'),dtype=np.uint8)
assert legacy.shape==(256,256,4)
atlas[:,512:,:]=np.tile(legacy,(4,2,1))
Image.fromarray(atlas,'RGBA').save(media/'facets.webp',lossless=True,method=6,exact=True)
print('height:',h.min()/2,h.max()/2,h.shape,'facet bytes:',(media/'facets.webp').stat().st_size)
