"""Convert source-verified CC0 alpha/color/GL normals. Verify against official API before packing."""
from PIL import Image
from pathlib import Path
import numpy as np, hashlib,json,sys
from scipy.ndimage import distance_transform_edt
src=Path(sys.argv[1]);out=Path(sys.argv[2]);sources={};outputs={}
for group in ('grass','weed','fern'):
 j=json.loads((src/(group+'.json')).read_text())
 for key,ext in [('blend','blend'),('Diffuse','jpg'),('Alpha','png'),('nor_gl','jpg')]:
  name=group+'-'+key+'.'+ext;path=src/name;v=j[key]['1k'][ext];data=path.read_bytes();assert len(data)==v['size'] and hashlib.md5(data).hexdigest()==v['md5'];sources[name]={**{k:v[k] for k in ['url','size','md5']},'sha256':hashlib.sha256(data).hexdigest()}
 alpha=np.array(Image.open(src/(group+'-Alpha.png'))).astype(float)
 if alpha.ndim==3:alpha=alpha[:,:,0]
 if alpha.max()>255:alpha*=255./65535
 alpha=np.round(alpha).clip(0,255).astype(np.uint8)
 rgb=np.array(Image.open(src/(group+'-Diffuse.jpg')).convert('RGB'));assert rgb.shape[:2]==alpha.shape
 near=distance_transform_edt(alpha<48,return_distances=False,return_indices=True);rgb[alpha<48]=rgb[near[0],near[1]][alpha<48]
 Image.fromarray(np.dstack((rgb,alpha))).save(out/(group+'-color.webp'),quality=90,method=5)
 Image.open(src/(group+'-nor_gl.jpg')).convert('RGB').save(out/(group+'-normal.webp'),quality=88,method=5)
for p in sorted(out.iterdir()):
 if p.name.endswith(('.bin','.webp')):outputs[p.name]={'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size}
meta={'license':'CC0 1.0 Universal','license_url':'https://polyhaven.com/license','assets':[{'id':'grass_medium_01','source':'https://polyhaven.com/a/grass_medium_01','authors':['Rico Cilliers (modeling)','Rob Tuytel (photography)'],'objects':['grass_medium_01_tall_a_LOD2','grass_medium_01_tall_b_LOD2','grass_medium_01_small_b_LOD2','grass_medium_01_geonodes_large_b_LOD2']},{'id':'weed_plant_02','source':'https://polyhaven.com/a/weed_plant_02','authors':['Rico Cilliers','Rob Tuytel'],'objects':['weed_plant_02_a_LOD2','weed_plant_02_b_LOD2']},{'id':'fern_02','source':'https://polyhaven.com/a/fern_02','authors':['Rico Cilliers (modeling)','Rob Tuytel (scanning)'],'objects':['fern_02_a','fern_02_d']}],'sources':sources,'outputs':outputs}
(out/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
