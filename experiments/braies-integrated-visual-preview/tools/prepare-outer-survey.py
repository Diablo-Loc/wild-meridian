#!/usr/bin/env python3
"""Actual co-registered outer DTM/DSM: visual-only, no water level/road/collision.
Preserve exact 200m native TIN boundary; use actual sampled centers outward.
Offline public source inputs only (GDAL/OGR+NumPy+Pillow).
"""
from pathlib import Path
import math,json,hashlib
import numpy as np
from osgeo import gdal,ogr
from PIL import Image
R=Path(__file__).resolve().parents[1];SRC=R/'source';OUT=R/'media/outer-survey';OUT.mkdir(parents=True,exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((SRC/'outer-source-public-manifest.json').read_text())
for name,r in m['actualFiles'].items():assert sha(SRC/name)==r['sha256'] and (SRC/name).stat().st_size==r['bytes'],name
d=gdal.Open(str(SRC/'dtm-outer.tif'));s=gdal.Open(str(SRC/'dsm-outer.tif'));G=d.GetGeoTransform();W,H=480,640
assert d.GetSpatialRef().GetAuthorityCode(None)==s.GetSpatialRef().GetAuthorityCode(None)=='25832' and G==s.GetGeoTransform()==tuple(m['register']['affine'])
D=d.ReadAsArray().astype('<f4');S=s.ReadAsArray().astype('<f4')
assert D.shape==S.shape==(H,W) and np.isfinite(D+S).all() and np.all((D!=-9999)&(S!=-9999))
E0=m['register']['centerE'];N0=m['register']['centerN'];H0=m['register']['h0'];step=2.5
x0=G[0]+step/2-E0;z0=N0-G[3]+step/2;assert x0==-598.75 and z0==-348.75
X=np.arange(W)*step+x0;Z=np.arange(H)*step+z0
assert X[200]==Z[100]==-98.75 and X[279]==Z[179]==98.75
# Native inner values are unchanged. Store little-endian real 2.5m data.
D.tofile(OUT/'dtm-f32le.bin');S.tofile(OUT/'dsm-f32le.bin')
# Exact 1m source pixels overlap each 2.5m cell footprint. Area-average RGB
# into native centers; retain ONLY categorical proxy flags, never ortho color.
A=np.asarray(Image.open(SRC/'ortho-outer.png').convert('RGB'),dtype=np.float32);assert A.shape==(1600,1200,3)
def resize_area_axis(a,n,axis):
 a=np.moveaxis(a,axis,0);out=np.empty((n,*a.shape[1:]),np.float32)
 for i in range(n):
  l=i*2.5;r=l+2.5;idx=np.arange(int(l),int(math.ceil(r)));weight=np.minimum(idx+1,r)-np.maximum(idx,l)
  out[i]=np.tensordot(weight.astype(np.float32)/2.5,a[idx],axes=(0,0))
 return np.moveaxis(out,0,axis)
RGB=resize_area_axis(resize_area_axis(A,W,1),H,0)
red,green,blue=np.moveaxis(RGB,-1,0);chm=S-D
# Appearance is a measured coarse land-cover proxy, not individual species,
# observed crowns or a photographic texture. Shadowed/ambiguous pixels neutral.
flags=np.zeros((H,W),np.uint8)
flags[(chm<3)&(red>115)&(green>110)&(blue>90)&(RGB.max(2)-RGB.min(2)<42)]=1 # exposed pale mineral proxy
flags[(chm<3)&(green-red>7)&(green>55)&(green>=.75*blue)]=2 # open herb/grass proxy
flags[(chm>=5)&(green-red>=5)&(red<145)&(green>=.56*blue)]=3 # probable canopy, not tree inventory
flags.tofile(OUT/'appearance-u8.bin')
# Shared grid axes contain every native inner boundary vertex and first
# outside native ring; near context then 5m to 60m, far context <=20m.
def axis(n,lo,hi):
 keep=set(range(lo-1,hi+2))
 keep.add(max(0,lo-24));keep.add(min(n-1,hi+24))
 keep.update(range(lo-1,max(0,lo-24)-1,-2));keep.update(range(hi+1,min(n-1,hi+24)+1,2))
 keep.update(range(max(0,lo-24),-1,-8));keep.update(range(min(n-1,hi+24),n,8))
 keep.update([0,n-1]);return sorted(keep)
cols=axis(W,200,279);rows=axis(H,100,179);nx,nz=len(cols),len(rows)
assert all(i in cols for i in range(199,281)) and all(j in rows for j in range(99,181))
assert max(np.diff(cols))<=8 and max(np.diff(rows))<=8
lake_doc=json.loads((SRC/'lake-wfs-feature.json').read_text());f=lake_doc['features'][0];assert f['id']=='Lakes.7352' and f['geometry']['type']=='Polygon'
# Source-pixel center raster mask (exact official polygon, no water level).
raster=gdal.GetDriverByName('MEM').Create('',W,H,1,gdal.GDT_Byte)
raster.SetGeoTransform(G);raster.SetProjection(d.GetProjection());raster.GetRasterBand(1).Fill(0)
vec=ogr.GetDriverByName('Memory').CreateDataSource('lake')
layer=vec.CreateLayer('lake',d.GetSpatialRef(),ogr.wkbPolygon)
feature=ogr.Feature(layer.GetLayerDefn());feature.SetGeometry(ogr.CreateGeometryFromJson(json.dumps(f['geometry'])));assert layer.CreateFeature(feature)==0
assert gdal.RasterizeLayer(raster,[1],layer,burn_values=[1])==0
mask=raster.ReadAsArray().astype(np.uint8);assert int(mask[100:180,200:280].sum())==1626
mask.tofile(OUT/'lake-mask-u8.bin');flags[mask==1]=0;flags.tofile(OUT/'appearance-u8.bin')
rings=[[[e-E0,N0-n] for e,n in ring] for ring in f['geometry']['coordinates']]
def ringpoly(rings):
 p=ogr.Geometry(ogr.wkbPolygon)
 for pts in rings:
  r=ogr.Geometry(ogr.wkbLinearRing)
  for x,z in pts:r.AddPoint_2D(float(x),float(z))
  r.CloseRings();p.AddGeometry(r)
 r=None;return p
lake=ringpoly(rings);assert lake.IsValid();boundary=lake.Boundary();lb=lake.GetEnvelope()
def rect(xmin,zmin,xmax,zmax):return ringpoly([[[xmin,zmin],[xmax,zmin],[xmax,zmax],[xmin,zmax],[xmin,zmin]]])
full=rect(X[0],Z[0],X[-1],Z[-1]);inner=rect(-98.75,-98.75,98.75,98.75)
outer=full.Difference(inner);assert outer.IsValid()
wantedLand=outer.Difference(lake).GetArea();wantedLake=outer.Intersection(lake).GetArea()
def polys(g):
 if g is None or g.IsEmpty():return []
 if g.GetGeometryName()=='POLYGON':
  out=[]
  for i in range(g.GetGeometryCount()):
   q=g.GetGeometryRef(i);pts=[[q.GetX(k),q.GetY(k)] for k in range(q.GetPointCount())]
   if pts[0]==pts[-1]:pts.pop()
   if len(pts)>=3:out.append(pts)
  return [out] if out else []
 if g.GetGeometryName() in ('MULTIPOLYGON','GEOMETRYCOLLECTION'):return [q for i in range(g.GetGeometryCount()) for q in polys(g.GetGeometryRef(i))]
 return []
def pt(x,z):
 p=ogr.Geometry(ogr.wkbPoint);p.AddPoint_2D(x,z);return p
clips=[];omit=[];innerOmit=[];shore=[];landArea=0.;sourceFaceCount=2*(nx-1)*(nz-1);sourceOuterFaces=0
for j in range(nz-1):
 ja,jb=rows[j],rows[j+1]
 for i in range(nx-1):
  ia,ib=cols[i],cols[i+1];tid=2*(j*(nx-1)+i)
  if ia>=200 and ib<=279 and ja>=100 and jb<=179:
   innerOmit.extend([tid,tid+1]);continue
  sourceOuterFaces+=2
  a,b,c,d0=[(float(X[x]),float(Z[z])) for x,z in [(ia,ja),(ib,ja),(ia,jb),(ib,jb)]]
  cellArea=(b[0]-a[0])*(c[1]-a[1]);half=cellArea/2
  if b[0]<lb[0] or a[0]>lb[1] or c[1]<lb[2] or a[1]>lb[3]:
   landArea+=cellArea;continue
  for k,verts in enumerate([[a,c,b],[b,c,d0]]):
   poly=ringpoly([verts+[verts[0]]]);area=poly.GetArea();assert abs(area-half)<1e-7
   if not lake.Intersects(poly):landArea+=area;continue
   g=poly.Difference(lake);la=g.GetArea() if g else 0.
   if la<1e-9:omit.append(tid+k);continue
   landArea+=la
   if abs(la-area)<1e-8:continue
   p=polys(g);assert p;clips.append({'triangle':tid+k,'polygons':p})
   for poly in p:
    for ring in poly:
     for q,u in zip(ring,ring[1:]+ring[:1]):
      if math.hypot(q[0]-u[0],q[1]-u[1])<1e-7:continue
      mid=((q[0]+u[0])/2,(q[1]+u[1])/2)
      if max(boundary.Distance(pt(*q)),boundary.Distance(pt(*u)),boundary.Distance(pt(*mid)))<1e-6:
       shore.append({'triangle':tid+k,'a':q,'b':u})
assert len(innerOmit)==12482 and abs(landArea-wantedLand)<1e-5,(landArea,wantedLand)
assert abs(landArea+wantedLake-outer.GetArea())<1e-5
clip={'schema':'wm-braies-outer-clips-v1','gridColumns':cols,'gridRows':rows,'sourceFaceCount':sourceFaceCount,'sourceOuterFaces':sourceOuterFaces,'innerOmit':innerOmit,'waterOmit':omit,'clips':clips,'shoreEdges':shore,'outerAreaM2':outer.GetArea(),'outerLandAreaM2':landArea,'officialLakeOutsideInnerAreaM2':wantedLake,'lakeOutsideInnerPolygons':polys(outer.Intersection(lake)),'lakeOutsidePolygonNote':'Exact WFS lake intersection with outer native-center rectangle minus inner native-center square. Each polygon [outer ring, optional holes], no repeated closing point. Ring orientation as returned by OGR; no level or water mesh.','note':'Only actual sampled source center coarse triangle planes, exact near inner seam, omit existing inner mesh entirely, clip official lake polygon. Outer explicitly visual-only. No lake surface/level/road or new collision.'}
(OUT/'outer-clips.json').write_text(json.dumps(clip,separators=(',',':'))+'\n')
meta={'schema':'wm-braies-outer-context-v1','parentSource':'wm-braies-pilot-v1','sourceCommit':'e1f31f12037ca42a489fc527bb3f945f58ed6a95','crs':m['crs'],'centerE':E0,'centerN':N0,'h0':H0,'affine':list(G),'width':W,'height':H,'step':step,'nativeExtentXZ':[float(X[0]),float(Z[0]),float(X[-1]),float(Z[-1])],'innerIndexBounds':[200,100,279,179],'innerExtent':98.75,'innerOverlapExact':m['register']['innerOverlapCountDTM'],'waterCellCount':int(mask.sum()),'lakeRings':rings,'lakeCode':'S128','flags':{'0':'neutral/shadow/ambiguous','1':'apparent exposed pale mineral non-canopy','2':'apparent open green non-canopy','3':'probable canopy (DSM−DTM+ortho proxy)'},'sourceHashes':{n:r['sha256'] for n,r in m['actualFiles'].items()},'assetHashes':{n:sha(OUT/n) for n in ['dtm-f32le.bin','dsm-f32le.bin','appearance-u8.bin','lake-mask-u8.bin','outer-clips.json']},'sourceAttribution':m['sourceAttribution'],'limits':'Visual-only land context; full native height sample data not bathymetry or walk/road authorization. Coarse <=20m source triangulated context, exact native seam. No new lake level or scene lights, no orthophoto color texture.'}
(OUT/'outer.json').write_text(json.dumps(meta,separators=(',',':'),ensure_ascii=False)+'\n')
print(json.dumps({'nativeDataset':list(D.shape),'grid':[nx,nz],'sourceGridFaces':sourceFaceCount,'innerOmit':len(innerOmit),'sourceOuterFaces':sourceOuterFaces,'waterOmit':len(omit),'partial':len(clips),'shoreSegments':len(shore),'outerAreaM2':outer.GetArea(),'outerLandM2':landArea,'outsideInnerLakeM2':wantedLake,'sourceLandClasses':np.bincount(flags.ravel(),minlength=4).tolist()},indent=2))
