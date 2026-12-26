"""Offline bake; run from repo root: python tools/bake-massif-stone.py braies.tif.
Inputs are the exact documented CC0 DTM, existing surveyed facies and two packed rock photos.
Never a map service request at runtime. No altered geometry, skyline, or painted sun.
"""
import base64,hashlib,re,sys,subprocess
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter

D=Path('dist/media')
O=D/'massif-stone';O.mkdir(exist_ok=True)
file=Path(sys.argv[1]);assert hashlib.sha256(file.read_bytes()).hexdigest()=='2a116b5b1eb7135d9c88e637bf784cad138e1096c457a329bcd6c351f52f470b'
src=gaussian_filter(np.asarray(Image.open(file),dtype=np.float32),.72)
def sm(a,b,v):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def sample(a,u,v,wrap=False):return map_coordinates(a,[v,u],order=1,mode='grid-wrap' if wrap else 'nearest')
def lum(a):return a[...,0]*.26+a[...,1]*.56+a[...,2]*.18
def decode(s):
 b=base64.b64decode(''.join(re.findall(r'"([a-zA-Z0-9+/=]+)"',s)));return np.frombuffer(b,dtype='<i2').astype(np.float32)*.5
def surface(x,z,y,slope,ds,openRock,photo):
 # Gravity sorts the apron: loose talus on gentler slopes below exposed source faces.
 dz,dx=np.gradient(y,ds,ds); hollow=(gaussian_filter(y,46/ds)-y)/19
 source=sm(.45,1.20,slope)*openRock
 nearby=gaussian_filter(maximum_filter(source,size=max(3,round(105/ds))),48/ds)
 talus=nearby*(1-sm(.60,1.21,slope))*(.77+.23*sm(-.2,1.3,hollow))
 # Rock ledges lie on common gently dipping bedding planes, but exposure is
 # interrupted by real drainage slots and changing sediment-bed thickness.
 jointField=sample(photo[...,1],(x*.34+z)/127*256,(x-.27*z)/145*256,True)-.5
 course=y+.052*x-.087*z+9*np.sin(z/284+x/580)+15*np.cos(x/655-z/420)
 phase=course/50 + .42*np.sin(course/114+z/760)+.13*np.sin(x/290)+.07*jointField
 d=np.abs((phase+.5)%1-.5)
 bluffs=source*(1-.78*talus)
 band=(1-sm(.045,.22,d))*bluffs; ledge=(sm(.012,.09,d)-sm(.11,.27,d))*bluffs
 crack=(1-sm(.025,.18,np.abs(jointField)))*bluffs
 # Succession of cliff faces, recesses and talus ribs, regardless of sun direction.
 # Geometry is the survey; these offsets are subgrid material relief only.
 shape=bluffs*(6*np.tanh(np.sin(2*np.pi*phase)*2.1)+jointField*7)-3*crack
 sz,sx=np.gradient(y+shape,ds,ds)
 n=np.stack([-sx,np.ones_like(y),-sz],axis=-1)
 n/=np.sum(np.abs(n),axis=-1)[...,None]
 # Omnidirectional sky accessibility estimated from eight rays at four ranges.
 Y,X=np.indices(y.shape,dtype=np.float32);op=0
 for a in np.arange(8)*np.pi/4:
  horizon=0
  for dist in [23,63,138,300]:
   horizon=np.maximum(horizon,(sample(y,X+np.sin(a)*dist/ds,Y+np.cos(a)*dist/ds)-y)/dist)
  op+=horizon/np.sqrt(1+horizon*horizon)/8
 return n, np.clip(op,0,.86),talus,bluffs,band,ledge,crack,jointField
N=1280;R=6200;ds=2*R/N;a=(np.arange(N,dtype=np.float32)+.5)*ds-R
x,z=np.meshgrid(a,a);r=np.maximum(np.abs(x),np.abs(z));k=.99*np.maximum(r-1570,0)/np.maximum(r,1)
co,si=np.cos(-1.32645),np.sin(-1.32645)
e=735893+k*(-co*x+si*z);n=5175729+k*(si*x+co*z)
h=sample(src,(e-729505.39931)/15.62332473-.5,(5181008.15823-n)/15.622287865-.5)
y=(np.maximum(20,h-1450)*1.12+225)*(1-sm(5420,6200,r))-225
s=np.hypot(*np.gradient(y,ds,ds))
legacy=np.asarray(Image.open(D/'survey-massif/facies.webp').convert('RGB'),dtype=np.float32)/255
photo=np.asarray(Image.open(D/'headwall/cliff-photo.png').convert('RGBA'),dtype=np.float32)/255
L=lum(legacy); green=sm(.012,.115,(legacy[...,1]-.48*legacy[...,0]-.52*legacy[...,2])/np.maximum(.1,L))
expose=np.clip(.56*sm(1900,2440,h)+.87*sm(.26,.98,s),0,1)
Nrm,oc,T,B,bd,li,jt,J=surface(x,z,y,s,ds,expose,photo)
# Conservatively borrow the measured distribution of settled fine vegetation
# in the prior orthophoto derivative. Keep troughs running down through the
# timberline and avoid a horizontal green shelf across tall cliffs.
shrub=green*(1-sm(2110,2510,h))*(1-sm(.69,1.6,s))
bare=np.clip(.60*expose+.68*T+.36*(1-green)-.76*shrub,0,1)
rel=np.clip(1+(L-gaussian_filter(L,5))*2.21,-1,1.39)
# Grayscale optical reflectance separated from direction-dependent surface
# normals. Damp narrow recesses are darker than adjacent mineral faces.
reflect=(.47+.145*bare+.071*B-.033*T)*np.clip(rel,.68,1.35)*(1-.54*oc)*(1-.26*bd-.085*jt+.09*li)
reflect*=.87+.13*sm(-.06,.15,J)
q=np.stack([np.clip(reflect,0,1),Nrm[...,0]*.5+.5,Nrm[...,2]*.5+.5,.08+.91*bare],axis=2)
# Inner area is never mapped: no need to transport survey data for hidden pixels.
q[r<2260]=[.43,.5,.5,.45];q[r>6060]=[.45,.5,.5,.65]
q=np.round(q*127)/127
Image.fromarray(np.uint8(np.clip(np.round(q*255),0,255))).save(O/'cirque.webp',lossless=True,method=5,exact=True)
# Northern Seekofel exposure: original map carries measured normals and
# ortho-derived relative reflectance at ~2 m. Keep these high-frequency
# normals; layer the same bedding, tree/rock and talus rules over this face.
A=np.array(Image.open(D/'headwall-survey/facets.webp').convert('RGBA'))
Q=A[:,:512].astype(np.float32)/255;ht=decode((D/'headwall-survey/relief.mjs').read_text()).reshape(277,133)
xx,zz=np.meshgrid(1160+(np.arange(512)+.5)*990/512,-1410+(np.arange(1024)+.5)*2070/1024)
yy=sample(ht,(xx-1160)*132/990,(zz+1410)*276/2070);ss=np.hypot(*np.gradient(yy,2070/1024,990/512))
n,oc,T,B,bd,li,jt,J=surface(xx,zz,yy,ss,1.98,sm(165,285,yy),photo)
norm=Q[...,1:3]*2-1
qt=np.clip((1.03+.60*(Q[...,0]-.50))*(1-.55*oc)*(1-.32*bd+.092*li-.084*jt)*(.85+.12*B+.05*T),.34,1.28)
Q[...,0]=np.clip((qt-.35)/.94,0,1)
Q[...,1:3]=.5+.5*(.64*norm+.36*n[...,[0,2]])
Q[...,3]=np.clip(.04+.70*B+.25*T+.19*sm(238,560,yy),.04,.99)
# The authored northern cone obstructed the outer survey. Reconstruct only
# that local surface from two real neighbouring summits on the northern
# walls of the DTM crop. c/r are source raster coordinates, not random noise.
def spur(px,pz):
 u=px-820;v=pz+1260
 # Rotate across the measured crest (rather than along its comparably level bedding).
 co,si=np.cos(1.18),np.sin(1.18);dx=2.05*(u*co+v*si);dz=2.05*(v*co-u*si)
 return sample(src,342+.104*dx+.009*dz,460-.087*dz+.012*dx)
nx,nz=89,133;px,pz=np.meshgrid(np.linspace(380,1260,nx),np.linspace(-1920,-600,nz))
arr=np.int16(np.round(spur(px,pz)*2)).astype('<i2')
b64=base64.b64encode(arr.tobytes()).decode();(O/'spur.mjs').write_text('// CC0 Braies DTM; half metres; x fastest. See SOURCE.md.\nexport const raw='+ '+\n'.join('"'+b64[k:k+112]+'"' for k in range(0,len(b64),112))+';\n')
# Store sampled crest in unused portion of the existing single survey texture:
# the established fallback lookup stays inside u=.625..875, v=.375..625.
H,W=320,480;px,pz=np.meshgrid(380+(np.arange(W)+.5)*880/W,-1920+(np.arange(H)+.5)*1320/H)
# Bedding follows the *final rendered height, after blending and quantization*.
# A material tied only to the pre-blend DTM painted over its own steeper front.
# Sampling the same production heightfield also aligns joints with the footprint.
js="""import{terrain}from'./dist/world.mjs';let a=new Float32Array(480*320);for(let j=0;j<320;j++)for(let i=0;i<480;i++)a[i+j*480]=terrain(380+(i+.5)*880/480,-1920+(j+.5)*1320/320);process.stdout.write(Buffer.from(a.buffer));"""
final=np.frombuffer(subprocess.check_output(['node','--input-type=module','-e',js]),dtype='<f4').reshape(H,W)
ht=spur(px,pz);sx,sz=880/W,1320/H
# Real DTM ribs/furrows beneath the ~35m game triangles. Impose neither new
# triangles nor a second geological surface at the glacial toe.
rockRelief=.71*(ht-gaussian_filter(ht,(4.2,8.4)))
actual=final+.61*rockRelief
ny,nx0=np.gradient(actual,sz,sx);ss=np.hypot(ny,nx0)
openFace=sm(165,350,actual)*(.39+.61*sm(.39,1.5,ss))
n2,oc2,t2,b2,bd2,li2,jt2,J2=surface(px,pz,actual,ss,2.65,openFace,photo)
# Adjacent beds and wedges meet across the *whole* visible wall (world-height
# coordinate). A broader band can be read at a distance; avoid painted uniform
# venetian blinds by interrupting courses at ravines and talus fans.
course=actual+.095*px-.082*pz+12*np.sin(px/212+pz/375)+4*J2
phase=course/48+.27*np.sin(course/133+pz/455)
a=np.abs((phase+.5)%1-.5)
exposure=sm(172,335,actual)*(.52+.48*sm(.33,1.25,ss))
recess=exposure*(1-sm(.043,.207,a))*(.73+.27*sm(-.08,.12,J2))
lip=exposure*(sm(.044,.11,a)-sm(.13,.25,a))
joint=sm(2.8,12.4,-rockRelief)*exposure
bedded=actual+exposure*4.7*np.tanh(np.sin(2*np.pi*phase)*2)-3.4*joint
gy,gx=np.gradient(bedded,sz,sx);nn=np.stack([-gx,np.ones_like(ht),-gy],axis=-1);nn/=np.abs(nn).sum(axis=-1)[...,None]
ggbb=.5+.5*(.94*nn[...,[0,2]]+.06*n2[...,[0,2]])
mineral=np.clip(.51+.17*exposure+.23*J2-.44*oc2-.34*recess-.16*joint+.13*lip,0,1)
sp=np.stack([mineral,ggbb[...,0],ggbb[...,1],np.clip(.08+.67*exposure+.22*t2+.18*sm(220,430,actual),.04,.99)],axis=2)
A[20:340,528:1008]=np.uint8(np.round(sp*255))
A[:,:512]=np.uint8(np.clip(np.round(255*Q),0,255));Image.fromarray(A).save(O/'seekofel.webp',lossless=True,method=5,exact=True)
print('Baked',[(p.name,p.stat().st_size) for p in O.glob('*.webp')])
