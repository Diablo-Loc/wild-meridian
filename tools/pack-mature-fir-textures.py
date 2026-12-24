"""Pack original Poly Haven 1K CC0 photos, no remote runtime dependency."""
from pathlib import Path
from PIL import Image
import sys
src,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
for s,d in [('bark_diff','bark'),('trunk_b_diff','trunk')]:
    Image.open(src/(s+'.jpg')).convert('RGB').resize((512,512),Image.Resampling.LANCZOS).save(out/(d+'.webp'),quality=82)
col=Image.open(src/'twig_diff.jpg').convert('RGB');col.putalpha(Image.open(src/'twig_alpha.jpg').convert('L'));col.save(out/'twigs.webp',quality=88,method=6)
