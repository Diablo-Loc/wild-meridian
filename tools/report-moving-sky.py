"""Read actual native PNG/JSON evidence and paired timings (Pillow/numpy).
No image editing or synthetic visual data; the optional contact sheet is
labeled side-by-side copies of real renderer screenshots.
"""
from pathlib import Path
from statistics import median
import json,sys
import numpy as np
from PIL import Image,ImageDraw
root=Path(sys.argv[1]);out={}
for run in ['native','timing','fallback']:
 d=root/run
 if not d.exists():continue
 pairs={}
 for before in sorted(d.glob('base-*.png')):
  name=before.name[5:-4];after=d/f'new-{name}.png'
  if not after.exists():continue
  a=np.array(Image.open(before).convert('RGBA'));b=np.array(Image.open(after).convert('RGBA'));delta=np.abs(a.astype('i2')-b.astype('i2'))
  assert a.shape==b.shape and a[:,:,3].min()==b[:,:,3].min()==255
  pairs[name]={'pixels':int(a.shape[0]*a.shape[1]),'changedRGBgt3':int(np.count_nonzero(delta[:,:,:3].max(2)>3)),'meanRGB':float(delta[:,:,:3].mean()),'alphaMin':255,'lowerThirdMax':int(delta[-a.shape[0]//3:,:,:3].max()),'same':bool(not delta.any())}
 out[run]={'pairs':pairs,'performance':{}}
 for f in sorted(d.glob('*timing.json'))+sorted(d.glob('*isolated.json')):
  rows=json.loads(f.read_text());glob={}
  for k in ['ms','cpuMS']:
   b=[r[k] for r in rows if r['mode']=='base'];n=[r[k] for r in rows if r['mode']=='new'];blocks=[]
   for block in sorted({r['block'] for r in rows}):
    x=median(r[k] for r in rows if r['block']==block and r['mode']=='base')
    y=median(r[k] for r in rows if r['block']==block and r['mode']=='new');blocks.append((y/x-1)*100)
   glob[k]={'baseMedian':median(b),'newMedian':median(n),'medianChangePct':(median(n)/median(b)-1)*100,'pairedBlockMedianPct':median(blocks),'favorableBlocks':sum(v<0 for v in blocks),'blocksPct':blocks}
  out[run]['performance'][f.stem]=glob
 for name in ['bay-east','cloud-study']:
  for mode in ['base','new']:
   p=d/f'{mode}-{name}.png';q=d/f'{mode}-{name}-24.png'
   if p.exists() and q.exists():
    a=np.array(Image.open(p).convert('RGB'));b=np.array(Image.open(q).convert('RGB'));h=150 if name=='bay-east' else a.shape[0]//3;diff=np.abs(a[:h].astype('i2')-b[:h].astype('i2'))
    out[run].setdefault('stationary10s',{})[mode+'-'+name]={'pixels':int(diff.shape[0]*diff.shape[1]),'changedGT2':int(np.count_nonzero(diff.max(2)>2)),'meanRGB':float(diff.mean())}
# Independently loaded production shaders and both real missing-asset paths.
f=root/'fallback'
if (f/'independent-v51.png').exists():
 a=np.array(Image.open(f/'independent-v51.png').convert('RGBA'))
 for name in ['fallback','fallback-plate','native']:
  q=f/f'independent-{name}.png'
  if not q.exists():continue
  b=np.array(Image.open(q).convert('RGBA'));d=np.abs(a.astype('i2')-b.astype('i2'))
  out.setdefault('independent',{})[name]={'changedAny':int(np.count_nonzero(d[:,:,:3].max(2))),'changedGT3':int(np.count_nonzero(d[:,:,:3].max(2)>3)),'max':int(d.max()),'alpha255':bool(a[:,:,3].min()==b[:,:,3].min()==255)}
 q=f/'independent-native.png';paired=root/'native'/'new-bay-east.png'
 if q.exists() and paired.exists():
  a=np.array(Image.open(q).convert('RGBA'));b=np.array(Image.open(paired).convert('RGBA'));d=np.abs(a.astype('i2')-b.astype('i2'))
  out.setdefault('independent',{})['new-vs-paired']={'changedAny':int(np.count_nonzero(d[:,:,:3].max(2))),'changedGT3':int(np.count_nonzero(d[:,:,:3].max(2)>3)),'max':int(d.max())}
print(json.dumps(out,indent=2));(root/'summary.json').write_text(json.dumps(out,indent=2)+'\n')
specs=[('bay-east','113° | Dawn'),('bay-north','017° | Dawn'),('bay-east-11.5','113° | Day'),('bay-north-11.5','017° | Day'),('dusk','Lake | Sunset'),('cloud-study','311° | Look up'),('pass-ground-feedback','249° | Downward unchanged'),('stars','Night unchanged')]
specs=[(v,label)for v,label in specs if (root/'native'/f'new-{v}.png').exists()]
W,H=960,540
if specs:
 sheet=Image.new('RGB',(W*2,len(specs)*(H+28)),'#15171b');draw=ImageDraw.Draw(sheet)
 for i,(v,label) in enumerate(specs):
  y=i*(H+28)
  for j,mode in enumerate(['base','new']):
   draw.text((8+j*W,y+7),label+' | '+('v51' if mode=='base' else 'New photographed clouds'),fill='white')
   a=Image.open(root/'native'/f'{mode}-{v}.png').convert('RGB');sheet.paste(a.resize((W,H),Image.Resampling.LANCZOS),(j*W,y+28))
 sheet.save(root/'Wild-Meridian-Real-Clouds-AB.jpg',quality=90)
