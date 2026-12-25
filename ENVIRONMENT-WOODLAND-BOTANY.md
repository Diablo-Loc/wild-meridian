# Đèo Gió botanical communities

This is a pass-forest understory replacement, not an attempt to rebuild the
mountains, trees, sky, road, or player collision system. Keep the mature
conifer stands and existing opaque scanned humus/duff terrain.

## Physical source and placement

- The official CC0 Poly Haven **Shrub 03** model and its diffuse, GL-normal
  and alpha photographs are packed into two distinct rooted models. For
  each separate source leaf island select real boundary/centre vertices,
  retain its UVs and authored normals and triangulate the reduced leaf.
- The CC0 **Moss 01** model supplies a life-sized assemblage of 580 actual
  source shoots. Orthographic rasterization bakes that assemblage into a
  small source-photo cushion below the leafy stem, with a submerged skirt.
  It is not a ground recolour or separate full-screen overlay.
- Seven actual curved **Fern 02** frond islands are simplified along their
  source UV surfaces. A new mixed cluster combines these fronds, a real
  shrub and its moss cushion, replacing the expensive old dense grass
  model. The near mixed plant remains genuinely three-dimensional, with
  individual leaf surfaces; middle-distance projections are generated
  from that same spatial plant and fixed in world space.
- Damp, suitable pockets reallocate existing grass roots to real ferns and
  broadleaf plants, preserving open needle litter, gravel, stems and stone
  clearances. Adjacent dry pockets retain the original grasses. The actual
  ground surface anchors every placement. Scale/rotation variation remains
  deterministic in world coordinates; no camera-relative plant spawning.
- The pre-existing pass-only near-grass, apron-leaf and apron-fern batches
  reuse source-baked photographic clumps with tightly cut alpha at their
  established farther distances. They keep the same instanced meshes,
  matrix/lighting/wind/receiver hooks and their depth-writing materials.
  No added draw pass or transparent blended foliage layer.

The optional asset pack is committed locally and verified from the upstream
CC0 files in `dist/media/woodland-botany/provenance.json`. The deterministic
baker is `tools/bake-woodland-botany.py`. The optional module and geometry/maps
load together; missing inputs retain original vegetation. Media load only
when near Đèo Gió, and no runtime download is made from an external source.

## Scope of testing

Pinned native baseline: public `e31c1aa93eec11a94d4cea5c62a3c1f70584a7b4`,
dist `a888325e05c263c5de8948dc96736c385fd8afd3`. The native test gate
`tools/woodland-botany-qa.mjs` runs the original game camera at the actual
249°, 293° and 311° dawn views, close forest, noon, High graphics, lake
shore and star view. It inspects source-bound foliage materials, real
transformed vertices and near-root contact; tests stationary wind; checks
missing optional code/asset paths. Earlier exact-version visual gates
isolate only this later optional module and retain their assertions.

Software WebGL synchronized render timings are comparative diagnostics,
not a laptop GPU/FPS guarantee. Appearance remains a stylized realtime
world; the goal here is to eliminate the repeated tiny foreground clumps
and lower existing vegetation cost, not claim photoreal completion.

### Local native verification of production dist

| Actual pose | v52 main draws/triangles | New main draws/triangles | Matched warmed software render median |
|---|---:|---:|---:|
| 249° looking down | 87 / 1,497,669 | 87 / 1,294,153 | 1,253.25 → 1,205.55 ms |
| 293° dawn | 112 / 1,716,147 | 112 / 1,512,631 | 3,230.90 → 3,056.80 ms |
| 311° dawn | 121 / 1,713,421 | 121 / 1,557,826 | 3,221.25 → 3,215.85 ms |
| Close walk-in | 121 / 1,880,398 | 121 / 1,640,031 | — |
| 11:30 daylight | 128 / 1,805,219 | 128 / 1,637,607 | — |

Chromium 158 ANGLE SwiftShader, native 960×540, two independent fully
initialized paused scenes with identical pose and clock. Six alternating
ABBA/BAAB warmed blocks, 24 synchronized renders per pose. Process-family
CPU median also decreased 4.59%, 5.84% and 1.17% respectively. At 249 all
six blocks were faster; 293 and 311 each four of six; 311 wall median
effectively neutral. This is not a hardware GPU speed or FPS measurement.

Actual transformed botanical positions at the player's downward critique
pose remain outside the pavement (nearest vertex distance 6.99 m from
road centre, pavement lip 5.48 m). Actual near root height error is below
0.000011 m relative to the active detail surface. Visible plant heights
range approximately 0.17–0.61 m. The 249 gravel crop and the 311 bottom
road crop are RGB-identical. At High (1440×810) the original local shadow
profile and plant shadow receivers are preserved. A stationary wind
time change moves actual leaves while camera and sky clock stay fixed.

The native shore scene retains exactly 96 main calls / 1,218,933 triangles;
no botanical media are requested and no significant RGB changes occur.
The night sky pose retains 40 calls / 535,509 triangles and every RGBA
pixel is unchanged in the local native comparison. The new historical
equality comparisons tolerate tiny independent native raster rounding
only, rather than mistaking minute channel differences for an art change.
