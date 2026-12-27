#!/usr/bin/env python3
"""Build exact small source TIN preview data; /usr/bin/python3 (GDAL + NumPy). No network.
The raw source archive is retained in source/, not used as a terrain color texture.
"""
from pathlib import Path
import json, hashlib, math
import numpy as np
from osgeo import gdal, ogr
from PIL import Image
ROOT=Path(__file__).resolve().parents[1];SRC=ROOT/'source';OUT=ROOT/'media/survey';OUT.mkdir(exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
receipt=json.loads((SRC/'source-public-manifest.json').read_text())
expected={'dtm-sample.tif':'dcce3676f0b240d83e4786a90014a947daa203159ea5723004432af297b9245d','dsm-sample.tif':'404511a0f1903c5e405e3bdf5ab4566e854cb58e178294e822d251265018206c','ortho-sample.png':'4c21601e40537671221b03c6ce81ed4cdd36a0e7293b05d281d90de3f74de086'}
for file,hash_ in expected.items():assert sha(SRC/file)==hash_,file
for rec in receipt['receipts']['lake-wfs-feature']['files']:
 if rec['name']=='lake-wfs-feature.json':assert sha(SRC/rec['name'])==rec['sha256']
a=gdal.Open(str(SRC/'dtm-sample.tif'));b=gdal.Open(str(SRC/'dsm-sample.tif'));gt=a.GetGeoTransform();assert gt==b.GetGeoTransform();assert a.GetSpatialRef().GetAuthorityCode(None)==b.GetSpatialRef().GetAuthorityCode(None)=='25832';assert (a.RasterXSize,a.RasterYSize)==(b.RasterXSize,b.RasterYSize)==(80,80)
assert gt==tuple(receipt['raster']['affine']) and gt[1]==2.5 and gt[5]==-2.5 and gt[2]==gt[4]==0
D=a.ReadAsArray().astype('<f4');S=b.ReadAsArray().astype('<f4');assert np.isfinite(D).all() and np.isfinite(S).all() and (D!=-9999).all() and (S!=-9999).all()
W,H=80,80;step=2.5;E0=gt[0]+W*step/2;N0=gt[3]-H*step/2;H0=1490.4100341796875;edge=(W-1)*step/2
assert E0==735998.7500008999 and N0==5176351.249878633
lake_doc=json.loads((SRC/'lake-wfs-feature.json').read_text());f=lake_doc['features'][0];assert f['id']=='Lakes.7352' and f['geometry']['type']=='Polygon'
rings=[[[E-E0,N0-N] for E,N in r] for r in f['geometry']['coordinates']]
def ringpoly(rings):
 p=ogr.Geometry(ogr.wkbPolygon)
 for R in rings:
  ring=ogr.Geometry(ogr.wkbLinearRing)
  for x,z in R:ring.AddPoint_2D(x,z)
  ring.CloseRings();p.AddGeometry(ring)
 return p
lake=ringpoly(rings);assert lake.IsValid();boundary=lake.Boundary();rect=ringpoly([[[-edge,-edge],[edge,-edge],[edge,edge],[-edge,edge],[-edge,-edge]]]);water=rect.Intersection(lake);assert water.IsValid();
def polygons(g):
 if g is None or g.IsEmpty():return []
 t=g.GetGeometryName()
 if t=='POLYGON':
  out=[]
  for i in range(g.GetGeometryCount()):
   r=g.GetGeometryRef(i);pts=[[r.GetX(j),r.GetY(j)] for j in range(r.GetPointCount())];
   if pts[0]==pts[-1]:pts.pop()
   if len(pts)>=3:out.append(pts)
  return [out] if out else []
 if t in ('MULTIPOLYGON','GEOMETRYCOLLECTION'):return [q for i in range(g.GetGeometryCount()) for q in polygons(g.GetGeometryRef(i))]
 return []
def pt(x,z):
 g=ogr.Geometry(ogr.wkbPoint);g.AddPoint_2D(x,z);return g
mask=np.zeros((H,W),np.uint8);coords=[]
for j in range(H):
 for i in range(W):
  x=-edge+i*step;z=-edge+j*step;coords.append([x,z]);mask[j,i]=int(lake.Contains(pt(x,z)))
assert int(mask.sum())==receipt['sample_stats']['water_all']['count']
indices=[]
for j in range(H-1):
 for i in range(W-1):
  a=i+j*W;b=a+1;c=a+W;d=c+1;indices.extend([[a,c,b],[b,c,d]])
omit=[];clips=[];edges=[];dryArea=0.;totalArea=0.
for ti,ids in enumerate(indices):
 poly=ringpoly([[coords[k] for k in ids]+[coords[ids[0]]]]);area=poly.GetArea();totalArea+=area
 if not lake.Intersects(poly):dryArea+=area;continue
 land=poly.Difference(lake);la=land.GetArea() if land else 0.
 if la<1e-9:omit.append(ti);continue
 dryArea+=la
 if abs(la-area)<1e-8:continue
 ps=polygons(land);assert ps;clips.append({'triangle':ti,'polygons':ps})
 for p in ps:
  for r in p:
   for i,l in enumerate(r):
    q=r[(i+1)%len(r)];mid=[(l[0]+q[0])/2,(l[1]+q[1])/2]
    if min(math.hypot(q[0]-l[0],q[1]-l[1]),1)<1e-7:continue
    if max(boundary.Distance(pt(*l)),boundary.Distance(pt(*q)),boundary.Distance(pt(*mid)))<1e-6:edges.append([l,q])
assert abs(dryArea+water.GetArea()-totalArea)<1e-6,(dryArea,water.GetArea(),totalArea)
assert len(indices)==12482
D.tofile(OUT/'dtm-f32le.bin');S.tofile(OUT/'dsm-f32le.bin');mask.tofile(OUT/'water-mask-u8.bin')
meta={'schema':'wm-braies-pilot-v1','sourceCommit':'e1f31f12037ca42a489fc527bb3f945f58ed6a95','crs':'EPSG:25832 ETRS89 / UTM zone 32N','width':W,'height':H,'step':step,'affine':list(gt),'centerE':E0,'centerN':N0,'h0':H0,'nativeExtent':edge,'nativeVertices':W*H,'nativeTriangles':len(indices),'sourceBoundsEdges':[gt[0],gt[3]+H*gt[5],gt[0]+W*gt[1],gt[3]],'sourceHashes':{k:sha(SRC/k) for k in [*expected,'lake-wfs-feature.json']},'nativeWaterCount':int(mask.sum()),'lakeRings':rings,'lakeCode':'S128','provisionalWaterLocalY':0,'waterNote':'H0 is only local orthometric-origin choice (sample median interior lake DTM). Provisional flat water closure, no bathymetry/final elevation; 2010 lake polygon and 2006 orthophoto differ locally. Walk rejects lake + 5m buffer.','buildingExclusion':{'xMin':-100,'xMax':-80,'zMin':48,'zMax':100,'note':'Conservative manually observed small structure from the exact 2006 source tile; NOT an official footprint. Excluded in both walk and canopy.'},'sourceAttribution':receipt['official_sources']}
meta['assetHashes']={k:sha(OUT/k) for k in ['dtm-f32le.bin','dsm-f32le.bin','water-mask-u8.bin']}
(OUT/'survey.json').write_text(json.dumps(meta,separators=(',',':'),ensure_ascii=False)+'\n')
clip={'schema':'wm-braies-shore-clip-v1','omit':omit,'clips':clips,'shoreEdges':edges,'waterPolygons':polygons(water),'nativeTriangleCount':len(indices),'dryArea':dryArea,'waterArea':water.GetArea(),'nativeArea':totalArea,'note':'Only triangle portions inside official lake polygon are removed. Every retained/clipped land vertex stays on source native TIN. Flat water and its vertical closure are provisional and nonwalkable.'}
(OUT/'shore-clips.json').write_text(json.dumps(clip,separators=(',',':'))+'\n');print('native source',D.shape,'water vertices',mask.sum(),'omitted',len(omit),'clipped',len(clips),'shore edges',len(edges),'area',dryArea,water.GetArea(),totalArea)
