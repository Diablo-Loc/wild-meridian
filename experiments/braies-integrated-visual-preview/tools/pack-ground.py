#!/usr/bin/env python3
"""Pack three exact V67 CC0 PBR scans into two small 512px local texture arrays.
No new download, no orthophoto texel becomes ground appearance.
"""
from PIL import Image
import numpy as np,json,hashlib
from pathlib import Path
R=Path(__file__).resolve().parents[1];M=R/'media';O=M/'pilot-ground';O.mkdir(exist_ok=True);dim=512
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
orig=json.loads((M/'materials/provenance.json').read_text());expected={Path(f['file']).name:f['sha256'] for f in orig['files']};hum=json.loads((M/'humus/provenance.json').read_text());mh=hum['assets'][0]['outputs']
def img(folder,name,mode):
 p=M/folder/name;assert sha(p)==(expected[name] if folder=='materials' else mh[name]['sha256']),name
 return np.array(Image.open(p).convert(mode).resize((dim,dim),Image.Resampling.LANCZOS))[::-1].copy()
C=[];S=[];sources=[]
for kind,span in [('forest_ground_04',4.5),('mossy_rock',3.5)]:
 names=[kind+'-color.webp',kind+'-normal.webp',kind+'-rough.webp'];c=img('materials',names[0],'RGB');n=img('materials',names[1],'RGB');r=img('materials',names[2],'L');color=np.concatenate([c,np.full((dim,dim,1),255,np.uint8)],2);surface=np.stack([n[:,:,0],n[:,:,1],r,np.full((dim,dim),255,np.uint8)],2);C.append(color);S.append(surface);sources.append({'asset':kind,'url':'https://polyhaven.com/a/'+kind,'span_m':span,'span_note':'V67-style art-directed metric tiling; not a survey dimension','files':{f:sha(M/'materials'/f) for f in names}})
c=img('humus','moss-albedo.webp','RGBA');s=img('humus','moss-surface.webp','RGBA');c[:,:,3]=255;C.append(c);S.append(s);sources.append({'asset':'forest_leaves_02','url':'https://polyhaven.com/a/forest_leaves_02','span_m':3.001,'span_note':'Source declared physical span','files':{f:sha(M/'humus'/f) for f in ['moss-albedo.webp','moss-surface.webp']}})
np.asarray(C,dtype=np.uint8).tofile(O/'ground-color-rgba8.bin');np.asarray(S,dtype=np.uint8).tofile(O/'ground-surface-rgba8.bin')
m={'schema':'wm-braies-ground-pack-v1','license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','sourceCommit':'e1f31f12037ca42a489fc527bb3f945f58ed6a95','dim':dim,'layers':len(C),'layerOrder':['forest_ground_04','mossy_rock','forest_leaves_02'],'packing':'sRGB RGBA8 color (opaque), linear RGBA8 normal XY + roughness + AO; actual source resample and row flip for GL texture arrays. NO orthophoto color.','sources':sources,'files':{n:{'sha256':sha(O/n),'bytes':(O/n).stat().st_size} for n in ['ground-color-rgba8.bin','ground-surface-rgba8.bin']}}
(O/'provenance.json').write_text(json.dumps(m,indent=2)+'\n');print('CC0 arrays',[(n,v['bytes'],v['sha256'])for n,v in m['files'].items()])
