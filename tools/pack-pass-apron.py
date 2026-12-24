"""Pack licensed Poly Haven forest-floor photo maps and four fern fronds."""
from pathlib import Path
from PIL import Image
import numpy as np
import hashlib, json, sys
src=Path(sys.argv[1]); out=Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
sources={
 'fern-diff.jpg':('https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/fern_02/fern_02_diff_1k.jpg','82c18a6cfd5ae91c37c0e078f591181c'),
 'fern-alpha.png':('https://dl.polyhaven.org/file/ph-assets/Models/png/1k/fern_02/fern_02_alpha_1k.png','1421e5e36946c23a7ddcc907de89025c'),
 'litter-diff.jpg':('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_diff_1k.jpg','236e7d928f5e357a194fd92de189cbe4'),
 'litter-norm.jpg':('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_nor_gl_1k.jpg','ba4265df25aea293913d004b69ef9ab0')}
for name,(_,md5) in sources.items():
 assert hashlib.md5((src/name).read_bytes()).hexdigest()==md5, name
rgb=Image.open(src/'fern-diff.jpg').convert('RGB'); alpha=Image.fromarray(np.round(np.asarray(Image.open(src/'fern-alpha.png'),dtype=np.float32)/257).astype(np.uint8))
rgb.putalpha(alpha)
atlas=Image.new('RGBA',(512,512),(75,96,42,0))
crops=[(80,108,250,981),(308,18,475,792),(518,18,688,515),(720,105,890,924)]
for i,box in enumerate(crops):
 a=rgb.crop(box); scale=min(118/a.width,500/a.height)
 a=a.resize((round(a.width*scale),round(a.height*scale)),Image.Resampling.LANCZOS)
 atlas.paste(a,(i*128+(128-a.width)//2,512-a.height-6))
atlas.save(out/'fern-fronds.webp',quality=89,method=6,exact=True)
for name,target in [('litter-diff.jpg','litter-color.webp'),('litter-norm.jpg','litter-normal.webp')]:
 Image.open(src/name).convert('RGB').resize((768,768),Image.Resampling.LANCZOS).save(out/target,quality=86 if 'color' in target else 80,method=6)
data={'license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','assets':[
 {'name':'Fern 02','source':'https://polyhaven.com/a/fern_02','authors':['Rico Cilliers (modeling)','Rob Tuytel (scanning)'],'transform':'Four photographic frond cutouts from 1k diffuse and 16-bit alpha, independently cropped, resampled and packed into 512x512 RGBA WebP; original curved mesh in game.'},
 {'name':'Forest Ground 01','source':'https://polyhaven.com/a/forrest_ground_01','authors':['Rob Tuytel'],'transform':'1k diffuse and GL normal converted to 768x768 WebP, no generated detail.'}],
 'sources':{k:{'url':v[0],'md5':v[1]} for k,v in sources.items()},
 'outputs':{p.name:{'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in out.glob('*.webp')}}
(out/'provenance.json').write_text(json.dumps(data,indent=2)+'\n')
