"""Bake fictional scenery from the Province of Bolzano's CC0 Braies DTM crop.
Usage: python tools/bake-survey-massif.py braies.tif braies-ortho2006.png
Source WCS request, exact dimensions and license: dist/media/survey-massif/SOURCE.md.
No external requests from the game. Requires numpy, scipy and Pillow.
"""
from pathlib import Path
import base64,sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter

src=np.array(Image.open(sys.argv[1]),dtype=float)
assert src.shape==(768,768) and np.all((src>1000)&(src<3500))
src=gaussian_filter(src,.72) # smooth nearest-neighbour WCS overview plateaus before derivatives
media=Path('dist/media/survey-massif');media.mkdir(parents=True,exist_ok=True)
def smooth(a,b,q):
 t=np.clip((q-a)/(b-a),0,1);return t*t*(3-2*t)
def sourceXY(x,z):
 # Rotate and uniformly rescale the surveyed valley for the fictional route;
 # coordinates in ETRS89/UTM32N. No pixel recycling or angular repetition.
 co,si=np.cos(-1.32645),np.sin(-1.32645)
 r=np.maximum(abs(x),abs(z));k=.99*np.maximum(r-1570,0)/np.maximum(1.,r)
 e=735893+k*(-co*x+si*z);n=5175729+k*(si*x+co*z)
 return e,n
def raw(x,z):
 e,n=sourceXY(x,z)
 return map_coordinates(src,[(5181008.15823-n)/15.622287865-.5,(e-729505.39931)/15.62332473-.5],order=1,mode='nearest')
def world(x,z):
 h=raw(x,z);r=np.maximum(abs(x),abs(z))
 return (np.maximum(20,h-1450)*1.12+225)*(1-smooth(5420,6200,r))-225
R=6200
N=1280
axis=(np.arange(N)+.5)*(2*R/N)-R
x,z=np.meshgrid(axis,axis)
h=raw(x,z);y=world(x,z)
gradz,gradx=np.gradient(y,2*R/N)
norm=np.stack([-gradx,np.ones_like(h),-gradz],axis=2)
norm/=np.linalg.norm(norm,axis=2)[...,None]
slope=1-norm[:,:,1]
concave=np.clip((gaussian_filter(h,8)-h)/43,-1,1)
lap=np.clip((gaussian_filter(h,2.3)-h)/11,-1,1)
# Exposed dolomite above talus; existing forest stops before the rock crest.
# Albedo encodes geology/sky visibility only, NOT sun azimuth or hillshade.
rock=np.clip(.78*smooth(1920,2430,h)+.75*smooth(.055,.32,slope),0,1)
talus=smooth(1840,2270,h)*(1-smooth(.135,.42,slope))*(1-smooth(2490,2740,h))
meadow=smooth(1660,2140,h)*(1-smooth(.07,.28,slope))
c=np.empty((*h.shape,3));c[:]=[52,66,56]
def tone(c,rgb,w):return c*(1-w[...,None])+np.array(rgb)*w[...,None]
c=tone(c,[105,108,78],meadow*.9)
c=tone(c,[155,151,138],rock)
c=tone(c,[148,142,125],talus*.68)
bed=h-.05*x+.035*z+14*np.sin(x/530)*np.sin(z/655)
strata=np.cos(bed/9.6+.29*np.sin(x/265))*.5+.5
band=.034*rock*smooth(.09,.35,slope)*(strata-.55)
# Triplanar projected CC0 cliff luminance baked into the single colour map,
# including the reservoir of bedding on steeper faces. No added shader samples.
photo=np.asarray(Image.open('dist/media/headwall/cliff-photo.png')).astype(float)/255
def rockPhoto(U,V,channel):
 return map_coordinates(photo[:,:,channel],[(V%1)*255,(U%1)*255],mode='wrap',order=1)-.5
w=np.abs(norm[:,:,0])/(.0001+np.abs(norm[:,:,0])+np.abs(norm[:,:,2]))
along=12*np.sin(z/290+x/450)+5*np.cos(x/220)
a=rockPhoto((z+along)/178,bed/127,0)*w+rockPhoto((x-along)/184+.37,bed/130+.26,0)*(1-w)
b=rockPhoto((z-along*.45)/65,bed/52+.13,1)*w+rockPhoto((x+along*.4)/69+.17,bed/55,1)*(1-w)
grain=1-.16*concave-.13*lap+band+(a*.37+b*.17)*rock
gradz,gradx=np.gradient(y+rock*(a*9+b*3),2*R/N)
norm=np.stack([-gradx,np.ones_like(h),-gradz],axis=2)
norm/=np.linalg.norm(norm,axis=2)[...,None]
c*=grain[...,None]
shelf=smooth(2500,2800,h+np.maximum(concave,0)*75)*(1-smooth(.07,.39,slope))*smooth(-.40,.48,concave)
c=tone(c,[191,193,186],shelf*.76)
# WMS RGB is used for non-directional material classification and local
# reflectance, not baked illumination. Relative dark/cool cast-shadow pockets
# fall back to the surveyed slope classification rather than darkening cliffs.
ortho=np.asarray(Image.open(sys.argv[2]).convert('RGB'),dtype=float)
assert ortho.shape==(2048,2048,3)
e,n=sourceXY(x,z)
coord=[(5181000-n)*2048/12000-.5,(e-729500)*2048/12000-.5]
pix=np.stack([map_coordinates(ortho[:,:,i],coord,order=1,mode='nearest') for i in range(3)],axis=2)
rr,gg,bb=np.moveaxis(pix,2,0)
L=.27*rr+.52*gg+.21*bb
chrom=(gg-.48*rr-.52*bb)/np.maximum(25,L)
cast=(1-smooth(47,103,L))*smooth(-.06,.23,(bb-rr)/np.maximum(35,L))
# Exclude roads/buildings/settled low parts of the aerial crop from the
# fictional scenery; use the photo mainly where natural slopes dominate.
use=smooth(1600,1910,h)*(1-cast*.96)
veg=smooth(-.014,.095,chrom)
stone=(1-veg)*(.64+.36*smooth(65,152,L))
forest=veg*(1-smooth(47,109,L))*(1-smooth(2080,2460,h))
grass=veg*(1-forest)
target=np.empty_like(c);target[:]=[117,116,97]
target=tone(target,[179,175,163],stone)
target=tone(target,[103,112,78],grass)
target=tone(target,[42,58,49],forest)
# Spatial high-pass suppresses large sun/cast-shadow lobes; attenuation of
# shadow boundaries avoids tracing the 2006 sun into the current time of day.
log=np.log(np.maximum(L,18))
rel=np.clip(log-gaussian_filter(log,3.1),-.38,.38)*.83+np.clip(gaussian_filter(log,2.2)-gaussian_filter(log,14),-.29,.29)*.64
coverage=np.minimum(1,np.maximum(0,1-gaussian_filter(cast,3)*2.6))
# Combine surveyed relief occlusion / cross-lit fractures with the measured
# distribution of pale rock, scree fans, and breaks in alpine vegetation.
target*=(1+rel*coverage)[...,None]*grain[...,None]
c=c*(1-.84*use[...,None])+target*(.84*use[...,None])
Image.fromarray(np.uint8(np.clip(np.round(c),0,255))).save(media/'facies.webp',quality=89,method=6)

seg=512;rows=34
# Four square strips with shared corner vertices and wrap indices.
# The first row begins outside the gameplay square; relief merges past its fringe.
ii=np.arange(seg);f=ii//(seg//4);u=(ii%(seg//4))/(seg//4)*2-1
xx=np.choose(f,[u,np.ones_like(u),-u,-np.ones_like(u)])
zz=np.choose(f,[-np.ones_like(u),u,np.ones_like(u),-u])
r=np.r_[2350,2420,np.linspace(2535,R,rows-1)]
height=np.round(world(r[:,None]*xx,r[:,None]*zz)*2).astype('<i2')
assert height.shape==(rows+1,seg)
coords=[(r[:,None]*zz+R)*N/(2*R)-.5,(r[:,None]*xx+R)*N/(2*R)-.5]
vn=np.stack([map_coordinates(norm[:,:,k],coords,order=1,mode='nearest') for k in range(3)],axis=2)
vn/=np.maximum(1e-6,np.sum(abs(vn),axis=2))[...,None]
octets=np.uint8(np.clip(np.round((vn[:,:,[0,2]]*.5+.5)*255),0,255))
data=base64.b64encode(height.tobytes()).decode()
oct64=base64.b64encode(octets.tobytes()).decode()
def chunks(s):return '+\n'.join('"'+s[i:i+112]+'"' for i in range(0,len(s),112))
(media/'heights.mjs').write_text('// Generated by tools/bake-survey-massif.py. Signed little-endian half-metres.\nexport const heights=\n'+chunks(data)+';\n// Upper hemisphere Y-up octahedral normals, allocated once as vertices.\nexport const normals=\n'+chunks(oct64)+';\n')
print('height range',height.min()/2,height.max()/2,'textures',(media/'facies.webp').stat().st_size)
