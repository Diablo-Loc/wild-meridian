#!/usr/bin/env python3
# Exact actual source CC0 duff array conversion, no new texture acquisition.
from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image,features
root=Path(__file__).resolve().parents[1]/'media/forest-floor'
prov=json.loads((root/'provenance.json').read_text())
assert features.version('pil')=='11.1.0' and features.version('webp')=='1.5.0' and np.__version__=='2.2.4'
sha=lambda b:hashlib.sha256(b).hexdigest()
for src,dst in [('duff-albedo.webp','duff-color-rgba8.bin'),('duff-surface.webp','duff-surface-rgba8.bin')]:
 raw=(root/src).read_bytes();assert sha(raw)==prov['inputs'][src]['sha256']
 a=np.array(Image.open(root/src).convert('RGBA').resize((512,512),Image.Resampling.LANCZOS))[::-1].copy()
 b=a.tobytes();assert sha(b)==prov['derived'][dst];(root/dst).write_bytes(b)
print('Exact source duff array SHA256 matches integrated asset contract')
