# Close mature pine: source-registered needle sprays

Only **Pine Tree 01 B, near**. The four existing stand batches, every placement,
collision, track, fir (including the low-layer Fir B), mid-pine, trunk/root
graft, sky and animated world are unmodified. Near pine no longer projects
large crown slices: it carries fixed authored spray positions and orientations.

- **Author/source:** [Pine Tree 01](https://polyhaven.com/a/pine_tree_01),
  [Poly Haven CC0](https://polyhaven.com/license). Model: Rico Cilliers;
  photographs: Rob Tuytel. Object: `pine_tree_01_b_LOD2`, 14.793349 m.
  [Official asset manifest](https://api.polyhaven.com/files/pine_tree_01).
- 5,890 genuine photographed needle sprays in their original places. Most use
  two triangles inscribed in the original UV patch; the 129 most bowed use
  four with the real interior surface point. No camera-facing billboards.
  The photograph, cutout alpha, and local orientation remain shared by color
  and depth. Each cluster has a soft branch-oriented normal under scene light.
- All 304 woody limbs retain the authored metric shape. Walk 3-/5-sided source
  section rings on 288 limbs; preserve the other 16 forked branches exactly.
  No added radius, artificial bole shaft, or global QEM wood joining distant
  surface sections. The small woody twig/cone axes are separately simplified.
- Before old-growth bole graft: **21,365 → 21,349 triangles**; unchanged draw
  count and sampler count. Healthy near-pine download (mesh + photo) drops
  from 1,124,226 to 853,228 bytes; no point in downloading both pairs. A failed
  optional module, mesh, photo, timeout or missing old-growth wood returns to
  the legacy pair. Start loading the optional module speculatively, without
  making it a startup dependency, as for Fir B. Give the module 12 seconds
  and the pair 60 seconds, matching the established optional-wood/stand
  limits. An earlier short 1.5/4.5-second limit caused the fallback to stay
  active in the loaded native Cloud scene. The original root geometry, UVs, normals and offsets match
  byte for byte through the graft.
- **Optical review, not game FPS:** matched source-reference/legacy/candidate,
  8 whole-tree turns and 4 close views. Mean silhouette IoU with full source
  .642 → .767 whole, .645 → .755 close; low-pass mask absolute error
  .199 → .062 and .280 → .094 respectively. Candidate covers ~94% of
  reference silhouette area, compared with ~126% on legacy. Candidate is
  visibly less boxy; true gaps between broad crown whorls are intentional.
  Candidate vs legacy raster envelopes average 80,208 vs 212,308 sampled
  fragments across full views and 239,098 vs 723,351 in physical crops.
  Comparable rather than zero alpha layering. Native integrated scene review
  and device/performance acceptance are separate steps.
- T1.1 same-scene native WebGL2 software check, 480 x 270, reported
  fragment cap 16: healthy pair really loaded; a separate real HTTP 404
  created the exact legacy comparison pair. At the normal pass view:
  127 draws each, 1,447,239 to 1,447,207 triangles, 1,837 changed RGB pixels
  (>6 in any channel). At a real 26.4 m tall pine, eye distance 8.7 m
  horizontally and looking toward the lower crown: 91 draws each,
  1,393,291 to 1,393,259 triangles, 15,055 changed RGB pixels. Zero pixels
  with alpha other than 255 in all four frames. A local canopy change, not
  a proof of improved whole-forest graphics or terrain depth. No hardware
  FPS and no cap-32 native test in this isolated team pass.

## Rebuild and verify

Use the `blend/1k` file as `pine.blend`, plus `jpg/1k`
`pine_tree_01_twig_diff_1k.jpg` and `pine_tree_01_twig_alpha_1k.jpg` as
`twig_diff.jpg` and `twig_alpha.jpg`, from the official manifest above. Source
and output digests live in `dist/media/specimen-pine/provenance.json`. Nothing
is downloaded in play or by these bake scripts.

```sh
blender -b -t 2 --python tools/export-specimen-pine.py -- /absolute/path/to/source
OPENBLAS_NUM_THREADS=1 python tools/bake-specimen-pine.py /absolute/path/to/source
OPENBLAS_NUM_THREADS=1 python tools/specimen-pine-optical-review.py /absolute/path/to/source /path/to/private-review
node --test tests/specimen-pine.test.mjs
```

Inputs used Blender 4.3.2, NumPy, SciPy, Pillow and an ordinary C compiler.
The source `.blend`, screenshots, personal data and QA images are not in the
runtime or public patch. The optical review computes cutout geometry and
photo similarity on a fixed neutral backdrop; it is not a WebGL screenshot.
