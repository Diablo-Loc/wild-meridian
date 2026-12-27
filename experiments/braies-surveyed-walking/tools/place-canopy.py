"""Source-grounded statistical canopy, not a tree inventory.
80x80 raw matched official DSM/DTM 2.5m, 400x400 2006 ortho and WFS lake.
Allocate stems by canopy area and source-model crown radius per 20m cell.
Raster proxy masks building and shoreline manually for conservative placement.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
from scipy.spatial import cKDTree
import math,random,json,hashlib,sys
SRC=Path(sys.argv[1]);OUT=Path(sys.argv[2]);M=json.loads((OUT/'asset-manifest.json').read_text())
CEN=np.array([735998.7500008999,5176351.249878633]);H0=1490.4100341796875;STEP=2.5
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
files=['dtm-sample.tif','dsm-sample.tif','ortho-sample.png','lake-wfs-feature.json']
D=np.array(Image.open(SRC/files[0]),dtype=np.float64);S=np.array(Image.open(SRC/files[1]),dtype=np.float64);A=np.array(Image.open(SRC/files[2]))[:,:,:3];H=S-D
assert D.shape==(80,80) and S.shape==D.shape and A.shape==(400,400,3) and np.all(np.isfinite(D+S))
assert np.min(D)>1400 and np.max(D)<1600
R=A.reshape(80,5,80,5,3).mean((1,3));red,green,blue=np.moveaxis(R,-1,0)
# Orthophoto confirms apparent forest, but sun-shadow blue bias exists. Restrict
# strong pale/gray/non-green pixels; don't pretend RGB establishes taxonomy.
veg=(green-red>=6)&(red<128)&(green<147)&(green>=.56*blue)
j=json.loads((SRC/files[3]).read_text());rings=j['features'][0]['geometry']['coordinates']
ring=np.asarray(rings[0],float)-CEN;ring[:,1]*=-1
# Actual visually traced pale western beach/path from co-registered 2006 ortho;
# NOT official road vectors or survey. Reserve ~5m either side + trunk radius.
path=np.array([[-100,64],[-82,63],[-64,62],[-46,59],[-31,53],[-21,43],[-14,29],[-11,17],[-12,5],[-12,-9],[-14,-17],[-12,-27],[-8,-42],[-1,-56],[10,-67],[19,-76],[26,-88],[31,-99]],float)
# Same conservative observed building+access box as terrain agent, not measured footprint.
building=[-100,-80,48,100] # minx,maxx,minz,maxz
def line_dist(p,xy,closed=False):
 p=np.atleast_2d(p);a=xy[:-1];v=xy[1:]-a;d=np.maximum(1e-12,np.sum(v*v,axis=1))
 ds=p[:,None,:]-a[None,:,:];t=np.clip(np.sum(ds*v,axis=2)/d,0,1)
 return np.min(np.linalg.norm(ds-t[:,:,None]*v,axis=2),axis=1)
def inside(p,xy):
 p=np.atleast_2d(p);x,y=p[:,0,None],p[:,1,None];a=xy[:-1];b=xy[1:]
 runs=(a[:,1]>y)!=(b[:,1]>y)
 crosses=x<(b[:,0]-a[:,0])*(y-a[:,1])/np.where(b[:,1]-a[:,1]==0,1e-10,b[:,1]-a[:,1])+a[:,0]
 return np.count_nonzero(runs&crosses,axis=1)%2==1
def lake_dist(p):
 v=line_dist(p,ring);return np.where(inside(p,ring),-v,v)
def box_dist(p):
 p=np.atleast_2d(p);x,z=p[:,0],p[:,1];x0,x1,z0,z1=building
 dx=np.maximum(np.maximum(x0-x,0),x-x1);dz=np.maximum(np.maximum(z0-z,0),z-z1)
 return np.hypot(dx,dz)
coord=-98.75+np.arange(80)*STEP
X,Z=np.meshgrid(coord,coord);P=np.c_[X.ravel(),Z.ravel()]
ld=lake_dist(P).reshape(80,80);pd=line_dist(P,path).reshape(80,80);bd=box_dist(P).reshape(80,80)
source_land=ld>=5
# Pixel-center eligibility as source constraints. Radius-buffered exact positions
# are checked after allocation, not just raster center masks.
ky,kx=np.gradient(D,2.5);slope=np.hypot(kx,ky)
eligible=source_land&(pd>=5)&(bd>0)&veg&(H>=5)&(H<=33)&(slope<1.25)
# Border cells retained as canopy evidence, but trunks have to be inside exact
# native interpolation support. No invented filling beyond sample.
rng=random.Random(672208);rows=[];summaries=[];spatial={}
models=M['models'];bycell={}
def clip(x,a,b):return max(a,min(b,x))
def round5(x):return round(float(x),5)
def source_height(i,j,tile,upper=False):
 h=H[max(0,i-1):i+2,max(0,j-1):j+2];m=eligible[max(0,i-1):i+2,max(0,j-1):j+2];hh=h[m]
 local=float(np.percentile(hh,75 if upper else 60)) if len(hh)>0 else float(H[i,j])
 # blend robust local CHM, 20m-cell median; avoid direct local-max interpretation.
 return clip((.62*local+.38*tile['p75'] if upper else .76*local+.24*tile['p60'])+rng.uniform(-.65,.65),5.5,min(31.5,max(8,tile['p95']+1.2)))
# Cells of 20x20m = 8x8 native samples, aligned to source outer edges.
# Derive stem target from measured canopy-covered ground area and a projected
# individual crown radius based on the exact existing mature fir/pine models.
for tz in range(10):
 for tx in range(10):
  i0,j0=tz*8,tx*8;tile=eligible[i0:i0+8,j0:j0+8];ij=np.argwhere(tile)+[i0,j0];hh=H[tuple(ij.T)] if len(ij) else np.empty(0)
  s={'cell':[tx,tz],'candidateHeightCells':int(len(ij)),'canopyAreaM2':float(len(ij)*6.25),'coverFraction':float(len(ij)/64)}
  if len(ij):
   for p in [25,50,60,75,90,95]:s['p'+str(p)]=round5(np.percentile(hh,p))
   # Typical model crown footprint. The source-leaf radial q90 (fir .240,
   # pine .217) times locally measured representative canopy height.
   typical_radius=(.83*models['fir-near']['foliageR90']+.17*models['pine-near']['foliageR90'])*max(7,s['p60'])*.92
   # Conservative ~0.86 packing/uncertainty efficiency; canopy cover proxy
   # is not a stem count. Keep small isolated crown areas as at most one stem.
   exact=s['canopyAreaM2']/(math.pi*typical_radius**2*.86)
   target=0 if len(ij)<3 else max(1,int(exact+.5))
   s['typicalCrownRadiusM']=round5(typical_radius);s['targetDensityCount']=target
  else:target=0;s['targetDensityCount']=0
  s['allocated']=0;bycell[(tx,tz)]=(s,ij);summaries.append(s)
# Interleave cells, starting with robust dense cover; prevent a single region
# consuming all neighbor spacing. Candidate positions jitter inside native
# eligible cells, deterministically sample without treating each pixel as tree.
order=sorted(bycell,key=lambda k:(-bycell[k][0]['coverFraction'],k[1],k[0]))
def nearby(x,z,span=3):
 i,j=math.floor(x/8),math.floor(z/8)
 return [t for a in range(-span,span+1) for b in range(-span,span+1) for t in spatial.get((i+a,j+b),[])]
def clear(x,z,r,cr):
 pp=np.array([[x,z]])
 if abs(x)+r+.35>96.75 or abs(z)+r+.35>96.75:return False
 if lake_dist(pp)[0]<5+r+.35 or line_dist(pp,path)[0]<5+r+.35:return False
 if building[0]-r-.35<=x<=building[1]+r+.35 and building[2]-r-.35<=z<=building[3]+r+.35:return False
 for t in nearby(x,z,2):
  if (x-t['x'])**2+(z-t['z'])**2 < max(2.4,r+t['collisionRadius']+.8,.57*(cr+t['crownRadius']))**2:return False
 return True
# No global fixed counts; both target and available footprints source-derived.
# All mature models are conifer proxies, not a taxonomic survey. Fir-like is
# principal (roughly 83%), pine-like variation only on visually coherent stands.
for iteration in range(max(s['targetDensityCount'] for s in summaries)):
 for k in order:
  s,ij=bycell[k]
  if s['allocated']>=s['targetDensityCount'] or iteration>=s['targetDensityCount']:continue
  candidates=[]
  for tries in range(60):
   i,j=map(int,ij[rng.randrange(len(ij))]);x=coord[j]+rng.uniform(-1.08,1.08);z=coord[i]+rng.uniform(-1.08,1.08)
   h=source_height(i,j,s,iteration==0 and s['coverFraction']>=.20 and s['p90']>=13.5);kind='pine' if rng.random()<.17 else 'fir';m=models[kind+'-near']
   width=rng.uniform(.83,1.03) # natural crown aspect range, not density inflation
   scale=h/m['bounds'][1][1];sx=scale*width
   cr=m['foliageR90']*sx;radius=m['rootRmax']*sx
   if not clear(x,z,radius,cr):continue
   # Favor coherent canopy returns and a good spread while respecting density.
   near=min((math.hypot(x-t['x'],z-t['z'])/(cr+t['crownRadius']) for t in nearby(x,z,3)),default=2)
   score=min(near,1.7)*.7+min(H[i,j]/max(5,s['p60']),1.4)*.25+rng.random()*.12
   candidates.append((score,dict(x=round5(x),z=round5(z),height=round5(h),width=round5(width),kind=kind,rotation=round5(rng.random()*2*math.pi),tint=round5(rng.uniform(.91,1.04)),collisionRadius=round5(radius),crownRadius=round5(cr),cell=list(k),sourceIJ=[i,j],sourceCHM=round5(H[i,j]))))
  if candidates:
   _,t=max(candidates,key=lambda pair:pair[0]);rows.append(t);spatial.setdefault((math.floor(t['x']/8),math.floor(t['z']/8)),[]).append(t);s['allocated']+=1
# Validate all chosen native cell eligibility and clearance with final numeric
# values. Nearest spacing is a conservative collision+root envelope.
pp=np.array([[t['x'],t['z']] for t in rows]);l=lake_dist(pp);p=line_dist(pp,path);b=box_dist(pp)
rr=np.array([t['collisionRadius'] for t in rows]);rad=np.array([t['crownRadius'] for t in rows])
assert np.all(l>=5+rr+.3499) and np.all(p>=5+rr+.3499) and np.all(b>=rr+.3499)
assert np.all(np.max(np.abs(pp),axis=1)+rr+.35<=96.7501)
for i,t in enumerate(rows):
 assert eligible[tuple(t['sourceIJ'])]
 assert -100+20*t['cell'][0]<=t['x']<=-80+20*t['cell'][0] and -100+20*t['cell'][1]<=t['z']<=-80+20*t['cell'][1]
 ds=np.linalg.norm(pp-pp[i],axis=1);ds[i]=np.inf
 assert np.all(ds>=np.maximum(np.maximum(2.4,rr+rr[i]+.8),.57*(rad+rad[i]))-.0001)
# Approximate union of actual source-model crown R90 footprint discs on
# native source cells; this is a geometric density diagnostic, not leaf
# occlusion, observed crown shape, species or real GPU draw coverage.
covered=np.zeros(len(P),bool)
for t in rows:covered|=np.linalg.norm(P-np.array([t['x'],t['z']]),axis=1)<=t['crownRadius']
covered=covered.reshape(80,80)
stats={'sourceLandCells':int(source_land.sum()),'sourceLandCHM5Cells':int((source_land&(H>=5)).sum()),'eligibleCanopyCells':int(eligible.sum()),'eligibleCanopyAreaM2':float(eligible.sum()*6.25),'cellTargetTotal':sum(t['targetDensityCount'] for t in summaries),'placedCount':len(rows),'firProxyCount':sum(t['kind']=='fir' for t in rows),'pineProxyCount':sum(t['kind']=='pine' for t in rows),'heightPercentilesM':dict(zip(['min','p10','p25','median','p75','p90','max'],map(round5,np.percentile([t['height'] for t in rows],[0,10,25,50,75,90,100])))),'minimumTrunkClearanceFromLakeM':round5(min(l-rr)),'minimumTrunkClearanceFromTracedPathM':round5(min(p-rr)),'minimumTrunkClearanceFromBuildingBoxM':round5(min(b-rr)),'crownRadiusP50M':round5(np.median(rad)),'crownDiscUnionCells':int(covered.sum()),'crownDiscUnionOverEligible':round5((covered&eligible).sum()/max(1,eligible.sum())),'eligibleCHMP50P90':[round5(np.percentile(H[eligible],p))for p in [50,90]],'fullSourceLandCHMP90':round5(np.percentile(H[source_land],90))}
result={'schema':1,'source':{f:sha(SRC/f)for f in files},'survey':{'width':80,'height':80,'step':2.5,'centerE':CEN[0],'centerN':CEN[1],'h0':H0},'mask':{'lake':'actual WFS polygon distance >=5m plus trunk radius+0.35m','path':'manually traced from apparent pale 2006 western shoreline corridor, not surveyed road or proof of walkable route','pathXZ':path.tolist(),'pathBufferM':5,'building':'manual conservative box around visible southwest structure/access; not cadastral footprint','buildingBoxXZ':building,'vegetation':'DSM-DTM 5–33m; orthophoto RGB broad green bias/nonpale filter; excludes >1.25 rise/run slope; not forest taxonomy','nativeBounds':[-98.75,98.75]},'method':'20m aligned tiles; CHM cover area / source crown R90 footprint at robust tile p60, deterministic jitter with real native-cell eligibility, radius clearance and inter-trunk spacing, height local p60 plus tile p60, with the first stem in substantial high-canopy tiles using local and tile p75; not one raster peak interpreted as a stem. Far/mid/near share exact same ground coordinate; no one raster pixel = one tree assumption. Fir and pine-like models are plausible visual proxies only; no exact stem or species census.','stats':stats,'cells':summaries,'trees':rows}
(OUT/'placements.json').write_text(json.dumps(result,indent=2))
# Graphic diagnostic: actual source orthophoto, eligible canopy cells, and
# reconstructed statistical stem centers/crown radii kept in separate overlay.
base=Image.fromarray(A).resize((800,800));over=Image.new('RGBA',base.size,(0,0,0,0));d=ImageDraw.Draw(over)
def xy(x,z):return ((x+100)*4,(z+100)*4)
for i,j in np.argwhere(eligible):
 x,z=coord[j],coord[i];d.rectangle([xy(x-1.25,z-1.25),xy(x+1.25,z+1.25)],fill=(42,210,72,40))
d.line([xy(x,z)for x,z in path],fill=(255,194,50,200),width=2)
d.rectangle([xy(building[0],building[2]),xy(building[1],building[3])],outline=(255,185,40,230),width=2)
d.line([xy(x,z)for x,z in ring],fill=(255,236,75,230),width=2)
for t in rows:
 x,z=t['x'],t['z'];r=t['crownRadius'];c=(88,220,255,130) if t['kind']=='fir' else(250,142,253,135)
 d.ellipse([xy(x-r,z-r),xy(x+r,z+r)],outline=c,width=1)
 px,pz=xy(x,z);d.ellipse([px-2,pz-2,px+2,pz+2],fill=c[:3]+(255,))
for p0 in range(0,801,80):d.line((p0,0,p0,800),fill=(255,255,255,40));d.line((0,p0,800,p0),fill=(255,255,255,40))
comp=Image.alpha_composite(base.convert('RGBA'),over).convert('RGB')
board=Image.new('RGB',(1600,860),(16,24,31));board.paste(base,(0,40));board.paste(comp,(800,40));d=ImageDraw.Draw(board)
d.text((12,10),'ACTUAL 2006 OFFICIAL ORTHOPHOTO | 200x200m',fill='white');d.text((812,10),f'STATISTICAL CANOPY PLACEMENT (NOT STEM SURVEY / GAME SCREEN) | {len(rows)} trees',fill='white')
d.text((12,843),'Green source eligible CHM cells; cyan/magenta proxy stem/crown radii; yellow lake/building/pale-corridor reservation. Historical imagery and masks have uncertainty.',fill='white')
board.save(OUT.parent.parent/'source-canopy-qa.png')
print(json.dumps(stats,indent=2))
