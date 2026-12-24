"""Reproducibly resize official CC0 forest-soil color and normal maps."""
from PIL import Image
from pathlib import Path
import sys
src,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
for asset,name in [('forrest_ground_03','needle'),('forest_ground_05','earth')]:
    for key,kind in [('Diffuse','color'),('nor_gl','normal')]:
        img=Image.open(src/f'{asset}-{key}.jpg').convert('RGB').resize((768,768),Image.Resampling.LANCZOS)
        img.save(out/f'{name}-{kind}.webp',quality=86,method=6)
