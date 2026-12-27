"""Real source Moss01 top projection stamps, physically arranged low mats.
No generated plant/image painting: every visible RGB/alpha texel derives
from existing exact donor CC0 moss source. No alpha added through RGB bleed.
"""
from pathlib import Path
from PIL import Image
import numpy as np, math, json, hashlib
from scipy.ndimage import distance_transform_edt
root=Path(__file__).resolve().parents[1]/'media/forest-floor'
original=Image.open(root/'beds-color.webp').convert('RGBA').crop((1024,0,1280,256))
W=512; span=1.20
atlas=Image.new('RGBA',(1024,1024));report=[]
for k in range(4):
 rng=np.random.default_rng(923118+k*391)
 canvas=Image.new('RGBA',(W,W))
 # A physically local 1.2m colony. Existing Moss01 source projection is
 # .24m wide. Preserve actual plant scale, varying only source rotation,
 # 0.86..1.14 scale, patch arrangement and true alpha overlap.
 for j in range(-5,6):
  for i in range(-5,6):
   x=(i+.78*rng.uniform(-.5,.5))*.100;z=(j+.78*rng.uniform(-.5,.5))*.100
   a=math.atan2(z,x);R=.49*(.91+.17*math.sin(3*a+.8*k)+.10*math.cos(5*a+1.1*k))
   if (x/(1.05+.04*k))**2+(z*(1.05-.03*k))**2>R*R or rng.random()<.11:continue
   scale=rng.uniform(.86,1.14);n=round(.24*scale/span*W)
   patch=original.resize((n,n),Image.Resampling.LANCZOS).rotate(float(rng.uniform(0,360)),Image.Resampling.BICUBIC,expand=True)
   px=round((.5+x/span)*W-patch.width/2);py=round((.5+z/span)*W-patch.height/2)
   canvas.alpha_composite(patch,(px,py))
 # Edge padding with REAL source nearest color, no change of source alpha.
 a=np.array(canvas);mask=a[:,:,3]>20;_,inds=distance_transform_edt(~mask,return_indices=True)
 for c in range(3):a[:,:,c]=np.where(mask,a[:,:,c],a[inds[0],inds[1],c])
 alpha=a[:,:,3];yy,xx=np.mgrid[:W,:W];disc=(xx-W/2)**2+(yy-W/2)**2<(W*.44)**2
 report.append({'variant':k,'physicalSpanM':span,'alphaPassDisc':float(((alpha>=79)&disc).sum()/disc.sum()),'alphaPassTile':float((alpha>=79).mean())})
 atlas.paste(Image.fromarray(a),(k%2*W,k//2*W))
atlas.save(root/'moss-mats.webp',quality=92,method=5)
print(json.dumps(report,indent=2))
p=json.loads((root/'provenance.json').read_text());p['mossMats']={'method':'physically grouped actual CC0 Moss01 source-top-projection stamps at .24m, varied orientation, no synthetic painted photos; color bleed without alpha change','source':'beds-color.webp x1024..1280 y0..256 from exact CC0 donor','report':report};p['derived']['moss-mats.webp']=hashlib.sha256((root/'moss-mats.webp').read_bytes()).hexdigest();(root/'provenance.json').write_text(json.dumps(p,indent=2)+'\n')
