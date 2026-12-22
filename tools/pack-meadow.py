"""Resize the authorised Leafy Grass CC0 albedo and GL normal maps for the game.
Usage: python tools/pack-meadow.py diffuse.jpg nor_gl.jpg
Input files must match the official 1K upstream digests.
"""
from pathlib import Path
from PIL import Image
import numpy as np
import hashlib,json,sys
root=Path(__file__).resolve().parents[1];out=root/'dist/media/meadow'
out.mkdir(exist_ok=True)
sources=[
 ('Diffuse','diff','0dbc071e91d6905edfcfbe8eb785a1ab','leafy-grass-color.webp',89),
 ('GL normal','nor_gl','8279e096e204ea326d57a318869f99df','leafy-grass-normal.webp',91),
]
files=[]
for (channel,suffix,md5,name,quality),src in zip(sources,sys.argv[1:],strict=True):
 b=Path(src).read_bytes();assert hashlib.md5(b).hexdigest()==md5
 im=Image.open(src).convert('RGB').resize((512,512),Image.Resampling.LANCZOS)
 target=out/name;im.save(target,quality=quality,method=6)
 item=dict(channel=channel,source=f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_{suffix}_1k.jpg',
  upstream_md5=md5,file=str(target.relative_to(root)),bytes=target.stat().st_size,sha256=hashlib.sha256(target.read_bytes()).hexdigest())
 if channel=='Diffuse':
  a=np.asarray(Image.open(target).convert('RGB'),dtype=float)/255
  l=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
  item['median_linear_rgb']=np.median(l,axis=(0,1)).tolist()
 files.append(item)
meta=dict(asset='Leafy Grass',author='Charlotte Baglioni',catalog='https://polyhaven.com/a/leafy_grass',
 license='CC0-1.0',license_url='https://polyhaven.com/license',metres=2.0,size=[512,512],files=files)
(out/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
print(json.dumps(meta,indent=2))
