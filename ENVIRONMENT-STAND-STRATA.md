# Western pass: a competitive, layered evergreen stand (candidate)

The existing 196 mature fir/pine stems stand on their original surveyed-game terrain
coordinates. Their height and low living branches now respond to their permanent
neighbours instead of repeating a predominantly single canopy level. This is an
authored alpine stand, not a claim that the individual tree dimensions were surveyed.

Within 19 metres, eight sectors measure neighbouring crowns relative to each
trunk's tip, incorporating local ground elevation. A taller neighbour receives
more weight than a sapling at the same distance. The solar opening is transformed
into the local yaw of each real tree. Upper trees win space while suppressed
trees remain visible in a separate layer. Outer low woody branches and their
photographic needles extend and hang on an open side, while the sheltered
side recedes. The bole, root geometry and branch attachment centres do not
receive the lateral morph. No additional tree, geometry face, draw batch, cutout
atlas, fragment sampler or terrain/light change. No procedural tree replacement.

The source material and its CC0 licence remain exactly as recorded in
`dist/media/old-growth/provenance.json`, `dist/media/mature-bough/provenance.json`,
`dist/media/montane-stand/provenance.json` and `dist/media/specimen-pine/provenance.json`.
The immutable near and middle fir, pine, bark/needles and root topology are reused.
The architecture activates only after the complete old-growth and Fir B
replacement has succeeded. A missing architecture module leaves the prior four
meshes and materials alone. A failed Fir B or old-growth package never enables it.

Cost: one fixed neighbourhood lookup at load, one cached 3-float limb field
per unique geometry vertex and a 4-float trait per instance on four existing
batches. No fragment-stage instruction is added. Both visible and custom
cutout-depth shaders use the same transform. Near real fir/pine normals
retain the existing source normal corrected for local horizontal stretch.
The spatial culling bounds conservatively include the outer deformed tips;
this can affect submission at a frustum edge; do not promise constant
frame time or hardware FPS without measuring. Actual shaded terrain coverage
and scene quality at the original camera must be reviewed in WebGL.

At the pass origin (offline analysis, not a screenshot) 107 of 196 trees
gain over 2 metres, 30 lose over 2 metres, and 59 retain a middle response.
P10/median/P90 of adult heights go from 15.8/23.8/26.3 to 12.9/26.1/30.7 m.
At 960×540 the median projected needle landmark displacement for 293° and
311° is approximately 12 pixels. These projections count obscured vertices
too; they do not measure framebuffer difference, image quality or speed.

* `node --test tests/stand-strata.test.mjs` checks directions, canopy cohorts,
  all four authentic geometry tiers, radial stem lock, conservative bounds,
  exact roots and topology, corresponding colour/depth and optional failure.
* `node tools/stand-strata-site-proof.mjs` reads the actual site planting,
  authentic positions, widths, species/LOD selection and camera, computes the
  cohort profile and projected landmarks, and checks the complete planting
  array is identical before and after.
* `WM_STRATA_CAP=16 node tools/stand-strata-visual-qa.mjs` and repeat
  with `WM_STRATA_CAP=32` for two native contexts (same eye poses 293°, 311°,
  untouched 114° east). The single changed module has a witnessed 404 / 200
  in real server responses. Tests check original root translations and
  counts, actual linked vertex attributes and sampler budgets, real
  framebuffer changes, opaque ground coverage, zero depth leaks, unchanged
  terrain and camera. A portable software Chromium can be specified with
  `WM_CHROMIUM`; results are not Intel hardware FPS. Hold for visual review.
