#!/usr/bin/env python3
"""Pack the metric CC0 Stony Dirt Path PBR scan; source cache is external to the project."""
import sys, subprocess, json, hashlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
import numpy as np
C=Path(sys.argv[1]); C.mkdir(parents=True,exist_ok=True)
D=Path(__file__).resolve().parents[1]/'dist/media/verge-ecotone';D.mkdir(parents=True,exist_ok=True)
def get(url,path):
 if not path.is_file():subprocess.run(['curl','-fLsS','--retry','2','--max-time','75',url,'-o',str(path)],check=True)
def sha(b):return hashlib.sha256(b).hexdigest()
for k in ('files','info'):get('https://api.polyhaven.com/'+k+'/stony_dirt_path',C/(k+'.json'))
f=json.loads((C/'files.json').read_text());info=json.loads((C/'info.json').read_text());src={};img={};size=768
def read(k):
 rec=f[k]['1k']['jpg'];file=C/(k+'.jpg');get(rec['url'],file);b=file.read_bytes();assert len(b)==rec['size'] and hashlib.md5(b).hexdigest()==rec['md5']
 a=np.array(Image.open(file).convert('RGB').resize((size,size),Image.Resampling.LANCZOS));return k,a,{**rec,'sha256':sha(b)}
for k,a,rec in ThreadPoolExecutor(4).map(read,['Diffuse','nor_gl','arm','Displacement']):img[k]=a;src[k]=rec
# One RGB bitmap, three stacked frames; no data loss from alpha premultiplication.
# BMP/UI canvas decode does not mix data and colour; the albedo is tagged sRGB on upload.
surface=np.dstack([img['nor_gl'][:,:,:2],img['arm'][:,:,1]])
aux=np.dstack([img['arm'][:,:,0],img['Displacement'][:,:,0],img['Displacement'][:,:,0]])
pack=np.concatenate([img['Diffuse'],surface,aux]);out=D/'stony-track.webp';Image.fromarray(pack).save(out,quality=91,method=6)
b=out.read_bytes()
rec={'source':'https://polyhaven.com/a/stony_dirt_path','authors':info['authors'],'license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','tile_span_m':round(info['dimensions'][0]/1000,3),'bounded_apparent_relief_m':.018,'inputs':src,'atlas':{'frames':['sRGB unlit albedo','GL normal X, normal Y, roughness','AO, displacement, displacement'],'size':size,'bytes':len(b),'sha256':sha(b)},'note':'Depth range for this style is an authored 18 mm upper bound, not a source-calibrated physical elevation. World positions, depth and collisions are unchanged.'}
(D/'provenance.json').write_text(json.dumps(rec,indent=2,sort_keys=True)+'\n');print(len(b),sha(b))
