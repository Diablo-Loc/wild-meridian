# Wind-advected photographed sky

This optional visual path keeps Wild Meridian's established calibrated
directional sun, daylight probe, mist, galaxy, terrain, camera and
gameplay. It replaces the equirectangular daytime photographs with two
real cloud fields, not procedural streaks or printed scenery:

- [Citrus Orchard (Pure Sky)](https://polyhaven.com/a/citrus_orchard_puresky),
  photographed by Dimitrios Savva and processed by Jarod Guest; a low sun,
  real blue-gray cloud masses, golden edges and translucent cloud gaps.
- [Sunflowers (Pure Sky)](https://polyhaven.com/a/sunflowers_puresky),
  photographed by Sergej Majboroda and processed by Jarod Guest; real
  separated cumulus, clean blue sky and cloud-shadow gradations.
- Both are [CC0](https://polyhaven.com/license). The exact 4K HDR URLs,
  official original MD5, original SHA256 and derived image SHA256 are
  recorded in `dist/media/moving-sky/sources.json`.

`tools/bake-moving-sky.py` samples only the upper 90 degrees of the
verified RGBE captures in linear radiance, removing the compact direct
solar disk when present (a cloudy, obscured sun is retained). An
luminance-based tone shoulder and sRGB encode retain photographic
hue/brightness without artificial per-cloud noise. The source sky-only
editing plus the upper hemisphere clip mean that no photographed ground,
trees, buildings or ridge silhouette appear. Existing real 3D terrain
and its lake horizon silhouettes still supply the distant landscape.

The new projection encodes the upper hemisphere by the L1 norm and
a 45-degree coordinate transform. The inverse bake uses the exact
spherical direction. Thus no runtime angular remapping of cloud elevation,
longitude seam, trigonometry or explicit texture gradients are needed.
The single source texture lookup in each pure time-of-day and two lookups
during a crossfade are unchanged in count. Two 1536² textures have exactly
the same total decoded pixels as the previous two 3072×768 ones. The
byte-exact v51 textures remain bundled but are loaded only as fallback.

A cloud layer at an art-calibrated 1780/2450 m altitude responds to the
observer's position/altitude and moves independently of walking, at
~10 m/s around the start. Its bounded displacement is deterministic and
continuous (slowly varying wind, no tile jumps). Clouds are genuine
photographed shapes; this is not physically simulated volumetric cloud
scattering or a measurement of local atmospheric wind. The global plate azimuth still follows the calibrated solar bearing so the
photographed bright rim is on the appropriate side; the changing wind adds
world-relative displacement, not a full time-lapse or volumetric weather model.
The lighting
rig intentionally retains v51's calibrated scene irradiance; the new
display plates augment its sky art, not a second environmental light.
The same sky function is used by the water reflections, while the
terrain-derived horizon occlusion and water wave/optical model are
untouched. Night takes the same original procedural Milky Way path.
A missing importer or either missing/malformed new plate retains the
complete v51 sky/lighting atomically; the older no-photographic fallback
also remains. No workers, geometry, new pass, interface, controls or
graphics-profile modifications are added.

Rebuild from official source files (see provenance):
`OPENBLAS_NUM_THREADS=1 python tools/bake-moving-sky.py /path/to/HDRs`
where names end in `-4k.hdr`. Tests: `node --test tests/moving-sky.test.mjs`
and the complete existing test suite. Native local proof uses
`WM_CHROMIUM=/path/chromium WM_SKY_OUT=/private/path node tools/moving-sky-qa.mjs`.
The test server-only alternate materials allow warmed exact-pose real
scene A/B of the two production shaders, with no image editing.

## Verified local software-WebGL evidence

Actual native 960×540 same-scene paired screenshots at 017°/113° dawn and
day, both dusk and night, shore, dusk lake, galaxy, 293° and 311° forest
views, 249° close and cloud-study. All images opaque. Matching camera,
simulation clock, solar hour, draw and triangle counts per pair. At 113°
dawn 157,179 of 518,400 pixels change by >3 RGB levels; the lower 190
pixel rows are exact. The full 249° frame is byte-identical; galaxy and
017° night are byte-identical; 113° night differs by six single-level
quantization pixels. The actual scene outside the sky/reflections is
unchanged. The 10-second stationary 113° upper-sky motion test changes
87,261 pixels by >2 RGB levels vs 7,523 previously.

Two whole-scene warm ABBA/BAAB six-block software comparisons (24 frames
per pose, synchronized via actual GL readbacks), plus a separately labeled
same actual sky/water visibility diagnostic (16 frames per pose):

| Pose | Whole scene wall median v51 → new | Whole browser CPU core-ms | Diagnostic sky+water wall median |
| --- | ---: | ---: | ---: |
| 113° dawn | 1957.9 → 2031.85 ms (+3.78%) | 14960 → 15225 (+1.77%) | 197.9 → 154.0 ms (−22.18%) |
| 249° close | 1563.8 → 1497.8 ms (−4.22%) | 12040 → 11720 (−2.66%) | 236.1 → 182.3 ms (−22.78%) |

Full-scene 113° software variation did not support a reliable timing
increase/decrease (three of six blocks favored each); 249° favored new
in five of six wall and CPU blocks. Sky/water-only wall and CPU times
favored new in four of four blocks at both poses. This establishes a
cheaper sky/water shader on the test software renderer, not a benchmark
or guarantee of the player's graphics card or whole-game FPS.

For the independent native fallback proof use the exact v51 repository
checkout and its `dist` path via `WM_SKY_BASE`, with `WM_SKY_FALLBACK=1`.
Real module-404 and second-plate-404 both reconstruct the exact old
shader and render the v51 scene. Independent actual PNGs differ by six
and five pixels respectively, each max one quantization level, and
the fully installed new independent shader differs from its paired
reference by six such pixels. No significant image difference or
geometry shift. Tests cover exact fallback shader source, no doubled
texture uploads, and cleanup of a partial new pair. The separate
`tools/moving-sky-live-qa.mjs` checks normal Auto main entrypoint motion
and actual inputs; `tools/headwall-worker-qa.mjs` retains the existing
independent worker startup contract.

The 39th hosted `moving-sky` phase uses the existing stock headed Firefox
and Xvfb convention, with all previous 38 groups preserved. It checks the
new full-scene native comparisons, exact pinned v51 fallback source and
independent missing module/plate paths, plus actual Auto main motion and
controls. Only the new optional module is isolated in old feature
ablations/reference comparisons for the original photographic sky. Their
original assertions and other assets remain untouched.
