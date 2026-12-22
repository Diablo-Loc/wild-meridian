"""Pack two licensed photographic albedo luminance fields into two small linear textures.

Usage: python tools/pack-road-photo.py fine.jpg aerial.jpg
Original downloads are not bundled. Each grayscale map encodes a ratio to the photo's
median linear luminance divided by two. Shader reads at independent metre scales.
"""
from pathlib import Path
import hashlib, json, sys
import numpy as np
from PIL import Image

sources=[
    ("Asphalt 01","Charlotte Baglioni (photography), Dario Barresi (processing)",
     "https://polyhaven.com/a/asphalt_01",
     "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_01/asphalt_01_diff_1k.jpg",
     "43c88946c38109d77a24456686a376f9",2.1),
    ("Aerial Asphalt 01","Rob Tuytel",
     "https://polyhaven.com/a/aerial_asphalt_01",
     "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/aerial_asphalt_01/aerial_asphalt_01_diff_1k.jpg",
     "b41fc0114556f15fe59b260cf0978b89",30.0),
]
root=Path(__file__).resolve().parents[1]
out=root/"dist/media/road"
out.mkdir(exist_ok=True)
records=[]; output=[]
for src,name in zip(sources,sys.argv[1:],strict=True):
    title,author,page,url,digest,metres=src
    path=Path(name)
    assert hashlib.md5(path.read_bytes()).hexdigest()==digest
    rgb=np.asarray(Image.open(path).convert("RGB").resize((512,512),Image.Resampling.LANCZOS),dtype=np.float64)/255
    rgb=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
    luma=rgb@np.array([.2126,.7152,.0722])
    median=float(np.median(luma))
    channel=np.rint(np.clip(luma/median/2,.175,.925)*255).astype(np.uint8)
    records.append(dict(asset=title,author=author,catalog=page,source=url,upstream_md5=digest,metres=metres,median_linear_luminance=median))
    path=out/("asphalt-fine.webp" if metres<3 else "asphalt-macro.webp")
    Image.fromarray(channel,"L").save(path,quality=89,method=6)
    decoded=np.asarray(Image.open(path).convert("L"),dtype=np.float64)
    mae=float(np.mean(np.abs(decoded-channel)))
    assert mae<2.1
    output.append(dict(file=str(path.relative_to(root)),sha256=hashlib.sha256(path.read_bytes()).hexdigest(),bytes=path.stat().st_size,mean_absolute_quantization_error=mae))
meta=dict(license="CC0-1.0",license_url="https://polyhaven.com/license",size=[512,512],
          encoding="each grayscale sample is relative linear luminance / 2; WebP quality 89",
          sources=records,files=output)
(out/"provenance.json").write_text(json.dumps(meta,indent=2)+"\n")
print(json.dumps(meta,indent=2))
