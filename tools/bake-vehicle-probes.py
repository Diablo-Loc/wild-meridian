"""Bake four car-height roadside angular proxies from real seed/TIN rays and photographed crown LOD. Not mirror captures."""
import json,sys,hashlib,math
from pathlib import Path
import numpy as np
from PIL import Image
indir=Path(sys.argv[1]);out=Path('dist/media/vehicle-coachwork');out.mkdir(exist_ok=True,parents=True)
s=json.loads((indir/'site.json').read_text());W=s['columns'];H=W//2;D=np.array(s['distances'])
rad=np.array([[.075,.084,.049],[.048,.050,.049],[.052,.118,.129],[.15,.128,.083],[.25,.26,.245]])
def gamma(x):return np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,0)**(1/2.4)-.055)
def linear(x):return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def slot(a):return Image.fromarray(np.pad(a.astype('uint8'),((8,8),(8,8),(0,0)),mode='edge'))
atlas=Image.new('RGBA',(1024,512),(0,0,0,255));cf='dist/media/fir/far-crowns.png';crown=Image.open(cf).convert('RGBA')
Y,X=np.mgrid[0:240,0:240];qx=(X+.5)/120-1;qz=(Y+.5)/120-1;qy=1-np.abs(qx)-np.abs(qz)
ax,az=qx.copy(),qz.copy();below=qy<0;ax[below]=(1-np.abs(qz[below]))*np.sign(qx[below]);az[below]=(1-np.abs(qx[below]))*np.sign(qz[below]);norm=np.sqrt(ax*ax+qy*qy+az*az)
u=(np.arctan2(ax,-az)/(2*np.pi)+.5)*W-.5;v=(.5-np.arcsin(qy/norm)/np.pi)*H-.5
def project(im):
 ix=np.floor(u).astype(int);iy=np.floor(v).astype(int);wx=(u-ix)[...,None];wy=(v-iy)[...,None]
 return sum(im[np.clip(iy+dy,0,H-1),(ix+dx)%W]*(wy if dy else 1-wy)*(wx if dx else 1-wx) for dy in [0,1] for dx in [0,1])
anchors=[]
for k,a in enumerate(s['anchors']):
 rays=np.fromfile(indir/('rays%d.bin'%k),dtype='<f4').reshape(W,len(D),2);front=np.full((H,W),1e6);sky=np.ones((H,W));colors=np.zeros((H,W,3));covered=np.repeat(H,W)
 for j,d in enumerate(D):
  e=np.arctan2(rays[:,j,0],d);row=np.clip(np.floor((.5-e/np.pi)*H+.5).astype(int),0,H)
  for x in np.flatnonzero(row<covered):
   lo,hi=row[x],covered[x];front[lo:hi,x]=d;sky[lo:hi,x]=0;kind=int(rays[x,j,1])
   haze=(1-np.exp(-d/2600))*.68;colors[lo:hi,x]=rad[kind]*(1-haze)+np.array([.24,.29,.29])*haze;covered[x]=lo
 count=0
 for tx,ty,tz,w,h,ang in sorted(a['trees'],key=lambda t:-math.hypot(t[0],t[2])):
  d=math.hypot(tx,tz)
  if d<1 or h<1 or w<=0:continue
  xf=(math.atan2(tx,-tz)/(2*np.pi)+.5)*W;hw=math.atan2(.3*w,d)*W/(2*np.pi);l,r=math.floor(xf-hw),math.ceil(xf+hw);top=max(0,math.floor((.5-math.atan2(ty+1.028*h,d)/np.pi)*H));bt=min(H,math.ceil((.5-math.atan2(ty-.02*h,d)/np.pi)*H))
  if r<=l or bt<=top:continue
  xx=np.arange(l,r)%W;mask=d<=front[top:bt,xx]
  if not mask.any():continue
  tid=int(abs(ang*7))%3;t=np.asarray(crown.crop((tid*128,0,(tid+1)*128,256)).resize((r-l,bt-top),Image.Resampling.BILINEAR),float)/255;alpha=t[:,:,3]*mask
  if np.max(alpha)<.01:continue
  count+=1;hz=(1-np.exp(-d/2100))*.58;shade=np.clip(linear(t[:,:,:3])*.76+.014,0,.6)*(1-hz)+np.array([.24,.29,.29])*hz
  colors[top:bt,xx]=shade*alpha[:,:,None]+colors[top:bt,xx]*(1-alpha[:,:,None]);sky[top:bt,xx]*=1-alpha
 cp=project(colors);sp=project(sky[:,:,None])[:,:,0];tile=np.dstack((np.clip(gamma(cp),0,1)*255,16+239*sp));atlas.paste(slot(np.rint(tile)),(256*k,0))
 anchors.append({'x':a['x'],'y':a['y'],'z':a['z'],'nearbyTrees':len(a['trees']),'projectedTrees':count,'upperSkyFraction':float(np.round(sky[:H//2].mean(),5))})
for idx,n in enumerate(['dawn','day']):
 im=Image.open('dist/media/moving-sky/'+n+'.webp').convert('RGBA').resize((240,240),Image.Resampling.LANCZOS);atlas.paste(slot(np.asarray(im)),(256*idx,256))
p=out/'radiance.webp';atlas.save(p,format='WEBP',quality=91,method=6,exact=True)
m={'description':'Four local angular proxies from actual roadside TIN, planting, photographic crown LOD and day/night sky. These are NOT realtime scene captures.','sources':{path:sha(path) for path in [cf,'dist/media/moving-sky/dawn.webp','dist/media/moving-sky/day.webp']},'method':'Premultiplied linear reflected ground and alpha-coded sky visibility (.0627 to 1), with mip-safe 8px borders. Actual stop anchors and source seed. See tools/bake-vehicle-probe-site.mjs and bake-vehicle-probes.py.','anchors':anchors,'angularRays':W,'distancesPerRay':len(D),'product':{'file':'radiance.webp','width':1024,'height':512,'bytes':p.stat().st_size,'sha256':sha(p)},'license':'CC0 photo derivatives; see original far-crowns-provenance.json and moving-sky/sources.json.'};(out/'provenance.json').write_text(json.dumps(m,indent=2)+'\n');print(json.dumps(anchors));print(m['product'])
