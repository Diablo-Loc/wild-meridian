import json,pathlib
from PIL import Image
import numpy as np
import sys
out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '../../dist/media/expedition-suv');
for name,kind,mode,neutral in [('albedo','base','RGBA',(255,255,255,255)),('normal','normal','RGB',(128,128,255))]:
 N=2048 if name=='albedo' else 1024;tile=N//4;p=tile//64;size=tile-p*2
 a=Image.new(mode,(N,N),neutral)
 for t in json.load(open('tiles.json')):
  ix=t[kind]
  if ix is None:continue
  im=Image.open(f'imgs/{ix}.img').convert(mode).resize((size,size),Image.Resampling.LANCZOS);padded=np.pad(np.asarray(im),((p,p),(p,p),(0,0)),mode='wrap');a.paste(Image.fromarray(padded),((t['tile']%4)*tile,(t['tile']//4)*tile))
 a.save(out/(name+'.webp'),lossless=True,method=1);print(name,(out/(name+'.webp')).stat().st_size)
