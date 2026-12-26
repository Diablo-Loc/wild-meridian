"""Lean, scan-derived old-growth boles; offline only.
Run from repository root: python tools/bake-old-growth.py <source dir>
Existing CC0 Poly Haven decoded authored trees supply the geometry. All non-bole
triangles remain exactly as before. New bark maps are CC0 real photogrammetry.
"""
from pathlib import Path
from PIL import Image
import sys, struct, json, hashlib, math, zipfile
import numpy as np
src=Path(sys.argv[1])
assets=Path('dist/media/old-growth');assets.mkdir(exist_ok=True)
original=Path('dist/media/montane-stand')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
meta={'license':'CC0 1.0 Universal','sources':{'fir':{'geometry':'https://polyhaven.com/a/fir_tree_01','mesh':'fir_tree_01_c_LOD2','bark':'https://ambientcg.com/a/Bark014','bark_license':'https://docs.ambientcg.com/license/','physical_texture_m':1.2},'pine':{'geometry':'https://polyhaven.com/a/pine_tree_01','mesh':'pine_tree_01_b_LOD2','bark':'https://polyhaven.com/a/knotted_pine_bark','bark_license':'https://polyhaven.com/license','physical_texture_m':1.7}},'inputHashes':{},'outputs':{},'profiles':{}}
def read(k):
 b=(original/(k+'-near.bin')).read_bytes();_,n,*counts=struct.unpack_from('<4sIIII',b)
 pos=np.ndarray((n,3),'<i2',b,20,(14,2)).astype(float)/16384
 ids=np.frombuffer(b,'<u2',offset=20+14*n)[counts[0]:sum(counts[:2])].reshape(-1,3)
 uv=np.ndarray((n,2),'<i2',b,30,(14,2)).astype(float)/4096
 return pos,ids,uv
def section(tris,y):
 # Intersect source bole triangles with a horizontal plane. No invented
 # noise profile: every ring is recovered from the true source skin.
 rows=[]
 for t in tris:
  if t[:,1].min()<=y<t[:,1].max():
   pair=[]
   for a,b in zip(t,np.roll(t,-1,axis=0)):
    if (a[1]<=y<b[1]) or (b[1]<=y<a[1]):
     f=(y-a[1])/(b[1]-a[1]);pair.append((a+(b-a)*f)[[0,2]])
   if len(pair)==2:rows.append(pair)
 return np.array(rows)
def center(seg):
 # Above the root collar the scanned surfaces are approximately convex.
 # Use midrange, not repeated UV seams / uneven vertex sampling.
 p=seg.reshape(-1,2);return (p.min(0)+p.max(0))*.5
def profile(k):
 p,tri,source_uv=read(k);ts=p[tri];top=ts[:,:,1].max();heights=np.unique(np.concatenate(([.005,.012,.022,.035,.055,.08,.1],np.linspace(.125,top-.0002,32))))
 segs=[section(ts,y) for y in heights]
 # Keep the original measured root axis; use collar center under the roots
 # rather than the centre of an asymmetrical root pad.
 centers=np.array([center(v) for v in segs]);centers[:3]=centers[3]
 def interp(y):
  return np.array([np.interp(y,heights,centers[:,i])for i in range(2)])
 def gain(y):
  # Root spread remains approximately source-sized; stronger DBH and tapered
  # older woody shafts, converging to the original source crown junctions.
  return np.interp(y,[0,.011,.025,.065,.115,.28,.50,.72,top],[1.,1.0,1.32,2.04,1.96,1.79,1.55,1.17,1.])
 def warp(q):
  r=q.copy();h=r[1];c=interp(h);r[[0,2]]=c+(r[[0,2]]-c)*gain(h)
  if h<.006:r[[0,2]]=c+(r[[0,2]]-c)*(.74+.26*np.clip((h+.003)/.009,0,1))
  # Seal the underside of the real scanned root pad below local ground.
  # The root crowns retain their actual original relief above this threshold.
  if h<.007:
   r[1]-=.045*(1-min(1,max(0,(h+.002)/.009)))**1.2
  # The photogrammetric root scan includes a broad, nearly horizontal patch
  # of old captured soil around its woody buttresses. On a mountain slope
  # that old soil apron reads as a floating polygonal platform. Keep every
  # triangle and the measured woody ridges; sink only low exterior soil
  # into the live terrain. Raised buttress and central bole are unchanged.
  distance=np.linalg.norm(q[[0,2]]-c)
  def sm(a,b,x):
   t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
  r[1]-=.083*sm(.018,.047,distance)*(1-sm(.006,.034,h))
  return r
 def scan_ring(y,num):
  rr=section(ts,y);c=interp(y);angles=np.arange(num)*2*np.pi/num
  out=[]
  for a in angles:
   ray=np.array([np.cos(a),np.sin(a)]);vs=rr[:,0]-c;dv=rr[:,1]-rr[:,0]
   cross=lambda a,b:a[...,0]*b[...,1]-a[...,1]*b[...,0]
   den=cross(ray,dv);valid=abs(den)>1e-10
   j=np.zeros(len(rr));d=np.full(len(rr),-1.);j[valid]=cross(vs[valid],ray)/den[valid];d[valid]=cross(vs[valid],dv[valid])/den[valid]
   usable=d[(j>=-1e-5)&(j<=1+1e-5)&(d>=0)]
   if not len(usable):
    q=rr.reshape(-1,2)-c;radius=np.quantile(np.linalg.norm(q,axis=1),.6)
   else:radius=max(usable)
   out.append([*(c+radius*ray),y])
  out=np.asarray(out)[:,[0,2,1]]
  return out
 def uv(q):
  c=interp(q[1]);off=q[[0,2]]-c
  return math.atan2(off[1],off[0])/(2*math.pi),q[1]*22/meta['sources'][k]['physical_texture_m']
 def pack_geo(level,points,faces):
  # Weld transformed positions before deriving averaged normals. Split only
  # UV wrap seams, never add triangles or change selected planting.
  q=np.asarray([warp(v) for v in points]);faces=np.asarray(faces)
  nrm={}
  for tri in faces:
   a,b,c=q[tri];n=np.cross(b-a,c-a)
   for i in tri:
    key=tuple(np.round(q[i]*1e6).astype(int));nrm[key]=nrm.get(key,np.zeros(3))+n
  verts=[];ids=[];seen={}
  # Restore the original, actual root photographs rather than tiling new
  # bark across the broad low root flare. Both root and original branch maps
  # occupy padded subregions of one opaque texture (one original sampler).
  original_ids=np.unique(tri0);orig=p[original_ids]
  root_uv=source_uv if level=='near' else np.asarray([source_uv[original_ids[np.argmin(np.linalg.norm(orig-v,axis=1))]]for v in points])
  atlas=meta['profiles'][k]['atlas']['rootUV']
  for tri in faces:
   root=level=='near' and points[tri,1].max()<.0281
   raw=np.asarray([uv(points[i]) for i in tri]);uu=raw[:,0]
   if np.ptp(uu)>.5: uu[uu<0]+=1
   for i,(u,v) in zip(tri,raw):
    a=q[i];n=nrm[tuple(np.round(q[i]*1e6).astype(int))];n/=max(1e-9,np.linalg.norm(n))
    h=points[i,1];weight=np.interp(h,[.015,.06,.27,.56,.75],[0,1,.94,.65,0]);delta=(a[[0,2]]-interp(h))*weight
    if root:
     U,V=root_uv[i];u=atlas[0]+np.clip(U,0,1)*atlas[2];v=atlas[1]+np.clip(V,0,1)*atlas[3]
    else:u=2*u
    key=struct.pack('<10fB3x',*a,*n,u,v,*delta,0 if root else 1)
    if key not in seen:seen[key]=len(verts);verts.append(key)
    ids.append(seen[key])
  assert len(ids)//3<=(len(tri0) if level=='near' else 123)
  name=k+'-'+level+'.bin';file=assets/name
  file.write_bytes(struct.pack('<4sII',b'WMB2',len(verts),len(ids))+b''.join(verts)+np.asarray(ids,dtype='<u2').tobytes())
  return dict(faces=len(ids)//3,vertices=len(verts),size=file.stat().st_size,sha256=sha(file))
 tri0=tri
 nmeta=pack_geo('near',p,tri)
 # Mid range: 8-sided actual source cross sections, 7 measured intervals.
 # The previous 123-triangle decimation included metre-spanning flat facets
 # and poor root topology. 112 quads' triangles maintain angular profiles.
 heights_mid=[.005,.009,.028,.125,.29,.49,.69,top-.0002]
 rings=[scan_ring(y,8) for y in heights_mid]
 # Pull the lowest actual root cross-section down into the terrain, but do
 # not enlarge its spread or move the stem outside the original planting.
 rings[0][:,1]=-.012
 # Winding is externally facing; angle advances from +X towards +Z.
 faces=[]
 for j in range(len(rings)-1):
  for i in range(8):
   a=j*8+i;b=j*8+(i+1)%8;c=a+8;d=b+8
   faces.extend([[a,c,b],[b,c,d]])
 midmeta=pack_geo('mid',np.concatenate(rings),faces)
 samples=[]
 for h in [.012,.049,.065,.125,.29,.49,.69]:
  ring=scan_ring(h,24);s=interp(h);rad=np.linalg.norm(ring[:,[0,2]]-s,axis=1)
  samples.append(dict(h=h,source_diameters=(2*np.quantile(rad,[.1,.5,.9])).tolist(),grown_diameters=(gain(h)*2*np.quantile(rad,[.1,.5,.9])).tolist(),center=s.tolist()))
 meta['profiles'][k].update({'sampledCrossSections':samples,'near':nmeta,'mid':midmeta,'sourceBinarySha256':sha(original/(k+'-near.bin'))})
def make_wood_atlas(k):
 old=Path('dist/media/mature-fir')
 files=[old/'bark.webp' if k=='fir' else original/'pine-bark.webp',original/'fir-trunk.webp' if k=='fir' else old/'trunk.webp']
 imgs=[Image.open(p).convert('RGB') for p in files];gap=16;w=sum(i.width for i in imgs)+4*gap;h=max(i.height for i in imgs)+2*gap
 canvas=Image.new('RGB',(w,h));uvs=[];offset=0
 for p,i in zip(files,imgs):
  a=np.asarray(i)
  if offset:a=np.uint8(np.clip(np.asarray(a,dtype=float)*1.12+3,0,255))
  arr=np.pad(a,((gap,gap),(gap,gap),(0,0)),mode='edge');canvas.paste(Image.fromarray(arr),(offset,0))
  uvs.append([(offset+gap)/w,(h-gap-i.height)/h,i.width/w,i.height/h]);offset+=i.width+2*gap
  meta['inputHashes'][str(p)]=sha(p)
 out=assets/(k+'-wood-atlas.webp');canvas.save(out,quality=94,method=6)
 meta['outputs'][out.name]={'bytes':out.stat().st_size,'sha256':sha(out)}
 meta['profiles'][k]={'atlas':{'dimensions':[w,h],'branchUV':uvs[0],'rootUV':uvs[1]}}
# Source identity: ambientCG official API gives archive size (no digest);
# ZIP CRC is checked, and Poly Haven publishes per-file MD5 and byte size.
api=json.loads((src/'Bark014-api.json').read_text())['foundAssets'][0]
zipname='Bark014_1K-JPG.zip';zipfile_path=src/zipname
assert api['assetId']=='Bark014' and api['creationMethod']=='PBRPhotogrammetry'
assert zipfile_path.stat().st_size==8700607
with zipfile.ZipFile(zipfile_path) as z:assert z.testzip() is None
meta['sourceDownloads']={'fir':{'url':'https://ambientcg.com/get?file=Bark014_1K-JPG.zip','api':'https://ambientcg.com/api/v2/full_json?id=Bark014&include=downloadData','bytes':zipfile_path.stat().st_size,'sha256':sha(zipfile_path),'zipCRCValidated':True},'pine':{}}
api=json.loads((src/'knotted_pine_bark.json').read_text())
for k in ['Diffuse','nor_gl']:
 m=api[k]['1k']['jpg'];name='pine-'+k+'.jpg';b=(src/name).read_bytes()
 assert len(b)==m['size'] and hashlib.md5(b).hexdigest()==m['md5']
 meta['sourceDownloads']['pine'][name]={'url':m['url'],'bytes':len(b),'md5':m['md5'],'sha256':hashlib.sha256(b).hexdigest()}
for k,color,normal in [('fir','Bark014_1K-JPG_Color.jpg','Bark014_1K-JPG_NormalGL.jpg'),('pine','pine-Diffuse.jpg','pine-nor_gl.jpg')]:
 make_wood_atlas(k)
 for group,f in [('bark',color),('normal',normal)]:
  p=src/f;meta['inputHashes'][f]=sha(p)
  im=Image.open(p).convert('RGB').resize((768,768),Image.Resampling.LANCZOS)
  if group=='bark' and k=='fir':
   # Calibrate real photogrammetry to the adjoining, darker source root
   # sample, retaining texture relief instead of making a bright pole.
   ar=np.asarray(im,dtype=float);im=Image.fromarray(np.uint8(np.clip(ar*np.array([.77,.80,.83]),0,255)))
  out=assets/(k+'-'+group+'.webp');im.save(out,quality=90,method=6)
  meta['outputs'][out.name]={'bytes':out.stat().st_size,'sha256':sha(out)}
 profile(k)
for k in ['fir','pine']:
 for l in ['near','mid']:
  out=assets/(k+'-'+l+'.bin');meta['outputs'][out.name]={'bytes':out.stat().st_size,'sha256':sha(out)}
meta['inputHashes']['Bark014_1K-JPG.zip']=sha(src/'Bark014_1K-JPG.zip')
meta['rootApronTreatment']={'rule':'sink low exterior non-woody scanned soil pad; all source-derived bole triangles preserved, central shaft and raised buttresses unchanged; coarse roots use continuous bark mapping to avoid sampling unrelated original UV islands','radialStart':.018,'radialFull':.047,'heightFull':.006,'heightNone':.034,'maxNormalizedSink':.083}

(assets/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
print(json.dumps(meta,indent=2))
# Bake the actual neighboring bark samples into the existing near root UV
# collar. The original atlas construction above remains the single source.
import subprocess
subprocess.run([sys.executable,str(Path(__file__).with_name('bake-root-transition.py')),str(assets)],check=True)
