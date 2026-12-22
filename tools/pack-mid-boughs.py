"""Make a mip-safe middle-distance derivative of the CC0 bough atlas.

Alpha is preserved after premultiplied downsampling. Only RGB in the
transparent border is extended, so texture minification does not blend
black empty texels into distant green needles. Tiles never bleed together.
"""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / 'dist/media/fir'
SOURCE = DIR / 'boughs.webp'
OUT = DIR / 'boughs-mid.png'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    source = Image.open(SOURCE).convert('RGBA')
    atlas = Image.new('RGBA', (512, 256))
    for tile in range(4):
        x, y = tile % 2 * 512, tile // 2 * 256
        # PIL's RGBA downsampling works with premultiplied colors.
        img = source.crop((x, y, x+512, y+256)).resize((256, 128), Image.Resampling.LANCZOS)
        data = np.array(img)
        opaque = data[:, :, 3] >= 140
        assert opaque.any()
        indices = distance_transform_edt(~opaque, return_distances=False, return_indices=True)
        nearest = data[indices[0], indices[1], :3]
        blend = np.clip(data[:, :, 3:4].astype(float)/140, 0, 1)
        data[:, :, :3] = np.rint(data[:, :, :3]*blend + nearest*(1-blend)).astype(np.uint8)
        # paste, not alpha composite: retain RGB in fully transparent texels.
        atlas.paste(Image.fromarray(data, 'RGBA'), (tile % 2 * 256, tile // 2 * 128))
    atlas.save(OUT, 'PNG', optimize=True)
    meta = {
        'derived_from': str(SOURCE.relative_to(ROOT)),
        'source_sha256': digest(SOURCE),
        'license': 'CC0-1.0',
        'authors': ['Rico Cilliers', 'Rob Tuytel'],
        'page': 'https://polyhaven.com/a/fir_sapling_medium',
        'license_url': 'https://polyhaven.com/license',
        'description': 'Four 256x128 bough tiles downsampled in premultiplied RGBA; transparent RGB extended with nearest foliage color for mip stability.',
        'files': [{'name': OUT.name, 'size': OUT.stat().st_size, 'sha256': digest(OUT)}],
    }
    (DIR/'boughs-mid-provenance.json').write_text(json.dumps(meta, indent=2)+'\n')
if __name__ == '__main__':
    main()
