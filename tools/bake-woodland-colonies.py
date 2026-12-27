"""Rebuild entirely from the tracked, licensed Poly Haven woodland assets.
Preserve source leaf curves/UVs; select whole leaf islands, attach their actual
inner ends to a tapered woody main stem and assemble differently aged ramets.
No source image downloads, procedural drawings or AI imagery.
"""
import hashlib,json,math,struct,ast,os
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from PIL import Image
src=Path('dist/media/woodland-botany');out=Path('dist/media/woodland-colonies');out.mkdir(exist_ok=True,parents=True)
# Reuse the original project's exact WML1 serializer and UV/alpha projection;
# the historical script's main body needs untracked source downloads, its pure
# helpers do not. Parse the two named function definitions without running main.
mod=ast.parse(Path('tools/bake-woodland-botany.py').read_text())
pk=struct.Struct('<3h3bB2h')
for f in mod.body:
 if isinstance(f,ast.FunctionDef) and f.name in ['read_model','write_model','raster']:
  exec(compile(ast.Module([f],type_ignores=[]),'original-botany-helpers','exec'))
def islands(name,base=src):
 p,n,u,t=read_model(base/(name+'.bin'));f=coo_matrix((np.ones(t.size),(t.ravel(),t[:,[1,2,0]].ravel())),shape=(len(p),len(p)))
 ids=connected_components(f,directed=False)[1];arr=[]
 for label in np.unique(ids):
  vs=np.flatnonzero(ids==label);tri=t[ids[t[:,0]]==label];arr.append((p[vs],n[vs],u[vs],np.searchsorted(vs,tri)))
 return arr
def mesh(parts):
 off=0;tri=[]
 for p,n,u,t in parts:tri.append(t+off);off+=len(p)
 return (*[np.concatenate([m[i] for m in parts]) for i in range(3)],np.concatenate(tri))
def move(m,x,z,a,w,h):
 p,n,u,t=m;c,s=np.cos(a),np.sin(a);R=np.array([[c,0,-s],[0,1,0],[s,0,c]]);p=p*[w,h,w]@R+[x,0,z];n=n/[w,h,w]@R
 return p,n,u,t
sh=[islands('weed0'),islands('weed1')];fern=[islands('fern0'),islands('fern1')]
live=Path('dist/media/living-flora')
rosettes=[islands('weed0',live),islands('weed1',live)]
# Place a four-hundred-pixel broadleaf/leaf-litter scan in the formerly empty
# northeast corner. Mipped samples retain both hue and normal orientation.
# Pack offline; no worker, canvas readback, or runtime upscaling needed.
for channel in ['color','normal']:
 is_color=channel=='color';mode='RGBA' if is_color else 'RGB'
 if os.getenv('WM_COLONY_REUSE_ATLAS') and (out/('beds-'+channel+'.webp')).is_file():continue
 atlas_img=Image.open(src/('weed-'+channel+'.webp')).convert(mode)
 low=Image.open(live/('weed-'+channel+'.webp')).convert(mode).resize((640,248),Image.Resampling.LANCZOS)
 atlas_img.paste(low,(1344,4))
 atlas_img.save(out/('beds-'+channel+'.webp'),quality=91 if is_color else 90,method=4)
atlas=np.asarray(Image.open(out/'beds-color.webp').convert('RGBA'))
# Sample an opaque, low-luminance live-plant colour from the same licensed
# image. Petioles are geometry, never wide feathered cutouts or black lines.
candidates=np.argwhere((atlas[:,:1024,3]>250)&(atlas[:,:1024,1]>55)&(atlas[:,:1024,1]<72)&(atlas[:,:1024,0]<62)&(atlas[:,:1024,2]<45))
best=candidates[len(candidates)//2];stemuv=np.array([(best[1]+.5)/2048,1-(best[0]+.5)/1024])
def stem(path,r):
 p=[];n=[];t=[];k=3
 for i,c in enumerate(path):
  for j in range(k):
   a=2*np.pi*j/k;rad=np.array([np.cos(a),0,np.sin(a)]);p.append(c+rad*r[i]);n.append(rad)
  if i:
   for j in range(k):
    a=(i-1)*k+j;b=(i-1)*k+(j+1)%k;t.extend([[a,b,a+k],[a+k,b,b+k]])
 return np.array(p),np.array(n),np.tile(stemuv,(len(p),1)),np.array(t)
def shoot(v,keep,seed):
 leaves=[q for q in sh[v] if len(q[3])==4];leaves.sort(key=lambda m:m[0][:,1].mean());rng=np.random.default_rng(seed)
 # Stratify samples from base to tip, not one end stripped of all foliage.
 which=[int(rng.choice(ids)) for ids in np.array_split(np.arange(len(leaves)),keep)]
 leaves=[leaves[i] for i in which]
 anchors=[]
 for q in leaves:
  p=q[0];a=p[np.argmin(np.sum(p[:,[0,2]]**2,axis=1))];anchors.append(a)
 anchors=np.array(anchors);h=max(anchors[:,1]); spine=np.array([[0,-.008,0],[.008,h*.38,-.002],[-.003,h*.71,.011],anchors[-1]])
 parts=leaves+[stem(spine,[.0055,.004,.0023,.001])]
 # A narrow two-sided petiole ribbon is transverse to the growth direction
 # and terminates at the real blade vertex (no floating leaf polygons).
 for i,a in enumerate(anchors):
  f=np.clip(a[1]/max(.001,h),0,1);base=np.array([np.interp(f,[0,.38,.71,1],spine[:,j]) for j in range(3)])
  d=a-base;l=np.hypot(d[0],d[2])
  if l<.002:continue
  side=np.array([-d[2],0,d[0]])/l;w=.0019
  p=np.array([base-side*w,base+side*w,a-side*w*.45,a+side*w*.45])
  parts.append((p,np.tile([0,1,0],(4,1)),np.tile(stemuv,(4,1)),np.array([[0,1,2],[2,1,3]])))
 return mesh(parts)
def samplerib(m,sections):
 # The alpha image traces the serrations. Use source XYZ/normals across the
 # full width on a series of cross-sections so these leaves curl out of plane.
 p,n,u,t=m;q=(u-u.mean(0))@np.linalg.svd(u-u.mean(0),full_matrices=False)[2].T
 q=(q-q.min(0))/np.maximum(np.ptp(q,axis=0),1e-6)
 ids=np.unique([np.argmin((q[:,0]-x)**2*3.2+(q[:,1]-y)**2) for x in np.linspace(0,1,sections) for y in [0,.5,1.]])
 tri=Delaunay(q[ids]).simplices;return p[ids],n[ids],u[ids],tri
def rosette(v,count,start):
 parts=[]
 for j in range(count):
  p,n,u,t=samplerib(rosettes[v][(start+j)%len(rosettes[v])],4)
  u=u*[640/2048,248/1024]+[1344/2048,1-252/1024];parts.append((p,n,u,t))
 return mesh(parts)
def feather(v,count,start):
 parts=[]
 for j in range(count):
  p,n,u,t=samplerib(fern[v][(start+j*3)%7],4);u=u*[.375,.75]+[.625,0];parts.append((p,n,u,t))
 return mesh(parts)
moss=next(m for m in sh[0] if len(m[3])==12)
def bed(spec):
 parts=[]
 for kind,args,x,z,a,w,h in spec:
  b=shoot(*args) if kind=='s' else feather(*args) if kind=='f' else rosette(*args) if kind=='r' else moss
  parts.append(move(b,x,z,a,w,h))
 return mesh(parts)
# Patches ~0.45–0.57 m across in source metres. Coherent ramets share
# habitat, not a duplicated oversized leaf shape; roots are separate and
# joined by open duff. More upright edge shrubs, lower fern shelves.
specs={
 'weed0':[('s',(0,8,23),-.075,.025,.53,.99,.97),('r',(0,6,0),.035,-.038,2.35,1.20,1.23),('f',(1,3,3),.064,.057,.7,.82,.82),('m',(),.015,.008,.2,1.18,.85)],
 'weed1':[('r',(1,5,1),.045,.06,1.72,1.42,1.34),('r',(0,2,4),-.081,-.058,3.62,1.0,1.26),('s',(1,4,41),-.115,.035,3.78,.77,.88),('f',(0,1,5),.10,-.045,.92,.74,.72),('m',(),-.02,.01,2.8,1.10,.89)],
 'grass3':[('f',(0,7,0),-.095,.035,1.1,.96,1.23),('f',(1,3,3),.126,.018,2.7,.74,.84),('r',(0,7,0),.062,-.098,.32,1.32,1.17),('s',(0,9,127),.048,-.090,.3,.87,1.26),('r',(1,3,3),.14,.11,4.2,.93,1.04),('m',(),-.036,-.03,2.6,1.26,.96)]}
ma=np.array(Image.open(src/'clumps.webp').convert('RGBA'));tile=128;cols=8;stats={}
orig_limits={'weed0':192,'weed1':164,'grass3':360}
for slot,(name,spec) in zip([3,4,7],specs.items()):
 model=bed(spec);p,n,uv,t=model
 assert len(t)<=orig_limits[name],(name,len(t))
 write_model(out/(name+'.bin'),*model);P=[];N=[];UV=[];T=[]
 for a in range(4):
  angle=a*np.pi/3;U=np.array([np.cos(angle),0,np.sin(angle)]);V=np.array([0.,1.,0.])
  if a==3:U=np.array([1.,0.,0.]);V=np.array([0.,.50,np.sqrt(.75)])
  D=np.cross(U,V);pivot=np.array([0.,0. if a<3 else p[:,1].max()*.44,0.]);rgba,lo,ext=raster(p,uv,t,atlas,U,V,D,tile,pivot)
  idx=slot*4+a;x=idx%cols*tile;y=idx//cols*tile;ma[y:y+tile,x:x+tile]=rgba;start=len(P)
  for i,j in [(0,0),(1,0),(1,1),(0,1)]:
   u,v=lo+ext*[i,j];pos=pivot+U*u+V*v;pos[1]=max(-.05,pos[1]);P.append(pos);N.append([.23*D[0],.944,.23*D[2]])
   UV.append([(x+3.5+i*(tile-7))/(tile*cols),1-(y+tile-3.5-j*(tile-7))/(tile*4)])
  T.extend([[start,start+1,start+2],[start,start+2,start+3]])
 write_model(out/(name+'-middle.bin'),np.array(P),np.array(N),np.array(UV),np.array(T))
 stats[name]={'cohort_roots':[s[2:4] for s in spec if s[0]!='m'],'near_triangles':len(t),'old_near_triangles':orig_limits[name],'middle_triangles':8,'extent_m':np.ptp(p,axis=0).round(4).tolist(),'bound_radius_m':round(float(np.hypot(p[:,0],p[:,2]).max()),4)}
Image.fromarray(ma).save(out/'clumps.webp',quality=92,method=4)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
inputs=[src/x for x in ['weed0.bin','weed1.bin','fern0.bin','fern1.bin','weed-color.webp','weed-normal.webp','clumps.webp','provenance.json']]+[live/x for x in ['weed0.bin','weed1.bin','weed-color.webp','weed-normal.webp','provenance.json']]
manifest={'license':'CC0-1.0','asset_sources':{'Weed Plant 02':'https://polyhaven.com/a/weed_plant_02','Shrub 03':'https://polyhaven.com/a/shrub_03','Moss 01':'https://polyhaven.com/a/moss_01','Fern 02':'https://polyhaven.com/a/fern_02'},'provenance_inputs':{str(p):sha(p) for p in inputs},'morphology':stats,'packed_sha256':{p.name:sha(p) for p in sorted(out.iterdir()) if p.suffix in ['.bin','.webp']}}
(out/'provenance.json').write_text(json.dumps(manifest,indent=2)+'\n');print(stats)
