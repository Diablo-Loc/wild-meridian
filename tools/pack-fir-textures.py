"""Pack local branch diffuse and twig diffuse+alpha using Pillow."""
import sys
from pathlib import Path
from PIL import Image
source, output = map(Path, sys.argv[1:])
box=(512,512)
def take(kind):
    return Image.open(source / f"fir_sapling_medium_{kind}_1k.png")
take("branches_diff").convert("RGB").resize(box,Image.Resampling.LANCZOS).save(output/"bark.webp",quality=80,method=6)
twigs=take("twigs_diff").convert("RGB").resize(box,Image.Resampling.LANCZOS)
alpha=take("twigs_alpha").convert("L").resize(box,Image.Resampling.LANCZOS)
twigs.putalpha(alpha)
twigs.save(output/"needles.webp",quality=87,method=6)
